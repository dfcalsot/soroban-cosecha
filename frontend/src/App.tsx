import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Sprout, Wallet } from "lucide-react";
import {
  CICLO_LEDGERS,
  COSECHA_ID,
  PRECIO_SIEMBRA,
  cosechaClient,
  explorerContrato,
  usdcClient,
  broteClient,
  type Parcela,
  type ResultadoCosecha,
} from "./lib/cosecha";
import { rpc } from "./lib/contract-client";
import { formatMonto, shortAddress } from "./lib/format";
import Transparencia, { type Movimiento } from "./components/Transparencia";

const PLOT_ID = 0;
const RPC_URL = "https://soroban-testnet.stellar.org";
// Sólo para simular las vistas de la página de transparencia cuando todavía
// no hay wallet conectada -- nunca firma nada, así que no importa de quién
// sea esta dirección mientras exista en Testnet.
const CUENTA_LECTURA = "GDMW2X7LSB5T66PF7GEZF6HNVICY3UNYXED7GBVZNCANSZJVWVYPRWSD";

export default function App() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [plot, setPlot] = useState<Parcela | null>(null);
  const [ledgerActual, setLedgerActual] = useState<number | null>(null);
  const [sembrando, setSembrando] = useState(false);
  const [cosechando, setCosechando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCosecha | null>(null);
  const [brotes, setBrotes] = useState<bigint | null>(null);
  const [usdcPropio, setUsdcPropio] = useState<bigint | null>(null);

  const [balanceContrato, setBalanceContrato] = useState<bigint | null>(null);
  const [totalPlantadas, setTotalPlantadas] = useState<bigint | null>(null);
  const [totalCosechadas, setTotalCosechadas] = useState<bigint | null>(null);
  const [broteSupply, setBroteSupply] = useState<bigint | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);

  const rpcServer = useRef(new rpc.Server(RPC_URL));

  const refrescarTransparencia = useCallback(async () => {
    const client = cosechaClient(address ?? CUENTA_LECTURA);
    const [bal, planted, harvested, supply] = await Promise.all([
      client.balance(),
      client.total_planted(),
      client.total_harvested(),
      client.brote_supply(),
    ]);
    if (bal.result.isOk()) setBalanceContrato(bal.result.unwrap());
    setTotalPlantadas(planted.result);
    setTotalCosechadas(harvested.result);
    if (supply.result.isOk()) setBroteSupply(supply.result.unwrap());
  }, [address]);

  const refrescarJugador = useCallback(async (player: string) => {
    const client = cosechaClient(player);
    const usdc = usdcClient(player);
    const brote = broteClient(player);
    const [plotTx, usdcTx, broteTx, ledger] = await Promise.all([
      client.plot({ player, plot_id: PLOT_ID }),
      usdc.balance({ id: player }),
      brote.balance({ id: player }),
      rpcServer.current.getLatestLedger(),
    ]);
    setPlot(plotTx.result ?? null);
    setUsdcPropio(usdcTx.result);
    setBrotes(broteTx.result);
    setLedgerActual(ledger.sequence);
  }, []);

  useEffect(() => {
    refrescarTransparencia().catch(() => {});
  }, [refrescarTransparencia]);

  useEffect(() => {
    if (!address) return;
    refrescarJugador(address).catch(() => {});
    const id = setInterval(() => {
      refrescarJugador(address).catch(() => {});
    }, 6000);
    return () => clearInterval(id);
  }, [address, refrescarJugador]);

  async function connect() {
    setError(null);
    setConnecting(true);
    try {
      const { isConnected, requestAccess, getNetwork } = await import("@stellar/freighter-api");
      const connected = await isConnected();
      if (connected.error || !connected.isConnected) {
        throw new Error(
          "No se detectó ninguna wallet compatible (Freighter, Varial, …). Instalá una desde freighter.app.",
        );
      }
      const access = await requestAccess();
      if (access.error || !access.address) {
        throw new Error(access.error?.message ?? "No se pudo obtener la dirección de la wallet.");
      }
      const network = await getNetwork();
      if (network.networkPassphrase !== "Test SDF Network ; September 2015") {
        throw new Error(`Tu wallet está en "${network.network}". Cambiala a Testnet para jugar.`);
      }
      setAddress(access.address);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo conectar la wallet.");
    } finally {
      setConnecting(false);
    }
  }

  async function sembrar() {
    if (!address) return;
    setError(null);
    setResultado(null);
    setSembrando(true);
    try {
      const usdc = usdcClient(address);
      const ledger = await rpcServer.current.getLatestLedger();
      const aprobar = await usdc.approve({
        from: address,
        spender: COSECHA_ID,
        amount: PRECIO_SIEMBRA,
        live_until_ledger: ledger.sequence + 1000,
      });
      await aprobar.signAndSend();

      const cosecha = cosechaClient(address);
      const sembrar = await cosecha.plant({ player: address, plot_id: PLOT_ID });
      const enviado = await sembrar.signAndSend();
      if (enviado.result.isErr()) {
        throw new Error(`El contrato rechazó la siembra: ${enviado.result.unwrapErr().message}`);
      }

      setMovimientos((prev) => [
        {
          tipo: "plant",
          plotId: PLOT_ID,
          hash: enviado.sendTransactionResponse?.hash ?? "",
          detalle: formatMonto(PRECIO_SIEMBRA, "USDC"),
        },
        ...prev,
      ]);
      await Promise.all([refrescarJugador(address), refrescarTransparencia()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo sembrar la parcela.");
    } finally {
      setSembrando(false);
    }
  }

  async function cosechar() {
    if (!address) return;
    setError(null);
    setCosechando(true);
    try {
      const cosecha = cosechaClient(address);
      const asamblada = await cosecha.harvest({ player: address, plot_id: PLOT_ID });
      const enviada = await asamblada.signAndSend();
      const valor = enviada.result;
      if (valor.isOk()) {
        const r = valor.unwrap();
        setResultado(r);
        setMovimientos((prev) => [
          {
            tipo: "harvest",
            plotId: PLOT_ID,
            hash: enviada.sendTransactionResponse?.hash ?? "",
            detalle: r.exito
              ? `éxito: ${formatMonto(r.pagado_jugador, "USDC")} + ${formatMonto(r.brote_acunado, "BROTE")}`
              : `falló: se devolvió ${formatMonto(r.pagado_jugador, "USDC")}`,
          },
          ...prev,
        ]);
      }
      await Promise.all([refrescarJugador(address), refrescarTransparencia()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo cosechar la parcela.");
    } finally {
      setCosechando(false);
    }
  }

  const transcurridos =
    plot && ledgerActual !== null ? Math.max(0, ledgerActual - plot.plantada_en) : 0;
  const progreso = plot ? Math.min(100, Math.round((transcurridos / CICLO_LEDGERS) * 100)) : 0;
  const listaParaCosechar = plot !== null && transcurridos >= CICLO_LEDGERS;

  return (
    <div className="tierra-textura relative min-h-screen px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <header className="text-center">
          <h1
            className="text-4xl font-bold text-lime-50 sm:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            🌱 La Parcela
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-stone-400">
            Sembrás con USDC de Testnet, el contrato lo guarda mientras crece, y al cosechar
            reparte o devuelve según el resultado — y a veces te deja algo de <b>BROTE</b> de
            propina.
          </p>
          <a
            href={explorerContrato(COSECHA_ID)}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1 text-xs text-stone-500 hover:text-stone-300"
          >
            {COSECHA_ID}
            <ExternalLink size={12} />
          </a>
        </header>

        <section className="mt-8 rounded-2xl border border-stone-800 bg-stone-900/60 p-6">
          {!address ? (
            <button
              type="button"
              onClick={connect}
              disabled={connecting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime-600 px-4 py-3 font-semibold text-stone-950 transition hover:bg-lime-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {connecting ? <Loader2 className="animate-spin" size={18} /> : <Wallet size={18} />}
              {connecting ? "Conectando…" : "Conectar wallet"}
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-xl bg-stone-800/70 px-4 py-3 text-sm">
                <span className="flex items-center gap-2 text-stone-300">
                  <Wallet size={16} className="text-lime-400" />
                  {shortAddress(address)}
                </span>
                <span className="text-xs text-stone-500">
                  {usdcPropio !== null && formatMonto(usdcPropio, "USDC")}
                  {brotes !== null && brotes > 0n && ` · ${formatMonto(brotes, "BROTE")}`}
                </span>
              </div>

              <div className="mt-6">
                {!plot ? (
                  <button
                    type="button"
                    onClick={sembrar}
                    disabled={sembrando}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-700 px-4 py-3 font-semibold text-amber-50 transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sembrando ? <Loader2 className="animate-spin" size={18} /> : <Sprout size={18} />}
                    {sembrando ? "Sembrando…" : `Sembrar (${formatMonto(PRECIO_SIEMBRA, "USDC")})`}
                  </button>
                ) : (
                  <div className="rounded-2xl border border-lime-900/40 bg-black/30 p-6 text-center">
                    <div className="relative mx-auto h-24 w-10">
                      <span
                        className="brote-tallo absolute bottom-0 left-1/2 block h-full w-2 -translate-x-1/2 rounded-full bg-lime-700"
                        style={{ height: `${Math.max(15, progreso)}%` }}
                      />
                      {progreso > 40 && (
                        <span className="brote-hoja absolute bottom-[55%] left-1/2 block -translate-x-1/2 text-2xl">
                          🌿
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm text-stone-400">
                      {listaParaCosechar
                        ? "Lista para cosechar"
                        : `Creciendo… ${transcurridos}/${CICLO_LEDGERS} ledgers`}
                    </p>
                    <button
                      type="button"
                      onClick={cosechar}
                      disabled={!listaParaCosechar || cosechando}
                      className="mt-4 w-full rounded-xl bg-lime-600 px-4 py-3 font-semibold text-stone-950 transition hover:bg-lime-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {cosechando ? "Cosechando…" : "Cosechar"}
                    </button>
                  </div>
                )}
              </div>

              {error && (
                <p className="mt-4 rounded-lg bg-rose-950/60 px-3 py-2 text-sm text-rose-300">
                  {error}
                </p>
              )}

              {resultado && (
                <div
                  className={`cosecha-exito mt-6 rounded-2xl border p-5 text-center ${
                    resultado.exito
                      ? "border-lime-800 bg-lime-950/40"
                      : "border-stone-700 bg-stone-900/60"
                  }`}
                >
                  <p className="text-2xl">{resultado.exito ? "🌾✨" : "🥀"}</p>
                  <p className="mt-2 text-sm text-stone-300">
                    {resultado.exito
                      ? `Cosecha buena: ${formatMonto(resultado.pagado_jugador, "USDC")} para vos, ${formatMonto(resultado.pagado_tesoreria, "USDC")} a la cooperativa, y ${formatMonto(resultado.brote_acunado, "BROTE")} de recompensa.`
                      : `Se perdió la cosecha: se te devolvió el 100% (${formatMonto(resultado.pagado_jugador, "USDC")}).`}
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        <div className="mt-6">
          <Transparencia
            balanceContrato={balanceContrato}
            totalPlantadas={totalPlantadas}
            totalCosechadas={totalCosechadas}
            broteSupply={broteSupply}
            movimientos={movimientos}
          />
        </div>

        <footer className="mt-6 rounded-2xl border border-stone-800/60 bg-stone-900/40 p-6 text-sm text-stone-500">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-400">
            Cómo funciona
          </h2>
          <p className="mt-2">
            Sembrar aprueba y cobra USDC de Testnet con <code>approve</code> +{" "}
            <code>transfer_from</code>; ese monto queda guardado en el contrato hasta que el
            ciclo de crecimiento termina. Cosechar reparte o devuelve esos fondos según el
            resultado, y en una cosecha buena además acuña <b>BROTE</b>, un token del que sólo
            este contrato es administrador.
          </p>
        </footer>
      </div>
    </div>
  );
}
