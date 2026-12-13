import { Redirect, useLocalSearchParams } from "expo-router";
import { useSesion } from "../../datos/sesion";

/**
 * Enlace de invitación kasa://i/CÓDIGO (ADR-004). El enlace que se comparte
 * (URL_PORTAL/i/CÓDIGO) abre el portal web, que redirige a /unirme.
 */
export default function EnlaceInvitacion() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { sesion, cargando } = useSesion();
  if (cargando) return null;
  if (!sesion) return <Redirect href="/crear-cuenta" />;
  return <Redirect href={{ pathname: "/unirme", params: { codigo } }} />;
}
