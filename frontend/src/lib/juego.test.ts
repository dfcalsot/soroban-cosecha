import { describe, expect, it } from "vitest";
import {
  AJUSTE,
  RECT_POZO,
  calidadDe,
  decidirAccion,
  estadoInicial,
  faseSegunLedger,
  moverGranjero,
  objetivoCercano,
  posicionMaceta,
  reducir,
  segundosHastaPudrirse,
  tomarCuidado,
  type CuidadoGuardado,
  type Estado,
  type Granjero,
} from "./juego";

const CICLO = 12;
const VENTANA = 60;

function nuevo(): Estado {
  return estadoInicial({ ciclo: CICLO, ventana: VENTANA, semilla: 7 });
}

function conSiembra(plantadaEn: number, ledger: number, id = 4): Estado {
  const parcelas = Array(9).fill(null);
  parcelas[id] = { plantada_en: plantadaEn };
  return reducir(nuevo(), { tipo: "cadena", ledger, ciclo: CICLO, ventana: VENTANA, parcelas, guardado: {} });
}

function correr(e: Estado, segundos: number, direccion = { x: 0, y: 0 }): Estado {
  let actual = e;
  for (let t = 0; t < segundos; t += 0.05) {
    actual = reducir(actual, { tipo: "tick", dt: 0.05, direccion });
  }
  return actual;
}

function junto(e: Estado, x: number, y: number): Estado {
  return { ...e, granjero: { ...e.granjero, x, y } };
}

describe("movimiento", () => {
  it("camina en la dirección pedida y mira hacia ella", () => {
    const g = moverGranjero({ x: 330, y: 400, dir: "arriba", caminando: false }, { x: 1, y: 0 }, 0.1);
    expect(g.x).toBeGreaterThan(330);
    expect(g.dir).toBe("der");
    expect(g.caminando).toBe(true);
  });

  it("no avanza más rápido en diagonal", () => {
    const recto = moverGranjero({ x: 330, y: 400, dir: "abajo", caminando: false }, { x: 1, y: 0 }, 0.1);
    const diagonal = moverGranjero({ x: 330, y: 400, dir: "abajo", caminando: false }, { x: 1, y: -1 }, 0.1);
    const d = Math.hypot(diagonal.x - 330, diagonal.y - 400);
    expect(d).toBeCloseTo(recto.x - 330, 5);
  });

  it("los bordes del campo lo frenan", () => {
    let g: Granjero = { x: 40, y: 400, dir: "izq", caminando: false };
    for (let i = 0; i < 100; i++) g = moverGranjero(g, { x: -1, y: 0 }, 0.1);
    expect(g.x).toBe(24);
    for (let i = 0; i < 100; i++) g = moverGranjero(g, { x: 0, y: 1 }, 0.1);
    expect(g.y).toBe(424);
  });

  it("no atraviesa una maceta ni el pozo", () => {
    const m = posicionMaceta(4);
    let g: Granjero = { x: m.x, y: m.y + 40, dir: "arriba", caminando: false };
    for (let i = 0; i < 60; i++) g = moverGranjero(g, { x: 0, y: -1 }, 0.05);
    expect(g.y).toBeGreaterThan(m.y);

    let h: Granjero = { x: RECT_POZO.x + 80, y: RECT_POZO.y + 10, dir: "izq", caminando: false };
    for (let i = 0; i < 60; i++) h = moverGranjero(h, { x: -1, y: 0 }, 0.05);
    expect(h.x).toBeGreaterThan(RECT_POZO.x + RECT_POZO.w);
  });

  it("al chocar de frente desliza por el otro eje", () => {
    const m = posicionMaceta(4);
    const g = moverGranjero(
      { x: m.x, y: m.y + 12, dir: "arriba", caminando: false },
      { x: 1, y: -1 },
      0.05,
    );
    expect(g.x).toBeGreaterThan(m.x);
  });
});

describe("objetivo y acción", () => {
  it("lejos de todo no hay objetivo", () => {
    expect(objetivoCercano({ x: 330, y: 410, dir: "arriba", caminando: false })).toBeNull();
  });

  it("junto a una maceta vacía la acción es sembrar", () => {
    const m = posicionMaceta(4);
    const e = junto(nuevo(), m.x, m.y + 14);
    expect(objetivoCercano(e.granjero)).toEqual({ tipo: "maceta", id: 4 });
    expect(decidirAccion(e)).toEqual({ tipo: "sembrar", id: 4 });
  });

  it("junto al pozo llena la regadera, y si ya está llena avisa", () => {
    const base = junto(nuevo(), RECT_POZO.x + RECT_POZO.w + 14, RECT_POZO.y + 10);
    expect(decidirAccion(base)).toMatchObject({ tipo: "avisar" });
    expect(decidirAccion({ ...base, regadera: 1 })).toEqual({ tipo: "llenar" });
    expect(reducir({ ...base, regadera: 1 }, { tipo: "aplicar", intencion: { tipo: "llenar" } }).regadera).toBe(
      AJUSTE.riegosPorLlenada,
    );
  });

  it("la planta madura se cosecha y la podrida se composta", () => {
    const m = posicionMaceta(4);
    const lista = junto(conSiembra(100, 100 + CICLO + 3), m.x, m.y + 14);
    expect(decidirAccion(lista)).toEqual({ tipo: "cosechar", id: 4 });
    const podrida = junto(conSiembra(100, 100 + CICLO + VENTANA + 2), m.x, m.y + 14);
    expect(podrida.macetas[4].fase).toBe("podrida");
    expect(decidirAccion(podrida)).toEqual({ tipo: "compostar", id: 4 });
  });
});

describe("fases según los ledgers del contrato", () => {
  it("coincide con los límites del contrato", () => {
    expect(faseSegunLedger(CICLO - 1, CICLO, VENTANA)).toBe("creciendo");
    expect(faseSegunLedger(CICLO, CICLO, VENTANA)).toBe("lista");
    expect(faseSegunLedger(CICLO + VENTANA, CICLO, VENTANA)).toBe("lista");
    expect(faseSegunLedger(CICLO + VENTANA + 1, CICLO, VENTANA)).toBe("podrida");
  });

  it("la cuenta regresiva baja con el tiempo real", () => {
    const e = conSiembra(100, 100 + CICLO);
    const antes = segundosHastaPudrirse(e, 4)!;
    const despues = segundosHastaPudrirse(correr(e, 10), 4)!;
    expect(antes - despues).toBeCloseTo(10, 0);
  });

  it("pasa a podrida sola cuando se acaba la ventana", () => {
    const e = conSiembra(100, 100 + CICLO + VENTANA);
    expect(e.macetas[4].fase).toBe("lista");
    expect(correr(e, 12).macetas[4].fase).toBe("podrida");
  });

  it("sembrar de nuevo reinicia el cuidado y soltar la parcela la vacía", () => {
    const e = correr(conSiembra(100, 100), 20);
    expect(e.macetas[4].agua).toBeLessThan(AJUSTE.aguaInicial);
    const vaciada = reducir(e, {
      tipo: "cadena",
      ledger: 110,
      ciclo: CICLO,
      ventana: VENTANA,
      parcelas: Array(9).fill(null),
      guardado: {},
    });
    expect(vaciada.macetas[4].fase).toBe("vacia");
  });

  it("al recargar la página, restaura el cuidado guardado de esa misma siembra", () => {
    const antesDeRecargar = correr(conSiembra(100, 100), 30);
    const guardado = tomarCuidado(antesDeRecargar.macetas[4], antesDeRecargar.reloj)!;

    const recienCargado = estadoInicial({ ciclo: CICLO, ventana: VENTANA, semilla: 7 });
    const datos: Record<number, CuidadoGuardado> = { 4: guardado };
    const restaurada = reducir(recienCargado, {
      tipo: "cadena",
      ledger: 130,
      ciclo: CICLO,
      ventana: VENTANA,
      parcelas: Array(9).fill(null).map((_, id) => (id === 4 ? { plantada_en: 100 } : null)),
      guardado: datos,
    });

    expect(restaurada.macetas[4].agua).toBeCloseTo(antesDeRecargar.macetas[4].agua, 5);
    expect(restaurada.macetas[4].maleza).toBe(antesDeRecargar.macetas[4].maleza);
    expect(restaurada.macetas[4].vidaSuma).toBeCloseTo(antesDeRecargar.macetas[4].vidaSuma, 5);
  });
});

describe("cuidado de la planta", () => {
  it("el agua baja con el tiempo y más rápido con maleza", () => {
    const e = conSiembra(100, 100);
    const seco = correr({ ...e, macetas: e.macetas.map((m) => ({ ...m, proximaMaleza: Infinity, proximoCuervo: Infinity })) }, 10);
    const conMaleza = correr(
      { ...e, macetas: e.macetas.map((m) => ({ ...m, maleza: true, proximoCuervo: Infinity })) },
      10,
    );
    expect(seco.macetas[4].agua).toBeCloseTo(AJUSTE.aguaInicial - AJUSTE.caidaAgua * 10, 0);
    expect(conMaleza.macetas[4].agua).toBeLessThan(seco.macetas[4].agua);
  });

  it("sin agua la planta pierde vida", () => {
    const e = conSiembra(100, 100);
    const sinAgua: Estado = {
      ...e,
      macetas: e.macetas.map((m) => ({ ...m, agua: 0, proximaMaleza: Infinity, proximoCuervo: Infinity })),
    };
    expect(correr(sinAgua, 5).macetas[4].vida).toBeLessThan(80);
  });

  it("regar sube el agua, gasta un riego y da puntos", () => {
    const e = { ...conSiembra(100, 100), regadera: 3 };
    const regada = reducir(e, { tipo: "aplicar", intencion: { tipo: "regar", id: 4 } });
    expect(regada.macetas[4].agua).toBe(AJUSTE.aguaInicial + AJUSTE.riego > 100 ? 100 : AJUSTE.aguaInicial + AJUSTE.riego);
    expect(regada.regadera).toBe(2);
    expect(regada.puntos).toBe(AJUSTE.puntosRiego);
  });

  it("con la regadera vacía no se riega", () => {
    const e = { ...conSiembra(100, 100), regadera: 0 };
    const m = posicionMaceta(4);
    expect(decidirAccion(junto(e, m.x, m.y + 14))).toMatchObject({ tipo: "avisar" });
    expect(reducir(e, { tipo: "aplicar", intencion: { tipo: "regar", id: 4 } }).macetas[4].agua).toBe(
      AJUSTE.aguaInicial,
    );
  });

  it("sale maleza a su hora y arrancarla da puntos y la quita", () => {
    const e = conSiembra(100, 100);
    const luego = correr(e, AJUSTE.primeraMaleza[1] + 1);
    expect(luego.macetas[4].maleza).toBe(true);
    const m = posicionMaceta(4);
    const junto4 = junto(luego, m.x, m.y + 14);
    expect(decidirAccion(junto4)).toEqual({ tipo: "arrancar", id: 4 });
    const limpia = reducir(junto4, { tipo: "aplicar", intencion: { tipo: "arrancar", id: 4 } });
    expect(limpia.macetas[4].maleza).toBe(false);
    expect(limpia.puntos).toBe(luego.puntos + AJUSTE.puntosMaleza);
  });
});

describe("cuervos", () => {
  function conCuervoPicoteando(): Estado {
    const e = conSiembra(100, 100);
    const m = posicionMaceta(4);
    return {
      ...e,
      macetas: e.macetas.map((x, id) =>
        id === 4
          ? {
              ...x,
              proximaMaleza: Infinity,
              cuervo: { x: m.x, y: m.y - 40, estado: "picoteando", sentido: 1 },
            }
          : x,
      ),
    };
  }

  it("un cuervo lejos del granjero quita vida", () => {
    const e = conCuervoPicoteando();
    const luego = correr(junto(e, 30, 420), 3);
    expect(luego.macetas[4].vida).toBeLessThan(90);
  });

  it("si el granjero se acerca lo espanta, suma puntos y la planta se salva", () => {
    const m = posicionMaceta(4);
    const e = junto(conCuervoPicoteando(), m.x, m.y + 14);
    const luego = correr(e, 0.1);
    expect(luego.macetas[4].cuervo?.estado).toBe("huyendo");
    expect(luego.puntos).toBe(AJUSTE.puntosCuervo);
    expect(luego.macetas[4].vida).toBeGreaterThan(95);
    const despues = correr(luego, 4);
    expect(despues.macetas[4].cuervo).toBeNull();
  });

  it("llega volando desde afuera hasta la planta", () => {
    const e = conSiembra(100, 100);
    const listo = {
      ...e,
      macetas: e.macetas.map((x, id) => (id === 4 ? { ...x, proximoCuervo: 0, proximaMaleza: Infinity } : x)),
    };
    const lejos = junto(listo, 30, 424);
    const inicio = correr(lejos, 0.1);
    expect(inicio.macetas[4].cuervo?.estado).toBe("llegando");
    expect(correr(lejos, 6).macetas[4].cuervo?.estado).toBe("picoteando");
  });
});

describe("cosecha y puntaje", () => {
  it("la calidad sale de la vida promedio", () => {
    const base = conSiembra(100, 100).macetas[4];
    expect(calidadDe({ ...base, vidaSuma: 90 * 10, segundosCuidada: 10 })).toBe(3);
    expect(calidadDe({ ...base, vidaSuma: 60 * 10, segundosCuidada: 10 })).toBe(2);
    expect(calidadDe({ ...base, vidaSuma: 30 * 10, segundosCuidada: 10 })).toBe(1);
    expect(calidadDe({ ...base, vidaSuma: 5 * 10, segundosCuidada: 10 })).toBe(0);
  });

  it("cosechar suma puntos por estrella, libera la maceta y cuenta la cosecha", () => {
    const e = conSiembra(100, 100 + CICLO);
    const cuidada = {
      ...e,
      macetas: e.macetas.map((m, id) => (id === 4 ? { ...m, vidaSuma: 1000, segundosCuidada: 10 } : m)),
    };
    const luego = reducir(cuidada, { tipo: "cosechada", id: 4, podrida: false });
    expect(luego.puntos).toBe(AJUSTE.puntosCosechaBase + AJUSTE.puntosPorEstrella * 3);
    expect(luego.cosechas).toBe(1);
    expect(luego.estrellas).toBe(3);
    expect(luego.macetas[4].fase).toBe("vacia");
  });

  it("una cosecha podrida no da puntos", () => {
    const e = conSiembra(100, 100 + CICLO + VENTANA + 2);
    const luego = reducir(e, { tipo: "cosechada", id: 4, podrida: true });
    expect(luego.puntos).toBe(0);
    expect(luego.cosechas).toBe(0);
    expect(luego.macetas[4].fase).toBe("vacia");
  });

  it("compostar libera la parcela", () => {
    const e = conSiembra(100, 100 + CICLO + VENTANA + 2);
    expect(reducir(e, { tipo: "compostada", id: 4 }).macetas[4].fase).toBe("vacia");
  });
});
