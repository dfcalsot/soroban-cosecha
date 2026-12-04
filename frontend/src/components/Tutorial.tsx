type Props = { onCerrar: () => void };

const PASOS: { titulo: string; texto: string }[] = [
  {
    titulo: "Caminá por el campo",
    texto: "WASD o las flechas. En el celular, la cruceta de abajo. Podés recorrerlo sin wallet.",
  },
  {
    titulo: "Sembrá",
    texto:
      "Junto a una maceta vacía apretá E o Espacio (botón de acción en el celular). Ahí se pide la wallet: la siembra cuesta 5 USDC de Testnet.",
  },
  {
    titulo: "Cuidá la planta",
    texto:
      "Llená la regadera en el pozo y regá cuando baje el agua. Arrancá la maleza que roba agua. Si llega un cuervo, acercate para espantarlo.",
  },
  {
    titulo: "Cosechá a tiempo",
    texto:
      "Al madurar tenés unos 5 minutos. Si pasa el plazo la planta se pudre y los 5 USDC van a la tesorería; ahí queda «Compostar» para liberar la parcela.",
  },
  {
    titulo: "Qué decide el dinero",
    texto:
      "Las estrellas y los puntos son tuyos y se guardan en este navegador. El contrato no puede ver lo que hacés acá, así que el resultado real (70 % de éxito, o se devuelve todo) lo decide solo él.",
  },
];

export default function Tutorial({ onCerrar }: Props) {
  return (
    <div className="absolute inset-0 z-10 flex items-start justify-center overflow-hidden bg-[#2b2013]/55 p-3 sm:items-center">
      <div
        role="dialog"
        aria-label="Cómo se juega"
        className="w-full max-w-md border-[3px] border-[#2b2013] bg-[#ddc98a] p-4 shadow-[5px_5px_0_#2b2013] sm:p-5"
      >
        <h2 className="font-display text-xl font-bold text-[#2b2013]">Cómo se juega</h2>
        <ol className="mt-3 space-y-2.5">
          {PASOS.map((paso, i) => (
            <li key={paso.titulo} className="flex gap-3 text-sm leading-snug text-[#2b2013]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-[#2b2013] bg-[#b8791e] font-dato text-xs font-bold">
                {i + 1}
              </span>
              <span>
                <b>{paso.titulo}.</b> {paso.texto}
              </span>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={onCerrar}
          className="mt-4 w-full border-2 border-[#2b2013] bg-[#b8791e] px-4 py-2 font-display text-base font-bold text-[#2b2013] shadow-[3px_3px_0_#2b2013] transition hover:bg-[#a66c19] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#2b2013]"
        >
          A la parcela
        </button>
      </div>
    </div>
  );
}
