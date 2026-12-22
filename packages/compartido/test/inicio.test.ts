import { describe, expect, it } from "vitest";
import { REGLA_ANUAL, repetirCadaAnio, type Evento, type ResumenLista } from "../src/datos";
import {
  eventosDeHoyYManiana, listasActivas, rangoInicio, soloInvitar, textoHoy, textoPendientes, ultimasNotas, yaPaso, type Nota,
} from "../src/dominio";

// Las horas se escriben en la zona del dispositivo (como las ve la persona); los de todo el día, a las 12:00 UTC de su fecha.
const local = (anio: number, mes: number, dia: number, hora = 0, minuto = 0) => new Date(anio, mes - 1, dia, hora, minuto);
const todoElDia = (fecha: string) => `${fecha}T12:00:00.000Z`;

const evento = (o: Partial<Evento> & Pick<Evento, "id" | "inicio">): Evento => ({
  duenioId: "u1", color: "azul", visibilidad: "familiar", titulo: o.id, tipo: "evento", fin: null, todoElDia: false, reglaRepeticion: null, ...o,
});

// Viernes 18 de diciembre de 2026, 10:00 de la mañana.
const ahora = local(2026, 12, 18, 10);

describe("eventosDeHoyYManiana", () => {
  it("separa hoy y mañana; deja fuera ayer y pasado mañana", () => {
    const { hoy, maniana } = eventosDeHoyYManiana([
      evento({ id: "ayer", inicio: local(2026, 12, 17, 9).toISOString() }),
      evento({ id: "hoy", inicio: local(2026, 12, 18, 20).toISOString() }),
      evento({ id: "maniana", inicio: local(2026, 12, 19, 8).toISOString() }),
      evento({ id: "pasado", inicio: local(2026, 12, 20, 8).toISOString() }),
    ], ahora);
    expect(hoy.map((e) => e.id)).toEqual(["hoy"]);
    expect(maniana.map((e) => e.id)).toEqual(["maniana"]);
  });

  it("pone primero los de todo el día y luego por hora", () => {
    const { hoy } = eventosDeHoyYManiana([
      evento({ id: "cena", inicio: local(2026, 12, 18, 20).toISOString() }),
      evento({ id: "desayuno", inicio: local(2026, 12, 18, 8).toISOString() }),
      evento({ id: "posada", inicio: todoElDia("2026-12-18"), todoElDia: true }),
    ], ahora);
    expect(hoy.map((e) => e.id)).toEqual(["posada", "desayuno", "cena"]);
  });

  it("un evento de todo el día cae en su fecha, sin moverse por la zona horaria", () => {
    const { hoy, maniana } = eventosDeHoyYManiana([evento({ id: "nochebuena", inicio: todoElDia("2026-12-19"), todoElDia: true })], ahora);
    expect(hoy).toEqual([]);
    expect(maniana.map((e) => e.id)).toEqual(["nochebuena"]);
  });

  it("un evento que cruza la medianoche sale hoy y mañana", () => {
    const fiesta = evento({ id: "fiesta", inicio: local(2026, 12, 18, 22).toISOString(), fin: local(2026, 12, 19, 2).toISOString() });
    const { hoy, maniana } = eventosDeHoyYManiana([fiesta], ahora);
    expect(hoy.map((e) => e.id)).toEqual(["fiesta"]);
    expect(maniana.map((e) => e.id)).toEqual(["fiesta"]);
  });

  it("un evento que empezó ayer y termina hoy sale hoy", () => {
    const viaje = evento({ id: "viaje", inicio: local(2026, 12, 17, 18).toISOString(), fin: local(2026, 12, 18, 12).toISOString() });
    expect(eventosDeHoyYManiana([viaje], ahora).hoy.map((e) => e.id)).toEqual(["viaje"]);
  });

  it("un cumpleaños del 29 de febrero sale el 28 en un año no bisiesto", () => {
    const cumple = evento({ id: "cumple", inicio: todoElDia("2024-02-29"), todoElDia: true, reglaRepeticion: REGLA_ANUAL, esCumpleaniosAuto: true });
    const dia = local(2027, 2, 28, 9);
    const { hoy } = eventosDeHoyYManiana(repetirCadaAnio(cumple, rangoInicio(dia)), dia);
    expect(hoy.map((e) => e.id)).toEqual(["cumple"]);
    expect(hoy[0]!.esCumpleaniosAuto).toBe(true);
  });

  it("pide al calendario de hoy a las 0:00 a pasado mañana a las 0:00", () => {
    expect(rangoInicio(ahora)).toEqual({ desde: local(2026, 12, 18), hasta: local(2026, 12, 20) });
  });
});

describe("yaPaso", () => {
  it("con hora: al llegar su fin, o su inicio si no tiene fin", () => {
    expect(yaPaso(evento({ id: "a", inicio: local(2026, 12, 18, 8).toISOString() }), ahora)).toBe(true);
    expect(yaPaso(evento({ id: "b", inicio: local(2026, 12, 18, 9).toISOString(), fin: local(2026, 12, 18, 11).toISOString() }), ahora)).toBe(false);
    expect(yaPaso(evento({ id: "c", inicio: local(2026, 12, 18, 20).toISOString() }), ahora)).toBe(false);
  });

  it("todo el día: no pasa hasta que acaba el día", () => {
    const hoy = evento({ id: "posada", inicio: todoElDia("2026-12-18"), todoElDia: true });
    expect(yaPaso(hoy, local(2026, 12, 18, 23, 59))).toBe(false);
    expect(yaPaso(hoy, local(2026, 12, 19))).toBe(true);
  });
});

const lista = (o: Partial<ResumenLista> & Pick<ResumenLista, "id">): ResumenLista => ({
  nombre: o.id, tipo: "tareas", visibilidad: "familiar", duenioId: "u1", creadoEn: new Date(0), pendientes: 1, hechos: 0, totalCentavos: 0, ...o,
});

describe("listasActivas", () => {
  it("deja fuera las que no tienen pendientes", () => {
    expect(listasActivas([lista({ id: "hecha", pendientes: 0, hechos: 3 }), lista({ id: "vacia", pendientes: 0 }), lista({ id: "super" })])
      .map((l) => l.id)).toEqual(["super"]);
  });

  it("familiares primero; luego las de más pendientes", () => {
    expect(listasActivas([
      lista({ id: "mia", visibilidad: "personal", pendientes: 9 }),
      lista({ id: "pocas", pendientes: 1 }),
      lista({ id: "muchas", pendientes: 5 }),
    ]).map((l) => l.id)).toEqual(["muchas", "pocas", "mia"]);
  });

  it("muestra hasta 4", () => {
    expect(listasActivas(["a", "b", "c", "d", "e"].map((id) => lista({ id })))).toHaveLength(4);
  });
});

const nota = (o: Partial<Nota> & Pick<Nota, "id">): Nota => ({
  familiaId: "f1", duenioId: "u1", visibilidad: "familiar", titulo: o.id, contenido: { tipo: "texto", texto: "" }, fijada: false,
  creadoEn: "2026-12-01T00:00:00Z", actualizadoEn: "2026-12-01T00:00:00Z", ...o,
});

describe("ultimasNotas", () => {
  it("una fijada antigua va antes que una reciente sin fijar", () => {
    expect(ultimasNotas([
      nota({ id: "reciente", actualizadoEn: "2026-12-18T09:00:00Z" }),
      nota({ id: "wifi", fijada: true, actualizadoEn: "2026-11-01T09:00:00Z" }),
      nota({ id: "ayer", actualizadoEn: "2026-12-17T09:00:00Z" }),
    ]).map((n) => n.id)).toEqual(["wifi", "reciente", "ayer"]);
  });

  it("muestra hasta 3", () => {
    expect(ultimasNotas(["a", "b", "c", "d"].map((id) => nota({ id })))).toHaveLength(3);
  });
});

describe("textos", () => {
  it("fecha larga del encabezado", () => {
    expect(textoHoy(ahora)).toBe("Viernes 18 de diciembre");
  });

  it("pendientes en singular y plural", () => {
    expect(textoPendientes(1)).toBe("1 pendiente");
    expect(textoPendientes(3)).toBe("3 pendientes");
  });
});

describe("soloInvitar", () => {
  const vacio = { rol: "administrador" as const, integrantes: 1, eventos: 0, listas: 0, notas: 0, gastos: 0 };

  it("quien administra, sin nadie más y con todo vacío", () => {
    expect(soloInvitar(vacio)).toBe(true);
  });

  it("no, si ya hay alguien más, algo en un bloque, otro rol o algo cargando", () => {
    expect(soloInvitar({ ...vacio, integrantes: 2 })).toBe(false);
    expect(soloInvitar({ ...vacio, notas: 1 })).toBe(false);
    expect(soloInvitar({ ...vacio, gastos: 85000 })).toBe(false);
    expect(soloInvitar({ ...vacio, gastos: null })).toBe(false);
    expect(soloInvitar({ ...vacio, rol: "miembro" })).toBe(false);
    expect(soloInvitar({ ...vacio, rol: "menor" })).toBe(false);
    expect(soloInvitar({ ...vacio, eventos: null })).toBe(false);
    expect(soloInvitar({ ...vacio, integrantes: null })).toBe(false);
  });
});

describe("Quién tiene qué hoy (SPEC 16)", async () => {
  const { quienTieneQueHoy, listaDelSuper } = await import("../src/dominio");
  const ev = (id: string, titulo: string, inicio: string, o: { todoElDia?: boolean; duenio?: string } = {}) => ({
    id, duenioId: o.duenio ?? "ana", color: null, visibilidad: "familiar" as const, titulo, tipo: "evento" as const, inicio, fin: null,
    todoElDia: o.todoElDia ?? false, reglaRepeticion: null,
  });
  it("lo primero que le toca a cada quien, o Día libre", () => {
    const ahora = new Date(2026, 11, 22, 9);
    const junta = new Date(2026, 11, 22, 19).toISOString();
    const r = quienTieneQueHoy({
      integrantes: [{ id: "ana", nombre: "Ana" }, { id: "luis", nombre: "Luis" }, { id: "sofi", nombre: "Sofía" }],
      eventosHoy: [ev("e1", "Junta escolar", junta)], participantes: new Map([["e1", ["ana", "luis"]]]), ahora, yo: "ana",
    });
    expect(r.map((x) => [x.nombre, x.texto])).toEqual([["Tú", "Junta escolar a las 19:00"], ["Luis", "Junta escolar a las 19:00"], ["Sofía", "Día libre"]]);
  });
  it("sin participantes cuenta para quien lo creó; todo el día se dice así", () => {
    const r = quienTieneQueHoy({
      integrantes: [{ id: "luis", nombre: "Luis" }], eventosHoy: [ev("e2", "Posada", new Date(Date.UTC(2026, 11, 22, 12)).toISOString(), { todoElDia: true, duenio: "luis" })],
      participantes: new Map(), ahora: new Date(2026, 11, 22, 9), yo: "ana",
    });
    expect(r[0]?.texto).toBe("Posada, todo el día");
  });
  it("lo de todo el día va antes que lo que tiene hora; lo que ya pasó, al final", () => {
    const ahora = new Date(2026, 11, 22, 12);
    const r = (eventos: ReturnType<typeof ev>[]) => quienTieneQueHoy({
      integrantes: [{ id: "ana", nombre: "Ana" }], eventosHoy: eventos, participantes: new Map(), ahora, yo: "ana",
    })[0]?.texto;
    const junta = ev("e1", "Junta escolar", new Date(2026, 11, 22, 19).toISOString());
    const posada = ev("e2", "Posada", new Date(Date.UTC(2026, 11, 22, 12)).toISOString(), { todoElDia: true });
    const desayuno = ev("e3", "Desayuno", new Date(2026, 11, 22, 8).toISOString());
    expect(r([junta, posada])).toBe("Posada, todo el día");
    expect(r([desayuno, junta])).toBe("Junta escolar a las 19:00");
    expect(r([desayuno])).toBe("Desayuno a las 08:00");
  });
  it("la lista del súper es la primera de Compras de la familia", () => {
    const l = (id: string, tipo: string, visibilidad: string) => ({ id, tipo, visibilidad }) as never;
    expect(listaDelSuper([l("a", "tareas", "familiar"), l("b", "compras", "personal"), l("c", "compras", "familiar")])).toMatchObject({ id: "c" });
  });
});
