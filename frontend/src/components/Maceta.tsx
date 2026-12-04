import type { Maceta as EstadoMaceta } from "../lib/juego";

const TINTA = "#2b2013";
const HOJA = "#3e6b35";
const HOJA_OSCURA = "#2f5228";
const SELLO = "#b8791e";
const BARRO = "#9c5234";
const BARRO_OSCURO = "#7a3f27";
const PAPEL = "#ddc98a";
const AGUA = "#3d6f7a";
const MARCHITO = "#6b5a3a";

type Props = {
  x: number;
  y: number;
  maceta: EstadoMaceta;
  etapa: 0 | 1 | 2;
  destacada: boolean;
  rotulo: { texto: string; urgente: boolean } | null;
};

function Planta({ etapa }: { etapa: 0 | 1 | 2 }) {
  if (etapa === 0) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 72px" }}>
        <path d="M50 72 Q46 58 50 46" stroke={TINTA} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M50 72 Q46 58 50 46" stroke={HOJA} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 56 Q38 52 34 42 Q46 42 50 56 Z" fill={HOJA} stroke={TINTA} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
    );
  }
  if (etapa === 1) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 74px" }}>
        <path d="M50 74 Q43 48 50 26" stroke={TINTA} strokeWidth="5.5" fill="none" strokeLinecap="round" />
        <path d="M50 74 Q43 48 50 26" stroke={HOJA} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        {[
          { x: 30, y: 48, r: -30 },
          { x: 70, y: 42, r: 30 },
          { x: 36, y: 60, r: -20 },
          { x: 64, y: 58, r: 20 },
        ].map((h, i) => (
          <g key={i} transform={`rotate(${h.r} ${h.x} ${h.y})`}>
            <ellipse cx={h.x} cy={h.y} rx="13" ry="7" fill={HOJA} stroke={TINTA} strokeWidth="2.5" />
          </g>
        ))}
      </g>
    );
  }
  return (
    <g className="brote-listo" style={{ transformOrigin: "50px 76px" }}>
      <path d="M50 76 Q44 44 50 20" stroke={TINTA} strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M50 76 Q44 44 50 20" stroke={HOJA} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {[0, 1, 2].map((i) => {
        const cx = 50 + (i % 2 === 0 ? -15 : 15);
        const cy = 34 + i * 12;
        return (
          <g key={i} transform={`rotate(${i % 2 === 0 ? -30 : 30} ${cx} ${cy})`}>
            <ellipse cx={cx} cy={cy} rx="9" ry="14" fill={SELLO} stroke={TINTA} strokeWidth="2.5" />
          </g>
        );
      })}
      <circle cx="50" cy="22" r="7" fill={SELLO} stroke={TINTA} strokeWidth="2.5" />
    </g>
  );
}

function PlantaPodrida() {
  return (
    <g>
      <path d="M50 76 Q56 56 66 50" stroke={TINTA} strokeWidth="5.5" fill="none" strokeLinecap="round" />
      <path d="M50 76 Q56 56 66 50" stroke={MARCHITO} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <ellipse cx="68" cy="52" rx="8" ry="12" transform="rotate(60 68 52)" fill={MARCHITO} stroke={TINTA} strokeWidth="2.5" />
      <path d="M40 74 Q34 66 30 70" stroke={TINTA} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M36 62 l6 6 M42 62 l-6 6" stroke={TINTA} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Maleza() {
  return (
    <g transform="translate(78 84)">
      {[-9, -3, 3, 9].map((dx, i) => (
        <path
          key={i}
          d={`M${dx} 0 L${dx + (i % 2 ? 4 : -4)} ${-14 - (i % 3) * 3} L${dx + 3} 0 Z`}
          fill={HOJA_OSCURA}
          stroke={TINTA}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ))}
    </g>
  );
}

function Barra({ y, valor, color }: { y: number; valor: number; color: string }) {
  return (
    <g transform={`translate(24 ${y})`}>
      <rect width="52" height="6" fill={PAPEL} stroke={TINTA} strokeWidth="1.5" />
      <rect x="1" y="1" width={Math.max(0, Math.min(50, (valor / 100) * 50))} height="4" fill={color} />
    </g>
  );
}

export default function Maceta({ x, y, maceta, etapa, destacada, rotulo }: Props) {
  const { fase } = maceta;
  const ancho = rotulo ? rotulo.texto.length * 8.4 + 14 : 0;

  return (
    <g transform={`translate(${x - 50} ${y - 84})`}>
      {destacada && (
        <ellipse cx="50" cy="82" rx="42" ry="11" fill="none" stroke={TINTA} strokeWidth="2.5" strokeDasharray="5 5" />
      )}
      <ellipse cx="50" cy="83" rx="30" ry="6" fill={TINTA} opacity="0.22" />
      <path d="M26 66 L32 84 Q50 90 68 84 L74 66 Z" fill={BARRO} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="50" cy="66" rx="24" ry="8" fill={BARRO_OSCURO} stroke={TINTA} strokeWidth="3" />
      <ellipse cx="50" cy="65" rx="19" ry="5.5" fill="#3a2a18" />
      {fase === "vacia" && (
        <g stroke={TINTA} strokeWidth="1.6" opacity="0.6" strokeLinecap="round">
          <path d="M38 65 h6" />
          <path d="M48 63 h7" />
          <path d="M58 66 h6" />
        </g>
      )}
      {fase === "creciendo" && <Planta etapa={etapa} />}
      {fase === "lista" && <Planta etapa={2} />}
      {fase === "podrida" && <PlantaPodrida />}
      {fase === "creciendo" && maceta.maleza && <Maleza />}
      {fase === "creciendo" && (
        <>
          <Barra y={-14} valor={maceta.agua} color={AGUA} />
          <Barra y={-6} valor={maceta.vida} color={HOJA} />
        </>
      )}
      {fase === "lista" && (
        <g transform="translate(78 26) rotate(-12)">
          <circle r="11" fill={PAPEL} stroke={SELLO} strokeWidth="2.5" />
          <path d="M-4 0 L-1 4 L5 -4" stroke={SELLO} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {rotulo && (
        <g transform={`translate(${50 - ancho / 2} ${fase === "creciendo" ? -38 : -22})`}>
          <rect
            width={ancho}
            height="20"
            fill={rotulo.urgente ? BARRO : PAPEL}
            stroke={TINTA}
            strokeWidth="2"
          />
          <text
            x={ancho / 2}
            y="14.5"
            textAnchor="middle"
            fontSize="13"
            fontWeight="700"
            fill={rotulo.urgente ? PAPEL : TINTA}
            style={{ fontFamily: "'Space Mono', monospace" }}
          >
            {rotulo.texto}
          </text>
        </g>
      )}
    </g>
  );
}
