import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CloudRain, Loader2, Skull, Sprout, Star, Wallet } from "lucide-react";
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
const VENTANA_INICIAL = 60;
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
  const [resultado, setResultado] = useState<(ResultadoCosecha & { estrellas: number }) | null>(null);
  const [compostada, setCompostada] = useState(false);
  const [ventana, setVentana] = useState(VENTANA_INICIAL);
  const [ciclo, setCiclo] = useState(CICLO_LEDGERS);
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
    const [bal, planted, harvested, supply, ventanaTx, cicloTx] = await Promise.all([
      client.balance(),
      client.total_planted(),
      client.total_harvested(),
      client.brote_supply(),
      client.ventana_ledgers(),
      client.ciclo_ledgers(),
    ]);
    setVentana(ventanaTx.result);
    setCiclo(cicloTx.result);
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
      let detectada = false;
      for (let intento = 0; intento < 4 && !detectada; intento++) {
        if (intento > 0) await new Promise((r) => setTimeout(r, 250));
        const connected = await isConnected();
        detectada = !connected.error && connected.isConnected;
      }
      if (!detectada) {
        throw new Error(
          "No se detectó ninguna wallet compatible (Freighter, Varial, …). Si la tenés instalada, probá recargar la página — otras extensiones de wallet en el navegador a veces retrasan la detección.",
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

  async function sembrar(plotId: number): Promise<boolean> {
    setError(null);
    setResultado(null);
    setCompostada(false);
    setOcupado(true);
    try {
      const jugador = address ?? (await connect());
      if (!jugador) return false;
      if (cuentaExiste === false) {
        setError(
          "Tu wallet todavía no existe en Testnet (nunca recibió fondos). Usá el botón de abajo para financiarla y volvé a intentar.",
        );
        return false;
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
      return true;
    } catch (err) {
      setError(mensajeError(err, "No se pudo sembrar la parcela."));
      return false;
    } finally {
      setOcupado(false);
    }
  }

  async function cosechar(plotId: number, estrellas: number): Promise<ResultadoCosecha | null> {
    setError(null);
    setCompostada(false);
    setOcupado(true);
    try {
      const jugador = address ?? (await connect());
      if (!jugador) return null;
      if (cuentaExiste === false) {
        setError(
          "Tu wallet todavía no existe en Testnet (nunca recibió fondos). Usá el botón de abajo para financiarla y volvé a intentar.",
        );
        return null;
      }

      const cosecha = cosechaClient(jugador);
      const asamblada = await cosecha.harvest({ player: jugador, plot_id: plotId });
      const enviada = await asamblada.signAndSend();
      const valor = enviada.result;
      if (valor.isErr()) {
        throw new Error(`El contrato rechazó la cosecha: ${valor.unwrapErr().message}`);
      }
      const r = valor.unwrap();
      setResultado({ ...r, estrellas });
      setMovimientos((prev) => [
        {
          tipo: "harvest",
          plotId,
          hash: enviada.sendTransactionResponse?.hash ?? "",
          detalle: r.podrida
            ? `podrida: ${formatMonto(r.pagado_tesoreria, "USDC")} a la tesorería`
            : r.exito
              ? `éxito: ${formatMonto(r.pagado_jugador, "USDC")} + ${formatMonto(r.brote_acunado, "BROTE")}`
              : `falló: se devolvió ${formatMonto(r.pagado_jugador, "USDC")}`,
        },
        ...prev,
      ]);
      await Promise.all([refrescarJugador(jugador), refrescarTransparencia()]);
      return r;
    } catch (err) {
      setError(mensajeError(err, "No se pudo cosechar la parcela."));
      return null;
    } finally {
      setOcupado(false);
    }
  }

  async function compostar(plotId: number): Promise<boolean> {
    setError(null);
    setResultado(null);
    setOcupado(true);
    try {
      const jugador = address ?? (await connect());
      if (!jugador) return false;

      const cosecha = cosechaClient(jugador);
      const asamblada = await cosecha.compostar({ player: jugador, plot_id: plotId });
      const enviada = await asamblada.signAndSend();
      if (enviada.result.isErr()) {
        throw new Error(`El contrato rechazó el compostaje: ${enviada.result.unwrapErr().message}`);
      }
      setCompostada(true);
      setMovimientos((prev) => [
        {
          tipo: "compost",
          plotId,
          hash: enviada.sendTransactionResponse?.hash ?? "",
          detalle: `${formatMonto(PRECIO_SIEMBRA, "USDC")} a la tesorería`,
        },
        ...prev,
      ]);
      await Promise.all([refrescarJugador(jugador), refrescarTransparencia()]);
      return true;
    } catch (err) {
      setError(mensajeError(err, "No se pudo compostar la parcela."));
      return false;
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
              Sembrá con USDC de Testnet, cuidá la planta mientras crece (agua, maleza, cuervos) y
              cosechá antes de que se pudra. El contrato reparte o devuelve según el resultado — y a
              veces te deja algo de <b>BROTE</b> de propina.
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

          {error && (
            <p className="mt-4 border-2 border-[#9c5234] bg-[#9c5234]/10 px-3 py-2 text-sm text-[#2b2013]">
              {error}
            </p>
          )}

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

          <div className="mt-6">
            <GameWorld
              parcelas={parcelas}
              ledgerCadena={ledgerActual}
              ciclo={ciclo}
              ventana={ventana}
              ocupado={ocupado}
              address={address}
              onSembrar={sembrar}
              onCosechar={cosechar}
              onCompostar={compostar}
            />
          </div>

          {ocupado && (
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-[#5a4228]">
              <Loader2 className="animate-spin" size={14} /> esperando confirmación…
            </p>
          )}

          {resultado && (
            <div
              className={`cosecha-exito mt-6 flex items-center gap-3 border-2 p-5 ${
                resultado.podrida
                  ? "border-[#9c5234] bg-[#9c5234]/10"
                  : resultado.exito
                    ? "border-[#3e6b35] bg-[#3e6b35]/10"
                    : "border-[#2b2013]/40"
              }`}
            >
              {resultado.podrida ? (
                <Skull size={28} className="shrink-0 text-[#9c5234]" />
              ) : resultado.exito ? (
                <Check size={28} className="shrink-0 text-[#3e6b35]" />
              ) : (
                <CloudRain size={28} className="shrink-0 text-[#2b2013]/60" />
              )}
              <div className="text-sm text-[#2b2013]">
                <p>
                  {resultado.podrida
                    ? `Llegaste tarde: la cosecha se pudrió y los ${formatMonto(resultado.pagado_tesoreria, "USDC")} fueron a la tesorería.`
                    : resultado.exito
                      ? `Cosecha buena: ${formatMonto(resultado.pagado_jugador, "USDC")} para vos, ${formatMonto(resultado.pagado_tesoreria, "USDC")} a la cooperativa, y ${formatMonto(resultado.brote_acunado, "BROTE")}.`
                      : `Se perdió la cosecha: se te devolvió el 100% (${formatMonto(resultado.pagado_jugador, "USDC")}).`}
                </p>
                {!resultado.podrida && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#5a4228]">
                    Calidad de tu cuidado:
                    {Array.from({ length: 3 }, (_, i) => (
                      <Star
                        key={i}
                        size={13}
                        className={i < resultado.estrellas ? "text-[#b8791e]" : "text-[#2b2013]/25"}
                        fill={i < resultado.estrellas ? "#b8791e" : "none"}
                      />
                    ))}
                    — es tuya; el dinero lo decidió el contrato.
                  </p>
                )}
              </div>
            </div>
          )}

          {compostada && (
            <p className="cosecha-exito mt-6 border-2 border-[#9c5234] bg-[#9c5234]/10 px-4 py-3 text-sm text-[#2b2013]">
              Parcela compostada: la siembra vencida fue a la tesorería y el lugar quedó libre para
              sembrar de nuevo.
            </p>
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
            guardado en el contrato hasta que el ciclo de crecimiento termina. Desde ahí hay una
            ventana de unos 5 minutos para cosechar: reparte o devuelve esos fondos según el
            resultado, y en una cosecha buena además acuña <b>BROTE</b>, un token del que sólo este
            contrato es administrador. Si la ventana vence, la siembra se pudre y va a la tesorería
            (cualquiera puede llamar a <code>compostar</code> para liberar la parcela). Lo que hacés
            en el campo —regar, arrancar maleza, espantar cuervos— sólo da puntos y estrellas en tu
            navegador: el contrato no puede verificarlo, así que no cambia el dinero.
          </p>
        </footer>
      </div>
    </div>
  );
}
