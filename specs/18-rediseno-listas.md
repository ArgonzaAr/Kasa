# SPEC 18 — Rediseño 5: Listas

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 17
> **Fecha:** 2026-12-22
> **Objetivo:** Que Listas se vea como en el prototipo: las listas a un lado (portal) o como pestañas (teléfono), la lista abierta en la misma pantalla, agregar en línea y el carrito con Terminar compra, sin perder lo que aprobaron las SPEC 01 y 09.

## Alcance

**Dentro:**

- **Portal, dos columnas** en `/listas` y `/listas/[id]`: a la izquierda **Tus listas** (tarjeta con borde, radio 22) con cada lista y sus pendientes, la elegida en azul de marca y marcada con `aria-current="page"`; De la familia primero y Solo para ti después; abajo, **Nueva lista**. A la derecha, la lista abierta en tarjeta con fondo superficie. `/listas` abre la primera lista; `/listas/[id]`, esa. Las dos páginas llevan el encabezado "Listas" con Agregar.
- **Teléfono, pestañas**: las listas como pastillas desplazables (nombre y pendientes; la elegida en azul de marca) y un + punteado para Nueva lista; debajo, la lista elegida en la misma pantalla. `/listas/[id]` abre la pestaña con esa lista elegida.
- **Agregar en línea**: un campo "Agregar a {lista}" con el botón Agregar de 52 a su lado; en Compras, Precio y Cantidad (opcionales, SPEC 01) debajo.
- **Artículos** en renglones separados por una línea: casilla de 26 con radio 9 (azul y palomita al tacharla), el texto (tachado y en gris al hacerlo), en Compras el precio por cantidad (SPEC 01), la inicial de quien lo agregó o lo marcó y **Editar**. Lo demás igual (En un gasto, editar, borrar).
- **Carrito** (Compras): recuadro `azulClaro` con "En el carrito, N artículos", el total de lo tachado y **Terminar compra**, que hace lo de "Registrar como gasto" de la SPEC 09 (solo adultos, solo si hay algo tachado sin gasto).
- **Ayuda** debajo: en Compras, "Tacha lo que ya está en el carrito: el total sube solo…"; en las demás, "Toca algo para tacharlo. Los demás lo ven al instante."
- **Cambiar o borrar la lista** sigue al final de la lista abierta.
- **Paridad** web y móvil; e2e de listas y compras ajustadas.

## Modelo de datos

Sin migraciones ni funciones nuevas en `packages/compartido`; `listarListas` ya da pendientes y total. El resumen de listas en vivo pasa a `secciones/listas/datos.ts` en cada app (Inicio lo reutiliza).

## Criterios de aceptación

- [x] En el portal, Tus listas y la lista abierta se ven lado a lado; elegir otra lista la abre sin dejar la página y la marca como actual.
- [x] En el teléfono, las listas son pestañas con sus pendientes y la elegida se abre debajo.
- [x] Agregar en línea pone el artículo en la lista abierta; en Compras pide precio y cantidad opcionales (SPEC 01).
- [x] Tachar actualiza "En el carrito" y su total en vivo; Terminar compra registra el gasto como en la SPEC 09 y no aparece para Sofía (Menor) ni sin nada tachado.
- [x] Editar, borrar, En un gasto y Cambiar o borrar la lista siguen como antes.
- [x] Todo lo tocable mide al menos 44 × 44 y la lista actual se marca con `aria-current` / seleccionado, no solo con color.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **"Terminar compra" en lugar de "Registrar como gasto"**, con lo que pide la SPEC 09 (regla de la SPEC 14).
- **Se quedan Precio y Cantidad al agregar** en Compras: la SPEC 01 los aprobó; el prototipo solo los pone al editar.
- **Se quedan De la familia y Solo para ti** en Tus listas: la SPEC 01 separa lo personal.
- **`/listas` abre la primera lista** en lugar de una página de tarjetas: el prototipo siempre tiene una lista abierta.
