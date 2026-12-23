import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { borrarGasto, crearGasto, editarGasto, FILAS_POR_PAGINA, leerGastosDelMes, leerResumenGastos, listarCategorias, obtenerGasto } from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";
import {
  borradorDeGasto, borradorNuevo, detalleGasto, filtrarGastos, gastosPorDia, hayFiltros, iconoCategoria, mesDe, nombreMes, nombrePersona, opcionesFiltro,
  puedeEditarGasto, rangoDelMes, SIN_CATEGORIA, SIN_FILTROS, sumarGastos, sumarMeses, textoFechaGasto, textoMesGastos, textoMonto, totalesPorCategoria,
  validarGasto, type BorradorGasto, type Categoria, type Gasto,
} from "../src/dominio";

const gasto = (o: Partial<Gasto> & Pick<Gasto, "id">): Gasto => ({
  montoCentavos: 10000, moneda: "MXN", categoriaId: "comida", pagoUsuarioId: "ana", beneficiarioId: null, creadoPor: "ana",
  fecha: "2026-12-18", nota: null, creadoEn: new Date("2026-12-18T18:00:00Z"), ...o,
});
const categorias: Categoria[] = [
  { id: "comida", nombre: "Comida", icono: "comida" }, { id: "casa", nombre: "Casa", icono: "casa" }, { id: "otros", nombre: "Otros", icono: "otros" },
];
const personas = new Map([["ana", { nombre: "Ana" }], ["luis", { nombre: "Luis" }], ["sofia", { nombre: "Sofía" }]]);
const HOY = "2026-12-18";

describe("formulario", () => {
  it("solo el monto queda por llenar: Otros, pagué yo, hoy y para toda la casa", () => {
    expect(borradorNuevo({ yo: "ana", rol: "miembro", categorias, hoy: HOY })).toEqual({
      monto: "", categoriaId: "otros", pagoUsuarioId: "ana", beneficiarioId: null, fecha: HOY, nota: "", cuentaId: null,
    });
  });
  it("el de un Menor es para él; sin Otros, queda sin categoría", () => {
    const b = borradorNuevo({ yo: "sofia", rol: "menor", categorias: [], hoy: HOY });
    expect(b.beneficiarioId).toBe("sofia");
    expect(b.categoriaId).toBeNull();
  });
  const base: BorradorGasto = { monto: "850", categoriaId: null, pagoUsuarioId: "ana", beneficiarioId: null, fecha: HOY, nota: "" };
  it("acepta un monto con pesos, comas y centavos", () => {
    for (const monto of ["850", "$1,234.50", "85.5", "9999999.99"]) expect(validarGasto({ ...base, monto }, HOY)).toBeNull();
  });
  it("rechaza vacío, cero, letras, negativo y más del tope, en español", () => {
    expect(validarGasto({ ...base, monto: " " }, HOY)).toMatch(/cuánto/);
    expect(validarGasto({ ...base, monto: "0.00" }, HOY)).toMatch(/mayor a cero/);
    for (const monto of ["abc", "-5", "8.555"]) expect(validarGasto({ ...base, monto }, HOY)).toMatch(/con números/);
    expect(validarGasto({ ...base, monto: "10000000" }, HOY)).toMatch(/9,999,999\.99/);
  });
  it("la fecha es un día real y no futuro", () => {
    expect(validarGasto({ ...base, fecha: "2026-12-19" }, HOY)).toMatch(/futura/);
    for (const fecha of ["", "2026-02-30", "18/12/2026"]) expect(validarGasto({ ...base, fecha }, HOY)).toMatch(/Elige la fecha/);
  });
  it("la nota llega a 200 caracteres", () => {
    expect(validarGasto({ ...base, nota: "a".repeat(200) }, HOY)).toBeNull();
    expect(validarGasto({ ...base, nota: "a".repeat(201) }, HOY)).toMatch(/200/);
  });
  it("al editar, el monto vuelve a texto sin perder centavos", () => {
    expect(textoMonto(85050)).toBe("850.50");
    expect(textoMonto(5)).toBe("0.05");
    expect(borradorDeGasto(gasto({ id: "g", montoCentavos: 123456789, nota: "Súper" }))).toMatchObject({ monto: "1234567.89", nota: "Súper" });
  });
});

describe("meses", () => {
  it("cruza el año en las dos direcciones", () => {
    expect(mesDe(HOY)).toBe("2026-12");
    expect(sumarMeses("2026-12", 1)).toBe("2027-01");
    expect(sumarMeses("2026-01", -1)).toBe("2025-12");
    expect(rangoDelMes("2026-12")).toEqual({ desde: "2026-12-01", hasta: "2027-01-01" });
  });
  it("textos", () => {
    expect(textoMesGastos("2026-12")).toBe("diciembre de 2026");
    expect(nombreMes("2026-11")).toBe("Noviembre");
    expect(textoFechaGasto("2026-12-31", new Date(2026, 11, 31))).toBe("Jueves, 31 de diciembre");
  });
});

describe("ver, filtrar y sumar", () => {
  const gastos = [
    gasto({ id: "a", montoCentavos: 85000 }),
    gasto({ id: "b", montoCentavos: 5000, pagoUsuarioId: "luis", fecha: "2026-12-20" }),
    gasto({ id: "c", montoCentavos: 30000, categoriaId: "casa", pagoUsuarioId: "luis" , creadoEn: new Date("2026-12-18T20:00:00Z") }),
    gasto({ id: "d", montoCentavos: 101, categoriaId: null }),
  ];
  it("combina los dos filtros", () => {
    expect(filtrarGastos(gastos, SIN_FILTROS)).toHaveLength(4);
    expect(filtrarGastos(gastos, { categoriaId: "comida", pagoUsuarioId: null }).map((g) => g.id)).toEqual(["a", "b"]);
    expect(filtrarGastos(gastos, { categoriaId: "comida", pagoUsuarioId: "ana" }).map((g) => g.id)).toEqual(["a"]);
    expect(filtrarGastos(gastos, { categoriaId: SIN_CATEGORIA, pagoUsuarioId: null }).map((g) => g.id)).toEqual(["d"]);
    expect(hayFiltros(SIN_FILTROS)).toBe(false);
    expect(hayFiltros({ categoriaId: null, pagoUsuarioId: "ana" })).toBe(true);
  });
  it("agrupa por día, del más reciente al más antiguo", () => {
    expect(gastosPorDia(gastos).map((d) => [d.fecha, d.gastos.map((g) => g.id)])).toEqual([["2026-12-20", ["b"]], ["2026-12-18", ["c", "a", "d"]]]);
  });
  it("las categorías van de mayor a menor y suman el total", () => {
    const totales = totalesPorCategoria(gastos, categorias);
    expect(totales.map((x) => [x.nombre, x.centavos])).toEqual([["Comida", 90000], ["Casa", 30000], ["Sin categoría", 101]]);
    expect(totales.reduce((s, x) => s + x.centavos, 0)).toBe(sumarGastos(gastos));
  });
  it("los filtros ofrecen a quien pagó algo y conservan el filtro activo", () => {
    const o = opcionesFiltro({ gastos: [gastos[0]!], categorias, filtro: { categoriaId: null, pagoUsuarioId: "luis" }, nombrar: (id) => personas.get(id)!.nombre });
    expect(o.pagaron.map((x) => x.nombre)).toEqual(["Ana", "Luis"]);
    expect(o.categorias.map((x) => x.nombre)).toEqual(["Comida", "Casa", "Otros"]);
    expect(opcionesFiltro({ gastos, categorias, filtro: SIN_FILTROS, nombrar: (id) => id }).categorias.at(-1)!.id).toBe(SIN_CATEGORIA);
  });
  it("un ícono desconocido usa el de Otros", () => {
    expect(iconoCategoria("salud")).toBe("salud");
    for (const x of ["mas", "mascotas", null]) expect(iconoCategoria(x)).toBe("otros");
  });
  it("dice quién pagó, para quién si no es toda la casa, y la nota", () => {
    expect(detalleGasto(gasto({ id: "a" }), "ana", personas)).toBe("Pagaste tú");
    expect(detalleGasto(gasto({ id: "a", beneficiarioId: "sofia", nota: "Zapatos" }), "luis", personas)).toBe("Pagó Ana. Para Sofía. Zapatos");
    expect(nombrePersona(null, "ana", personas)).toBe("Sin registrar");
  });
  it("edita un adulto, no un Menor", () => {
    expect(["administrador", "miembro", "menor", null].map((r) => puedeEditarGasto(r as never))).toEqual([true, true, false, false]);
  });
});

// Datos -----------------------------------------------------------------------------------------

/** Cliente real con la red simulada: guarda lo pedido y responde en orden. */
function clienteFalso(responder: (n: number, url: URL, cuerpo: Record<string, unknown> | null) => { estado?: number; cuerpo: unknown; rango?: string }) {
  const pedidas: { url: URL; cuerpo: Record<string, unknown> | null }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        const p = { url: new URL(url instanceof Request ? url.url : url), cuerpo: init?.body ? JSON.parse(String(init.body)) : null };
        pedidas.push(p);
        const r = responder(pedidas.length, p.url, p.cuerpo);
        return new Response(JSON.stringify(r.cuerpo), { status: r.estado ?? 200, headers: { "Content-Type": "application/json", ...(r.rango ? { "Content-Range": r.rango } : {}) } });
      },
    },
  });
  return { db, pedidas };
}
const fila = {
  id: "g1", monto_centavos: 85000, moneda: "MXN", categoria_id: "comida", pago_usuario_id: "ana", beneficiario_id: null, creado_por: "ana",
  fecha: HOY, nota: "Súper", creado_en: "2026-12-18T18:00:00+00:00",
};
const borrador: BorradorGasto = { monto: "850", categoriaId: "comida", pagoUsuarioId: "ana", beneficiarioId: null, fecha: HOY, nota: "Súper " };
const datos = { id: "g1", familiaId: "f1", borrador, hoy: HOY };

describe("datos", () => {
  it("lee el mes completo aunque pase del tope de la API", async () => {
    const { db, pedidas } = clienteFalso((n) => ({ cuerpo: Array.from({ length: n === 1 ? FILAS_POR_PAGINA : 2 }, (_, i) => ({ ...fila, id: `${n}-${i}` })) }));
    expect(await leerGastosDelMes(db, "f1", "2026-12")).toHaveLength(FILAS_POR_PAGINA + 2);
    expect(pedidas[0]!.url.searchParams.getAll("fecha")).toEqual(["gte.2026-12-01", "lt.2027-01-01"]);
    expect(pedidas[1]!.url.searchParams.get("offset")).toBe("1000");
  });
  it("categorías por nombre, con Otros al final", async () => {
    const { db } = clienteFalso(() => ({ cuerpo: [{ id: "1", nombre: "Otros", icono: null }, { id: "2", nombre: "Salud", icono: null }, { id: "3", nombre: "Casa", icono: null }] }));
    expect((await listarCategorias(db, "f1")).map((c) => c.nombre)).toEqual(["Casa", "Salud", "Otros"]);
  });
  it("registra en una sola llamada, con el monto en centavos", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    expect((await crearGasto(db, datos)).gasto).toMatchObject({ id: "g1", montoCentavos: 85000 });
    expect(pedidas).toHaveLength(1);
    expect(pedidas[0]!.cuerpo).toEqual({
      p_id: "g1", p_nuevo: true, p_familia: "f1", p_monto: 85000, p_categoria: "comida", p_pago: "ana", p_beneficiario: null, p_fecha: HOY, p_nota: "Súper",
    });
  });
  it("si ya se había guardado con otros datos, quedan los últimos", async () => {
    const { db, pedidas } = clienteFalso((n) => ({ cuerpo: n === 1 ? { ...fila, monto_centavos: 100 } : fila }));
    expect((await crearGasto(db, datos)).gasto.montoCentavos).toBe(85000);
    expect(pedidas.map((p) => p.cuerpo!.p_nuevo)).toEqual([true, false]);
  });
  it("manda la división y lee las partes que calculó la base (SPEC 08)", async () => {
    const partes = [{ usuario_id: "ana", parte_centavos: 42500, porcentaje: null }, { usuario_id: "luis", parte_centavos: 42500, porcentaje: null }];
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: { ...fila, division: partes } }));
    const division = { forma: "iguales" as const, usuarios: ["ana", "luis"], porcentajes: {} };
    const r = await crearGasto(db, { ...datos, division });
    expect(pedidas[0]!.cuerpo!.p_division).toEqual({ forma: "iguales", usuarios: ["ana", "luis"] });
    expect(r.partes).toEqual([{ usuarioId: "ana", parteCentavos: 42500, porcentaje: null }, { usuarioId: "luis", parteCentavos: 42500, porcentaje: null }]);
    expect(r.gasto.participantes).toBe(2);
    expect(pedidas).toHaveLength(1);
  });
  it("si el reintento encuentra otra división, guarda la última", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: { ...fila, division: [] } }));
    await crearGasto(db, { ...datos, division: { forma: "iguales", usuarios: ["ana", "luis"], porcentajes: {} } });
    expect(pedidas.map((p) => p.cuerpo!.p_nuevo)).toEqual([true, false]);
  });
  it("una división inválida no sale a la red", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    await expect(crearGasto(db, { ...datos, division: { forma: "iguales", usuarios: ["ana"], porcentajes: {} } })).rejects.toThrow(/dos personas/);
    expect(pedidas).toHaveLength(0);
  });
  it("y a un Menor, que no edita, se le explica", async () => {
    const { db } = clienteFalso((n) => (n === 1 ? { cuerpo: { ...fila, monto_centavos: 100 } } : { estado: 403, cuerpo: { message: "No puedes editar este gasto", code: "42501" } }));
    await expect(crearGasto(db, datos)).rejects.toThrow(/ya se había guardado/);
  });
  it("lo que no es válido ni siquiera sale a la red", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: fila }));
    await expect(crearGasto(db, { ...datos, borrador: { ...borrador, monto: "0" } })).rejects.toThrow(/mayor a cero/);
    expect(pedidas).toHaveLength(0);
  });
  it("explica los errores en español", async () => {
    const con = (code: string, message: string) => clienteFalso(() => ({ estado: 400, cuerpo: { message, code } })).db;
    await expect(editarGasto(con("P0002", "Este gasto ya no existe"), datos)).rejects.toThrow("Este gasto ya no existe.");
    await expect(editarGasto(con("42501", "permission denied"), datos)).rejects.toThrow("No tienes permiso para cambiar este gasto.");
    await expect(editarGasto(con("23514", 'violates check constraint "x"'), datos)).rejects.toThrow("No se pudo guardar el gasto.");
  });
  it("un gasto que no existe o no se puede ver es null", async () => {
    expect(await obtenerGasto(clienteFalso(() => ({ cuerpo: [] })).db, "g1")).toBeNull();
    expect(await obtenerGasto(clienteFalso(() => ({ estado: 400, cuerpo: { message: "x", code: "22P02" } })).db, "mal")).toBeNull();
  });
  it("borrar lo que ya no está avisa", async () => {
    const { db } = clienteFalso(() => ({ cuerpo: [], rango: "*/0" }));
    await expect(borrarGasto(db, "g1")).rejects.toThrow(/ya no existe/);
  });
  it("resumen del mes", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: [{ total_centavos: 425000, anterior_centavos: 980000 }] }));
    expect(await leerResumenGastos(db, "f1", HOY)).toEqual({ totalCentavos: 425000, anteriorCentavos: 980000 });
    expect(pedidas[0]!.cuerpo).toEqual({ p_familia: "f1", p_hoy: HOY });
  });
});

describe("Barra del mes por categoría (SPEC 20)", async () => {
  const { barraDeCategorias } = await import("../src/dominio");
  const c = (id: string, centavos: number) => ({ id, nombre: id, icono: "mas" as const, centavos });
  it("cada categoría con su parte del total", () => {
    expect(barraDeCategorias([c("comida", 7500), c("casa", 2500)]).map((t) => [t.id, t.porcentaje])).toEqual([["comida", 75], ["casa", 25]]);
  });
  it("con más de cinco, las demás van juntas en Otras", () => {
    const tramos = barraDeCategorias([c("a", 600), c("b", 500), c("c", 400), c("d", 300), c("e", 100), c("f", 100)]);
    expect(tramos.map((t) => t.id)).toEqual(["a", "b", "c", "d", "otras"]);
    expect(tramos.at(-1)).toMatchObject({ nombre: "Otras", centavos: 200 });
    expect(tramos.reduce((s, t) => s + t.porcentaje, 0)).toBeCloseTo(100);
  });
  it("sin gastos, sin barra", () => {
    expect(barraDeCategorias([])).toEqual([]);
  });
});
