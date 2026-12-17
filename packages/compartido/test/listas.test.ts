import { describe, expect, it } from "vitest";
import {
  cantidadDesdeTexto, cantidadATexto, importeArticulo, llevaPrecio, totalTachados, validarArticulo, validarNombreLista,
} from "../src/dominio";
import { dinero, formatear } from "../src/dinero";

const articulo = (hecho: boolean, precioCentavos: number | null, cantidad: number | null = null, gastoId: string | null = null) =>
  ({ hecho, precioCentavos, cantidad, gastoId });

describe("Listas (RF-47, RF-48, RN-17)", () => {
  it("solo Compras lleva precio", () => {
    expect(llevaPrecio("compras")).toBe(true);
    expect(llevaPrecio("tareas")).toBe(false);
    expect(llevaPrecio("peliculas")).toBe(false);
    expect(llevaPrecio("otra")).toBe(false);
  });

  it("Leche $28 × 2 y Pan $45 tachados dan Total: $101", () => {
    const total = totalTachados([articulo(true, 2800, 2), articulo(true, 4500)]);
    expect(total).toBe(10100);
    expect(formatear(dinero(total))).toBe("$101.00");
  });

  it("solo suma lo tachado, sin precio no suma y lo ya cobrado no se cuenta dos veces", () => {
    expect(totalTachados([
      articulo(true, 2800, 2),
      articulo(false, 4500),
      articulo(true, null),
      articulo(true, 9900, 1, "gasto-1"),
    ])).toBe(5600);
  });

  it("multiplica por cantidades con decimales sin perder centavos", () => {
    expect(importeArticulo({ precioCentavos: 4590, cantidad: 1.5 })).toBe(6885);
    expect(importeArticulo({ precioCentavos: 3333, cantidad: 0.333 })).toBe(1110);
    expect(importeArticulo({ precioCentavos: 1999, cantidad: null })).toBe(1999);
    expect(importeArticulo({ precioCentavos: null, cantidad: 3 })).toBeNull();
  });

  it("lee la cantidad en milésimas", () => {
    expect(cantidadDesdeTexto("2")).toBe(2000);
    expect(cantidadDesdeTexto("1.5")).toBe(1500);
    expect(cantidadDesdeTexto("0,25")).toBe(250);
    expect(cantidadDesdeTexto("")).toBeNull();
    expect(cantidadDesdeTexto("0")).toBeUndefined();
    expect(cantidadDesdeTexto("1.2345")).toBeUndefined();
    expect(cantidadDesdeTexto("dos")).toBeUndefined();
    expect(cantidadATexto(2)).toBe("2");
    expect(cantidadATexto(1.5)).toBe("1.5");
  });

  it("valida nombre de lista y artículo", () => {
    expect(validarNombreLista("  ")).toBe("Escribe el nombre de la lista.");
    expect(validarNombreLista("Súper")).toBeNull();
    expect(validarNombreLista("x".repeat(61))).toMatch(/60/);
    expect(validarArticulo("")).toBe("Escribe qué hace falta.");
    expect(validarArticulo("Leche")).toBeNull();
  });
});
