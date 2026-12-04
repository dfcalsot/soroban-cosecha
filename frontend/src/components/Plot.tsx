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
      <g className="brote-crece" style={{ transformOrigin: "50px 72px" }}>
        <path d="M50 72 Q 46 58 50 48" stroke="#4d7c0f" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 58 Q 40 54 36 44" stroke="#65a30d" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M50 54 Q 60 50 64 42" stroke="#65a30d" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (etapa === 1) {
    return (
      <g className="brote-crece" style={{ transformOrigin: "50px 74px" }}>
        <path d="M50 74 Q 44 50 50 30" stroke="#3f6212" strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="34" cy="48" rx="13" ry="7" fill="#65a30d" transform="rotate(-35 34 48)" />
        <ellipse cx="66" cy="44" rx="13" ry="7" fill="#65a30d" transform="rotate(35 66 44)" />
        <ellipse cx="40" cy="60" rx="11" ry="6" fill="#4d7c0f" transform="rotate(-25 40 60)" />
        <ellipse cx="60" cy="58" rx="11" ry="6" fill="#4d7c0f" transform="rotate(25 60 58)" />
      </g>
    );
  }
  return (
    <g className="brote-listo" style={{ transformOrigin: "50px 76px" }}>
      <path d="M50 76 Q 44 46 50 24" stroke="#854d0e" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[0, 1, 2, 3].map((i) => (
        <ellipse
          key={i}
          cx={50 + (i % 2 === 0 ? -16 : 16)}
          cy={34 + i * 11}
          rx="10"
          ry="15"
          fill="#f59e0b"
          stroke="#b45309"
          strokeWidth="1.5"
          transform={`rotate(${i % 2 === 0 ? -28 : 28} ${50 + (i % 2 === 0 ? -16 : 16)} ${34 + i * 11})`}
        />
      ))}
      <circle cx="50" cy="26" r="7" fill="#fbbf24" />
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
        seleccionada ? "drop-shadow-[0_0_10px_rgba(190,242,100,0.45)]" : ""
      }`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full">
        <defs>
          <radialGradient id={`tierra-${estado}`} cx="50%" cy="38%" r="65%">
            <stop offset="0%" stopColor="#4a3524" />
            <stop offset="100%" stopColor="#2a1d13" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="80" rx="44" ry="13" fill="#140d08" opacity="0.5" />
        <ellipse
          cx="50"
          cy="72"
          rx="42"
          ry="22"
          fill={`url(#tierra-${estado})`}
          stroke={seleccionada ? "#a3e635" : "#5c4328"}
          strokeWidth={seleccionada ? 2.5 : 1.5}
        />
        {estado === "vacia" && (
          <>
            <ellipse cx="30" cy="78" rx="4" ry="2.2" fill="#5c4328" />
            <ellipse cx="68" cy="74" rx="3" ry="1.8" fill="#5c4328" />
            <path d="M58 82 q4 -3 8 0" stroke="#3f6212" strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        )}
        {estado !== "vacia" && <Planta etapa={etapa} />}
      </svg>
    </button>
  );
}
