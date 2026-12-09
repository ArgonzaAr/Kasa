/** Tipografía: Familjen Grotesk (Fase 1). Sin etiquetas en mayúsculas. */
export const fuente = {
  familia: "Familjen Grotesk",
  pesos: { normal: "400", medio: "500", seminegrita: "600", negrita: "700" },
} as const;

/** Tamaños de texto en px (puntos en móvil). */
export const texto = {
  pequeno: { tamano: 13, alto: 18 },
  cuerpo: { tamano: 16, alto: 22 },
  subtitulo: { tamano: 18, alto: 24 },
  titulo: { tamano: 24, alto: 30 },
  tituloGrande: { tamano: 32, alto: 38 },
  /** Cifra grande de Finanzas. */
  cifra: { tamano: 48, alto: 52, espaciado: -0.04 },
} as const;

/** Escala de espacios en múltiplos de 4. */
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

/** Radios: 14 a 18 en controles y tarjetas, 10 en barras. */
export const radio = { barra: 10, control: 14, tarjeta: 18, completo: 999 } as const;

export const tamano = {
  /** Toque mínimo de 44 × 44 (accesibilidad). */
  toqueMinimo: 44,
  botonPrincipal: 56,
  barraInferior: 64,
} as const;
