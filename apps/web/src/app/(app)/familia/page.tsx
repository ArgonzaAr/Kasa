"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { esAdmin, nombreRol, textoSeUnio, type Rol } from "@kasa/compartido/dominio";
import { cambiarRol, gestionarMenor, listarIntegrantes, quitarIntegrante, type Integrante } from "@kasa/compartido/datos";
import { AvisoError, Boton, Pagina, estilos } from "@/componentes/Formulario";
import { Avatar } from "@/componentes/Avatar";
import { Fila } from "@/componentes/Opciones";
import { supabase } from "@/lib/supabase";
import { useFamiliaRequerida } from "@/lib/cuenta";

const centrado = { display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" } as const;

/** Mi familia (RF-07): integrantes, cambiar rol, quitar y cuentas de Menor. */
export default function MiFamilia() {
  const router = useRouter();
  const { sesion, familia, recargar } = useFamiliaRequerida();
  const [integrantes, setIntegrantes] = useState<Integrante[] | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const yo = sesion?.user.id;
  const admin = esAdmin(familia?.rol);
  const familiaId = familia?.id;

  const cargar = useCallback(async () => {
    if (!familiaId) return;
    try {
      setIntegrantes(await listarIntegrantes(supabase(), familiaId));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familiaId]);
  useEffect(() => {
    const t = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(t);
  }, [cargar]);

  async function hacer(accion: () => Promise<unknown>, confirmar?: string) {
    if (confirmar && !window.confirm(confirmar)) return;
    try {
      await accion();
      setAbierto(null);
      await recargar();
      await cargar();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (!familia) return null;

  function acciones(i: Integrante) {
    const esYo = i.id === yo;
    return (
      <div className={estilos.acciones} style={{ padding: "4px 12px 12px" }}>
        {admin && i.rol !== "menor" ? (["administrador", "miembro"] as Rol[]).filter((r) => r !== i.rol).map((r) => (
          <Boton key={r} secundario type="button" onClick={() => hacer(() => cambiarRol(supabase(), i.id, r))}>Hacer {nombreRol[r]}</Boton>
        )) : null}
        {admin && i.rol === "menor" ? (
          <>
            <Link className={estilos.secundario} style={centrado}
              href={`/familia/contrasena-menor?id=${i.id}&nombre=${encodeURIComponent(i.nombre)}`}>Cambiar contraseña</Link>
            <button type="button" className={estilos.peligro} onClick={() => hacer(() => gestionarMenor(supabase(), { accion: "eliminar", menorId: i.id }),
              `¿Eliminar la cuenta de ${i.nombre}? Lo que agregó a la familia se queda con su nombre. Lo personal se borra.`)}>Eliminar su cuenta</button>
          </>
        ) : admin && !esYo ? (
          <button type="button" className={estilos.peligro} onClick={() => hacer(() => quitarIntegrante(supabase(), i.id),
            `¿Quitar a ${i.nombre}? Lo que agregó a la familia se queda con su nombre.`)}>Quitar de la familia</button>
        ) : null}
        {esYo ? <Link className={estilos.secundario} style={centrado} href="/perfil/editar">Editar mi perfil</Link> : null}
      </div>
    );
  }

  return (
    <Pagina titulo="Mi familia" subtitulo={familia.nombre}>
      <AvisoError mensaje={error} />
      <div className={estilos.lista}>
        {(integrantes ?? []).map((i) => {
          const puede = admin || i.id === yo;
          return (
            <div key={i.id}>
              <Fila titulo={i.id === yo ? `${i.nombre} (tú)` : i.nombre} detalle={`${nombreRol[i.rol]}. ${textoSeUnio(i.desde)}`}
                izquierda={<Avatar nombre={i.nombre} color={i.color} fotoRuta={i.fotoRuta} />}
                alPresionar={puede ? () => setAbierto(abierto === i.id ? null : i.id) : undefined} />
              {abierto === i.id ? acciones(i) : null}
            </div>
          );
        })}
        {integrantes === null && !error ? <p className={estilos.ayuda}>Cargando integrantes…</p> : null}
      </div>
      {admin ? (
        <div className={estilos.acciones}>
          <Link className={estilos.boton} style={centrado} href="/familia/invitar">Invitar a alguien</Link>
          <Link className={estilos.secundario} style={centrado} href="/familia/agregar-menor">Agregar a un Menor</Link>
          <p className={estilos.ayuda}>Los menores (desde unos 12 años) usan agenda, listas y recordatorios. En dinero solo ven lo suyo: su gasto diario y sus compras.</p>
        </div>
      ) : null}
      <div className={estilos.acciones}>
        <button type="button" className={estilos.peligro} onClick={() => hacer(async () => {
          await quitarIntegrante(supabase(), yo!);
          router.replace("/empezar");
        }, "¿Salir de la familia? Lo que agregaste se queda con tu nombre. Para volver necesitarás una invitación nueva.")}>Salir de esta familia</button>
        <Link className={estilos.enlace} href="/perfil">Volver a Perfil</Link>
      </div>
    </Pagina>
  );
}
