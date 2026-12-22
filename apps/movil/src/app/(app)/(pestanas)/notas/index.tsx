import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import type { Nota, Visibilidad } from "@kasa/compartido/dominio";
import { Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { Segmentado } from "../../../../componentes/Opciones";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { useTema, familia as fuente } from "../../../../tema";
import { tomarAviso, useNombres, useNotas } from "../../../../secciones/notas/datos";
import { TarjetaNota } from "../../../../secciones/notas/Piezas";

type Filtro = "todas" | Visibilidad;

/** Notas: fijadas arriba, Familiar o Personal a la vista, en vivo. Igual que en web. */
export default function Notas() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const { colores } = useTema();
  const yo = sesion?.user.id;
  const { notas, error, recargar } = useNotas();
  const nombres = useNombres(familia?.id);
  const [filtro, setFiltro] = useState<Filtro>("todas");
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
  const visibles = (notas ?? []).filter((x) => filtro === "todas" || x.visibilidad === filtro);
  const fijadas = visibles.filter((x) => x.fijada);
  const demas = visibles.filter((x) => !x.fijada);
  const grupo = (titulo: string, lista: Nota[]) => lista.length ? (
    <View style={{ gap: espacio.m }}>
      <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 18, color: colores.tinta }}>{titulo}</Text>
      {lista.map((x) => <TarjetaNota key={x.id} nota={x} yo={yo} nombres={nombres} alPresionar={() => abrir(x)} />)}
    </View>
  ) : null;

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
          <Segmentado<Filtro> etiqueta="Qué notas ver" valor={filtro} alCambiar={setFiltro}
            opciones={[{ valor: "todas", texto: "Todas" }, { valor: "familiar", texto: "Familiares" }, { valor: "personal", texto: "Personales" }]} />
          {visibles.length === 0 ? (
            <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>
              {filtro === "personal" ? "No tienes notas personales." : "No hay notas familiares."}
            </Text>
          ) : null}
          {grupo("Fijadas", fijadas)}
          {grupo(fijadas.length ? "Las demás" : "Todas las notas", demas)}
        </>
      )}
    </Pantalla>
  );
}
