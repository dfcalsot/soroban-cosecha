import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CloudRain, Loader2, Sprout, Wallet } from "lucide-react";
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
    <div className="relative min-h-screen px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl border-[3px] border-[#2b2013] bg-[#ddc98a] p-6 shadow-[6px_6px_0_#2b2013] sm:p-9">
        <header className="flex items-start justify-between gap-4 border-b-[3px] border-[#2b2013] pb-5">
          <div>
            <h1 className="font-display text-3xl font-bold text-[#2b2013] sm:text-4xl">
              La Parcela
            </h1>
            <p className="mt-1 text-sm text-[#5a4228]">Cuaderno de la cooperativa · Stellar Testnet</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#2b2013]/80">
              Caminá hasta una parcela y hacé clic: vacía la sembrás con USDC de Testnet, lista la
              cosechás. El contrato reparte o devuelve según el resultado — y a veces te deja algo
              de <b>BROTE</b> de propina.
            </p>
          </div>
          <a
            href={explorerContrato(COSECHA_ID)}
            target="_blank"
            rel="noreferrer"
            className="group grid h-20 w-20 shrink-0 place-items-center rounded-full border-2 border-[#b8791e] text-[#b8791e] transition hover:bg-[#b8791e]/10"
            style={{ transform: "rotate(-6deg)" }}
            title={COSECHA_ID}
          >
            <span className="absolute h-14 w-14 rounded-full border border-[#b8791e]/50" />
            <span className="flex flex-col items-center gap-0.5">
              <Sprout size={16} />
              <span className="font-dato text-[9px] leading-none">contrato</span>
            </span>
          </a>
        </header>

        <section className="mt-6 border-2 border-[#2b2013] bg-[#e8d9a0] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed border-[#2b2013]/35 pb-4">
            {address ? (
              <>
                <span className="flex items-center gap-2 font-dato text-sm text-[#2b2013]">
                  <Wallet size={15} className="text-[#3e6b35]" />
                  {shortAddress(address)}
                </span>
                <span className="font-dato text-xs text-[#5a4228]">
                  {usdcPropio !== null && formatMonto(usdcPropio, "USDC")}
                  {brotes !== null && brotes > 0n && `  ·  ${formatMonto(brotes, "BROTE")}`}
                </span>
              </>
            ) : (
              <>
                <span className="text-sm text-[#5a4228]">Mirando el campo sin wallet conectada</span>
                <button
                  type="button"
                  onClick={() => connect()}
                  disabled={connecting}
                  className="flex items-center gap-2 border-2 border-[#2b2013] bg-[#b8791e] px-3 py-1.5 text-xs font-semibold text-[#2b2013] transition hover:bg-[#a66c19] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {connecting ? <Loader2 className="animate-spin" size={14} /> : <Wallet size={14} />}
                  {connecting ? "Conectando…" : "Conectar wallet"}
                </button>
              </>
            )}
          </div>

          {address && cuentaExiste === false && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-2 border-[#9c5234] bg-[#9c5234]/10 px-4 py-3 text-sm text-[#2b2013]">
              <span>
                Tu wallet nunca recibió fondos en Testnet — necesitás XLM antes de poder jugar.
              </span>
              <button
                type="button"
                onClick={financiarCuenta}
                disabled={financiando}
                className="flex items-center gap-2 border-2 border-[#2b2013] bg-[#9c5234] px-3 py-1.5 text-xs font-semibold text-[#ddc98a] transition hover:bg-[#853f28] disabled:cursor-not-allowed disabled:opacity-60"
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
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[#5a4228]">
              <Loader2 className="animate-spin" size={14} /> esperando confirmación…
            </p>
          )}

          {error && (
            <p className="mt-4 border-2 border-[#9c5234] bg-[#9c5234]/10 px-3 py-2 text-sm text-[#2b2013]">
              {error}
            </p>
          )}

          {resultado && (
            <div
              className={`cosecha-exito mt-6 flex items-center gap-3 border-2 p-5 ${
                resultado.exito ? "border-[#3e6b35] bg-[#3e6b35]/10" : "border-[#2b2013]/40"
              }`}
            >
              {resultado.exito ? (
                <Check size={28} className="shrink-0 text-[#3e6b35]" />
              ) : (
                <CloudRain size={28} className="shrink-0 text-[#2b2013]/60" />
              )}
              <p className="text-sm text-[#2b2013]">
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

        <footer className="mt-6 border-2 border-[#2b2013] bg-[#e8d9a0] p-6 text-sm text-[#2b2013]/80">
          <h2 className="font-display text-base font-semibold text-[#2b2013]">Cómo funciona</h2>
          <p className="mt-2 leading-relaxed">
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
