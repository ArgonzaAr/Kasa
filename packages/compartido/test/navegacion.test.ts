import { describe, expect, it } from "vitest";
import { ACCIONES_AGREGAR, accionesParaRol, ICONOS, SECCIONES, SECCIONES_ANTES_DEL_MAS, seccionDeRuta } from "../src/navegacion";

describe("Navegación (especificación, sección 2)", () => {
  it("la barra tiene seis secciones y el + va entre Listas y Notas", () => {
    expect(SECCIONES.map((s) => s.nombre)).toEqual(["Inicio", "Calendario", "Listas", "Notas", "Finanzas", "Perfil"]);
    expect(SECCIONES[SECCIONES_ANTES_DEL_MAS - 1]?.clave).toBe("listas");
    expect(SECCIONES[SECCIONES_ANTES_DEL_MAS]?.clave).toBe("notas");
  });
  it("el + ofrece Evento, Lista, Nota y Gasto", () => {
    expect(ACCIONES_AGREGAR.map((a) => a.nombre)).toEqual(["Evento", "Lista", "Nota", "Gasto", "Por pagar"]);
    expect(accionesParaRol(ACCIONES_AGREGAR, false).map((a) => a.nombre)).toEqual(["Evento", "Lista", "Nota", "Gasto"]);
  });
  it("cada sección e ícono usado existe", () => {
    for (const x of [...SECCIONES, ...ACCIONES_AGREGAR]) expect(ICONOS[x.icono]).toBeTruthy();
  });
  it("reconoce la sección de una ruta y de sus pantallas internas", () => {
    expect(seccionDeRuta("/notas")).toBe("notas");
    expect(seccionDeRuta("/notas/123")).toBe("notas");
    expect(seccionDeRuta("/notasx")).toBeNull();
    expect(seccionDeRuta("/perfil/editar")).toBe("perfil");
    expect(seccionDeRuta("/familia/invitar")).toBe("perfil");
    expect(seccionDeRuta("/empezar")).toBeNull();
  });
});
