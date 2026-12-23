# SPEC 19 — Rediseño 6: Notas

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 18
> **Fecha:** 2026-12-22
> **Objetivo:** Que Notas se vea como en el prototipo: un buscador, las notas como tarjetas (a un lado en el portal, en dos columnas en el teléfono) y la nota abierta con Fijar y quién la ve, sin perder lo que aprobó la SPEC 02.

## Alcance

**Dentro:**

- **Buscador** "Buscar en notas" que filtra al escribir por título, texto y casillas, sin importar acentos ni mayúsculas. Sin resultados: "Ninguna nota tiene «…»."
- **Portal, dos columnas** en `/notas` y `/notas/[id]`: a la izquierda **Tus notas** (tarjeta con borde, radio 22) con el buscador, Todas / Familiares / Personales (SPEC 02) y las notas (título y, debajo, Fijada, Familiar o Personal, casillas hechas y quién la editó y cuándo), Fijadas arriba; la abierta con fondo `azulClaro` y `aria-current="page"`. A la derecha, la nota abierta en tarjeta con fondo superficie. `/notas` abre la primera; el encabezado "Notas" lleva "+ Nueva nota" y Agregar.
- **Teléfono**: el buscador arriba y las notas en dos columnas; las fijadas con fondo `azulClaro` y las demás con borde.
- **Nota abierta** (portal y teléfono): arriba, quién la ve ("La ve toda la familia." o "Solo tú la ves.") y la última edición, con **Fijar** / **Fijada** (botón que se anuncia presionado); el título grande, el texto o las casillas, y Editar y Borrar si se puede (SPEC 02). El editor sigue con Texto / Casillas y Familiar / Personal.
- **Paridad** web y móvil; e2e de notas ajustada y con el buscador.

## Modelo de datos

Sin migraciones. En `packages/compartido/dominio/notas.ts`: `buscarNotas(notas, texto)` y `quienLaVe(nota)`.

## Criterios de aceptación

- [x] Escribir "wifi" deja solo la nota "Clave del wifi"; "clave" sin acento ni mayúscula también la encuentra, y una palabra que solo está en una casilla encuentra esa nota.
- [x] En el portal, Tus notas y la nota abierta se ven lado a lado; elegir otra nota la abre sin dejar la página.
- [x] En el teléfono, las notas van en dos columnas y las fijadas se distinguen por el fondo y por la palabra Fijada.
- [x] Fijar y Fijada se anuncian como botón presionado; una nota fijada sale en Fijadas para los demás, en vivo.
- [x] Crear, editar, casillas en vivo, Familiar y Personal y lo que ve el Menor siguen como en la SPEC 02.
- [x] Todo lo tocable mide al menos 44 × 44.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **Se queda ver antes de editar**: la SPEC 02 aprobó abrir la nota, marcar casillas y tocar Editar; el prototipo edita en el mismo lugar.
- **Se queda Todas / Familiares / Personales** (SPEC 02), debajo del buscador.
- **"Fijar" / "Fijada"** en lugar de "Fijar arriba" / "Dejar de fijar", como el prototipo.
