import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import type { PointerEvent, ReactNode } from "react";

export type Flecha = "arriba" | "abajo" | "izq" | "der";

type Props = {
  onFlecha: (flecha: Flecha, apretada: boolean) => void;
  onAccion: () => void;
  etiquetaAccion: string;
  accionActiva: boolean;
};

function Tecla({
  children,
  flecha,
  onFlecha,
  area,
}: {
  children: ReactNode;
  flecha: Flecha;
  onFlecha: Props["onFlecha"];
  area: string;
}) {
  function apretar(ev: PointerEvent<HTMLButtonElement>) {
    ev.currentTarget.setPointerCapture(ev.pointerId);
    onFlecha(flecha, true);
  }
  function soltar() {
    onFlecha(flecha, false);
  }
  return (
    <button
      type="button"
      aria-label={flecha}
      onPointerDown={apretar}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onLostPointerCapture={soltar}
      onContextMenu={(ev) => ev.preventDefault()}
      className={`${area} grid h-14 w-14 touch-none select-none place-items-center border-2 border-[#2b2013] bg-[#ddc98a] text-[#2b2013] shadow-[3px_3px_0_#2b2013] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#2b2013]`}
    >
      {children}
    </button>
  );
}

export default function ControlesTactiles({ onFlecha, onAccion, etiquetaAccion, accionActiva }: Props) {
  return (
    <div className="mt-4 flex items-center justify-between gap-4 px-2">
      <div
        className="grid gap-1"
        style={{
          gridTemplateAreas: '". arriba ." "izq . der" ". abajo ."',
          gridTemplateColumns: "repeat(3, 3.5rem)",
        }}
      >
        <Tecla flecha="arriba" onFlecha={onFlecha} area="[grid-area:arriba]">
          <ArrowUp size={22} />
        </Tecla>
        <Tecla flecha="izq" onFlecha={onFlecha} area="[grid-area:izq]">
          <ArrowLeft size={22} />
        </Tecla>
        <Tecla flecha="der" onFlecha={onFlecha} area="[grid-area:der]">
          <ArrowRight size={22} />
        </Tecla>
        <Tecla flecha="abajo" onFlecha={onFlecha} area="[grid-area:abajo]">
          <ArrowDown size={22} />
        </Tecla>
      </div>
      <button
        type="button"
        onPointerDown={(ev) => {
          ev.preventDefault();
          onAccion();
        }}
        onContextMenu={(ev) => ev.preventDefault()}
        className={`grid h-24 w-24 touch-none select-none place-items-center rounded-full border-[3px] border-[#2b2013] px-2 text-center font-display text-sm font-bold leading-tight text-[#2b2013] shadow-[4px_4px_0_#2b2013] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#2b2013] ${
          accionActiva ? "bg-[#b8791e]" : "bg-[#cbb473] opacity-80"
        }`}
      >
        {etiquetaAccion}
      </button>
    </div>
  );
}
