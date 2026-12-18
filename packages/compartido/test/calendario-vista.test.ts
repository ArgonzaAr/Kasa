import { describe, expect, it } from "vitest";
import { validarEvento, type Evento } from "../src/datos";
import {
  borradorDeCampos, camposDeBorrador, camposNuevos, claveDia, diasDelMes, eventosPorDia, textoFechaEvento, textoHorario,
} from "../src/dominio";

const base: Evento = {
  id: "e1", duenioId: "u1", color: "azul", visibilidad: "familiar", titulo: "Viaje", tipo: "evento",
  inicio: "2026-12-24T12:00:00Z", fin: null, todoElDia: true, reglaRepeticion: null,
};
const conHora = (inicio: Date, fin: Date | null): Evento => ({ ...base, todoElDia: false, inicio: inicio.toISOString(), fin: fin?.toISOString() ?? null });
const diciembre = { desde: new Date(2026, 11, 1), hasta: new Date(2027, 0, 1) };

describe("vista del calendario", () => {
  it("el mes se cubre con semanas completas de domingo a sábado", () => {
    const dic = diasDelMes(new Date(2026, 11, 17));
    expect([claveDia(dic[0]!), claveDia(dic.at(-1)!), dic.length]).toEqual(["2026-11-29", "2027-01-02", 35]);
    // Febrero de 2026 empieza en domingo y cabe justo en cuatro semanas.
    expect(diasDelMes(new Date(2026, 1, 1))).toHaveLength(28);
  });

  it("un evento de varios días aparece en cada uno, sin salirse del rango", () => {
    const viaje = { ...base, inicio: "2026-11-29T12:00:00Z", fin: "2026-12-02T12:00:00Z" };
    expect([...eventosPorDia([viaje], diciembre).keys()]).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("si termina a medianoche no ocupa el día siguiente", () => {
    const cena = conHora(new Date(2026, 11, 24, 20), new Date(2026, 11, 25, 0));
    expect([...eventosPorDia([cena], diciembre).keys()]).toEqual(["2026-12-24"]);
  });

  it("en el día van primero los de todo el día", () => {
    const temprano = { ...conHora(new Date(2026, 11, 24, 1), null), id: "e2" };
    expect(eventosPorDia([temprano, base], diciembre).get("2026-12-24")!.map((e) => e.id)).toEqual(["e1", "e2"]);
  });

  it("explica el horario y la fecha", () => {
    expect(textoHorario(base)).toBe("Todo el día");
    expect(textoHorario(conHora(new Date(2026, 11, 24, 20), new Date(2026, 11, 24, 22)))).toMatch(/^8:00.* a 10:00/);
    expect(textoFechaEvento({ ...base, inicio: "1950-12-15T12:00:00Z", reglaRepeticion: "FREQ=YEARLY" }, new Date(2026, 0, 1))).toBe("15 de diciembre, cada año");
  });
});

describe("formulario", () => {
  const campos = { ...camposNuevos(new Date(2026, 11, 24, 23, 30)), titulo: "Cena" };

  it("propone la siguiente hora en punto, aunque sea mañana", () => {
    expect([campos.fechaInicio, campos.horaInicio]).toEqual(["2026-12-25", "00:00"]);
    expect(validarEvento(borradorDeCampos(campos))).toBeNull();
  });

  it("ida y vuelta conserva lo escrito", () => {
    const c = { ...campos, horaInicio: "20:15", fechaFin: "2026-12-26", horaFin: "01:00", anticipacion: "1dia" as const };
    expect(camposDeBorrador(borradorDeCampos(c))).toEqual(c);
  });

  it("con solo la hora de fin termina el mismo día; con solo la fecha, falta la hora", () => {
    expect(borradorDeCampos({ ...campos, horaInicio: "20:00", horaFin: "22:00" }).fin).toEqual(new Date(2026, 11, 25, 22));
    expect(validarEvento(borradorDeCampos({ ...campos, fechaFin: "2026-12-26" }))).toBe("Elige cuándo termina.");
  });

  it("rechaza fechas que no existen o están incompletas", () => {
    expect(validarEvento(borradorDeCampos({ ...campos, fechaInicio: "2026-02-31" }))).toBe("Elige cuándo empieza.");
    expect(validarEvento(borradorDeCampos({ ...campos, horaInicio: "" }))).toBe("Elige cuándo empieza.");
    expect(validarEvento(borradorDeCampos({ ...campos, horaInicio: "", todoElDia: true }))).toBeNull();
  });
});
