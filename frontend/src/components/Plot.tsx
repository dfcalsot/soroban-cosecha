export type EstadoParcela = "vacia" | "creciendo" | "lista";

type Props = {
  estado: EstadoParcela;
  etapa: 0 | 1 | 2;
  transcurridos: number;
  cicloLedgers: number;
  seleccionada: boolean;
  onClick: () => void;
};

const TINTA = "#2b2013";
const HOJA = "#3e6b35";
const SELLO = "#b8791e";
const BARRO = "#9c5234";
const BARRO_OSCURO = "#7a3f27";

function Planta({ etapa }: { etapa: 0 | 1 | 2 }) {
  if (etapa === 0) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 72px" }}>
        <path d="M50 72 Q46 58 50 46" stroke={TINTA} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M50 72 Q46 58 50 46" stroke={HOJA} strokeWidth="3" fill="none" strokeLinecap="round" />
        <path
          d="M50 56 Q38 52 34 42 Q46 42 50 56 Z"
          fill={HOJA}
          stroke={TINTA}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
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
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`rotate(${i % 2 === 0 ? -30 : 30} ${50 + (i % 2 === 0 ? -15 : 15)} ${34 + i * 12})`}>
          <ellipse
            cx={50 + (i % 2 === 0 ? -15 : 15)}
            cy={34 + i * 12}
            rx="9"
            ry="14"
            fill={SELLO}
            stroke={TINTA}
            strokeWidth="2.5"
          />
        </g>
      ))}
      <circle cx="50" cy="22" r="7" fill={SELLO} stroke={TINTA} strokeWidth="2.5" />
    </g>
  );
}

export default function Plot({
  estado,
  etapa,
  transcurridos,
  cicloLedgers,
  seleccionada,
  onClick,
}: Props) {
  const progreso = estado === "lista" ? 1 : Math.min(1, transcurridos / cicloLedgers);
  const circunferencia = 2 * Math.PI * 46;
  const anilloColor = estado === "lista" ? SELLO : HOJA;

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        estado === "creciendo"
          ? `Creciendo — ledger ${transcurridos} de ${cicloLedgers}`
          : estado === "lista"
            ? "Lista para cosechar"
            : "Parcela vacía — sembrar"
      }
      className="relative h-24 w-24 overflow-visible sm:h-28 sm:w-28"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        {estado !== "vacia" && (
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={anilloColor}
            strokeWidth={estado === "lista" ? 3 : 2}
            strokeDasharray={circunferencia}
            strokeDashoffset={circunferencia * (1 - progreso)}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            opacity={estado === "lista" ? 1 : 0.7}
          />
        )}
        <ellipse cx="50" cy="83" rx="30" ry="6" fill={TINTA} opacity="0.22" />
        <path
          d="M26 66 L32 84 Q50 90 68 84 L74 66 Z"
          fill={BARRO}
          stroke={TINTA}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <ellipse cx="50" cy="66" rx="24" ry="8" fill={BARRO_OSCURO} stroke={TINTA} strokeWidth="3" />
        <ellipse cx="50" cy="65" rx="19" ry="5.5" fill={seleccionada ? "#5a4228" : "#3a2a18"} />
        {estado === "vacia" && (
          <g stroke={TINTA} strokeWidth="1.6" opacity="0.6" strokeLinecap="round">
            <path d="M38 65 h6" />
            <path d="M48 63 h7" />
            <path d="M58 66 h6" />
          </g>
        )}
        {estado !== "vacia" && <Planta etapa={etapa} />}
        {estado === "lista" && (
          <g transform="translate(76 24) rotate(-12)">
            <circle r="11" fill="#ddc98a" stroke={SELLO} strokeWidth="2.5" />
            <path d="M-4 0 L-1 4 L5 -4" stroke={SELLO} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {seleccionada && (
          <path
            d="M26 66 L32 84 Q50 90 68 84 L74 66 Z"
            fill="none"
            stroke={TINTA}
            strokeWidth="2"
            strokeDasharray="3 4"
            opacity="0.5"
          />
        )}
      </svg>
    </button>
  );
}
