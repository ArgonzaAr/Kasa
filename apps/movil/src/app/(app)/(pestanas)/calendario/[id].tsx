import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import {
  camposDeBorrador, nombreAnticipacion, nombreTipoEvento, nombreVisibilidadNota, puedeCambiarVisibilidad, textoFechaEvento, textoHorario, type Rol,
} from "@kasa/compartido/dominio";
import { borradorDeEvento, borrarEvento, crearEvento, editarEvento, puedeEditarEvento, type BorradorEvento } from "@kasa/compartido/datos";
import { AvisoError, Enlace, Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { supabase } from "../../../../datos/supabase";
import { activarAvisos } from "../../../../datos/push";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { useTema, familia as fuente } from "../../../../tema";
import {
  avisoGuardado, dejarAviso, irACalendario, useEvento, useHoy, usePersonas, type EventoAbierto,
} from "../../../../secciones/calendario/datos";
import { EditorEvento } from "../../../../secciones/calendario/EditorEvento";
import { conMayuscula, fondoDe } from "../../../../secciones/calendario/Piezas";

/** Un evento, en vivo; Editar y Borrar si se puede. Igual que en web. */
export default function VerEvento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  if (!familia || !sesion) return null;
  return <Contenido key={id} id={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} />;
}

function Contenido({ id, yo, familiaId, rol }: { id: string; yo: string; familiaId: string; rol: Rol }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const personas = usePersonas(familiaId);
  const { abierto, error, recargar } = useEvento(id, yo);
  // Versión con la que se empezó a editar; si cambia o se borra mientras tanto, se avisa.
  const [editando, setEditando] = useState<EventoAbierto | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  if (editando) {
    const borrado = abierto === null;
    const version = JSON.stringify(editando.evento);
    const cambio = abierto && JSON.stringify(abierto.evento) !== version;
    const caja = { backgroundColor: colores.azulClaro, borderRadius: radio.control, padding: espacio.l, gap: espacio.s } as const;
    const textoAviso = { fontFamily: fuente.medio, fontSize: 15, color: colores.tinta } as const;
    const aviso = borrado ? (
      <View accessibilityLiveRegion="polite" style={caja}>
        <Text style={textoAviso}>Alguien borró este evento mientras lo editabas. Si guardas, se guarda como uno nuevo.</Text>
      </View>
    ) : cambio ? (
      <View accessibilityLiveRegion="polite" style={caja}>
        <Text style={textoAviso}>Alguien cambió este evento mientras lo editabas. Si guardas, se queda tu versión.</Text>
        <Enlace texto="Ver la versión nueva" alPresionar={() => setEditando(abierto)} />
      </View>
    ) : null;

    async function guardar(borrador: BorradorEvento) {
      const datos = { usuarioId: yo, familiaId, borrador };
      const r = borrado ? await crearEvento(supabase, datos) : await editarEvento(supabase, editando!.evento, datos);
      dejarAviso(avisoGuardado(r.recordatorioGuardado));
      irACalendario();
      // Después de guardar, sin esperar (SPEC 06).
      if (borrador.anticipacion !== "ninguno") void activarAvisos();
    }

    return (
      <Pantalla titulo="Editar evento" atras={false} enPestana>
        <EditorEvento key={version} inicial={camposDeBorrador(borradorDeEvento(editando.evento, editando.anticipacion))} textoGuardar="Guardar cambios"
          puedeCambiarVisibilidad={borrado || puedeCambiarVisibilidad(editando.evento, yo)}
          alGuardar={guardar} alCancelar={() => setEditando(null)} aviso={aviso} />
      </Pantalla>
    );
  }

  if (abierto === undefined) {
    return (
      <Pantalla titulo="" enPestana>
        {error ? <BannerError mensaje={error} alReintentar={recargar} /> : <Esqueleto filas={2} etiqueta="Cargando el evento" />}
      </Pantalla>
    );
  }

  if (!abierto) {
    return (
      <Pantalla titulo="" enPestana>
        <EstadoVacio icono="calendario" titulo="Este evento ya no está"
          texto="Se borró o no lo puedes ver. Los eventos personales solo los ve quien los creó."
          accion={{ texto: "Ir al calendario", alPresionar: irACalendario }} />
      </Pantalla>
    );
  }

  const { evento, anticipacion } = abierto;
  const quien = evento.duenioId === yo ? "Tú" : personas.get(evento.duenioId)?.nombre;

  async function borrar() {
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarEvento(supabase, evento);
      dejarAviso("Evento borrado");
      irACalendario();
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }
  const confirmarBorrar = () => Alert.alert("¿Borrar este evento?", "No se puede deshacer.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Borrar", style: "destructive", onPress: () => void borrar() },
  ]);

  const dato = (nombre: string, valor: string) => (
    <View accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{nombre}</Text>
      <Text style={{ fontFamily: fuente.normal, fontSize: 17, color: colores.tinta }}>{conMayuscula(valor)}</Text>
    </View>
  );

  return (
    <Pantalla titulo={evento.titulo} enPestana>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      <View style={{ flexDirection: "row", gap: espacio.l }}>
        <View style={{ width: 6, borderRadius: 3, backgroundColor: fondoDe(evento.color, colores) }} />
        <View style={{ flex: 1, gap: espacio.m }}>
          {dato("Cuándo", textoFechaEvento(evento, hoy))}
          {dato("Horario", textoHorario(evento))}
          {dato("Tipo", nombreTipoEvento[evento.tipo])}
          {dato("Quién lo ve", nombreVisibilidadNota[evento.visibilidad])}
          {quien ? dato("Lo creó", quien) : null}
          {anticipacion !== "ninguno" ? dato("Avísame", nombreAnticipacion[anticipacion]) : null}
        </View>
      </View>
      <AvisoError mensaje={errorAccion} />
      {puedeEditarEvento(evento, yo, rol) ? (
        <View style={{ gap: espacio.s }}>
          <Boton texto="Editar" alPresionar={() => setEditando(abierto)} />
          <Boton texto="Borrar" variante="secundario" deshabilitado={borrando} alPresionar={confirmarBorrar} />
        </View>
      ) : (
        <Text style={{ fontFamily: fuente.normal, fontSize: 15, lineHeight: 22, color: colores.secundario }}>
          Solo quien lo creó o un adulto de la familia puede cambiar este evento.
        </Text>
      )}
    </Pantalla>
  );
}
