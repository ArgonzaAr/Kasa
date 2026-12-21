# SPEC 07 — Gastos de la casa

> **Estado:** Implementado (probado en el teléfono el 2026-12-21)
> **Depende de:** SPEC 04 (Inicio) y SPEC 06 (guardado en un solo viaje), ya fusionadas en `main`
> **Fecha:** 2026-12-18
> **Objetivo:** Que la familia registre sus gastos y vea cuánto lleva gastado en el mes, en Finanzas y en Inicio, en web y móvil.

## Por qué existe esta spec

Es la primera de la Fase 4 (Finanzas). Hoy Finanzas y la acción Gasto del + dicen "llega pronto". Todo lo demás de la fase se apoya en los gastos: dividirlos, pagarlos desde una cuenta, generarlos desde una compra o desde una cuenta por pagar.

Cubre estos requerimientos:

- **RF-26** (Debe): registrar un gasto. "Solo el monto es obligatorio, lo demás tiene valor por defecto". La cuenta de origen queda para la spec de cuentas compartidas.
- **RF-27** (Debería): categorías. Se usan las seis iniciales; editarlas queda fuera.
- **RF-28** (Debe): ver los gastos del mes y filtrarlos por categoría y por miembro, con su suma.
- **RF-29** (Debe): total del mes y comparación con el mes anterior en Inicio.
- **RF-41** (Debería), en parte: el Menor registra sus propios gastos. Su saldo queda fuera.

La base ya tiene desde la Fase 2 las tablas `gasto` y `categoria`, con RLS, bitácora y las categorías que crea `crear_familia`. Al revisarla contra esta spec aparecieron cuatro problemas:

1. **Un gasto de alguien que ya salió no se puede editar.** `privado.validar_misma_familia` revisa a quien pagó en cada `update`, aunque no cambie. Si Luis salió de la familia, corregir el monto de un gasto suyo falla con `23514`.
2. **La fecha por defecto es la de UTC.** `gasto.fecha` usa `current_date`. Un gasto registrado a las 8 de la noche en México quedaría con la fecha de mañana y, a fin de mes, en otro mes.
3. **Un adulto puede reescribir quién registró el gasto.** El permiso de `update` sobre `gasto` abarca todas las columnas, incluidas `creado_por` y `familia_id`.
4. **Los íconos de categoría no existen en la app.** La base guarda `comida`, `casa`, `transporte`, `escuela`, `salud` y `otros`, pero `ICONOS` no los tiene.

## Alcance

**Dentro:**

- **Registrar un gasto** (`/finanzas/nuevo`, acción Gasto del +).
  - A la vista hay tres campos (RF-12): **Monto**, **Categoría** y **Quién pagó**.
  - "Más opciones" despliega **Fecha**, **Para quién** y **Nota**.
  - Valores por defecto: categoría Otros, pagué yo, hoy, para toda la casa y sin nota. Si la familia no tiene Otros, queda "Sin categoría".
  - Quién pagó ofrece a los adultos de la familia. Para quién ofrece "Toda la casa" y a cada integrante.
  - Si se elige a un Menor en Para quién, el formulario avisa: "Sofía podrá ver este gasto".
  - Al guardar, regresa a Finanzas con el aviso "Gasto guardado".
  - Si falla, muestra el error y conserva lo escrito.
- **Ver los gastos del mes** (`/finanzas`, adultos).
  - Arriba, el total del mes en grande y una barra por categoría con su nombre y su monto, de mayor a menor.
  - Debajo, los gastos agrupados por día, del más reciente al más antiguo. Cada fila muestra categoría con ícono, nota, quién pagó, para quién (si no es toda la casa) y monto.
  - Se puede ir a meses anteriores y regresar, pero no a meses futuros.
- **Filtrar** por categoría y por quién pagó. Los dos filtros se combinan. Con un filtro activo se ven solo esos gastos y su suma, con "Quitar filtros". Al cambiar de mes, los filtros se conservan.
- **Ver, editar y borrar un gasto** (`/finanzas/[id]`).
  - Cualquier adulto edita o borra cualquier gasto de la familia, como dice la matriz de permisos.
  - Borrar pide confirmación y regresa con el aviso "Gasto borrado".
  - Se muestra quién lo registró.
  - Si quien pagó ya salió de la familia, se sigue viendo su nombre y el gasto se puede editar.
- **Menor.**
  - En Finanzas ve "Tus gastos": los que se hicieron para él y los que registró, por mes y con su suma. No ve el total de la casa, la barra por categoría ni los filtros.
  - Al registrar, llena Monto, Categoría y, en "Más opciones", Fecha y Nota. El gasto siempre queda pagado por él y para él.
  - No edita ni borra. Al abrir un gasto lee "Si algo está mal, pídele a un adulto que lo corrija".
  - Lo que registra cuenta en el total de la casa, y los adultos lo ven con su nombre.
- **Bloque Finanzas en Inicio** (solo adultos).
  - Muestra lo gastado del 1 a hoy y el total del mes anterior completo: "Diciembre: $4,250.00" y "Noviembre completo: $9,800.00".
  - Tocarlo abre `/finanzas`.
  - Sin gastos en ninguno de los dos meses: "Todavía no hay gastos este mes" con la acción "Registrar gasto".
  - Tiene su propio `Esqueleto` y su `BannerError` con Reintentar. Si falla, los demás bloques se siguen viendo.
  - Va al final: después de Notas en móvil y como un bloque más en web.
  - El estado de familia nueva ("Invitar a tu familia") solo aparece si tampoco hay gastos.
- **Estados de toda pantalla**: esqueleto, vacío con una acción ("Aún no hay gastos en diciembre" y "Registrar gasto") y error con Reintentar.
- **Actualización automática**: Finanzas y el bloque de Inicio se leen al abrir, después de guardar o borrar y al volver a la pestaña o a la app.
- **Refrescar a mano** en Finanzas (`/finanzas`), para adultos y para el Menor:
  - En móvil, se desliza la lista hacia abajo. También funciona con el mes vacío.
  - En web, un botón "Actualizar" con ícono junto al mes.
  - Vuelve a leer los gastos, las categorías y los nombres. Conserva el mes y los filtros.
  - Mientras lee, lo que ya se veía sigue en pantalla, sin esqueleto. En web el botón dice "Actualizando…" y no se puede volver a tocar.
  - Si falla, se conservan los gastos ya cargados y aparece el `BannerError` con Reintentar.
  - Al terminar, se anuncia "Gastos actualizados" al lector de pantalla.
- **Paridad**: las mismas pantallas, nombres y textos en web y móvil.
- **Pruebas**: pgTAP, vitest y `apps/web/pruebas/finanzas.e2e.mjs`.

**Fuera (para otras specs):**

Este es el reparto propuesto para el resto de la Fase 4. Los números pueden cambiar.

| Spec | Contenido | Requerimientos |
| --- | --- | --- |
| 08 | Dividir un gasto, quién debe a quién y liquidar | RF-37 a RF-39, aviso de liquidación de RF-45 |
| 09 | Registrar la compra de una lista como gasto | RF-49 |
| 10 | Cuentas compartidas y pagar un gasto desde una cuenta | RF-34 a RF-36 |
| 11 | Cuentas por pagar, sus avisos y su bloque en Inicio | RF-30 a RF-33, RF-44, resto de RF-11 |
| 12 | Dinero del Menor: domingo y saldo | RF-40, resto de RF-41 |
| 13 | Finanzas personales y el control "De la casa / Mío" | RF-42, RF-43 |

Tampoco entran:

- Agregar, renombrar o borrar categorías. Va en una spec chica posterior.
- Presupuestos, foto del ticket y gráficas por mes. Son de la V2.
- Registrar gastos sin conexión.

## Modelo de datos

No hay tablas nuevas. **Una migración nueva**, `20261219000001_gastos.sql`:

- **Límites de `gasto`**:
  - `nota` de hasta 200 caracteres;
  - `monto_centavos` de hasta 999,999,999 ($9,999,999.99).
- **Permisos de `update`**: se revoca el de toda la tabla y se concede solo sobre `categoria_id`, `pago_usuario_id`, `beneficiario_id`, `monto_centavos`, `fecha` y `nota`. Las políticas RLS no cambian.
- **`privado.validar_misma_familia`**: en un `update` de `gasto`, revisa a quien pagó y al beneficiario solo si cambiaron. En un `insert` revisa siempre, como hoy.
- **`public.guardar_gasto(p_id uuid, p_nuevo boolean, p_familia uuid, p_monto bigint, p_categoria uuid, p_pago uuid, p_beneficiario uuid, p_fecha date, p_nota text) returns jsonb`**:
  - `security invoker`: las políticas RLS de `gasto` siguen siendo la barrera.
  - Con `p_nuevo` verdadero, inserta con el id que pone la app. Si ese id ya existe y lo registré yo, devuelve el gasto guardado sin tocarlo. Así se puede reintentar sin duplicar, también para un Menor, que no tiene permiso de editar.
  - Con `p_nuevo` falso, actualiza. Si el gasto ya no existe, falla con `P0002` y el mensaje "Este gasto ya no existe". Si lo veo pero no lo puedo editar, falla con `42501`.
  - Rechaza con `22023` una fecha posterior a `current_date + 1`. Ese día de margen cubre la diferencia entre UTC y la hora local.
  - Devuelve el gasto guardado.
- **`public.resumen_gastos(p_familia uuid, p_hoy date) returns table (total_centavos bigint, anterior_centavos bigint)`**:
  - `security invoker` y `stable`.
  - `total_centavos` suma del día 1 del mes a `p_hoy`. `anterior_centavos` suma el mes anterior completo.
  - Devuelve 0 cuando no hay gastos.

`pnpm db:types` regenera `tipos.generados.ts`.

Tipos en `packages/compartido`:

```ts
// dominio/gastos.ts
export interface Gasto {
  id: string;
  montoCentavos: number;
  moneda: Moneda;
  categoriaId: string | null;
  pagoUsuarioId: string | null;
  beneficiarioId: string | null; // null = toda la casa
  creadoPor: string | null;
  fecha: string; // "AAAA-MM-DD", sin hora
  nota: string | null;
  creadoEn: Date;
}

export interface BorradorGasto {
  monto: string; // como lo escribe la persona
  categoriaId: string | null;
  pagoUsuarioId: string;
  beneficiarioId: string | null;
  fecha: string;
  nota: string;
}

export interface FiltroGastos {
  categoriaId: string | null;
  pagoUsuarioId: string | null;
}
```

Convenciones:

- Los montos son centavos enteros y se leen con `centavosDesdeTexto`. Nunca flotantes (RN-08).
- La fecha de un gasto es un día, no un momento. La app siempre manda el día local del dispositivo, nunca confía en `current_date`.
- El total que se ve en Finanzas es la suma de los gastos que se ven.

## Plan de implementación

1. **Migración y pgTAP** (`supabase/tests/database/10_gastos.test.sql`), con los tipos regenerados. Revisiones:
   - crear y editar con `guardar_gasto`;
   - repetir el alta no duplica, como adulto y como Menor;
   - editar un gasto borrado falla con `P0002`;
   - un Menor no crea a nombre de otra persona, no edita y no borra;
   - nadie cambia `creado_por` ni `familia_id`;
   - un gasto de alguien que salió se puede editar, pero no se le puede asignar uno nuevo;
   - límites de monto, nota y fecha;
   - `resumen_gastos` suma bien en cambio de mes y de año, y a un Menor o a otra familia no les revela el total.
2. **Dominio** (`packages/compartido/src/dominio/gastos.ts`) con `test/gastos.test.ts`: validar el borrador, agrupar por día, filtrar, sumar, totales por categoría, límites del mes, textos y `puedeEditarGasto(rol)`. `permisos(rol)` ya trae `finanzasFamiliares`.
3. **Datos** (`packages/compartido/src/datos/gastos.ts`, exportado en `datos/index.ts`): `listarCategorias`, `leerGastosDelMes`, `obtenerGasto`, `crearGasto`, `editarGasto`, `borrarGasto` y `leerResumenGastos`.
   - `leerGastosDelMes` lee en páginas de 1,000, el tope de la API (`max_rows`), para que el total nunca quede corto.
   - `guardar_gasto` se agrega a `RPC_REPETIBLES` en `db/limite.ts`.
   - `nuevoIdEvento` pasa a `datos/id.ts` como `nuevoId`, y lo usan eventos y gastos.
4. **Íconos** de las seis categorías en `packages/compartido/src/navegacion/iconos.ts`. Una categoría con un ícono desconocido usa el de `otros`.
5. **Web, ver**: `apps/web/src/secciones/finanzas/` (`VerFinanzas.tsx`, `ResumenMes.tsx`, `FiltrosGastos.tsx`, `FilaGasto.tsx`, `datos.ts`, `finanzas.module.css`) y la página `finanzas/page.tsx`, con la vista de adulto y la de Menor, y el botón Actualizar.
6. **Web, registrar y editar**: `EditorGasto.tsx`, `NuevoGasto.tsx` y `VerGasto.tsx`, con las páginas `finanzas/nuevo` y `finanzas/[id]`. `agregar.ts` pasa a `{ disponible: true, ruta: "/finanzas/nuevo" }`.
7. **Móvil, ver**: `finanzas.tsx` se vuelve la carpeta `(pestanas)/finanzas/` con su `_layout.tsx` e `index.tsx`, y los mismos componentes en `apps/movil/src/secciones/finanzas/`. Deslizar para refrescar usa `RefreshControl` de React Native.
8. **Móvil, registrar y editar**: `nuevo.tsx` y `[id].tsx`, con teclado decimal en Monto y el selector de fecha que ya usa Calendario. Se conecta su `agregar.ts`.
9. **Inicio**: `BloqueFinanzas` en las dos apps y el dato `gastos` en `soloInvitar` (`dominio/inicio.ts`), con sus pruebas en `inicio.test.ts`.
10. **Pruebas de punta a punta.**
    - Nueva `apps/web/pruebas/finanzas.e2e.mjs`.
    - Se actualizan las que esperaban "llega pronto": `navegacion.e2e.mjs`, `familia.e2e.mjs` e `inicio.e2e.mjs`.
    - Si ninguna pantalla usa ya `Pronto` ni `textoPronto`, se quitan junto con su prueba.
11. **Documentación**: `docs/fase-4.md` con las notas de esta spec, su enlace en `README.md` y lo que falte probar en un teléfono.

Cada paso es un commit propio y deja la app funcionando.

## Criterios de aceptación

- [x] Desde cualquier pestaña, + y Gasto abren el formulario. Escribir solo el monto y guardar crea el gasto con Otros, pagado por mí, con la fecha de hoy y para toda la casa.
- [x] Un gasto de $850 pagado por Ana aparece en la lista del mes con su nombre y suma $850.00 al total.
- [x] El formulario muestra tres campos. Fecha, Para quién y Nota solo aparecen al abrir "Más opciones".
- [x] Monto vacío, en cero, con letras o mayor a $9,999,999.99 no se guarda y muestra un mensaje en español.
- [x] No se puede elegir una fecha futura.
- [x] Un gasto registrado el último día del mes a las 11 de la noche en México queda en ese día y en ese mes.
- [x] Filtrar por Comida muestra solo esos gastos y su suma. Agregar el filtro de Ana deja solo los de Comida que pagó Ana.
- [x] Las barras por categoría suman el total del mes, y cada una dice su nombre y su monto en texto.
- [x] Se puede ver el mes anterior y regresar. En el mes actual no hay forma de avanzar.
- [x] Un adulto edita y borra un gasto que registró otra persona. Borrar pide confirmación y el total cambia.
- [x] Después de que Luis sale de la familia, sus gastos conservan su nombre y se puede corregir su monto.
- [x] Repetir un guardado, como al reintentar, no crea un gasto de más, ni para un adulto ni para un Menor.
- [x] Sofía (Menor) ve solo los gastos hechos para ella y los suyos, sin total de la casa, ni siquiera consultando la base directo.
- [x] Sofía registra $50 de Escuela. Ana lo ve con el nombre de Sofía, y el total de la casa sube $50.00.
- [x] Sofía no ve acciones para editar o borrar, y la base rechaza ambas.
- [x] El día 15, el bloque de Inicio muestra lo gastado del 1 al 15 y el total completo del mes anterior. Un Menor no ve el bloque.
- [x] Con Finanzas abierta en web, Luis registra un gasto desde otra sesión. Ana toca Actualizar y lo ve, con el total al día, sin recargar la página y con su mes y sus filtros intactos.
- [x] En móvil, deslizar hacia abajo en Finanzas vuelve a leer los gastos, también con el mes vacío.
- [x] Si Actualizar falla, los gastos ya cargados siguen en pantalla junto al error con Reintentar.
- [x] Si el bloque de Finanzas falla, Calendario, Listas y Notas se siguen viendo en Inicio.
- [x] Cada alta, cambio y borrado de un gasto queda en `bitacora` con quién y cuándo (RNF-11).
- [x] Todo lo tocable mide al menos 44 × 44, y los filtros activos se anuncian y no dependen solo del color.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

**Del dueño (2026-12-18):**

- **Sí:** empezar la Fase 4 solo con los gastos de la casa. Dividirlos va en la spec siguiente.
- **Sí:** el Menor ve y registra lo suyo desde ahora. La base ya lo permite.
- **Sí:** el gasto de un Menor cuenta en el total de la casa. Es dinero que gastó la familia, y el total siempre es la suma de lo que se ve.
- **No:** editar categorías en esta spec. Las seis iniciales bastan para empezar.
- **Sí:** poder refrescar Finanzas a mano. Sin cambios en vivo, es la forma de ver lo que otra persona acaba de registrar sin salir de la pantalla.

**Técnicas, para revisar al aprobar:**

- **Sí:** guardar con una RPC, `guardar_gasto`, y no con un `insert` directo. Se reintenta sin duplicar dinero, y la SPEC 08 la amplía para guardar las divisiones en la misma transacción.
- **Sí:** separar alta y edición con `p_nuevo`. `guardar_evento` vuelve a crear lo que alguien borró; con dinero es mejor avisar que revivir un gasto borrado.
- **No:** dejar que el Menor edite o borre lo que registró. La matriz de permisos solo le da ver y crear.
- **No:** Realtime en gastos. La especificación lo reserva para listas, notas y calendario; lo demás se refresca al abrir, al volver y, en Finanzas, a mano.
- **No:** gastos con fecha futura. Un gasto es una salida de dinero ya hecha; lo que falta pagar será una cuenta por pagar.
- **No:** ofrecer a un Menor en Quién pagó. Si el gasto no fuera además para él, no podría ver algo que aparece pagado por él. Al editar uno que él registró, se conserva su nombre.
- **No:** mostrar apartados vacíos de Por pagar, Quién debe a quién o Cuentas compartidas. Cada spec agrega el suyo al llegar.
- **Sí:** la barra por categoría usa solo tonos azules con texto. Los colores de integrante son la única excepción a la paleta (RN-18).

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La SPEC 08 cambia los parámetros de `guardar_gasto` y un teléfono con el APK anterior deja de guardar | La 08 agrega las divisiones como parámetro con valor por defecto, para que la llamada anterior siga funcionando. |
| Cambiar `validar_misma_familia` afecta a otras tablas que la usan | Solo cambia la rama de `gasto`. Las pruebas de `02_privacidad_por_rol` y `03_bajas` cubren lo demás. |
| Dos adultos editan el mismo gasto a la vez y gana el último | Se acepta. La bitácora conserva el valor anterior. |
| La app móvil solo se valida en CI con tipos y bundle | Lo que falte probar en un teléfono se anota en `docs/fase-4.md`, como en la Fase 3. |

## Lo que **no** está en esta spec

- Dividir gastos, saldos entre personas y liquidaciones.
- Registrar una compra como gasto.
- Cuentas compartidas y cuentas por pagar.
- Domingo y saldo del Menor.
- Finanzas personales.
- Edición de categorías.

Cada una va en su propia spec.
