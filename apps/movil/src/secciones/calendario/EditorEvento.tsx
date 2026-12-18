import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  ayudaVisibilidadEvento, borradorDeCampos, claveHora, leerFecha, nombreAnticipacion, nombreTipoEvento, nombreVisibilidadNota,
  type CamposEvento, type Visibilidad,
} from "@kasa/compartido/dominio";
import { ANTICIPACIONES, LARGO_TITULO_EVENTO, validarEvento, type BorradorEvento, type TipoEvento } from "@kasa/compartido/datos";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { HojaInferior } from "../../componentes/HojaInferior";
import { Segmentado } from "../../componentes/Opciones";
import { AvisoError, Enlace } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { activarAvisos, type EstadoPermiso } from "../../datos/push";
import { CampoElegir } from "./Piezas";
import { SelectorMomento } from "./SelectorMomento";

interface Props {
  inicial: CamposEvento;
  /** Solo el dueño (o quien lo crea) elige si es Familiar o Personal. */
  puedeCambiarVisibilidad: boolean;
  textoGuardar: string;
  alGuardar: (b: BorradorEvento) => Promise<void>;
  alCancelar: () => void;
  aviso?: ReactNode;
}

/** Formulario de un evento (nuevo o editado). Si guardar falla, lo escrito se queda. Igual que en web. */
export function EditorEvento({ inicial, puedeCambiarVisibilidad, textoGuardar, alGuardar, alCancelar, aviso }: Props) {
  const { colores } = useTema();
  const [campos, setCampos] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [eligiendoAviso, setEligiendoAviso] = useState(false);
  const [permiso, setPermiso] = useState<EstadoPermiso | null>(null);
  const cambiar = (x: Partial<CamposEvento>) => setCampos((prev) => ({ ...prev, ...x }));

  async function guardar() {
    const borrador = borradorDeCampos(campos);
    const problema = validarEvento(borrador);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  // Al elegir la hora de fin, el selector abre una hora después del inicio.
  const inicio = leerFecha(campos.fechaInicio, campos.horaInicio);
  const horaSugerida = Number.isNaN(inicio.getTime()) ? "12:00" : claveHora(new Date(inicio.getTime() + 3_600_000));
  const etiqueta = (t: string) => <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>{t}</Text>;
  const ayuda = (t: string) => <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{t}</Text>;
  const fila = { flexDirection: "row", flexWrap: "wrap", gap: espacio.m } as const;

  return (
    <View style={{ gap: espacio.l }}>
      {aviso}
      <Campo etiqueta="Título" value={campos.titulo} maxLength={LARGO_TITULO_EVENTO} placeholder="Por ejemplo: Cita con el dentista"
        onChangeText={(titulo) => cambiar({ titulo })} />

      <View style={{ gap: espacio.xs }}>
        {etiqueta("Tipo")}
        <Segmentado<TipoEvento> etiqueta="Tipo" valor={campos.tipo}
          opciones={(["evento", "cita", "cumpleanios"] as const).map((t) => ({ valor: t, texto: nombreTipoEvento[t] }))}
          alCambiar={(tipo) => cambiar(tipo === "cumpleanios" ? { tipo, todoElDia: true } : { tipo })} />
        {campos.tipo === "cumpleanios" ? ayuda("Se repite cada año. Los de tu familia en Kasa ya salen solos, con su fecha de nacimiento.") : null}
      </View>

      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: campos.todoElDia }} onPress={() => cambiar({ todoElDia: !campos.todoElDia })}
        style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: tamano.toqueMinimo }}>
        <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center",
          borderColor: campos.todoElDia ? colores.marca : colores.secundario, backgroundColor: campos.todoElDia ? colores.marca : "transparent" }}>
          {campos.todoElDia ? <Text style={{ color: colores.sobreMarca, fontFamily: familia.negrita, fontSize: 16 }}>✓</Text> : null}
        </View>
        <Text style={{ flex: 1, fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>Todo el día</Text>
      </Pressable>

      <View style={fila}>
        <SelectorMomento etiqueta="Empieza" modo="fecha" valor={campos.fechaInicio} sugerido={campos.fechaInicio}
          alCambiar={(fechaInicio) => cambiar({ fechaInicio })} />
        {campos.todoElDia ? null : (
          <SelectorMomento etiqueta="Hora de inicio" modo="hora" valor={campos.horaInicio} sugerido="12:00" alCambiar={(horaInicio) => cambiar({ horaInicio })} />
        )}
      </View>
      <View>
        <View style={fila}>
          <SelectorMomento etiqueta="Termina (opcional)" modo="fecha" valor={campos.fechaFin} sugerido={campos.fechaInicio}
            alCambiar={(fechaFin) => cambiar({ fechaFin })} />
          {campos.todoElDia ? null : (
            <SelectorMomento etiqueta="Hora de fin" modo="hora" valor={campos.horaFin} sugerido={horaSugerida} alCambiar={(horaFin) => cambiar({ horaFin })} />
          )}
        </View>
        {campos.fechaFin || campos.horaFin ? <Enlace texto="Quitar el fin" alPresionar={() => cambiar({ fechaFin: "", horaFin: "" })} /> : null}
      </View>

      <View style={{ gap: espacio.xs }}>
        {etiqueta("Quién lo ve")}
        {puedeCambiarVisibilidad ? (
          <Segmentado<Visibilidad> etiqueta="Quién lo ve" valor={campos.visibilidad} alCambiar={(visibilidad) => cambiar({ visibilidad })}
            opciones={[{ valor: "familiar", texto: nombreVisibilidadNota.familiar }, { valor: "personal", texto: nombreVisibilidadNota.personal }]} />
        ) : null}
        {ayuda(puedeCambiarVisibilidad ? ayudaVisibilidadEvento[campos.visibilidad]
          : `${nombreVisibilidadNota[campos.visibilidad]}: ${ayudaVisibilidadEvento[campos.visibilidad]} Solo quien lo creó puede cambiarlo.`)}
      </View>

      <View style={{ gap: espacio.xs }}>
        <CampoElegir etiqueta="Avísame" valor={nombreAnticipacion[campos.anticipacion]} vacio="" alPresionar={() => setEligiendoAviso(true)} />
        {ayuda(permiso === "negado"
          ? "Las notificaciones de Kasa están apagadas en este teléfono. Actívalas en Ajustes para que te llegue el aviso."
          : permiso === "no-disponible"
            ? "Este aparato no recibe notificaciones; el aviso queda en Perfil, Avisos."
            : "Te llega como notificación. Puedes apagar los avisos en Perfil, Avisos.")}
      </View>
      <HojaInferior abierta={eligiendoAviso} alCerrar={() => setEligiendoAviso(false)} titulo="Avísame">
        <View accessibilityRole="radiogroup" accessibilityLabel="Avísame">
          {ANTICIPACIONES.map((a) => {
            const activo = a === campos.anticipacion;
            return (
              <Pressable key={a} accessibilityRole="radio" accessibilityState={{ checked: activo }}
                onPress={() => {
                  cambiar({ anticipacion: a });
                  setEligiendoAviso(false);
                  // El permiso se pide aquí, cuando la persona quiere un aviso, y no al abrir la app.
                  if (a !== "ninguno") void activarAvisos().then(setPermiso);
                }}
                style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52,
                  paddingHorizontal: espacio.m, borderRadius: radio.control, backgroundColor: pressed || activo ? colores.azulClaro : "transparent" })}>
                <Text style={{ fontFamily: activo ? familia.seminegrita : familia.normal, fontSize: 17, color: activo ? colores.marcaTexto : colores.tinta }}>{nombreAnticipacion[a]}</Text>
                {activo ? <Text style={{ fontFamily: familia.negrita, fontSize: 18, color: colores.marcaTexto }}>✓</Text> : null}
              </Pressable>
            );
          })}
        </View>
      </HojaInferior>

      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}
