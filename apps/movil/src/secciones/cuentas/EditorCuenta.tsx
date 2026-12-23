import { useState } from "react";
import { View } from "react-native";
import { validarCuenta, type BorradorCuenta } from "@kasa/compartido/dominio";
import { espacio } from "@kasa/compartido/tokens";
import { Boton } from "../../componentes/Boton";
import { Campo } from "../../componentes/Campo";
import { AvisoError } from "../../componentes/Pantalla";

/** Formulario de una cuenta compartida (RF-34). Nunca pide más que los últimos 4 dígitos. Igual que en web. */
export function EditorCuenta({ inicial, textoGuardar, alGuardar, alCancelar }:
  { inicial: BorradorCuenta; textoGuardar: string; alGuardar: (b: BorradorCuenta) => Promise<void>; alCancelar: () => void }) {
  const [campos, setCampos] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const cambiar = (x: Partial<BorradorCuenta>) => setCampos((p) => ({ ...p, ...x }));
  async function guardar() {
    const problema = validarCuenta(campos);
    setError(problema);
    if (problema) return;
    setGuardando(true);
    try {
      await alGuardar(campos);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setGuardando(false);
    }
  }
  return (
    <View style={{ gap: espacio.l }}>
      <Campo etiqueta="Nombre" value={campos.nombre} maxLength={40} placeholder="Por ejemplo: Nómina" onChangeText={(nombre) => cambiar({ nombre })} />
      <Campo etiqueta="Banco (opcional)" value={campos.banco} maxLength={40} onChangeText={(banco) => cambiar({ banco })} />
      <Campo etiqueta="Últimos 4 dígitos (opcional)" value={campos.ultimos4} keyboardType="number-pad" maxLength={4}
        ayuda="Solo los últimos 4. Nunca pongas el número completo ni la CLABE."
        onChangeText={(t) => cambiar({ ultimos4: t.replace(/\D/g, "").slice(0, 4) })} />
      <Campo etiqueta="Saldo inicial" value={campos.saldoInicial} keyboardType="decimal-pad" placeholder="0.00" onChangeText={(saldoInicial) => cambiar({ saldoInicial })} />
      <Campo etiqueta="Meta (opcional)" value={campos.meta} keyboardType="decimal-pad" placeholder="0.00"
        ayuda="Cuánto quieren juntar en esta cuenta, por ejemplo para las vacaciones." onChangeText={(meta) => cambiar({ meta })} />
      <AvisoError mensaje={error} />
      <View style={{ gap: espacio.s }}>
        <Boton texto={textoGuardar} alPresionar={() => void guardar()} cargando={guardando} />
        <Boton texto="Cancelar" variante="secundario" alPresionar={alCancelar} deshabilitado={guardando} />
      </View>
    </View>
  );
}
