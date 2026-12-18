import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import {
  borradorDeEvento, borrarEvento, calcularAviso, crearEvento, cumpleaniosDeIntegrantes, editarEvento, escucharEventos, leerAnticipacion,
  leerCalendario, leerEventos, puedeEditarEvento, REGLA_ANUAL, repetirCadaAnio, validarEvento, type BorradorEvento, type Evento,
} from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";

/** Cliente real con la red simulada: guarda la dirección pedida y responde lo que se le diga. */
function clienteFalso(cuerpo: unknown | ((url: URL) => unknown), estado = 200) {
  const pedidas: URL[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url) => {
        const pedida = new URL(url instanceof Request ? url.url : url);
        pedidas.push(pedida);
        return new Response(JSON.stringify(typeof cuerpo === "function" ? cuerpo(pedida) : cuerpo), { status: estado, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { db, pedidas };
}

const diciembre = { desde: new Date("2026-12-01T06:00:00Z"), hasta: new Date("2027-01-01T06:00:00Z") };
const fila = {
  id: "e1", duenio_id: "u1", visibilidad: "familiar", titulo: "Cena", tipo: "evento",
  inicio: "2026-12-24T02:00:00+00:00", fin: null, todo_el_dia: false, regla_repeticion: null, duenio: { color: "morado" },
};

describe("leerEventos", () => {
  it("pide lo que toca el rango: empieza dentro, sigue en curso o se repite cada año", async () => {
    const { db, pedidas } = clienteFalso([]);
    expect(await leerEventos(db, diciembre)).toEqual([]);
    const p = pedidas[0]!.searchParams;
    expect(p.getAll("inicio")).toEqual(["lt.2027-01-01T06:00:00.000Z"]);
    expect(p.get("or")).toBe(
      '(inicio.gte."2026-12-01T06:00:00.000Z",fin.gt."2026-12-01T06:00:00.000Z",regla_repeticion.eq."FREQ=YEARLY")',
    );
  });

  it("traduce la fila y toma el color del dueño; sin dueño visible, null", async () => {
    const { db } = clienteFalso([fila, { ...fila, id: "e2", duenio: null }]);
    const [a, b] = await leerEventos(db, diciembre);
    expect(a).toEqual({
      id: "e1", duenioId: "u1", color: "morado", visibilidad: "familiar", titulo: "Cena", tipo: "evento",
      inicio: "2026-12-24T02:00:00+00:00", fin: null, todoElDia: false, reglaRepeticion: null,
    });
    expect(b!.color).toBeNull();
  });

  it("explica el error en español", async () => {
    const { db } = clienteFalso({ message: "boom", code: "XX000" }, 400);
    await expect(leerEventos(db, diciembre)).rejects.toThrow("No pudimos cargar el calendario.");
  });
});

const rango = (desde: string, hasta: string) => ({ desde: new Date(desde), hasta: new Date(hasta) });
const persona = (fechaNacimiento: string | null) => ({ id: "u1", nombre: "Ana", color: "rosa" as const, fechaNacimiento });
const dias = (eventos: Evento[]) => eventos.map((e) => e.inicio.slice(0, 10));

describe("cumpleaños de los integrantes", () => {
  it("sale con el color de la persona, todo el día y de solo lectura", () => {
    const [c, ...resto] = cumpleaniosDeIntegrantes([persona("1990-12-31")], diciembre);
    expect(resto).toEqual([]);
    expect(c).toMatchObject({
      id: "cumpleanios-u1", duenioId: "u1", titulo: "Cumpleaños de Ana", color: "rosa", tipo: "cumpleanios",
      inicio: "2026-12-31T12:00:00.000Z", todoElDia: true, reglaRepeticion: REGLA_ANUAL, esCumpleaniosAuto: true,
    });
  });

  it("sin fecha de nacimiento no hay cumpleaños", () => {
    expect(cumpleaniosDeIntegrantes([persona(null)], diciembre)).toEqual([]);
  });

  it("el 29 de febrero cae en 28 en años no bisiestos, también en 2100", () => {
    const p = [persona("2000-02-29")];
    expect(dias(cumpleaniosDeIntegrantes(p, rango("2027-01-01", "2029-01-01")))).toEqual(["2027-02-28", "2028-02-29"]);
    expect(dias(cumpleaniosDeIntegrantes(p, rango("2100-01-01", "2101-01-01")))).toEqual(["2100-02-28"]);
  });

  it("un rango que cruza fin de año trae los dos lados, cada uno en su año", () => {
    const cruce = rango("2026-12-28", "2027-02-01");
    expect(dias(cumpleaniosDeIntegrantes([persona("1990-12-31"), persona("1985-01-01")], cruce))).toEqual(["2026-12-31", "2027-01-01"]);
  });

  it("no aparece antes de nacer, y sí el mismo día", () => {
    expect(dias(cumpleaniosDeIntegrantes([persona("2026-05-10")], rango("2024-01-01", "2028-01-01")))).toEqual(["2026-05-10", "2027-05-10"]);
  });
});

describe("eventos anuales creados a mano", () => {
  const abuela: Evento = {
    id: "e9", duenioId: "u1", color: "rosa", visibilidad: "familiar", titulo: "Cumpleaños de la abuela", tipo: "cumpleanios",
    inicio: "2020-12-15T12:00:00+00:00", fin: null, todoElDia: true, reglaRepeticion: REGLA_ANUAL,
  };

  it("se repiten cada año con el mismo id y conservan su duración", () => {
    const conFin = { ...abuela, todoElDia: false, inicio: "2020-12-15T18:00:00Z", fin: "2020-12-15T20:00:00Z" };
    const [v] = repetirCadaAnio(conFin, diciembre);
    expect(v!.id).toBe("e9");
    expect(new Date(v!.inicio).getHours()).toBe(new Date(conFin.inicio).getHours());
    expect(new Date(v!.fin!).getTime() - new Date(v!.inicio).getTime()).toBe(2 * 3600 * 1000);
  });

  it("leerCalendario junta eventos, anuales y cumpleaños en orden", async () => {
    const { db } = clienteFalso((url: URL) => url.pathname.endsWith("/evento")
      ? [{ ...fila, id: "e9", titulo: "Cumpleaños de la abuela", tipo: "cumpleanios", inicio: abuela.inicio, todo_el_dia: true, regla_repeticion: REGLA_ANUAL }, fila]
      : [{ rol: "miembro", desde: "2026-01-01T00:00:00Z", usuario: { id: "u1", nombre: "Ana", color: "rosa", foto_ruta: null, fecha_nacimiento: "1990-12-20" } }]);
    const eventos = await leerCalendario(db, "f1", diciembre);
    expect(eventos.map((e) => [e.id, e.inicio.slice(0, 10)])).toEqual([["e9", "2026-12-15"], ["cumpleanios-u1", "2026-12-20"], ["e1", "2026-12-24"]]);
  });
});

/** Simula la base por tabla y método, y guarda lo que se escribió. */
function baseFalsa(responder: (tabla: string, metodo: string) => { cuerpo: unknown; estado?: number }) {
  const escrito: { tabla: string; metodo: string; cuerpo: Record<string, unknown> | null }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, o) => {
        const tabla = new URL(String(url)).pathname.split("/").pop()!;
        const metodo = o?.method ?? "GET";
        escrito.push({ tabla, metodo, cuerpo: o?.body ? JSON.parse(String(o.body)) : null });
        const r = responder(tabla, metodo);
        return new Response(JSON.stringify(r.cuerpo), { status: r.estado ?? 200, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { db, escrito };
}

const borrador: BorradorEvento = {
  titulo: "  Cena   familiar ", tipo: "evento", inicio: new Date(2099, 11, 24, 20, 0), fin: null, todoElDia: false,
  visibilidad: "familiar", anticipacion: "ninguno",
};
const quien = { usuarioId: "u1", familiaId: "f1" };
const guardado: Evento = {
  id: "e1", duenioId: "u1", color: "morado", visibilidad: "familiar", titulo: "Cena", tipo: "evento",
  inicio: "2099-12-24T12:00:00Z", fin: null, todoElDia: true, reglaRepeticion: null,
};

describe("validarEvento", () => {
  it("pide título y que el fin no sea antes del inicio", () => {
    expect(validarEvento(borrador)).toBeNull();
    expect(validarEvento({ ...borrador, titulo: "  " })).toBe("Escribe un título.");
    expect(validarEvento({ ...borrador, titulo: "a".repeat(121) })).toMatch(/120/);
    expect(validarEvento({ ...borrador, inicio: new Date(NaN) })).toBe("Elige cuándo empieza.");
    expect(validarEvento({ ...borrador, fin: new Date(2099, 11, 24, 19, 0) })).toBe("El fin no puede ser antes del inicio.");
  });

  it("en todo el día compara fechas, no horas", () => {
    expect(validarEvento({ ...borrador, todoElDia: true, fin: new Date(2099, 11, 24, 1, 0) })).toBeNull();
  });
});

describe("crearEvento", () => {
  it("todo el día se guarda a las 12:00 UTC de su fecha y vuelve al formulario con la misma fecha", async () => {
    const { db, escrito } = baseFalsa(() => ({ cuerpo: { ...fila, inicio: "2099-12-24T12:00:00+00:00", todo_el_dia: true }, estado: 201 }));
    const { evento } = await crearEvento(db, { ...quien, borrador: { ...borrador, todoElDia: true } });
    expect(escrito).toHaveLength(1);
    expect(escrito[0]!.cuerpo).toMatchObject({ titulo: "Cena familiar", inicio: "2099-12-24T12:00:00.000Z", todo_el_dia: true, regla_repeticion: null, duenio_id: "u1", familia_id: "f1" });
    const b = borradorDeEvento(evento, "ninguno");
    expect([b.inicio.getFullYear(), b.inicio.getMonth(), b.inicio.getDate()]).toEqual([2099, 11, 24]);
  });

  it("personal va sin familia y un cumpleaños se repite cada año", async () => {
    const { db, escrito } = baseFalsa(() => ({ cuerpo: fila, estado: 201 }));
    await crearEvento(db, { ...quien, borrador: { ...borrador, visibilidad: "personal", tipo: "cumpleanios" } });
    expect(escrito[0]!.cuerpo).toMatchObject({ visibilidad: "personal", familia_id: null, regla_repeticion: REGLA_ANUAL });
  });

  it("guarda el aviso de 1 día antes", async () => {
    const { db, escrito } = baseFalsa((tabla, metodo) => tabla === "evento"
      ? { cuerpo: { ...fila, inicio: borrador.inicio.toISOString() }, estado: 201 }
      : { cuerpo: metodo === "PATCH" ? [] : null, estado: metodo === "POST" ? 201 : 200 });
    const r = await crearEvento(db, { ...quien, borrador: { ...borrador, anticipacion: "1dia" } });
    expect(r.recordatorioGuardado).toBe(true);
    expect(escrito.at(-1)).toEqual({ tabla: "recordatorio", metodo: "POST", cuerpo: {
      anticipacion: "1 day", enviar_en: new Date(2099, 11, 23, 20, 0).toISOString(), enviado: false, evento_id: "e1", usuario_id: "u1",
    } });
  });

  it("si solo falla el aviso, el evento queda creado y lo dice", async () => {
    const { db } = baseFalsa((tabla) => tabla === "evento" ? { cuerpo: fila, estado: 201 } : { cuerpo: { message: "boom", code: "XX000" }, estado: 400 });
    expect(await crearEvento(db, { ...quien, borrador: { ...borrador, anticipacion: "1hora" } })).toMatchObject({ evento: { id: "e1" }, recordatorioGuardado: false });
  });
});

describe("editar y borrar", () => {
  it("no manda la visibilidad si no cambió, y Ninguno quita el aviso", async () => {
    const { db, escrito } = baseFalsa((tabla) => ({ cuerpo: tabla === "evento" ? [fila] : [] }));
    await editarEvento(db, guardado, { ...quien, borrador });
    expect(escrito.map((e) => [e.tabla, e.metodo])).toEqual([["evento", "PATCH"], ["recordatorio", "DELETE"]]);
    expect(escrito[0]!.cuerpo).not.toHaveProperty("visibilidad");
    expect(escrito[0]!.cuerpo).not.toHaveProperty("familia_id");
  });

  it("si ya había aviso lo cambia en lugar de duplicarlo", async () => {
    const { db, escrito } = baseFalsa((tabla) => ({ cuerpo: tabla === "evento" ? [fila] : [{ id: "r1" }] }));
    await editarEvento(db, guardado, { ...quien, borrador: { ...borrador, anticipacion: "10min" } });
    expect(escrito.map((e) => e.metodo)).toEqual(["PATCH", "PATCH"]);
  });

  it("sin fila explica que no se puede", async () => {
    const { db } = baseFalsa(() => ({ cuerpo: [] }));
    await expect(editarEvento(db, guardado, { ...quien, borrador })).rejects.toThrow("ya no existe o no lo puedes editar");
    await expect(borrarEvento(db, guardado)).rejects.toThrow("ya no existe o no lo puedes borrar");
  });

  it("un cumpleaños automático no se edita ni se borra, y no llega a la red", async () => {
    const { db, escrito } = baseFalsa(() => ({ cuerpo: [] }));
    const auto = { ...guardado, esCumpleaniosAuto: true };
    await expect(editarEvento(db, auto, { ...quien, borrador })).rejects.toThrow("perfil de la persona");
    await expect(borrarEvento(db, auto)).rejects.toThrow("perfil de la persona");
    expect(escrito).toEqual([]);
    expect(puedeEditarEvento(auto, "u1", "administrador")).toBe(false);
  });

  it("un Menor solo edita los suyos; un adulto, los familiares", () => {
    expect(puedeEditarEvento(guardado, "u1", "menor")).toBe(true);
    expect(puedeEditarEvento(guardado, "u2", "menor")).toBe(false);
    expect(puedeEditarEvento(guardado, "u2", "miembro")).toBe(true);
    expect(puedeEditarEvento({ ...guardado, visibilidad: "personal" }, "u2", "administrador")).toBe(false);
  });

  it("lee de vuelta la anticipación guardada", async () => {
    expect(await leerAnticipacion(baseFalsa(() => ({ cuerpo: [{ anticipacion: "1 day" }] })).db, "u1", "e1")).toBe("1dia");
    expect(await leerAnticipacion(baseFalsa(() => ({ cuerpo: [] })).db, "u1", "e1")).toBe("ninguno");
  });
});

describe("calcularAviso", () => {
  it("todo el día cuenta desde las 9:00 del dispositivo", () => {
    expect(calcularAviso(guardado, "al_momento")).toEqual(new Date(2099, 11, 24, 9));
    expect(calcularAviso(guardado, "1dia")).toEqual(new Date(2099, 11, 23, 9));
  });

  it("en un anual apunta al próximo aviso que aún no pasa", () => {
    const anual = { ...guardado, inicio: "1950-12-15T12:00:00Z", reglaRepeticion: REGLA_ANUAL };
    expect(calcularAviso(anual, "1dia", new Date(2026, 11, 14, 8))).toEqual(new Date(2026, 11, 14, 9));
    expect(calcularAviso(anual, "1dia", new Date(2026, 11, 14, 10))).toEqual(new Date(2027, 11, 14, 9));
  });
});

describe("escucharEventos", () => {
  it("avisa con el id de lo guardado y lo borrado, al conectar y al fallar, y deja de escuchar", () => {
    let cambio!: (p: unknown) => void;
    let estado!: (e: string) => void;
    const quitados: unknown[] = [];
    const canal = {
      on: (_tipo: string, _filtro: unknown, f: typeof cambio) => { cambio = f; return canal; },
      subscribe: (f: typeof estado) => { estado = f; return canal; },
    };
    const db = { channel: () => canal, removeChannel: async (c: unknown) => { quitados.push(c); } } as unknown as ClienteKasa;
    const visto: unknown[] = [];
    const dejar = escucharEventos(db, { alCambiar: (c) => visto.push(c), alConectar: () => visto.push("conectado"), alFallar: () => visto.push("fallo") });

    estado("SUBSCRIBED");
    cambio({ eventType: "INSERT", new: { id: "a" }, old: {} });
    cambio({ eventType: "UPDATE", new: { id: "a" }, old: { id: "a" } });
    cambio({ eventType: "DELETE", new: {}, old: { id: "a" } });
    cambio({ eventType: "DELETE", new: {}, old: {} });
    estado("CHANNEL_ERROR");
    estado("SUBSCRIBED");
    expect(visto).toEqual([
      "conectado", { tipo: "guardado", id: "a" }, { tipo: "guardado", id: "a" }, { tipo: "borrado", id: "a" }, "fallo", "conectado",
    ]);
    dejar();
    expect(quitados).toEqual([canal]);
  });
});
