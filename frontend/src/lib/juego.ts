// Lógica pura del campo: movimiento, colisiones, cuidado de las plantas y
// puntaje. No toca la red ni el DOM; la cadena entra por la acción `cadena`
// y el dinero lo mueve el contrato, no este módulo. Lo que pasa acá (agua,
// cuervos, maleza, estrellas) es solo del navegador.

export const MUNDO = { ancho: 640, alto: 440 };
export const LIMITES = { xMin: 24, xMax: 616, yMin: 70, yMax: 424 };
export const NUM_MACETAS = 9;
export const SEGUNDOS_POR_LEDGER = 5;

export const VELOCIDAD_GRANJERO = 150;
const MEDIO_PIE = { ancho: 10, alto: 6 };
export const ALCANCE = 30;
export const RADIO_ESPANTO = 80;

export const AJUSTE = {
  aguaInicial: 60,
  caidaAgua: 1.5,
  caidaAguaConMaleza: 3.4,
  riego: 45,
  riegosPorLlenada: 5,
  vidaPerdidaSinAgua: 5,
  vidaRecuperada: 1,
  umbralRecuperacion: 30,
  picoteo: 7,
  velocidadCuervo: 110,
  velocidadHuida: 190,
  primeraMaleza: [12, 20],
  siguienteMaleza: [14, 24],
  primerCuervo: [20, 34],
  siguienteCuervo: [20, 35],
  puntosRiego: 5,
  puntosMaleza: 10,
  puntosCuervo: 20,
  puntosCosechaBase: 100,
  puntosPorEstrella: 60,
} as const;

export type Direccion = "arriba" | "abajo" | "izq" | "der";
export type FaseMaceta = "vacia" | "creciendo" | "lista" | "podrida";

export type Cuervo = {
  x: number;
  y: number;
  estado: "llegando" | "picoteando" | "huyendo";
  sentido: 1 | -1;
};

export type Maceta = {
  fase: FaseMaceta;
  plantadaEn: number | null;
  agua: number;
  vida: number;
  vidaSuma: number;
  segundosCuidada: number;
  maleza: boolean;
  proximaMaleza: number;
  proximoCuervo: number;
  cuervo: Cuervo | null;
};

export type Granjero = { x: number; y: number; dir: Direccion; caminando: boolean };

export type Estado = {
  granjero: Granjero;
  regadera: number;
  macetas: Maceta[];
  ledger: number | null;
  ciclo: number;
  ventana: number;
  reloj: number;
  semilla: number;
  puntos: number;
  cosechas: number;
  estrellas: number;
  aviso: { texto: string; ttl: number } | null;
};

export type ParcelaCadena = { plantada_en: number };

export type Intencion =
  | { tipo: "sembrar"; id: number }
  | { tipo: "cosechar"; id: number }
  | { tipo: "compostar"; id: number }
  | { tipo: "regar"; id: number }
  | { tipo: "arrancar"; id: number }
  | { tipo: "llenar" }
  | { tipo: "avisar"; texto: string };

export type CuidadoGuardado = {
  plantadaEn: number;
  agua: number;
  vida: number;
  vidaSuma: number;
  segundosCuidada: number;
  maleza: boolean;
  proximaMalezaRestante: number;
  proximoCuervoRestante: number;
  cuervo: Cuervo | null;
};

export type Accion =
  | { tipo: "tick"; dt: number; direccion: { x: number; y: number } }
  | {
      tipo: "cadena";
      ledger: number;
      ciclo: number;
      ventana: number;
      parcelas: (ParcelaCadena | null)[];
      guardado: Record<number, CuidadoGuardado>;
    }
  | { tipo: "aplicar"; intencion: Intencion }
  | { tipo: "cosechada"; id: number; podrida: boolean }
  | { tipo: "compostada"; id: number }
  | { tipo: "aviso"; texto: string };

export type Objetivo = { tipo: "maceta"; id: number } | { tipo: "pozo" };

type Rect = { x: number; y: number; w: number; h: number };

export function posicionMaceta(id: number) {
  return { x: 200 + 140 * (id % 3), y: 135 + 105 * Math.floor(id / 3) };
}

export const POZO = { x: 70, y: 262 };

export function rectMaceta(id: number): Rect {
  const { x, y } = posicionMaceta(id);
  return { x: x - 30, y: y - 20, w: 60, h: 24 };
}

export const RECT_POZO: Rect = { x: POZO.x - 28, y: POZO.y - 22, w: 56, h: 26 };

const OBSTACULOS: Rect[] = [
  ...Array.from({ length: NUM_MACETAS }, (_, id) => rectMaceta(id)),
  RECT_POZO,
];

function pisaObstaculo(x: number, y: number): boolean {
  const izq = x - MEDIO_PIE.ancho;
  const der = x + MEDIO_PIE.ancho;
  const arr = y - MEDIO_PIE.alto;
  const aba = y + MEDIO_PIE.alto;
  return OBSTACULOS.some(
    (r) => der > r.x && izq < r.x + r.w && aba > r.y && arr < r.y + r.h,
  );
}

function distanciaARect(x: number, y: number, r: Rect): number {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
  return Math.hypot(dx, dy);
}

function limitar(valor: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, valor));
}

export function moverGranjero(
  g: Granjero,
  direccion: { x: number; y: number },
  dt: number,
): Granjero {
  const largo = Math.hypot(direccion.x, direccion.y);
  if (largo === 0) return g.caminando ? { ...g, caminando: false } : g;

  const paso = VELOCIDAD_GRANJERO * dt;
  const vx = (direccion.x / largo) * paso;
  const vy = (direccion.y / largo) * paso;

  let x = limitar(g.x + vx, LIMITES.xMin, LIMITES.xMax);
  if (pisaObstaculo(x, g.y)) x = g.x;
  let y = limitar(g.y + vy, LIMITES.yMin, LIMITES.yMax);
  if (pisaObstaculo(x, y)) y = g.y;

  const dir: Direccion =
    Math.abs(direccion.x) > Math.abs(direccion.y)
      ? direccion.x < 0
        ? "izq"
        : "der"
      : direccion.y < 0
        ? "arriba"
        : "abajo";
  return { x, y, dir, caminando: x !== g.x || y !== g.y };
}

export function objetivoCercano(g: Granjero): Objetivo | null {
  let mejor: Objetivo | null = null;
  let distanciaMejor = ALCANCE;
  const dPozo = distanciaARect(g.x, g.y, RECT_POZO);
  if (dPozo <= distanciaMejor) {
    mejor = { tipo: "pozo" };
    distanciaMejor = dPozo;
  }
  for (let id = 0; id < NUM_MACETAS; id++) {
    const d = distanciaARect(g.x, g.y, rectMaceta(id));
    if (d < distanciaMejor) {
      mejor = { tipo: "maceta", id };
      distanciaMejor = d;
    }
  }
  return mejor;
}

export function faseSegunLedger(transcurridos: number, ciclo: number, ventana: number): FaseMaceta {
  if (transcurridos < ciclo) return "creciendo";
  if (transcurridos <= ciclo + ventana) return "lista";
  return "podrida";
}

export function segundosHastaMadurar(e: Estado, id: number): number | null {
  const m = e.macetas[id];
  if (m.plantadaEn === null || e.ledger === null) return null;
  return Math.max(0, (m.plantadaEn + e.ciclo - e.ledger) * SEGUNDOS_POR_LEDGER);
}

export function segundosHastaPudrirse(e: Estado, id: number): number | null {
  const m = e.macetas[id];
  if (m.plantadaEn === null || e.ledger === null) return null;
  return Math.max(0, (m.plantadaEn + e.ciclo + e.ventana + 1 - e.ledger) * SEGUNDOS_POR_LEDGER);
}

export function calidadDe(m: Maceta): 0 | 1 | 2 | 3 {
  const promedio = m.segundosCuidada > 0 ? m.vidaSuma / m.segundosCuidada : 100;
  if (promedio >= 80) return 3;
  if (promedio >= 50) return 2;
  if (promedio >= 20) return 1;
  return 0;
}

function generador(semilla: number) {
  let a = semilla >>> 0;
  return {
    siguiente(): number {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    estado: () => a,
  };
}

type Azar = ReturnType<typeof generador>;

function entre(azar: Azar, [min, max]: readonly [number, number]): number {
  return min + azar.siguiente() * (max - min);
}

function macetaVacia(): Maceta {
  return {
    fase: "vacia",
    plantadaEn: null,
    agua: AJUSTE.aguaInicial,
    vida: 100,
    vidaSuma: 0,
    segundosCuidada: 0,
    maleza: false,
    proximaMaleza: Infinity,
    proximoCuervo: Infinity,
    cuervo: null,
  };
}

function macetaSembrada(plantadaEn: number, fase: FaseMaceta, reloj: number, azar: Azar): Maceta {
  return {
    ...macetaVacia(),
    fase,
    plantadaEn,
    proximaMaleza: reloj + entre(azar, AJUSTE.primeraMaleza),
    proximoCuervo: reloj + entre(azar, AJUSTE.primerCuervo),
  };
}

export function estadoInicial(opciones: {
  ciclo: number;
  ventana: number;
  semilla?: number;
  puntos?: number;
  cosechas?: number;
  estrellas?: number;
}): Estado {
  return {
    granjero: { x: 330, y: 400, dir: "arriba", caminando: false },
    regadera: AJUSTE.riegosPorLlenada,
    macetas: Array.from({ length: NUM_MACETAS }, macetaVacia),
    ledger: null,
    ciclo: opciones.ciclo,
    ventana: opciones.ventana,
    reloj: 0,
    semilla: opciones.semilla ?? 1,
    puntos: opciones.puntos ?? 0,
    cosechas: opciones.cosechas ?? 0,
    estrellas: opciones.estrellas ?? 0,
    aviso: null,
  };
}

function conAviso(e: Estado, texto: string): Estado {
  return { ...e, aviso: { texto, ttl: 3.5 } };
}

export function decidirAccion(e: Estado): Intencion | null {
  const objetivo = objetivoCercano(e.granjero);
  if (!objetivo) return null;

  if (objetivo.tipo === "pozo") {
    return e.regadera >= AJUSTE.riegosPorLlenada
      ? { tipo: "avisar", texto: "La regadera ya está llena." }
      : { tipo: "llenar" };
  }

  const { id } = objetivo;
  const m = e.macetas[id];
  switch (m.fase) {
    case "vacia":
      return { tipo: "sembrar", id };
    case "lista":
      return { tipo: "cosechar", id };
    case "podrida":
      return { tipo: "compostar", id };
    case "creciendo":
      if (m.maleza) return { tipo: "arrancar", id };
      if (m.agua >= 99) return { tipo: "avisar", texto: "Esta planta ya tiene agua de sobra." };
      if (e.regadera <= 0) {
        return { tipo: "avisar", texto: "La regadera está vacía: llenala en el pozo." };
      }
      return { tipo: "regar", id };
  }
}

export function esIntencionDeCadena(i: Intencion): i is Extract<Intencion, { tipo: "sembrar" | "cosechar" | "compostar" }> {
  return i.tipo === "sembrar" || i.tipo === "cosechar" || i.tipo === "compostar";
}

function aplicarIntencion(e: Estado, i: Intencion): Estado {
  switch (i.tipo) {
    case "llenar":
      return conAviso({ ...e, regadera: AJUSTE.riegosPorLlenada }, "Regadera llena.");
    case "avisar":
      return conAviso(e, i.texto);
    case "regar": {
      const m = e.macetas[i.id];
      if (m.fase !== "creciendo" || e.regadera <= 0) return e;
      const macetas = e.macetas.slice();
      macetas[i.id] = { ...m, agua: Math.min(100, m.agua + AJUSTE.riego) };
      return { ...e, macetas, regadera: e.regadera - 1, puntos: e.puntos + AJUSTE.puntosRiego };
    }
    case "arrancar": {
      const m = e.macetas[i.id];
      if (!m.maleza) return e;
      const azar = generador(e.semilla);
      const macetas = e.macetas.slice();
      macetas[i.id] = {
        ...m,
        maleza: false,
        proximaMaleza: e.reloj + entre(azar, AJUSTE.siguienteMaleza),
      };
      return {
        ...e,
        macetas,
        semilla: azar.estado(),
        puntos: e.puntos + AJUSTE.puntosMaleza,
      };
    }
    default:
      return e;
  }
}

function cuidarMaceta(
  m: Maceta,
  id: number,
  e: { reloj: number; granjero: Granjero },
  dt: number,
  azar: Azar,
  efectos: { puntos: number; aviso: string | null },
): Maceta {
  if (m.fase !== "creciendo") {
    return m.cuervo || m.maleza ? { ...m, cuervo: null, maleza: false } : m;
  }

  const agua = Math.max(0, m.agua - (m.maleza ? AJUSTE.caidaAguaConMaleza : AJUSTE.caidaAgua) * dt);
  let vida = m.vida;
  if (agua <= 0) vida -= AJUSTE.vidaPerdidaSinAgua * dt;
  else if (agua > AJUSTE.umbralRecuperacion && !m.cuervo) vida += AJUSTE.vidaRecuperada * dt;

  let maleza = m.maleza;
  const proximaMaleza = m.proximaMaleza;
  if (!maleza && e.reloj >= proximaMaleza) {
    maleza = true;
    efectos.aviso ??= `Salió maleza en la parcela ${id + 1}.`;
  }

  let cuervo = m.cuervo;
  let proximoCuervo = m.proximoCuervo;
  const objetivo = posicionMaceta(id);
  const cuerpo = { x: objetivo.x, y: objetivo.y - 40 };

  if (!cuervo && e.reloj >= proximoCuervo) {
    const desdeIzquierda = azar.siguiente() < 0.5;
    cuervo = {
      x: desdeIzquierda ? -20 : MUNDO.ancho + 20,
      y: 20 + azar.siguiente() * 160,
      estado: "llegando",
      sentido: desdeIzquierda ? 1 : -1,
    };
    efectos.aviso ??= `¡Un cuervo va por la parcela ${id + 1}!`;
  }

  if (cuervo && cuervo.estado !== "huyendo") {
    const cerca = Math.hypot(e.granjero.x - cuervo.x, e.granjero.y - 20 - cuervo.y) < RADIO_ESPANTO;
    if (cerca) {
      cuervo = { ...cuervo, estado: "huyendo", sentido: cuervo.x < e.granjero.x ? -1 : 1 };
      efectos.puntos += AJUSTE.puntosCuervo;
      efectos.aviso = "¡Espantaste un cuervo!";
      proximoCuervo = e.reloj + entre(azar, AJUSTE.siguienteCuervo);
    } else if (cuervo.estado === "llegando") {
      const dx = cuerpo.x - cuervo.x;
      const dy = cuerpo.y - cuervo.y;
      const falta = Math.hypot(dx, dy);
      const paso = AJUSTE.velocidadCuervo * dt;
      cuervo =
        falta <= paso
          ? { ...cuervo, x: cuerpo.x, y: cuerpo.y, estado: "picoteando" }
          : { ...cuervo, x: cuervo.x + (dx / falta) * paso, y: cuervo.y + (dy / falta) * paso };
    } else {
      vida -= AJUSTE.picoteo * dt;
    }
  } else if (cuervo) {
    const x = cuervo.x + cuervo.sentido * AJUSTE.velocidadHuida * dt;
    const y = cuervo.y - 120 * dt;
    cuervo = x < -40 || x > MUNDO.ancho + 40 || y < -40 ? null : { ...cuervo, x, y };
  }

  vida = limitar(vida, 0, 100);
  return {
    ...m,
    agua,
    vida,
    vidaSuma: m.vidaSuma + vida * dt,
    segundosCuidada: m.segundosCuidada + dt,
    maleza,
    proximaMaleza,
    cuervo,
    proximoCuervo,
  };
}

function avanzar(e: Estado, dt: number, direccion: { x: number; y: number }): Estado {
  const azar = generador(e.semilla);
  const reloj = e.reloj + dt;
  const granjero = moverGranjero(e.granjero, direccion, dt);
  const ledger = e.ledger === null ? null : e.ledger + dt / SEGUNDOS_POR_LEDGER;
  const efectos: { puntos: number; aviso: string | null } = { puntos: 0, aviso: null };

  const macetas = e.macetas.map((m, id) => {
    let actual = m;
    if (ledger !== null && m.plantadaEn !== null && m.fase !== "vacia") {
      const fase = faseSegunLedger(ledger - m.plantadaEn, e.ciclo, e.ventana);
      if (fase !== m.fase) actual = { ...m, fase };
    }
    return cuidarMaceta(actual, id, { reloj, granjero }, dt, azar, efectos);
  });

  let aviso = e.aviso && e.aviso.ttl - dt > 0 ? { ...e.aviso, ttl: e.aviso.ttl - dt } : null;
  if (efectos.aviso) aviso = { texto: efectos.aviso, ttl: 3.5 };

  return {
    ...e,
    granjero,
    ledger,
    macetas,
    reloj,
    semilla: azar.estado(),
    puntos: e.puntos + efectos.puntos,
    aviso,
  };
}

function restaurarCuidado(guardado: CuidadoGuardado, fase: FaseMaceta, reloj: number): Maceta {
  return {
    fase,
    plantadaEn: guardado.plantadaEn,
    agua: guardado.agua,
    vida: guardado.vida,
    vidaSuma: guardado.vidaSuma,
    segundosCuidada: guardado.segundosCuidada,
    maleza: guardado.maleza,
    proximaMaleza: reloj + guardado.proximaMalezaRestante,
    proximoCuervo: reloj + guardado.proximoCuervoRestante,
    cuervo: guardado.cuervo,
  };
}

export function tomarCuidado(m: Maceta, reloj: number): CuidadoGuardado | null {
  if (m.plantadaEn === null) return null;
  return {
    plantadaEn: m.plantadaEn,
    agua: m.agua,
    vida: m.vida,
    vidaSuma: m.vidaSuma,
    segundosCuidada: m.segundosCuidada,
    maleza: m.maleza,
    proximaMalezaRestante: m.proximaMaleza - reloj,
    proximoCuervoRestante: m.proximoCuervo - reloj,
    cuervo: m.cuervo,
  };
}

function sincronizarCadena(
  e: Estado,
  a: Extract<Accion, { tipo: "cadena" }>,
): Estado {
  const azar = generador(e.semilla);
  const macetas = e.macetas.map((actual, id) => {
    const enCadena = a.parcelas[id] ?? null;
    if (!enCadena) return actual.fase === "vacia" ? actual : macetaVacia();
    const fase = faseSegunLedger(a.ledger - enCadena.plantada_en, a.ciclo, a.ventana);
    if (actual.plantadaEn !== enCadena.plantada_en) {
      const guardado = a.guardado[id];
      if (guardado && guardado.plantadaEn === enCadena.plantada_en) {
        return restaurarCuidado(guardado, fase, e.reloj);
      }
      return macetaSembrada(enCadena.plantada_en, fase, e.reloj, azar);
    }
    return actual.fase === fase ? actual : { ...actual, fase };
  });
  return {
    ...e,
    ledger: a.ledger + 0.5,
    ciclo: a.ciclo,
    ventana: a.ventana,
    macetas,
    semilla: azar.estado(),
  };
}

function liberarMaceta(e: Estado, id: number): Maceta[] {
  const macetas = e.macetas.slice();
  macetas[id] = macetaVacia();
  return macetas;
}

export function reducir(e: Estado, a: Accion): Estado {
  switch (a.tipo) {
    case "tick":
      return avanzar(e, Math.min(a.dt, 0.1), a.direccion);
    case "cadena":
      return sincronizarCadena(e, a);
    case "aplicar":
      return aplicarIntencion(e, a.intencion);
    case "aviso":
      return conAviso(e, a.texto);
    case "cosechada": {
      const estrellas = calidadDe(e.macetas[a.id]);
      const macetas = liberarMaceta(e, a.id);
      if (a.podrida) {
        return conAviso({ ...e, macetas }, "Se pudrió: la siembra fue a la tesorería.");
      }
      return {
        ...e,
        macetas,
        puntos: e.puntos + AJUSTE.puntosCosechaBase + AJUSTE.puntosPorEstrella * estrellas,
        cosechas: e.cosechas + 1,
        estrellas: e.estrellas + estrellas,
      };
    }
    case "compostada":
      return conAviso({ ...e, macetas: liberarMaceta(e, a.id) }, "Parcela compostada y libre.");
  }
}
