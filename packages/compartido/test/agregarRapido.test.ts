import { describe, expect, it } from "vitest";
import { avisoArticuloRapido, avisoGastoRapido, diasRapidos, eventoRapido, gastoRapidoDeLaCasa, gastoRapidoMio, ordenarListasRapidas } from "../src/dominio";

describe("Agregar rápido (SPEC 15)", () => {
  it("hoy, mañana y los siguientes días", () => {
    const d = diasRapidos(new Date(2026, 11, 22, 9));
    expect(d).toHaveLength(8);
    expect(d.slice(0, 3).map((x) => [x.clave, x.texto])).toEqual([["2026-12-22", "Hoy"], ["2026-12-23", "Mañana"], ["2026-12-24", "Jue 24"]]);
  });
  it("un evento de una hora o de todo el día, familiar y sin aviso", () => {
    const e = eventoRapido({ titulo: "Junta", dia: "2026-12-24", hora: "19:00" });
    expect([e.inicio.getHours(), e.fin?.getHours(), e.todoElDia, e.visibilidad, e.anticipacion]).toEqual([19, 20, false, "familiar", "ninguno"]);
    expect(eventoRapido({ titulo: "Posada", dia: "2026-12-24", hora: "todo" }).todoElDia).toBe(true);
  });
  it("el gasto de la casa: de hoy y para toda la casa; el de un Menor, suyo", () => {
    const cats = [{ id: "c", nombre: "Comida", icono: "comida" }, { id: "o", nombre: "Otros", icono: "otros" }];
    const b = gastoRapidoDeLaCasa({ yo: "ana", rol: "administrador", categorias: cats, hoy: "2026-12-22", monto: "85", enQue: "Tortillas", categoriaId: "c", pagoId: "luis" });
    expect(b).toMatchObject({ monto: "85", nota: "Tortillas", categoriaId: "c", pagoUsuarioId: "luis", beneficiarioId: null, fecha: "2026-12-22" });
    const m = gastoRapidoDeLaCasa({ yo: "sofi", rol: "menor", categorias: cats, hoy: "2026-12-22", monto: "30", enQue: "", categoriaId: null, pagoId: "luis" });
    expect([m.pagoUsuarioId, m.beneficiarioId]).toEqual(["sofi", "sofi"]);
    expect(gastoRapidoMio({ hoy: "2026-12-22", monto: "120", enQue: "", categoria: cats[0] })).toMatchObject({ tipo: "gasto", categoria: "comida" });
  });
  it("avisos y orden de listas", () => {
    expect(avisoGastoRapido("85")).toBe("Gasto de $85.00 guardado");
    expect(avisoArticuloRapido(" Jamón ", "Súper")).toBe("Agregaste «Jamón» a Súper");
    expect(ordenarListasRapidas([{ tipo: "tareas", nombre: "A" }, { tipo: "compras", nombre: "Súper" }]).map((l) => l.nombre)).toEqual(["Súper", "A"]);
  });
});
