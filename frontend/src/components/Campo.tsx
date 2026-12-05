import type { ReactNode } from "react";
import Granjero from "./Granjero";
import Maceta from "./Maceta";
import {
  MUNDO,
  NUM_MACETAS,
  POZO,
  posicionMaceta,
  segundosHastaMadurar,
  segundosHastaPudrirse,
  type Cuervo,
  type Estado,
  type Objetivo,
} from "../lib/juego";
import { formatoCuenta } from "../lib/format";

const TINTA = "#2b2013";
const SELLO = "#b8791e";
const BARRO = "#9c5234";
const PIEDRA = "#8a7a5a";
const AGUA = "#3d6f7a";
const URGENCIA_SEGUNDOS = 30;

function PozoTecho() {
  return (
    <g transform={`translate(${POZO.x} ${POZO.y})`}>
      <path d="M-22 -18 V-60 M22 -18 V-60" stroke={TINTA} strokeWidth="5" strokeLinecap="round" />
      <path d="M-22 -18 V-60 M22 -18 V-60" stroke={BARRO} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M-34 -58 L0 -80 L34 -58 Z" fill={SELLO} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M0 -60 V-40" stroke={TINTA} strokeWidth="2" />
      <path d="M-6 -40 h12 l-2 9 h-8 Z" fill={BARRO} stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
    </g>
  );
}

function Pozo({ destacado }: { destacado: boolean }) {
  return (
    <g transform={`translate(${POZO.x} ${POZO.y})`}>
      {destacado && (
        <ellipse cx="0" cy="-6" rx="46" ry="14" fill="none" stroke={TINTA} strokeWidth="2.5" strokeDasharray="5 5" />
      )}
      <ellipse cx="0" cy="2" rx="32" ry="7" fill={TINTA} opacity="0.22" />
      <path d="M-26 -18 L-28 0 Q0 8 28 0 L26 -18 Z" fill={PIEDRA} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M-27 -9 Q0 -3 27 -9" stroke={TINTA} strokeWidth="1.8" fill="none" />
      <path d="M-14 -17 V-2 M2 -17 V-1 M16 -17 V-3" stroke={TINTA} strokeWidth="1.8" />
      <ellipse cx="0" cy="-18" rx="26" ry="8" fill={AGUA} stroke={TINTA} strokeWidth="3" />
      <path d="M-12 -18 q4 -2 8 0" stroke="#ddc98a" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </g>
  );
}

function PajaroCuervo({ cuervo }: { cuervo: Cuervo }) {
  const huye = cuervo.estado === "huyendo";
  return (
    <g transform={`translate(${cuervo.x} ${cuervo.y}) scale(${cuervo.sentido} 1)`}>
      <ellipse cx="0" cy="12" rx="9" ry="2.5" fill={TINTA} opacity="0.2" />
      <g className={cuervo.estado === "picoteando" ? "cuervo-pica" : "cuervo-vuela"}>
        <ellipse cx="0" cy="0" rx="11" ry="6.5" fill={TINTA} />
        <circle cx="10" cy="-4" r="5" fill={TINTA} />
        <path d="M14 -5 L21 -3 L14 -1 Z" fill={SELLO} stroke={TINTA} strokeWidth="1" />
        <circle cx="11.5" cy="-5" r="1.1" fill="#ddc98a" />
        <path d="M-10 0 L-20 -3 L-18 3 Z" fill={TINTA} />
        <g className="ala" style={{ transformOrigin: "-2px -2px" }}>
          <path d="M-4 -3 Q-6 -16 6 -18 Q4 -8 4 -2 Z" fill="#3b2f20" stroke={TINTA} strokeWidth="1.2" />
        </g>
      </g>
      {huye && <path d="M-26 6 h-8 M-24 12 h-6" stroke={TINTA} strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />}
    </g>
  );
}

function etapaDe(e: Estado, id: number): 0 | 1 | 2 {
  const m = e.macetas[id];
  if (m.plantadaEn === null || e.ledger === null) return 0;
  const progreso = (e.ledger - m.plantadaEn) / e.ciclo;
  return progreso > 0.66 ? 2 : progreso > 0.33 ? 1 : 0;
}

function rotuloDe(e: Estado, id: number): { texto: string; urgente: boolean } | null {
  const fase = e.macetas[id].fase;
  if (fase === "creciendo") {
    const falta = segundosHastaMadurar(e, id);
    return falta === null ? null : { texto: `madura ${formatoCuenta(falta)}`, urgente: false };
  }
  if (fase === "lista") {
    const falta = segundosHastaPudrirse(e, id);
    return falta === null
      ? null
      : { texto: `se pudre ${formatoCuenta(falta)}`, urgente: falta <= URGENCIA_SEGUNDOS };
  }
  if (fase === "podrida") return { texto: "podrida", urgente: true };
  return null;
}

const MATAS: [number, number][] = [
  [60, 120], [110, 400], [250, 70], [590, 90], [600, 250], [570, 400],
  [170, 330], [420, 410], [40, 330], [330, 70],
];

type Dibujable = { y: number; nodo: ReactNode };

export default function Campo({ estado, objetivo }: { estado: Estado; objetivo: Objetivo | null }) {
  const dibujables: Dibujable[] = [];

  for (let id = 0; id < NUM_MACETAS; id++) {
    const { x, y } = posicionMaceta(id);
    dibujables.push({
      y,
      nodo: (
        <Maceta
          key={`m${id}`}
          x={x}
          y={y}
          maceta={estado.macetas[id]}
          etapa={etapaDe(estado, id)}
          destacada={objetivo?.tipo === "maceta" && objetivo.id === id}
          rotulo={rotuloDe(estado, id)}
        />
      ),
    });
  }
  dibujables.push({ y: POZO.y, nodo: <Pozo key="pozo" destacado={objetivo?.tipo === "pozo"} /> });
  dibujables.push({
    y: estado.granjero.y,
    nodo: <Granjero key="granjero" {...estado.granjero} />,
  });
  dibujables.sort((a, b) => a.y - b.y);

  const cuervos = estado.macetas.flatMap((m, id) =>
    m.cuervo ? [<PajaroCuervo key={`c${id}`} cuervo={m.cuervo} />] : [],
  );

  return (
    <svg
      viewBox={`0 0 ${MUNDO.ancho} ${MUNDO.alto}`}
      className="block w-full select-none border-[3px] border-[#2b2013] bg-[#d6c280]"
      role="img"
      aria-label="Campo de cultivo: nueve macetas y un pozo"
    >
      <g stroke={TINTA} strokeWidth="1.6" opacity="0.35" strokeLinecap="round">
        {Array.from({ length: 3 }, (_, fila) => (
          <path key={fila} d={`M150 ${139 + fila * 105} H530`} strokeDasharray="2 9" />
        ))}
      </g>
      {MATAS.map(([x, y], i) => (
        <g key={i} stroke={TINTA} strokeWidth="1.8" strokeLinecap="round" opacity="0.45">
          <path d={`M${x} ${y} l-5 -9 M${x + 4} ${y} l0 -11 M${x + 8} ${y} l5 -8`} fill="none" />
        </g>
      ))}
      <PozoTecho />
      {dibujables.map((d) => d.nodo)}
      {cuervos}
    </svg>
  );
}
