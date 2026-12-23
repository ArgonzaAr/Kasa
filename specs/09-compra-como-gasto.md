# SPEC 09 — Registrar la compra de una lista como gasto

> **Estado:** Implementado (probado en un teléfono Android el 2026-12-23)
> **Depende de:** SPEC 07 (gastos de la casa) y SPEC 08 (dividir), ya fusionadas en `main`
> **Fecha:** 2026-12-21
> **Objetivo:** Que al terminar el súper, quien pagó registre el total de lo tachado como gasto de la casa desde la misma lista, sin volver a escribir el monto, y que esos artículos no se cuenten dos veces.

## Por qué existe esta spec

Es la tercera de la Fase 4. Desde la Fase 3, una lista de Compras suma el precio × cantidad de lo tachado ("Total de lo tachado"), pero ese total no va a ningún lado. Hoy hay que abrir Finanzas y escribirlo a mano, y nada impide registrarlo dos veces.

Cubre estos requerimientos:

- **RF-49** (Debe): registrar el total de la compra como gasto familiar en un toque. "Cuando un Miembro toca 'Registrar como gasto', entonces se crea un gasto de $101 con categoría Comida, fecha de hoy y él como quien pagó (editable antes de guardar), y los artículos tachados quedan ligados a ese gasto para no contarlos dos veces (RN-17)".
- **RN-17**: el total es la suma de precio × cantidad de los artículos tachados que aún no están ligados a un gasto. Solo un Miembro o un Administrador lo registra como gasto, y cada artículo se liga a un solo gasto.

La base ya tiene casi todo desde la Fase 2 y la Fase 3:

- `articulo_lista.gasto_id`, que nadie puede escribir: el permiso de `update` no lo incluye ("solo lo pone la función que registra la compra").
- `validar_misma_familia` exige que el gasto sea de la familia de la lista.
- El disparador `articulo_autoria_y_reglas` no deja desmarcar ni cambiar el precio de un artículo ya ligado.
- `totalTachados` en `dominio/listas.ts` ya descuenta lo ligado.

Falta la función que crea el gasto y liga los artículos en una sola transacción, y las pantallas.

## Alcance

**Dentro:**

- **Botón "Registrar como gasto"** en una lista de Compras **familiar**, debajo de "Total de lo tachado".
  - Aparece si hay al menos un artículo tachado sin ligar y quien mira es adulto.
  - Abre el formulario de gasto en `/listas/[id]/gasto`, dentro de la sección Listas, en web y en móvil.
- **El formulario** es el de la SPEC 07 (`EditorGasto`), ya lleno:
  - Monto: el total de lo tachado. Si ningún tachado tiene precio, queda vacío.
  - Categoría Comida (si la familia no la tiene, Otros), pagué yo, hoy, para toda la casa.
  - Nota: el nombre de la lista ("Súper").
  - Dividir: la propuesta de la SPEC 08, igual que en un gasto nuevo.
  - Todo se puede cambiar antes de guardar, también el monto si el ticket dice otra cosa.
  - Arriba, en texto: "Se ligarán 5 artículos de Súper: Leche, Pan, Huevo y 2 más".
- **Al guardar**:
  - Se crea el gasto y se ligan los artículos tachados sin ligar que había al abrir el formulario, en una sola transacción.
  - Se ligan todos esos tachados, tengan precio o no: fueron parte de esa compra.
  - Regresa a la lista con el aviso "Compra registrada como gasto" y la acción **Ver gasto**. El total vuelve a $0.00.
  - Si entre abrir y guardar alguien ya registró alguno de esos artículos, no se guarda nada y se avisa: "Alguien ya registró parte de esta compra. Revisa la lista." Lo escrito se queda.
  - Reintentar después de perder la respuesta no crea otro gasto ni falla, igual que en la SPEC 07.
- **En la lista**:
  - Un artículo ligado se ve tachado, con "En un gasto" en texto, y no se puede desmarcar ni cambiar su precio (ya lo impide la base). Tocar "En un gasto" abre el gasto.
  - Los cambios llegan en vivo a quien tenga la lista abierta, como cualquier cambio de un artículo (RF-21).
- **En el gasto** (`/finanzas/[id]`): "De la lista Súper: 5 artículos", con un enlace a la lista si quien mira la puede ver.
- **Borrar el gasto** desliga los artículos (ya pasa: `on delete set null`), que vuelven a sumar en el total. La confirmación lo dice: "Sus 5 artículos de Súper vuelven a contar en la lista".
- **Menor**: ve la lista y tacha, pero no ve el botón. La base lo rechaza aunque llame directo.
- **Paridad**: las mismas pantallas, nombres y textos en web y móvil.
- **Pruebas**: pgTAP, vitest y `apps/web/pruebas/compras.e2e.mjs`.

**Fuera:**

- Registrar la compra de una lista **personal**. Sería un movimiento de las finanzas personales (SPEC 13), no un gasto de la casa. Queda para una spec chica posterior.
- Registrar solo algunos de los tachados. Se registra lo que está tachado; lo que no se compró, se destacha antes.
- Pagar la compra desde una cuenta compartida (SPEC 10).
- Que el gasto cambie si después cambian los artículos. El gasto es lo que se pagó; los artículos solo dicen de dónde salió.

## Modelo de datos

No hay tablas ni columnas nuevas. **Una migración nueva**, `20261222000001_compra_como_gasto.sql`:

- **`public.registrar_compra(p_id uuid, p_lista uuid, p_articulos uuid[], p_monto bigint, p_categoria uuid, p_pago uuid, p_beneficiario uuid, p_fecha date, p_nota text, p_division jsonb default null) returns jsonb`**:
  - `security invoker`. Crea el gasto llamando a `guardar_gasto` (alta, con el mismo id), así que valida montos, fechas, división y permisos igual que siempre.
  - Antes, revisa que la lista sea de Compras, familiar y de una familia donde soy adulto. Si no, `42501`.
  - Liga `p_articulos` con `privado.ligar_articulos`. Cada uno debe ser de esa lista, estar tachado y no tener gasto, o tener ya este mismo gasto (un reintento). Si alguno no cumple, falla con `P0001` y "Alguien ya registró parte de esta compra", y no queda nada.
  - Con una lista vacía de artículos, falla con `22023`.
  - Devuelve el gasto, sus partes y cuántos artículos ligó.
- **`privado.ligar_articulos(p_gasto uuid, p_lista uuid, p_articulos uuid[]) returns int`**: `security definer`, porque `gasto_id` no se puede escribir desde la API. Solo la llama `registrar_compra` y no se expone.
- **`registrar_compra` va a `RPC_REPETIBLES`.**

`pnpm db:types` regenera `tipos.generados.ts`.

En `packages/compartido`:

```ts
// dominio/compras.ts
export interface CompraPendiente {
  articulos: { id: string; texto: string }[]; // tachados sin ligar, en el orden de la lista
  totalCentavos: number;                       // lo mismo que totalTachados
}

compraPendiente(articulos): CompraPendiente | null   // null si no hay nada que registrar
puedeRegistrarCompra(rol, lista): boolean            // adulto y lista familiar de Compras
borradorDeCompra({ yo, lista, compra, categorias, hoy }): BorradorGasto
textoArticulosALigar(compra, nombreLista): string    // "Se ligarán 5 artículos de Súper: Leche, Pan, Huevo y 2 más"
```

## Plan de implementación

1. **Migración y pgTAP** (`supabase/tests/database/13_compra_como_gasto.test.sql`), con los tipos regenerados. Revisiones:
   - se crea el gasto y quedan ligados los tachados, con y sin precio;
   - el total de la lista (lo que ya no está ligado) baja a cero;
   - repetir la llamada no crea otro gasto ni falla;
   - si otro ya ligó un artículo, no se crea nada;
   - artículos de otra lista, sin tachar o de una lista personal no se ligan;
   - un Menor y otra familia reciben `42501`;
   - nadie escribe `gasto_id` directo;
   - borrar el gasto desliga los artículos;
   - con división, las partes suman el monto.
2. **Dominio** (`dominio/compras.ts`) con `test/compras.test.ts`, incluido el ejemplo de RF-48/RF-49 (Leche $28 × 2 y Pan $45 → $101.00).
3. **Datos**: `registrarCompra` en `datos/compras.ts` (exportado en `datos/index.ts`) y `compraDeGasto(gastoId)` para el detalle del gasto.
4. **Web**: botón y "En un gasto" en `listas/[id]`, la ruta `/listas/[id]/gasto` con `EditorGasto` y el aviso con Ver gasto; "De la lista" y la confirmación en `VerGasto`.
5. **Móvil**: lo mismo, con la ruta `(pestanas)/listas/[id]/gasto` en la pila de Listas. La lista pasa de `listas/[id].tsx` a la carpeta `listas/[id]/` para poder tener esa ruta.
6. **Pruebas de punta a punta**: nueva `apps/web/pruebas/compras.e2e.mjs`.
7. **Documentación**: `docs/fase-4.md` con las notas de esta spec y lo que falte probar en un teléfono.

Cada paso es un commit propio y deja la app funcionando.

## Criterios de aceptación

- [x] Con Leche $28 × 2 y Pan $45 tachados en Súper, Luis (Miembro) toca "Registrar como gasto" y el formulario viene con $101.00, Comida, pagado por él, hoy y la nota "Súper".
- [x] Al guardar, Finanzas tiene un gasto de $101.00, Leche y Pan dicen "En un gasto" y el total de la lista queda en $0.00.
- [x] Un artículo tachado sin precio también queda ligado y no cambia el monto.
- [x] Luis cambia el monto a $105.50 antes de guardar y el gasto queda en $105.50.
- [x] Un artículo ligado no se puede desmarcar ni cambiar de precio.
- [x] Si Ana registra la misma compra en otro teléfono antes que Luis, a Luis se le avisa y no se crea un segundo gasto.
- [x] Repetir el guardado después de perder la respuesta deja un solo gasto.
- [x] Al borrar el gasto, la confirmación dice que los artículos vuelven a contar, y el total de la lista vuelve a $101.00.
- [x] Sofía (Menor) tacha artículos pero no ve el botón, y la base rechaza la llamada directa.
- [x] Una lista de Compras personal y una lista de Tareas no muestran el botón.
- [x] El gasto muestra "De la lista Súper: 2 artículos" con enlace a la lista.
- [x] Con la lista abierta en otro navegador, Leche y Pan pasan a "En un gasto" sin recargar.
- [x] Todo lo tocable mide al menos 44 × 44, y "En un gasto" se dice con texto, no solo con color.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

**Del dueño (2026-12-21), aprobadas:**

- **Solo listas familiares.** RF-49 habla de un gasto familiar. La compra de una lista personal iría a las finanzas personales y queda para después.
- **Formulario lleno, no un solo toque.** RF-49 dice "en un toque" y también "editable antes de guardar": un toque abre el formulario ya lleno y otro guarda. Así se puede ajustar el monto al ticket o dividir.
- **Se ligan todos los tachados, también los que no tienen precio.** Fueron parte de esa compra, y así no se quedan "pendientes" para siempre.
- **Si alguien se adelantó, no se guarda nada.** Ligar solo lo que quedó haría un gasto con un monto que ya no corresponde.
- **El monto se puede cambiar.** El gasto es lo que se pagó; el total de la lista es solo la propuesta.
- **Se regresa a la lista, no a Finanzas.** Es donde estaba la persona, y ahí se ve que el total quedó en cero. El aviso trae Ver gasto.

**Técnicas:**

- **Sí:** una RPC (`registrar_compra`) que crea el gasto y liga los artículos en la misma transacción, reusando `guardar_gasto` para no duplicar reglas.
- **Sí:** la app manda qué artículos vio. Si la base ligara "lo tachado ahora", podría llevarse algo que alguien tachó mientras se llenaba el formulario.
- **Sí:** ligar con una función `security definer` en `privado`. `gasto_id` sigue sin poder escribirse desde la API.
- **No:** guardar en el gasto de qué lista salió. Se sabe por sus artículos, y no hace falta una columna más.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Dos personas registran la misma compra a la vez | La RPC bloquea los artículos (`for update`) y falla si alguno ya tiene gasto; la otra persona ve el aviso. |
| El gasto se borra y los artículos quedan bloqueados | `on delete set null` ya los desliga, y se pueden desmarcar de nuevo. Una prueba lo cubre. |
| La SPEC 08 todavía no está en `main` | Esta spec se implementa después de fusionar el PR #28, porque usa `guardar_gasto` con división. |
| La app móvil solo se valida en CI con tipos y bundle | Lo que falte probar en un teléfono se anota en `docs/fase-4.md`. |

## Lo que **no** está en esta spec

- La compra de una lista personal como movimiento personal.
- Registrar solo parte de lo tachado.
- Cuentas compartidas (SPEC 10), cuentas por pagar (SPEC 11) y dinero del Menor (SPEC 12).

Cada una va en su propia spec.
