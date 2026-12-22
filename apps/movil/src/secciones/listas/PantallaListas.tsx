import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import type { ResumenLista } from "@kasa/compartido/datos";
import { Pantalla } from "../../componentes/Pantalla";
import { Icono } from "../../componentes/Icono";
import { BannerError, EstadoVacio, Esqueleto } from "../../componentes/Estados";
import { useTema, familia } from "../../tema";
import { useListas } from "./datos";
import { ListaAbierta } from "./ListaAbierta";

const pendientes = (l: ResumenLista) => (l.pendientes === 1 ? "1 pendiente" : `${l.pendientes} pendientes`);

/** Una pastilla de Tus listas: nombre y pendientes; la elegida en azul de marca (SPEC 18). */
function Pestana({ lista, elegida, alPresionar }: { lista: ResumenLista; elegida: boolean; alPresionar: () => void }) {
  const { colores } = useTema();
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: elegida }} accessibilityLabel={`${lista.nombre}, ${pendientes(lista)}`}
      onPress={alPresionar}
      style={{ height: 44, flexDirection: "row", alignItems: "center", gap: espacio.s, paddingLeft: espacio.l, paddingRight: espacio.s, borderRadius: 999,
        borderWidth: elegida ? 0 : 1.5, borderColor: colores.borde, backgroundColor: elegida ? colores.marca : colores.fondo }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: elegida ? colores.sobreMarca : colores.tinta }}>{lista.nombre}</Text>
      <View style={{ minWidth: 28, height: 28, paddingHorizontal: 6, borderRadius: 14, alignItems: "center", justifyContent: "center",
        backgroundColor: elegida ? colores.fondo : colores.azulClaro }}>
        <Text style={{ fontFamily: familia.negrita, fontSize: 14, color: colores.marcaTexto }}>{lista.pendientes}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Listas del prototipo (SPEC 18): las listas como pestañas y, debajo, la elegida en la misma
 * pantalla. `inicial` elige una lista al entrar (desde Inicio o al crearla). Igual que en web.
 */
export function PantallaListas({ inicial, creada = false, atras = false }: { inicial?: string; creada?: boolean; atras?: boolean }) {
  const { colores } = useTema();
  const { listas, error, recargar } = useListas();
  const [elegida, setElegida] = useState<string | undefined>(inicial);
  // Lo elegido, si sigue existiendo; si no, la primera (familiares primero).
  const actual = listas?.find((l) => l.id === elegida)?.id ?? listas?.[0]?.id;

  return (
    <Pantalla titulo="Listas" atras={atras} enPestana>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {listas === null && !error ? <Esqueleto etiqueta="Cargando listas" /> : null}
      {listas ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist"
          style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: espacio.s, paddingHorizontal: 20 }}>
          {listas.map((l) => <Pestana key={l.id} lista={l} elegida={l.id === actual} alPresionar={() => setElegida(l.id)} />)}
          <Pressable accessibilityRole="button" accessibilityLabel="Nueva lista" onPress={() => router.push("/listas/nueva")}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: "dashed", borderColor: colores.marcaTexto,
              alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
            <Icono nombre="mas" tamano={18} color={colores.marcaTexto} />
          </Pressable>
        </ScrollView>
      ) : null}
      {listas?.length === 0 ? (
        <EstadoVacio icono="listas" titulo="Todavía no hay listas" texto="Crea una para las compras, las tareas o lo que haga falta."
          accion={{ texto: "Crear una lista", alPresionar: () => router.push("/listas/nueva") }} />
      ) : null}
      {actual ? <ListaAbierta key={actual} id={actual} creada={creada && actual === inicial} /> : null}
    </Pantalla>
  );
}
