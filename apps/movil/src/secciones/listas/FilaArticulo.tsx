import { useState } from "react";
import { router, type Href } from "expo-router";
import { Alert, Pressable, Text, View } from "react-native";
import { espacio, radio, tamano, coloresIntegrante, textoSobreIntegrante } from "@kasa/compartido/tokens";
import { cantidadATexto, leerPrecioYCantidad, precioATexto, textoPrecio, TEXTO_EN_UN_GASTO, validarArticulo, type ErroresPrecio } from "@kasa/compartido/dominio";
import type { Articulo, DatosArticulo, Persona } from "@kasa/compartido/datos";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { AvisoError } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";

/**
 * Artículo de una lista: casilla para marcarlo (se tacha y dice quién lo marcó, RF-20),
 * precio en Compras y Editar para cambiar el texto o borrarlo.
 */
export function FilaArticulo({ articulo: a, conPrecio, personas, alMarcar, alGuardar, alBorrar }: {
  articulo: Articulo;
  conPrecio: boolean;
  personas: Map<string, Persona>;
  alMarcar: (hecho: boolean) => void;
  alGuardar: (cambios: Partial<DatosArticulo>) => Promise<void>;
  alBorrar: () => Promise<void>;
}) {
  const { colores } = useTema();
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(a.texto);
  const [precio, setPrecio] = useState(precioATexto(a.precioCentavos));
  const [cantidad, setCantidad] = useState(a.cantidad == null ? "" : cantidadATexto(a.cantidad));
  const [errores, setErrores] = useState<ErroresPrecio & { texto?: string | null; general?: string }>({});
  const [cargando, setCargando] = useState(false);

  const quien = a.hecho ? a.hechoPor : a.agregadoPor;
  const persona = quien ? personas.get(quien) : undefined;
  const nombre = persona?.nombre ?? (quien ? "alguien que ya no está" : null);
  // Ya se registró como gasto (SPEC 09): no se desmarca ni cambia de precio; lo impide la base.
  const ligado = a.gastoId !== null;
  const detalle = [conPrecio ? textoPrecio(a) : null, nombre ? `${a.hecho ? "Lo marcó" : "Lo agregó"} ${nombre}` : null, ligado ? TEXTO_EN_UN_GASTO : null]
    .filter(Boolean).join(". ");

  function abrir() {
    setTexto(a.texto);
    setPrecio(precioATexto(a.precioCentavos));
    setCantidad(a.cantidad == null ? "" : cantidadATexto(a.cantidad));
    setErrores({});
    setEditando(true);
  }

  async function hacer(accion: () => Promise<void>) {
    setCargando(true);
    try {
      await accion();
      setEditando(false);
    } catch (e) {
      setErrores({ general: (e as Error).message });
    } finally {
      setCargando(false);
    }
  }

  async function guardar() {
    const errorTexto = validarArticulo(texto);
    let cambios: Partial<DatosArticulo> = { texto };
    if (conPrecio && !ligado) {
      const r = leerPrecioYCantidad(precio, cantidad);
      if ("error" in r) return setErrores({ texto: errorTexto, ...r.error });
      cambios = { ...cambios, ...r.valores };
    }
    if (errorTexto) return setErrores({ texto: errorTexto });
    await hacer(() => alGuardar(cambios));
  }

  function confirmarBorrar() {
    Alert.alert(`¿Borrar "${a.texto}"?`, "Se quita de la lista para todos.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: () => void hacer(alBorrar) },
    ]);
  }

  if (editando) {
    return (
      <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, borderWidth: 1.5, borderColor: colores.borde }}>
        <AvisoError mensaje={errores.general ?? null} />
        <Campo etiqueta="Artículo" value={texto} onChangeText={setTexto} error={errores.texto} maxLength={200} autoFocus />
        {ligado ? (
          <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>Ya está en un gasto: su precio no cambia.</Text>
        ) : null}
        {conPrecio && !ligado ? (
          <View style={{ flexDirection: "row", gap: espacio.m }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Precio" keyboardType="decimal-pad" value={precio} onChangeText={setPrecio} error={errores.precio} placeholder="$0.00" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Cantidad" keyboardType="decimal-pad" value={cantidad} onChangeText={setCantidad} error={errores.cantidad} placeholder="1" />
            </View>
          </View>
        ) : null}
        <Boton texto="Guardar" alPresionar={guardar} cargando={cargando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={() => setEditando(false)} deshabilitado={cargando} />
        <Pressable accessibilityRole="button" onPress={confirmarBorrar} disabled={cargando}
          style={{ minHeight: tamano.toqueMinimo, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.error }}>Borrar artículo</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: espacio.s, minHeight: 56, paddingLeft: espacio.m, paddingRight: espacio.xs,
      borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: a.hecho, disabled: ligado }} accessibilityLabel={a.texto}
        accessibilityHint={detalle || undefined} disabled={ligado} onPress={() => alMarcar(!a.hecho)}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 48, paddingVertical: espacio.xs }}>
        <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center",
          borderColor: a.hecho ? colores.marca : colores.secundario, backgroundColor: a.hecho ? colores.marca : "transparent" }}>
          {a.hecho ? <Text style={{ color: colores.sobreMarca, fontFamily: familia.negrita, fontSize: 16 }}>✓</Text> : null}
        </View>
        <View style={{ flex: 1 }}>
          {/* Hecho: tachado y en gris, no solo color. */}
          <Text style={{ fontFamily: familia.medio, fontSize: 17, color: a.hecho ? colores.secundario : colores.tinta,
            textDecorationLine: a.hecho ? "line-through" : "none" }}>{a.texto}</Text>
          {detalle ? <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text> : null}
        </View>
      </Pressable>
      {persona ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
          style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
            backgroundColor: persona.color ? coloresIntegrante[persona.color].hex : colores.secundario }}>
          <Text style={{ color: textoSobreIntegrante, fontFamily: familia.negrita, fontSize: 13 }}>{(persona.nombre.trim()[0] ?? "?").toUpperCase()}</Text>
        </View>
      ) : null}
      {ligado ? (
        <Pressable accessibilityRole="link" accessibilityLabel={`${TEXTO_EN_UN_GASTO}: ver el gasto de ${a.texto}`}
          onPress={() => router.push(`/finanzas/${a.gastoId}` as Href)}
          style={({ pressed }) => ({ minHeight: tamano.toqueMinimo, paddingHorizontal: espacio.s, borderRadius: radio.control, borderWidth: 1,
            borderColor: colores.borde, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
          <Text style={{ fontFamily: familia.seminegrita, fontSize: 14, color: colores.marcaTexto }}>{TEXTO_EN_UN_GASTO}</Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${a.texto}`} onPress={abrir}
        style={({ pressed }) => ({ minWidth: tamano.toqueMinimo, minHeight: tamano.toqueMinimo, paddingHorizontal: espacio.m, borderRadius: radio.control,
          alignItems: "center", justifyContent: "center", backgroundColor: pressed ? colores.azulClaro : "transparent" })}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>Editar</Text>
      </Pressable>
    </View>
  );
}
