import type { Direccion } from "../lib/juego";

const TINTA = "#2b2013";
const PIEL = "#e8bd8f";
const CAMISA = "#3e6b35";
const PANTALON = "#9c5234";
const SOMBRERO = "#b8791e";
const SOMBRERO_ALTO = "#cf9a3e";

type Props = { x: number; y: number; dir: Direccion; caminando: boolean };

function Extremidad({
  x,
  y,
  ancho,
  alto,
  color,
  clase,
  origenY,
}: {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  color: string;
  clase: string;
  origenY: number;
}) {
  return (
    <g className={clase} style={{ transformOrigin: `${x + ancho / 2}px ${origenY}px` }}>
      <rect x={x} y={y} width={ancho} height={alto} rx="2" fill={color} stroke={TINTA} strokeWidth="2" />
    </g>
  );
}

function Cabeza({ dir }: { dir: Direccion }) {
  const lateral = dir === "izq" || dir === "der";
  return (
    <>
      <circle cx="30" cy="18" r="12" fill={PIEL} stroke={TINTA} strokeWidth="2.5" />
      {dir === "arriba" && <path d="M19 16 Q30 10 41 16 L41 24 Q30 30 19 24 Z" fill="#5a4228" stroke={TINTA} strokeWidth="2" />}
      <ellipse cx="30" cy="11" rx="19" ry="5" fill={SOMBRERO} stroke={TINTA} strokeWidth="2.5" />
      <path d="M19 11 Q19 -1 30 -1 Q41 -1 41 11 Z" fill={SOMBRERO_ALTO} stroke={TINTA} strokeWidth="2.5" />
      {dir === "abajo" && (
        <>
          <circle cx="25" cy="19" r="1.6" fill={TINTA} />
          <circle cx="35" cy="19" r="1.6" fill={TINTA} />
          <path d="M25 24 Q30 27 35 24" stroke={TINTA} strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {lateral && (
        <>
          <circle cx="23" cy="19" r="1.6" fill={TINTA} />
          <path d="M18 18 l-3 3 l3 1" stroke={TINTA} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M22 24 Q25 26 28 24" stroke={TINTA} strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
    </>
  );
}

export default function Granjero({ x, y, dir, caminando }: Props) {
  const lateral = dir === "izq" || dir === "der";
  const espejo = dir === "der" ? "translate(60 0) scale(-1 1)" : undefined;
  const paso = caminando;

  return (
    <g transform={`translate(${x - 30} ${y - 66})`}>
      <ellipse cx="30" cy="66" rx="15" ry="3.5" fill={TINTA} opacity="0.3" />
      <g transform={espejo}>
        <g className={paso ? "granjero-bob" : ""}>
          {lateral ? (
            <>
              <Extremidad x={26} y={46} ancho={8} alto={18} color={PANTALON} clase={paso ? "pierna-izq" : ""} origenY={48} />
              <Extremidad x={26} y={46} ancho={8} alto={18} color={PANTALON} clase={paso ? "pierna-der" : ""} origenY={48} />
              <rect x="21" y="28" width="18" height="24" rx="4" fill={CAMISA} stroke={TINTA} strokeWidth="2.5" />
              <path d="M21 36 H39" stroke={TINTA} strokeWidth="2" />
              <Extremidad x={26} y={30} ancho={7} alto={16} color={CAMISA} clase={paso ? "brazo-der" : ""} origenY={32} />
            </>
          ) : (
            <>
              <Extremidad x={20} y={46} ancho={7} alto={18} color={PANTALON} clase={paso ? "pierna-izq" : ""} origenY={48} />
              <Extremidad x={33} y={46} ancho={7} alto={18} color={PANTALON} clase={paso ? "pierna-der" : ""} origenY={48} />
              <rect x="16" y="28" width="28" height="24" rx="4" fill={CAMISA} stroke={TINTA} strokeWidth="2.5" />
              <path d="M16 36 H44" stroke={TINTA} strokeWidth="2" />
              <Extremidad x={40} y={30} ancho={6} alto={16} color={CAMISA} clase={paso ? "brazo-der" : ""} origenY={32} />
              <Extremidad x={14} y={30} ancho={6} alto={16} color={CAMISA} clase={paso ? "brazo-izq" : ""} origenY={32} />
            </>
          )}
          <Cabeza dir={dir} />
        </g>
      </g>
    </g>
  );
}
