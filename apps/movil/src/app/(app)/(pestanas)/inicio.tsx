import { useMemo } from "react";
import { Text, View } from "react-native";
import { router, type Href } from "expo-router";
import type { Persona } from "@kasa/compartido/datos";
import { claveDia, eventosDeHoyYManiana, listaDelSuper, nombreRol, permisos, rangoInicio, soloInvitar, sumarDias, textoHoy, type Rol } from "@kasa/compartido/dominio";
import { espacio } from "@kasa/compartido/tokens";
import { Pantalla } from "../../../componentes/Pantalla";
import { EstadoVacio } from "../../../componentes/Estados";
import { useFamilia } from "../../../datos/familia";
import { useSesion } from "../../../datos/sesion";
import { useTema, familia as fuente } from "../../../tema";
import { useCalendario } from "../../../secciones/calendario/datos";
import { useResumenGastos } from "../../../secciones/finanzas/datos";
import { useResumenPorPagar } from "../../../secciones/por-pagar/datos";
import { useNotas } from "../../../secciones/notas/datos";
import { BloqueCalendario, BloqueFinanzas, BloqueListas, BloqueNotas, BloquePorPagar, BloqueQuienes, BloqueSuper } from "../../../secciones/inicio/Bloques";
import { conMayuscula } from "../../../secciones/calendario/Piezas";
import { useAhora, useArticulosSuper, useIntegrantes, useListas, useParticipantes } from "../../../secciones/inicio/datos";

/**
 * Inicio, el resumen del día (RF-11, SPEC 16): quién tiene qué hoy, hoy y mañana, lo que hay por
 * pagar, lo que falta del súper, listas activas y últimas notas, en vivo, y lo gastado en el mes.
 */
export default function Inicio() {
  const { familia } = useFamilia();
  const { sesion } = useSesion();
  if (!familia || !sesion) return null;
  return <Contenido familiaId={familia.id} familiaNombre={familia.nombre} rol={familia.rol} yo={sesion.user.id} />;
}

function Contenido({ familiaId, familiaNombre, rol, yo }: { familiaId: string; familiaNombre: string; rol: Rol; yo: string }) {
  const { colores } = useTema();
  const ahora = useAhora();
  // El rango solo cambia al cambiar el día, no cada minuto.
  const dia = sumarDias(ahora, 0).getTime();
  const { desde, hasta } = useMemo(() => {
    const r = rangoInicio(new Date(dia));
    return { desde: r.desde.getTime(), hasta: r.hasta.getTime() };
  }, [dia]);

  const calendario = useCalendario(familiaId, desde, hasta);
  const listas = useListas();
  const notas = useNotas();
  const hoy = claveDia(ahora);
  const { finanzasFamiliares } = permisos(rol);
  const gastos = useResumenGastos(familiaId, hoy, finanzasFamiliares);
  const porPagar = useResumenPorPagar(familiaId, hoy, finanzasFamiliares);
  const integrantes = useIntegrantes(familiaId);
  const idsHoy = eventosDeHoyYManiana(calendario.eventos ?? [], ahora).hoy.map((e) => e.id);
  const participantes = useParticipantes(idsHoy);
  const superLista = listaDelSuper(listas.listas ?? []);
  const superArticulos = useArticulosSuper(superLista?.id ?? null, superLista ? `${superLista.pendientes}-${superLista.hechos}` : "");

  const personas = useMemo(() => new Map<string, Persona>((integrantes ?? []).map((x) => [x.id, { nombre: x.nombre, color: x.color }])), [integrantes]);
  const nombres = useMemo(() => new Map((integrantes ?? []).map((x) => [x.id, x.nombre])), [integrantes]);
  const miNombre = integrantes?.find((x) => x.id === yo)?.nombre ?? "";

  const invitar = soloInvitar({
    rol,
    integrantes: integrantes?.length ?? null,
    eventos: calendario.eventos?.length ?? null,
    listas: listas.listas?.filter((l) => l.pendientes > 0).length ?? null,
    notas: notas.notas?.length ?? null,
    gastos: gastos.resumen && gastos.resumen.totalCentavos + gastos.resumen.anteriorCentavos,
  });

  return (
    // Como en el prototipo: "Hola, Ana" arriba y la fecha como título (SPEC 14).
    <Pantalla atras={false} enPestana antetitulo={miNombre ? `Hola, ${miNombre}` : familiaNombre} titulo={conMayuscula(textoHoy(ahora))}
      subtitulo={`Eres ${nombreRol[rol]}.`}>
      {invitar ? (
        <EstadoVacio icono="inicio" titulo="Tu familia empieza aquí"
          texto="Invita a quienes viven contigo para compartir el calendario, las listas y las notas."
          accion={{ texto: "Invitar a tu familia", alPresionar: () => router.push("/familia/invitar" as Href) }} />
      ) : (
        <View style={{ gap: espacio.l }}>
          <BloqueQuienes integrantes={integrantes} eventos={calendario.eventos} participantes={participantes} ahora={ahora} yo={yo} />
          <BloqueCalendario lectura={{ datos: calendario.eventos, error: calendario.error, recargar: () => void calendario.recargar() }}
            ahora={ahora} yo={yo} personas={personas} />
          {finanzasFamiliares ? (
            <BloquePorPagar lectura={{ datos: porPagar.cuentas, error: porPagar.error, recargar: () => void porPagar.recargar() }} hoy={hoy} />
          ) : null}
          <BloqueSuper lista={superLista}
            lectura={{ datos: superArticulos.articulos, error: superArticulos.error, recargar: () => void superArticulos.recargar() }} />
          <BloqueListas lectura={{ datos: listas.listas, error: listas.error, recargar: () => void listas.recargar() }} />
          <BloqueNotas lectura={{ datos: notas.notas, error: notas.error, recargar: () => void notas.recargar() }} yo={yo} nombres={nombres} />
          {finanzasFamiliares ? (
            <BloqueFinanzas lectura={{ datos: gastos.resumen, error: gastos.error, recargar: () => void gastos.recargar() }} hoy={hoy} />
          ) : null}
        </View>
      )}
    </Pantalla>
  );
}
