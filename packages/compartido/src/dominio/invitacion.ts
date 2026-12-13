/**
 * Código de invitación de 6 caracteres sin 0, O, 1 ni I (RN-03, ADR-004).
 * El código lo genera la base; aquí solo se normaliza lo que escribe la persona.
 */
export const ALFABETO_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LARGO_CODIGO = 6;
export const HORAS_VIGENCIA_INVITACION = 24;

/** "k7m-4qx " → "K7M4QX". Devuelve null si no puede ser un código válido. */
export function normalizarCodigo(texto: string): string | null {
  const c = texto.toUpperCase().replace(/[\s-]/g, "");
  if (c.length !== LARGO_CODIGO) return null;
  for (const ch of c) if (!ALFABETO_CODIGO.includes(ch)) return null;
  return c;
}

/**
 * Dirección del portal web, sin diagonal final. Es el único lugar que hay que
 * cambiar cuando Kasa tenga dominio propio.
 */
export const URL_PORTAL = "https://kasa-nine-delta.vercel.app";

/** Enlace para compartir una invitación: el portal lo redirige a /unirme?codigo= (ADR-004). */
export const enlaceInvitacion = (codigo: string, portal = URL_PORTAL) => `${portal}/i/${codigo}`;

/** Resultados posibles de la función aceptar_invitacion de la base. */
export type ResultadoInvitacion =
  | "aceptada"
  | "no_existe"
  | "vencida"
  | "usada"
  | "cancelada"
  | "ya_tienes_familia"
  | "correo_sin_verificar"
  | "demasiados_intentos";

export const mensajeInvitacion: Record<Exclude<ResultadoInvitacion, "aceptada">, string> = {
  no_existe: "Ese código no existe. Revisa que esté bien escrito.",
  vencida: "Esta invitación ya venció. Pide una nueva a quien te invitó.",
  usada: "Esta invitación ya la usó otra persona. Pide una nueva.",
  cancelada: "Esta invitación se canceló. Pide una nueva.",
  ya_tienes_familia: "Ya perteneces a una familia. Por ahora solo se puede estar en una.",
  correo_sin_verificar: "Confirma tu correo antes de unirte a una familia.",
  demasiados_intentos: "Hiciste muchos intentos. Espera una hora y vuelve a probar.",
};
