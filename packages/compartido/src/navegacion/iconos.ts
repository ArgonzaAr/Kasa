/**
 * Íconos de línea de Kasa: trazos en una caja de 24 × 24, grosor 2, puntas redondas
 * y sin relleno. Web los dibuja con <svg> y móvil con react-native-svg.
 * Siempre acompañados de texto o de un nombre accesible.
 */
export const ICONOS = {
  inicio: "M3.5 10.5 12 3.5l8.5 7M5.5 9v11h5v-6h3v6h5V9",
  calendario: "M4.5 6h15v14h-15zM4.5 10.5h15M8.5 3.5V7M15.5 3.5V7",
  listas: "M10 7h9.5M10 12h9.5M10 17h9.5M4.5 6.5l1.2 1.2 2-2.2M4.5 11.5l1.2 1.2 2-2.2M4.5 16.5l1.2 1.2 2-2.2",
  notas: "M6 3.5h8.5l4 4v13H6zM14 3.5V8h4.5M9 12.5h6.5M9 16.5h4.5",
  finanzas: "M12 3.5v17M16.5 7.5c-.5-1.5-2.2-2.5-4.5-2.5-2.7 0-4.5 1.4-4.5 3.3S9.3 11 12 11.6s4.5 1.5 4.5 3.4-1.8 3.5-4.5 3.5c-2.4 0-4.1-1-4.6-2.6",
  perfil: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-3.6 3.6-6 7.5-6s6.9 2.4 7.5 6",
  mas: "M12 5v14M5 12h14",
  cerrar: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  reintentar: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4h-4",
  siguiente: "M9.5 6l6 6-6 6",
  buscar: "M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.5 15.5l5 5",
  avisos: "M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0",
  // Categorías de gasto: la clave es la que guarda la base en `categoria.icono`.
  comida: "M5 3.5v5a2.5 2.5 0 0 0 5 0v-5M7.5 3.5v17M17 20.5v-17c-2.5 1.5-3.5 4.5-3.5 8.5H17",
  casa: "M4 11.5l8-7 8 7M6 10v10h12V10M10 20v-5.5h4V20",
  transporte: "M4 16.5v-4l2-5.5h12l2 5.5v4zM4 12.5h16M6.5 16.5V19M17.5 16.5V19",
  escuela: "M2.5 9.5L12 5l9.5 4.5L12 14zM6.5 11.5v5c3 2.5 8 2.5 11 0v-5M21.5 9.5v5",
  salud: "M9.5 4h5v5.5H20v5h-5.5V20h-5v-5.5H4v-5h5.5z",
  otros: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM8 12h.01M12 12h.01M16 12h.01",
} as const;

export type NombreIcono = keyof typeof ICONOS;
