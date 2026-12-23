# SPEC 20 — Rediseño 7: Finanzas

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 19
> **Fecha:** 2026-12-22
> **Objetivo:** Que Finanzas se vea como en el prototipo: la cifra grande con la barra por categoría, las tarjetas de Por pagar, Saldos, Cuentas y Menores lado a lado, y Mío con lo que te queda y cuánto llevas gastado, sin perder lo que aprobaron las SPEC 07 a 13.

## Alcance

**Dentro:**

- **Cifra grande** (De la casa): sección con fondo superficie y radio 26; a la izquierda "Total del mes" (o "Suma con estos filtros", o "Tus gastos" para un Menor), la cifra en grande (52 a 84) y cuántos gastos son; a la derecha, para adultos, **una barra** con un tramo por categoría (las cuatro de más gasto y "Otras" si hay más de cinco) y la leyenda con cada categoría y su monto. La barra solo repite lo que dice la leyenda.
- **Tarjetas lado a lado**: Por pagar, Saldos, Cuentas compartidas y Menores en una cuadrícula que se acomoda sola (en el teléfono, una debajo de otra), con borde y radio 22.
- **Gastos del mes**: filtros y gastos por día siguen como en la SPEC 07, debajo de las tarjetas.
- **Mío** (SPEC 13): sección con "Solo tú ves esta parte", lo que te queda en grande, la frase de siempre ("Te quedan $2,300.00" o "Gastaste … más de lo que entró") y una barra con cuánto de lo que entró ya se gastó: "$7,700.00 gastado de $10,000.00 que entró". Sin ingresos, sin barra.
- La página de Finanzas del portal usa el ancho del prototipo (1120).
- **Paridad** web y móvil; e2e ajustadas.

**Fuera:** las **metas de las cuentas compartidas** (necesitan una migración y regenerar los tipos con Docker); van en su propia spec.

## Modelo de datos

Sin migraciones. En `packages/compartido/dominio`: `barraDeCategorias(totales)` en `gastos.ts` y `avanceDelMes(resumen)` en `finanzasPersonales.ts`.

## Criterios de aceptación

- [x] Con gastos de seis categorías, la barra tiene cinco tramos (el último, "Otras") y la leyenda dice cada monto; con un filtro, la cifra y la barra cambian con él.
- [x] Las tarjetas de Por pagar, Saldos, Cuentas y Menores se ven lado a lado en la computadora y una debajo de otra en el teléfono.
- [x] En Mío, con $10,000 de ingresos y $7,700 de gastos, se lee "Te quedan $2,300.00" y "$7,700.00 gastado de $10,000.00 que entró".
- [x] Un Menor ve "Tus gastos" sin barra por categoría y sin las tarjetas de adultos (SPEC 12).
- [x] Todo lo tocable mide al menos 44 × 44 y nada se sale de la pantalla en un teléfono angosto.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **"Total del mes" en lugar de "Gastado en diciembre"**: es la etiqueta que aprobó la SPEC 07 y la que cambia con los filtros.
- **Sin "te quedan de presupuesto"** en De la casa: no hay presupuesto familiar; se dice cuántos gastos son.
- **Metas fuera de esta spec**, por decisión del dueño (2026-12-22): requieren migración y tipos generados con Docker, que no hay en esta máquina.
