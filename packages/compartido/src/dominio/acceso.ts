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

// ---------- Crear cuenta (P02) ----------

/** Si Supabase no responde en este tiempo, el botón deja de cargar y se puede reintentar. */
export const SEGUNDOS_ESPERA_REGISTRO = 20;

export const MENSAJE_CUENTA_EXISTENTE = "Ya existe una cuenta con ese correo.";
export const MENSAJE_SIN_RESPUESTA = "No obtuvimos respuesta a tiempo. Revisa tu internet y vuelve a intentarlo.";

type ErrorAuth = { code?: string | null; message?: string | null };
/** Lo que importa de la respuesta de `supabase.auth.signUp`. */
export type RespuestaRegistro = {
  data?: { user?: { identities?: unknown[] | null } | null } | null;
  error?: ErrorAuth | null;
};

/**
 * - `confirmar`: cuenta nueva, o ya registrada sin confirmar (Supabase reenvía la liga): ir a "Revisa tu correo".
 * - `existe`: el correo ya tiene una cuenta confirmada.
 * - `error`: mensaje para mostrar; lo escrito se conserva y se puede reintentar.
 */
export type ResultadoRegistro = { tipo: "confirmar" } | { tipo: "existe" } | { tipo: "error"; mensaje: string };

/**
 * Interpreta la respuesta de signUp. Con "Confirm email" activo, Supabase no revela que el
 * correo ya tiene cuenta confirmada: responde sin error con un usuario ofuscado cuyo
 * `identities` viene vacío. Sin confirmación activa responde `user_already_exists`.
 * Un correo registrado pero sin confirmar regresa el usuario real (con identities) y se
 * le vuelve a mandar la liga, así que sigue a "Revisa tu correo".
 */
export function interpretarRegistro(r: RespuestaRegistro | null | undefined): ResultadoRegistro {
  const error = r?.error;
  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (error.code === "user_already_exists" || error.code === "email_exists" || msg.includes("already registered"))
      return { tipo: "existe" };
    return { tipo: "error", mensaje: mensajeErrorAcceso(error) };
  }
  const identities = r?.data?.user?.identities;
  if (Array.isArray(identities) && identities.length === 0) return { tipo: "existe" };
  return { tipo: "confirmar" };
}

class SinRespuesta extends Error {}

/**
 * Llama a signUp con límite de espera. Nunca lanza: una excepción o la falta de respuesta
 * se vuelven un `error` para que el botón deje de cargar.
 */
export async function registrarCuenta(
  signUp: () => Promise<RespuestaRegistro>,
  segundos: number = SEGUNDOS_ESPERA_REGISTRO,
): Promise<ResultadoRegistro> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => rechazar(new SinRespuesta()), segundos * 1000);
  });
  try {
    return interpretarRegistro(await Promise.race([signUp(), limite]));
  } catch (e) {
    if (e instanceof SinRespuesta) return { tipo: "error", mensaje: MENSAJE_SIN_RESPUESTA };
    return { tipo: "error", mensaje: mensajeErrorAcceso(e instanceof Error ? { message: e.message } : null) };
  } finally {
    clearTimeout(reloj);
  }
}
