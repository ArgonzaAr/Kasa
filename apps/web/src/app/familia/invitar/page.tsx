"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { enlaceInvitacion, nombreRol } from "@kasa/compartido/dominio";
import { cancelarInvitacion, crearInvitacion, listarInvitacionesVigentes, type Invitacion } from "@kasa/compartido/datos";
import { AvisoError, Boton, Exito, Pagina, estilos } from "@/componentes/Formulario";
import { Fila, Segmentado } from "@/componentes/Opciones";
import { supabase } from "@/lib/supabase";
import { useFamiliaRequerida } from "@/lib/cuenta";

const hora = (d: Date) => d.toLocaleString("es-MX", { weekday: "long", hour: "numeric", minute: "2-digit" });

/** Invitar (RF-05): código de 6 caracteres que vence en 24 horas y sirve a una persona. */
export default function Invitar() {
  const { familia } = useFamiliaRequerida();
  const [rol, setRol] = useState<"miembro" | "administrador">("miembro");
  const [nueva, setNueva] = useState<Invitacion | null>(null);
  const [vigentes, setVigentes] = useState<Invitacion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setVigentes(await listarInvitacionesVigentes(supabase()));
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(t);
  }, [cargar]);

  if (!familia) return null;

  async function crear() {
    setCargando(true);
    setError(null);
    setCopiado(false);
    try {
      setNueva(await crearInvitacion(supabase(), rol));
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCargando(false);
    }
  }

  async function compartir(i: Invitacion) {
    const texto = `Te invito a ${familia?.nombre ?? "nuestra familia"} en Kasa. Abre ${enlaceInvitacion(i.codigo)} o escribe el código ${i.codigo}. Vence en 24 horas.`;
    if (navigator.share) {
      await navigator.share({ text: texto }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    }
  }

  const otras = vigentes.filter((v) => v.id !== nueva?.id);
  return (
    <Pagina titulo="Invitar" subtitulo="El código sirve para una sola persona y vence en 24 horas. A un Menor se le crea su cuenta desde Mi familia.">
      <Segmentado etiqueta="Rol de la persona invitada" valor={rol} alCambiar={setRol}
        opciones={[{ valor: "miembro", texto: "Miembro" }, { valor: "administrador", texto: "Administrador" }]} />
      <AvisoError mensaje={error} />
      {nueva ? (
        <div className={estilos.codigo}>
          <span className={estilos.filaDetalle}>Código para {nombreRol[nueva.rol]}</span>
          <span className={estilos.codigoValor} aria-label={`Código ${nueva.codigo.split("").join(" ")}`} data-codigo={nueva.codigo}>{nueva.codigo}</span>
          <span className={estilos.filaDetalle}>Vence el {hora(nueva.venceEn)}</span>
          <Boton type="button" onClick={() => compartir(nueva)}>Compartir</Boton>
          {copiado ? <Exito>Copiamos el mensaje. Pégalo en WhatsApp o donde quieras.</Exito> : null}
        </div>
      ) : (
        <Boton type="button" onClick={crear} cargando={cargando}>Crear invitación</Boton>
      )}
      {otras.length > 0 ? (
        <section className={estilos.lista} aria-label="Invitaciones vigentes">
          <h2 className={estilos.subtitulo2}>Invitaciones vigentes</h2>
          {otras.map((v) => (
            <Fila key={v.id} titulo={v.codigo} detalle={`${nombreRol[v.rol]}, vence el ${hora(v.venceEn)}`}>
              <button type="button" className={estilos.enlace} style={{ background: "none", border: 0, color: "var(--kasa-marca-texto)", cursor: "pointer" }}
                onClick={() => cancelarInvitacion(supabase(), v.id).then(cargar, (e) => setError(e.message))}>Cancelar</button>
            </Fila>
          ))}
        </section>
      ) : null}
      <div className={estilos.acciones}>
        {nueva ? <Boton secundario type="button" onClick={() => setNueva(null)}>Crear otra invitación</Boton> : null}
        <Link className={estilos.enlace} href="/familia">Volver a Mi familia</Link>
      </div>
    </Pagina>
  );
}
