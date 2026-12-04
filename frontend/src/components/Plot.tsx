export type EstadoParcela = "vacia" | "creciendo" | "lista";

type Props = {
  estado: EstadoParcela;
  etapa: 0 | 1 | 2;
  transcurridos: number;
  cicloLedgers: number;
  seleccionada: boolean;
  onClick: () => void;
};

function Planta({ etapa }: { etapa: 0 | 1 | 2 }) {
  if (etapa === 0) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 70px" }}>
        <path d="M50 70 Q 46 56 50 46" stroke="#86efac" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 56 Q 40 52 36 42" stroke="#4ade80" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 52 Q 60 48 64 40" stroke="#4ade80" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (etapa === 1) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 72px" }}>
        <path d="M50 72 Q 44 48 50 28" stroke="#22c55e" strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="34" cy="46" rx="13" ry="7" fill="#4ade80" transform="rotate(-35 34 46)" />
        <ellipse cx="66" cy="42" rx="13" ry="7" fill="#4ade80" transform="rotate(35 66 42)" />
        <ellipse cx="40" cy="58" rx="11" ry="6" fill="#22c55e" transform="rotate(-25 40 58)" />
        <ellipse cx="60" cy="56" rx="11" ry="6" fill="#22c55e" transform="rotate(25 60 56)" />
      </g>
    );
  }
  return (
    <g className="brote-listo" style={{ transformOrigin: "50px 74px" }}>
      <path d="M50 74 Q 44 44 50 22" stroke="#16a34a" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <ellipse
          key={i}
          cx={50 + (i % 2 === 0 ? -16 : 16)}
          cy={32 + i * 11}
          rx="10"
          ry="15"
          fill="#a3e635"
          stroke="#65a30d"
          strokeWidth="1.5"
          transform={`rotate(${i % 2 === 0 ? -28 : 28} ${50 + (i % 2 === 0 ? -16 : 16)} ${32 + i * 11})`}
        />
      ))}
      <circle cx="50" cy="24" r="7" fill="#d9f99d" />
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
  return (
    <button
      type="button"
      onClick={onClick}
      title={
        estado === "creciendo"
          ? `Creciendo… ${transcurridos}/${cicloLedgers} ledgers`
          : estado === "lista"
            ? "Lista para cosechar"
            : "Parcela vacía — sembrar"
      }
      className={`relative h-24 w-24 overflow-visible rounded-xl transition sm:h-28 sm:w-28 ${
        seleccionada ? "drop-shadow-[0_0_12px_rgba(163,230,53,0.55)]" : ""
      } ${estado === "lista" ? "drop-shadow-[0_0_10px_rgba(250,204,21,0.4)]" : ""}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <radialGradient id={`maceta-${estado}`} cx="50%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#1e2b22" />
            <stop offset="100%" stopColor="#0a120d" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="80" rx="44" ry="13" fill="#000" opacity="0.55" />
        <ellipse
          cx="50"
          cy="72"
          rx="42"
          ry="22"
          fill={`url(#maceta-${estado})`}
          stroke={seleccionada ? "#a3e635" : estado === "lista" ? "#facc15" : "#2d4a37"}
          strokeWidth={seleccionada || estado === "lista" ? 2.5 : 1.5}
        />
        {estado === "vacia" && (
          <>
            <circle cx="28" cy="76" r="1.6" fill="#4ade80" opacity="0.7" />
            <circle cx="70" cy="70" r="1.3" fill="#a855f7" opacity="0.6" />
            <circle cx="52" cy="84" r="1.1" fill="#4ade80" opacity="0.5" />
          </>
        )}
        {estado !== "vacia" && <Planta etapa={etapa} />}
      </svg>
    </button>
  );
}
