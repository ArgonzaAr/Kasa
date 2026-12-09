import { describe, expect, it } from "vitest";
import { mensajeErrorAcceso, validarContrasena, validarCorreo, validarNombre } from "../src/dominio";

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
