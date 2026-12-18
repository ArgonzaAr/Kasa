import { Redirect, Stack } from "expo-router";
import { Pantalla } from "../../componentes/Pantalla";
import { BannerError, Esqueleto } from "../../componentes/Estados";
import { useSesion } from "../../datos/sesion";
import { useFamilia } from "../../datos/familia";
import { useTema } from "../../tema";
import { useAvisosDelTelefono } from "../../datos/push";

/**
 * Todo lo que necesita sesión y familia vive en este grupo. Las pestañas llevan la barra
 * inferior; Mi familia, Invitar y Editar mi perfil se abren encima, con Regresar.
 * Acceso, empezar, crear familia y unirme quedan fuera, sin barra.
 */
export default function AppLayout() {
  const { sesion, cargando: cargandoSesion } = useSesion();
  const { familia, cargando, error, recargar } = useFamilia();
  const { colores } = useTema();

  if (!cargandoSesion && !sesion) return <Redirect href="/" />;
  if (!cargandoSesion && !cargando && !error && !familia) return <Redirect href="/empezar" />;
  if (!familia) {
    return (
      <Pantalla atras={false} titulo={error ? "No pudimos cargar tu familia" : ""}>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : <Esqueleto />}
      </Pantalla>
    );
  }
  return <ConAvisos fondo={colores.fondo} />;
}

/** Ya con sesión y familia: el teléfono queda registrado para avisos y tocar uno abre su pantalla. */
function ConAvisos({ fondo }: { fondo: string }) {
  useAvisosDelTelefono();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: fondo } }} />;
}
