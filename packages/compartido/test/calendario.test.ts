import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { cumpleaniosDeIntegrantes, leerCalendario, leerEventos, REGLA_ANUAL, repetirCadaAnio, type Evento } from "../src/datos";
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
