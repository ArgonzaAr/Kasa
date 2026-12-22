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
  it("el mes se cubre con semanas completas de lunes a domingo", () => {
    const dic = diasDelMes(new Date(2026, 11, 17));
    expect([claveDia(dic[0]!), claveDia(dic.at(-1)!), dic.length]).toEqual(["2026-11-30", "2027-01-03", 35]);
    // Febrero de 2027 empieza en lunes y cabe justo en cuatro semanas.
    expect(diasDelMes(new Date(2027, 1, 1))).toHaveLength(28);
    // Febrero de 2026 empieza en domingo: esa semana va al final.
    expect(claveDia(diasDelMes(new Date(2026, 1, 1))[0]!)).toBe("2026-01-26");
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

describe("Calendario del prototipo (SPEC 17)", async () => {
  const { puntosDelDia, horaDeFila, pagosPorDia } = await import("../src/dominio");
  it("un punto por integrante, en el orden en que aparecen", () => {
    const de = (id: string, duenioId: string, color: "azul" | "verde") => ({ ...base, id, duenioId, color });
    expect(puntosDelDia([de("1", "ana", "azul"), de("2", "ana", "azul"), de("3", "luis", "verde")])).toEqual([
      { duenioId: "ana", color: "azul" }, { duenioId: "luis", color: "verde" },
    ]);
  });
  it("la hora de la fila, o Día si es de todo el día", () => {
    expect(horaDeFila({ ...base, todoElDia: false, inicio: new Date(2026, 11, 22, 19, 5).toISOString() })).toBe("19:05");
    expect(horaDeFila({ ...base, todoElDia: true, inicio: "2026-12-22T12:00:00Z" })).toBe("Día");
  });
  it("los pagos sin pagar, por su fecha límite", () => {
    const c = (id: string, fechaLimite: string, estado: "pendiente" | "pagada") => ({ id, fechaLimite, estado });
    const dias = pagosPorDia([c("luz", "2026-12-10", "pendiente"), c("gas", "2026-12-10", "pagada"), c("renta", "2026-12-15", "pendiente")]);
    expect([...dias].map(([d, cs]) => [d, cs.map((x) => x.id)])).toEqual([["2026-12-10", ["luz"]], ["2026-12-15", ["renta"]]]);
  });
});
