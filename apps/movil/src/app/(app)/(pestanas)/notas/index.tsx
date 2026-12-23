import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import { buscarNotas, type Nota, type Visibilidad } from "@kasa/compartido/dominio";
import { Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { Campo } from "../../../../componentes/Campo";
import { Segmentado } from "../../../../componentes/Opciones";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { useTema, familia as fuente } from "../../../../tema";
import { tomarAviso, useNombres, useNotas } from "../../../../secciones/notas/datos";
import { TarjetaNota } from "../../../../secciones/notas/Piezas";

type Filtro = "todas" | Visibilidad;

/** Notas (SPEC 19): el buscador y las notas en dos columnas, fijadas primero; Familiar o Personal a la vista, en vivo. Igual que en web. */
export default function Notas() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const { colores } = useTema();
  const yo = sesion?.user.id;
  const { notas, error, recargar } = useNotas();
  const nombres = useNombres(familia?.id);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [buscado, setBuscado] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  // Aviso temporal al volver de guardar o borrar.
  useFocusEffect(useCallback(() => {
    const a = tomarAviso();
    if (!a) return;
    setAviso(a);
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, []));

  const abrir = (n: Nota) => router.push(`/notas/${n.id}` as Href);
  const nueva = () => router.push("/notas/nueva" as Href);
  // Fijadas primero (ya vienen así) y, al buscar, solo lo que coincide.
  const visibles = buscarNotas((notas ?? []).filter((x) => filtro === "todas" || x.visibilidad === filtro), buscado);
  // Dos columnas que se llenan por turnos, como el prototipo.
  const columnas = [visibles.filter((_, i) => i % 2 === 0), visibles.filter((_, i) => i % 2 === 1)];
  const tarjeta = (x: Nota) => <TarjetaNota key={x.id} nota={x} yo={yo} nombres={nombres} alPresionar={() => abrir(x)} />;

  return (
    <Pantalla titulo="Notas" atras={false} enPestana>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      {notas === null ? (error ? null : <Esqueleto etiqueta="Cargando notas" />) : notas.length === 0 ? (
        <EstadoVacio icono="notas" titulo="Todavía no hay notas"
          texto="Deja un aviso para la familia o algo que solo tú necesites recordar."
          accion={{ texto: "Escribir una nota", alPresionar: nueva }} />
      ) : (
        <>
          <Boton texto="+ Nueva nota" alPresionar={nueva} />
          <Campo etiqueta="Buscar en notas" ocultarEtiqueta placeholder="Buscar en notas" value={buscado} onChangeText={setBuscado}
            returnKeyType="search" autoCorrect={false} />
          <Segmentado<Filtro> etiqueta="Qué notas ver" valor={filtro} alCambiar={setFiltro}
            opciones={[{ valor: "todas", texto: "Todas" }, { valor: "familiar", texto: "Familiares" }, { valor: "personal", texto: "Personales" }]} />
          {visibles.length === 0 ? (
            <Text accessibilityLiveRegion="polite" style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>
              {buscado.trim() ? `Ninguna nota tiene «${buscado.trim()}».` : filtro === "personal" ? "No tienes notas personales." : "No hay notas familiares."}
            </Text>
          ) : (
            <View style={{ flexDirection: "row", gap: espacio.m, alignItems: "flex-start" }}>
              {columnas.map((col, i) => <View key={i} style={{ flex: 1, gap: espacio.m }}>{col.map(tarjeta)}</View>)}
            </View>
          )}
        </>
      )}
    </Pantalla>
  );
}
