import { useState } from "react";
import { View } from "react-native";
import { router, type Href } from "expo-router";
import { espacio } from "@kasa/compartido/tokens";
import { claveDia, eventosPorDia, leerFecha, sumarDias, textoDia } from "@kasa/compartido/dominio";
import type { Persona } from "@kasa/compartido/datos";
import { Boton } from "../../componentes/Boton";
import { BannerError, Esqueleto, EstadoVacio } from "../../componentes/Estados";
import { useCalendario } from "./datos";
import { FilaEvento, Grupo } from "./Piezas";

const TRAMO = 90;

/** Próximos eventos desde hoy, agrupados por día. Igual que en web. */
export function VistaAgenda({ familiaId, yo, personas, hoy }: { familiaId: string; yo: string; personas: Map<string, Persona>; hoy: Date }) {
  const [largo, setLargo] = useState(TRAMO);
  const hasta = sumarDias(hoy, largo);
  const { eventos, error, recargar } = useCalendario(familiaId, hoy.getTime(), hasta.getTime());
  const porDia = eventosPorDia(eventos ?? [], { desde: hoy, hasta });
  const nombreDia = (clave: string) => {
    const texto = textoDia(leerFecha(clave, "00:00"), hoy);
    return clave === claveDia(hoy) ? `Hoy, ${texto}` : clave === claveDia(sumarDias(hoy, 1)) ? `Mañana, ${texto}` : texto;
  };

  return (
    <>
      {error ? <BannerError mensaje={error} alReintentar={recargar} /> : null}
      {eventos === null ? (error ? null : <Esqueleto etiqueta="Cargando el calendario" />) : (
        <>
          {porDia.size === 0 ? (
            <EstadoVacio icono="calendario" titulo="No hay nada próximo"
              texto={`Sin eventos ni cumpleaños en los próximos ${largo} días.`}
              accion={{ texto: "Crear un evento", alPresionar: () => router.push("/calendario/nuevo" as Href) }} />
          ) : [...porDia].map(([clave, suyos]) => (
            <Grupo key={clave} titulo={nombreDia(clave)}>
              <View style={{ gap: espacio.s }}>
                {suyos.map((e) => (
                  <FilaEvento key={`${e.id}-${e.inicio}`} evento={e} yo={yo} personas={personas} conHora alPresionar={() => router.push(`/calendario/${e.id}` as Href)} />
                ))}
              </View>
            </Grupo>
          ))}
          <Boton texto={`Ver ${TRAMO} días más`} variante="secundario" alPresionar={() => setLargo((l) => l + TRAMO)} />
        </>
      )}
    </>
  );
}
