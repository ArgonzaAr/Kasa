import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  borradorDeMovimiento, montoConSigno, nombreCategoriaPersonal, nombreTipoMovimiento, textoFechaMovimiento, type MovimientoPersonal,
} from "@kasa/compartido/dominio";
import { borrarMovimiento, editarMovimiento } from "@kasa/compartido/datos";
import { espacio } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { AvisoError, Pantalla } from "../../componentes/Pantalla";
import { supabase } from "../../datos/supabase";
import { useTema, familia } from "../../tema";
import { useHoy } from "../calendario/datos";
import { dejarAviso, irAPersonales, useMiId, useMovimiento } from "./datos";
import { EditorMovimiento } from "./EditorMovimiento";

/** Un movimiento mío, con Editar y Borrar. Igual que en web. */
export function VerMovimiento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const yo = useMiId();
  return yo ? <Contenido key={`${yo}-${id}`} id={id} /> : null;
}

function Contenido({ id }: { id: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { movimiento, error, recargar } = useMovimiento(id);
  const [editando, setEditando] = useState<MovimientoPersonal | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  if (editando) {
    return (
      <Pantalla titulo="Editar movimiento" atras={false} enPestana>
        <EditorMovimiento inicial={borradorDeMovimiento(editando)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(null)}
          alGuardar={async (borrador, dia) => {
            await editarMovimiento(supabase, { id, borrador, hoy: dia });
            dejarAviso("Movimiento guardado");
            irAPersonales();
          }} />
      </Pantalla>
    );
  }

  if (movimiento === undefined) {
    return (
      <Pantalla titulo="" enPestana>
        {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : <Esqueleto filas={2} etiqueta="Cargando el movimiento" />}
      </Pantalla>
    );
  }

  if (!movimiento) {
    return (
      <Pantalla titulo="" enPestana>
        <EstadoVacio icono="finanzas" titulo="Este movimiento ya no está" texto="Se borró o no es tuyo. Los movimientos personales solo los ve su dueño."
          accion={{ texto: "Ir a mis finanzas", alPresionar: irAPersonales }} />
      </Pantalla>
    );
  }

  async function borrar() {
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarMovimiento(supabase, id);
      dejarAviso("Movimiento borrado");
      irAPersonales();
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }
  const confirmarBorrar = () => Alert.alert("¿Borrar este movimiento?", "No se puede deshacer.", [
    { text: "Cancelar", style: "cancel" },
    { text: "Borrar", style: "destructive", onPress: () => void borrar() },
  ]);

  const dato = (nombre: string, valor: string) => (
    <View accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{nombre}</Text>
      <Text style={{ fontFamily: familia.normal, fontSize: 17, color: colores.tinta }}>{valor}</Text>
    </View>
  );

  return (
    <Pantalla titulo={montoConSigno(movimiento)} enPestana>
      {error ? <BannerError mensaje={error} alReintentar={() => void recargar()} /> : null}
      <View style={{ gap: espacio.m }}>
        {dato("Tipo", nombreTipoMovimiento[movimiento.tipo])}
        {dato("Categoría", nombreCategoriaPersonal(movimiento.tipo, movimiento.categoria))}
        {dato("Fecha", textoFechaMovimiento(movimiento.fecha, hoy))}
        {movimiento.nota ? dato("Nota", movimiento.nota) : null}
        {dato("Quién lo ve", "Solo tú")}
      </View>
      <AvisoError mensaje={errorAccion} />
      <View style={{ gap: espacio.s }}>
        <Boton texto="Editar" alPresionar={() => setEditando(movimiento)} />
        <Boton texto="Borrar" variante="secundario" deshabilitado={borrando} alPresionar={confirmarBorrar} />
      </View>
    </Pantalla>
  );
}
