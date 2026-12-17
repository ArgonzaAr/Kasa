import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { espacio } from "@kasa/compartido/tokens";
import { TIPOS_LISTA, nombreTipoLista, validarNombreLista, type TipoLista, type Visibilidad } from "@kasa/compartido/dominio";
import type { DatosLista } from "@kasa/compartido/datos";
import { Campo } from "../../componentes/Campo";
import { Boton } from "../../componentes/Boton";
import { Segmentado } from "../../componentes/Opciones";
import { AvisoError } from "../../componentes/Pantalla";
import { useTema, familia } from "../../tema";

function Grupo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda: string; children: ReactNode }) {
  const { colores } = useTema();
  return (
    <View style={{ gap: espacio.xs }}>
      <Text style={{ fontFamily: familia.seminegrita, fontSize: 15, color: colores.tinta }}>{etiqueta}</Text>
      {children}
      <Text style={{ fontFamily: familia.normal, fontSize: 14, color: colores.secundario }}>{ayuda}</Text>
    </View>
  );
}

/**
 * Nombre, tipo y quién la ve. Sirve para crear y para editar. `cambiaVisibilidad` es false
 * cuando quien edita no es el dueño: solo el dueño decide si es Familiar o Personal (RN-05).
 */
export function FormularioLista({ inicial, textoBoton, alGuardar, cambiaVisibilidad = true }:
  { inicial?: DatosLista; textoBoton: string; alGuardar: (d: DatosLista) => Promise<void>; cambiaVisibilidad?: boolean }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [tipo, setTipo] = useState<TipoLista>(inicial?.tipo ?? "compras");
  const [visibilidad, setVisibilidad] = useState<Visibilidad>(inicial?.visibilidad ?? "familiar");
  const [errorNombre, setErrorNombre] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function guardar() {
    const e = validarNombreLista(nombre);
    setErrorNombre(e);
    if (e) return;
    setCargando(true);
    setError(null);
    try {
      await alGuardar({ nombre, tipo, visibilidad });
    } catch (err) {
      // Lo escrito se queda para reintentar.
      setError((err as Error).message);
    } finally {
      setCargando(false);
    }
  }

  return (
    <View style={{ gap: espacio.l }}>
      <AvisoError mensaje={error} />
      <Campo etiqueta="Nombre de la lista" value={nombre} onChangeText={setNombre} error={errorNombre} maxLength={60}
        placeholder="Por ejemplo, Súper de la semana" returnKeyType="done" />
      <Grupo etiqueta="Tipo" ayuda={tipo === "compras" ? "Cada artículo puede llevar precio y cantidad." : "Sin precios: solo lo que hace falta."}>
        <Segmentado etiqueta="Tipo" valor={tipo} alCambiar={setTipo} opciones={TIPOS_LISTA.map((t) => ({ valor: t, texto: nombreTipoLista[t] }))} />
      </Grupo>
      {cambiaVisibilidad ? (
        <Grupo etiqueta="¿Quién la ve?"
          ayuda={visibilidad === "familiar" ? "Toda la familia la ve y la puede editar." : "Nadie más la ve, ni el Administrador."}>
          <Segmentado etiqueta="¿Quién la ve?" valor={visibilidad} alCambiar={setVisibilidad}
            opciones={[{ valor: "familiar", texto: "La familia" }, { valor: "personal", texto: "Solo yo" }]} />
        </Grupo>
      ) : null}
      <Boton texto={textoBoton} alPresionar={guardar} cargando={cargando} />
    </View>
  );
}
