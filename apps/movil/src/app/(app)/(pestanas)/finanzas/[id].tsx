import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  borradorDeDivision, borradorDeGasto, confirmacionBorrarGasto, textoAlBorrarCompra, textoDeLaLista, detallePartes, nombreCategoria, nombrePersona, puedeEditarGasto, TODA_LA_CASA,
  textoFechaGasto, textoPagadoDesde, type Gasto, type Rol,
} from "@kasa/compartido/dominio";
import { borrarGasto, editarGasto } from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../../../componentes/Estados";
import { AvisoError, Pantalla } from "../../../../componentes/Pantalla";
import { useFamilia } from "../../../../datos/familia";
import { useSesion } from "../../../../datos/sesion";
import { supabase } from "../../../../datos/supabase";
import { useTema, familia as fuente } from "../../../../tema";
import { useHoy } from "../../../../secciones/calendario/datos";
import { dejarAviso, irAFinanzas, useGasto, useOpcionesGasto } from "../../../../secciones/finanzas/datos";
import { EditorGasto } from "../../../../secciones/finanzas/EditorGasto";

/** Un gasto; Editar y Borrar para los adultos. Igual que en web. */
export default function VerGasto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  if (!familia || !sesion) return null;
  return <Contenido key={id} id={id} yo={sesion.user.id} familiaId={familia.id} rol={familia.rol} />;
}

function Contenido({ id, yo, familiaId, rol }: { id: string; yo: string; familiaId: string; rol: Rol }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const { leido, error, recargar } = useGasto(id, familiaId);
  const { opciones, error: errorOpciones, recargar: recargarOpciones } = useOpcionesGasto(familiaId);
  const [editando, setEditando] = useState<Gasto | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  const fallo = error ?? errorOpciones;
  const reintentar = () => {
    void recargar();
    void recargarOpciones();
  };

  if (!leido || !opciones) {
    return (
      <Pantalla titulo="" enPestana>
        {fallo ? <BannerError mensaje={fallo} alReintentar={reintentar} /> : <Esqueleto filas={2} etiqueta="Cargando el gasto" />}
      </Pantalla>
    );
  }
  const { gasto, partes, compra, personas } = leido;

  if (editando) {
    return (
      <Pantalla titulo="Editar gasto" atras={false} enPestana>
        <EditorGasto inicial={borradorDeGasto(editando)} rol={rol} yo={yo} categorias={opciones.categorias} integrantes={opciones.integrantes}
          nombrar={(x) => nombrePersona(x, yo, personas)} editando textoGuardar="Guardar cambios" alCancelar={() => setEditando(null)}
          division={borradorDeDivision(partes)} cuentas={opciones.cuentas}
          alGuardar={async (borrador, dia, division) => {
            await editarGasto(supabase, { id, familiaId, borrador, hoy: dia, division });
            dejarAviso("Gasto guardado");
            irAFinanzas();
          }} />
      </Pantalla>
    );
  }

  if (!gasto) {
    return (
      <Pantalla titulo="" enPestana>
        <EstadoVacio icono="finanzas" titulo="Este gasto ya no está" texto="Se borró o no lo puedes ver."
          accion={{ texto: "Ir a Finanzas", alPresionar: irAFinanzas }} />
      </Pantalla>
    );
  }

  async function borrar() {
    setBorrando(true);
    setErrorAccion(null);
    try {
      await borrarGasto(supabase, id);
      dejarAviso("Gasto borrado");
      irAFinanzas();
    } catch (e) {
      setErrorAccion((e as Error).message);
      void recargar();
    } finally {
      setBorrando(false);
    }
  }
  // "¿Borrar este gasto? Está dividido entre… No se puede deshacer.": el título y el resto (RN-16).
  const extra = compra ? textoAlBorrarCompra(compra.nombreLista, compra.cantidad) : null;
  const confirmarBorrar = () => Alert.alert("¿Borrar este gasto?", confirmacionBorrarGasto(partes, yo, personas, extra).replace("¿Borrar este gasto? ", ""), [
    { text: "Cancelar", style: "cancel" },
    { text: "Borrar", style: "destructive", onPress: () => void borrar() },
  ]);

  const dato = (nombre: string, valor: string) => (
    <View accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{nombre}</Text>
      <Text style={{ fontFamily: fuente.normal, fontSize: 17, color: colores.tinta }}>{valor}</Text>
    </View>
  );

  return (
    <Pantalla titulo={formatear(dinero(gasto.montoCentavos, gasto.moneda))} enPestana>
      {fallo ? <BannerError mensaje={fallo} alReintentar={reintentar} /> : null}
      <View style={{ gap: espacio.m }}>
        {dato("Categoría", nombreCategoria(gasto.categoriaId, opciones.categorias))}
        {dato("Quién pagó", nombrePersona(gasto.pagoUsuarioId, yo, personas))}
        {dato("Para quién", gasto.beneficiarioId ? nombrePersona(gasto.beneficiarioId, yo, personas) : TODA_LA_CASA)}
        {dato("Fecha", textoFechaGasto(gasto.fecha, hoy))}
        {gasto.nota ? dato("Nota", gasto.nota) : null}
        {gasto.creadoPor ? dato("Lo registró", nombrePersona(gasto.creadoPor, yo, personas)) : null}
        {(() => {
          const cuenta = gasto.cuentaId ? opciones.cuentas.find((c) => c.id === gasto.cuentaId) : undefined;
          return cuenta ? (
            <Pressable accessibilityRole="link" onPress={() => router.push(`/finanzas/cuentas/${cuenta.id}` as Href)}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
              <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>Cuenta</Text>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.marcaTexto, textDecorationLine: "underline" }}>{textoPagadoDesde(cuenta)}</Text>
            </Pressable>
          ) : null;
        })()}
        {compra ? (
          <Pressable accessibilityRole="link" accessibilityLabel={`Compra: ${textoDeLaLista(compra.nombreLista, compra.cantidad)}`}
            onPress={() => router.push(`/listas/${compra.listaId}` as Href)} style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
            <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>Compra</Text>
            <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.marcaTexto, textDecorationLine: "underline" }}>
              {textoDeLaLista(compra.nombreLista, compra.cantidad)}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {partes.length > 1 ? (
        <View style={{ gap: espacio.s }}>
          <Text accessibilityRole="header" style={{ fontFamily: fuente.negrita, fontSize: 20, color: colores.tinta }}>Cómo se dividió</Text>
          {detallePartes({ partes, pagoId: gasto.pagoUsuarioId, yo, personas }).map((p) => (
            <View key={p.usuarioId} accessible accessibilityLabel={`${p.nombre}, ${p.monto}. ${p.nota}`}
              style={{ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 56, paddingHorizontal: espacio.m,
                borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{p.nombre}</Text>
                <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>{p.nota}</Text>
              </View>
              <Text style={{ fontFamily: fuente.seminegrita, fontSize: 17, color: colores.tinta }}>{p.monto}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <AvisoError mensaje={errorAccion} />
      {puedeEditarGasto(rol) ? (
        <View style={{ gap: espacio.s }}>
          <Boton texto="Editar" alPresionar={() => setEditando(gasto)} />
          <Boton texto="Borrar" variante="secundario" deshabilitado={borrando} alPresionar={confirmarBorrar} />
        </View>
      ) : (
        <Text style={{ fontFamily: fuente.normal, fontSize: 15, lineHeight: 22, color: colores.secundario }}>
          Si algo está mal, pídele a un adulto que lo corrija.
        </Text>
      )}
    </Pantalla>
  );
}
