import { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams, type Href } from "expo-router";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  actualizarLista, agregarArticulo, borrarArticulo, borrarLista, editarArticulo, escucharLista, listarArticulos, marcarArticulo,
  obtenerLista, ordenarArticulos, personasDeLaFamilia, type Articulo, type Lista, type Persona,
} from "@kasa/compartido/datos";
import {
  AVISO_COMPRA_REGISTRADA, compraPendiente, leerPrecioYCantidad, llevaPrecio, nombreTipoLista, puedeRegistrarCompra, totalTachados, validarArticulo,
  type ErroresPrecio,
} from "@kasa/compartido/dominio";
import { dinero, formatear } from "@kasa/compartido/dinero";
import { AvisoError, Pantalla } from "../../../../../componentes/Pantalla";
import { Campo } from "../../../../../componentes/Campo";
import { Boton } from "../../../../../componentes/Boton";
import { BannerError, EstadoVacio, Esqueleto } from "../../../../../componentes/Estados";
import { supabase } from "../../../../../datos/supabase";
import { useSesion } from "../../../../../datos/sesion";
import { useFamilia } from "../../../../../datos/familia";
import { tomarCompraRegistrada } from "../../../../../secciones/listas/compra";
import { FilaArticulo } from "../../../../../secciones/listas/FilaArticulo";
import { FormularioLista } from "../../../../../secciones/listas/FormularioLista";
import { useTema, familia as fuente } from "../../../../../tema";

/** Pone o reemplaza un artículo y deja el orden de siempre (pendientes primero). */
const conArticulo = (lista: Articulo[], a: Articulo) => ordenarArticulos([...lista.filter((x) => x.id !== a.id), a]);

/** Una lista: agregar, marcar (con quién lo marcó), editar y borrar artículos, en vivo para todos. */
export default function VerLista() {
  const { colores } = useTema();
  const { id, creada } = useLocalSearchParams<{ id: string; creada?: string }>();
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  const yo = sesion?.user.id;
  const familiaId = familia?.id;

  const [lista, setLista] = useState<Lista | null | undefined>(undefined);
  const [articulos, setArticulos] = useState<Articulo[] | null>(null);
  const [personas, setPersonas] = useState<Map<string, Persona>>(new Map());
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrada, setBorrada] = useState(false);
  // Al volver de registrar la compra (SPEC 09): el gasto, para Ver gasto.
  const [compraRegistrada, setCompraRegistrada] = useState<string | null>(null);
  useFocusEffect(useCallback(() => {
    const g = tomarCompraRegistrada();
    if (g) setCompraRegistrada(g);
  }, []));
  const [opciones, setOpciones] = useState(false);

  const [texto, setTexto] = useState("");
  const [precio, setPrecio] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [errores, setErrores] = useState<ErroresPrecio & { texto?: string | null }>({});
  const [agregando, setAgregando] = useState(false);

  const cargar = useCallback(async () => {
    if (!id) return;
    try {
      const [l, a] = await Promise.all([obtenerLista(supabase, id), listarArticulos(supabase, id)]);
      setLista(l);
      setArticulos(a);
      setErrorCarga(null);
    } catch (e) {
      setErrorCarga((e as Error).message);
    }
  }, [id]);

  useEffect(() => {
    if (!familiaId) return;
    personasDeLaFamilia(supabase, familiaId).then(setPersonas, () => {});
  }, [familiaId]);

  // Primera lectura y cambios en vivo (RF-21). Al reconectar vuelve a leer lo que se perdió.
  useEffect(() => {
    if (!id) return;
    void cargar();
    return escucharLista(supabase, id, (c) => {
      if (c.tabla === "lista") {
        if (c.tipo === "DELETE") setBorrada(true);
        else setLista(c.lista);
      } else if (c.tipo === "DELETE") {
        setArticulos((prev) => prev?.filter((a) => a.id !== c.id) ?? prev);
      } else {
        setArticulos((prev) => (prev ? conArticulo(prev, c.articulo) : prev));
      }
    }, () => void cargar());
  }, [id, cargar]);

  if (errorCarga && lista === undefined) {
    return (
      <Pantalla titulo="Lista" enPestana>
        <BannerError mensaje={errorCarga} alReintentar={() => void cargar()} />
      </Pantalla>
    );
  }
  if (lista === undefined || articulos === null) {
    return <Pantalla titulo="" enPestana><Esqueleto etiqueta="Cargando la lista" /></Pantalla>;
  }
  if (lista === null || borrada) {
    return (
      <Pantalla titulo="Lista" enPestana>
        <EstadoVacio icono="listas" titulo="Esta lista ya no existe" texto="Alguien la borró o ya no la puedes ver."
          accion={{ texto: "Volver a Listas", alPresionar: () => router.navigate("/listas") }} />
      </Pantalla>
    );
  }

  const conPrecio = llevaPrecio(lista.tipo);
  const esDuenio = lista.duenioId === yo;
  const total = totalTachados(articulos);
  const compra = familia && puedeRegistrarCompra(familia.rol, lista) ? compraPendiente(articulos) : null;

  async function agregar() {
    const errorTexto = validarArticulo(texto);
    const r = conPrecio ? leerPrecioYCantidad(precio, cantidad) : { valores: {} };
    if (errorTexto || "error" in r) return setErrores({ texto: errorTexto, ...("error" in r ? r.error : {}) });
    setErrores({});
    setAgregando(true);
    try {
      const nuevo = await agregarArticulo(supabase, id, { texto, ...r.valores });
      setArticulos((prev) => conArticulo(prev ?? [], nuevo));
      setTexto("");
      setPrecio("");
      setCantidad("");
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAgregando(false);
    }
  }

  async function marcar(a: Articulo, hecho: boolean) {
    // Se tacha al instante; si la base lo rechaza, regresa como estaba.
    setArticulos((prev) => (prev ? conArticulo(prev, { ...a, hecho, hechoPor: hecho ? yo ?? null : null }) : prev));
    try {
      const guardado = await marcarArticulo(supabase, a.id, hecho);
      setArticulos((prev) => (prev ? conArticulo(prev, guardado) : prev));
      setError(null);
    } catch (e) {
      setArticulos((prev) => (prev ? conArticulo(prev, a) : prev));
      setError((e as Error).message);
    }
  }

  function confirmarBorrarLista() {
    Alert.alert(`¿Borrar "${lista!.nombre}"?`, "Se borra con todo lo que tiene, para todos.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Borrar", style: "destructive", onPress: async () => {
        try {
          await borrarLista(supabase, lista!.id);
          router.navigate("/listas");
        } catch (e) {
          setError((e as Error).message);
        }
      } },
    ]);
  }

  return (
    <Pantalla enPestana titulo={lista.nombre}
      subtitulo={`${nombreTipoLista[lista.tipo]}. ${lista.visibilidad === "familiar" ? "De la familia: todos la ven y la editan." : "Personal: solo la ves tú."}`}>
      {creada === "1" ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: fuente.medio, fontSize: 16, color: colores.marcaTexto }}>Lista creada.</Text>
      ) : null}

      <View style={{ gap: espacio.m, padding: espacio.l, borderRadius: radio.tarjeta, backgroundColor: colores.superficie }}>
        <AvisoError mensaje={error} />
        <Campo etiqueta="Agregar a la lista" value={texto} onChangeText={setTexto} error={errores.texto} maxLength={200}
          placeholder={conPrecio ? "Por ejemplo, leche" : "Por ejemplo, sacar la basura"} returnKeyType="done"
          onSubmitEditing={() => void agregar()} submitBehavior="submit" />
        {conPrecio ? (
          <View style={{ flexDirection: "row", gap: espacio.m }}>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Precio (opcional)" keyboardType="decimal-pad" value={precio} onChangeText={setPrecio} error={errores.precio} placeholder="$0.00" />
            </View>
            <View style={{ flex: 1 }}>
              <Campo etiqueta="Cantidad (opcional)" keyboardType="decimal-pad" value={cantidad} onChangeText={setCantidad} error={errores.cantidad} placeholder="1" />
            </View>
          </View>
        ) : null}
        <Boton texto="Agregar" alPresionar={agregar} cargando={agregando} />
      </View>

      {compraRegistrada ? (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: espacio.m,
          backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, paddingLeft: 18, paddingRight: espacio.s }}>
          <Text style={{ flex: 1, fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{AVISO_COMPRA_REGISTRADA}</Text>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/finanzas/${compraRegistrada}` as Href)} hitSlop={8}
            style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
            <Text style={{ fontFamily: fuente.negrita, fontSize: 15, color: colores.fondo, textDecorationLine: "underline" }}>Ver gasto</Text>
          </Pressable>
        </View>
      ) : null}
      {conPrecio ? (
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={`Total de lo tachado: ${formatear(dinero(total))}`}
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", padding: espacio.l,
            borderRadius: radio.control, backgroundColor: colores.azulClaro }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.tinta }}>Total de lo tachado</Text>
          <Text style={{ fontFamily: fuente.negrita, fontSize: 24, color: colores.marcaTexto }}>{formatear(dinero(total))}</Text>
        </View>
      ) : null}
      {compra ? <Boton texto="Registrar como gasto" alPresionar={() => router.push(`/listas/${lista.id}/gasto` as Href)} /> : null}

      {articulos.length === 0 ? (
        <EstadoVacio icono="listas" titulo="La lista está vacía" texto="Escribe arriba lo primero que haga falta." />
      ) : (
        <View style={{ gap: espacio.s }}>
          {articulos.map((a) => (
            <FilaArticulo key={a.id} articulo={a} conPrecio={conPrecio} personas={personas}
              alMarcar={(h) => void marcar(a, h)}
              alGuardar={async (c) => {
                const guardado = await editarArticulo(supabase, a.id, c);
                setArticulos((prev) => (prev ? conArticulo(prev, guardado) : prev));
              }}
              alBorrar={async () => {
                await borrarArticulo(supabase, a.id);
                setArticulos((prev) => prev?.filter((x) => x.id !== a.id) ?? prev);
              }} />
          ))}
        </View>
      )}

      <View style={{ gap: espacio.l, borderTopWidth: 1, borderTopColor: colores.borde, paddingTop: espacio.l }}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: opciones }} onPress={() => setOpciones(!opciones)}
          style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.marcaTexto }}>
            {opciones ? "Ocultar opciones de la lista" : "Cambiar o borrar la lista"}
          </Text>
        </Pressable>
        {opciones ? (
          <>
            <FormularioLista key={lista.id} textoBoton="Guardar cambios" cambiaVisibilidad={esDuenio}
              inicial={{ nombre: lista.nombre, tipo: lista.tipo, visibilidad: lista.visibilidad }}
              alGuardar={async (d) => {
                await actualizarLista(supabase, lista.id, familiaId!, esDuenio ? d : { nombre: d.nombre, tipo: d.tipo });
                const l = await obtenerLista(supabase, lista.id);
                if (l) setLista(l);
                setOpciones(false);
              }} />
            {!esDuenio && lista.visibilidad === "familiar" ? (
              <Text style={{ fontFamily: fuente.normal, fontSize: 14, color: colores.secundario }}>Solo quien la creó puede volverla personal.</Text>
            ) : null}
            <Boton texto="Borrar lista" variante="secundario" alPresionar={confirmarBorrarLista} />
          </>
        ) : null}
      </View>
    </Pantalla>
  );
}
