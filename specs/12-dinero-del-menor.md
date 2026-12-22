# SPEC 12 — Dinero del Menor: domingo y saldo

> **Estado:** Aprobado (pedido del dueño el 2026-12-22: redactar las SPEC 10 a 12 y aplicarlas en cola)
> **Depende de:** SPEC 07 (gastos), fusionada; se aplica después de la 11 para no cruzar cambios
> **Fecha:** 2026-12-22
> **Objetivo:** Que los adultos le den dinero a un Menor (domingo, gasto diario) y que el Menor vea cuánto le queda, bajando con lo que él registra, en web y móvil.

## Por qué existe esta spec

Es la última de la Fase 4. La SPEC 07 dejó que el Menor registre sus gastos, pero sin saldo.

Cubre estos requerimientos:

- **RF-40** (Debe): asignar dinero a un Menor y registrar compras hechas para él. "Dado un domingo de $200 a Sofía, entonces Sofía ve su saldo de $200 y nada más de las finanzas familiares".
- **RF-41** (Debería), resto: "Cuando Sofía registra $50 de papelería, entonces su saldo baja a $150 y el Administrador lo ve".
- Matriz de permisos: adultos ven, crean y editan el dinero del Menor; el Menor ve el suyo y crea sus gastos.

La base tiene `asignacion` desde la Fase 2 con RLS (adultos todo; el Menor ve las suyas) y la validación de que el destinatario sea Menor de la familia. Faltan:

1. **El saldo.** No hay forma de calcularlo en un lugar.
2. **Límites** de monto y concepto, y `asignacion.fecha` usa `current_date`.
3. **Repetir el alta** de una asignación la duplica.
4. **Bitácora**: `asignacion` no la tiene.

## Alcance

**Dentro:**

- **Saldo del Menor**: todo lo que se le asignó menos los gastos que pagó él (los que registra él mismo). Lo que un adulto compra para él (gasto con beneficiario el Menor, pagado por el adulto) no baja su saldo: se ve en su historial como "Te compraron".
- **Menor, en Finanzas**: arriba, **Tu dinero** con el saldo en grande ("Te quedan $150.00"; si se pasó, "Te pasaste por $20.00", con texto y no solo color) y debajo su historial: lo que recibió ("Domingo +$200.00"), lo que gastó ("Papelería −$50.00") y lo que le compraron, del más reciente al más antiguo, por mes. Sigue sin ver nada de la familia (RF-40).
- **Adultos**:
  - Tarjeta **Dinero de los menores** en De la casa, con cada Menor y su saldo. Solo si la familia tiene algún Menor.
  - **Dinero de Sofía** (`/finanzas/menores/[id]`): saldo, **Dar dinero** y el mismo historial que ve ella. Cada asignación se puede borrar (con confirmación).
  - **Dar dinero** (`/finanzas/menores/[id]/dar`): Monto, **Concepto** (Domingo por defecto; sugerencias Domingo, Gasto diario, Premio, Otro, o escribir uno) y en "Más opciones" la Fecha.
  - "Registrar compras hechas para él" ya existe: un gasto con Para quién = el Menor (SPEC 07). Desde Dinero de Sofía, **Registrar compra para Sofía** abre el formulario de gasto con Para quién ya elegido.
- **Aviso** al Menor cuando le dan dinero: "Te dieron $200.00: Domingo". Usa el tipo `familia` existente, que el Menor no puede apagar.
- **Quien ya salió**: el historial y las asignaciones de un Menor que salió se conservan; no se le puede dar más.
- **Paridad** web y móvil. **Pruebas**: pgTAP, vitest y `apps/web/pruebas/menores.e2e.mjs`.

**Fuera:**

- Domingo automático cada semana.
- Que el Menor pida dinero o metas de ahorro.
- Que el Menor registre ingresos propios.

## Modelo de datos

No hay tablas nuevas. **Una migración nueva**, `20261225000001_dinero_del_menor.sql`:

- **Límites de `asignacion`**: monto hasta 999,999,999, concepto de 1 a 40 (obligatorio, "Domingo" por defecto en la app).
- **`asignacion.creado_por uuid default auth.uid()`**, que nadie reescribe.
- **Bitácora** en `asignacion`.
- **`public.dar_dinero(p_id uuid, p_familia uuid, p_menor uuid, p_monto bigint, p_concepto text, p_fecha date) returns jsonb`**: `security invoker`, repetible con el id del formulario; rechaza fecha futura (`current_date + 1`). El disparador de aviso crea el aviso del Menor.
- **`public.dinero_menor(p_familia uuid, p_menor uuid) returns table (asignado_centavos bigint, gastado_centavos bigint, saldo_centavos bigint)`**: `security invoker`, `stable`. Asignado = sus asignaciones; gastado = gastos de la familia con `pago_usuario_id = p_menor`. Un Menor solo puede pedir el suyo (si no, ceros); un adulto, el de cualquier Menor de su familia.
- **`privado.avisar_asignacion()`**: disparador `after insert` en `asignacion`.

En `packages/compartido`: `dominio/menores.ts` (saldo y su texto, historial combinado y agrupado, conceptos sugeridos, validar) y `datos/menores.ts`. `dar_dinero` va a `RPC_REPETIBLES`.

## Plan de implementación

1. **Migración y pgTAP** (`16_dinero_del_menor.test.sql`): dar $200 y gastar $50 deja $150; lo comprado para ella no baja su saldo; repetir no duplica; solo a un Menor de la familia; un Menor no da dinero ni ve el saldo de otro; otra familia nada; aviso al Menor; bitácora; límites y fecha.
2. **Dominio y datos** con `test/menores.test.ts`.
3. **Web**: `src/secciones/menores/` con rutas `/finanzas/menores/[id]` y `/[id]/dar`; Tu dinero en Finanzas del Menor; tarjeta para adultos; Para quién prellenado al registrar compra.
4. **Móvil**: lo mismo.
5. **Pruebas de punta a punta**: `apps/web/pruebas/menores.e2e.mjs`.
6. **Documentación**: `docs/fase-4.md` y el cierre de la fase.

## Criterios de aceptación

- [ ] Ana le da a Sofía $200 de Domingo. Sofía ve "Te quedan $200.00" y recibe el aviso.
- [ ] Sofía registra $50 de Papelería: su saldo baja a $150.00 y Ana lo ve en Dinero de Sofía (RF-41).
- [ ] Luis compra $300 de uniforme para Sofía: aparece en el historial de ella como "Te compraron" y su saldo no cambia.
- [ ] Si Sofía gasta más de lo que tiene, dice "Te pasaste por …" con texto.
- [ ] Repetir el guardado de Dar dinero no lo duplica.
- [ ] Sofía no ve los saldos de otros ni nada de la familia; no puede darse dinero.
- [ ] La tarjeta Dinero de los menores solo aparece si hay algún Menor.
- [ ] Todo lo tocable mide al menos 44 × 44, y los signos se dicen con texto.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

Tomadas al redactar, para revisar en el PR:

- **Solo bajan el saldo los gastos que pagó el Menor.** Lo que un adulto le compra lo pagó el adulto; se ve en su historial, pero no es su dinero.
- **El saldo puede quedar negativo**, dicho con palabras, para no esconder que se pasó.
- **Sin domingo automático.** Cada semana se da a mano; automático queda para después.
- **El aviso al Menor usa el tipo `familia`**, para no agregarle un interruptor que no necesita.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La vista del Menor muestra algo de la familia | Todo sale de RLS y `dinero_menor`, que a un Menor solo le responde lo suyo; pgTAP y e2e lo revisan. |
| La app móvil solo se valida en CI | Lo que falte probar en un teléfono va a `docs/fase-4.md`. |
