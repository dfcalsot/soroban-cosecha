export default function Granjero({ caminando }: { caminando: boolean }) {
  return (
    <svg
      viewBox="0 0 60 70"
      className={`h-16 w-16 drop-shadow-[0_6px_4px_rgba(0,0,0,0.5)] sm:h-20 sm:w-20 ${
        caminando ? "granjero-bob" : ""
      }`}
    >
      <ellipse cx="30" cy="66" rx="14" ry="3.5" fill="#000" opacity="0.35" />
      <g className={caminando ? "pierna-izq" : ""} style={{ transformOrigin: "24px 48px" }}>
        <rect x="20" y="46" width="7" height="18" rx="3" fill="#4d3b28" />
      </g>
      <g className={caminando ? "pierna-der" : ""} style={{ transformOrigin: "36px 48px" }}>
        <rect x="33" y="46" width="7" height="18" rx="3" fill="#3f3020" />
      </g>
      <rect x="16" y="28" width="28" height="24" rx="8" fill="#3f6212" />
      <rect x="16" y="28" width="28" height="10" rx="5" fill="#4d7c0f" />
      <g className={caminando ? "brazo-der" : ""} style={{ transformOrigin: "42px 32px" }}>
        <rect x="40" y="30" width="6" height="16" rx="3" fill="#4d7c0f" />
      </g>
      <g className={caminando ? "brazo-izq" : ""} style={{ transformOrigin: "18px 32px" }}>
        <rect x="14" y="30" width="6" height="16" rx="3" fill="#3f6212" />
      </g>
      <circle cx="30" cy="18" r="12" fill="#e4b592" />
      <path d="M17 15 Q30 -2 43 15 Q43 8 30 6 Q17 8 17 15 Z" fill="#78350f" />
      <ellipse cx="30" cy="10" rx="17" ry="4.5" fill="#92400e" />
      <circle cx="25" cy="19" r="1.4" fill="#2a1d13" />
      <circle cx="35" cy="19" r="1.4" fill="#2a1d13" />
      <path d="M25 24 Q30 27 35 24" stroke="#8a4a2f" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
