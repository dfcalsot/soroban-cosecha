import { ExternalLink, Sprout } from "lucide-react";
import { COSECHA_ID, BROTE_ID, explorerContrato, explorerTx } from "../lib/cosecha";
import { formatMonto } from "../lib/format";

export type Movimiento = {
  tipo: "plant" | "harvest";
  plotId: number;
  hash: string;
  detalle: string;
};

type Props = {
  balanceContrato: bigint | null;
  totalPlantadas: bigint | null;
  totalCosechadas: bigint | null;
  broteSupply: bigint | null;
  movimientos: Movimiento[];
};

export default function Transparencia({
  balanceContrato,
  totalPlantadas,
  totalCosechadas,
  broteSupply,
  movimientos,
}: Props) {
  return (
    <section className="rounded-2xl border border-lime-900/40 bg-black/30 p-6">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-lime-500">
        <Sprout size={16} /> Transparencia
      </h2>
      <p className="mt-2 text-xs text-stone-500">
        Nada de esto sale de este panel: es lo que el contrato reporta en vivo, enlazado a
        Stellar Expert para que cualquiera lo revise por su cuenta.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <dt className="text-[0.65rem] uppercase tracking-wide text-stone-500">
            USDC guardado
          </dt>
          <dd className="mt-1 text-lg font-semibold text-stone-100">
            {balanceContrato === null ? "…" : formatMonto(balanceContrato, "USDC")}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] uppercase tracking-wide text-stone-500">
            BROTE emitido
          </dt>
          <dd className="mt-1 text-lg font-semibold text-emerald-400">
            {broteSupply === null ? "…" : formatMonto(broteSupply, "BROTE")}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] uppercase tracking-wide text-stone-500">Sembradas</dt>
          <dd className="mt-1 text-lg font-semibold text-stone-100">
            {totalPlantadas === null ? "…" : totalPlantadas.toString()}
          </dd>
        </div>
        <div>
          <dt className="text-[0.65rem] uppercase tracking-wide text-stone-500">Cosechadas</dt>
          <dd className="mt-1 text-lg font-semibold text-stone-100">
            {totalCosechadas === null ? "…" : totalCosechadas.toString()}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap gap-3 text-xs">
        <a
          href={explorerContrato(COSECHA_ID)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-lime-900/50 px-3 py-1 text-lime-400 hover:border-lime-700 hover:text-lime-300"
        >
          contrato cosecha <ExternalLink size={11} />
        </a>
        <a
          href={explorerContrato(BROTE_ID)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-lime-900/50 px-3 py-1 text-lime-400 hover:border-lime-700 hover:text-lime-300"
        >
          contrato brote <ExternalLink size={11} />
        </a>
      </div>

      {movimientos.length > 0 && (
        <ul className="mt-5 space-y-2 border-t border-stone-800 pt-4 text-xs">
          {movimientos.map((mov) => (
            <li key={mov.hash} className="flex items-center justify-between gap-3">
              <span className="text-stone-400">
                {mov.tipo === "plant" ? "🌱 siembra" : "🌾 cosecha"} · parcela #{mov.plotId} ·{" "}
                {mov.detalle}
              </span>
              <a
                href={explorerTx(mov.hash)}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-stone-600 hover:text-stone-300"
              >
                ver tx <ExternalLink size={10} className="inline" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
