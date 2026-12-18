# SPEC 04 — Inicio (resumen del día)

> **Estado:** Implementado
> **Depende de:** ninguna (usa Calendario, Listas y Notas, ya fusionados en `main`)
> **Fecha:** 2026-12-18
> **Objetivo:** Que Inicio deje de decir "llega pronto" y muestre, sin navegar, lo que la familia necesita hoy: eventos de hoy y mañana, listas activas y últimas notas, en web y móvil y en vivo.

## Por qué existe esta spec

RF-11 pide que Inicio sea el resumen del día: "eventos de hoy y mañana, pagos por vencer en 7 días, listas activas, últimas notas y total del mes". El plan de trabajo agrega cómo debe verse: "Cada sección va en su propio bloque; lo de hoy se ve como línea de tiempo y cada día siguiente en su propio recuadro". RF-24 pide que una nota fijada salga primero en Notas **y en Inicio**.

Hoy Inicio muestra el nombre de la familia, "Eres <rol>." y un `EstadoVacio` de "llega pronto" con "Ver mi familia" (`apps/web/src/app/(app)/inicio/page.tsx` y `apps/movil/src/app/(app)/(pestanas)/inicio.tsx`). Es la pantalla con la que abre la app y la única sección de organización que falta.

Calendario (SPEC 03), Listas y Notas ya tienen su capa de datos y su escucha en vivo: `leerCalendario`, `escucharEventos`, `listarListas`, `escucharListas`, `listarNotas` y `suscribirNotas`. Esta spec no agrega tablas ni migraciones. Reusa esas funciones y suma reglas puras para elegir qué mostrar.

La parte de dinero de RF-11 (pagos por vencer y total del mes, RF-29) se hace en la spec de Finanzas, que agregará su propio bloque a Inicio. Hasta entonces, RF-11 queda cumplido en todo lo que no es dinero.

## Alcance

**Dentro:**

- **Encabezado.** Se quedan el nombre de la familia y "Eres <rol>." (`familia.e2e.mjs` los usa). Se agrega la fecha de hoy en formato largo ("Viernes 18 de diciembre").
- **Bloque Calendario.**
  - *Hoy*, como línea de tiempo: los de todo el día primero y luego los demás por hora, con su color de integrante (RN-18), título y horario. Los eventos que ya terminaron se ven atenuados, sin desaparecer.
  - *Mañana*, en su propio recuadro con la lista del día.
  - Incluye los cumpleaños automáticos (`leerCalendario`).
  - Tocar un evento abre `/calendario/[id]`.
  - **Un cumpleaños automático no se puede tocar.** Se ve como "Cumpleaños de <nombre>", con el color de esa persona y sin enlace ni botón, igual que en Calendario, donde es de solo lectura. Un cumpleaños creado a mano sí es un evento normal y se puede tocar.
  - Si no hay nada: "Nada en el calendario hoy ni mañana" con la acción "Agregar evento".
- **Bloque Listas activas.** Son las listas con al menos un artículo pendiente: familiares primero y luego las de más pendientes, hasta 4. Cada una muestra su nombre, Familiar o Personal, "N pendientes" y, en Compras, el total de lo tachado. "Ver todas" lleva a Listas. Si no hay listas activas: "Todo hecho en tus listas" con "Ver listas".
- **Bloque Notas.** Primero las fijadas y luego las editadas más recientemente, hasta 3 (RF-24). Usa el mismo resumen de tarjeta que Notas (`tituloVisible`, `resumenNota`, `progresoCasillas`) y dice si es Familiar o Personal. Si no hay notas: una frase y "Nueva nota".
- **Familia recién creada.** Si la familia tiene solo un integrante y los tres bloques están vacíos, el Administrador ve un solo estado vacío con "Invitar a tu familia", que lleva a `/familia/invitar` (secuencia de Fase 0, "Inicio vacío con botón Invitar"). Los demás roles ven los bloques vacíos.
- **Estados por bloque.** Cada bloque tiene su propio `Esqueleto` y su `BannerError` con Reintentar. Si un bloque falla, los otros se siguen viendo. Así Inicio abre con algo útil aunque una consulta tarde (RNF-05: datos en menos de 2 s).
- **En vivo.** Se reusan las escuchas que ya existen (`escucharEventos`, `escucharListas`, `suscribirNotas`). Ante cualquier cambio, se vuelve a leer solo el bloque afectado. También se relee al reconectar y al volver a la pestaña o a la app, como en Notas.
- **El día cambia solo.** Si Inicio sigue abierto a medianoche, Hoy y Mañana se recalculan sin recargar.
- **Permisos.** No hay nada nuevo: cada bloque muestra lo que la RLS deja leer. Lo Personal de otra persona nunca aparece, y el Menor ve sus bloques igual que en cada sección.
- **Paridad.** Las mismas pantallas y los mismos componentes en web y móvil, con los tokens compartidos. En web, los bloques van en columnas desde el ancho de computadora y apilados en pantalla angosta. En móvil van apilados: Calendario, Listas, Notas.
- **Pruebas.** `packages/compartido/test/inicio.test.ts` y `apps/web/pruebas/inicio.e2e.mjs`.

**Fuera (para otras specs):**

- **Bloque de Finanzas en Inicio**: pagos por vencer en 7 días y total del mes con comparación (RF-11 en su parte de dinero, RF-29). Llega con la spec de Finanzas. Esta spec no deja ningún espacio reservado ni "llega pronto" de Finanzas en Inicio.
- Avisos de actividad ("Luis agregó Leche"), que corresponden a Notificaciones (RF-45, spec 05).
- Personalizar u ocultar bloques, o cambiar su orden.
- Sin conexión en móvil (S7) más allá de lo que ya hacen las secciones.

## Modelo de datos

No hay migraciones ni cambios en `tipos.generados.ts`.

Reglas puras nuevas en `packages/compartido/src/dominio/inicio.ts`, exportadas en `dominio/index.ts`:

    /** Eventos de hoy y de mañana en la zona del dispositivo; todo el día primero, luego por hora. */
    function eventosDeHoyYManiana(eventos: readonly Evento[], ahora: Date): { hoy: Evento[]; maniana: Evento[] };

    /** ¿Ya terminó? (fin, o inicio si no tiene fin; los de todo el día terminan al acabar el día). */
    function yaPaso(evento: Evento, ahora: Date): boolean;

    /** Listas con pendientes: familiares primero, luego más pendientes; hasta `maximo` (4). */
    function listasActivas(listas: readonly ResumenLista[], maximo?: number): ResumenLista[];

    /** Fijadas primero, luego la última edición; hasta `maximo` (3). Reusa ordenarNotas. */
    function ultimasNotas(notas: readonly Nota[], maximo?: number): Nota[];

    /** Fecha larga del encabezado: "Viernes 18 de diciembre". */
    function textoHoy(ahora: Date): string;

El rango del bloque Calendario va desde el inicio de hoy hasta el final de mañana, en hora local: `{ desde: hoy 00:00, hasta: pasado mañana 00:00 }`. Para que un evento de todo el día no cambie de fecha, se usa `fechaLocal` y `claveDia` de `dominio/calendario.ts`.

## Plan de implementación

1. **Reglas de Inicio.** Crear `dominio/inicio.ts` con las cinco funciones y probarlas en `test/inicio.test.ts`. Casos: evento de todo el día de hoy, evento que cruza la medianoche, cumpleaños el 29 de febrero, evento de ayer que termina hoy, lista sin pendientes que no sale, lista personal después de las familiares, nota fijada antigua antes que una reciente sin fijar. Commit propio.
2. **Web: bloques.** Crear `apps/web/src/secciones/inicio/` con `BloqueCalendario`, `BloqueListas` y `BloqueNotas`, más su CSS module. Cada uno se encarga de leer, escuchar en vivo y mostrar sus estados. Reusar `Avatar`, `Esqueleto`, `EstadoVacio`, `BannerError` e `Icono`. Para cada evento, reusar `secciones/calendario/FilaEvento.tsx`, que ya pinta el cumpleaños automático sin enlace, o adaptarlo si la línea de tiempo lo necesita. Commit propio.
3. **Web: página.** Cambiar `apps/web/src/app/(app)/inicio/page.tsx` para mostrar el encabezado con la fecha y los tres bloques, con el estado de familia nueva para el Administrador. Ya no usa `textoPronto("inicio")`. Hacer que el cambio de día recalcule Hoy y Mañana. Commit propio.
4. **Móvil: bloques y pantalla.** Crear `apps/movil/src/secciones/inicio/` con los mismos componentes y props, y cambiar `(pestanas)/inicio.tsx`. Reusar las piezas de `secciones/calendario/Piezas.tsx`, que ya hacen que el cumpleaños automático no se pueda tocar. Releer al volver a primer plano (`AppState`), como en Notas. Commit propio.
5. **Limpieza de "llega pronto".** Si `textoPronto("inicio")` ya no tiene quien lo use, quitarlo de `packages/compartido/src/navegacion`. Ajustar `navegacion.e2e.mjs`: la nota sobre Inicio oculto que dice "llega pronto" deja de aplicar y Inicio entra en `CONSTRUIDAS`. Commit propio.
6. **Prueba de punta a punta.** Crear `apps/web/pruebas/inicio.e2e.mjs` con las ayudas de `comun.mjs`:
   - Ana crea su familia: ve la fecha de hoy, "Eres Administrador." y el estado vacío con "Invitar a tu familia", que lleva a Invitar.
   - Ana crea un evento hoy, una lista con un pendiente y una nota fijada; vuelve a Inicio y los tres aparecen, cada uno en su bloque.
   - Luis se une; crea un evento familiar para mañana y Ana lo ve en "Mañana" sin recargar. Un evento personal de Luis no aparece en el Inicio de Ana.
   - El cumpleaños automático de un integrante cuya fecha es hoy aparece en Hoy como "Cumpleaños de <nombre>" y no es un enlace ni un botón.
   - Ana tacha el último pendiente de la lista y la lista sale de "Listas activas".
   - La nota fijada sale antes que una más reciente sin fijar.
   - Una Menor ve sus bloques y no ve el estado de Invitar.
   - Inicio no muestra nada de Finanzas.
   - Usar `getByRole` o `.filter({ visible: true })` por las páginas ocultas de `cacheComponents`.

   Commit propio.
7. **Documentación.** Agregar la sección "Inicio (SPEC 04)" en `docs/fase-3.md` con lo que hace, dónde está, que el bloque de Finanzas llega con su spec y qué falta probar en el teléfono. Commit propio.

Cada paso deja el sistema funcionando.

## Criterios de aceptación

- [x] Inicio ya no dice "llega pronto" en web ni en móvil.
- [x] El encabezado muestra el nombre de la familia, "Eres <rol>." y la fecha de hoy en formato largo.
- [x] Un evento de hoy aparece en la línea de tiempo de Hoy, y uno de mañana en el recuadro de Mañana, con el color de su dueño. Un evento de pasado mañana no aparece.
- [x] Tocar un evento normal abre `/calendario/[id]`.
- [x] El cumpleaños de un integrante cuya fecha es hoy aparece en Hoy como "Cumpleaños de <nombre>", sin crearlo a mano, y no se puede tocar: no es un enlace ni un botón en web ni en móvil.
- [x] Un evento familiar que crea otra persona aparece en Inicio sin recargar. Uno personal de otra persona nunca aparece.
- [x] Listas activas muestra solo listas con pendientes, las familiares primero, hasta 4. Al tachar el último pendiente, la lista sale del bloque en vivo.
- [x] Notas muestra hasta 3, con las fijadas primero (RF-24).
- [x] En una familia recién creada, el Administrador ve "Invitar a tu familia" y la acción lleva a `/familia/invitar`.
- [x] Inicio no muestra ningún bloque, espacio ni aviso de Finanzas.
- [x] Si falla la lectura de un bloque, ese bloque muestra su error con Reintentar y los demás se siguen viendo. (Por construcción: cada bloque tiene su lectura y su `BannerError`; la e2e no fuerza errores.)
- [x] Todo lo tocable mide al menos 44 × 44, y los títulos de bloque son encabezados que lee el lector de pantalla. (Revisado en el código; falta VoiceOver y TalkBack en un teléfono.)
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` y todos los `*.e2e.mjs` pasan en CI, y el bundle de Android se genera. (Para que las pruebas de las otras secciones no tomen las tarjetas del Inicio oculto, `irA` espera a que la sección quede como actual y las ayudas que tocan tarjetas solo toman lo visible.)
- [x] No hay migraciones nuevas ni cambios en `tipos.generados.ts`.

## Decisiones

- **Sí:** reusar las funciones de datos y las escuchas de Calendario, Listas y Notas, sin crear `datos/inicio.ts`. Lo nuevo son solo reglas puras de selección y orden.
- **Sí:** cada bloque carga y falla por su cuenta. Un error en Notas no debe esconder el calendario del día.
- **Sí:** Hoy y Mañana, como dice RF-11. Pasado mañana y después se ven en Calendario, en la vista Agenda.
- **No:** bloque de Finanzas en esta spec, ni siquiera con "llega pronto". Lo agrega la spec de Finanzas con datos reales: pagos por vencer en 7 días y total del mes. *(Decidido por el usuario el 2026-12-18.)*
- **No:** tocar un cumpleaños automático en Inicio. Es de solo lectura, como en Calendario, y se muestra como "Cumpleaños de <nombre>". Los cumpleaños creados a mano sí se tocan, porque son eventos normales. *(Decidido por el usuario el 2026-12-18.)*
- **No:** guardar un resumen en la base ni crear una vista. Las tres lecturas ya existen y van en paralelo.
- **Sí:** se quedan "Eres <rol>." y el nombre de la familia. Hay pruebas que los usan y ayudan al Menor a saber qué ve.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Un evento de todo el día cae en el día equivocado por la zona horaria | Usar `fechaLocal` y `claveDia` de `dominio/calendario.ts`, ya probadas en la SPEC 03, y cubrirlo en `inicio.test.ts`. |
| Tres escuchas Realtime más por pantalla, además de las de cada sección | Inicio crea sus escuchas al montarse y las cierra al desmontarse. Con `cacheComponents`, si la página queda oculta (`<Activity>`), los efectos se limpian y vuelven a correr al mostrarse. Se verifica en la e2e. |
| `cacheComponents` deja Inicio oculto con datos viejos | Al volver a mostrarse, cada bloque relee (mismo efecto de arriba). |
| La e2e depende de la hora del día (un evento "hoy" a las 23:59) | Crear los eventos de la prueba como de todo el día o a mediodía, y calcular "hoy" y "mañana" con la zona del navegador de Playwright. |
| `listarNotas` lee todas las notas para mostrar 3 | Es aceptable en la V1 (una familia). Si crece, se agrega un `limit` en la consulta. |
| Al reusar `FilaEvento` o `Piezas`, la línea de tiempo pide otro diseño | Adaptarlos con una prop de variante en vez de copiarlos, para que Calendario e Inicio sigan pintando igual el cumpleaños automático. |

## Lo que **no** entra en esta spec

- El bloque de Finanzas en Inicio: pagos por vencer y total del mes (spec de Finanzas).
- Avisos de actividad y push (spec 05).
- Personalizar los bloques.
- Prueba en teléfono (VoiceOver, TalkBack, letra grande), que se registra en `docs/fase-3.md` como pendiente.

Cada uno, si llega, va en su propia spec.
