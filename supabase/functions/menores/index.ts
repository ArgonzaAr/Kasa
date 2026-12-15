// Cuentas de Menor (ADR-003, supuestos T2, T3 y T6).
// Solo un Administrador de la familia puede crear la cuenta de un Menor,
// cambiarle la contraseña o eliminarla. La llave de servicio vive solo aquí.
import { createClient } from "npm:@supabase/supabase-js@2";

const DOMINIO_MENORES = "menores.kasa.app";
const COLORES = ["azul", "morado", "rosa", "naranja", "verde", "turquesa", "cafe", "olivo"] as const;
const cabeceras = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const responder = (cuerpo: unknown, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
const fallar = (mensaje: string, estado = 400) => responder({ error: mensaje }, estado);
// Bitácora del servidor: el paso que falló y el mensaje de Supabase. Nunca
// contraseñas, tokens ni llaves; solo el mensaje y el código del error.
const registrar = (paso: string, error: { message?: string; code?: string } | null | undefined) =>
  console.error(`[menores] ${paso}: ${error?.message ?? "sin detalle"}${error?.code ? ` (${error.code})` : ""}`);

function validarUsuario(u: unknown): string | null {
  const v = String(u ?? "").trim().toLowerCase();
  return /^[a-z0-9._]{3,30}$/.test(v) ? v : null;
}
function contrasenaValida(c: unknown): c is string {
  return typeof c === "string" && c.length >= 8 && /[A-Za-z]/.test(c) && /\d/.test(c);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cabeceras });
  if (req.method !== "POST") return fallar("Método no permitido", 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const llavePublica = Deno.env.get("SUPABASE_ANON_KEY")!;
  const llaveServicio = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const autorizacion = req.headers.get("Authorization") ?? "";

  // Cliente con la sesión de quien llama: las reglas RLS aplican como a él.
  const comoQuienLlama = createClient(url, llavePublica, { global: { headers: { Authorization: autorizacion } } });
  const { data: sesion, error: errorSesion } = await comoQuienLlama.auth.getUser();
  if (errorSesion || !sesion.user) return fallar("Inicia sesión de nuevo.", 401);

  const { data: familiaId } = await comoQuienLlama.rpc("mi_familia");
  if (!familiaId) return fallar("No perteneces a una familia.", 403);
  const { data: esAdmin } = await comoQuienLlama.rpc("es_admin", { p_familia: familiaId });
  if (!esAdmin) return fallar("Solo un Administrador puede hacer esto.", 403);

  const admin = createClient(url, llaveServicio, { auth: { persistSession: false } });

  let cuerpo: Record<string, unknown>;
  try {
    cuerpo = await req.json();
  } catch {
    return fallar("Solicitud no válida.");
  }

  // ¿El Menor indicado es de esta familia?
  async function menorDeLaFamilia(id: unknown): Promise<string | null> {
    if (typeof id !== "string") return null;
    const { data, error } = await admin.from("membresia").select("usuario_id").eq("usuario_id", id)
      .eq("familia_id", familiaId).eq("rol", "menor").maybeSingle();
    if (error) registrar("buscar al Menor en la familia", error);
    return data?.usuario_id ?? null;
  }

  switch (cuerpo.accion) {
    case "crear": {
      const nombre = String(cuerpo.nombre ?? "").trim();
      const usuario = validarUsuario(cuerpo.usuario);
      if (!nombre || nombre.length > 60) return fallar("Escribe el nombre del Menor.");
      if (!usuario) return fallar("El usuario lleva de 3 a 30 letras sin acentos, números, punto o guion bajo.");
      if (!contrasenaValida(cuerpo.contrasena)) return fallar("La contraseña lleva al menos 8 caracteres, con letras y números.");

      const { data: creado, error } = await admin.auth.admin.createUser({
        email: `${usuario}@${DOMINIO_MENORES}`,
        password: cuerpo.contrasena,
        email_confirm: true,
        user_metadata: { nombre, menor: true },
      });
      if (error || !creado.user) {
        registrar("alta de usuario en Auth", error);
        const existe = /already|registered|exists/i.test(error?.message ?? "");
        return fallar(existe ? "Ese usuario ya existe. Prueba con otro." : "No se pudo crear la cuenta.", existe ? 409 : 500);
      }
      const id = creado.user.id;

      // Color: el elegido, o el primero que nadie use en la familia (RN-18).
      let color = COLORES.includes(cuerpo.color as never) ? (cuerpo.color as string) : null;
      if (!color) {
        const { data: usados, error: errorColores } = await admin.from("membresia").select("usuario:usuario_id (color)").eq("familia_id", familiaId);
        if (errorColores) registrar("leer colores usados", errorColores);
        const ocupados = new Set((usados ?? []).map((m: { usuario: { color: string | null } | null }) => m.usuario?.color));
        color = COLORES.find((c) => !ocupados.has(c)) ?? "azul";
      }

      const { error: errorMembresia } = await admin.from("membresia").insert({ usuario_id: id, familia_id: familiaId, rol: "menor" });
      const { error: errorPerfil } = await admin.from("usuario").update({ nombre, color }).eq("id", id);
      if (errorMembresia || errorPerfil) {
        if (errorMembresia) registrar("membresía del Menor", errorMembresia);
        if (errorPerfil) registrar("perfil del Menor", errorPerfil);
        const { error: errorDeshacer } = await admin.auth.admin.deleteUser(id);
        if (errorDeshacer) registrar("deshacer el alta (baja en Auth)", errorDeshacer);
        return fallar("No se pudo agregar al Menor a la familia.", 500);
      }
      return responder({ menorId: id });
    }

    case "cambiar_contrasena": {
      const id = await menorDeLaFamilia(cuerpo.menorId);
      if (!id) return fallar("Esa persona no es un Menor de tu familia.", 404);
      if (!contrasenaValida(cuerpo.contrasena)) return fallar("La contraseña lleva al menos 8 caracteres, con letras y números.");
      const { error } = await admin.auth.admin.updateUserById(id, { password: cuerpo.contrasena });
      if (error) {
        registrar("cambio de contraseña", error);
        return fallar("No se pudo cambiar la contraseña.", 500);
      }
      return responder({ menorId: id });
    }

    case "eliminar": {
      // Un Menor solo existe dentro de su familia: quitarlo elimina su cuenta (T6).
      // Lo familiar se queda con su nombre; lo personal se va con él (RN-15).
      const id = await menorDeLaFamilia(cuerpo.menorId);
      if (!id) return fallar("Esa persona no es un Menor de tu familia.", 404);
      const { error: errorFoto } = await admin.storage.from("avatares").remove([`${id}/avatar.jpg`]);
      if (errorFoto) registrar("borrar la foto del Menor", errorFoto);
      const { error } = await admin.auth.admin.deleteUser(id);
      if (error) {
        registrar("baja de la cuenta en Auth", error);
        return fallar("No se pudo eliminar la cuenta.", 500);
      }
      return responder({ menorId: id });
    }

    default:
      return fallar("Acción no válida.");
  }
});
