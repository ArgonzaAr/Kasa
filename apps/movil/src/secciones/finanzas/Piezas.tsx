import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { dinero, formatear } from "@kasa/compartido/dinero";
import {
  barraDeCategorias, detalleGasto, hayFiltros, iconoCategoria, nombreCategoria, opcionesFiltro, SIN_FILTROS, sumarGastos, textoDividido, totalesPorCategoria,
  type Categoria, type FiltroGastos, type Gasto,
} from "@kasa/compartido/dominio";
import type { Persona } from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { HojaInferior } from "../../componentes/HojaInferior";
import { Icono } from "../../componentes/Icono";
import { Enlace } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { CampoElegir } from "../calendario/Piezas";

/** Un gasto en la lista del mes: categoría, quién pagó, para quién, nota y monto. Igual que en web. */
export function FilaGasto({ gasto, yo, categorias, personas, alPresionar }:
  { gasto: Gasto; yo: string; categorias: Categoria[]; personas: Map<string, Persona>; alPresionar: () => void }) {
  const { colores } = useTema();
  const categoria = nombreCategoria(gasto.categoriaId, categorias);
  const monto = formatear(dinero(gasto.montoCentavos, gasto.moneda));
  const detalle = [detalleGasto(gasto, yo, personas), (gasto.participantes ?? 0) > 1 ? textoDividido(gasto.participantes ?? 0) : null]
    .filter(Boolean).join(". ");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[categoria, monto, detalle].filter(Boolean).join(". ")} onPress={alPresionar}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingVertical: 10, paddingHorizontal: espacio.m,
        borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
      <Icono nombre={iconoCategoria(categorias.find((c) => c.id === gasto.categoriaId)?.icono)} color={colores.marcaTexto} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{categoria}</Text>
        {detalle ? <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{detalle}</Text> : null}
      </View>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{monto}</Text>
    </Pressable>
  );
}

/**
 * La cifra grande del mes (SPEC 20): la suma de los gastos que se ven y, para los adultos, una
 * barra con un tramo por categoría y su leyenda. La barra repite lo que ya dice la leyenda. Igual que en web.
 */
export function ResumenMes({ etiqueta, gastos, categorias, conCategorias }:
  { etiqueta: string; gastos: Gasto[]; categorias: Categoria[]; conCategorias: boolean }) {
  const { colores } = useTema();
  const total = sumarGastos(gastos);
  const tramos = conCategorias ? barraDeCategorias(totalesPorCategoria(gastos, categorias)) : [];
  // De la categoría de más gasto a "Otras"; siempre van con su nombre en la leyenda.
  const tonos = [colores.tinta, colores.marca, colores.azulMedio, colores.secundario, colores.borde];
  return (
    <View style={{ gap: espacio.xl, paddingVertical: 24, paddingHorizontal: espacio.xl, borderRadius: radio.seccionGrande, backgroundColor: colores.superficie }}>
      <View accessible style={{ gap: espacio.xs }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.secundario }}>{etiqueta}</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: familia.negrita, fontSize: 52, letterSpacing: -2, color: colores.tinta }}>
          {formatear(dinero(total))}
        </Text>
        <Text style={{ fontFamily: familia.normal, fontSize: 17, color: colores.secundario }}>{gastos.length === 1 ? "1 gasto" : `${gastos.length} gastos`}</Text>
      </View>
      {tramos.length ? (
        <View style={{ gap: espacio.m }}>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
            style={{ flexDirection: "row", gap: 3, height: 20, borderRadius: 10, overflow: "hidden" }}>
            {tramos.map((t, i) => <View key={t.id} style={{ width: `${t.porcentaje}%`, minWidth: 4, backgroundColor: tonos[i] }} />)}
          </View>
          {tramos.map((t, i) => (
            <View key={t.id} accessible accessibilityLabel={`${t.nombre}: ${formatear(dinero(t.centavos))}`}
              style={{ flexDirection: "row", alignItems: "center", gap: espacio.s }}>
              <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: tonos[i] }} />
              <Icono nombre={t.icono} color={colores.tinta} tamano={18} />
              <Text style={{ flex: 1, fontFamily: familia.normal, fontSize: 16, color: colores.tinta }}>{t.nombre}</Text>
              <Text style={{ fontFamily: familia.negrita, fontSize: 16, color: colores.tinta }}>{formatear(dinero(t.centavos))}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Chips de un filtro. El activo lleva ✓ y se anuncia como seleccionado, no solo con color. */
function Chips({ etiqueta, opciones, valor, alCambiar }:
  { etiqueta: string; opciones: { id: string; nombre: string }[]; valor: string | null; alCambiar: (id: string | null) => void }) {
  const { colores } = useTema();
  if (!opciones.length) return null;
  return (
    <View style={{ gap: espacio.s }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>{etiqueta}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.s }}>
        {opciones.map((o) => {
          const activo = o.id === valor;
          return (
            <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${o.nombre}`} accessibilityState={{ selected: activo }}
              onPress={() => alCambiar(activo ? null : o.id)}
              style={{ minHeight: tamano.toqueMinimo, minWidth: tamano.toqueMinimo, justifyContent: "center", paddingHorizontal: espacio.l, borderRadius: radio.completo, borderWidth: 1.5,
                borderColor: activo ? colores.marcaTexto : colores.borde, backgroundColor: activo ? colores.azulClaro : colores.fondo }}>
              <Text style={{ fontFamily: activo ? familia.seminegrita : familia.normal, fontSize: 16, color: activo ? colores.marcaTexto : colores.tinta }}>
                {activo ? "✓ " : ""}{o.nombre}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function FiltrosGastos({ gastos, categorias, filtro, alCambiar, nombrar }: {
  gastos: Gasto[]; categorias: Categoria[]; filtro: FiltroGastos; alCambiar: (f: FiltroGastos) => void; nombrar: (id: string) => string;
}) {
  const opciones = opcionesFiltro({ gastos, categorias, filtro, nombrar });
  return (
    <View style={{ gap: espacio.l }}>
      <Chips etiqueta="Categoría" opciones={opciones.categorias} valor={filtro.categoriaId} alCambiar={(categoriaId) => alCambiar({ ...filtro, categoriaId })} />
      <Chips etiqueta="Quién pagó" opciones={opciones.pagaron} valor={filtro.pagoUsuarioId} alCambiar={(pagoUsuarioId) => alCambiar({ ...filtro, pagoUsuarioId })} />
      {hayFiltros(filtro) ? <View style={{ alignSelf: "flex-start" }}><Enlace texto="Quitar filtros" alPresionar={() => alCambiar(SIN_FILTROS)} /></View> : null}
    </View>
  );
}

/** Campo que abre una hoja para elegir una opción. */
export function Elegir({ etiqueta, valor, opciones, alCambiar, ayuda }:
  { etiqueta: string; valor: string; opciones: { valor: string; texto: string }[]; alCambiar: (v: string) => void; ayuda?: string }) {
  const { colores } = useTema();
  const [abierta, setAbierta] = useState(false);
  return (
    <View style={{ gap: espacio.xs }}>
      {/* En fila: CampoElegir reparte el ancho con flexBasis, que en columna sería altura. */}
      <View style={{ flexDirection: "row" }}>
        <CampoElegir etiqueta={etiqueta} valor={opciones.find((o) => o.valor === valor)?.texto ?? ""} vacio="Sin elegir" alPresionar={() => setAbierta(true)} />
      </View>
      {ayuda ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{ayuda}</Text> : null}
      <HojaInferior abierta={abierta} alCerrar={() => setAbierta(false)} titulo={etiqueta}>
        <ScrollView style={{ maxHeight: 420 }}>
          <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
            {opciones.map((o) => {
              const activo = o.valor === valor;
              return (
                <Pressable key={o.valor} accessibilityRole="radio" accessibilityState={{ checked: activo }}
                  onPress={() => {
                    alCambiar(o.valor);
                    setAbierta(false);
                  }}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 52,
                    paddingHorizontal: espacio.m, borderRadius: radio.control, backgroundColor: pressed || activo ? colores.azulClaro : "transparent" })}>
                  <Text style={{ flex: 1, fontFamily: activo ? familia.seminegrita : familia.normal, fontSize: 17, color: activo ? colores.marcaTexto : colores.tinta }}>{o.texto}</Text>
                  {activo ? <Text style={{ fontFamily: familia.negrita, fontSize: 18, color: colores.marcaTexto }}>✓</Text> : null}
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </HojaInferior>
    </View>
  );
}
