"use client";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColorIntegrante } from "@kasa/compartido/tokens";
import { validarNombre } from "@kasa/compartido/dominio";
import { actualizarPerfil, listarIntegrantes, obtenerPerfil, subirAvatar } from "@kasa/compartido/datos";
import { AvisoError, Boton, Campo, Pagina, estilos } from "@/componentes/Formulario";
import { Avatar } from "@/componentes/Avatar";
import { SelectorColor } from "@/componentes/Opciones";
import { supabase } from "@/lib/supabase";
import { EVENTO_PERFIL } from "@/navegacion/Agregar";
import { useFamiliaRequerida } from "@/lib/cuenta";

/** Cumpleaños "AAAA-MM-DD" a partir de día, mes y año escritos; null si está vacío. */
function fechaDesde(dia: string, mes: string, anio: string): string | null | "invalida" {
  if (!dia && !mes && !anio) return null;
  const d = Number(dia), m = Number(mes), a = Number(anio);
  const f = new Date(Date.UTC(a, m - 1, d));
  if (!a || a < 1900 || f > new Date() || f.getUTCDate() !== d || f.getUTCMonth() !== m - 1) return "invalida";
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Recorta al centro y deja la foto en 512 × 512 JPEG (ADR-007). */
async function prepararFoto(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const lado = Math.min(imagen.width, imagen.height);
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 512;
  lienzo.getContext("2d")!.drawImage(imagen, (imagen.width - lado) / 2, (imagen.height - lado) / 2, lado, lado, 0, 0, 512, 512);
  return new Promise((ok, falla) => lienzo.toBlob((b) => (b ? ok(b) : falla(new Error("No se pudo leer la imagen."))), "image/jpeg", 0.8));
}

/** Editar mi perfil (RF-09, ADR-007): nombre, foto, color y cumpleaños. Solo el dueño lo edita. */
export default function Perfil() {
  const router = useRouter();
  const { sesion, familia } = useFamiliaRequerida();
  const yo = sesion?.user.id;
  const archivo = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<ColorIntegrante | null>(null);
  const [fotoRuta, setFotoRuta] = useState<string | null>(null);
  const [fotoNueva, setFotoNueva] = useState<Blob | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [anio, setAnio] = useState("");
  const [ocupados, setOcupados] = useState<ColorIntegrante[]>([]);
  const [perfilListo, setPerfilListo] = useState(false);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const familiaId = familia?.id;

  // El perfil se lee una sola vez por cuenta, y el formulario no se muestra hasta tenerlo:
  // así una lectura tardía nunca pisa lo que la persona ya escribió.
  useEffect(() => {
    if (!yo) return;
    let vigente = true;
    obtenerPerfil(supabase(), yo).then((p) => {
      if (!vigente) return;
      setNombre(p.nombre);
      setColor(p.color);
      setFotoRuta(p.foto_ruta);
      if (p.fecha_nacimiento) {
        const [a, m, d] = p.fecha_nacimiento.split("-");
        setAnio(a ?? ""); setMes(String(Number(m))); setDia(String(Number(d)));
      }
      setPerfilListo(true);
    }, (e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [yo]);

  // Colores que ya usa alguien más; solo cambia cómo se ven las opciones, no lo elegido.
  useEffect(() => {
    if (!yo || !familiaId) return;
    let vigente = true;
    listarIntegrantes(supabase(), familiaId).then((l) => {
      if (vigente) setOcupados(l.filter((i) => i.id !== yo && i.color).map((i) => i.color!));
    }, () => {});
    return () => {
      vigente = false;
    };
  }, [yo, familiaId]);

  useEffect(() => () => {
    if (vistaPrevia) URL.revokeObjectURL(vistaPrevia);
  }, [vistaPrevia]);

  if (!familia || !yo) return null;
  if (!perfilListo) {
    return (
      <Pagina titulo="Editar mi perfil">
        {error ? <AvisoError mensaje={error} /> : <p className={estilos.ayuda}>Cargando tu perfil…</p>}
      </Pagina>
    );
  }

  async function elegirFoto(ev: ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    if (!f) return;
    try {
      const b = await prepararFoto(f);
      setFotoNueva(b);
      setVistaPrevia(URL.createObjectURL(b));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    const fecha = fechaDesde(dia, mes, anio);
    const e = { nombre: validarNombre(nombre), fecha: fecha === "invalida" ? "Revisa la fecha de tu cumpleaños." : null };
    setErrores(e);
    if (e.nombre || e.fecha) return;
    setCargando(true);
    setError(null);
    try {
      if (fotoNueva) await subirAvatar(supabase(), yo!, fotoNueva);
      await actualizarPerfil(supabase(), yo!, { nombre: nombre.trim(), color, fecha_nacimiento: fecha as string | null });
      window.dispatchEvent(new Event(EVENTO_PERFIL));
      router.push("/perfil");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <Pagina titulo="Editar mi perfil" subtitulo="Así te ve tu familia en el calendario, las listas y los pagos.">
      <form onSubmit={guardar} className={estilos.campos} noValidate>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
          <Avatar nombre={nombre} color={color} fotoRuta={fotoRuta} fotoLocal={vistaPrevia} tamano={96} />
          <input ref={archivo} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={elegirFoto} aria-label="Elegir foto" />
          <button type="button" className={estilos.enlace} style={{ background: "none", border: 0, color: "var(--kasa-marca-texto)", cursor: "pointer", font: "inherit", fontWeight: 600 }}
            onClick={() => archivo.current?.click()}>{fotoRuta || vistaPrevia ? "Cambiar foto" : "Poner foto"}</button>
        </div>
        <Campo etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} autoComplete="given-name" />
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <legend className={estilos.etiqueta}>Tu color</legend>
          <SelectorColor valor={color} alCambiar={setColor} ocupados={ocupados} />
          <span className={estilos.ayuda}>Los más claros ya los usa alguien. Puedes repetir; se distinguen por la inicial o la foto.</span>
        </fieldset>
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <legend className={estilos.etiqueta}>Cumpleaños</legend>
          <div className={estilos.fecha}>
            <Campo etiqueta="Día" inputMode="numeric" maxLength={2} value={dia} onChange={(e) => setDia(e.target.value)} />
            <Campo etiqueta="Mes" inputMode="numeric" maxLength={2} value={mes} onChange={(e) => setMes(e.target.value)} />
            <Campo etiqueta="Año" inputMode="numeric" maxLength={4} value={anio} onChange={(e) => setAnio(e.target.value)} />
          </div>
          {errores.fecha ? <span className={estilos.errorCampo} role="alert">{errores.fecha}</span> : null}
        </fieldset>
        <AvisoError mensaje={error} />
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cargando}>Guardar</Boton>
          <Link className={estilos.enlace} href="/perfil">Cancelar</Link>
        </div>
      </form>
    </Pagina>
  );
}
