# SPEC 11 — Cuentas por pagar, sus avisos y su bloque en Inicio

> **Estado:** Aprobado (pedido del dueño el 2026-12-22: redactar las SPEC 10 a 12 y aplicarlas en cola)
> **Depende de:** SPEC 10 (cuentas compartidas), para registrar desde qué cuenta se pagó
> **Fecha:** 2026-12-22
> **Objetivo:** Que la familia anote lo que tiene que pagar (luz, renta, colegiatura), le llegue un aviso antes de la fecha, vea en Inicio lo que vence pronto, y al pagarlo se registre el gasto sin escribirlo de nuevo.

## Por qué existe esta spec

Es la quinta de la Fase 4 y cierra RF-11 (el resumen de Inicio) y RF-44 (avisos de pagos).

Cubre estos requerimientos:

- **RF-30** (Debe): crear una cuenta por pagar con nombre, monto, fecha límite y recordatorio. "Dada la luz por $620 con límite el 20, entonces aparece en 'Por pagar' ordenada por fecha".
- **RF-31** (Debe): marcar como pagada, con quién pagó y desde qué cuenta. "Se crea el gasto ligado una sola vez (RN-12) y el movimiento de cuenta si aplica (RN-13)".
- **RF-32** (Debe): repetir cada mes, cada 2 meses o cada año. "Dada una cuenta mensual pagada, entonces se crea la del mes siguiente con la misma fecha y monto (RN-11)".
- **RF-33** (Debe): estados Pendiente, Pagada y Vencida, con aviso de vencida. "Al día siguiente del límite pasa a Vencida, se muestra en rojo #C93B3B y se avisa".
- **RF-44** (Debe): avisos de pagos por vencer. "Con recordatorio 3 días antes, los Miembros y el Administrador reciben el aviso ese día a las 9:00 hora de la familia".
- **RF-11** (Debe), resto: "pagos por vencer en 7 días" en Inicio. "Un Miembro lo ve sin navegar; un Menor no lo ve".
- **RN-11** y **RN-12**.

La base tiene `cuenta_por_pagar` desde la Fase 2 (nombre, monto, `fecha_limite`, `regla_repeticion`, `estado`, `gasto_id` único) con RLS de solo adultos y bitácora. Faltan:

1. **El recordatorio.** `recordatorio` es por persona y la SPEC 05 lo usa para eventos; RF-44 avisa a todos los adultos, así que conviene guardarlo en la propia cuenta.
2. **Pagar en un solo paso.** Marcar pagada, crear el gasto (con su movimiento, SPEC 10) y crear la siguiente debe pasar junto y sin duplicar.
3. **Vencida.** Nada cambia el estado ni avisa.
4. **La repetición se corre.** Sumar un mes al 31 de enero da el 28 de febrero, y de ahí en adelante el 28. Hay que recordar el día original.
5. **Límites**: nombre sin largo máximo, monto sin tope, regla de repetición libre.

## Alcance

**Dentro:**

- **Por pagar** (`/finanzas/por-pagar`, adultos): primero las **Vencidas** (en rojo #C93B3B y con la palabra "Vencida"), luego las **Pendientes** por fecha límite, y abajo **Pagadas** de los últimos 60 días. Cada fila: nombre, monto, "Vence el 20 de diciembre" / "Venció hace 2 días" / "Pagada el 18", y "Cada mes" si se repite.
- **Nueva cuenta por pagar** (`/finanzas/por-pagar/nueva`, también desde el + con la acción **Por pagar**): Nombre, Monto y Fecha límite visibles; en "Más opciones", **Repetir** (No se repite, Cada mes, Cada 2 meses, Cada año) y **Avisar** (Sin aviso, El mismo día, 1 día antes, 3 días antes, 1 semana antes; por defecto 1 día antes).
- **Detalle** (`/finanzas/por-pagar/[id]`): datos, **Marcar como pagada**, Editar y Borrar.
- **Marcar como pagada**: hoja/página con **Quién pagó** (yo por defecto), **Fecha** (hoy), **Desde qué cuenta** (SPEC 10, Ninguna por defecto), **Monto** (el de la cuenta, editable: el recibo puede variar) y **Registrar el gasto** (activado por defecto, RN-12) con su **Categoría** (Casa por defecto).
  - Guardar marca la cuenta como pagada y, si se pidió, crea el gasto ligado (una sola vez, aunque se repita) con la cuenta como origen, lo que crea su movimiento (RN-13).
  - Si se repite, crea la siguiente: misma fecha (con el día original, ajustado al último día del mes si no existe), mismo monto y mismo aviso (RN-11). Una sola vez, aunque se repita el guardado.
  - El detalle de una pagada dice quién, cuándo y "Ver gasto".
- **Vencida** (RF-33): al día siguiente de la fecha límite, en la zona horaria de la familia, una cuenta pendiente pasa a Vencida y se avisa a los adultos: "La luz venció ayer ($620.00)". Pagar una vencida funciona igual.
- **Aviso antes de vencer** (RF-44): a las 9:00 de la familia del día que toca, a todos los adultos: "La luz vence mañana: $620.00". Tocarlo abre la cuenta. Nuevo interruptor **Pagos por vencer** en Perfil → Avisos (adultos); el de vencida usa el mismo.
- **Inicio** (RF-11): bloque **Por pagar** para adultos con las vencidas y lo que vence en los próximos 7 días (hasta 5, "y 2 más"), cada una con su fecha y monto. Sin nada: no se muestra. Tiene su `Esqueleto` y `BannerError`; si falla, lo demás se sigue viendo.
- **Apartado en Finanzas**: tarjeta **Por pagar** en De la casa con lo próximo y "Ver todo"; solo si hay alguna cuenta por pagar.
- **Menor**: no ve nada de esto (ni bloque, ni tarjeta, ni avisos, ni la acción del +).
- **Editar** nombre, monto, fecha, repetición y aviso de una pendiente o vencida (al editar la fecha de una vencida a futuro, vuelve a Pendiente). Una pagada no se edita: se puede **Deshacer pago**, que la regresa a pendiente, borra su gasto (con su movimiento) y la siguiente que creó si sigue pendiente y sin cambios.
- **Paridad** web y móvil. **Pruebas**: pgTAP, vitest y `apps/web/pruebas/por-pagar.e2e.mjs`.

**Fuera:**

- Domiciliaciones o pagos automáticos.
- Recordatorios distintos por persona (se avisa a todos los adultos).
- Adjuntar el recibo.

## Modelo de datos

No hay tablas nuevas. **Una migración nueva**, `20261224000001_cuentas_por_pagar.sql`:

- **Columnas nuevas en `cuenta_por_pagar`**: `aviso_dias smallint` (null = sin aviso; 0, 1, 3 o 7), `avisado_para date` (la fecha límite de la que ya se avisó), `vencida_avisada boolean default false`, `dia_original smallint` (1 a 31), `pagada_por uuid`, `pagada_en date`, `siguiente_id uuid` (la que se creó al pagarla), `creado_por uuid default auth.uid()`.
- **Límites**: nombre de 1 a 60, monto hasta 999,999,999, `regla_repeticion in ('mensual', 'bimestral', 'anual')`.
- **`public.guardar_cuenta_por_pagar(p_id, p_nuevo, p_familia, p_nombre, p_monto, p_fecha_limite, p_regla, p_aviso_dias) returns jsonb`**: alta repetible con el id del formulario y edición; pone `dia_original`; al mover la fecha de una vencida a futuro, la regresa a pendiente y reinicia `avisado_para` y `vencida_avisada`.
- **`public.pagar_cuenta(p_id uuid, p_gasto uuid, p_pago uuid, p_fecha date, p_monto bigint, p_cuenta uuid, p_registrar_gasto boolean, p_categoria uuid) returns jsonb`**: `security invoker`. En una transacción: marca pagada, crea el gasto con `guardar_gasto` (con `p_gasto` como id y la cuenta de la SPEC 10) y lo liga, y crea la siguiente si se repite. Si ya está pagada con ese mismo gasto (un reintento), devuelve lo guardado.
- **`public.deshacer_pago(p_id uuid) returns jsonb`**: la regresa a pendiente (o vencida, según la fecha), borra su gasto y borra la siguiente si sigue pendiente y sin cambios desde que se creó.
- **`privado.siguiente_fecha(p_fecha date, p_regla text, p_dia smallint) returns date`**: suma 1, 2 o 12 meses y usa el día original o el último del mes.
- **Avisos**: `aviso_tipo` y `preferencia_tipo` aceptan `pago`. `avisos_preparar` (SPEC 05) suma dos pasos, para cada familia en su zona:
  - cuentas pendientes con aviso cuyo día de aviso a las 9:00 ya llegó y `avisado_para` distinto de su fecha límite → aviso `pago` a cada adulto, ruta `/finanzas/por-pagar/[id]`;
  - cuentas pendientes con fecha límite antes de hoy → estado `vencida` y, si no se había avisado, aviso `pago` a cada adulto.
- **`public.resumen_por_pagar(p_familia uuid, p_hoy date) returns table (...)`** para Inicio: vencidas y las que vencen de hoy a hoy + 7.

En `packages/compartido`: `dominio/porPagar.ts` (estados efectivos con la fecha local, textos de vencimiento y repetición, agrupar, validar, borradores de cuenta y de pago) y `datos/porPagar.ts`. `guardar_cuenta_por_pagar` y `pagar_cuenta` van a `RPC_REPETIBLES`. La acción **Por pagar** del + (`navegacion`) pasa a disponible para adultos.

## Plan de implementación

1. **Migración y pgTAP** (`15_cuentas_por_pagar.test.sql`): alta y edición repetibles; pagar crea el gasto una sola vez, con su movimiento si hay cuenta; crea la siguiente una vez y con el día original (31 de enero → 28 de febrero → 31 de marzo); deshacer; vencida y su aviso una sola vez; aviso 3 días antes a las 9:00 de la familia, solo a adultos y respetando la preferencia; resumen para Inicio; Menor y otra familia sin acceso; límites.
2. **Dominio y datos** con `test/porPagar.test.ts`.
3. **Web**: `src/secciones/por-pagar/`, rutas `/finanzas/por-pagar`, `/nueva`, `/[id]`, `/[id]/pagar`, `/[id]/editar`; tarjeta en Finanzas; bloque en Inicio; acción del +; interruptor en Avisos.
4. **Móvil**: lo mismo.
5. **Pruebas de punta a punta**: `apps/web/pruebas/por-pagar.e2e.mjs` y el bloque en `inicio.e2e.mjs`.
6. **Documentación**: `docs/fase-4.md`.

## Criterios de aceptación

- [ ] Ana crea "Luz", $620, límite el 20, cada mes, avisar 3 días antes. Aparece en Por pagar ordenada por fecha.
- [ ] El 17 a las 9:00 (hora de la familia) Ana y Luis reciben "Luz vence en 3 días: $620.00"; Sofía no. Con "Pagos por vencer" apagado, no llega por push.
- [ ] Luis la marca pagada desde Nómina con $640: se crea un gasto de $640 de Casa pagado por Luis, Nómina baja $640 y aparece "Luz" del mes siguiente por $620 con límite el 20.
- [ ] Repetir el guardado del pago no crea otro gasto ni otra cuenta.
- [ ] Una cuenta del 31 de enero que se repite cada mes sigue el 28 (o 29) de febrero y el 31 de marzo.
- [ ] Sin pagar, al día siguiente del límite pasa a Vencida, en rojo y con la palabra, y llega un solo aviso.
- [ ] Deshacer pago la regresa a pendiente, quita el gasto y su movimiento, y quita la siguiente si nadie la tocó.
- [ ] Inicio muestra a un adulto lo vencido y lo que vence en 7 días; a Sofía, no.
- [ ] Desde el +, Por pagar abre el formulario.
- [ ] Sofía no ve nada de esto, ni consultando la base.
- [ ] Todo lo tocable mide al menos 44 × 44, y Vencida se dice con texto, no solo en rojo.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

Tomadas al redactar, para revisar en el PR:

- **El aviso vive en la cuenta, no en `recordatorio`.** RF-44 avisa a todos los adultos a la misma hora; una fila por persona no aporta nada aquí.
- **Vencida se guarda** (la marca el mismo paso que manda los avisos), y la app también la calcula con la fecha local para no esperar a ese paso.
- **El monto del pago se puede cambiar.** El recibo de la luz cambia; la cuenta siguiente conserva el monto original.
- **Deshacer pago** en lugar de editar una pagada: corrige un error sin dejar gastos huérfanos.
- **Categoría Casa por defecto** al registrar el gasto, editable.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `avisos_preparar` crece y corre cada minuto | Los pasos nuevos usan índices por estado y fecha, y solo tocan lo pendiente. |
| Doble aviso si el paso corre dos veces | `avisado_para` y `vencida_avisada`, con `for update skip locked`. |
| Zonas horarias | Todo "hoy" sale de la zona de la familia en la base y del día local en la app; pgTAP prueba el cambio de día. |
| La app móvil solo se valida en CI | Lo que falte probar en un teléfono va a `docs/fase-4.md`. |
