export type EstadoParcela = "vacia" | "creciendo" | "lista";

type Props = {
  estado: EstadoParcela;
  etapa: 0 | 1 | 2;
  transcurridos: number;
  cicloLedgers: number;
  seleccionada: boolean;
  onClick: () => void;
};

const EMOJI_ETAPA = ["🌱", "🌿", "🌾"] as const;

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
      className={`relative flex h-20 w-20 items-center justify-center rounded-lg border-2 text-2xl transition sm:h-24 sm:w-24 ${
        estado === "lista"
          ? "parcela-lista border-amber-400 bg-amber-950/40"
          : estado === "creciendo"
            ? "border-lime-900/50 bg-[#2a2016]"
            : "border-stone-800 bg-[#1c1511] hover:border-lime-800"
      } ${seleccionada ? "ring-2 ring-lime-400" : ""}`}
    >
      {estado === "vacia" && <span className="text-stone-700 text-sm">+</span>}
      {estado === "creciendo" && (
        <span className="brote-hoja text-3xl">{EMOJI_ETAPA[etapa]}</span>
      )}
      {estado === "lista" && <span className="text-3xl">🌾</span>}
    </button>
  );
}
