import { useCallback, useState } from "react";
import { Linking, Pressable, Switch, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { guardarPreferencia, leerPreferencias, listarAvisos, marcarLeidos } from "@kasa/compartido/datos";
import {
  ayudaTipoAviso, haceCuanto, nombreTipoAviso, preferenciasCompletas, textoSinLeer, tiposVisibles, type Aviso, type TipoAviso,
} from "@kasa/compartido/dominio";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { AvisoError, Pantalla } from "../../../componentes/Pantalla";
import { BannerError, Esqueleto, EstadoVacio } from "../../../componentes/Estados";
import { useFamilia } from "../../../datos/familia";
import { useSesion } from "../../../datos/sesion";
import { supabase } from "../../../datos/supabase";
import { activarAvisos, estadoPermiso, type EstadoPermiso } from "../../../datos/push";
import { useTema, familia as fuente } from "../../../tema";

const textoPermiso: Record<EstadoPermiso, string | null> = {
  concedido: null,
  "sin-preguntar": "Este teléfono todavía no tiene permiso para mostrar avisos de Kasa.",
  negado: "Las notificaciones de Kasa están apagadas en este teléfono. Actívalas en Ajustes para recibir los avisos.",
  "no-disponible": "Este aparato no recibe notificaciones. Los avisos se ven aquí.",
};

/**
 * Perfil → Avisos (SPEC 05): qué avisos recibo, el permiso del teléfono y los avisos más
 * recientes. Misma pantalla que en web (`apps/web/src/secciones/avisos/VerAvisos.tsx`).
 */
export default function Avisos() {
  const { colores } = useTema();
  const { familia } = useFamilia();
  const { sesion } = useSesion();
  const yo = sesion?.user.id;
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [preferencias, setPreferencias] = useState<Record<TipoAviso, boolean> | null>(null);
  const [permiso, setPermiso] = useState<EstadoPermiso | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    setPermiso(await estadoPermiso().catch(() => "no-disponible" as const));
    try {
      const [lista, guardadas] = await Promise.all([listarAvisos(supabase), leerPreferencias(supabase)]);
      setAvisos(lista);
      setPreferencias(preferenciasCompletas(guardadas));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  // Al entrar y al volver (por ejemplo, de Ajustes).
  useFocusEffect(useCallback(() => {
    void recargar();
  }, [recargar]));

  async function cambiar(tipo: TipoAviso, activo: boolean) {
    if (!yo || !preferencias) return;
    const antes = preferencias;
    setPreferencias({ ...preferencias, [tipo]: activo });
    setErrorGuardar(null);
    try {
      await guardarPreferencia(supabase, yo, tipo, activo);
      // Prender un aviso es el momento de pedir permiso, no al abrir la app.
      if (activo) setPermiso(await activarAvisos());
    } catch (e) {
      setPreferencias(antes);
      setErrorGuardar((e as Error).message);
    }
  }

  async function leer(ids?: string[]) {
    setAvisos((l) => l?.map((x) => (!ids || ids.includes(x.id) ? { ...x, leido: true } : x)) ?? l);
    try {
      await marcarLeidos(supabase, ids);
    } catch (e) {
      setErrorGuardar((e as Error).message);
      void recargar();
    }
  }

  function abrir(x: Aviso) {
    if (!x.leido) void leer([x.id]);
    if (x.ruta) router.push(x.ruta as Href);
  }

  if (!familia) return null;
  const sinLeer = (avisos ?? []).some((x) => !x.leido);
  const aviso = permiso ? textoPermiso[permiso] : null;
  const titulo = (t: string) => (
    <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 18, color: colores.tinta }}>{t}</Text>
  );
  const chico = { fontFamily: fuente.normal, fontSize: 14, lineHeight: 20, color: colores.secundario } as const;

  return (
    <Pantalla titulo="Avisos" subtitulo="Elige qué avisos recibes. Llegan como notificación y aquí ves los más recientes.">
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      {preferencias === null && !error ? <Esqueleto etiqueta="Cargando avisos" /> : null}

      {aviso ? (
        <View style={{ gap: espacio.s, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.azulClaro }}>
          <Text style={{ fontFamily: fuente.medio, fontSize: 15, lineHeight: 21, color: colores.tinta }}>{aviso}</Text>
          {permiso === "sin-preguntar" ? (
            <Pressable accessibilityRole="button" onPress={() => void activarAvisos().then(setPermiso)} hitSlop={8}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Activar avisos</Text>
            </Pressable>
          ) : permiso === "negado" ? (
            <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} hitSlop={8}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Abrir Ajustes</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {preferencias ? (
        <View style={{ gap: espacio.s }}>
          {titulo("Qué te avisamos")}
          {tiposVisibles(familia.rol).map((tipo) => (
            <Pressable key={tipo} accessibilityRole="switch" accessibilityState={{ checked: preferencias[tipo] }}
              accessibilityLabel={`${nombreTipoAviso[tipo]}. ${ayudaTipoAviso[tipo]}`} onPress={() => void cambiar(tipo, !preferencias[tipo])}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.l, minHeight: 64, paddingVertical: espacio.s,
                paddingHorizontal: espacio.l, borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{nombreTipoAviso[tipo]}</Text>
                <Text style={chico}>{ayudaTipoAviso[tipo]}</Text>
              </View>
              <Switch value={preferencias[tipo]} onValueChange={(v) => void cambiar(tipo, v)} importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden trackColor={{ true: colores.marca, false: colores.borde }} />
            </Pressable>
          ))}
          <AvisoError mensaje={errorGuardar} />
        </View>
      ) : null}

      {avisos ? (
        <View style={{ gap: espacio.s }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: espacio.m }}>
            {titulo("Recientes")}
            <Text style={chico}>{textoSinLeer(avisos)}</Text>
          </View>
          {avisos.length === 0 ? (
            <EstadoVacio icono="avisos" titulo="Sin avisos por ahora" texto="Aquí verás tus recordatorios y lo que la familia agrega a las listas." />
          ) : (
            <>
              {sinLeer ? (
                <Pressable accessibilityRole="button" onPress={() => void leer()}
                  style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: espacio.l,
                    borderRadius: radio.control, borderWidth: 1.5, borderColor: colores.borde, backgroundColor: pressed ? colores.azulClaro : colores.fondo })}>
                  <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Marcar todo como leído</Text>
                </Pressable>
              ) : null}
              {avisos.map((x) => (
                <Pressable key={x.id} accessibilityRole={x.ruta ? "button" : "text"} disabled={!x.ruta && x.leido} onPress={() => abrir(x)}
                  accessibilityLabel={[x.leido ? null : "Nuevo", x.titulo, x.cuerpo, nombreTipoAviso[x.tipo], haceCuanto(x.creadoEn)].filter(Boolean).join(". ")}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "flex-start", gap: espacio.m, minHeight: 64, padding: espacio.l,
                    borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
                  {x.leido ? null : (
                    <View style={{ paddingHorizontal: espacio.s, paddingVertical: 2, borderRadius: radio.completo, backgroundColor: colores.marca }}>
                      <Text style={{ fontFamily: fuente.negrita, fontSize: 13, color: colores.sobreMarca }}>Nuevo</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: x.leido ? fuente.medio : fuente.negrita, fontSize: 17, color: colores.tinta }}>{x.titulo}</Text>
                    {x.cuerpo ? <Text style={{ fontFamily: fuente.normal, fontSize: 15, lineHeight: 21, color: colores.tinta }}>{x.cuerpo}</Text> : null}
                    <Text style={chico}>{nombreTipoAviso[x.tipo]}, {haceCuanto(x.creadoEn)}</Text>
                  </View>
                </Pressable>
              ))}
            </>
          )}
        </View>
      ) : null}
    </Pantalla>
  );
}
