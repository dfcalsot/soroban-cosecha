import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Droplets, HelpCircle, Star } from "lucide-react";
import Campo from "./Campo";
import ControlesTactiles, { type Flecha } from "./ControlesTactiles";
import Tutorial from "./Tutorial";
import {
  AJUSTE,
  calidadDe,
  decidirAccion,
  esIntencionDeCadena,
  estadoInicial,
  objetivoCercano,
  reducir,
  tomarCuidado,
  type CuidadoGuardado,
  type Intencion,
  type ParcelaCadena,
} from "../lib/juego";
import type { ResultadoCosecha } from "../lib/cosecha";

const CLAVE_PROGRESO = "parcela.progreso";
const CLAVE_TUTORIAL = "parcela.tutorial-visto";
const PREFIJO_CUIDADO = "parcela.cuidado.";

type Props = {
  parcelas: (ParcelaCadena | null)[];
  ledgerCadena: number | null;
  ciclo: number;
  ventana: number;
  ocupado: boolean;
  address: string | null;
  onSembrar: (plotId: number) => Promise<boolean>;
  onCosechar: (plotId: number, estrellas: number) => Promise<ResultadoCosecha | null>;
  onCompostar: (plotId: number) => Promise<boolean>;
};

function leerProgreso() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_PROGRESO) ?? "{}");
    return {
      puntos: Number(guardado.puntos) || 0,
      cosechas: Number(guardado.cosechas) || 0,
      estrellas: Number(guardado.estrellas) || 0,
    };
  } catch {
    return { puntos: 0, cosechas: 0, estrellas: 0 };
  }
}

function leerCuidadoGuardado(address: string): Record<number, CuidadoGuardado> {
  try {
    return JSON.parse(localStorage.getItem(PREFIJO_CUIDADO + address) ?? "{}");
  } catch {
    return {};
  }
}

const TECLAS_MOVIMIENTO: Record<string, Flecha> = {
  ArrowUp: "arriba",
  w: "arriba",
  W: "arriba",
  ArrowDown: "abajo",
  s: "abajo",
  S: "abajo",
  ArrowLeft: "izq",
  a: "izq",
  A: "izq",
  ArrowRight: "der",
  d: "der",
  D: "der",
};

function esAccion(tecla: string) {
  return tecla === "e" || tecla === "E" || tecla === " ";
}

function describir(intencion: Intencion | null, tactil: boolean): string {
  const tecla = tactil ? "Acción" : "E";
  if (!intencion) return tactil ? "Caminá con la cruceta." : "Caminá con WASD o las flechas.";
  switch (intencion.tipo) {
    case "sembrar":
      return `${tecla} · Sembrar (5 USDC de Testnet)`;
    case "cosechar":
      return `${tecla} · Cosechar`;
    case "compostar":
      return `${tecla} · Compostar: la siembra va a la tesorería`;
    case "regar":
      return `${tecla} · Regar`;
    case "arrancar":
      return `${tecla} · Arrancar maleza`;
    case "llenar":
      return `${tecla} · Llenar la regadera`;
    case "avisar":
      return intencion.texto;
  }
}

function etiquetaCorta(intencion: Intencion | null): string {
  switch (intencion?.tipo) {
    case "sembrar":
      return "Sembrar";
    case "cosechar":
      return "Cosechar";
    case "compostar":
      return "Compostar";
    case "regar":
      return "Regar";
    case "arrancar":
      return "Arrancar";
    case "llenar":
      return "Llenar";
    default:
      return "Acción";
  }
}

export default function GameWorld({
  parcelas,
  ledgerCadena,
  ciclo,
  ventana,
  ocupado,
  address,
  onSembrar,
  onCosechar,
  onCompostar,
}: Props) {
  const [estado, despachar] = useReducer(reducir, undefined, () =>
    estadoInicial({ ciclo, ventana, semilla: Date.now() >>> 0, ...leerProgreso() }),
  );
  const [verTutorial, setVerTutorial] = useState(() => localStorage.getItem(CLAVE_TUTORIAL) === null);
  const tactil = useMemo(
    () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 640,
    [],
  );

  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const ocupadoRef = useRef(ocupado);
  ocupadoRef.current = ocupado;
  const pausadoRef = useRef(verTutorial);
  pausadoRef.current = verTutorial;
  const enCursoRef = useRef(false);
  const apretadas = useRef(new Set<Flecha>());

  useEffect(() => {
    if (ledgerCadena === null) return;
    const guardado = address ? leerCuidadoGuardado(address) : {};
    despachar({ tipo: "cadena", ledger: ledgerCadena, ciclo, ventana, parcelas, guardado });
  }, [parcelas, ledgerCadena, ciclo, ventana, address]);

  useEffect(() => {
    localStorage.setItem(
      CLAVE_PROGRESO,
      JSON.stringify({ puntos: estado.puntos, cosechas: estado.cosechas, estrellas: estado.estrellas }),
    );
  }, [estado.puntos, estado.cosechas, estado.estrellas]);

  useEffect(() => {
    if (!address) return;
    const guardarCuidado = () => {
      const datos: Record<number, CuidadoGuardado> = {};
      estadoRef.current.macetas.forEach((m, id) => {
        const cuidado = tomarCuidado(m, estadoRef.current.reloj);
        if (cuidado) datos[id] = cuidado;
      });
      localStorage.setItem(PREFIJO_CUIDADO + address, JSON.stringify(datos));
    };
    const intervalo = setInterval(guardarCuidado, 3000);
    window.addEventListener("beforeunload", guardarCuidado);
    return () => {
      clearInterval(intervalo);
      window.removeEventListener("beforeunload", guardarCuidado);
      guardarCuidado();
    };
  }, [address]);

  async function actuar() {
    if (pausadoRef.current || ocupadoRef.current || enCursoRef.current) return;
    const intencion = decidirAccion(estadoRef.current);
    if (!intencion) return;
    if (!esIntencionDeCadena(intencion)) {
      despachar({ tipo: "aplicar", intencion });
      return;
    }
    enCursoRef.current = true;
    try {
      if (intencion.tipo === "sembrar") {
        await onSembrar(intencion.id);
      } else if (intencion.tipo === "cosechar") {
        const estrellas = calidadDe(estadoRef.current.macetas[intencion.id]);
        const resultado = await onCosechar(intencion.id, estrellas);
        if (resultado) despachar({ tipo: "cosechada", id: intencion.id, podrida: resultado.podrida });
      } else if (await onCompostar(intencion.id)) {
        despachar({ tipo: "compostada", id: intencion.id });
      }
    } finally {
      enCursoRef.current = false;
    }
  }
  const actuarRef = useRef(actuar);
  actuarRef.current = actuar;

  useEffect(() => {
    function abajo(ev: KeyboardEvent) {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const flecha = TECLAS_MOVIMIENTO[ev.key];
      const accion = esAccion(ev.key);
      if (!flecha && !accion) return;
      ev.preventDefault();
      if (pausadoRef.current) {
        cerrarTutorial();
        if (flecha) apretadas.current.add(flecha);
        return;
      }
      if (flecha) {
        apretadas.current.add(flecha);
      } else if (!ev.repeat) {
        void actuarRef.current();
      }
    }
    function arriba(ev: KeyboardEvent) {
      const flecha = TECLAS_MOVIMIENTO[ev.key];
      if (flecha) apretadas.current.delete(flecha);
    }
    const soltarTodo = () => apretadas.current.clear();
    window.addEventListener("keydown", abajo);
    window.addEventListener("keyup", arriba);
    window.addEventListener("blur", soltarTodo);
    return () => {
      window.removeEventListener("keydown", abajo);
      window.removeEventListener("keyup", arriba);
      window.removeEventListener("blur", soltarTodo);
    };
  }, []);

  useEffect(() => {
    let cuadro = 0;
    let anterior = performance.now();
    function vuelta(ahora: number) {
      const dt = (ahora - anterior) / 1000;
      anterior = ahora;
      if (!pausadoRef.current) {
        const t = apretadas.current;
        despachar({
          tipo: "tick",
          dt,
          direccion: {
            x: (t.has("der") ? 1 : 0) - (t.has("izq") ? 1 : 0),
            y: (t.has("abajo") ? 1 : 0) - (t.has("arriba") ? 1 : 0),
          },
        });
      }
      cuadro = requestAnimationFrame(vuelta);
    }
    cuadro = requestAnimationFrame(vuelta);
    return () => cancelAnimationFrame(cuadro);
  }, []);

  function cerrarTutorial() {
    localStorage.setItem(CLAVE_TUTORIAL, "1");
    setVerTutorial(false);
  }

  const intencion = decidirAccion(estado);
  const objetivo = objetivoCercano(estado.granjero);
  const accionActiva = intencion !== null && intencion.tipo !== "avisar";

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 font-dato text-xs text-[#2b2013]">
        <span className="flex items-center gap-3">
          <span title="Puntos de esta partida (solo en este navegador)">
            <b>{estado.puntos}</b> pts
          </span>
          <span className="flex items-center gap-1" title="Cosechas y estrellas acumuladas">
            <Star size={13} className="text-[#b8791e]" /> {estado.estrellas} · {estado.cosechas} cosecha
            {estado.cosechas === 1 ? "" : "s"}
          </span>
        </span>
        <span className="flex items-center gap-1.5" title="Riegos que quedan en la regadera">
          <Droplets size={14} className="text-[#3d6f7a]" />
          {Array.from({ length: AJUSTE.riegosPorLlenada }, (_, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-full border-2 border-[#2b2013] ${
                i < estado.regadera ? "bg-[#3d6f7a]" : "bg-transparent"
              }`}
            />
          ))}
        </span>
        <button
          type="button"
          onClick={() => setVerTutorial(true)}
          className="flex items-center gap-1 underline decoration-dotted underline-offset-2"
        >
          <HelpCircle size={13} /> cómo se juega
        </button>
      </div>

      <div className="relative">
        <Campo estado={estado} objetivo={objetivo} />
        {verTutorial && <Tutorial onCerrar={cerrarTutorial} />}
      </div>

      <div className="mt-3 flex min-h-[2.5rem] flex-col justify-center border-2 border-dashed border-[#2b2013]/50 px-3 py-1.5 text-sm text-[#2b2013]">
        <span className="font-semibold">{describir(intencion, tactil)}</span>
        <span className="min-h-[1.1rem] text-xs text-[#5a4228]">{estado.aviso?.texto ?? ""}</span>
      </div>

      {tactil && (
        <ControlesTactiles
          onFlecha={(flecha, apretada) => {
            if (apretada) apretadas.current.add(flecha);
            else apretadas.current.delete(flecha);
          }}
          onAccion={() => void actuar()}
          etiquetaAccion={etiquetaCorta(intencion)}
          accionActiva={accionActiva}
        />
      )}

      <p className="mt-3 text-xs leading-relaxed text-[#5a4228]">
        Las estrellas y los puntos son tuyos: se calculan y se guardan en este navegador. La calidad es
        tuya; el dinero lo decide el contrato, que no ve lo que pasa acá. Cuidar bien la planta no
        cambia cuántos USDC recibís; llegar tarde a cosechar sí.
      </p>
    </div>
  );
}
