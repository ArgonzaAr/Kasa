import { describe, expect, it } from "vitest";
import {
  aplicarCambio,
  borradorVacio,
  cambiarTipo,
  haceCuanto,
  leerContenido,
  limpiarBorrador,
  nuevoIdCasilla,
  ordenarNotas,
  progresoCasillas,
  puedeCambiarVisibilidad,
  puedeEditarNota,
  resumenNota,
  tituloVisible,
  validarBorrador,
  type Nota,
} from "../src/dominio";

const nota = (id: string, o: Partial<Nota> = {}): Nota => ({
  id,
  familiaId: "f",
  duenioId: "ana",
  visibilidad: "familiar",
  titulo: id,
  contenido: { tipo: "texto", texto: "" },
  fijada: false,
  creadoEn: "2026-12-01T10:00:00Z",
  actualizadoEn: "2026-12-01T10:00:00Z",
  ...o,
});

describe("Permisos de notas (igual que las políticas RLS)", () => {
  const familiar = nota("n", { duenioId: "ana" });
  const personal = nota("p", { duenioId: "ana", visibilidad: "personal", familiaId: null });
  it("el dueño siempre edita las suyas, también un Menor", () => {
    expect(puedeEditarNota(familiar, "ana", "menor")).toBe(true);
    expect(puedeEditarNota(personal, "ana", "menor")).toBe(true);
  });
  it("un adulto edita las familiares de otros", () => {
    expect(puedeEditarNota(familiar, "luis", "miembro")).toBe(true);
    expect(puedeEditarNota(familiar, "beto", "administrador")).toBe(true);
  });
  it("un Menor no edita las familiares de otros", () => {
    expect(puedeEditarNota(familiar, "sofi", "menor")).toBe(false);
  });
  it("nadie más edita una personal, ni el Administrador", () => {
    expect(puedeEditarNota(personal, "luis", "administrador")).toBe(false);
  });
  it("sin sesión no se edita nada", () => {
    expect(puedeEditarNota(familiar, null, "administrador")).toBe(false);
  });
  it("solo el dueño cambia Familiar o Personal; al crear, quien crea", () => {
    expect(puedeCambiarVisibilidad(familiar, "ana")).toBe(true);
    expect(puedeCambiarVisibilidad(familiar, "luis")).toBe(false);
    expect(puedeCambiarVisibilidad(null, "luis")).toBe(true);
  });
});

describe("Contenido", () => {
  it("lee texto y casillas, y lo raro lo trata como texto vacío", () => {
    expect(leerContenido({ tipo: "texto", texto: "hola" })).toEqual({ tipo: "texto", texto: "hola" });
    expect(leerContenido({ tipo: "casillas", casillas: [{ id: "a", texto: "Leche", hecha: true }, { id: 3 }] }))
      .toEqual({ tipo: "casillas", casillas: [{ id: "a", texto: "Leche", hecha: true }] });
    expect(leerContenido({})).toEqual({ tipo: "texto", texto: "" });
    expect(leerContenido(null)).toEqual({ tipo: "texto", texto: "" });
  });
  it("de texto a casillas: cada renglón es una casilla", () => {
    const c = cambiarTipo({ tipo: "texto", texto: "Leche\n\n  Pan \nHuevo" }, "casillas");
    expect(c.tipo === "casillas" && c.casillas.map((x) => [x.texto, x.hecha])).toEqual([["Leche", false], ["Pan", false], ["Huevo", false]]);
  });
  it("de casillas a texto: cada casilla es un renglón", () => {
    expect(cambiarTipo({ tipo: "casillas", casillas: [{ id: "a", texto: "Leche", hecha: true }, { id: "b", texto: "Pan", hecha: false }] }, "texto"))
      .toEqual({ tipo: "texto", texto: "Leche\nPan" });
  });
  it("ids de casilla distintos y cortos", () => {
    const ids = new Set(Array.from({ length: 500 }, nuevoIdCasilla));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id.length).toBeLessThanOrEqual(40);
  });
});

describe("Antes de guardar", () => {
  it("una nota sin título ni contenido no se guarda", () => {
    expect(validarBorrador(borradorVacio())).toBe("Escribe un título o algo en la nota.");
    expect(validarBorrador({ ...borradorVacio("casillas"), contenido: { tipo: "casillas", casillas: [{ id: "a", texto: "  ", hecha: false }] } }))
      .not.toBeNull();
  });
  it("basta con un título o con contenido", () => {
    expect(validarBorrador({ ...borradorVacio(), titulo: "Wifi" })).toBeNull();
    expect(validarBorrador({ ...borradorVacio(), contenido: { tipo: "texto", texto: "clave 1234" } })).toBeNull();
  });
  it("respeta los límites de la base", () => {
    expect(validarBorrador({ ...borradorVacio(), titulo: "t".repeat(121) })).toMatch(/120/);
    expect(validarBorrador({ ...borradorVacio(), contenido: { tipo: "texto", texto: "a".repeat(10001) } })).toMatch(/10,000/);
    const muchas = Array.from({ length: 101 }, (_, i) => ({ id: String(i), texto: "x", hecha: false }));
    expect(validarBorrador({ ...borradorVacio(), contenido: { tipo: "casillas", casillas: muchas } })).toMatch(/100/);
    expect(validarBorrador({ ...borradorVacio(), contenido: { tipo: "casillas", casillas: [{ id: "a", texto: "x".repeat(301), hecha: false }] } })).toMatch(/300/);
  });
  it("limpia espacios y quita casillas vacías", () => {
    const l = limpiarBorrador({ ...borradorVacio(), titulo: "  Súper   del  sábado ",
      contenido: { tipo: "casillas", casillas: [{ id: "a", texto: " Leche ", hecha: false }, { id: "b", texto: "", hecha: false }] } });
    expect(l.titulo).toBe("Súper del sábado");
    expect(l.contenido).toEqual({ tipo: "casillas", casillas: [{ id: "a", texto: "Leche", hecha: false }] });
  });
});

describe("Lista en vivo", () => {
  const a = nota("a", { actualizadoEn: "2026-12-01T10:00:00Z" });
  const b = nota("b", { actualizadoEn: "2026-12-02T10:00:00Z" });
  const c = nota("c", { actualizadoEn: "2026-11-01T10:00:00Z", fijada: true });
  it("fijadas arriba y luego la más reciente", () => {
    expect(ordenarNotas([a, b, c]).map((n) => n.id)).toEqual(["c", "b", "a"]);
  });
  it("una nota nueva o editada entra en su lugar, sin duplicarse", () => {
    const editada = { ...a, actualizadoEn: "2026-12-03T10:00:00Z" };
    expect(aplicarCambio([c, b, a], { tipo: "guardada", nota: editada }).map((n) => n.id)).toEqual(["c", "a", "b"]);
    expect(aplicarCambio([c, b], { tipo: "guardada", nota: a }).map((n) => n.id)).toEqual(["c", "b", "a"]);
  });
  it("una borrada se quita (o no pasa nada si no estaba)", () => {
    expect(aplicarCambio([c, b, a], { tipo: "borrada", id: "b" }).map((n) => n.id)).toEqual(["c", "a"]);
    expect(aplicarCambio([c], { tipo: "borrada", id: "zzz" }).map((n) => n.id)).toEqual(["c"]);
  });
});

describe("Cómo se muestra", () => {
  it("progreso de casillas", () => {
    expect(progresoCasillas({ tipo: "casillas", casillas: [{ id: "a", texto: "x", hecha: true }, { id: "b", texto: "y", hecha: false }] })).toBe("1 de 2");
    expect(progresoCasillas({ tipo: "texto", texto: "x" })).toBeNull();
  });
  it("resumen sin punto medio y recortado", () => {
    expect(resumenNota({ tipo: "texto", texto: "Uno\nDos" })).toBe("Uno Dos");
    expect(resumenNota({ tipo: "texto", texto: "a".repeat(200) }, 20)).toHaveLength(20);
    expect(resumenNota({ tipo: "casillas", casillas: [{ id: "a", texto: "Leche", hecha: true }, { id: "b", texto: "Pan", hecha: false }] })).toBe("Pan");
  });
  it("título visible aunque no se haya escrito", () => {
    expect(tituloVisible({ titulo: "", contenido: { tipo: "texto", texto: "\nClave del wifi: 1234\nOtra" } })).toBe("Clave del wifi: 1234");
    expect(tituloVisible({ titulo: " ", contenido: { tipo: "casillas", casillas: [] } })).toBe("Nota sin título");
  });
  it("hace cuánto, en español", () => {
    const ahora = new Date(2026, 11, 16, 12, 0);
    expect(haceCuanto(new Date(2026, 11, 16, 11, 59, 30), ahora)).toBe("hace un momento");
    expect(haceCuanto(new Date(2026, 11, 16, 11, 55), ahora)).toBe("hace 5 min");
    expect(haceCuanto(new Date(2026, 11, 15, 20, 0), ahora)).toBe("ayer");
    expect(haceCuanto(new Date(2026, 11, 3, 9, 0), ahora)).toBe("3 de diciembre");
  });
});

describe("Buscar en notas (SPEC 19)", async () => {
  const { buscarNotas, quienLaVe } = await import("../src/dominio");
  const nota = (titulo: string, contenido: { tipo: "texto"; texto: string } | { tipo: "casillas"; casillas: { id: string; texto: string; hecha: boolean }[] }) => ({ titulo, contenido });
  const notas = [
    nota("Clave del wifi", { tipo: "texto", texto: "Red: Casa" }),
    nota("Súper del sábado", { tipo: "casillas", casillas: [{ id: "1", texto: "Leche", hecha: false }, { id: "2", texto: "Plátano", hecha: true }] }),
    nota("", { tipo: "texto", texto: "Llevar el coche al servicio" }),
  ];
  const titulos = (q: string) => buscarNotas(notas, q).map((n) => n.titulo || n.contenido.tipo);
  it("por título, sin acentos ni mayúsculas", () => {
    expect(titulos("wifi")).toEqual(["Clave del wifi"]);
    expect(titulos("CLAVE")).toEqual(["Clave del wifi"]);
    expect(titulos("super")).toEqual(["Súper del sábado"]);
  });
  it("por texto y por casillas", () => {
    expect(titulos("platano")).toEqual(["Súper del sábado"]);
    expect(titulos("coche")).toEqual(["texto"]);
  });
  it("sin texto, todas; sin coincidencias, ninguna", () => {
    expect(buscarNotas(notas, "  ")).toHaveLength(3);
    expect(buscarNotas(notas, "pasaporte")).toHaveLength(0);
  });
  it("quién la ve, en una frase", () => {
    expect(quienLaVe({ visibilidad: "familiar" })).toBe("La ve toda la familia.");
    expect(quienLaVe({ visibilidad: "personal" })).toBe("Solo tú la ves.");
  });
});
