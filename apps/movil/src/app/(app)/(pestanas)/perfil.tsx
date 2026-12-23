import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import { nombreRol, permisos, textoMiFamilia } from "@kasa/compartido/dominio";
import { Pantalla } from "../../../componentes/Pantalla";
import { Boton } from "../../../componentes/Boton";
import { Avatar } from "../../../componentes/Avatar";
import { Icono } from "../../../componentes/Icono";
import { supabase } from "../../../datos/supabase";
import { useFamilia } from "../../../datos/familia";
import { useSesion } from "../../../datos/sesion";
import { olvidarEsteTelefono } from "../../../datos/push";
import { useIntegrantes } from "../../../secciones/inicio/datos";
import { useTema, familia as fuente } from "../../../tema";

/** Un renglón de la lista de Perfil: lleva a otra pantalla, o solo informa (`valor`). */
function Renglon({ titulo, detalle, valor, alPresionar, ultimo }:
  { titulo: string; detalle?: string; valor?: string; alPresionar?: () => void; ultimo?: boolean }) {
  const { colores } = useTema();
  const contenido: ReactNode = (
    <>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{titulo}</Text>
        {detalle ? <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text> : null}
      </View>
      {valor ? <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>{valor}</Text>
        : <Icono nombre="siguiente" tamano={20} color={colores.secundario} />}
    </>
  );
  const estilo = { minHeight: 60, flexDirection: "row" as const, alignItems: "center" as const, gap: espacio.m,
    borderBottomWidth: ultimo ? 0 : 1, borderBottomColor: colores.borde };
  if (!alPresionar) return <View accessible accessibilityLabel={`${titulo}: ${valor ?? ""}`} style={estilo}>{contenido}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={detalle ? `${titulo}. ${detalle}` : titulo} onPress={alPresionar}
      style={({ pressed }) => [estilo, { opacity: pressed ? 0.7 : 1 }]}>{contenido}</Pressable>
  );
}

/**
 * Perfil (SPEC 21): una tarjeta con la foto, el nombre, el rol y Editar mi perfil, y una lista
 * con Mi familia, Invitar (si puede), Avisos y Modo oscuro. Igual que Familia y ajustes en web.
 */
export default function Perfil() {
  const { colores } = useTema();
  const { familia } = useFamilia();
  const { sesion } = useSesion();
  const [saliendo, setSaliendo] = useState(false);
  const integrantes = useIntegrantes(familia?.id ?? "");
  if (!familia || !sesion) return null;
  const mio = integrantes?.find((i) => i.id === sesion.user.id);
  const puedeInvitar = permisos(familia.rol).invitar;

  async function salir() {
    setSaliendo(true);
    // Antes de salir, mientras todavía hay sesión: este teléfono deja de recibir sus avisos.
    await olvidarEsteTelefono();
    await supabase.auth.signOut();
    router.replace("/");
  }

  return (
    <Pantalla atras={false} enPestana titulo="Perfil" subtitulo={`Eres ${nombreRol[familia.rol]}.`}>
      <View style={{ alignItems: "center", gap: espacio.m, paddingTop: espacio.xl, paddingBottom: espacio.l, paddingHorizontal: espacio.l,
        borderRadius: radio.seccionGrande, backgroundColor: colores.superficie }}>
        <Avatar nombre={mio?.nombre ?? ""} color={mio?.color ?? null} fotoRuta={mio?.fotoRuta} tamano={80} />
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 22, color: colores.tinta, textAlign: "center" }}>{mio?.nombre ?? ""}</Text>
          <Text style={{ fontFamily: fuente.normal, fontSize: 15, color: colores.secundario }}>{nombreRol[familia.rol]}</Text>
        </View>
        <View style={{ alignSelf: "stretch" }}>
          <Boton texto="Editar mi perfil" alPresionar={() => router.push("/perfil/editar")} />
        </View>
      </View>
      <View style={{ paddingHorizontal: espacio.l, paddingVertical: espacio.xs, borderWidth: 1.5, borderColor: colores.borde, borderRadius: radio.seccionGrande }}>
        <Renglon titulo="Mi familia" detalle={textoMiFamilia(integrantes?.length ?? 0, familia.rol)} alPresionar={() => router.push("/familia" as Href)} />
        {puedeInvitar ? <Renglon titulo="Invitar a alguien" detalle="Un código de 24 horas para una persona" alPresionar={() => router.push("/familia/invitar" as Href)} /> : null}
        <Renglon titulo="Avisos" detalle="Qué te avisamos y lo más reciente" alPresionar={() => router.push("/perfil/avisos" as Href)} />
        <Renglon titulo="Modo oscuro" valor="Como el teléfono" ultimo />
      </View>
      <Boton texto="Cerrar sesión" variante="secundario" alPresionar={salir} cargando={saliendo} />
    </Pantalla>
  );
}
