import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { leerEventos } from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";

/** Cliente real con la red simulada: guarda la dirección pedida y responde lo que se le diga. */
function clienteFalso(cuerpo: unknown, estado = 200) {
  const pedidas: URL[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url) => {
        pedidas.push(new URL(url instanceof Request ? url.url : url));
        return new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json" } });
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
