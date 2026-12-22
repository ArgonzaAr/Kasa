import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { borrarMovimientoCuenta, crearGasto, leerSaldosCuentas, registrarMovimientoCuenta } from "../src/datos";
import type { ClienteKasa, Database } from "../src/db";
import {
  confirmacionBorrarCuenta, confirmacionBorrarMovimiento, montoDeMovimiento, movimientosDeCuentaPorDia, nombreCuenta, textoMovimiento,
  textoPagadoDesde, textoSaldoCuenta, validarCuenta, validarMovimientoCuenta, type MovimientoCuenta,
} from "../src/dominio";

const HOY = "2026-12-22";

describe("validar una cuenta (RF-34)", () => {
  const b = { nombre: "Nómina", banco: "Banorte", ultimos4: "1234", saldoInicial: "10000" };
  it("nombre obligatorio y solo 4 dígitos, nunca el número completo", () => {
    expect(validarCuenta(b)).toBeNull();
    expect(validarCuenta({ ...b, nombre: " " })).toMatch(/nombre/);
    expect(validarCuenta({ ...b, ultimos4: "1234567890123456" })).toMatch(/últimos 4/);
    expect(validarCuenta({ ...b, ultimos4: "12a4" })).toMatch(/últimos 4/);
    expect(validarCuenta({ ...b, ultimos4: "" })).toBeNull();
    expect(validarCuenta({ ...b, saldoInicial: "" })).toBeNull();
    expect(validarCuenta({ ...b, saldoInicial: "-5" })).toMatch(/números/);
  });
});

describe("validar un movimiento (RF-35)", () => {
  const b = { tipo: "transferencia" as const, monto: "1000", destinoId: "ahorro", fecha: HOY, nota: "" };
  it("monto, destino distinto y fecha no futura", () => {
    expect(validarMovimientoCuenta(b, HOY, "nomina")).toBeNull();
    expect(validarMovimientoCuenta({ ...b, destinoId: "" }, HOY, "nomina")).toMatch(/a qué cuenta/);
    expect(validarMovimientoCuenta({ ...b, destinoId: "nomina" }, HOY, "nomina")).toMatch(/distintas/);
    expect(validarMovimientoCuenta({ ...b, tipo: "deposito", destinoId: "" }, HOY, "nomina")).toBeNull();
    expect(validarMovimientoCuenta({ ...b, monto: "0" }, HOY, "nomina")).toMatch(/mayor a cero/);
    expect(validarMovimientoCuenta({ ...b, fecha: "2026-12-23" }, HOY, "nomina")).toMatch(/futura/);
  });
});

describe("textos", () => {
  const mov = (tipo: MovimientoCuenta["tipo"], montoCentavos: number, gastoId: string | null = null) => ({ tipo, montoCentavos, gastoId });
  it("el signo con palabras", () => {
    expect(textoMovimiento(mov("deposito", 200000))).toBe("Depósito de $2,000.00");
    expect(textoMovimiento(mov("retiro", 62000, "g1"))).toBe("Gasto de $620.00");
    expect(textoMovimiento(mov("transferencia_salida", 100000))).toBe("Transferencia enviada de $1,000.00");
    expect(montoDeMovimiento(mov("transferencia_entrada", 100000))).toBe("+$1,000.00");
    expect(montoDeMovimiento(mov("retiro", 50000))).toBe("−$500.00");
  });
  it("cuenta, saldo y confirmaciones", () => {
    expect(nombreCuenta({ nombre: "Nómina", ultimos4: "1234" })).toBe("Nómina •••• 1234");
    expect(nombreCuenta({ nombre: "Ahorro", ultimos4: null })).toBe("Ahorro");
    expect(textoPagadoDesde({ nombre: "Nómina", ultimos4: "1234" })).toBe("Pagado desde Nómina •••• 1234");
    expect(textoSaldoCuenta(1150000)).toBe("$11,500.00");
    expect(textoSaldoCuenta(-12000)).toBe("−$120.00, en números rojos");
    expect(confirmacionBorrarCuenta("Nómina", 12)).toMatch(/sus 12 movimientos.*sin cuenta/);
    expect(confirmacionBorrarMovimiento({ tipo: "retiro", montoCentavos: 100000, gastoId: null, transferenciaId: "t" })).toMatch(/de las dos cuentas/);
  });
  it("historial por día, lo más reciente primero", () => {
    const m = (id: string, fecha: string, hora: string): MovimientoCuenta => ({
      id, cuentaId: "c", tipo: "deposito", montoCentavos: 1, fecha, nota: null, gastoId: null, transferenciaId: null, creadoEn: new Date(`${fecha}T${hora}:00Z`),
    });
    expect(movimientosDeCuentaPorDia([m("a", "2026-12-20", "10"), m("b", "2026-12-21", "09"), m("c", "2026-12-21", "11")])
      .map((d) => [d.fecha, d.movimientos.map((x) => x.id).join("")])).toEqual([["2026-12-21", "cb"], ["2026-12-20", "a"]]);
  });
});

function clienteFalso(responder: () => { cuerpo: unknown; estado?: number; rango?: string }) {
  const pedidas: { url: URL; cuerpo: Record<string, unknown> | null }[] = [];
  const db: ClienteKasa = createClient<Database>("http://kasa.local", "llave", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (url, init) => {
        pedidas.push({ url: new URL(url instanceof Request ? url.url : url), cuerpo: init?.body ? JSON.parse(String(init.body)) : null });
        const r = responder();
        return new Response(JSON.stringify(r.cuerpo), { status: r.estado ?? 200, headers: { "Content-Type": "application/json", ...(r.rango ? { "Content-Range": r.rango } : {}) } });
      },
    },
  });
  return { db, pedidas };
}

describe("datos de cuentas", () => {
  it("una transferencia va en un solo viaje", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: {} }));
    await registrarMovimientoCuenta(db, { id: "t1", cuentaId: "nomina", borrador: { tipo: "transferencia", monto: "1000", destinoId: "ahorro", fecha: HOY, nota: "" }, hoy: HOY });
    expect(pedidas[0]!.url.pathname).toBe("/rest/v1/rpc/transferir");
    expect(pedidas[0]!.cuerpo).toEqual({ p_id: "t1", p_origen: "nomina", p_destino: "ahorro", p_monto: 100000, p_fecha: HOY, p_nota: "" });
  });
  it("un depósito también", async () => {
    const { db, pedidas } = clienteFalso(() => ({ cuerpo: {} }));
    await registrarMovimientoCuenta(db, { id: "d1", cuentaId: "nomina", borrador: { tipo: "deposito", monto: "2000", destinoId: "", fecha: HOY, nota: " Aguinaldo " }, hoy: HOY });
    expect(pedidas[0]!.url.pathname).toBe("/rest/v1/rpc/guardar_movimiento");
    expect(pedidas[0]!.cuerpo).toMatchObject({ p_tipo: "deposito", p_monto: 200000, p_nota: "Aguinaldo" });
  });
  it("saldos por cuenta", async () => {
    const { db } = clienteFalso(() => ({ cuerpo: [{ cuenta_id: "nomina", saldo_centavos: 1150000 }] }));
    expect(await leerSaldosCuentas(db, "f1")).toEqual(new Map([["nomina", 1150000]]));
  });
  it("el retiro de un gasto no se borra desde la cuenta, y lo dice", async () => {
    const { db } = clienteFalso(() => ({ estado: 403, cuerpo: { code: "42501", message: "Este movimiento es de un gasto: cámbialo desde el gasto" } }));
    await expect(borrarMovimientoCuenta(db, "m1")).rejects.toThrow("Este movimiento es de un gasto: cámbialo desde el gasto.");
  });
  it("el gasto manda su cuenta solo si el formulario la ofrece", async () => {
    const fila = { id: "g1", monto_centavos: 62000, moneda: "MXN", categoria_id: null, pago_usuario_id: "ana", beneficiario_id: null, creado_por: "ana",
      fecha: HOY, nota: null, creado_en: "2026-12-22T10:00:00Z", cuenta_compartida_id: "nomina", division: [] };
    const borrador = { monto: "620", categoriaId: null, pagoUsuarioId: "ana", beneficiarioId: null, fecha: HOY, nota: "" };
    const con = clienteFalso(() => ({ cuerpo: fila }));
    expect((await crearGasto(con.db, { id: "g1", familiaId: "f1", borrador: { ...borrador, cuentaId: "nomina" }, hoy: HOY })).gasto.cuentaId).toBe("nomina");
    expect(con.pedidas[0]!.cuerpo!.p_cuenta).toEqual({ id: "nomina" });
    const sin = clienteFalso(() => ({ cuerpo: { ...fila, cuenta_compartida_id: null } }));
    await crearGasto(sin.db, { id: "g1", familiaId: "f1", borrador, hoy: HOY });
    expect(sin.pedidas[0]!.cuerpo).not.toHaveProperty("p_cuenta");
  });
});
