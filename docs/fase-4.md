# Fase 4: finanzas

La fase va en siete specs: gastos de la casa (07), dividir y liquidar (08), compra como gasto (09), cuentas compartidas (10), cuentas por pagar (11), dinero del Menor (12) y finanzas personales (13). Cada una agrega su apartado a Finanzas cuando llega; no hay apartados vacíos.

## Gastos de la casa (SPEC 07)

- **Qué hace**:
  - Registrar un gasto con solo el monto. Por defecto queda en Otros, pagado por mí, hoy y para toda la casa. Fecha, Para quién y Nota están en "Más opciones".
  - Ver los gastos por mes, con el total, una barra por categoría y filtros por categoría y por quién pagó. Se ven meses anteriores, no futuros.
  - Cualquier adulto edita o borra cualquier gasto. El de alguien que ya salió conserva su nombre y se puede corregir.
  - Inicio tiene un bloque Finanzas, solo para adultos: lo gastado del 1 a hoy y el mes anterior completo (RF-29).
- **Menor**: ve los gastos hechos para él y registra los suyos, siempre pagados por él y para él. No los edita ni borra. Cuentan en el total de la casa.
- **Sin cambios en vivo**: se lee al abrir, al guardar y al volver a la app. Además se refresca a mano: deslizar hacia abajo en móvil (`refrescar` en `Pantalla`) y el botón Actualizar en web.
- **No duplicar dinero**:
  - El formulario pone el id una sola vez y la RPC `guardar_gasto` se puede repetir. Si se perdió la respuesta, volver a tocar Guardar no crea otro gasto.
  - Si entre los dos intentos se cambió algo, queda lo último que se escribió. A un Menor, que no edita, se le avisa que ya se había guardado.
  - Editar un gasto que alguien borró falla con un aviso: no lo revive, a diferencia de los eventos.
- **Fechas**: la fecha de un gasto es un día ("2026-12-18") y siempre la manda la app con el día local. `current_date` corre en UTC y de noche ya es mañana.
- **Base** (`supabase/migrations/20261219000001_gastos.sql`):
  - RPC `guardar_gasto` y `resumen_gastos`, las dos con los permisos de quien llama;
  - límites de nota (200) y de monto ($9,999,999.99);
  - `creado_por` y `familia_id` de un gasto ya no se pueden reescribir.
- **Dónde está**:
  - dominio y datos en `packages/compartido/src/{dominio,datos}/gastos.ts`;
  - pantallas en `apps/web/src/secciones/finanzas/` y `apps/movil/src/secciones/finanzas/`, con rutas `/finanzas`, `/finanzas/nuevo` y `/finanzas/[id]` en las dos apps.
- **Categorías**: las seis que crea `crear_familia`. Su ícono es la clave guardada en `categoria.icono`; una desconocida usa el de Otros. Editarlas va en otra spec.
- **Pruebas**: `supabase/tests/database/10_gastos.test.sql`, `packages/compartido/test/gastos.test.ts` y `apps/web/pruebas/finanzas.e2e.mjs`.
- **Para la SPEC 08**: las divisiones entran a `guardar_gasto` como parámetro con valor por defecto, para que un APK anterior pueda seguir guardando.

## Finanzas personales (SPEC 13)

- **Qué hace**: cada adulto registra sus ingresos y gastos y ve, por mes, Ingresos, Gastos y la diferencia con palabras ("Te quedan $2,300.00"). Está en Finanzas, en el control **De la casa / Mío**; Finanzas abre en De la casa.
- **Privado** (RN-06): solo lo ve su dueño, ni quien administra. No suma en el total de la casa ni en Inicio, y no pasa por la bitácora, que ven los adultos. La barrera es la RLS de `movimiento_personal`.
- **Cambio de cuenta**: las pantallas usan el id de la persona como `key`, para que en el portal no quede nada de la anterior en una página oculta (`cacheComponents`).
- **Menor**: no ve el control, y `/finanzas/personal` lo regresa a Finanzas. Es una decisión de la interfaz; la base lo permitiría.
- **Categorías fijas**: en gastos, las seis de la casa; en ingresos, Sueldo, Negocio, Regalo y Otros. Se guarda la clave, no el nombre, y una desconocida se ve como Otros.
- **No duplicar dinero**: el alta es un `upsert` con el id que pone el formulario. No hizo falta una RPC, porque solo el dueño escribe. Editar algo ya borrado avisa y no lo revive.
- **El + sigue siendo de la casa**: lo personal se registra desde Mío.
- **Base** (`supabase/migrations/20261220000001_finanzas_personales.sql`): solo límites de nota (200), categoría (40) y monto ($9,999,999.99).
- **Dónde está**:
  - dominio y datos en `packages/compartido/src/{dominio,datos}/finanzasPersonales.ts`; los meses, los íconos y `nuevoId` son los de la SPEC 07;
  - pantallas en `src/secciones/finanzas-personales/` de cada app, con rutas `/finanzas/personal`, `/finanzas/personal/nuevo` y `/finanzas/personal/[id]`;
  - el control, en `src/secciones/finanzas/ControlFinanzas.tsx`.
- **Pruebas**: `supabase/tests/database/11_finanzas_personales.test.sql`, `packages/compartido/test/finanzasPersonales.test.ts` y `apps/web/pruebas/finanzas-personales.e2e.mjs`.

## Sin probar

- Finanzas en el teléfono: teclado decimal del monto, elegir categoría y personas en la hoja, la fecha con tope en hoy, deslizar para refrescar (también con el mes vacío), editar, borrar con la alerta del sistema, regresar a Finanzas desde el +, VoiceOver, TalkBack y letra grande.
- Finanzas personales en el teléfono: cambiar entre De la casa y Mío (también con el botón atrás de Android y al tocar la pestaña), teclado decimal, categoría, fecha, deslizar para refrescar, borrar con la alerta del sistema, entrar con otra cuenta en el mismo teléfono, VoiceOver, TalkBack y letra grande.
