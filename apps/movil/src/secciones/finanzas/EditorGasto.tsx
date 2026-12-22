import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { espacio, tamano } from "@kasa/compartido/tokens";
import {
  claveDia, esAdulto, LARGO_NOTA_GASTO, NOMBRE_SIN_CATEGORIA, resumenDivision, TODA_LA_CASA, validarDivision, validarGasto,
  nombreCuenta, type BorradorDivision, type BorradorGasto, type Categoria, type CuentaCompartida, type Rol,
} from "@kasa/compartido/dominio";
import type { Integrante } from "@kasa/compartido/datos";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { AvisoError } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { SelectorMomento } from "../calendario/SelectorMomento";
import { CampoDivision } from "./CampoDivision";
import { Elegir } from "./Piezas";

interface Props {
  inicial: BorradorGasto;
  rol: Rol;
  yo: string;
  categorias: Categoria[];
  integrantes: Integrante[];
  /** Nombre de quien pagó si ya no es una opción (salió de la familia, o es un Menor que lo registró). */
  nombrar: (id: string) => string;
  /** Al editar, lo opcional se ve desde el principio. */
  editando?: boolean;
  textoGuardar: string;
  /** Cómo se divide al abrir (SPEC 08). Sin ella, no se ofrece dividir (un Menor). */
  division?: BorradorDivision;
  /** Las cuentas compartidas (SPEC 10). Sin ellas, o si el borrador no trae cuenta, no se ofrece Desde qué cuenta. */
  cuentas?: CuentaCompartida[];
  /** `hoy` es el día del dispositivo al guardar. */
  alGuardar: (b: BorradorGasto, hoy: string, division?: BorradorDivision) => Promise<void>;
  alCancelar: () => void;
}

/** Formulario de un gasto (nuevo o editado). Solo el monto es obligatorio. Si guardar falla, lo escrito se queda. Igual que en web. */
export function EditorGasto({ inicial, rol, yo, categorias, integrantes, nombrar, editando = false, textoGuardar, division: divisionInicial, cuentas = [], alGuardar, alCancelar }: Props) {
  const { colores } = useTema();
  const [campos, setCampos] = useState(inicial);
  const [division, setDivision] = useState(divisionInicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Mientras no se elija otra, la fecha es la de hoy, aunque el formulario lleve abierto desde ayer.
  const [fechaElegida, setFechaElegida] = useState(editando);
  const cambiar = (x: Partial<BorradorGasto>) => setCampos((prev) => ({ ...prev, ...x }));
  const adulto = esAdulto(rol);

  const opcion = (i: Integrante) => ({ valor: i.id, texto: i.id === yo ? "Yo" : i.nombre });
  const pagan = integrantes.filter((i) => esAdulto(i.rol)).map(opcion);
  if (!pagan.some((o) => o.valor === inicial.pagoUsuarioId)) pagan.push({ valor: inicial.pagoUsuarioId, texto: nombrar(inicial.pagoUsuarioId) });
  const para = [{ valor: "", texto: TODA_LA_CASA }, ...integrantes.map(opcion)];
  const quien = inicial.beneficiarioId;
  if (quien && !para.some((o) => o.valor === quien)) para.push({ valor: quien, texto: nombrar(quien) });
  const menor = integrantes.find((i) => i.id === campos.beneficiarioId && i.rol === "menor");
  // Se divide entre adultos; quien ya estaba en la división y salió de la familia se conserva.
  const dividen = integrantes.filter((i) => esAdulto(i.rol)).map((i) => ({ id: i.id, nombre: i.id === yo ? "Yo" : i.nombre }));
  for (const u of divisionInicial?.usuarios ?? []) if (!dividen.some((p) => p.id === u)) dividen.push({ id: u, nombre: nombrar(u) });
  const nombres = new Map(dividen.map((p) => [p.id, { nombre: p.nombre }]));
  const resumen = division && adulto ? resumenDivision(division, yo, nombres) : null;

  async function guardar() {
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarGasto(borrador, hoy) ?? (division && adulto ? validarDivision(division) : null);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador, hoy, adulto ? division : undefined);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  const fecha = fechaElegida ? campos.fecha : claveDia(new Date());
  return (
    <View style={{ gap: espacio.l }}>
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      <Elegir etiqueta="Categoría" valor={campos.categoriaId ?? ""} alCambiar={(v) => cambiar({ categoriaId: v || null })}
        opciones={[
          ...categorias.map((c) => ({ valor: c.id, texto: c.nombre })),
          ...(inicial.categoriaId ? [] : [{ valor: "", texto: NOMBRE_SIN_CATEGORIA }]),
        ]} />
      {adulto ? <Elegir etiqueta="Quién pagó" valor={campos.pagoUsuarioId} opciones={pagan} alCambiar={(pagoUsuarioId) => cambiar({ pagoUsuarioId })} /> : null}

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: mas }} onPress={() => setMas(!mas)} hitSlop={8}
        style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{mas ? "Menos opciones" : "Más opciones"}</Text>
      </Pressable>
      {/* Lo que se propone dividir se ve sin abrir Más opciones (RF-37). */}
      {resumen && !mas ? (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: familia.normal, fontSize: 15, lineHeight: 22, color: colores.secundario }}>{resumen}</Text>
      ) : null}
      {mas ? (
        <>
          <View style={{ flexDirection: "row" }}>
            <SelectorMomento etiqueta="Fecha" modo="fecha" valor={fecha} sugerido={fecha} maximo={new Date()}
              alCambiar={(elegida) => {
                setFechaElegida(true);
                cambiar({ fecha: elegida });
              }} />
          </View>
          {adulto ? (
            <Elegir etiqueta="Para quién" valor={campos.beneficiarioId ?? ""} opciones={para} alCambiar={(v) => cambiar({ beneficiarioId: v || null })}
              ayuda={menor ? `${menor.nombre} podrá ver este gasto.` : undefined} />
          ) : null}
          {adulto && campos.cuentaId !== undefined && cuentas.length > 0 ? (
            <Elegir etiqueta="Desde qué cuenta" valor={campos.cuentaId ?? ""} alCambiar={(v) => cambiar({ cuentaId: v || null })}
              opciones={[{ valor: "", texto: "Ninguna" }, ...cuentas.map((c) => ({ valor: c.id, texto: nombreCuenta(c) }))]} />
          ) : null}
          {division && adulto ? (
            <CampoDivision valor={division} alCambiar={setDivision} personas={dividen} monto={campos.monto} pagoId={campos.pagoUsuarioId} />
          ) : null}
          <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_GASTO} placeholder="Por ejemplo: Súper de la semana"
            onChangeText={(nota) => cambiar({ nota })} />
        </>
      ) : null}

      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}
