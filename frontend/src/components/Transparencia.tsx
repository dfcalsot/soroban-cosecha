import { ExternalLink, Sprout } from "lucide-react";
import { COSECHA_ID, BROTE_ID, explorerContrato, explorerTx } from "../lib/cosecha";
import { formatMonto } from "../lib/format";

export type Movimiento = {
  tipo: "plant" | "harvest" | "compost";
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

function Renglon({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-baseline justify-between border-b border-dashed border-[#2b2013]/30 py-2 text-sm">
      <dt className="text-[#5a4228]">{etiqueta}</dt>
      <dd className="font-dato text-[#2b2013]">{valor}</dd>
    </div>
  );
}

export default function Transparencia({
  balanceContrato,
  totalPlantadas,
  totalCosechadas,
  broteSupply,
  movimientos,
}: Props) {
  return (
    <section className="border-2 border-[#2b2013] bg-[#e8d9a0] p-6">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#2b2013]">
        <Sprout size={16} className="text-[#3e6b35]" /> Libro de la cooperativa
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-[#5a4228]">
        Nada de esto sale de este panel: es lo que el contrato reporta en vivo, enlazado a
        Stellar Expert para que cualquiera lo revise por su cuenta.
      </p>

      <dl className="mt-4">
        <Renglon
          etiqueta="USDC guardado"
          valor={balanceContrato === null ? "…" : formatMonto(balanceContrato, "USDC")}
        />
        <Renglon
          etiqueta="BROTE emitido"
          valor={broteSupply === null ? "…" : formatMonto(broteSupply, "BROTE")}
        />
        <Renglon etiqueta="Parcelas sembradas" valor={totalPlantadas === null ? "…" : totalPlantadas.toString()} />
        <Renglon etiqueta="Parcelas cosechadas" valor={totalCosechadas === null ? "…" : totalCosechadas.toString()} />
      </dl>

      <div className="mt-5 flex flex-wrap gap-3 text-xs">
        <a
          href={explorerContrato(COSECHA_ID)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 border border-[#3e6b35] px-3 py-1 text-[#3e6b35] hover:bg-[#3e6b35]/10"
        >
          contrato cosecha <ExternalLink size={11} />
        </a>
        <a
          href={explorerContrato(BROTE_ID)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 border border-[#3e6b35] px-3 py-1 text-[#3e6b35] hover:bg-[#3e6b35]/10"
        >
          contrato brote <ExternalLink size={11} />
        </a>
      </div>

      {movimientos.length > 0 && (
        <ol className="mt-5 space-y-1 border-t-2 border-[#2b2013]/30 pt-4 text-xs">
          {movimientos.map((mov, i) => (
            <li key={mov.hash} className="flex items-center justify-between gap-3 py-1">
              <span className="flex items-baseline gap-2 text-[#2b2013]">
                <span className="font-dato text-[#5a4228]">
                  {(movimientos.length - i).toString().padStart(2, "0")}
                </span>
                {mov.tipo === "plant" ? "siembra" : mov.tipo === "harvest" ? "cosecha" : "compostaje"} — parcela {mov.plotId}, {mov.detalle}
              </span>
              <a
                href={explorerTx(mov.hash)}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 text-[#5a4228] hover:text-[#2b2013]"
              >
                ver tx <ExternalLink size={10} className="inline" />
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
