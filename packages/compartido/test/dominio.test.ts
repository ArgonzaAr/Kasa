import { describe, expect, it } from "vitest";
import {
  ALFABETO_CODIGO,
  URL_PORTAL,
  correoParaEntrar,
  enlaceInvitacion,
  esCorreoInterno,
  normalizarCodigo,
  permisos,
} from "../src/dominio";

describe("Invitaciones (RN-03)", () => {
  it("el alfabeto tiene 32 símbolos sin 0, O, 1 ni I", () => {
    expect(ALFABETO_CODIGO).toHaveLength(32);
    for (const ch of "0O1I") expect(ALFABETO_CODIGO).not.toContain(ch);
  });
  it("normaliza lo que escribe la persona", () => {
    expect(normalizarCodigo("k7m-4qx ")).toBe("K7M4QX");
    expect(normalizarCodigo("K7M4Q0")).toBeNull();
    expect(normalizarCodigo("K7M4")).toBeNull();
  });
  it("el enlace apunta al portal publicado", () => {
    expect(URL_PORTAL).toBe("https://kasa-nine-delta.vercel.app");
    expect(enlaceInvitacion("ABC123")).toBe("https://kasa-nine-delta.vercel.app/i/ABC123");
    expect(enlaceInvitacion("ABC123", "https://ejemplo.com")).toBe("https://ejemplo.com/i/ABC123");
  });
});

describe("Menor sin correo (ADR-003)", () => {
  it("arma el correo interno si no hay arroba", () => {
    expect(correoParaEntrar("Sofia.R")).toBe("sofia.r@menores.kasa.app");
    expect(correoParaEntrar("Ana@Correo.com")).toBe("ana@correo.com");
    expect(esCorreoInterno("sofia.r@menores.kasa.app")).toBe(true);
  });
});

describe("Permisos de interfaz (matriz Fase 0)", () => {
  it("el Menor no ve finanzas familiares ni invita", () => {
    const p = permisos("menor");
    expect(p.finanzasFamiliares).toBe(false);
    expect(p.invitar).toBe(false);
  });
  it("el Miembro ve finanzas pero no administra", () => {
    const p = permisos("miembro");
    expect(p.finanzasFamiliares).toBe(true);
    expect(p.cambiarRoles).toBe(false);
  });
});
