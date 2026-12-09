import { Redirect, useLocalSearchParams } from "expo-router";
import { useSesion } from "../../datos/sesion";

/** Enlace de invitación kasa.app/i/CÓDIGO o kasa://i/CÓDIGO (ADR-004). */
export default function EnlaceInvitacion() {
  const { codigo } = useLocalSearchParams<{ codigo: string }>();
  const { sesion, cargando } = useSesion();
  if (cargando) return null;
  if (!sesion) return <Redirect href="/crear-cuenta" />;
  return <Redirect href={{ pathname: "/unirme", params: { codigo } }} />;
}
