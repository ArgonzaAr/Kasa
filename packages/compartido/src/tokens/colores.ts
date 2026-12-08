/**
 * Colores de Kasa. Los mismos nombres existen en modo claro y oscuro.
 * Fuente: especificación para desarrollo (Fase 1, T13), sección 3.
 *
 * Regla de la marca: solo tonos azules. Las dos únicas excepciones son
 * el rojo de error (pagos vencidos y fallas) y los colores de integrante.
 */
export type NombreColor =
  | "fondo"
  | "superficie"
  | "borde"
  | "tinta"
  | "secundario"
  | "marca"
  | "marcaTexto"
  | "marcaPresionada"
  | "sobreMarca"
  | "azulClaro"
  | "azulMedio"
  | "error"
  | "errorFondo";

export type Paleta = Readonly<Record<NombreColor, string>>;

export const claro: Paleta = {
  fondo: "#FFFFFF",
  superficie: "#F5F9FD",
  borde: "#DCE7F3",
  tinta: "#0B2540",
  secundario: "#52657A",
  /** Relleno de botones, botón +, pestaña activa. */
  marca: "#0960AE",
  /** Texto, enlaces e iconos de marca. */
  marcaTexto: "#0960AE",
  marcaPresionada: "#074A87",
  /** Texto sobre un relleno de marca. */
  sobreMarca: "#FFFFFF",
  azulClaro: "#E8F1FB",
  /** Solo decorativo (iconos, gráficas, "por vencer"); nunca para texto. */
  azulMedio: "#3D8BD9",
  error: "#C93B3B",
  errorFondo: "#FDF4F4",
};

export const oscuro: Paleta = {
  fondo: "#0A1626",
  superficie: "#112338",
  borde: "#22384F",
  tinta: "#E6EEF7",
  secundario: "#9DB0C5",
  marca: "#1468BE",
  marcaTexto: "#5AA2EC",
  /** La especificación lo dejó "por definir al implementar". */
  marcaPresionada: "#0F559C",
  sobreMarca: "#FFFFFF",
  /** La especificación lo deriva de superficie; definido al implementar. */
  azulClaro: "#16304D",
  azulMedio: "#3D8BD9",
  error: "#F07A7A",
  errorFondo: "#2A1620",
};

export const paletas = { claro, oscuro } as const;
export type Modo = keyof typeof paletas;

/**
 * Colores de integrante (RN-18, ADR-007). Lista fija de claves: la base de
 * datos solo acepta estas claves. Mismo tono en claro y oscuro, siempre con
 * texto blanco encima y siempre acompañados de la foto o la inicial.
 */
export const coloresIntegrante = {
  azul: { nombre: "Azul", hex: "#1468BE" },
  morado: { nombre: "Morado", hex: "#7B4FD0" },
  rosa: { nombre: "Rosa", hex: "#C2337A" },
  naranja: { nombre: "Naranja", hex: "#B85A0F" },
  verde: { nombre: "Verde", hex: "#2E7D32" },
  turquesa: { nombre: "Turquesa", hex: "#0B7A75" },
  cafe: { nombre: "Café", hex: "#8A5A3C" },
  olivo: { nombre: "Olivo", hex: "#6B7A12" },
} as const;

export type ColorIntegrante = keyof typeof coloresIntegrante;
export const clavesColorIntegrante = Object.keys(coloresIntegrante) as ColorIntegrante[];
export const textoSobreIntegrante = "#FFFFFF";
