# Fase 4: finanzas

La fase va en siete specs: gastos de la casa (07), dividir y liquidar (08), compra como gasto (09), cuentas compartidas (10), cuentas por pagar (11), dinero del Menor (12) y finanzas personales (13). Cada una agrega su apartado a Finanzas cuando llega; no hay apartados vacíos. Con la 12, las siete están implementadas.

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

## Dividir y liquidar (SPEC 08)

- **Qué hace**:
  - En "Más opciones" de un gasto, **Dividir**: No dividir, Partes iguales o Por porcentaje, entre adultos de la familia. Cada quien ve su parte mientras se llena.
  - El siguiente gasto propone la última forma que usó quien registra, y lo dice sin abrir "Más opciones" ("Se divide entre tú y Luis, partes iguales"). "No dividir" también se recuerda.
  - **Quién debe a quién** (`/finanzas/saldos`): neto por par, los míos primero, con Registrar pago, que abre el formulario lleno con ese saldo. Debajo, el historial de pagos, que se borran pero no se editan.
  - En De la casa, una tarjeta con hasta tres saldos y Ver todo. Solo aparece si la familia ya dividió algo o registró algún pago.
  - Al registrar un pago, avisa a quien pagó y a quien recibió, menos a quien lo registró. Su preferencia es **Pagos entre la familia** en Perfil → Avisos.
- **Menor**: no participa en divisiones, no ve saldos ni el interruptor, y `/finanzas/saldos` lo regresa a Finanzas. En la base, `guardar_gasto` no lo acepta como participante y `saldos_familia` no le devuelve nada.
- **Las partes las calcula la base** (`privado.calcular_division`): cada parte hacia abajo y lo que sobra a quien pagó o, si no participa, al de id menor (RN-09). `calcularPartes` en `dominio/division.ts` repite la regla solo para la vista previa, con los mismos casos que la prueba pgTAP.
- **Las partes siempre suman el total**: un disparador diferido lo revisa al terminar cada transacción, también si alguien escribe directo en `division` o cambia el monto de un gasto dividido. En pgTAP se fuerza con `set constraints all immediate`.
- **APK anterior**: `guardar_gasto` ganó `p_division` con valor por defecto. Sin ella, un alta queda sin dividir y una edición recalcula las partes con la forma guardada (`division.porcentaje`).
- **No duplicar dinero ni avisos**: `guardar_liquidacion` se repite con el id que pone el formulario, como `guardar_gasto`, y está en `RPC_REPETIBLES`. Si el reintento de un alta encuentra otra división, se guarda la última.
- **Quien ya salió**: sus partes se conservan y se recalculan; no se le agrega a una división nueva. Su saldo se sigue viendo, con "ya no está en la familia", y se le puede liquidar.
- **Bitácora**: `division` entra con el id del gasto como registro. Un pago queda con `creado_por`, que nadie reescribe.
- **Base** (`supabase/migrations/20261221000001_dividir_y_liquidar.sql`): `division.porcentaje`, `liquidacion.creado_por`, la revisión de la suma, `guardar_gasto` con división, `saldos_familia`, `guardar_liquidacion`, el aviso `liquidacion` y las ramas nuevas de `validar_misma_familia` y `registrar_bitacora`.
- **Dónde está**:
  - dominio en `packages/compartido/src/dominio/{division,saldos}.ts` y datos en `datos/saldos.ts`; `crearGasto` y `editarGasto` reciben la división y devuelven `{ gasto, partes }`;
  - el campo en `src/secciones/finanzas/CampoDivision.tsx` de cada app; saldos y pagos en `src/secciones/saldos/`, con rutas `/finanzas/saldos` y `/finanzas/saldos/nuevo`.
- **Pruebas**: `supabase/tests/database/12_dividir_y_liquidar.test.sql`, `packages/compartido/test/{division,saldos}.test.ts` y `apps/web/pruebas/saldos.e2e.mjs`.
- **Probado en el teléfono** (2026-12-21): dividir con las casillas y el teclado numérico, la propuesta de la última forma, Quién debe a quién, registrar y borrar un pago y el aviso.

## Compra como gasto (SPEC 09)

- **Qué hace**: en una lista de Compras de la familia, un adulto toca **Registrar como gasto** debajo del total de lo tachado. Se abre el formulario de gasto ya lleno: el total, Comida (u Otros), pagué yo, hoy, para toda la casa, la lista como nota y la propuesta de dividir de la SPEC 08. Al guardar se crea el gasto y se ligan los tachados, y se regresa a la lista con "Compra registrada como gasto" y Ver gasto.
- **No contar dos veces** (RN-17): un artículo ligado dice "En un gasto" (que abre el gasto), no se desmarca ni cambia de precio, y ya no suma en el total. Borrar el gasto los desliga y vuelven a sumar; la confirmación lo dice.
- **Qué se liga**: los tachados sin ligar que había al abrir el formulario, tengan precio o no. Si alguien registró parte de ellos mientras tanto, no se guarda nada y se avisa. El monto se puede cambiar para que coincida con el ticket.
- **Solo listas familiares y solo adultos**. La compra de una lista personal iría a las finanzas personales; queda para después. Un Menor tacha, pero no ve el botón.
- **No duplicar dinero**: `registrar_compra` crea el gasto con `guardar_gasto` (alta con el id del formulario) y liga con `privado.ligar_articulos`, en una sola transacción. Repetirla no crea otro gasto. Está en `RPC_REPETIBLES`.
- **Base** (`supabase/migrations/20261222000001_compra_como_gasto.sql`): `public.registrar_compra` y `privado.ligar_articulos`, `security definer` porque `gasto_id` no se puede escribir desde la API; revisa ella misma la lista, el rol y el gasto, y bloquea los artículos (`for update`).
- **Dónde está**:
  - dominio en `packages/compartido/src/dominio/compras.ts` y datos en `datos/compras.ts`;
  - la pantalla en `src/secciones/listas/RegistrarCompra.tsx` de cada app, con la ruta `/listas/[id]/gasto`. En móvil, la lista pasó a la carpeta `listas/[id]/`.
- **De paso**: en la lista, el renglón Precio/Cantidad ya no se sale de la tarjeta en un teléfono angosto.
- **Pruebas**: `supabase/tests/database/13_compra_como_gasto.test.sql`, `packages/compartido/test/compras.test.ts` y `apps/web/pruebas/compras.e2e.mjs`.
- **Probado en un teléfono Android** (2026-12-23): el botón debajo del total, el formulario lleno y su texto de artículos, guardar y regresar a la lista con Ver gasto, "En un gasto" y que no se desmarque, el aviso si alguien se adelantó, el detalle del gasto con su lista, borrar con la alerta del sistema, TalkBack y letra grande. VoiceOver espera un iPhone.

## Cuentas compartidas (SPEC 10)

- **Qué hace**: cuentas del banco de la casa (nombre, banco, últimos 4 dígitos y saldo inicial) en `/finanzas/cuentas`, con su saldo, el total y el historial. Depósito, Retiro y Transferir; un movimiento a mano se borra (una transferencia, entera) pero no se edita. En De la casa, una tarjeta Cuentas; sin cuentas, solo un enlace para agregar la primera.
- **Nunca más de 4 dígitos** (RF-34): el campo no acepta más y la base tampoco.
- **Pagar un gasto desde una cuenta** (RN-13): "Desde qué cuenta" en "Más opciones" del gasto. La base crea, mueve y borra su retiro (`privado.sincronizar_movimiento_de_gasto`), y nadie lo toca a mano: en la cuenta dice "Gasto" y abre el gasto, que dice "Pagado desde Nómina •••• 1234".
- **APK anterior**: `guardar_gasto` ganó `p_cuenta` con valor por defecto; sin ella, una edición conserva la cuenta.
- **No duplicar dinero**: `guardar_movimiento` y `transferir` se repiten con el id del formulario y están en `RPC_REPETIBLES`.
- **Menor**: no ve cuentas ni el campo; `/finanzas/cuentas` lo regresa a Finanzas.
- **Base** (`supabase/migrations/20261223000001_cuentas_compartidas.sql`): límites, el retiro de un gasto y su protección, transferencias enteras, `guardar_movimiento`, `transferir`, `saldos_cuentas` y `guardar_gasto` con cuenta.
- **Dónde está**: dominio en `packages/compartido/src/dominio/cuentas.ts` y datos en `datos/cuentas.ts`; pantallas en `src/secciones/cuentas/` de cada app, con rutas `/finanzas/cuentas`, `/nueva`, `/[id]` (editar ahí mismo) y `/[id]/movimiento?tipo=`.
- **Pruebas**: `supabase/tests/database/14_cuentas_compartidas.test.sql`, `packages/compartido/test/cuentas.test.ts` y `apps/web/pruebas/cuentas.e2e.mjs`.
- **Probado en un teléfono Android** (2026-12-23): crear una cuenta con el teclado numérico de los dígitos, depósito, retiro y transferir con la hoja de cuentas, borrar con la alerta del sistema, deslizar para refrescar, Desde qué cuenta en un gasto y el retiro que crea, TalkBack y letra grande. VoiceOver espera un iPhone.

## Cuentas por pagar (SPEC 11)

- **Qué hace**: en `/finanzas/por-pagar`, Vencidas (en rojo #C93B3B y con la palabra), Pendientes por fecha y Pagadas de los últimos 60 días. Nueva desde la página o desde el + (**Por pagar**, solo adultos): Nombre, Monto, Fecha límite y, en "Más opciones", Repetir (cada mes, cada 2 meses, cada año) y Avisar (sin aviso, el mismo día, 1, 3 o 7 días antes).
- **Pagar en un paso** (RF-31): quién, fecha, monto (puede variar; la siguiente conserva el original), Registrar el gasto (activado, RN-12) con su categoría (Casa) y Desde qué cuenta (SPEC 10, que crea el retiro, RN-13). Si se repite, crea la siguiente con el día original (RN-11). **Deshacer pago** la regresa, borra su gasto y la siguiente si nadie la tocó.
- **Avisos** (RF-33, RF-44): `avisos_preparar` llama a `privado.avisar_pagos`, que avisa a los adultos el día que toca desde las 9:00 de la familia ("Luz vence en 3 días: $620.00") y marca Vencida al día siguiente del límite con un solo aviso. Interruptor **Pagos por vencer** en Perfil → Avisos. Una cuenta que se crea ya vencida no avisa que venció.
- **Inicio** (RF-11): bloque Por pagar para adultos con lo vencido y lo que vence en 7 días; sin nada, no aparece. En Finanzas, una tarjeta Por pagar.
- **No duplicar**: `guardar_cuenta_por_pagar` y `pagar_cuenta` se repiten con el id del formulario (y el del gasto).
- **Menor**: no ve nada de esto, ni la acción del +.
- **Base** (`supabase/migrations/20261224000001_cuentas_por_pagar.sql`): columnas del aviso, del pago, `dia_original` y `siguiente_id`; `guardar_cuenta_por_pagar`, `pagar_cuenta`, `deshacer_pago`, `resumen_por_pagar`, `privado.siguiente_fecha`, `privado.avisar_pagos` y el tipo de aviso `pago`.
- **Dónde está**: dominio en `packages/compartido/src/dominio/porPagar.ts` y datos en `datos/porPagar.ts`; pantallas en `src/secciones/por-pagar/` de cada app, con rutas `/finanzas/por-pagar`, `/nueva`, `/[id]` (se edita ahí mismo) y `/[id]/pagar`. La acción del + tiene `soloAdultos` y `accionesParaRol` la filtra.
- **Pruebas**: `supabase/tests/database/15_cuentas_por_pagar.test.sql`, `packages/compartido/test/porPagar.test.ts` y `apps/web/pruebas/por-pagar.e2e.mjs`.
- **Probado en un teléfono Android** (2026-12-23): crear desde el +, la fecha límite con el selector, Repetir y Avisar en hojas, que llegue el push a las 9:00 y al tocarlo abra la cuenta, pagar con la casilla y la hoja de cuentas, deshacer con la alerta del sistema, el bloque de Inicio, TalkBack y letra grande. VoiceOver espera un iPhone.

## Dinero del Menor (SPEC 12)

- **Qué hace**: los adultos le dan dinero a un Menor (**Dar dinero**: monto, concepto con Domingo por defecto y sugerencias, fecha) desde **Dinero de Sofía** (`/finanzas/menores/[id]`), con su saldo, su historial y **Registrar compra para Sofía**, que abre el gasto con Para quién ya elegido. En De la casa, la tarjeta **Dinero de los menores** con cada uno y su saldo, si la familia tiene alguno.
- **El Menor** ve arriba de Finanzas **Tu dinero** ("Te quedan $150.00"; si se pasó, "Te pasaste por $20.00") con lo último, y Ver todo abre su historial. Sigue sin ver nada de la familia (RF-40). Recibe un aviso cuando le dan dinero ("Te dieron $200.00: Domingo", tipo `familia`).
- **El saldo** (RF-41): lo que se le dio menos los gastos que pagó él. Lo que un adulto le compra sale en su historial como "Te compraron", pero no baja su saldo. Lo calcula `dinero_menor`, que a un Menor solo le responde el suyo.
- **No duplicar**: `dar_dinero` se repite con el id del formulario. Lo que se dio no se edita: se borra (con confirmación) y se da de nuevo.
- **Base** (`supabase/migrations/20261225000001_dinero_del_menor.sql`): `asignacion.creado_por`, límites, bitácora, `dar_dinero`, `dinero_menor` y el aviso al Menor.
- **Dónde está**: dominio en `packages/compartido/src/dominio/dineroMenor.ts` y datos en `datos/dineroMenor.ts`; pantallas en `src/secciones/menores/` de cada app, con rutas `/finanzas/menores/[id]` y `/[id]/dar`. `/finanzas/nuevo?para=` deja elegido Para quién.
- **Pruebas**: `supabase/tests/database/16_dinero_del_menor.test.sql`, `packages/compartido/test/dineroMenor.test.ts` y `apps/web/pruebas/menores.e2e.mjs`.
- **Probado en un teléfono Android** (2026-12-23): Tu dinero como Menor, el aviso al recibir dinero, Dar dinero con los conceptos sugeridos, Registrar compra para un Menor, borrar con la alerta del sistema, TalkBack y letra grande. VoiceOver espera un iPhone.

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

## Probado en el teléfono

- 2026-12-21: Gastos de la casa (SPEC 07) y Finanzas personales (SPEC 13) pasaron la prueba en el teléfono: teclado decimal, hojas para elegir categoría y personas, fecha con tope en hoy, deslizar para refrescar, editar, borrar con la alerta del sistema, cambiar entre De la casa y Mío, entrar con otra cuenta, lectores de pantalla y letra grande.
- 2026-12-21: Dividir y liquidar (SPEC 08) pasó la prueba en el teléfono.
- 2026-12-23: Compra como gasto (SPEC 09), Cuentas compartidas (SPEC 10), Cuentas por pagar (SPEC 11) y Dinero del Menor (SPEC 12) pasaron la prueba en un teléfono Android. VoiceOver y todo lo de iPhone esperan la cuenta de Apple Developer.
