/**
 * Reglas y mensajes de acceso (RF-01, RF-02). Las comparten móvil y web.
 * La validación real la hace Supabase Auth; aquí solo se avisa antes de enviar.
 */
export const LARGO_MINIMO_CONTRASENA = 8;

/** Liga del correo de recuperación: vence en 1 hora (RF-02). */
export const MINUTOS_VIGENCIA_RECUPERACION = 60;

export function validarNombre(nombre: string): string | null {
  const n = nombre.trim();
  if (!n) return "Escribe tu nombre.";
  if (n.length > 60) return "Tu nombre puede tener hasta 60 letras.";
  return null;
}

export function validarCorreo(correo: string): string | null {
  const c = correo.trim();
  if (!c) return "Escribe tu correo.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) return "Ese correo no parece válido. Revisa que esté completo.";
  return null;
}

export function validarContrasena(contrasena: string): string | null {
  if (!contrasena) return "Escribe una contraseña.";
  if (contrasena.length < LARGO_MINIMO_CONTRASENA)
    return `Usa al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  if (!/[A-Za-z]/.test(contrasena) || !/\d/.test(contrasena)) return "Combina letras y números.";
  return null;
}

/** Error de Supabase Auth (code o message) → frase clara en español. */
export function mensajeErrorAcceso(error: { code?: string | null; message?: string | null } | null | undefined): string {
  const code = error?.code ?? "";
  const msg = (error?.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials"))
    return "El correo o la contraseña no coinciden.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Primero confirma tu correo. Revisa tu bandeja de entrada.";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered"))
    return "Ya hay una cuenta con ese correo. Inicia sesión.";
  if (code === "weak_password" || msg.includes("password should"))
    return "Esa contraseña es muy débil. Usa al menos 8 caracteres con letras y números.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit" || msg.includes("rate limit"))
    return "Hiciste muchos intentos. Espera unos minutos y vuelve a probar.";
  if (code === "otp_expired" || msg.includes("expired"))
    return "La liga ya venció. Pide una nueva.";
  if (code === "same_password") return "La contraseña nueva debe ser distinta a la anterior.";
  if (msg.includes("network") || msg.includes("fetch")) return "No hay conexión. Revisa tu internet y vuelve a probar.";
  return "Algo salió mal. Vuelve a intentarlo.";
}
