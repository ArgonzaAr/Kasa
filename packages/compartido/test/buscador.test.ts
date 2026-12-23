import { describe, expect, it } from "vitest";
import { resultadosDeRespuesta } from "../src/datos/buscador";
import {
  fechaCorta,
  fechaDeGasto,
  hayResultados,
  ordenarEventos,
  SIN_RESULTADOS,
  textoDeGasto,
  textoFechaResultado,
  textoParaBuscar,
  textoSinResultados,
  tituloResultadoNota,
  type ResultadoEvento,
} from "../src/dominio";

const hoy = new Date(2030, 0, 1, 9, 0);
const evento = (id: string, inicio: Date | string, o: Partial<ResultadoEvento> = {}): ResultadoEvento => ({
  id, titulo: id, inicio: typeof inicio === "string" ? inicio : inicio.toISOString(), fin: null, todoElDia: false, ...o,
});

describe("lo que se escribe", () => {
  it("busca desde 2 letras, sin espacios de más y hasta 100", () => {
    expect(textoParaBuscar("a")).toBeNull();
    expect(textoParaBuscar("  a ")).toBeNull();
    expect(textoParaBuscar(" ca ")).toBe("ca");
    expect(textoParaBuscar("x".repeat(150))).toHaveLength(100);
  });
  it("dice que no hay nada con lo que se escribió", () => {
    expect(textoSinResultados(" zzz ")).toBe("Nada coincide con «zzz».");
    expect(hayResultados(SIN_RESULTADOS)).toBe(false);
  });
});

describe("textoDeGasto", () => {
  it("une categoría, nota y monto", () => {
    expect(textoDeGasto({ nota: "Despensa de la semana", montoCentavos: 125000, moneda: "MXN" }, "Súper")).toBe("Súper · Despensa de la semana · $1,250.00");
  });
  it("sin nota o sin categoría", () => {
    expect(textoDeGasto({ nota: "  ", montoCentavos: 4500, moneda: "MXN" }, "Comida")).toBe("Comida · $45.00");
    expect(textoDeGasto({ nota: "Café", montoCentavos: 4500, moneda: "MXN" }, null)).toBe("Sin categoría · Café · $45.00");
  });
});

describe("fechas", () => {
  it('"Sáb 12 de enero", con la hora si la tiene', () => {
    expect(fechaCorta(new Date(2030, 0, 12), hoy)).toBe("Sáb 12 de enero");
    expect(textoFechaResultado(evento("a", new Date(2030, 0, 12, 20, 0)), hoy)).toBe("Sáb 12 de enero, 8:00 p.m.");
    expect(textoFechaResultado(evento("a", "2030-01-12T12:00:00Z", { todoElDia: true }), hoy)).toBe("Sáb 12 de enero");
  });
  it("con el año si no es el actual", () => {
    expect(fechaCorta(new Date(2029, 11, 31), hoy)).toBe("Lun 31 de diciembre de 2029");
  });
  it("la de un gasto", () => {
    expect(fechaDeGasto("2030-01-12", hoy)).toBe("Sáb 12 de enero");
  });
  it("una nota sin título", () => {
    expect(tituloResultadoNota({ titulo: "  " })).toBe("Sin título");
    expect(tituloResultadoNota({ titulo: "Café" })).toBe("Café");
  });
});

describe("ordenarEventos", () => {
  it("primero los que vienen, el más cercano arriba; después los pasados, el más reciente arriba", () => {
    const eventos = [
      evento("hace-un-mes", new Date(2029, 11, 1, 10)),
      evento("en-diez-dias", new Date(2030, 0, 11, 10)),
      evento("ayer", new Date(2029, 11, 31, 10)),
      evento("maniana", new Date(2030, 0, 2, 10)),
    ];
    expect(ordenarEventos(eventos, hoy).map((e) => e.id)).toEqual(["maniana", "en-diez-dias", "ayer", "hace-un-mes"]);
  });
  it("uno que ya empezó y no termina sigue viniendo; uno de todo el día, hasta que acaba su día", () => {
    const eventos = [
      evento("ya-paso", new Date(2030, 0, 1, 7)),
      evento("en-curso", new Date(2030, 0, 1, 8), { fin: new Date(2030, 0, 1, 11).toISOString() }),
      evento("hoy-todo-el-dia", "2030-01-01T12:00:00Z", { todoElDia: true }),
    ];
    expect(ordenarEventos(eventos, hoy).map((e) => e.id)).toEqual(["hoy-todo-el-dia", "en-curso", "ya-paso"]);
  });
});

describe("resultadosDeRespuesta", () => {
  it("convierte lo que responde la base", () => {
    const r = resultadosDeRespuesta({
      notas: [{ id: "n1", titulo: "Café para la oficina", visibilidad: "personal", fijada: true, actualizado_en: "2030-01-01T00:00:00Z" }],
      eventos: [
        { id: "e1", titulo: "Antes", inicio: new Date(2029, 11, 30).toISOString(), fin: null, todo_el_dia: false },
        { id: "e2", titulo: "Dentista", inicio: new Date(2030, 0, 3).toISOString(), fin: null, todo_el_dia: false },
      ],
      gastos: [{ id: "g1", nota: null, categoria: "Súper", monto_centavos: 125000, moneda: "MXN", fecha: "2030-01-01" }],
    }, hoy);
    expect(r.notas).toEqual([{ id: "n1", titulo: "Café para la oficina", visibilidad: "personal", fijada: true, actualizadoEn: "2030-01-01T00:00:00Z" }]);
    expect(r.eventos.map((e) => e.id)).toEqual(["e2", "e1"]);
    expect(r.gastos).toEqual([{ id: "g1", nota: null, categoria: "Súper", montoCentavos: 125000, moneda: "MXN", fecha: "2030-01-01" }]);
  });
  it("una respuesta rara no truena", () => {
    expect(resultadosDeRespuesta(null)).toEqual(SIN_RESULTADOS);
    expect(resultadosDeRespuesta({ notas: [1, null, "x"] })).toEqual(SIN_RESULTADOS);
  });
});
