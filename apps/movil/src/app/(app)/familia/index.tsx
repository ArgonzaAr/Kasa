import { useCallback, useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import { esAdmin, nombreRol, textoSeUnio, type Rol } from "@kasa/compartido/dominio";
import { cambiarRol, gestionarMenor, listarIntegrantes, quitarIntegrante, type Integrante } from "@kasa/compartido/datos";
import { Pantalla, AvisoError } from "../../../componentes/Pantalla";
import { Boton } from "../../../componentes/Boton";
import { Avatar } from "../../../componentes/Avatar";
import { Fila } from "../../../componentes/Opciones";
import { supabase } from "../../../datos/supabase";
import { useSesion } from "../../../datos/sesion";
import { useFamilia } from "../../../datos/familia";
import { useTema, familia as fuente } from "../../../tema";

/** Mi familia (RF-07): integrantes, cambiar rol, quitar y cuentas de Menor. */
export default function MiFamilia() {
  const { sesion } = useSesion();
  const { familia, recargar } = useFamilia();
  const { colores } = useTema();
  const [integrantes, setIntegrantes] = useState<Integrante[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const yo = sesion?.user.id;
  const admin = esAdmin(familia?.rol);

  const cargar = useCallback(async () => {
    if (!familia) return;
    try {
      setIntegrantes(await listarIntegrantes(supabase, familia.id));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [familia]);

  useFocusEffect(useCallback(() => void cargar(), [cargar]));
  useEffect(() => void cargar(), [cargar]);

  async function hacer(accion: () => Promise<unknown>) {
    try {
      await accion();
      await recargar();
      await cargar();
    } catch (e) {
      Alert.alert("No se pudo", (e as Error).message);
    }
  }

  function opciones(i: Integrante) {
    const esYo = i.id === yo;
    const botones: { text: string; style?: "cancel" | "destructive"; onPress?: () => void }[] = [];
    if (admin && i.rol !== "menor") {
      for (const r of ["administrador", "miembro"] as Rol[]) {
        if (r !== i.rol) botones.push({ text: `Hacer ${nombreRol[r]}`, onPress: () => hacer(() => cambiarRol(supabase, i.id, r)) });
      }
    }
    if (admin && i.rol === "menor") {
      botones.push({ text: "Cambiar contraseña", onPress: () => router.push({ pathname: "/familia/contrasena-menor", params: { id: i.id, nombre: i.nombre } }) });
      botones.push({ text: "Eliminar su cuenta", style: "destructive", onPress: () =>
        Alert.alert(`¿Eliminar la cuenta de ${i.nombre}?`, "Lo que agregó a la familia se queda con su nombre. Lo personal se borra.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Eliminar", style: "destructive", onPress: () => hacer(() => gestionarMenor(supabase, { accion: "eliminar", menorId: i.id })) },
        ]) });
    } else if (admin && !esYo) {
      botones.push({ text: "Quitar de la familia", style: "destructive", onPress: () =>
        Alert.alert(`¿Quitar a ${i.nombre}?`, "Lo que agregó a la familia se queda con su nombre.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Quitar", style: "destructive", onPress: () => hacer(() => quitarIntegrante(supabase, i.id)) },
        ]) });
    }
    if (esYo) botones.push({ text: "Editar mi perfil", onPress: () => router.push("/perfil/editar") });
    if (botones.length === 0) return;
    botones.push({ text: "Cancelar", style: "cancel" });
    Alert.alert(i.nombre, nombreRol[i.rol], botones);
  }

  return (
    <Pantalla titulo="Mi familia" subtitulo={familia?.nombre}>
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        {(integrantes ?? []).map((i) => (
          <Fila key={i.id} titulo={i.id === yo ? `${i.nombre} (tú)` : i.nombre} detalle={`${nombreRol[i.rol]}. ${textoSeUnio(i.desde)}`}
            etiqueta={`${i.nombre}, ${nombreRol[i.rol]}. ${textoSeUnio(i.desde)}`}
            izquierda={<Avatar nombre={i.nombre} color={i.color} fotoRuta={i.fotoRuta} />}
            alPresionar={admin || i.id === yo ? () => opciones(i) : undefined} />
        ))}
        {integrantes === null && !error ? (
          <Text style={{ fontFamily: fuente.normal, color: colores.secundario }}>Cargando integrantes…</Text>
        ) : null}
      </View>
      {admin ? (
        <View style={{ gap: espacio.m }}>
          <Boton texto="Invitar a alguien" alPresionar={() => router.push("/familia/invitar")} />
          <Boton texto="Agregar a un Menor" variante="secundario" alPresionar={() => router.push("/familia/agregar-menor")} />
          <View style={{ padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
            <Text style={{ fontFamily: fuente.normal, fontSize: 14, lineHeight: 20, color: colores.secundario }}>Los menores (desde unos 12 años) usan agenda, listas y recordatorios. En dinero solo ven lo suyo: su gasto diario y sus compras.</Text>
          </View>
        </View>
      ) : null}
      <Boton texto="Salir de esta familia" variante="secundario" alPresionar={() =>
        Alert.alert("¿Salir de la familia?", "Lo que agregaste se queda con tu nombre. Para volver necesitarás una invitación nueva.", [
          { text: "Cancelar", style: "cancel" },
          { text: "Salir", style: "destructive", onPress: () => hacer(async () => {
            await quitarIntegrante(supabase, yo!);
            router.replace("/empezar");
          }) },
        ])} />
    </Pantalla>
  );
}
