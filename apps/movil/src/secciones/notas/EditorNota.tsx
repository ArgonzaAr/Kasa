import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { espacio, radio, tamano } from "@kasa/compartido/tokens";
import {
  LIMITES_NOTA,
  ayudaVisibilidad,
  cambiarTipo,
  nombreVisibilidadNota,
  nuevoIdCasilla,
  validarBorrador,
  type BorradorNota,
  type Casilla,
  type TipoNota,
  type Visibilidad,
} from "@kasa/compartido/dominio";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { Segmentado } from "../../componentes/Opciones";
import { AvisoError } from "../../componentes/Pantalla";
import { Icono } from "../../componentes/Icono";
import { useTema, familia } from "../../tema";
import { Casillero } from "./Piezas";

interface Props {
  inicial: BorradorNota;
  puedeCambiarVisibilidad: boolean;
  textoGuardar: string;
  alGuardar: (b: BorradorNota) => Promise<void>;
  alCancelar: () => void;
  aviso?: ReactNode;
}

/**
 * Formulario de una nota (nueva o editada): título, texto o casillas, Familiar o
 * Personal y fijar. Si guardar falla, lo escrito se queda. Igual que en web.
 */
export function EditorNota({ inicial, puedeCambiarVisibilidad, textoGuardar, alGuardar, alCancelar, aviso }: Props) {
  const { colores } = useTema();
  const [b, setB] = useState<BorradorNota>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const entradas = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});

  const cambiar = (c: Partial<BorradorNota>) => setB((x) => ({ ...x, ...c }));
  const casillas = b.contenido.tipo === "casillas" ? b.contenido.casillas : [];
  const ponerCasillas = (cs: Casilla[]) => cambiar({ contenido: { tipo: "casillas", casillas: cs } });

  function agregarCasilla(despuesDe = casillas.length - 1) {
    if (casillas.length >= LIMITES_NOTA.casillas) return;
    const nueva = { id: nuevoIdCasilla(), texto: "", hecha: false };
    const nuevas = [...casillas];
    nuevas.splice(despuesDe + 1, 0, nueva);
    ponerCasillas(nuevas);
    setTimeout(() => entradas.current[nueva.id]?.focus(), 50);
  }

  async function guardar() {
    const problema = validarBorrador(b);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(b);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  const estiloEntrada = { borderRadius: radio.control, borderWidth: 1.5, borderColor: colores.borde, backgroundColor: colores.superficie,
    paddingHorizontal: espacio.l, fontFamily: familia.normal, fontSize: 17, color: colores.tinta } as const;
  const etiqueta = (t: string) => <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>{t}</Text>;

  return (
    <View style={{ gap: espacio.l }}>
      {aviso}
      <Campo etiqueta="Título" value={b.titulo} maxLength={LIMITES_NOTA.titulo} placeholder="Por ejemplo: Clave del wifi"
        onChangeText={(titulo) => cambiar({ titulo })} />

      <View style={{ gap: espacio.xs }}>
        {etiqueta("Tipo de nota")}
        <Segmentado<TipoNota> etiqueta="Tipo de nota" valor={b.contenido.tipo}
          opciones={[{ valor: "texto", texto: "Texto" }, { valor: "casillas", texto: "Casillas" }]}
          alCambiar={(t) => {
            const contenido = cambiarTipo(b.contenido, t);
            cambiar({ contenido: contenido.tipo === "casillas" && contenido.casillas.length === 0
              ? { tipo: "casillas", casillas: [{ id: nuevoIdCasilla(), texto: "", hecha: false }] } : contenido });
          }} />
      </View>

      {b.contenido.tipo === "texto" ? (
        <View style={{ gap: espacio.xs }}>
          {etiqueta("Nota")}
          <TextInput accessibilityLabel="Nota" multiline value={b.contenido.texto} maxLength={LIMITES_NOTA.texto}
            placeholder="Escribe aquí" placeholderTextColor={colores.secundario} textAlignVertical="top"
            onChangeText={(texto) => cambiar({ contenido: { tipo: "texto", texto } })}
            style={[estiloEntrada, { minHeight: 180, paddingTop: espacio.m, paddingBottom: espacio.m, lineHeight: 24 }]} />
        </View>
      ) : (
        <View style={{ gap: espacio.s }}>
          {etiqueta("Casillas")}
          {casillas.map((c, i) => (
            <View key={c.id} style={{ flexDirection: "row", alignItems: "center", gap: espacio.xs }}>
              <Casillero marcada={c.hecha} etiqueta={`Hecha: ${c.texto || `casilla ${i + 1}`}`}
                alCambiar={(hecha) => ponerCasillas(casillas.map((x) => (x.id === c.id ? { ...x, hecha } : x)))} />
              <TextInput ref={(r) => { entradas.current[c.id] = r; }} accessibilityLabel={`Casilla ${i + 1}`} value={c.texto}
                maxLength={LIMITES_NOTA.casilla} placeholder="Algo por hacer o comprar" placeholderTextColor={colores.secundario}
                returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => agregarCasilla(i)}
                onChangeText={(texto) => ponerCasillas(casillas.map((x) => (x.id === c.id ? { ...x, texto } : x)))}
                style={[estiloEntrada, { flex: 1, minHeight: tamano.toqueMinimo + 4 }]} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Quitar casilla ${i + 1}`} hitSlop={4}
                onPress={() => ponerCasillas(casillas.filter((x) => x.id !== c.id))}
                style={{ width: tamano.toqueMinimo, height: tamano.toqueMinimo, alignItems: "center", justifyContent: "center" }}>
                <Icono nombre="cerrar" color={colores.secundario} tamano={20} />
              </Pressable>
            </View>
          ))}
          {casillas.length < LIMITES_NOTA.casillas ? (
            <Pressable accessibilityRole="button" onPress={() => agregarCasilla()} hitSlop={4}
              style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center", paddingHorizontal: espacio.s }}>
              <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>+ Agregar casilla</Text>
            </Pressable>
          ) : <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>Llegaste al máximo de {LIMITES_NOTA.casillas} casillas.</Text>}
        </View>
      )}

      <View style={{ gap: espacio.xs }}>
        {etiqueta("Quién la ve")}
        {puedeCambiarVisibilidad ? (
          <Segmentado<Visibilidad> etiqueta="Quién la ve" valor={b.visibilidad}
            opciones={[{ valor: "familiar", texto: nombreVisibilidadNota.familiar }, { valor: "personal", texto: nombreVisibilidadNota.personal }]}
            alCambiar={(visibilidad) => cambiar({ visibilidad })} />
        ) : null}
        <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>
          {puedeCambiarVisibilidad ? ayudaVisibilidad[b.visibilidad]
            : `${nombreVisibilidadNota[b.visibilidad]}: ${ayudaVisibilidad[b.visibilidad]} Solo quien la escribió puede cambiarlo.`}
        </Text>
      </View>

      <Casillero marcada={b.fijada} texto="Fijar arriba" alCambiar={(fijada) => cambiar({ fijada })} />

      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}
