import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  borradorDe,
  puedeCambiarVisibilidad,
  puedeEditarNota,
  tituloVisible,
  type BorradorNota,
  type Nota,
  quienLaVe,
} from "@kasa/compartido/dominio";
import { actualizarNota, borrarNota, crearNota, fijarNota, marcarCasilla } from "@kasa/compartido/datos";
import { AvisoError, Enlace, Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { supabase } from "../../../../datos/supabase";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { useTema, familia as fuente } from "../../../../tema";
import { dejarAviso, irANotas, useNombres, useNotas } from "../../../../secciones/notas/datos";
import { EditorNota } from "../../../../secciones/notas/EditorNota";
import { Casillero, Etiquetas, autoria } from "../../../../secciones/notas/Piezas";

/** Una nota: se ve y se marcan casillas en vivo; Editar, Fijar y Borrar si se puede. Igual que en web. */
export default function VerNota() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const { colores } = useTema();
  const yo = sesion?.user.id;
  const { notas, error, recargar, aplicar } = useNotas();
  const nombres = useNombres(familia?.id);
  const [editando, setEditando] = useState<Nota | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const nota = notas?.find((x) => x.id === id) ?? null;
  const textoSecundario = { fontFamily: fuente.normal, fontSize: 15, lineHeight: 22, color: colores.secundario } as const;

  if (!familia || !yo) return null;

  if (editando) {
    const borrada = notas !== null && !nota;
    const cambio = nota && nota.actualizadoEn !== editando.actualizadoEn;
    const caja = { backgroundColor: colores.azulClaro, borderRadius: radio.control, padding: espacio.l, gap: espacio.s } as const;
    const textoAviso = { fontFamily: fuente.medio, fontSize: 15, color: colores.tinta } as const;
    const aviso = borrada ? (
      <View accessibilityLiveRegion="polite" style={caja}>
        <Text style={textoAviso}>Alguien borró esta nota mientras la editabas. Si guardas, se guarda como una nota nueva.</Text>
      </View>
    ) : cambio ? (
      <View accessibilityLiveRegion="polite" style={caja}>
        <Text style={textoAviso}>Alguien cambió esta nota mientras la editabas. Si guardas, se queda tu versión.</Text>
        <Enlace texto="Ver la versión nueva" alPresionar={() => setEditando(nota)} />
      </View>
    ) : null;

    async function guardar(b: BorradorNota) {
      if (borrada) await crearNota(supabase, { duenioId: yo!, familiaId: familia!.id, borrador: b });
      else aplicar({ tipo: "guardada", nota: await actualizarNota(supabase, editando!, b, familia!.id) });
      dejarAviso("Nota guardada");
      irANotas();
    }

    return (
      <Pantalla titulo="Editar nota" atras={false} enPestana>
        <EditorNota key={editando.actualizadoEn} inicial={borradorDe(editando)} textoGuardar="Guardar cambios"
          puedeCambiarVisibilidad={borrada || puedeCambiarVisibilidad(editando, yo)}
          alGuardar={guardar} alCancelar={() => setEditando(null)} aviso={aviso} />
      </Pantalla>
    );
  }

  if (!notas) {
    return (
      <Pantalla titulo="" enPestana>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : <Esqueleto filas={2} etiqueta="Cargando la nota" />}
      </Pantalla>
    );
  }

  if (!nota) {
    return (
      <Pantalla titulo="" enPestana>
        <EstadoVacio icono="notas" titulo="Esta nota ya no está"
          texto="Se borró o no la puedes ver. Las notas personales solo las ve quien las escribió."
          accion={{ texto: "Ir a Notas", alPresionar: irANotas }} />
      </Pantalla>
    );
  }

  const editable = puedeEditarNota(nota, yo, familia.rol);

  async function hacer(accion: () => Promise<void>) {
    setOcupado(true);
    setErrorAccion(null);
    try {
      await accion();
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setOcupado(false);
    }
  }

  function marcar(casillaId: string, hecha: boolean) {
    const actual = nota!;
    if (actual.contenido.tipo !== "casillas") return;
    // Se ve marcada de inmediato; si la base dice que no, se vuelve a leer.
    aplicar({ tipo: "guardada", nota: { ...actual, contenido: { tipo: "casillas",
      casillas: actual.contenido.casillas.map((c) => (c.id === casillaId ? { ...c, hecha } : c)) } } });
    void hacer(async () => aplicar({ tipo: "guardada", nota: await marcarCasilla(supabase, actual, casillaId, hecha) }));
  }

  function borrar() {
    Alert.alert("¿Borrar esta nota?", "No se puede deshacer.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: () => void hacer(async () => {
        await borrarNota(supabase, nota!.id);
        aplicar({ tipo: "borrada", id: nota!.id });
        dejarAviso("Nota borrada");
        irANotas();
      }) },
    ]);
  }

  return (
    <Pantalla titulo={tituloVisible(nota)} enPestana>
      {/* Quién la ve y la última edición, con Fijar / Fijada al lado (SPEC 19). */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: espacio.s, marginTop: -espacio.m }}>
        <Text style={[textoSecundario, { flexShrink: 1 }]}>{`${quienLaVe(nota)} Última edición: ${autoria(nota, yo, nombres)}.`}</Text>
        {editable ? (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: nota.fijada, disabled: ocupado }} disabled={ocupado}
            accessibilityLabel={nota.fijada ? "Fijada" : "Fijar"}
            onPress={() => void hacer(async () => aplicar({ tipo: "guardada", nota: await fijarNota(supabase, nota.id, !nota.fijada) }))}
            style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, paddingHorizontal: 14, borderRadius: radio.control, justifyContent: "center",
              borderWidth: nota.fijada ? 0 : 1.5, borderColor: colores.borde,
              backgroundColor: nota.fijada ? colores.marca : pressed ? colores.azulClaro : colores.fondo })}>
            <Text style={{ fontFamily: fuente.seminegrita, fontSize: 15, color: nota.fijada ? colores.sobreMarca : colores.tinta }}>
              {nota.fijada ? "Fijada" : "Fijar"}
            </Text>
          </Pressable>
        ) : nota.fijada ? <Etiquetas nota={nota} /> : null}
      </View>

      {nota.contenido.tipo === "texto" ? (
        <Text selectable style={{ fontFamily: fuente.normal, fontSize: 17, lineHeight: 26, color: nota.contenido.texto.trim() ? colores.tinta : colores.secundario }}>
          {nota.contenido.texto.trim() ? nota.contenido.texto : "Esta nota solo tiene título."}
        </Text>
      ) : nota.contenido.casillas.length ? (
        <View style={{ gap: espacio.xs }}>
          {nota.contenido.casillas.map((c) => (
            <Casillero key={c.id} marcada={c.hecha} texto={c.texto} deshabilitada={!editable} alCambiar={(v) => marcar(c.id, v)} />
          ))}
        </View>
      ) : <Text style={textoSecundario}>Esta nota todavía no tiene casillas.</Text>}

      {!editable ? <Text style={textoSecundario}>Solo quien la escribió o un adulto de la familia puede cambiar esta nota.</Text> : null}
      <AvisoError mensaje={errorAccion} />

      {editable ? (
        <View style={{ gap: espacio.s }}>
          <Boton texto="Editar" alPresionar={() => setEditando(nota)} />
          <Boton texto="Borrar" variante="secundario" deshabilitado={ocupado} alPresionar={borrar} />
        </View>
      ) : null}
    </Pantalla>
  );
}
