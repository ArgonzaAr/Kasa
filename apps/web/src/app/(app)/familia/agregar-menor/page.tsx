"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ColorIntegrante } from "@kasa/compartido/tokens";
import { normalizarUsuarioMenor, validarContrasena, validarNombre } from "@kasa/compartido/dominio";
import { gestionarMenor } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { SelectorColor } from "@/componentes/Opciones";
import { supabase } from "@/lib/supabase";
import { useFamiliaRequerida } from "@/lib/cuenta";

/** Crear la cuenta de un Menor con usuario y contraseña (RF-08, ADR-003). */
export default function AgregarMenor() {
  const router = useRouter();
  const { familia } = useFamiliaRequerida();
  const [nombre, setNombre] = useState("");
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [color, setColor] = useState<ColorIntegrante | null>(null);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  if (!familia) return null;

  async function crear(ev: FormEvent) {
    ev.preventDefault();
    const u = normalizarUsuarioMenor(usuario);
    const e = {
      nombre: validarNombre(nombre),
      usuario: u ? null : "De 3 a 30 letras sin acentos, números, punto o guion bajo.",
      contrasena: validarContrasena(contrasena),
    };
    setErrores(e);
    if (e.nombre || e.usuario || e.contrasena) return;
    setCargando(true);
    setError(null);
    try {
      await gestionarMenor(supabase(), { accion: "crear", nombre: nombre.trim(), usuario: u!, contrasena, color: color ?? undefined });
      router.push("/familia");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pagina titulo="Agregar a un Menor" subtitulo="Entrará con este usuario y contraseña. Verá listas, calendario, notas y solo su dinero.">
      <form onSubmit={crear} className={estilos.campos} noValidate>
        <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} />
        <Campo etiqueta="Usuario" value={usuario} onChange={(e) => setUsuario(e.target.value.toLowerCase())} error={errores.usuario}
          ayuda="Por ejemplo, sofia.r" autoCapitalize="none" autoComplete="off" spellCheck={false} />
        <Campo etiqueta="Contraseña" type="password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={errores.contrasena}
          ayuda="Al menos 8 caracteres, con letras y números." autoComplete="new-password" />
        <SelectorColor valor={color} alCambiar={setColor} />
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Crear cuenta</Boton>
        </div>
      </form>
    </Pagina>
  );
}
