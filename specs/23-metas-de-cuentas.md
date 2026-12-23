# SPEC 23 — Rediseño 10: Metas de las cuentas compartidas

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-23)
> **Depende de:** SPEC 10 (cuentas compartidas) y SPEC 20 (Finanzas del prototipo), ya en `main`
> **Fecha:** 2026-12-23
> **Objetivo:** Que una cuenta compartida pueda tener una meta ("Vacaciones, meta $20,000") y que la familia vea cuánto le falta, con la barra del prototipo, en web y móvil.

## Por qué existe esta spec

El plan del rediseño (SPEC 14) pone las metas de las cuentas entre "lo nuevo con datos reales". La SPEC 20 las dejó fuera por decisión del dueño (2026-12-22): necesitan una migración y regenerar `tipos.generados.ts` con Docker. Es lo único que queda pendiente del rediseño de Finanzas (`docs/fase-5.md`).

Lo que muestra el prototipo (página Main, Finanzas → De la casa):

- En **Cuentas compartidas**, la ficha de la cuenta dice su saldo y, debajo, "Vacaciones, meta $20,000".
- Al abrir la cuenta, debajo del saldo en grande: una barra de 14 de alto (radio 7, fondo `azulClaro`, avance en marca) y el texto "62 % de la meta de $20,000". La barra se anuncia con ese mismo texto.
- Las cuentas sin meta no muestran barra.

## Alcance

**Dentro:**

- **Meta opcional en la cuenta**: el formulario de cuenta (nueva y editar, SPEC 10) gana el campo **Meta (opcional)** después de Saldo inicial, como ese campo (numérico con decimales) y con la ayuda "Cuánto quieren juntar en esta cuenta, por ejemplo para las vacaciones". Vacío es sin meta; borrar la cifra al editar quita la meta.
- **El avance es el saldo actual** (RN-13) contra la meta: no hay aportaciones aparte. Un depósito, una transferencia recibida o un gasto pagado desde la cuenta lo mueven solos.
- **En la cuenta** (`/finanzas/cuentas/[id]`), debajo del saldo, la barra y el texto del prototipo:
  - "62 % de la meta de $20,000.00" (el porcentaje redondeado hacia abajo, para no decir 100 % antes de llegar);
  - con el saldo en la meta o arriba: barra llena y "Llegaron a la meta de $20,000.00";
  - con saldo en cero o negativo: barra vacía y "0 % de la meta de $20,000.00".
  - Debajo, en secundario, lo que falta: "Faltan $7,600.00". Sin esta línea si ya llegaron.
- **En Cuentas** (`/finanzas/cuentas`) y en la tarjeta **Cuentas** de Finanzas: cada cuenta con meta agrega "meta $20,000.00, 62 %" a su renglón (o "meta cumplida"). Las demás se quedan igual.
- **Accesibilidad**: en el portal la barra es `role="img"` con el texto del avance como nombre (como la de Mío, SPEC 20); en el teléfono es `progressbar` con ese nombre y su valor. El avance siempre se dice con texto, no solo con la barra.
- **Menor**: no ve cuentas (SPEC 10); nada cambia para él.
- **Paridad** web y móvil. **Pruebas**: pgTAP, vitest y `apps/web/pruebas/cuentas.e2e.mjs` ampliada.

**Fuera:**

- Fecha límite de la meta, aportaciones programadas o "cuánto ahorrar por mes".
- Metas en finanzas personales (Mío) y en el dinero del Menor.
- Avisos al llegar a la meta.
- Elegir quién comparte la cuenta ("tú y Mariana" en el prototipo): todas las cuentas son de los adultos de la familia (SPEC 10).
- Cambiar la tarjeta Cuentas a las fichas de colores del prototipo; se queda la lista de la SPEC 20 con la meta en el texto.

## Modelo de datos

Una migración, `supabase/migrations/20261227000001_metas_cuentas.sql`:

- `alter table public.cuenta_compartida add column meta_centavos public.centavos` (nula = sin meta), con `check (meta_centavos between 1 and 999999999)`.
- Sin RPC nuevas: la cuenta se escribe con `insert`/`update` directos y la RLS de adultos que ya tiene (SPEC 10). Un APK anterior que edita una cuenta no manda la columna y la meta se conserva.
- `pnpm db:types` regenera los tipos (hace falta Docker con Supabase local; CI compara el diff).

En `packages/compartido`:

- `dominio/cuentas.ts`: `metaCentavos: number | null` en `CuentaCompartida`, `meta` en `BorradorCuenta` (y en `cuentaNueva` / `borradorDeCuenta`), su validación ("Escribe la meta con números, por ejemplo 20000.", mayor a cero, el mismo tope que el saldo) y `avanceDeMeta(saldo, meta)` → `{ porcentaje, cumplida, faltanCentavos }` con los textos `textoAvanceMeta` y `textoMetaCorta`.
- `datos/cuentas.ts`: `meta_centavos` en `COLUMNAS_CUENTA`, `aCuenta` y `filaDeCuenta`.

## Criterios de aceptación

- [x] Ana crea "Vacaciones" con saldo inicial $12,400 y meta $20,000. La cuenta muestra la barra y "62 % de la meta de $20,000.00" y "Faltan $7,600.00".
- [x] Un depósito de $7,600 deja "Llegaron a la meta de $20,000.00" con la barra llena; un retiro después la regresa por debajo.
- [x] Con $19,990 de $20,000 dice 99 %, no 100 %. Con saldo negativo dice 0 % y la barra no se sale.
- [x] En Cuentas y en la tarjeta de Finanzas, Vacaciones dice "meta $20,000.00, 62 %"; una cuenta sin meta se ve como antes.
- [x] Editar la cuenta y borrar la meta quita la barra y el texto. Una meta de 0, con letras o arriba de $9,999,999.99 se rechaza con su mensaje, y la base también la rechaza.
- [x] Editar la cuenta desde el APK anterior conserva la meta.
- [x] Sofía (Menor) sigue sin ver cuentas ni metas, y la base se lo niega.
- [x] La barra se anuncia con el texto del avance; todo lo tocable mide al menos 44 × 44.
- [x] pgTAP: la columna acepta nulo, rechaza 0 y lo que pasa del tope, y la RLS de adultos la cubre.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, el diff de `tipos.generados.ts`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Plan de implementación

1. Migración, pgTAP (`supabase/tests/database/18_metas_cuentas.test.sql`) y `pnpm db:types`.
2. Dominio y datos con sus pruebas en `test/cuentas.test.ts` (`avanceDeMeta`: debajo, exacta, arriba, cero, negativo, redondeo).
3. Web: campo Meta en `EditorCuenta`, barra en `VerCuenta`, texto en `VerCuentas` y `TarjetaCuentas`.
4. Móvil: lo mismo en `apps/movil/src/secciones/cuentas/`.
5. `pruebas/cuentas.e2e.mjs`: crear con meta, depositar hasta llegar, quitar la meta.
6. `docs/fase-5.md`: su apartado y quitar el pendiente de la SPEC 20.

## Decisiones

Tomadas al redactar, para revisar en el PR:

- **El avance es el saldo, no una suma de aportaciones.** El prototipo muestra "Aportación de diciembre" como un depósito más; contar aparte obligaría a marcar cada movimiento y podría no cuadrar con el saldo (RN-13).
- **Una columna y no una tabla `meta`.** Una cuenta tiene a lo más una meta; si algún día hay varias o con fecha, se migra a su tabla.
- **Montos con centavos** ("$20,000.00", no "$20,000" como el prototipo): es el formato aprobado en todo Finanzas. Lo aprobado gana con el aspecto del prototipo (SPEC 14).
- **Redondear hacia abajo** el porcentaje, para que "100 %" solo salga al llegar.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| No hay Docker en esta máquina para `pnpm db:types` | Regenerar los tipos en una máquina con Docker, o escribir la columna nueva y dejar que el diff de CI confirme que coincide con el esquema. |
| El APK anterior pisa la meta al editar | `filaDeCuenta` del APK anterior no manda `meta_centavos`; pgTAP lo cubre con un `update` sin esa columna. |
| La app móvil solo se valida en CI | Lo que falte probar en un teléfono va a `docs/fase-5.md`. |
