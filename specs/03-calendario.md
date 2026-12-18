# SPEC 03 — Calendario (familiar y personal)

> **Estado:** Implementado
> **Depende de:** ninguna (reusa la navegación, el patrón de datos en vivo de Notas/Listas y la base de la Fase 2, todo ya fusionado)
> **Fecha:** 2026-12-17
> **Objetivo:** Dar vida a la sección Calendario en web y móvil para crear, ver y editar eventos y cumpleaños —familiares o personales— con vista de mes y de agenda, color por miembro y preferencia de recordatorio, en vivo.

## Por qué existe esta spec

La base de datos del calendario **ya está hecha desde la Fase 2** y hoy no se usa: las tablas `evento`, `evento_participante` y `recordatorio` existen con su RLS (`evento: ver/crear/editar/borrar`), `visibilidad` familiar/personal, el enum `tipo_evento` (`evento`, `cita`, `cumpleanios`), `regla_repeticion` en formato RRULE (p. ej. `FREQ=YEARLY` para cumpleaños, RN-14) y `evento` ya está en la publicación de Realtime. `usuario` ya tiene `fecha_nacimiento` y `color`. Por eso esta spec **no agrega migraciones**: es capa de datos (TypeScript), pantallas y pruebas, siguiendo el molde de Notas y Listas.

Hoy la sección Calendario muestra solo el estado "Llega pronto" que dejó la navegación.

## Alcance

**Dentro:**

- Capa de datos `packages/compartido/src/datos/calendario.ts` (nueva): tipos, CRUD de eventos, lectura por rango de fechas, suscripción en vivo (`escucharEventos`) y derivación de cumpleaños automáticos.
- Pantallas en web (`/calendario`, `/calendario/nuevo`, `/calendario/[id]`) y móvil (las mismas rutas dentro de la pestaña Calendario).
- **Vista de mes** (cuadrícula del mes con puntos/colores de los eventos de cada día) y **vista de agenda** (lista de próximos eventos agrupada por día). Se alterna entre las dos; la vista por defecto es Mes.
- Crear, editar y borrar eventos. Un evento tiene: título, tipo (`evento`, `cita`, `cumpleanios`), inicio y fin opcional, interruptor **Todo el día**, y el interruptor **Familiar / Personal** (como Notas y Listas). Solo el dueño cambia un evento entre personal y familiar (ya lo fuerza el trigger `solo_duenio_visibilidad`).
- **Color por miembro**: cada evento se pinta con el `color` del `usuario` dueño (`duenio_id`); los cumpleaños, con el color de la persona que cumple. Es la única excepción al azul de la marca (RN-18).
- **Cumpleaños** de dos orígenes (decisión del dueño):
  1. **Automáticos**: derivados de `usuario.fecha_nacimiento` de cada integrante de la familia. No se guardan como fila; se generan en la capa de datos como eventos anuales (`FREQ=YEARLY`) de solo lectura, con el color de esa persona. Si alguien cambia su fecha de nacimiento, el cumpleaños se mueve solo.
  2. **Manuales**: eventos `tipo = 'cumpleanios'` con `regla_repeticion = 'FREQ=YEARLY'`, para cumpleaños de personas que no son miembros (p. ej. abuelos). Se crean, editan y borran como cualquier evento.
- **Recordatorio (solo preferencia, sin enviar)**: al crear o editar un evento se puede elegir "avísame" con una antelación (Ninguno, Al momento, 10 minutos, 1 hora, 1 día antes). Se guarda como fila en `recordatorio` (`anticipacion` + `enviar_en`) del usuario actual. **El envío real del push es la spec 05 (Notificaciones)**; aquí solo se guarda la preferencia.
- **En vivo** (como Listas/Notas): `escucharEventos` sobre Realtime, filtrado por RLS. Los borrados llegan solo con el id (Realtime no aplica RLS a los DELETE), así que la pantalla ignora los que no tiene. Al reconectar se vuelve a leer.
- Conectar la acción del + de Calendario y reemplazar el "Llega pronto" por las pantallas reales.
- Pruebas: `packages/compartido/test/calendario.test.ts`, `apps/web/pruebas/calendario.e2e.mjs` y, si hace falta reforzar permisos, `supabase/tests/database/07_calendario.test.sql` (pgTAP).

**Fuera de alcance (para otras specs):**

- Eventos recurrentes semanales o mensuales (solo entran cumpleaños anuales y eventos de una sola fecha).
- Enviar notificaciones push de los recordatorios (spec 05 Notificaciones).
- Bloque de Calendario dentro de la pantalla Inicio (spec 04 Inicio).
- Invitar o asignar participantes del evento más allá de lo mínimo (`evento_participante` se deja para cuando se necesite; esta spec no construye UI de participantes).
- Sincronizar con Google o Apple Calendar (V2 según el plan).
- Adjuntar lugar, mapa o archivos al evento.

## Modelo de datos

**No se crean tablas ni migraciones.** Se usa lo que ya existe (Fase 2):

```sql
-- Ya existe
evento(id, familia_id, duenio_id, visibilidad 'familiar'|'personal',
       titulo, tipo 'evento'|'cita'|'cumpleanios',
       inicio timestamptz, fin timestamptz, todo_el_dia bool,
       regla_repeticion text /* RRULE, p.ej. FREQ=YEARLY */, creado_en)
recordatorio(id, usuario_id, evento_id, anticipacion interval, enviar_en timestamptz, enviado bool)
usuario(..., color color_integrante, fecha_nacimiento date)
```

Tipos nuevos en `packages/compartido/src/datos/calendario.ts` (nombres a confirmar en implementación, siguiendo `notas.ts`):

```ts
type Evento = {
  id: string;
  duenioId: string;
  color: ColorIntegrante;   // color del dueño, para pintarlo
  visibilidad: "familiar" | "personal";
  titulo: string;
  tipo: "evento" | "cita" | "cumpleanios";
  inicio: string;           // ISO
  fin: string | null;
  todoElDia: boolean;
  reglaRepeticion: string | null;
  esCumpleaniosAuto?: boolean; // true = derivado de fecha_nacimiento, solo lectura
};
type Recordatorio = { anticipacion: "ninguno" | "al_momento" | "10min" | "1hora" | "1dia" };
```

Convenciones: todas las horas en UTC (`timestamptz`), se muestran en la zona del dispositivo. "Todo el día" guarda `todo_el_dia = true` y la hora se ignora al mostrar.

## Plan de implementación

1. **Datos compartidos — lectura.** Crear `packages/compartido/src/datos/calendario.ts` con `leerEventos(rango)` (eventos de la familia + personales del usuario, por RLS) y el tipo `Evento`. Exportar en `packages/compartido/src/datos/index.ts`. Prueba manual: leer eventos de un rango devuelve lo esperado.
2. **Cumpleaños automáticos.** Agregar a la capa de datos la derivación de cumpleaños a partir de `usuario.fecha_nacimiento` de la familia: por cada integrante con fecha, generar un evento virtual anual con su color, de solo lectura, dentro del rango pedido. Prueba en `packages/compartido/test/calendario.test.ts`.
3. **Datos compartidos — escritura.** `crearEvento`, `editarEvento`, `borrarEvento` (incluye guardar/actualizar la fila de `recordatorio` del usuario según la preferencia elegida). Un cumpleaños automático no se edita ni borra (es virtual).
4. **En vivo.** `escucharEventos` sobre Realtime (patrón de `listas.ts`): altas y cambios filtrados por RLS; los DELETE llegan solo con id y se ignoran si no se tienen; al reconectar, releer.
5. **Web — pantallas.** `/calendario` con alternancia Mes/Agenda; `/calendario/nuevo` (formulario con Familiar/Personal, Todo el día, tipo y recordatorio); `/calendario/[id]` para ver/editar/borrar. Reemplazar el `<Pronto>` de Calendario por `Esqueleto`, `EstadoVacio` y `BannerError` con Reintentar.
6. **Web — conectar el +.** En `apps/web/src/secciones/calendario/agregar.ts` cambiar `{ disponible: false, ruta: "/calendario" }` por `{ disponible: true, ruta: "/calendario/nuevo" }`.
7. **Móvil — pantallas.** Las mismas rutas dentro de la pestaña Calendario, con los componentes equivalentes (Mes/Agenda, editor). Conectar el + en `apps/movil/src/secciones/calendario/agregar.ts`.
8. **Prueba de punta a punta.** `apps/web/pruebas/calendario.e2e.mjs` con las ayudas de `pruebas/comun.mjs`: crear un evento familiar y verlo otra persona en vivo; crear uno personal y que otra persona NO lo vea; ver el cumpleaños automático de un integrante con fecha de nacimiento; usar `getByRole` para no chocar con páginas ocultas de `cacheComponents`.

Cada paso deja el sistema funcional y es confirmable por separado.

## Criterios de aceptación

- [x] En `/calendario` se ve la vista de Mes y se puede cambiar a Agenda y volver.
- [x] Crear un evento familiar lo hace aparecer, en vivo, en la pantalla de otra persona de la familia.
- [x] Un evento personal solo lo ve su dueño; otra persona de la familia no lo ve (lo garantiza la RLS y lo comprueba la prueba e2e).
- [x] Cada evento se pinta con el color del integrante dueño; dos dueños con colores distintos se distinguen.
- [x] Un integrante con `fecha_nacimiento` muestra su cumpleaños en el calendario cada año, con su color, sin haberlo creado a mano.
- [x] Se puede crear un cumpleaños manual (`tipo = cumpleanios`) para alguien que no es miembro y repite cada año.
- [x] Al crear un evento con "avísame 1 día antes" se guarda una fila en `recordatorio` con la antelación correcta (no se envía ningún push en esta spec).
- [x] El + de Calendario abre Nuevo evento en web y móvil. (Web: e2e. Móvil: conectado a la misma ruta y la pantalla abre en un iPhone simulado; falta tocarlo en un teléfono.)
- [x] El Menor puede crear y editar eventos familiares (la matriz de permisos no cambia). (Edita solo los suyos, como dicta la RLS; decisión confirmada al implementar.)
- [x] `pnpm typecheck`, `pnpm test`, `pnpm db:test` y los `*.e2e.mjs` pasan en CI.

## Decisiones tomadas y descartadas

- **Sí:** reusar las tablas `evento`/`recordatorio` de la Fase 2 sin migración nueva. La BD ya contempla el calendario.
- **Sí:** cumpleaños de dos orígenes, automáticos (derivados de `fecha_nacimiento`) y manuales. Cubre a miembros y a familiares que no usan la app.
- **No:** guardar los cumpleaños automáticos como filas. Se derivan al vuelo para que sigan a la fecha de nacimiento sin duplicar datos.
- **Sí:** eventos Familiar/Personal, igual que Notas y Listas, por consistencia y porque la RLS ya lo soporta.
- **No:** recurrencias semanales/mensuales en esta versión. Solo cumpleaños anuales y eventos de una fecha, para acotar la V1.
- **Sí:** en esta spec el recordatorio solo se guarda como preferencia. El envío push es responsabilidad de la spec 05 para no mezclar dos trabajos.
- **No:** UI de participantes del evento por ahora. La tabla existe pero no se expone hasta que haga falta.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cumpleaños automáticos mal calculados cerca de fin de año o en 29 de febrero | Derivarlos con reglas claras (29-feb cae al 28 en años no bisiestos) y cubrirlo con prueba en `calendario.test.ts`. |
| Zonas horarias: un evento "todo el día" se corre de día | Guardar en UTC y, para "todo el día", comparar por fecha local, no por hora. |
| Páginas ocultas de `cacheComponents` rompen la prueba e2e | Usar `getByRole` o `.filter({ visible: true })`, como documenta `docs/fase-3.md`. |

## Lo que **no** entra en esta spec

- Eventos recurrentes semanales o mensuales.
- Enviar notificaciones push de los recordatorios (spec 05).
- El bloque de Calendario en la pantalla Inicio (spec 04).
- UI de participantes del evento, lugar/mapa/adjuntos y sincronización con Google/Apple Calendar.

Cada uno, si llega, va en su propia spec.
