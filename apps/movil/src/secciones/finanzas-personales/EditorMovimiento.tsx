import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  CATEGORIAS_PERSONALES, claveDia, conTipo, LARGO_NOTA_MOVIMIENTO, nombreTipoMovimiento, validarMovimiento,
  type BorradorMovimiento, type TipoMovimiento,
} from "@kasa/compartido/dominio";
import { espacio, tamano } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { Segmentado } from "../../componentes/Opciones";
import { AvisoError } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";
import { SelectorMomento } from "../calendario/SelectorMomento";
import { Elegir } from "../finanzas/Piezas";

interface Props {
  inicial: BorradorMovimiento;
  /** Al editar, lo opcional se ve desde el principio. */
  editando?: boolean;
  textoGuardar: string;
  /** `hoy` es el día del dispositivo al guardar. */
  alGuardar: (b: BorradorMovimiento, hoy: string) => Promise<void>;
  alCancelar: () => void;
}

/** Formulario de un movimiento (nuevo o editado). Solo el monto es obligatorio. Si guardar falla, lo escrito se queda. Igual que en web. */
export function EditorMovimiento({ inicial, editando = false, textoGuardar, alGuardar, alCancelar }: Props) {
  const { colores } = useTema();
  const [campos, setCampos] = useState(inicial);
  const [mas, setMas] = useState(editando);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Mientras no se elija otra, la fecha es la de hoy, aunque el formulario lleve abierto desde ayer.
  const [fechaElegida, setFechaElegida] = useState(editando);
  const cambiar = (x: Partial<BorradorMovimiento>) => setCampos((prev) => ({ ...prev, ...x }));
  const hoyAhora = claveDia(new Date());

  async function guardar() {
    const hoy = claveDia(new Date());
    const borrador = fechaElegida ? campos : { ...campos, fecha: hoy };
    const problema = validarMovimiento(borrador, hoy);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(borrador, hoy);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={{ gap: espacio.l }}>
      <Segmentado<TipoMovimiento> etiqueta="Gasto o ingreso" valor={campos.tipo} alCambiar={(tipo) => setCampos((prev) => conTipo(prev, tipo))}
        opciones={(["gasto", "ingreso"] as const).map((t) => ({ valor: t, texto: nombreTipoMovimiento[t] }))} />
      <Campo etiqueta="Monto" keyboardType="decimal-pad" placeholder="0.00" value={campos.monto} onChangeText={(monto) => cambiar({ monto })} />
      <Elegir etiqueta="Categoría" valor={campos.categoria} alCambiar={(categoria) => cambiar({ categoria })}
        opciones={CATEGORIAS_PERSONALES[campos.tipo].map((c) => ({ valor: c.clave, texto: c.nombre }))} />

      <Pressable accessibilityRole="button" accessibilityState={{ expanded: mas }} onPress={() => setMas(!mas)} hitSlop={8}
        style={{ alignSelf: "flex-start", minHeight: tamano.toqueMinimo, justifyContent: "center" }}>
        <Text style={{ fontFamily: familia.seminegrita, fontSize: 16, color: colores.marcaTexto }}>{mas ? "Menos opciones" : "Más opciones"}</Text>
      </Pressable>
      {mas ? (
        <View style={{ gap: espacio.l }}>
          <View style={{ flexDirection: "row" }}>
            <SelectorMomento etiqueta="Fecha" modo="fecha" valor={fechaElegida ? campos.fecha : hoyAhora} sugerido={hoyAhora} maximo={new Date()}
              alCambiar={(fecha) => {
                setFechaElegida(true);
                cambiar({ fecha });
              }} />
          </View>
          <Campo etiqueta="Nota (opcional)" value={campos.nota} maxLength={LARGO_NOTA_MOVIMIENTO} onChangeText={(nota) => cambiar({ nota })} />
        </View>
      ) : null}

      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}
