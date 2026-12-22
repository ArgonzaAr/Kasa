# SPEC 08 — Dividir gastos, quién debe a quién y liquidar

> **Estado:** Implementado (probado en el teléfono el 2026-12-21)
> **Depende de:** SPEC 07 (gastos de la casa) y SPEC 05 (avisos), ya fusionadas en `main`
> **Fecha:** 2026-12-21
> **Objetivo:** Que un gasto pagado por una persona se pueda dividir entre varios adultos, que la familia vea en neto quién le debe a quién y que se pueda registrar cuando alguien paga lo que debía, en web y móvil.

## Por qué existe esta spec

Es la segunda de la Fase 4. La SPEC 07 dejó los gastos de la casa sin dividir: quien paga, paga por todos. Cuando dos adultos comparten un gasto (la cena, el súper, la luz), hoy no hay forma de saber cuánto le toca a cada quien ni de llevar la cuenta.

Cubre estos requerimientos:

- **RF-37** (Debe): dividir un gasto en partes iguales o por porcentaje, eligiendo al registrarlo; la última forma usada queda como opción por defecto. "Dado un gasto de $1,000 entre 3, entonces las partes son $333.34, $333.33 y $333.33 y el centavo extra va a quien pagó (RN-09); el siguiente gasto propone la misma forma y los mismos miembros".
- **RF-38** (Debe): ver quién debe a quién, en neto. "Dado que Ana debe $300 a Luis y Luis debe $100 a Ana, entonces se muestra 'Ana le debe $200 a Luis'".
- **RF-39** (Debe): registrar una liquidación entre dos miembros. "Cuando Ana registra que pagó $200 a Luis, entonces el saldo entre ellos queda en $0 y ambos reciben aviso".
- **RF-45** (Debería), en parte: el aviso de liquidación, con su preferencia en Perfil → Avisos.
- **RN-09**: las partes suman el total; los porcentajes suman 100 %; los centavos sobrantes van a quien pagó.
- **RN-10**: los saldos salen de divisiones y liquidaciones; no se editan a mano.
- **RN-16**: borrar un gasto con división o una liquidación pide confirmación y recalcula los saldos.

La base ya tiene desde la Fase 2 las tablas `division` y `liquidacion` con RLS, y `membresia.division_predeterminada`. Al revisarlas contra esta spec aparecieron estos problemas:

1. **No se guarda la forma de dividir.** `division` solo tiene `parte_centavos`. Si alguien corrige el monto de un gasto dividido, no hay cómo recalcular las partes, y un APK anterior que edita el monto dejaría partes que ya no suman el total.
2. **Nada asegura que las partes sumen el total** (RN-09). Hoy se puede insertar una división de $10 en un gasto de $1,000.
3. **Una división de alguien que ya salió no se puede recalcular.** `validar_misma_familia` revisa a la persona de cada `division` en cada `update`, igual que pasaba con los gastos en la SPEC 07.
4. **No se puede liquidar con alguien que ya salió.** El mismo disparador exige que quien paga y quien recibe sigan en la familia, aunque la deuda siga ahí.
5. **La fecha de una liquidación es la de UTC** (`current_date`), como pasaba con `gasto.fecha`.
6. **Los cambios de una división no quedan en la bitácora** (RNF-11): `division` no tiene el disparador `bitacora`, y no tiene `familia_id` ni `id` propios.
7. **No existe el tipo de aviso `liquidacion`.** Los checks `aviso_tipo` y `preferencia_tipo` solo aceptan `recordatorio`, `lista` y `familia`.

## Alcance

**Dentro:**

- **Dividir al registrar o editar un gasto** (`/finanzas/nuevo` y `/finanzas/[id]`).
  - En "Más opciones" aparece **Dividir**, con tres formas: **No dividir**, **Partes iguales** y **Por porcentaje**.
  - Con una forma de dividir, se eligen los participantes entre los adultos de la familia. Quien pagó viene marcado, pero se puede quitar.
  - Por porcentaje, cada participante tiene un campo de número entero. Abajo se ve "Suma 100 %" o lo que falta ("Faltan 20 %"), en texto.
  - Mientras se llena, cada participante muestra su parte ya calculada ("Luis: $333.33").
  - Se puede guardar solo si hay al menos dos participantes y, por porcentaje, si suman 100.
  - **Por defecto** se propone la última forma que usó quien registra, con los mismos participantes (RF-37). Si la última fue No dividir, el formulario queda como en la SPEC 07. Los participantes que ya salieron de la familia se quitan de la propuesta.
  - Si la propuesta es dividir, el formulario lo dice sin abrir "Más opciones": "Se divide entre Ana y Luis, partes iguales". Así no se divide nada sin que se vea.
- **Cómo se calculan las partes** (RN-09), igual en la base y en `@kasa/compartido`:
  - Partes iguales: cada quien recibe `monto / n` redondeado hacia abajo al centavo.
  - Por porcentaje: cada quien recibe `monto × porcentaje / 100` redondeado hacia abajo.
  - Los centavos que sobran van a quien pagó. Si quien pagó no participa, van al participante de id menor: así la base y la app dan lo mismo sin depender de cómo ordena cada una los nombres.
  - $1,000 entre 3 con Ana como pagadora: Ana $333.34, Luis $333.33 y Beto $333.33.
- **Al editar** un gasto dividido, cambiar el monto o quién pagó recalcula las partes con la misma forma. Las partes nunca se escriben a mano.
- **Ver la división**:
  - En la lista de Finanzas, un gasto dividido muestra "Dividido entre 3".
  - En `/finanzas/[id]` se ve cada participante con su parte y lo que le debe a quien pagó.
  - Si un participante ya salió de la familia, se ve su nombre y la división se puede recalcular.
- **Quién debe a quién** (`/finanzas/saldos`, adultos).
  - Una fila por cada par con saldo distinto de cero, en neto entre los dos: "Ana le debe $200.00 a Luis" (RF-38). Del más grande al más chico.
  - Las filas en las que participo van primero y dicen "Le debes $200.00 a Luis" o "Luis te debe $200.00".
  - Cada fila tiene **Registrar pago**, que abre el formulario de liquidación ya lleno.
  - Sin saldos pendientes: "Están a mano".
  - Debajo, el **historial de pagos**, del más reciente al más antiguo: quién pagó a quién, cuánto, cuándo y quién lo registró.
  - Un integrante que ya salió aparece con su nombre y "ya no está en la familia". Sus saldos se ven y se pueden liquidar.
- **Apartado en Finanzas**: en De la casa, entre el resumen del mes y la lista, una tarjeta **Quién debe a quién** con hasta tres filas (las mías primero) y "Ver todo", que abre `/finanzas/saldos`. Solo aparece si la familia ya tiene alguna división o alguna liquidación. No hay apartados vacíos.
- **Registrar una liquidación** (`/finanzas/saldos/nuevo`).
  - Campos: **Quién pagó**, **A quién**, **Monto** y, en "Más opciones", **Fecha**.
  - Desde Registrar pago viene lleno con el saldo completo de ese par. Desde el historial (botón "Registrar pago"), pagué yo y el resto vacío.
  - Se ofrecen los adultos de la familia y, de quienes ya salieron, solo los que tienen saldo pendiente.
  - Si el monto es mayor que lo que se debe, el formulario avisa antes de guardar: "Con esto, Luis te deberá $50.00".
  - No se puede elegir a la misma persona en los dos lados, ni una fecha futura.
  - Al guardar regresa a Quién debe a quién con el aviso "Pago registrado" y el saldo al día.
- **Borrar una liquidación** desde el historial, con confirmación: "Se borra el pago de $200.00 de Ana a Luis y el saldo vuelve a $200.00" (RN-16). Las liquidaciones no se editan: para corregir una, se borra y se registra de nuevo.
- **Borrar un gasto dividido** pide confirmación con su efecto: "Está dividido entre Ana, Luis y Beto. Al borrarlo se recalculan los saldos" (RN-16).
- **Aviso de liquidación** (RF-39, RF-45).
  - Al registrar un pago, quien pagó y quien recibió reciben un aviso, menos quien lo registró: "Ana registró que te pagó $200.00". Tocarlo abre `/finanzas/saldos`.
  - Nuevo interruptor **Pagos entre la familia** en Perfil → Avisos, encendido por defecto. Apagado, ese tipo no llega por push y los demás sí.
  - Un Menor no ve el interruptor.
- **Menor**: no participa en divisiones y no ve Quién debe a quién, ni la tarjeta ni `/finanzas/saldos` (lo regresa a Finanzas). Su dinero va en la SPEC 12.
- **Estados de toda pantalla**: esqueleto, vacío, error con Reintentar y, en web, el botón Actualizar de la SPEC 07. En móvil, deslizar para refrescar.
- **Paridad**: las mismas pantallas, nombres y textos en web y móvil.
- **Pruebas**: pgTAP, vitest y `apps/web/pruebas/saldos.e2e.mjs`.

**Fuera:**

- Simplificar deudas entre tres o más personas (que Ana le pague a Beto lo que le debía a Luis). Los saldos son por par.
- Dividir por montos fijos ("Luis pone $300 y yo el resto"). RF-37 pide iguales y porcentaje.
- Avisar a cada participante cuando lo incluyen en una división.
- Saldos en Inicio.
- Editar una liquidación.
- Dividir con un Menor o con una cuenta compartida.

## Modelo de datos

No hay tablas nuevas. **Una migración nueva**, `20261221000001_dividir_y_liquidar.sql`:

- **`division.porcentaje`** `smallint null`, entre 1 y 100. Nulo en partes iguales. En un mismo gasto, o todos son nulos o todos suman 100.
- **Suma de partes** (RN-09): disparador de restricción **diferido** en `gasto` y `division`. Al terminar la transacción, si un gasto tiene división, sus partes suman `monto_centavos` y tiene al menos dos participantes. Si no, falla con `23514` y "Las partes no suman el total".
- **`privado.validar_misma_familia`**:
  - en `division`, en un `update` revisa a la persona solo si cambió;
  - en `liquidacion`, quien paga y quien recibe pueden ser integrantes actuales o estar en `integrante_historico` de la familia.
- **`liquidacion.fecha`**: la manda siempre la app con el día local, por `guardar_liquidacion`. Se rechaza una fecha posterior a `current_date + 1`, como en gastos. El valor por defecto de la Fase 2 se queda, porque las pruebas de privacidad insertan liquidaciones sin fecha.
- **Bitácora de `division`**: `registrar_bitacora` busca la familia con `privado.familia_de_gasto` y usa `gasto_id` como `registro_id`.
- **Avisos**: `aviso_tipo` y `preferencia_tipo` aceptan `liquidacion`. Un disparador `after insert` en `liquidacion` crea los avisos de quien pagó y de quien recibió, menos quien la registró.
- **`privado.calcular_division(p_monto bigint, p_pago uuid, p_forma text, p_partes jsonb) returns table (usuario_id uuid, parte_centavos bigint, porcentaje smallint)`**: la regla de RN-09, en un solo lugar de la base.
- **`public.guardar_gasto`** gana un último parámetro, `p_division jsonb default null`:
  - `null`: en un alta, sin división; en una edición, se conserva la forma y se recalculan las partes. Así un APK anterior sigue guardando y no rompe la suma.
  - `{"forma": "ninguna"}`: quita la división.
  - `{"forma": "iguales", "usuarios": [...]}` o `{"forma": "porcentaje", "partes": [{"usuario": "...", "porcentaje": 50}, ...]}`: reemplaza la división, en la misma transacción que el gasto.
  - Los participantes nuevos deben ser adultos de la familia. Uno que ya estaba y salió se puede conservar.
  - En un alta, guarda la forma usada en `membresia.division_predeterminada` de quien registra.
  - Se borra la versión de nueve parámetros. Con el valor por defecto, PostgREST resuelve la llamada anterior a la nueva.
- **`public.saldos_familia(p_familia uuid) returns table (debe_id uuid, acreedor_id uuid, monto_centavos bigint)`**:
  - `security invoker` y `stable`. A quien no es adulto de la familia le devuelve cero filas.
  - Por cada gasto dividido, cada participante que no pagó le debe su parte a quien pagó. Cada liquidación resta de lo que `paga_id` le debe a `recibe_id`.
  - Neto por par. Solo pares distintos de cero.
- **`public.guardar_liquidacion(p_id uuid, p_familia uuid, p_paga uuid, p_recibe uuid, p_monto bigint, p_fecha date) returns jsonb`**: `security invoker`. Si el id ya existe y lo registré yo, devuelve la guardada sin tocarla. Se puede reintentar sin duplicar el pago ni el aviso.
- **`liquidacion.creado_por`** `uuid` con `auth.uid()` por defecto, para mostrar quién lo registró y no avisarle a esa persona. Nadie lo reescribe: como en `gasto`, el permiso de `update` se limita a otras columnas (aquí ninguna, porque no se edita).

`pnpm db:types` regenera `tipos.generados.ts`.

Tipos en `packages/compartido`:

```ts
// dominio/division.ts
export type FormaDivision = "ninguna" | "iguales" | "porcentaje";

export interface BorradorDivision {
  forma: FormaDivision;
  usuarios: string[]; // en el orden en que se muestran
  porcentajes: Record<string, string>; // como los escribe la persona
}

export interface Parte {
  usuarioId: string;
  parteCentavos: number;
  porcentaje: number | null;
}

export interface Saldo {
  debeId: string;
  acreedorId: string;
  montoCentavos: number;
}

export interface Liquidacion {
  id: string;
  pagaId: string;
  recibeId: string;
  montoCentavos: number;
  moneda: Moneda;
  fecha: string; // "AAAA-MM-DD"
  creadoPor: string | null;
  creadoEn: Date;
}
```

Convenciones:

- `calcularPartes(montoCentavos, pagoId, borrador, nombres)` en el dominio da exactamente lo mismo que `privado.calcular_division`. Una prueba compara los dos con los mismos casos.
- Montos en centavos enteros (RN-08). Porcentajes enteros.
- Lo que se ve en pantalla de los saldos sale de `saldos_familia`, nunca de sumar en el cliente.

## Plan de implementación

1. **Migración y pgTAP** (`supabase/tests/database/12_dividir_y_liquidar.test.sql`), con los tipos regenerados. Revisiones:
   - $1,000 entre 3 da $333.34 a quien pagó; con porcentajes 50/30/20 de $99.99 suma $99.99;
   - partes que no suman el total, un solo participante o porcentajes que no suman 100 fallan;
   - editar el monto con `p_division` nulo recalcula las partes; `{"forma":"ninguna"}` las quita;
   - la llamada de nueve parámetros sigue funcionando;
   - un Menor no puede ser participante ni escribir divisiones;
   - un participante que salió se conserva al recalcular, pero no se puede agregar uno nuevo que no esté;
   - `division_predeterminada` cambia en un alta y no en una edición;
   - `saldos_familia` da "Ana le debe $200 a Luis" con el caso de RF-38, queda en cero tras liquidar $200 y cambia de dirección si se paga de más;
   - liquidar con alguien que salió funciona; con alguien de otra familia, no;
   - repetir `guardar_liquidacion` no duplica el pago ni los avisos;
   - el aviso llega a quien pagó y a quien recibió, menos a quien registró, y respeta la preferencia;
   - un Menor y otra familia no ven saldos ni liquidaciones ajenas;
   - divisiones y liquidaciones quedan en `bitacora`.
2. **Dominio** (`packages/compartido/src/dominio/division.ts` y `saldos.ts`) con sus pruebas: `calcularPartes`, validar el borrador, la propuesta desde `division_predeterminada` (sin quienes salieron), textos de cada saldo desde mi punto de vista, el aviso de pago de más, y ordenar saldos. `avisos.ts` gana el tipo `liquidacion`, visible solo para adultos.
3. **Datos** (`packages/compartido/src/datos/saldos.ts`, exportado en `datos/index.ts`): `leerSaldos`, `listarLiquidaciones`, `crearLiquidacion`, `borrarLiquidacion` y `leerDivision`. `crearGasto` y `editarGasto` aceptan la división. `guardar_liquidacion` va a `RPC_REPETIBLES`.
4. **Web, dividir**: el campo Dividir en `EditorGasto.tsx` (con su componente `CampoDivision.tsx`), la marca "Dividido entre 3" en `FilaGasto.tsx`, las partes en `VerGasto.tsx` y la confirmación de borrar.
5. **Web, saldos**: `apps/web/src/secciones/saldos/` (`VerSaldos.tsx`, `TarjetaSaldos.tsx`, `FilaSaldo.tsx`, `HistorialPagos.tsx`, `EditorLiquidacion.tsx`), con las páginas `finanzas/saldos` y `finanzas/saldos/nuevo`, y la tarjeta en `VerFinanzas.tsx`.
6. **Móvil, dividir**: lo mismo del paso 4 en `apps/movil/src/secciones/finanzas/`. Los participantes se eligen con casillas en el mismo formulario, como en web; los porcentajes, con teclado numérico.
7. **Móvil, saldos**: `apps/movil/src/secciones/saldos/` y las rutas `(pestanas)/finanzas/saldos/index.tsx` y `nuevo.tsx`.
8. **Avisos**: el interruptor en Perfil → Avisos en las dos apps y abrir `/finanzas/saldos` al tocar el aviso en móvil.
9. **Pruebas de punta a punta**: nueva `apps/web/pruebas/saldos.e2e.mjs` (dividir, ver el saldo, liquidar, borrar el pago, el Menor sin acceso). Dividir se prueba ahí y no en `finanzas.e2e.mjs`, para no mezclar la tarjeta de saldos con los conteos de esa prueba.
10. **Documentación**: `docs/fase-4.md` con las notas de esta spec y lo que falte probar en un teléfono.

Cada paso es un commit propio y deja la app funcionando.

## Criterios de aceptación

- [x] Ana registra $1,000 pagados por ella, en partes iguales entre Ana, Luis y Beto. Las partes son $333.34, $333.33 y $333.33, y Ana tiene el centavo extra.
- [x] El siguiente gasto que registra Ana propone partes iguales entre los mismos tres, y el formulario lo dice sin abrir "Más opciones".
- [x] Un gasto de $99.99 dividido 50/30/20 suma exactamente $99.99. Con porcentajes que suman 90, no se guarda y dice "Faltan 10 %".
- [x] Al cambiar el monto de un gasto dividido a $600, las partes pasan a $200 cada una, también si lo edita un APK anterior.
- [x] Ni desde la app ni consultando la base se puede guardar una división cuyas partes no sumen el total.
- [x] Con los gastos del caso de RF-38, Quién debe a quién muestra "Ana le debe $200.00 a Luis", y a Ana le dice "Le debes $200.00 a Luis".
- [x] Ana registra que pagó $200 a Luis. El saldo entre ellos queda en cero, Luis recibe "Ana registró que te pagó $200.00" y Ana no recibe aviso.
- [x] Si Beto registra ese pago, les llega aviso a Ana y a Luis.
- [x] Con "Pagos entre la familia" apagado, Luis no recibe ese push y sí los de listas.
- [x] Repetir el guardado de un pago no crea otro ni manda otro aviso.
- [x] Pagar $250 de una deuda de $200 avisa "Con esto, Luis te deberá $50.00" y, al guardar, el saldo cambia de dirección.
- [x] Borrar un pago pide confirmación y el saldo vuelve a lo que era. Borrar un gasto dividido avisa que se recalculan los saldos.
- [x] Después de que Luis sale de la familia, su saldo se sigue viendo con su nombre y se puede registrar que le pagaron.
- [x] La tarjeta Quién debe a quién no aparece en una familia sin divisiones ni pagos, y dice "Están a mano" cuando todo está saldado.
- [x] Sofía (Menor) no aparece como participante, no ve la tarjeta ni `/finanzas/saldos`, y la base no le devuelve saldos ni le deja escribir divisiones.
- [x] Un gasto dividido sigue contando una sola vez en el total de la casa y en Inicio.
- [x] Cada cambio de una división y cada pago quedan en `bitacora` con quién y cuándo (RNF-11).
- [x] Todo lo tocable mide al menos 44 × 44. La forma de dividir elegida, los participantes marcados y la suma de porcentajes se anuncian en texto, no solo con color.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

**Del dueño (2026-12-21), aprobadas:**

- **Aviso a "ambos" menos a quien registró.** RF-39 dice que ambos reciben aviso. Se propone no avisarle a quien acaba de registrar el pago, porque ya lo sabe. Si lo registra un tercer adulto, sí les llega a los dos.
- **Solo adultos en las divisiones.** RN-07 contempla que un Menor vea divisiones donde participa, pero las deudas de un Menor con los adultos son parte del dinero del Menor (SPEC 12). La base lo impide en `guardar_gasto`.
- **"No dividir" también se recuerda.** Si la última vez no se dividió, el siguiente gasto propone no dividir. Así, después de un gasto compartido, no quedan divididos todos los siguientes sin querer.
- **Saldos por par, sin simplificar.** "Ana le debe a Luis" solo sale de gastos y pagos entre Ana y Luis. Es más fácil de entender y de revisar que una cadena de deudas.
- **Se puede pagar de más.** El saldo cambia de dirección y el formulario lo avisa antes. Sirve para adelantos y para redondear.
- **Liquidar con quien ya salió.** La deuda no desaparece porque alguien deje la familia.

**Técnicas:**

- **Sí:** calcular las partes en la base (`privado.calcular_division`) y no aceptarlas del cliente. La regla de RN-09 vive en un solo lugar, y el dominio la repite solo para mostrar la vista previa.
- **Sí:** guardar `porcentaje` en `division` para poder recalcular. Es la forma de que editar el monto, también desde un APK anterior, siga sumando el total.
- **Sí:** validar la suma con un disparador diferido. Las partes cambian en varias filas dentro de la misma transacción; solo al final tiene sentido revisar.
- **Sí:** `guardar_liquidacion` como RPC repetible, como `guardar_gasto`, para no duplicar dinero ni avisos al reintentar.
- **No:** editar liquidaciones. Borrar y volver a registrar deja todo en la bitácora y evita un formulario más.
- **No:** Realtime en saldos. Se leen al abrir, al guardar, al volver y a mano, como los gastos.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Cambiar la firma de `guardar_gasto` rompe el APK anterior | El parámetro nuevo tiene valor por defecto y una prueba pgTAP llama con los nueve parámetros de la SPEC 07. |
| Un APK anterior edita el monto de un gasto dividido | Con `p_division` nulo, la base recalcula las partes con la forma guardada. |
| La base y la app calculan partes distintas y la vista previa engaña | La misma tabla de casos corre en pgTAP y en vitest. Lo guardado siempre es lo de la base. |
| `saldos_familia` se vuelve lenta con años de gastos | Usa los índices de `division` y `liquidacion`. Si hiciera falta, se agrega un resumen por par más adelante. |
| Cambiar `validar_misma_familia` afecta a otras tablas | Solo cambian las ramas de `division` y `liquidacion`. `02_privacidad_por_rol` y `03_bajas` cubren lo demás. |
| La app móvil solo se valida en CI con tipos y bundle | Lo que falte probar en un teléfono se anota en `docs/fase-4.md`. |

## Lo que **no** está en esta spec

- Registrar una compra como gasto (SPEC 09).
- Cuentas compartidas (SPEC 10) y cuentas por pagar (SPEC 11).
- Dinero del Menor (SPEC 12).
- Simplificar deudas, montos fijos, saldos en Inicio y editar pagos.

Cada una va en su propia spec.
