import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { espacio, type ColorIntegrante } from "@kasa/compartido/tokens";
import { validarNombre } from "@kasa/compartido/dominio";
import { actualizarPerfil, listarIntegrantes, obtenerPerfil, subirAvatar } from "@kasa/compartido/datos";
import { Pantalla, AvisoError } from "../../../componentes/Pantalla";
import { Campo } from "../../../componentes/Campo";
import { Boton } from "../../../componentes/Boton";
import { Avatar } from "../../../componentes/Avatar";
import { SelectorColor } from "../../../componentes/Opciones";
import { supabase } from "../../../datos/supabase";
import { useSesion } from "../../../datos/sesion";
import { useFamilia } from "../../../datos/familia";
import { useTema, familia as fuente } from "../../../tema";

/** Cumpleaños "AAAA-MM-DD" a partir de día, mes y año escritos; null si no es una fecha real. */
function fechaDesde(dia: string, mes: string, anio: string): string | null | "invalida" {
  if (!dia && !mes && !anio) return null;
  const d = Number(dia), m = Number(mes), a = Number(anio);
  const f = new Date(Date.UTC(a, m - 1, d));
  const hoy = new Date();
  if (!a || a < 1900 || f > hoy || f.getUTCDate() !== d || f.getUTCMonth() !== m - 1) return "invalida";
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Editar mi perfil (RF-09, ADR-007): nombre, foto, color y cumpleaños. Solo el dueño lo edita. */
export default function Perfil() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const { colores } = useTema();
  const yo = sesion!.user.id;
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<ColorIntegrante | null>(null);
  const [fotoRuta, setFotoRuta] = useState<string | null>(null);
  const [fotoNueva, setFotoNueva] = useState<string | null>(null);
  const [dia, setDia] = useState("");
  const [mes, setMes] = useState("");
  const [anio, setAnio] = useState("");
  const [ocupados, setOcupados] = useState<ColorIntegrante[]>([]);
  const [perfilListo, setPerfilListo] = useState(false);
  const [errores, setErrores] = useState<Record<string, string | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const familiaId = familia?.id;

  // El perfil se lee una sola vez por cuenta, y el formulario no se muestra hasta tenerlo:
  // así una lectura tardía nunca pisa lo que la persona ya escribió.
  useEffect(() => {
    let vigente = true;
    obtenerPerfil(supabase, yo).then((p) => {
      if (!vigente) return;
      setNombre(p.nombre);
      setColor(p.color);
      setFotoRuta(p.foto_ruta);
      if (p.fecha_nacimiento) {
        const [a, m, d] = p.fecha_nacimiento.split("-");
        setAnio(a ?? ""); setMes(String(Number(m))); setDia(String(Number(d)));
      }
      setPerfilListo(true);
    }, (e) => vigente && setError(e.message));
    return () => {
      vigente = false;
    };
  }, [yo]);

  // Colores que ya usa alguien más; solo cambia cómo se ven las opciones, no lo elegido.
  useEffect(() => {
    if (!familiaId) return;
    let vigente = true;
    listarIntegrantes(supabase, familiaId).then((l) => {
      if (vigente) setOcupados(l.filter((i) => i.id !== yo && i.color).map((i) => i.color!));
    }, () => {});
    return () => {
      vigente = false;
    };
  }, [yo, familiaId]);

  async function elegirFoto() {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    // Cuadrada, 512 × 512 y en JPEG ligero (ADR-007).
    const imagen = await ImageManipulator.manipulate(r.assets[0].uri).resize({ width: 512, height: 512 }).renderAsync();
    const guardada = await imagen.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    setFotoNueva(guardada.uri);
  }

  async function guardar() {
    const fecha = fechaDesde(dia, mes, anio);
    const e = { nombre: validarNombre(nombre), fecha: fecha === "invalida" ? "Revisa la fecha de tu cumpleaños." : null };
    setErrores(e);
    if (e.nombre || e.fecha) return;
    setCargando(true);
    setError(null);
    try {
      if (fotoNueva) {
        const datos = await (await fetch(fotoNueva)).arrayBuffer();
        await subirAvatar(supabase, yo, datos);
      }
      await actualizarPerfil(supabase, yo, { nombre: nombre.trim(), color, fecha_nacimiento: fecha as string | null });
      router.back();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  if (!perfilListo) {
    return (
      <Pantalla titulo="Editar mi perfil">
        {error ? <AvisoError mensaje={error} /> : (
          <Text style={{ fontFamily: fuente.normal, fontSize: 16, color: colores.secundario }}>Cargando tu perfil…</Text>
        )}
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo="Editar mi perfil" subtitulo="Así te ve tu familia en el calendario, las listas y los pagos.">
      <View style={{ alignItems: "center", gap: espacio.s }}>
        <Avatar nombre={nombre} color={color} fotoRuta={fotoRuta} fotoLocal={fotoNueva} tamano={96} />
        <Pressable accessibilityRole="button" onPress={elegirFoto} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{fotoRuta || fotoNueva ? "Cambiar foto" : "Poner foto"}</Text>
        </Pressable>
      </View>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} autoCapitalize="words" />
      <View style={{ gap: espacio.s }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 15, color: colores.tinta }}>Tu color</Text>
        <SelectorColor valor={color} alCambiar={setColor} ocupados={ocupados} />
        <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>
          Los más claros ya los usa alguien. Puedes repetir; se distinguen por la inicial o la foto.
        </Text>
      </View>
      <View style={{ gap: espacio.s }}>
        <Text style={{ fontFamily: fuente.seminegrita, fontSize: 15, color: colores.tinta }}>Cumpleaños</Text>
        <View style={{ flexDirection: "row", gap: espacio.m }}>
          <View style={{ flex: 1 }}><Campo etiqueta="Día" value={dia} onChangeText={setDia} keyboardType="number-pad" maxLength={2} /></View>
          <View style={{ flex: 1 }}><Campo etiqueta="Mes" value={mes} onChangeText={setMes} keyboardType="number-pad" maxLength={2} /></View>
          <View style={{ flex: 1.4 }}><Campo etiqueta="Año" value={anio} onChangeText={setAnio} keyboardType="number-pad" maxLength={4} /></View>
        </View>
        {errores.fecha ? <Text style={{ fontFamily: fuente.medio, fontSize: 14, color: colores.error }}>{errores.fecha}</Text> : null}
      </View>
      <AvisoError mensaje={error} />
      <Boton texto="Guardar" alPresionar={guardar} cargando={cargando} />
    </Pantalla>
  );
}
