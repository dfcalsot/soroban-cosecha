import { useState } from "react";
import Plot, { type EstadoParcela } from "./Plot";
import Granjero from "./Granjero";
import type { Parcela } from "../lib/cosecha";

const TAMANO_TILE = 96; // px -- coincide con el h-24/w-24 de Plot
const GAP = 8;
const COLUMNAS = 3;
const DURACION_CAMINATA_MS = 420;

type Props = {
  parcelas: (Parcela | null)[];
  ledgerActual: number | null;
  cicloLedgers: number;
  ocupado: boolean;
  onSembrar: (plotId: number) => void;
  onCosechar: (plotId: number) => void;
};

function estadoDe(
  parcela: Parcela | null,
  ledgerActual: number | null,
  cicloLedgers: number,
): { estado: EstadoParcela; etapa: 0 | 1 | 2; transcurridos: number } {
  if (!parcela || ledgerActual === null) {
    return { estado: "vacia", etapa: 0, transcurridos: 0 };
  }
  const transcurridos = Math.max(0, ledgerActual - parcela.plantada_en);
  if (transcurridos >= cicloLedgers) {
    return { estado: "lista", etapa: 2, transcurridos };
  }
  const progreso = transcurridos / cicloLedgers;
  const etapa = progreso > 0.66 ? 2 : progreso > 0.33 ? 1 : 0;
  return { estado: "creciendo", etapa, transcurridos };
}

export default function GameWorld({
  parcelas,
  ledgerActual,
  cicloLedgers,
  ocupado,
  onSembrar,
  onCosechar,
}: Props) {
  const [posicion, setPosicion] = useState(0);
  const [caminando, setCaminando] = useState(false);

  function irA(plotId: number, luego: () => void) {
    if (ocupado || caminando) return;
    setCaminando(true);
    setPosicion(plotId);
    window.setTimeout(() => {
      setCaminando(false);
      luego();
    }, DURACION_CAMINATA_MS);
  }

  function clicParcela(plotId: number) {
    const { estado } = estadoDe(parcelas[plotId], ledgerActual, cicloLedgers);
    if (estado === "creciendo") {
      irA(plotId, () => {});
      return;
    }
    irA(plotId, () => {
      if (estado === "vacia") onSembrar(plotId);
      else onCosechar(plotId);
    });
  }

  const avatarLeft = (posicion % COLUMNAS) * (TAMANO_TILE + GAP);
  const avatarTop = Math.floor(posicion / COLUMNAS) * (TAMANO_TILE + GAP);

  return (
    <div className="relative mx-auto" style={{ width: COLUMNAS * TAMANO_TILE + (COLUMNAS - 1) * GAP }}>
      <div className="grid grid-cols-3 gap-2">
        {parcelas.map((parcela, plotId) => {
          const { estado, etapa, transcurridos } = estadoDe(parcela, ledgerActual, cicloLedgers);
          return (
            <Plot
              key={plotId}
              estado={estado}
              etapa={etapa}
              transcurridos={transcurridos}
              cicloLedgers={cicloLedgers}
              seleccionada={posicion === plotId}
              onClick={() => clicParcela(plotId)}
            />
          );
        })}
      </div>
      <div
        className="pointer-events-none absolute flex items-end justify-center transition-all ease-out"
        style={{
          left: avatarLeft,
          top: avatarTop,
          width: TAMANO_TILE,
          height: TAMANO_TILE,
          transitionDuration: `${DURACION_CAMINATA_MS}ms`,
        }}
      >
        <Granjero caminando={caminando} />
      </div>
    </div>
  );
}
