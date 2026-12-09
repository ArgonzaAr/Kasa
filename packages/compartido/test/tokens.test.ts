import { describe, expect, it } from "vitest";
import { claro, contraste, coloresIntegrante, oscuro, textoSobreIntegrante, type Paleta, type NombreColor } from "../src/tokens";

const AA = 4.5;
const pares: [NombreColor, NombreColor][] = [
  ["tinta", "fondo"],
  ["tinta", "superficie"],
  ["tinta", "azulClaro"],
  ["secundario", "fondo"],
  ["secundario", "superficie"],
  ["marcaTexto", "fondo"],
  ["marcaTexto", "superficie"],
  ["marcaTexto", "azulClaro"],
  ["sobreMarca", "marca"],
  ["sobreMarca", "marcaPresionada"],
  ["error", "fondo"],
  ["error", "errorFondo"],
];

describe.each([
  ["claro", claro],
  ["oscuro", oscuro],
] as [string, Paleta][])("Contraste AA en modo %s", (_modo, p) => {
  it.each(pares)("%s sobre %s ≥ 4.5", (a, b) => {
    expect(contraste(p[a], p[b])).toBeGreaterThanOrEqual(AA);
  });
});

describe("Tokens", () => {
  it("claro y oscuro tienen los mismos nombres", () => {
    expect(Object.keys(oscuro).sort()).toEqual(Object.keys(claro).sort());
  });

  it("colores de la marca coinciden con el plan", () => {
    expect(claro.marca).toBe("#0960AE");
    expect(contraste(claro.marca, "#FFFFFF")).toBeCloseTo(6.4, 0);
  });

  it.each(Object.entries(coloresIntegrante))("color de integrante %s lleva texto blanco AA", (_k, c) => {
    expect(contraste(c.hex, textoSobreIntegrante)).toBeGreaterThanOrEqual(AA);
  });
});
