import { describe, expect, it, vi } from "vitest";
import {
  MENSAJE_SIN_RESPUESTA,
  interpretarRegistro,
  mensajeErrorAcceso,
  registrarCuenta,
  validarContrasena,
  validarCorreo,
  validarNombre,
} from "../src/dominio";

describe("Crear cuenta (P02)", () => {
  const identidad = { provider: "email" };
  it("cuenta nueva: pide revisar el correo", () => {
    expect(interpretarRegistro({ data: { user: { identities: [identidad] } }, error: null })).toEqual({ tipo: "confirmar" });
  });
  it("correo registrado sin confirmar (usuario real, Supabase reenvía la liga): pide revisar el correo", () => {
    expect(interpretarRegistro({ data: { user: { identities: [identidad] } } })).toEqual({ tipo: "confirmar" });
  });
  it("correo ya confirmado con Confirm email activo: usuario ofuscado sin identities", () => {
    expect(interpretarRegistro({ data: { user: { identities: [] } }, error: null })).toEqual({ tipo: "existe" });
  });
  it("correo ya confirmado sin Confirm email: error user_already_exists o email_exists", () => {
    expect(interpretarRegistro({ error: { code: "user_already_exists" } })).toEqual({ tipo: "existe" });
    expect(interpretarRegistro({ error: { code: "email_exists" } })).toEqual({ tipo: "existe" });
    expect(interpretarRegistro({ error: { message: "User already registered" } })).toEqual({ tipo: "existe" });
  });
  it("otros errores se traducen", () => {
    expect(interpretarRegistro({ error: { code: "over_email_send_rate_limit" } })).toEqual({
      tipo: "error",
      mensaje: "Hiciste muchos intentos. Espera unos minutos y vuelve a probar.",
    });
  });
  it("una excepción no deja el botón cargando", async () => {
    const r = await registrarCuenta(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(r).toEqual({ tipo: "error", mensaje: "No hay conexión. Revisa tu internet y vuelve a probar." });
    const r2 = await registrarCuenta(() => { throw new Error("raro"); });
    expect(r2).toEqual({ tipo: "error", mensaje: "Algo salió mal. Vuelve a intentarlo." });
  });
  it("si no responde a tiempo, regresa un error para reintentar", async () => {
    vi.useFakeTimers();
    try {
      const pendiente = registrarCuenta(() => new Promise(() => {}), 20);
      await vi.advanceTimersByTimeAsync(20_000);
      expect(await pendiente).toEqual({ tipo: "error", mensaje: MENSAJE_SIN_RESPUESTA });
    } finally {
      vi.useRealTimers();
    }
  });
  it("una respuesta a tiempo gana al límite", async () => {
    expect(await registrarCuenta(async () => ({ data: { user: { identities: [] } } }))).toEqual({ tipo: "existe" });
  });
});

describe("Acceso (RF-01, RF-02)", () => {
  it("valida el correo", () => {
    expect(validarCorreo("ana@correo.com")).toBeNull();
    expect(validarCorreo("ana@correo")).not.toBeNull();
    expect(validarCorreo("")).toBe("Escribe tu correo.");
  });
  it("pide contraseñas de 8 o más con letras y números", () => {
    expect(validarContrasena("casa1234")).toBeNull();
    expect(validarContrasena("casa12")).not.toBeNull();
    expect(validarContrasena("casacasa")).toBe("Combina letras y números.");
  });
  it("valida el nombre", () => {
    expect(validarNombre("  ")).toBe("Escribe tu nombre.");
    expect(validarNombre("Ana")).toBeNull();
  });
  it("traduce los errores de Supabase", () => {
    expect(mensajeErrorAcceso({ code: "invalid_credentials" })).toBe("El correo o la contraseña no coinciden.");
    expect(mensajeErrorAcceso({ message: "Email not confirmed" })).toContain("confirma tu correo");
    expect(mensajeErrorAcceso({ code: "user_already_exists" })).toContain("Ya hay una cuenta");
    expect(mensajeErrorAcceso(null)).toBe("Algo salió mal. Vuelve a intentarlo.");
  });
});
