import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { espacio, radio } from "@kasa/compartido/tokens";
import { Pantalla } from "../../../../componentes/Pantalla";
import { Boton } from "../../../../componentes/Boton";
import { Segmentado } from "../../../../componentes/Opciones";
import { useSesion } from "../../../../datos/sesion";
import { useFamilia } from "../../../../datos/familia";
import { useTema, familia as fuente } from "../../../../tema";
import { tomarAviso, useHoy, usePersonas } from "../../../../secciones/calendario/datos";
import { VistaAgenda } from "../../../../secciones/calendario/VistaAgenda";
import { VistaMes } from "../../../../secciones/calendario/VistaMes";

type Vista = "mes" | "agenda";

/** Calendario: Mes (por defecto) o Agenda, en vivo. Igual que en web. */
export default function Calendario() {
  const { sesion } = useSesion();
  const { familia } = useFamilia();
  return (
    <Pantalla titulo="Calendario" atras={false} enPestana>
      {sesion && familia ? <Contenido familiaId={familia.id} yo={sesion.user.id} /> : null}
    </Pantalla>
  );
}

function Contenido({ familiaId, yo }: { familiaId: string; yo: string }) {
  const { colores } = useTema();
  const hoy = useHoy();
  const personas = usePersonas(familiaId);
  const [vista, setVista] = useState<Vista>("mes");
  const [aviso, setAviso] = useState<string | null>(null);

  // Aviso temporal al volver de guardar o borrar.
  useFocusEffect(useCallback(() => {
    const a = tomarAviso();
    if (!a) return;
    setAviso(a);
    const t = setTimeout(() => setAviso(null), 5000);
    return () => clearTimeout(t);
  }, []));

  const comunes = { familiaId, yo, personas, hoy };
  return (
    <>
      {aviso ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: colores.tinta, borderRadius: 16, minHeight: 52, justifyContent: "center", paddingHorizontal: 18 }}>
          <Text style={{ fontFamily: fuente.seminegrita, fontSize: 16, color: colores.fondo }}>{aviso}</Text>
        </View>
      ) : null}
      <Boton texto="+ Nuevo evento" alPresionar={() => router.push("/calendario/nuevo" as Href)} />
      <Segmentado<Vista> etiqueta="Vista" valor={vista} alCambiar={setVista}
        opciones={[{ valor: "mes", texto: "Mes" }, { valor: "agenda", texto: "Agenda" }]} />
      {vista === "mes" ? <VistaMes {...comunes} /> : <VistaAgenda {...comunes} />}
    </>
  );
}
