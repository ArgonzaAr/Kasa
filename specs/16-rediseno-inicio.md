# SPEC 16 — Rediseño 3: Inicio

> **Estado:** Implementada (criterios cubiertos en CI y probada en el teléfono el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 y 15
> **Fecha:** 2026-12-22
> **Objetivo:** Que Inicio se vea como en el prototipo: quién tiene qué hoy, el día como línea de tiempo, lo que hay por pagar en una tarjeta azul y lo que falta del súper, sin perder lo que aprobaron las SPEC 04, 07 y 11.

## Alcance

**Dentro:**

- **Quién tiene qué hoy** (nuevo, con datos reales): una tarjeta por integrante con su avatar, su nombre ("Tú" para quien mira) y lo primero que le toca hoy: "Junta escolar a las 19:00", "Posada, todo el día" o "Día libre". Un evento cuenta para quienes van (SPEC 15); si no tiene a nadie, para quien lo creó. Lo que ya pasó cuenta solo si no queda nada después.
- **Hoy y mañana** (antes "Calendario"; el prototipo dice "Esta semana"): Hoy como línea de tiempo y Mañana en su recuadro, con "Abrir calendario". **Se conserva lo aprobado en la SPEC 04**: solo hoy y mañana; pasado mañana no aparece.
- **Por pagar** (adultos, SPEC 11): tarjeta azul (fondo marca, texto blanco) con lo vencido y lo que vence en 7 días, cada fila con su vencimiento y su monto, y **Ver las finanzas de la casa**. Sin nada, no aparece.
- **Falta del súper** (nuevo): los artículos pendientes de la primera lista de Compras de la familia, como etiquetas (hasta 8 y "y 3 más"), con **Abrir lista**. Sin pendientes: "Ya está todo comprado." Sin lista de Compras familiar, no aparece.
- **Listas activas**, **Notas** y **Finanzas** (SPEC 04 y 07) siguen, con el aspecto de sección del prototipo (borde o fondo superficie, radio 22, título 19/700).
- **Orden**: Quién tiene qué hoy; luego Hoy y mañana junto a Por pagar y Falta del súper (en el teléfono, uno debajo del otro); después Listas activas, Notas y Finanzas.
- **Paridad** web y móvil; e2e de Inicio ajustada y con lo nuevo.

## Modelo de datos

Sin migraciones. En `packages/compartido`: `listarParticipantes(db, eventoIds)` en `datos/calendario.ts`; `quienTieneQueHoy` y `listaDelSuper` en `dominio/inicio.ts`.

## Criterios de aceptación

- [x] Con "Junta escolar" hoy a las 19:00 para Ana y Luis, la tarjeta de los dos dice "Junta escolar a las 19:00" y la de Sofía "Día libre".
- [x] Hoy se ve como línea de tiempo y Mañana en su recuadro; un evento de pasado mañana no aparece (SPEC 04).
- [x] La tarjeta azul de Por pagar muestra lo vencido y lo próximo a un adulto y no a Sofía.
- [x] Falta del súper muestra lo pendiente de Súper; al tachar todo, "Ya está todo comprado."
- [x] Listas activas, Notas y Finanzas siguen funcionando como en las SPEC 04 y 07; si uno falla, los demás se ven.
- [x] Todo lo tocable mide al menos 44 × 44.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **Hoy y mañana en lugar de "Esta semana"**: la SPEC 04 aprobó solo hoy y mañana; se toma el aspecto del prototipo con ese alcance.
- **Se quedan Listas activas, Notas y Finanzas** aunque el prototipo no los tenga en Inicio: son de la SPEC 04 y de la 07.
- **Todo el día antes que lo que tiene hora** en Quién tiene qué hoy: si alguien tiene hoy los dos, su tarjeta dice el de todo el día (decidido el 2026-12-22).
