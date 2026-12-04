export default function Granjero({ caminando }: { caminando: boolean }) {
  return (
    <svg
      viewBox="0 0 60 70"
      className={`h-16 w-16 sm:h-20 sm:w-20 ${caminando ? "granjero-bob" : ""}`}
    >
      <ellipse cx="30" cy="66" rx="15" ry="3" fill="#2b2013" opacity="0.3" />
      <g className={caminando ? "pierna-izq" : ""} style={{ transformOrigin: "24px 48px" }}>
        <rect x="20" y="46" width="7" height="18" rx="2" fill="#9c5234" stroke="#2b2013" strokeWidth="2" />
      </g>
      <g className={caminando ? "pierna-der" : ""} style={{ transformOrigin: "36px 48px" }}>
        <rect x="33" y="46" width="7" height="18" rx="2" fill="#9c5234" stroke="#2b2013" strokeWidth="2" />
      </g>
      <rect x="16" y="28" width="28" height="24" rx="4" fill="#3e6b35" stroke="#2b2013" strokeWidth="2.5" />
      <path d="M16 36 H44" stroke="#2b2013" strokeWidth="2" />
      <g className={caminando ? "brazo-der" : ""} style={{ transformOrigin: "42px 32px" }}>
        <rect x="40" y="30" width="6" height="16" rx="2" fill="#3e6b35" stroke="#2b2013" strokeWidth="2" />
      </g>
      <g className={caminando ? "brazo-izq" : ""} style={{ transformOrigin: "18px 32px" }}>
        <rect x="14" y="30" width="6" height="16" rx="2" fill="#3e6b35" stroke="#2b2013" strokeWidth="2" />
      </g>
      <circle cx="30" cy="18" r="12" fill="#e8bd8f" stroke="#2b2013" strokeWidth="2.5" />
      <ellipse cx="30" cy="11" rx="19" ry="5" fill="#b8791e" stroke="#2b2013" strokeWidth="2.5" />
      <path d="M19 11 Q19 -1 30 -1 Q41 -1 41 11 Z" fill="#cf9a3e" stroke="#2b2013" strokeWidth="2.5" />
      <circle cx="25" cy="19" r="1.6" fill="#2b2013" />
      <circle cx="35" cy="19" r="1.6" fill="#2b2013" />
      <path d="M25 24 Q30 27 35 24" stroke="#2b2013" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
