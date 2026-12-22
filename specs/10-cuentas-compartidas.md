# SPEC 10 — Cuentas compartidas y pagar un gasto desde una cuenta

> **Estado:** Aprobado (pedido del dueño el 2026-12-22: redactar las SPEC 10 a 12 y aplicarlas en cola)
> **Depende de:** SPEC 07, 08 y 09, ya fusionadas en `main`
> **Fecha:** 2026-12-22
> **Objetivo:** Que la familia lleve sus cuentas del banco compartidas (saldo y movimientos) y que un gasto pagado desde una de ellas se refleje en su saldo, en web y móvil.

## Por qué existe esta spec

Es la cuarta de la Fase 4. La SPEC 11 (cuentas por pagar) la necesita para registrar desde qué cuenta se pagó (RF-31, RN-13).

Cubre estos requerimientos:

- **RF-34** (Debe): registrar una cuenta compartida con nombre, banco, últimos 4 dígitos y saldo inicial. "Nunca se piden ni guardan el número completo, CLABE ni contraseñas del banco".
- **RF-35** (Debe): registrar movimientos a mano: depósito, retiro y transferencia entre cuentas. "Dada una transferencia de $1,000 de una cuenta a otra, entonces una baja y la otra sube en la misma cantidad".
- **RF-36** (Debe): ver saldo actual e historial de movimientos. "El saldo mostrado es siempre el saldo inicial más los movimientos (RN-13)".
- **RN-13**: el saldo es el saldo inicial más sus movimientos; cada gasto pagado desde esa cuenta crea su movimiento.
- **RF-26**, resto: la cuenta de origen de un gasto, que la SPEC 07 dejó fuera.

La base ya tiene desde la Fase 2 `cuenta_compartida`, `movimiento` (con `gasto_id` único y `transferencia_id`) y `gasto.cuenta_compartida_id`, con RLS de solo adultos y bitácora. Al revisarlas contra esta spec aparecieron estos problemas:

1. **Nada crea el movimiento de un gasto.** RN-13 pide que un gasto pagado desde una cuenta baje su saldo, y hoy solo existe la columna.
2. **Una transferencia son dos filas sueltas.** Se puede guardar la salida sin la entrada, o con montos distintos.
3. **El movimiento de un gasto se puede editar o borrar a mano**, y dejaría de coincidir con el gasto.
4. **Faltan límites**: nombre y banco sin largo máximo, montos sin tope, nota sin largo, y `movimiento.fecha` usa `current_date` (UTC).

## Alcance

**Dentro:**

- **Cuentas** (`/finanzas/cuentas`, adultos).
  - Una fila por cuenta: nombre, banco y "•••• 1234", y su saldo actual. Arriba, el total de todas.
  - **Nueva cuenta** (`/finanzas/cuentas/nueva`): Nombre (obligatorio), Banco, Últimos 4 dígitos y Saldo inicial (puede ser 0). El campo de dígitos solo acepta 4 números y dice "Solo los últimos 4. Nunca pongas el número completo ni la CLABE".
  - **Editar y borrar** desde el detalle. Borrar avisa: "Se borran sus 12 movimientos. Los gastos pagados desde ella se quedan, sin cuenta".
- **Una cuenta** (`/finanzas/cuentas/[id]`): saldo actual en grande, botones **Depósito**, **Retiro** y **Transferir**, y el historial de movimientos, del más reciente al más antiguo, agrupado por día. Cada movimiento dice tipo, nota y monto con signo en texto ("Retiro de $620.00", no solo un "−" o un color).
- **Movimientos a mano** (`/finanzas/cuentas/[id]/movimiento?tipo=…`): Monto, y en "Más opciones" Fecha y Nota.
  - **Transferir** pide además la cuenta destino. Crea la salida y la entrada juntas, con el mismo monto y fecha.
  - Un movimiento a mano se puede borrar desde el historial (con confirmación). Borrar una mitad de transferencia borra las dos.
  - No se editan: para corregir, se borra y se registra de nuevo.
- **Pagar un gasto desde una cuenta**: el formulario de gasto (SPEC 07) gana **Desde qué cuenta** en "Más opciones", con "Ninguna" por defecto.
  - Un gasto con cuenta crea su retiro en esa cuenta, con la fecha y el monto del gasto y la nota "Gasto: Comida".
  - Editar el gasto (monto, fecha, cuenta) actualiza ese movimiento; quitarle la cuenta lo borra; borrar el gasto lo borra.
  - En el historial de la cuenta, el retiro de un gasto dice "Gasto" y abre el gasto. No se borra desde la cuenta.
  - En el detalle del gasto: "Pagado desde Nómina •••• 1234".
- **Apartado en Finanzas**: en De la casa, una tarjeta **Cuentas** con cada cuenta y su saldo, y "Ver todo". Solo aparece si la familia tiene al menos una cuenta; si no, un enlace discreto "Agregar una cuenta compartida" al final de la página.
- **Menor**: no ve cuentas ni el campo Desde qué cuenta, y `/finanzas/cuentas` lo regresa a Finanzas (la base ya lo impide).
- **Estados de toda pantalla**: esqueleto, vacío con acción, error con Reintentar, Actualizar en web y deslizar para refrescar en móvil.
- **Paridad** web y móvil. **Pruebas**: pgTAP, vitest y `apps/web/pruebas/cuentas.e2e.mjs`.

**Fuera:**

- Conectar con el banco o importar estados de cuenta.
- Pagar desde una cuenta la compra de una lista (SPEC 09): se puede editar el gasto después y elegir la cuenta.
- Cuentas personales (las de cada quien van en finanzas personales).
- Editar movimientos.

## Modelo de datos

No hay tablas nuevas. **Una migración nueva**, `20261223000001_cuentas_compartidas.sql`:

- **Límites**: `cuenta_compartida.nombre` de 1 a 40, `banco` hasta 40, `saldo_inicial_centavos` hasta 999,999,999 (puede ser 0); `movimiento.monto_centavos` hasta 999,999,999 y `nota` hasta 200.
- **`privado.sincronizar_movimiento_de_gasto()`**: disparador `after insert or update or delete` en `gasto`, `security definer`. Con `cuenta_compartida_id`, crea o actualiza el retiro ligado (`movimiento.gasto_id`) con el monto y la fecha del gasto; sin cuenta, lo borra.
- **Movimientos de gasto protegidos**: un disparador rechaza con `42501` el `update` o `delete` directo de un movimiento con `gasto_id`, salvo cuando lo hace el disparador anterior (marca de sesión `kasa.sincronizando`).
- **Transferencias**: `public.transferir(p_id uuid, p_origen uuid, p_destino uuid, p_monto bigint, p_fecha date, p_nota text) returns jsonb`, `security invoker`. Crea las dos mitades con el mismo `transferencia_id` (= `p_id`). Repetible: si ya existe, la devuelve. Cuentas distintas y de la misma familia.
- **Borrar una mitad borra la otra**: disparador `after delete` en `movimiento` por `transferencia_id`.
- **`public.guardar_movimiento(p_id uuid, p_cuenta uuid, p_tipo tipo_movimiento, p_monto bigint, p_fecha date, p_nota text) returns jsonb`**: depósito o retiro a mano, repetible con el id del formulario. Rechaza los tipos de transferencia.
- **`public.saldos_cuentas(p_familia uuid) returns table (cuenta_id uuid, saldo_centavos bigint)`**: `security invoker`, `stable`. Saldo inicial + depósitos + entradas − retiros − salidas (RN-13).
- **`guardar_gasto`** gana un último parámetro `p_cuenta jsonb default null`: `null` conserva la cuenta en una edición (y no pone ninguna en un alta), `{"id": null}` la quita, `{"id": "…"}` la pone. La cuenta debe ser de la familia (ya lo revisa `validar_misma_familia`). Se borra la versión anterior; las llamadas de 9 y 10 parámetros siguen funcionando.
- **Fechas**: la app manda el día local; se rechaza una fecha posterior a `current_date + 1`.

`pnpm db:types` regenera los tipos. En `packages/compartido`: `dominio/cuentas.ts` (`CuentaCompartida`, `Movimiento`, borradores, validar, `textoMovimiento`, `textoUltimos4`, saldo total, agrupar por día) y `datos/cuentas.ts` (`listarCuentas`, `leerSaldosCuentas`, `crearCuenta`, `editarCuenta`, `borrarCuenta`, `listarMovimientos`, `registrarMovimiento`, `transferir`, `borrarMovimiento`). `transferir` y `guardar_movimiento` van a `RPC_REPETIBLES`.

## Plan de implementación

1. **Migración y pgTAP** (`supabase/tests/database/14_cuentas_compartidas.test.sql`): saldo con todos los tipos; transferencia de $1,000 (una baja, otra sube); repetir no duplica; un gasto con cuenta crea, mueve y borra su retiro; nadie edita ni borra a mano el movimiento de un gasto; borrar media transferencia borra la otra; Menor y otra familia no ven ni escriben; límites y fecha.
2. **Dominio y datos** con `test/cuentas.test.ts`.
3. **Web**: `src/secciones/cuentas/` (lista, detalle, formularios de cuenta y de movimiento, tarjeta) con rutas `/finanzas/cuentas`, `/nueva`, `/[id]`, `/[id]/editar` y `/[id]/movimiento`; Desde qué cuenta en `EditorGasto` y "Pagado desde" en `VerGasto`.
4. **Móvil**: lo mismo en `apps/movil/src/secciones/cuentas/` y `(pestanas)/finanzas/cuentas/`.
5. **Pruebas de punta a punta**: `apps/web/pruebas/cuentas.e2e.mjs`.
6. **Documentación**: `docs/fase-4.md`.

## Criterios de aceptación

- [ ] Ana registra "Nómina", Banorte, 1234, saldo inicial $10,000. La lista dice "•••• 1234" y $10,000.00, y en ningún lado se pide más que 4 dígitos.
- [ ] Un depósito de $2,000 y un retiro de $500 dejan el saldo en $11,500.00.
- [ ] Transferir $1,000 de Nómina a Ahorro: Nómina baja $1,000 y Ahorro sube $1,000. Borrar una mitad borra las dos.
- [ ] Un gasto de $620 de Casa pagado desde Nómina baja su saldo $620 y aparece en su historial como "Gasto", con enlace al gasto.
- [ ] Cambiar ese gasto a $700 o a otra cuenta mueve el retiro; quitarle la cuenta o borrarlo lo quita.
- [ ] El retiro de un gasto no se puede borrar ni editar desde la cuenta, ni consultando la base directo.
- [ ] Repetir el guardado de una transferencia o de un movimiento no lo duplica.
- [ ] Sofía (Menor) no ve cuentas ni el campo Desde qué cuenta, y la base se lo niega.
- [ ] El APK anterior sigue guardando gastos.
- [ ] Todo lo tocable mide al menos 44 × 44, y el signo de un movimiento se dice con texto.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

Tomadas al redactar, para revisar en el PR:

- **El movimiento de un gasto lo mantiene la base.** Así el saldo nunca se descuadra con los gastos (RN-13), ni desde un APK anterior.
- **Movimientos a mano sin edición.** Se borran y se registran de nuevo, como los pagos de la SPEC 08.
- **El saldo puede quedar negativo.** Pasa en la vida real (un sobregiro), y se dice con texto: "−$120.00, en números rojos".
- **Sin tarjeta vacía.** La tarjeta Cuentas solo aparece si hay alguna; antes, un enlace discreto al final de Finanzas.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cambiar otra vez la firma de `guardar_gasto` | Parámetro con valor por defecto; pgTAP llama con 9 y 10 parámetros. |
| El disparador y los permisos del movimiento de un gasto se pisan | Una marca de sesión distingue al disparador; pgTAP cubre los dos caminos. |
| La app móvil solo se valida en CI | Lo que falte probar en un teléfono va a `docs/fase-4.md`. |
