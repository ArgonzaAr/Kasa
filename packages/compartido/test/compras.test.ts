import { describe, expect, it } from "vitest";
import {
  borradorDeCompra, compraPendiente, confirmacionBorrarGasto, puedeRegistrarCompra, textoAlBorrarCompra, textoArticulosALigar, textoDeLaLista,
  totalTachados,
} from "../src/dominio";

const art = (id: string, texto: string, o: { hecho?: boolean; precio?: number | null; cantidad?: number | null; gasto?: string | null } = {}) => ({
  id, texto, hecho: o.hecho ?? true, precioCentavos: o.precio ?? null, cantidad: o.cantidad ?? null, gastoId: o.gasto ?? null,
});

describe("compraPendiente (RN-17)", () => {
  it("Leche $28 × 2 y Pan $45 tachados suman $101 (RF-48, RF-49)", () => {
    const lista = [art("1", "Leche", { precio: 2800, cantidad: 2 }), art("2", "Pan", { precio: 4500 }), art("3", "Huevo", { hecho: false, precio: 3000 })];
    const compra = compraPendiente(lista);
    expect(compra).toEqual({ articulos: [{ id: "1", texto: "Leche" }, { id: "2", texto: "Pan" }], totalCentavos: 10100 });
    expect(compra?.totalCentavos).toBe(totalTachados(lista));
  });
  it("entran los tachados sin precio, que no suman", () => {
    expect(compraPendiente([art("1", "Jamón"), art("2", "Pan", { precio: 4500 })])).toEqual({
      articulos: [{ id: "1", texto: "Jamón" }, { id: "2", texto: "Pan" }], totalCentavos: 4500,
    });
  });
  it("lo ya ligado no entra, y sin nada pendiente no hay compra", () => {
    expect(compraPendiente([art("1", "Leche", { precio: 2800, gasto: "g1" }), art("2", "Pan", { hecho: false })])).toBeNull();
    expect(compraPendiente([])).toBeNull();
  });
});

describe("quién y en qué listas", () => {
  it("solo adultos en listas de Compras de la familia", () => {
    expect(puedeRegistrarCompra("miembro", { tipo: "compras", visibilidad: "familiar" })).toBe(true);
    expect(puedeRegistrarCompra("administrador", { tipo: "compras", visibilidad: "familiar" })).toBe(true);
    expect(puedeRegistrarCompra("menor", { tipo: "compras", visibilidad: "familiar" })).toBe(false);
    expect(puedeRegistrarCompra("miembro", { tipo: "compras", visibilidad: "personal" })).toBe(false);
    expect(puedeRegistrarCompra("miembro", { tipo: "tareas", visibilidad: "familiar" })).toBe(false);
  });
});

describe("el formulario lleno", () => {
  const categorias = [{ id: "c1", nombre: "Comida", icono: "comida" }, { id: "c2", nombre: "Otros", icono: "otros" }];
  const compra = { articulos: [{ id: "1", texto: "Leche" }], totalCentavos: 10100 };
  it("total, Comida, pagué yo, hoy, toda la casa y el nombre de la lista", () => {
    expect(borradorDeCompra({ yo: "luis", nombreLista: "Súper", compra, categorias, hoy: "2026-12-21" })).toEqual({
      monto: "101.00", categoriaId: "c1", pagoUsuarioId: "luis", beneficiarioId: null, fecha: "2026-12-21", nota: "Súper",
    });
  });
  it("sin Comida, Otros; sin precios, el monto vacío", () => {
    const b = borradorDeCompra({ yo: "luis", nombreLista: "Ferretería", compra: { ...compra, totalCentavos: 0 }, categorias: [categorias[1]!], hoy: "2026-12-21" });
    expect(b.categoriaId).toBe("c2");
    expect(b.monto).toBe("");
  });
});

describe("textos", () => {
  const compraDe = (...textos: string[]) => ({ articulos: textos.map((texto, i) => ({ id: String(i), texto })), totalCentavos: 0 });
  it("qué se ligará", () => {
    expect(textoArticulosALigar(compraDe("Leche"), "Súper")).toBe("Se ligará 1 artículo de Súper: Leche");
    expect(textoArticulosALigar(compraDe("Leche", "Pan", "Huevo", "Jamón"), "Súper")).toBe("Se ligarán 4 artículos de Súper: Leche, Pan, Huevo y Jamón");
    expect(textoArticulosALigar(compraDe("Leche", "Pan", "Huevo", "Jamón", "Café"), "Súper")).toBe("Se ligarán 5 artículos de Súper: Leche, Pan, Huevo y 2 más");
  });
  it("detalle del gasto y confirmación de borrar", () => {
    expect(textoDeLaLista("Súper", 2)).toBe("De la lista Súper: 2 artículos");
    expect(textoDeLaLista("Súper", 1)).toBe("De la lista Súper: 1 artículo");
    expect(confirmacionBorrarGasto([], "yo", new Map(), textoAlBorrarCompra("Súper", 5)))
      .toBe("¿Borrar este gasto? Sus 5 artículos de Súper vuelven a contar en la lista. No se puede deshacer.");
  });
});

describe("datos de compras", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const { compraDeGasto, registrarCompra } = await import("../src/datos");
  type ClienteKasa = import("../src/db").ClienteKasa;
  type Database = import("../src/db").Database;
  function clienteFalso(responder: (n: number) => { cuerpo: unknown; estado?: number }) {
    const pedidas: { url: URL; cuerpo: Record<string, unknown> | null }[] = [];
    const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: async (url, init) => {
          pedidas.push({ url: new URL(url instanceof Request ? url.url : url), cuerpo: init?.body ? JSON.parse(String(init.body)) : null });
          const r = responder(pedidas.length);
          return new Response(JSON.stringify(r.cuerpo), { status: r.estado ?? 200, headers: { "Content-Type": "application/json" } });
        },
      },
    });
    return { db, pedidas };
  }
  const HOY = "2026-12-21";
  const borrador = { monto: "101", categoriaId: "comida", pagoUsuarioId: "luis", beneficiarioId: null, fecha: HOY, nota: "Súper" };
  const fila = {
    id: "g1", monto_centavos: 10100, moneda: "MXN", categoria_id: "comida", pago_usuario_id: "luis", beneficiario_id: null, creado_por: "luis",
    fecha: HOY, nota: "Súper", creado_en: "2026-12-21T18:00:00+00:00", division: [], articulos: 2,
  };
  const datos = { id: "g1", familiaId: "f1", listaId: "l1", articulos: ["a1", "a2"], borrador, hoy: HOY };

  it("registra en una sola llamada, con los artículos que se vieron", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    const r = await registrarCompra(db, datos);
    expect(r.gasto.montoCentavos).toBe(10100);
    expect(r.ligados).toBe(2);
    expect(pedidas).toHaveLength(1);
    expect(pedidas[0]!.url.pathname).toBe("/rest/v1/rpc/registrar_compra");
    expect(pedidas[0]!.cuerpo).toMatchObject({ p_id: "g1", p_lista: "l1", p_articulos: ["a1", "a2"], p_monto: 10100, p_nota: "Súper" });
  });
  it("si alguien se adelantó, lo dice en español", async () => {
    const { db } = clienteFalso(() => ({ estado: 400, cuerpo: { code: "P0001", message: "Alguien ya registró parte de esta compra" } }));
    await expect(registrarCompra(db, datos)).rejects.toThrow("Alguien ya registró parte de esta compra. Revisa la lista.");
  });
  it("lo que no es válido no sale a la red", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    await expect(registrarCompra(db, { ...datos, borrador: { ...borrador, monto: "" } })).rejects.toThrow(/cuánto/);
    await expect(registrarCompra(db, { ...datos, articulos: [] })).rejects.toThrow(/tachados/);
    expect(pedidas).toHaveLength(0);
  });
  it("si el reintento encuentra otros datos, guarda los últimos", async () => {
    const { db, pedidas } = clienteFalso((n) => ({ cuerpo: n === 1 ? { ...fila, monto_centavos: 9000 } : fila }));
    expect((await registrarCompra(db, datos)).gasto.montoCentavos).toBe(10100);
    expect(pedidas.map((p) => p.url.pathname)).toEqual(["/rest/v1/rpc/registrar_compra", "/rest/v1/rpc/guardar_gasto"]);
  });
  it("de qué lista salió un gasto", async () => {
    const { db } = clienteFalso(() => ({ cuerpo: [{ lista_id: "l1", lista: { nombre: "Súper" } }, { lista_id: "l1", lista: { nombre: "Súper" } }] }));
    expect(await compraDeGasto(db, "g1")).toEqual({ listaId: "l1", nombreLista: "Súper", cantidad: 2 });
    expect(await compraDeGasto(clienteFalso(() => ({ cuerpo: [] })).db, "g1")).toBeNull();
  });
});
