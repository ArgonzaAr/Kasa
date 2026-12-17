import { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { escucharListas, listarListas, type ResumenLista } from "@kasa/compartido/datos";
import { nombreTipoLista } from "@kasa/compartido/dominio";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { Fila } from "../../../../componentes/Opciones";
import { BannerError, EstadoVacio, Esqueleto } from "../../../../componentes/Estados";
import { supabase } from "../../../../datos/supabase";
import { useTema, familia } from "../../../../tema";

function detalle(l: ResumenLista): string {
  const partes = [nombreTipoLista[l.tipo]];
  if (l.pendientes === 0 && l.hechos === 0) partes.push("Vacía");
  else if (l.pendientes === 0) partes.push("Nada pendiente");
  else partes.push(l.pendientes === 1 ? "1 pendiente" : `${l.pendientes} pendientes`);
  if (l.totalCentavos > 0) partes.push(`Total: ${formatear(dinero(l.totalCentavos))}`);
  return partes.join(". ");
}

function Grupo({ titulo, listas }: { titulo: string; listas: ResumenLista[] }) {
  const { colores } = useTema();
  if (listas.length === 0) return null;
  return (
    <View style={{ gap: espacio.s }}>
      <Text accessibilityRole="header" style={{ fontFamily: familia.negrita, fontSize: 17, color: colores.secundario }}>{titulo}</Text>
      {listas.map((l) => (
        <Fila key={l.id} titulo={l.nombre} detalle={detalle(l)} etiqueta={`${l.nombre}. ${detalle(l)}`}
          alPresionar={() => router.push({ pathname: "/listas/[id]", params: { id: l.id } })} />
      ))}
    </View>
  );
}

/** Listas (RF-18, RF-19): las de la familia y las personales, al día en vivo (RF-21). */
export default function Listas() {
  const [listas, setListas] = useState<ResumenLista[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cargar = useCallback(async () => {
    try {
      setListas(await listarListas(supabase));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  // Al volver a la pestaña (por ejemplo, después de crear una lista) se relee.
  useFocusEffect(useCallback(() => { void cargar(); }, [cargar]));

  useEffect(() => {
    // Varios cambios seguidos se juntan en una sola lectura.
    const dejar = escucharListas(supabase, () => {
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(() => void cargar(), 300);
    });
    return () => {
      if (espera.current) clearTimeout(espera.current);
      dejar();
    };
  }, [cargar]);

  const familiares = (listas ?? []).filter((l) => l.visibilidad === "familiar");
  const personales = (listas ?? []).filter((l) => l.visibilidad === "personal");

  return (
    <Pantalla titulo="Listas" subtitulo="Compras, tareas y lo que haga falta, al día para todos." atras={false} enPestana>
      <Boton texto="Nueva lista" alPresionar={() => router.push("/listas/nueva")} />
      {error ? <BannerError mensaje={error} alReintentar={() => void cargar()} /> : null}
      {listas === null && !error ? <Esqueleto etiqueta="Cargando listas" /> : null}
      {listas?.length === 0 ? (
        <EstadoVacio icono="listas" titulo="Todavía no hay listas" texto="Crea una para las compras, las tareas o lo que haga falta."
          accion={{ texto: "Crear una lista", alPresionar: () => router.push("/listas/nueva") }} />
      ) : null}
      <Grupo titulo="De la familia" listas={familiares} />
      <Grupo titulo="Solo para ti" listas={personales} />
    </Pantalla>
  );
}
