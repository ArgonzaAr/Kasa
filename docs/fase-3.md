# Fase 3: la app por dentro

## Sprint 1, tarea 1: navegación

- **Móvil** (`apps/movil`): barra inferior de siete elementos (Inicio, Calendario, Listas, +, Notas, Finanzas, Perfil). El + es parte de la barra (no flota) y abre una hoja con Evento, Lista, Nota y Gasto.
- **Web** (`apps/web`): barra lateral con Agregar arriba y las seis secciones. En pantallas de menos de 720 px se vuelve barra inferior con el + al centro, igual que en el teléfono. Agregar abre un diálogo con las mismas cuatro acciones.
- **Perfil** reúne Editar mi perfil (`/perfil/editar`, antes `/perfil`), Mi familia, Invitar (solo Administrador, con `permisos(rol).invitar`) y Cerrar sesión. Mi familia, Invitar y Editar mi perfil marcan Perfil como sección actual.
- **Solo con sesión y familia**: todo lo que lleva navegación vive en el grupo de rutas `(app)`; su layout manda a Entrar o a Empezar si falta algo, muestra un esqueleto mientras carga y un banner con Reintentar si falla. Portada, acceso, empezar, crear familia y unirme quedan fuera, sin barra.
- **Lo que aún no existe** (resumen de Inicio, Calendario, Listas, Notas, Finanzas y las cuatro acciones del +) muestra un estado vacío con "Llega pronto". A un Menor, Finanzas le describe solo sus finanzas.
- **Accesibilidad**: todo lo tocable mide al menos 44 × 44; los botones de solo ícono tienen nombre (Agregar, Cerrar); la sección actual se marca con `aria-current="page"` en web o el estado "seleccionada" en móvil, además de texto en negritas y una barra o píldora, no solo con color. El diálogo web usa `<dialog>` nativo: atrapa el foco, cierra con Escape y devuelve el foco a Agregar.

## Dónde está cada cosa

| Qué | Compartido | Móvil | Web |
| --- | --- | --- | --- |
| Secciones, acciones del +, íconos y textos de "llega pronto" | `packages/compartido/src/navegacion` | | |
| Barra | | `src/navegacion/BarraInferior.tsx` | `src/navegacion/Navegacion.tsx` |
| Hoja o diálogo del + | | `src/navegacion/HojaAgregar.tsx` | dentro de `Navegacion.tsx` |
| Esqueleto, estado vacío y banner de error | | `src/componentes/Estados.tsx` | `src/componentes/Estados.tsx` |
| Hoja inferior / diálogo | | `src/componentes/HojaInferior.tsx` | `src/componentes/Dialogo.tsx` |
| Ícono | | `src/componentes/Icono.tsx` | `src/componentes/Icono.tsx` |

Los componentes tienen el mismo nombre y las mismas props en las dos plataformas (`Esqueleto`, `EstadoVacio`, `BannerError`), con los tokens de `@kasa/compartido/tokens`.

## Notas y Listas en paralelo

Cada sección tiene sus carpetas y su punto para conectar el +, así que dos personas (o dos agentes) pueden trabajar a la vez sin tocar los mismos archivos.

| | Notas | Listas |
| --- | --- | --- |
| Pantallas móvil | `apps/movil/src/app/(app)/(pestanas)/notas/` (con su propia pila en `_layout.tsx`; la barra sigue visible) | `apps/movil/src/app/(app)/(pestanas)/listas/` |
| Pantallas web | `apps/web/src/app/(app)/notas/` | `apps/web/src/app/(app)/listas/` |
| Acción del + | `apps/movil/src/secciones/notas/agregar.ts` y `apps/web/src/secciones/notas/agregar.ts` | `apps/*/src/secciones/listas/agregar.ts` |
| Componentes propios | `apps/*/src/secciones/notas/` | `apps/*/src/secciones/listas/` |
| Datos compartidos | `packages/compartido/src/datos/notas.ts` (nuevo) | `packages/compartido/src/datos/listas.ts` (nuevo) |
| Prueba de punta a punta | `apps/web/pruebas/notas.e2e.mjs` (nuevo) | `apps/web/pruebas/listas.e2e.mjs` (nuevo) |

- **Conectar el +**: cambiar en el `agregar.ts` de la sección `{ disponible: false, ruta: "/notas" }` por `{ disponible: true, ruta: "/notas/nueva" }` (o la ruta del formulario). El registro `src/navegacion/acciones.ts` ya importa los cuatro archivos y no se toca.
- **Reemplazar el "llega pronto"**: la página de la sección (`notas/index.tsx` en móvil, `notas/page.tsx` en web) deja de usar `<Pronto>` y usa `Esqueleto`, `EstadoVacio` (una frase y una acción) y `BannerError` con Reintentar.
- **Pruebas**: cada sección crea su archivo `apps/web/pruebas/<sección>.e2e.mjs` con las ayudas de `pruebas/comun.mjs` (`conFamilia`, `irA`, `ok`, `correr`…). CI corre todos los `*.e2e.mjs`, así que no hace falta tocar `ci.yml` ni `familia.e2e.mjs`.
- **Páginas ocultas en las pruebas**: con `cacheComponents`, Next.js 16 deja en el DOM, ocultas (`display: none`), las páginas ya visitadas. `getByText`, `getByLabel` y `locator` también las encuentran: usa `getByRole` (no ve lo oculto) o agrega `.filter({ visible: true })`. Si no, Playwright falla con `strict mode violation` o un conteo incluye texto de otra página. Desde Inicio (SPEC 04) esto pesa más: Inicio oculto tiene tarjetas de eventos, listas y notas con los mismos nombres. `irA` ya espera a que la sección quede como actual (`aria-current`) antes de seguir.
- **Correos de prueba**: `correoDe(nombre)` quita los acentos (`Sofía` → `sofia…@prueba.mx`), porque Auth rechaza correos con acento. El nombre visible sigue con acento.
- **Archivos que sí comparten**: `packages/compartido/src/datos/index.ts` y `packages/compartido/package.json` si exportan algo nuevo (una línea cada quien; si chocan, se resuelve fácil), y las migraciones de `supabase/` si alguna sección necesita cambios en la base (las tablas `nota`, `lista` y `articulo_lista` ya existen con RLS desde la Fase 2).
- **Fuera de su carpeta**: si una sección necesita un componente común nuevo (por ejemplo, el aviso temporal de "Guardado"), mejor que lo agregue una sola de las dos en `src/componentes/` y la otra lo reutilice después.

## Sprint 1: Listas

- **Pantallas** en web (`/listas`, `/listas/nueva`, `/listas/[id]`) y móvil (las mismas rutas dentro de la pestaña Listas). El + abre Nueva lista y, al guardar, abre la lista con el aviso "Lista creada".
- **Qué hace**: listas De la familia y Solo para ti (RF-19); agregar, marcar, editar y borrar artículos, con quién lo agregó o lo marcó (RF-20); tipo Compras con precio, cantidad y "Total de lo tachado" (RF-47, RF-48); renombrar, cambiar tipo o borrar la lista. Solo el dueño la vuelve personal o familiar.
- **En vivo** (RF-21): Realtime de Supabase con `escucharLista` y `escucharListas` (`packages/compartido/src/datos/listas.ts`). Altas y cambios llegan filtrados por RLS; los borrados llegan solo con el id (Realtime no aplica RLS a los DELETE), así que la pantalla los ignora si no los tiene. Al reconectar se vuelve a leer.
- **Base** (`20261216140001_listas_autoria_y_precios.sql`): quién agregó y quién marcó lo pone la base con la sesión; precio y cantidad solo en Compras; un artículo ya ligado a un gasto no se desmarca ni cambia de precio (RN-17). Los permisos por rol no cambian: la matriz da al Menor ver, crear y editar listas familiares, como al Miembro.
- **Pruebas**: `supabase/tests/database/06_listas.test.sql` (pgTAP, 45), `packages/compartido/test/listas.test.ts` (total de $101 del criterio de RF-48) y `apps/web/pruebas/listas.e2e.mjs` (tres personas en vivo, Menor incluido).
- **Pendiente**: registrar la compra como gasto (RF-49, Fase 4), limpiar hechos y reordenar (RF-22, Podría), marcar artículos sin conexión en el teléfono (S7) y avisos de actividad (RF-45).

## Sprint 1, tarea 2: Notas

- **Qué hace**: notas de texto o con casillas, con título opcional, Familiar o Personal (se elige al crearla y la tarjeta siempre lo dice) y fijadas arriba. La lista se ordena con las fijadas primero y luego por la última edición, y se filtra en Todas, Familiares y Personales. El + abre "Nueva nota"; al guardar o borrar se regresa a Notas con un aviso temporal.
- **En vivo**: web y móvil escuchan la tabla `nota` con Realtime (`suscribirNotas` en `packages/compartido/src/datos/notas.ts`). Una nota nueva, editada, fijada o una casilla marcada aparece en las otras pantallas sin recargar; un borrado llega solo con el id. Además se vuelve a leer al reconectar y al regresar a la pestaña o a la app, por si algo se perdió sin conexión.
- **Casillas**: se marcan directo desde la nota, sin entrar a editar. Al editar, si alguien más cambia la nota se avisa ("Si guardas, se queda tu versión") con la opción de ver la versión nueva; si alguien la borra, guardar la crea de nuevo. Nunca se pierde lo escrito.
- **Permisos** (sin cambios en las políticas de la Fase 2): una nota Familiar la ve toda la familia y la editan o borran su dueño o un adulto (Administrador o Miembro); un Menor solo edita, marca o borra las suyas. Una Personal solo la ve su dueño, ni el Administrador. Solo el dueño cambia Familiar o Personal. La interfaz solo oculta (`puedeEditarNota` en `packages/compartido/src/dominio/notas.ts`).
- **Base** (`supabase/migrations/20261216000001_notas.sql`): el contenido tiene una de dos formas, `{"tipo":"texto","texto":…}` o `{"tipo":"casillas","casillas":[{"id","texto","hecha"}]}`, y una restricción lo revisa junto con los límites (título 120, texto 10,000, hasta 100 casillas de 300). Las notas con el `{}` de antes pasan a texto vacío. Índice para el orden de la lista. Los tipos generados no cambian.
- **Pruebas**: `supabase/tests/database/06_notas.test.sql` (39 revisiones pgTAP: forma del contenido, límites, Realtime y permisos por rol), `packages/compartido/test/notas.test.ts` (reglas de dominio) y `apps/web/pruebas/notas.e2e.mjs` (crear, Personal, en vivo entre dos personas, aviso al editar, Menor, fijar y borrar). `navegacion.e2e.mjs` ya no espera "llega pronto" en Notas.
- **Pendiente de decidir**: si un Menor debería poder marcar casillas de las notas familiares de otros (hoy no, igual que la matriz de permisos). Fotos y adjuntos quedan para la V2.

## Calendario (SPEC 03)

- **Qué hace**: eventos, citas y cumpleaños, Familiares o Personales, en vista de Mes (por defecto, la semana empieza en domingo) y Agenda (90 días desde hoy, con "Ver 90 días más"). Pantallas `/calendario`, `/calendario/nuevo` y `/calendario/[id]` en web y móvil; el + abre Nuevo evento. Cada evento sale con el color de su dueño y siempre con su nombre.
- **Cumpleaños**: los de la familia se derivan de `usuario.fecha_nacimiento`, no se guardan y son de solo lectura; los de otras personas se crean a mano (`FREQ=YEARLY`). El 29 de febrero cae en 28 si el año no es bisiesto.
- **Fechas**: un evento de todo el día se guarda a las 12:00 UTC de su fecha, para que no cambie de día con la zona horaria. Las cuentas de días y del formulario están en `packages/compartido/src/dominio/calendario.ts`; los datos, en `datos/calendario.ts`.
- **En vivo**: `escucharEventos` avisa con el id y la pantalla vuelve a leer, porque Realtime no trae el color del dueño.
- **Recordatorio**: solo se guarda la preferencia; el envío es de la spec 05. En todo el día se cuenta desde las 9:00 del dispositivo. Si su momento ya pasó, se guarda como `enviado`.
- **Permisos** (sin migración nueva): un Menor crea eventos familiares y edita o borra solo los suyos; un adulto, los de toda la familia.
- **Móvil**: fecha y hora usan `@react-native-community/datetimepicker` (código nativo: hay que compilar un APK nuevo).
- **Pruebas**: `supabase/tests/database/07_calendario.test.sql`, `packages/compartido/test/calendario*.test.ts` y `apps/web/pruebas/calendario.e2e.mjs`.
- **Para la spec 05**: si alguien mueve un evento, los recordatorios de las demás personas conservan la hora anterior (la RLS no deja tocarlos), y los anuales hay que reprogramarlos cada año. Las dos cosas tocan al servidor.

## Inicio (SPEC 04)

- **Qué hace**: el resumen del día (RF-11) en tres bloques. **Calendario**: Hoy como línea de tiempo (los de todo el día primero, luego por hora; lo que ya terminó se atenúa y dice "Ya pasó") y Mañana en su propio recuadro. **Listas activas**: las que tienen pendientes, las familiares primero y luego las de más pendientes, hasta 4. **Notas**: hasta 3, las fijadas primero (RF-24). El encabezado conserva el nombre de la familia y "Eres <rol>." y suma la fecha larga.
- **Cumpleaños automáticos**: salen en Hoy o Mañana como "Cumpleaños de <nombre>" y no se pueden tocar, igual que en Calendario. Los creados a mano sí abren su evento.
- **Familia recién creada**: si quien administra está sin nadie más y los tres bloques están vacíos, ve solo "Invitar a tu familia" (lleva a `/familia/invitar`). En cuanto llega algo, aparecen los bloques.
- **Datos y en vivo**: no hay migración ni `datos/inicio.ts`. Reusa `useCalendario` y `useNotas` de sus secciones y `escucharListas`; las reglas de qué mostrar están en `packages/compartido/src/dominio/inicio.ts`. Cada bloque carga y falla por su cuenta. Hoy y Mañana se recalculan solos al cambiar el día.
- **Dónde está**: `apps/web/src/secciones/inicio/` y `apps/movil/src/secciones/inicio/` (`Bloques.tsx`, `datos.ts`), con la página en `apps/web/src/app/(app)/inicio/page.tsx` y la pestaña en `apps/movil/src/app/(app)/(pestanas)/inicio.tsx`. `FilaEvento` de Calendario ganó la variante `paso` en las dos apps.
- **Finanzas**: Inicio no tiene bloque de dinero. Pagos por vencer y total del mes (RF-11 en su parte de dinero, RF-29) llegan con la spec de Finanzas, que agrega su propio bloque.
- **Pruebas**: `packages/compartido/test/inicio.test.ts` (zona horaria, medianoche, 29 de febrero, orden de listas y notas) y `apps/web/pruebas/inicio.e2e.mjs`. `navegacion.e2e.mjs` revisa que Inicio ya no diga "llega pronto".

## Notificaciones (SPEC 05)

- **Qué hace**:
  - Los recordatorios de eventos llegan al teléfono a su hora. Los anuales se reprograman solos.
  - Si alguien agrega algo a una lista familiar, los demás reciben "Luis agregó Leche a Súper". Lo que llega seguido se junta: "Luis agregó 3 cosas a Súper".
  - Quien administra recibe "Ana se unió a la familia".
  - Cada quien elige en Perfil → Avisos qué recibe: Recordatorios de eventos, Listas y Familia (esta última solo quien administra). Ahí ve también los últimos 30 avisos.
  - En el portal no hay push: se ven la bandeja y las preferencias.
- **Cómo funciona**:
  - `aviso` es a la vez la bandeja y la cola de envío (`enviado_en` nulo = falta decidir el push).
  - Disparadores crean los avisos de listas y de familia, y mover un evento recalcula los recordatorios de todos.
  - `pg_cron` llama cada minuto a la Edge Function `avisos`, que convierte los recordatorios vencidos en avisos (`avisos_preparar`), toma los pendientes con `for update skip locked` (`avisos_por_enviar`), los manda a Expo Push en tandas de 100 y, a los 15 minutos, lee los recibos para borrar los teléfonos que ya no existen.
  - Un aviso de lista espera 2 minutos sin cambios (o 10 desde el primero) para juntar lo que llega seguido. Un recordatorio con más de 1 hora de atraso no sale por push.
- **Horas**: un recordatorio de todo el día avisa a las 9:00 de la zona horaria de la familia (`familia.zona_horaria`), como pide RF-44.
- **Teléfono** (`apps/movil/src/datos/push.ts`):
  - el permiso se pide al elegir "Avísame" o al prender un aviso, nunca al abrir la app;
  - el token se registra con `registrar_dispositivo`, que lo reasigna si el teléfono cambia de dueño, y se borra al cerrar sesión;
  - tocar un aviso abre el evento, la lista o Mi familia, también con la app cerrada;
  - solo se siguen las rutas de `rutaDeAviso`.
- **Dónde está**:
  - base en `supabase/migrations/20261218000001_avisos.sql`;
  - función en `supabase/functions/avisos`;
  - datos y dominio en `packages/compartido/src/{datos,dominio}/avisos.ts`;
  - pantallas en `apps/web/src/secciones/avisos/` y `apps/movil/src/app/(app)/perfil/avisos.tsx`.
- **Configuración de kasa-dev**: la llave de la función y la dirección en Vault, Firebase y un APK nuevo. Ver `docs/fase-2.md`, "Avisos en kasa-dev".
- **Pruebas**:
  - `supabase/tests/database/08_avisos.test.sql` (pgTAP);
  - `supabase/tests/funciones/avisos.mjs`, que corre contra un Expo Push falso en :54399 (CI pone `EXPO_PUSH_URL` en `supabase/functions/.env`);
  - `packages/compartido/test/avisos.test.ts`;
  - `apps/web/pruebas/avisos.e2e.mjs`.
- **Para Finanzas**: los pagos por vencer y las liquidaciones se agregan como tipos de aviso nuevos (restricciones `aviso_tipo` y `preferencia_tipo`) sobre esta misma función.

## Guardar un evento rápido en el teléfono (SPEC 06)

- **Qué pasó**: en un Android con datos móviles, guardar un evento con "Avísame" se quedaba cargando. El evento llegaba a la base unos 3 minutos después, mientras que sin aviso se guardaba enseguida.
- **Qué cambió**:
  - **El permiso y el registro del teléfono** se piden después de guardar, no al elegir "Avísame". El registro va de uno en uno.
  - **Cada petición a Supabase tiene 20 segundos como máximo** (`fetchConLimite` en `packages/compartido/src/db/limite.ts`, para web y móvil). Las lecturas y `guardar_evento` se reintentan una vez; lo demás falla con "No hubo respuesta. Revisa tu conexión…". Storage no tiene límite y Auth no se reintenta.
  - **Guardar un evento es un solo viaje**: la RPC `guardar_evento` crea o edita el evento y guarda, cambia o quita mi recordatorio en una transacción, con los permisos de quien llama. El id del evento nuevo lo pone la app, así que reintentar no duplica. Hay un recordatorio por persona y evento (índice único).
- **Pruebas**: `supabase/tests/database/09_guardar_evento.test.sql`, `packages/compartido/test/limite.test.ts` y las de `calendario.test.ts`. `calendario.e2e.mjs` sigue cubriendo crear, editar, el recordatorio y "Ninguno".

## Sin probar

- La app móvil solo se revisó con tipos y con el bundle de Android de CI (`expo export`); falta probarla en un teléfono: barra inferior, hoja del +, VoiceOver y TalkBack, y letra grande del sistema.
- Listas en el teléfono: marcar y desmarcar con dos teléfonos a la vez (cambios en vivo), teclado decimal de precio y cantidad, VoiceOver y TalkBack en la casilla de cada artículo, letra grande y la confirmación al borrar.
- Notas en el teléfono: crear de texto y de casillas, Enter para la siguiente casilla, marcar en vivo con otra persona en web, volver a primer plano después de un rato sin conexión, borrar con la alerta del sistema, y que Guardar y Cancelar regresen a Notas también cuando se abrió desde el +.
- Calendario en el teléfono: en un iPhone simulado se vieron Mes, Nuevo evento, un evento y los selectores de fecha y hora con datos simulados. Falta usarlo de verdad en iPhone y Android: elegir fecha y hora, guardar, editar, borrar, cambios en vivo, VoiceOver, TalkBack y letra grande.
- Inicio en el teléfono: los tres bloques con datos reales, Hoy y Mañana al pasar la medianoche con la app abierta, volver a primer plano, tocar eventos, listas y notas para abrir su pestaña y regresar, VoiceOver y TalkBack (que el cumpleaños automático no se anuncie como botón) y letra grande.
- Avisos en el teléfono: el permiso al elegir "Avísame", que llegue un recordatorio con la app cerrada y que tocarlo abra el evento, que llegue el aviso de lista, el estado del permiso en Perfil → Avisos (Activar avisos y Abrir Ajustes), cerrar sesión y entrar con otra persona en el mismo teléfono, VoiceOver y TalkBack en los interruptores, y letra grande. Necesita Firebase y un APK nuevo. iOS espera la cuenta de Apple Developer.
- Guardar un evento con "Avísame" en un Android con datos móviles después de la SPEC 06: que tarde segundos y que el aviso llegue a su hora.
