import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router, type Href } from "expo-router";
import { accionesParaRol, type ClaveAccion } from "@kasa/compartido/navegacion";
import {
  AVISO_NOTA_RAPIDA, HORAS_RAPIDAS, avisoArticuloRapido, avisoEventoRapido, avisoGastoRapido, ayudaGastoRapido, claveDia, diasRapidos,
  esAdulto, eventoRapido, gastoRapidoDeLaCasa, gastoRapidoMio, ordenarListasRapidas, type Categoria, type Rol,
} from "@kasa/compartido/dominio";
import {
  agregarArticulo, crearEvento, crearGasto, crearMovimiento, crearNota, listarCategorias, listarIntegrantes, listarListas, nuevoId,
  ponerParticipantes, type Integrante, type ResumenLista,
} from "@kasa/compartido/datos";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../componentes/Boton";
import { Campo } from "../componentes/Campo";
import { BannerError, Esqueleto } from "../componentes/Estados";
import { HojaInferior } from "../componentes/HojaInferior";
import { Icono } from "../componentes/Icono";
import { Segmentado } from "../componentes/Opciones";
import { AvisoError } from "../componentes/Pantalla";
import { useFamilia } from "../datos/familia";
import { useSesion } from "../datos/sesion";
import { supabase } from "../datos/supabase";
import { useTema, familia } from "../tema";
import { accionesAgregar } from "./acciones";

type Paso = "menu" | "evento" | "lista" | "nota" | "gasto";
const TITULOS: Record<Paso, string> = { menu: "Agregar", evento: "Nuevo evento", lista: "Artículo de lista", nota: "Nueva nota", gasto: "Nuevo gasto" };
const COMPLETO: Record<Exclude<Paso, "menu">, string> = { evento: "/calendario/nuevo", lista: "/listas", nota: "/notas/nueva", gasto: "/finanzas/nuevo" };
interface Datos { categorias: Categoria[]; integrantes: Integrante[]; listas: ResumenLista[] }

/**
 * Hoja del +: el mosaico de Evento, Artículo de lista, Nota y Gasto, que se llenan ahí mismo,
 * y debajo Por pagar (adultos) y Nueva lista (SPEC 15, prototipo). Igual que en web.
 */
export function HojaAgregar({ abierta, alCerrar, alGuardar }: { abierta: boolean; alCerrar: () => void; alGuardar: (aviso: string) => void }) {
  const [paso, setPaso] = useState<Paso>("menu");
  const { sesion } = useSesion();
  const { familia: miFamilia } = useFamilia();
  useEffect(() => {
    if (abierta) setPaso("menu");
  }, [abierta]);
  return (
    <HojaInferior abierta={abierta} alCerrar={alCerrar} titulo={TITULOS[paso]} descripcion={paso === "menu" ? "¿Qué quieres agregar?" : undefined}>
      {sesion && miFamilia ? (
        <Contenido paso={paso} alPaso={setPaso} yo={sesion.user.id} familiaId={miFamilia.id} rol={miFamilia.rol} alCerrar={alCerrar}
          alGuardar={(t) => {
            alCerrar();
            alGuardar(t);
          }} />
      ) : null}
    </HojaInferior>
  );
}

function Contenido({ paso, alPaso, yo, familiaId, rol, alCerrar, alGuardar }:
  { paso: Paso; alPaso: (p: Paso) => void; yo: string; familiaId: string; rol: Rol; alCerrar: () => void; alGuardar: (t: string) => void }) {
  const { colores } = useTema();
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (paso === "menu" || datos) return;
    let vivo = true;
    Promise.all([listarCategorias(supabase, familiaId), listarIntegrantes(supabase, familiaId), listarListas(supabase)])
      .then(([categorias, integrantes, listas]) => vivo && setDatos({ categorias, integrantes, listas }), (e) => vivo && setError((e as Error).message));
    return () => {
      vivo = false;
    };
  }, [paso, datos, familiaId, vuelta]);

  const ir = (ruta: string) => {
    alCerrar();
    router.navigate(ruta as Href);
  };

  if (paso === "menu") {
    const acciones = accionesParaRol(accionesAgregar, esAdulto(rol));
    const estilo: Partial<Record<ClaveAccion, { fondo: string; texto: string }>> = {
      evento: { fondo: colores.marca, texto: colores.sobreMarca },
      lista: { fondo: colores.azulClaro, texto: colores.marcaTexto },
      nota: { fondo: colores.azulClaro, texto: colores.marcaTexto },
      gasto: { fondo: colores.tinta, texto: colores.fondo },
    };
    return (
      <View style={{ gap: espacio.l }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {acciones.filter((a) => a.rapida).map((a) => {
            const e = estilo[a.clave]!;
            return (
              <Pressable key={a.clave} accessibilityRole="button" accessibilityLabel={a.nombre} onPress={() => alPaso(a.clave as Paso)}
                style={({ pressed }) => ({ flexBasis: "47%", flexGrow: 1, height: 104, padding: 16, borderRadius: 20, justifyContent: "space-between",
                  backgroundColor: e.fondo, opacity: pressed ? 0.85 : 1 })}>
                <Icono nombre={a.icono} color={e.texto} tamano={28} />
                <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: e.texto }}>{a.nombre}</Text>
              </Pressable>
            );
          })}
        </View>
        {acciones.filter((a) => !a.rapida).map((a) => (
          <Pressable key={a.clave} accessibilityRole="button" accessibilityLabel={`${a.nombre}, ${a.descripcion}`} onPress={() => ir(a.ruta)}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: espacio.m, minHeight: 64, paddingHorizontal: espacio.m,
              borderRadius: radio.tarjeta, backgroundColor: pressed ? colores.azulClaro : colores.superficie })}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colores.azulClaro, alignItems: "center", justifyContent: "center" }}>
              <Icono nombre={a.icono} color={colores.marcaTexto} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: familia.seminegrita, fontSize: 17, color: colores.tinta }}>{a.nombre}</Text>
              <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{a.descripcion}</Text>
            </View>
            <Icono nombre="siguiente" color={colores.secundario} tamano={20} />
          </Pressable>
        ))}
      </View>
    );
  }
  if (!datos) return error ? <BannerError mensaje={error} alReintentar={() => { setError(null); setVuelta((v) => v + 1); }} /> : <Esqueleto filas={3} etiqueta="Cargando" />;
  const comunes = { yo, familiaId, rol, datos, alGuardar };
  const enlace = (texto: string, alPresionar: () => void) => (
    <Pressable accessibilityRole="button" onPress={alPresionar} hitSlop={6} style={{ minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{texto}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: espacio.m }}>
      {paso === "gasto" ? <GastoRapido {...comunes} /> : paso === "evento" ? <EventoRapido {...comunes} /> : paso === "lista" ? <ArticuloRapido {...comunes} /> : <NotaRapida {...comunes} />}
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {enlace("‹ Otra cosa", () => alPaso("menu"))}
        {enlace("Más opciones", () => ir(COMPLETO[paso]))}
      </View>
    </View>
  );
}

interface PropsForm { yo: string; familiaId: string; rol: Rol; datos: Datos; alGuardar: (t: string) => void }

function Chips({ etiqueta, opciones, activos, alTocar }: { etiqueta: string; opciones: { valor: string; texto: string }[]; activos: string[]; alTocar: (v: string) => void }) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio.xs }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 14, color: colores.tinta }}>{etiqueta}</Text>
      <View accessibilityLabel={etiqueta} style={{ flexDirection: "row", flexWrap: "wrap", gap: espacio.s }}>
        {opciones.map((o) => {
          const activo = activos.includes(o.valor);
          return (
            <Pressable key={o.valor} accessibilityRole="button" accessibilityLabel={`${etiqueta}: ${o.texto}`} accessibilityState={{ selected: activo }}
              onPress={() => alTocar(o.valor)}
              style={{ minHeight: tamano.toqueMinimo, justifyContent: "center", paddingHorizontal: espacio.l, borderRadius: radio.completo, borderWidth: 1.5,
                borderColor: activo ? colores.marca : colores.borde, backgroundColor: activo ? colores.marca : colores.fondo }}>
              <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: activo ? colores.sobreMarca : colores.tinta }}>{activo ? "✓ " : ""}{o.texto}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Formulario({ texto, alEnviar, children }: { texto: string; alEnviar: () => Promise<void>; children: ReactNode }) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <View style={{ gap: espacio.l }}>
      {children}
      <AvisoError mensaje={error} />
      <Boton texto={texto} cargando={guardando} alPresionar={() => void (async () => {
        setGuardando(true);
        setError(null);
        try {
          await alEnviar();
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setGuardando(false);
        }
      })()} />
    </View>
  );
}

function GastoRapido({ yo, familiaId, rol, datos, alGuardar }: PropsForm) {
  const { colores } = useTema();
  const adulto = esAdulto(rol);
  const [id] = useState(nuevoId);
  const [monto, setMonto] = useState("");
  const [enQue, setEnQue] = useState("");
  const [categoriaId, setCategoriaId] = useState(datos.categorias.find((c) => c.nombre === "Otros")?.id ?? datos.categorias[0]?.id ?? "");
  const [de, setDe] = useState<"casa" | "mio">("casa");
  const [pagoId, setPagoId] = useState(yo);
  return (
    <Formulario texto="Guardar gasto" alEnviar={async () => {
      const hoy = claveDia(new Date());
      if (de === "mio") {
        await crearMovimiento(supabase, { id, usuarioId: yo, hoy, borrador: gastoRapidoMio({ hoy, monto, enQue, categoria: datos.categorias.find((c) => c.id === categoriaId) }) });
      } else {
        await crearGasto(supabase, { id, familiaId, hoy, borrador: gastoRapidoDeLaCasa({ yo, rol, categorias: datos.categorias, hoy, monto, enQue, categoriaId: categoriaId || null, pagoId }) });
      }
      alGuardar(avisoGastoRapido(monto));
    }}>
      <View style={{ gap: espacio.xs }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 14, color: colores.tinta }}>Cuánto fue</Text>
        <TextInput accessibilityLabel="Cuánto fue" keyboardType="decimal-pad" placeholder="$0.00" placeholderTextColor={colores.secundario} value={monto} onChangeText={setMonto}
          style={{ height: 64, borderRadius: radio.campo, borderWidth: 1.5, borderColor: colores.borde, backgroundColor: colores.superficie, paddingHorizontal: 14,
            fontFamily: familia.negrita, fontSize: 32, color: colores.tinta }} />
      </View>
      <Campo etiqueta="En qué" placeholder="Por ejemplo, Tortillas" maxLength={200} value={enQue} onChangeText={setEnQue} />
      <Chips etiqueta="Categoría" activos={[categoriaId]} alTocar={setCategoriaId} opciones={datos.categorias.map((c) => ({ valor: c.id, texto: c.nombre }))} />
      {adulto ? <Segmentado etiqueta="De quién es" valor={de} alCambiar={setDe} opciones={[{ valor: "casa", texto: "De la casa" }, { valor: "mio", texto: "Mío" }]} /> : null}
      {adulto && de === "casa" ? (
        <Chips etiqueta="Quién pagó" activos={[pagoId]} alTocar={setPagoId}
          opciones={datos.integrantes.filter((i) => esAdulto(i.rol)).map((i) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre }))} />
      ) : null}
      {adulto ? <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{ayudaGastoRapido(de === "mio")}</Text> : null}
    </Formulario>
  );
}

function EventoRapido({ yo, familiaId, datos, alGuardar }: PropsForm) {
  const [titulo, setTitulo] = useState("");
  const dias = diasRapidos(new Date());
  const [dia, setDia] = useState(dias[0]!.clave);
  const [hora, setHora] = useState("todo");
  const [van, setVan] = useState<string[]>([yo]);
  return (
    <Formulario texto="Guardar en el calendario" alEnviar={async () => {
      const { evento } = await crearEvento(supabase, { usuarioId: yo, familiaId, borrador: eventoRapido({ titulo, dia, hora }) });
      await ponerParticipantes(supabase, evento.id, van);
      alGuardar(avisoEventoRapido(dia));
    }}>
      <Campo etiqueta="Qué es" placeholder="Por ejemplo, Cita con el pediatra" value={titulo} onChangeText={setTitulo} />
      <Chips etiqueta="Cuándo" activos={[dia]} alTocar={setDia} opciones={dias.map((d) => ({ valor: d.clave, texto: d.texto }))} />
      <Chips etiqueta="A qué hora" activos={[hora]} alTocar={setHora} opciones={HORAS_RAPIDAS.map((h) => ({ valor: h.clave, texto: h.texto }))} />
      <Chips etiqueta="Quién va" activos={van} alTocar={(v) => setVan((xs) => (xs.includes(v) ? xs.filter((x) => x !== v) : [...xs, v]))}
        opciones={datos.integrantes.map((i) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre }))} />
    </Formulario>
  );
}

function ArticuloRapido({ datos, alGuardar }: PropsForm) {
  const { colores } = useTema();
  const listas = ordenarListasRapidas(datos.listas);
  const [listaId, setListaId] = useState(listas[0]?.id ?? "");
  const [texto, setTexto] = useState("");
  if (listas.length === 0) return <Text style={{ fontFamily: familia.normal, fontSize: 15, color: colores.secundario }}>Todavía no hay listas. Crea una con Nueva lista.</Text>;
  return (
    <Formulario texto="Agregar a la lista" alEnviar={async () => {
      await agregarArticulo(supabase, listaId, { texto });
      alGuardar(avisoArticuloRapido(texto, listas.find((l) => l.id === listaId)?.nombre ?? "la lista"));
    }}>
      <Chips etiqueta="En qué lista" activos={[listaId]} alTocar={setListaId} opciones={listas.map((l) => ({ valor: l.id, texto: l.nombre }))} />
      <Campo etiqueta="Qué falta" placeholder="Por ejemplo, Jamón" maxLength={200} value={texto} onChangeText={setTexto} />
    </Formulario>
  );
}

function NotaRapida({ yo, familiaId, alGuardar }: PropsForm) {
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  return (
    <Formulario texto="Guardar nota" alEnviar={async () => {
      await crearNota(supabase, { duenioId: yo, familiaId, borrador: { titulo, contenido: { tipo: "texto", texto }, visibilidad: "familiar", fijada: false } });
      alGuardar(AVISO_NOTA_RAPIDA);
    }}>
      <Campo etiqueta="Título" placeholder="Por ejemplo, Ideas para el cumpleaños" value={titulo} onChangeText={setTitulo} />
      <Campo etiqueta="Texto" multiline value={texto} onChangeText={setTexto} />
    </Formulario>
  );
}
