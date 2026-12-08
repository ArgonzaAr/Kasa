/**
 * Cuentas de Menor sin correo (ADR-003, supuesto T2): Kasa les asigna un
 * correo interno que nunca recibe mensajes. El Menor solo ve su usuario.
 */
export const DOMINIO_MENORES = "menores.kasa.app";
const USUARIO_VALIDO = /^[a-z0-9._]{3,30}$/;

export function normalizarUsuarioMenor(usuario: string): string | null {
  const u = usuario.trim().toLowerCase();
  return USUARIO_VALIDO.test(u) ? u : null;
}

/** En la pantalla de entrada: si no hay arroba, se arma el correo interno. */
export function correoParaEntrar(texto: string): string {
  const t = texto.trim();
  if (t.includes("@")) return t.toLowerCase();
  const u = normalizarUsuarioMenor(t);
  return u ? `${u}@${DOMINIO_MENORES}` : t.toLowerCase();
}

export const esCorreoInterno = (correo: string) => correo.toLowerCase().endsWith(`@${DOMINIO_MENORES}`);
