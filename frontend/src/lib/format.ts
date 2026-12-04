export function shortAddress(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

const DECIMALES = 7;
const ESCALA = 10n ** BigInt(DECIMALES);

export function formatMonto(valor: string | bigint, simbolo: string): string {
  const unidades = typeof valor === "bigint" ? valor : BigInt(valor);
  const entero = unidades / ESCALA;
  const fraccion = (unidades % ESCALA).toString().padStart(DECIMALES, "0").slice(0, 2);
  return `${entero}.${fraccion} ${simbolo}`;
}
