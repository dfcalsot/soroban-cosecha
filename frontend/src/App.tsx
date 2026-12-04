import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Loader2, Wallet } from "lucide-react";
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
import GameWorld from "./components/GameWorld";

const NUM_PARCELAS = 9;
const RPC_URL = "https://soroban-testnet.stellar.org";
// Sólo para simular las vistas de la página de transparencia cuando todavía
// no hay wallet conectada -- nunca firma nada, así que no importa de quién
// sea esta dirección mientras exista en Testnet.
const CUENTA_LECTURA = "GDMW2X7LSB5T66PF7GEZF6HNVICY3UNYXED7GBVZNCANSZJVWVYPRWSD";
// Allowance grande (200 siembras) para no pedir approve en cada clic -- sólo
// se pide de nuevo si alguna vez se agota.
const ALLOWANCE_HOLGADA = PRECIO_SIEMBRA * 200n;

export default function App() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cuentaExiste, setCuentaExiste] = useState<boolean | null>(null);
  const [financiando, setFinanciando] = useState(false);

  const [parcelas, setParcelas] = useState<(Parcela | null)[]>(
    Array(NUM_PARCELAS).fill(null),
  );
  const [ledgerActual, setLedgerActual] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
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
    const [plotTxs, usdcTx, broteTx, ledger] = await Promise.all([
      Promise.all(
        Array.from({ length: NUM_PARCELAS }, (_, plotId) =>
          client.plot({ player, plot_id: plotId }),
        ),
      ),
      usdc.balance({ id: player }),
      brote.balance({ id: player }),
      rpcServer.current.getLatestLedger(),
    ]);
    setParcelas(plotTxs.map((tx) => tx.result ?? null));
    setUsdcPropio(usdcTx.result);
    setBrotes(broteTx.result);
    setLedgerActual(ledger.sequence);
  }, []);

  useEffect(() => {
    refrescarTransparencia().catch(() => {});
  }, [refrescarTransparencia]);

  useEffect(() => {
    if (!address) return;
    let activo = true;
    rpcServer.current
      .getAccount(address)
      .then(() => {
        if (activo) setCuentaExiste(true);
      })
      .catch(() => {
        if (activo) setCuentaExiste(false);
      });
    return () => {
      activo = false;
    };
  }, [address]);

  useEffect(() => {
    if (!address || !cuentaExiste) return;
    refrescarJugador(address).catch(() => {});
    const id = setInterval(() => {
      refrescarJugador(address).catch(() => {});
    }, 6000);
    return () => clearInterval(id);
  }, [address, cuentaExiste, refrescarJugador]);

  async function financiarCuenta() {
    if (!address) return;
    setFinanciando(true);
    setError(null);
    try {
      const res = await fetch(`https://friendbot.stellar.org?addr=${address}`);
      if (!res.ok) throw new Error(`friendbot respondió ${res.status}`);
      setCuentaExiste(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo financiar la cuenta: ${err.message}`
          : "No se pudo financiar la cuenta.",
      );
    } finally {
      setFinanciando(false);
    }
  }

  async function connect(): Promise<string | null> {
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
      return access.address;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo conectar la wallet.");
      return null;
    } finally {
      setConnecting(false);
    }
  }

  function mensajeError(err: unknown, accion: string): string {
    const texto = err instanceof Error ? err.message : String(err);
    if (texto.includes("Account not found")) {
      return "Tu wallet todavía no existe en Testnet (nunca recibió fondos). Usá el botón de abajo para financiarla y volvé a intentar.";
    }
    return err instanceof Error ? err.message : accion;
  }

  async function asegurarAllowance(address: string) {
    const usdc = usdcClient(address);
    const actual = await usdc.allowance({ from: address, spender: COSECHA_ID });
    if (actual.result >= PRECIO_SIEMBRA) return;

    const ledger = await rpcServer.current.getLatestLedger();
    const aprobar = await usdc.approve({
      from: address,
      spender: COSECHA_ID,
      amount: ALLOWANCE_HOLGADA,
      live_until_ledger: ledger.sequence + 500_000,
    });
    await aprobar.signAndSend();
  }

  async function sembrar(plotId: number) {
    setError(null);
    setResultado(null);
    setOcupado(true);
    try {
      const jugador = address ?? (await connect());
      if (!jugador) return;
      if (cuentaExiste === false) {
        setError(
          "Tu wallet todavía no existe en Testnet (nunca recibió fondos). Usá el botón de abajo para financiarla y volvé a intentar.",
        );
        return;
      }

      await asegurarAllowance(jugador);

      const cosecha = cosechaClient(jugador);
      const sembrar = await cosecha.plant({ player: jugador, plot_id: plotId });
      const enviado = await sembrar.signAndSend();
      if (enviado.result.isErr()) {
        throw new Error(`El contrato rechazó la siembra: ${enviado.result.unwrapErr().message}`);
      }

      setMovimientos((prev) => [
        {
          tipo: "plant",
          plotId,
          hash: enviado.sendTransactionResponse?.hash ?? "",
          detalle: formatMonto(PRECIO_SIEMBRA, "USDC"),
        },
        ...prev,
      ]);
      await Promise.all([refrescarJugador(jugador), refrescarTransparencia()]);
    } catch (err) {
      setError(mensajeError(err, "No se pudo sembrar la parcela."));
    } finally {
      setOcupado(false);
    }
  }

  async function cosechar(plotId: number) {
    setError(null);
    setOcupado(true);
    try {
      const jugador = address ?? (await connect());
      if (!jugador) return;
      if (cuentaExiste === false) {
        setError(
          "Tu wallet todavía no existe en Testnet (nunca recibió fondos). Usá el botón de abajo para financiarla y volvé a intentar.",
        );
        return;
      }

      const cosecha = cosechaClient(jugador);
      const asamblada = await cosecha.harvest({ player: jugador, plot_id: plotId });
      const enviada = await asamblada.signAndSend();
      const valor = enviada.result;
      if (valor.isOk()) {
        const r = valor.unwrap();
        setResultado(r);
        setMovimientos((prev) => [
          {
            tipo: "harvest",
            plotId,
            hash: enviada.sendTransactionResponse?.hash ?? "",
            detalle: r.exito
              ? `éxito: ${formatMonto(r.pagado_jugador, "USDC")} + ${formatMonto(r.brote_acunado, "BROTE")}`
              : `falló: se devolvió ${formatMonto(r.pagado_jugador, "USDC")}`,
          },
          ...prev,
        ]);
      }
      await Promise.all([refrescarJugador(jugador), refrescarTransparencia()]);
    } catch (err) {
      setError(mensajeError(err, "No se pudo cosechar la parcela."));
    } finally {
      setOcupado(false);
    }
  }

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
            Caminá hasta una parcela y hacé clic: vacía la sembrás con USDC de Testnet, lista la
            cosechás. El contrato reparte o devuelve según el resultado — y a veces te deja algo
            de <b>BROTE</b> de propina.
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
          <div className="flex items-center justify-between rounded-xl bg-stone-800/70 px-4 py-3 text-sm">
            {address ? (
              <>
                <span className="flex items-center gap-2 text-stone-300">
                  <Wallet size={16} className="text-lime-400" />
                  {shortAddress(address)}
                </span>
                <span className="text-xs text-stone-500">
                  {usdcPropio !== null && formatMonto(usdcPropio, "USDC")}
                  {brotes !== null && brotes > 0n && ` · ${formatMonto(brotes, "BROTE")}`}
                </span>
              </>
            ) : (
              <>
                <span className="text-stone-400">Mirando la granja sin wallet conectada</span>
                <button
                  type="button"
                  onClick={() => connect()}
                  disabled={connecting}
                  className="flex items-center gap-2 rounded-lg bg-lime-600 px-3 py-1.5 text-xs font-semibold text-stone-950 transition hover:bg-lime-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {connecting ? <Loader2 className="animate-spin" size={14} /> : <Wallet size={14} />}
                  {connecting ? "Conectando…" : "Conectar wallet"}
                </button>
              </>
            )}
          </div>

          {address && cuentaExiste === false && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-700/50 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
              <span>
                Tu wallet nunca recibió fondos en Testnet -- necesitás XLM antes de poder jugar.
              </span>
              <button
                type="button"
                onClick={financiarCuenta}
                disabled={financiando}
                className="flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-amber-50 transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {financiando ? <Loader2 className="animate-spin" size={14} /> : null}
                {financiando ? "Financiando…" : "Financiar con friendbot"}
              </button>
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <GameWorld
              parcelas={parcelas}
              ledgerActual={ledgerActual}
              cicloLedgers={CICLO_LEDGERS}
              ocupado={ocupado}
              onSembrar={sembrar}
              onCosechar={cosechar}
            />
          </div>

          {ocupado && (
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-stone-500">
              <Loader2 className="animate-spin" size={14} /> esperando confirmación…
            </p>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-rose-950/60 px-3 py-2 text-sm text-rose-300">{error}</p>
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
            La primera siembra aprueba (<code>approve</code>) un cupo grande de USDC de Testnet a
            favor del contrato, así las siguientes sólo necesitan la firma de{" "}
            <code>plant</code> (que cobra con <code>transfer_from</code>). Ese monto queda
            guardado en el contrato hasta que el ciclo de crecimiento termina. Cosechar reparte o
            devuelve esos fondos según el resultado, y en una cosecha buena además acuña{" "}
            <b>BROTE</b>, un token del que sólo este contrato es administrador.
          </p>
        </footer>
      </div>
    </div>
  );
}
