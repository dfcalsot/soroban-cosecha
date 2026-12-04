import { describe, expect, it } from "vitest";
import { formatMonto, formatoCuenta, shortAddress } from "./format";

describe("formatMonto", () => {
  it("convierte unidades de 7 decimales a texto legible", () => {
    expect(formatMonto(50_000_000n, "USDC")).toBe("5.00 USDC");
    expect(formatMonto("1000000000", "BROTE")).toBe("100.00 BROTE");
    expect(formatMonto(0n, "USDC")).toBe("0.00 USDC");
  });

  it("no redondea, sólo trunca a 2 decimales de despliegue", () => {
    expect(formatMonto(12_345_678n, "USDC")).toBe("1.23 USDC");
  });
});

describe("shortAddress", () => {
  it("deja sólo las puntas de una dirección larga", () => {
    expect(shortAddress("GDMSIUS5WG4OULASP6GV4BSCB2LKJHOLVUJBELPCBWWFAPEBGNCUCI2K")).toBe(
      "GDMS…CI2K",
    );
  });
});

describe("formatoCuenta", () => {
  it("muestra minutos y segundos con cero a la izquierda", () => {
    expect(formatoCuenta(192)).toBe("3:12");
    expect(formatoCuenta(59.2)).toBe("1:00");
    expect(formatoCuenta(5)).toBe("0:05");
    expect(formatoCuenta(-3)).toBe("0:00");
  });
});
