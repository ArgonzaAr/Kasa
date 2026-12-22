# SPEC 15 — Rediseño 2: Agregar con formularios rápidos

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 (base y navegación)
> **Fecha:** 2026-12-22
> **Objetivo:** Que Agregar (el + en móvil, el botón del encabezado en el portal) deje registrar un gasto, un evento, un artículo de lista o una nota en el mismo diálogo, como en el prototipo, sin abrir otra pantalla.

## Alcance

**Dentro:**

- **Mosaico de acciones** (diálogo en el portal, hoja en móvil), dos columnas, botones de 104 de alto y radio 20:
  - **Evento** (fondo marca), **Artículo de lista** (azul claro), **Nota** (azul claro) y **Gasto** (fondo tinta);
  - debajo, en una fila, **Por pagar** para adultos (SPEC 11, aprobado) y **Nueva lista**, que siguen abriendo su pantalla.
- **Gasto rápido**: Cuánto fue (campo grande, 32/700), En qué (la nota), Categoría (chips con las de la familia), **De la casa / Mío** (adultos) y, en De la casa, Quién pagó (chips con los adultos). Una frase dice quién lo ve ("La familia lo ve en Finanzas, De la casa." / "Solo tú lo ves. No cambia las cuentas de la familia."). **Guardar gasto**.
  - De la casa crea un gasto (SPEC 07) para toda la casa con la fecha de hoy; Mío, un gasto personal (SPEC 13) con la categoría equivalente.
  - Un Menor no ve De la casa / Mío ni Quién pagó: su gasto es suyo y para él, como siempre.
- **Evento rápido**: Qué es, Cuándo (chips con hoy y los 7 días siguientes), la hora (Todo el día, 10:00, 16:00, 19:00) y **Quién va** (chips con la familia). **Guardar en el calendario**. Es familiar y sin aviso.
- **Artículo rápido**: En qué lista (chips con las listas, la de Compras primero) y Qué falta. **Agregar a la lista**.
- **Nota rápida**: Título y Texto. **Guardar nota**; es familiar.
- Cada formulario tiene **Más opciones**, que abre la pantalla completa (gasto: división, fecha, cuenta; evento: aviso, repetir, quién lo ve; nota: casillas, quién la ve).
- **Al guardar**, se cierra y aparece el aviso oscuro del prototipo: "Gasto de $85.00 guardado", "Guardado en el calendario para el jueves 24", "Agregaste «Jamón» a Súper", "Nota guardada. La ve toda la familia."
- **Quién va** se guarda en `evento_participante` (existe desde la Fase 2, con RLS). La SPEC 16 lo usa para "Quién tiene qué hoy".
- **Paridad** web y móvil. **Pruebas**: vitest del dominio y e2e de cada formulario rápido; las pruebas que abrían la pantalla completa desde Agregar pasan por Más opciones.

**Fuera:** fotos de tickets, dictado, editar desde el diálogo.

## Modelo de datos

Sin migraciones. En `packages/compartido`:

- `dominio/agregarRapido.ts`: días rápidos (`diasRapidos(hoy)`), horas rápidas, `eventoRapido`, `gastoRapidoDeLaCasa`, `gastoRapidoMio`, y los textos de cada aviso.
- `datos/calendario.ts`: `ponerParticipantes(db, eventoId, usuarios)`.
- `navegacion`: la acción `lista` pasa a llamarse **Artículo de lista** y se agrega `nueva-lista`.

## Criterios de aceptación

- [x] Agregar muestra el mosaico: Evento, Artículo de lista, Nota y Gasto, y debajo Por pagar (solo adultos) y Nueva lista.
- [x] Un gasto de $85 "Tortillas" de Comida, pagado por Luis, queda en Finanzas para toda la casa con la fecha de hoy, y aparece "Gasto de $85.00 guardado".
- [x] Con Mío, queda en las finanzas personales y no en las de la casa.
- [x] Un evento "Junta escolar" el jueves a las 19:00 con Ana y Luis queda en el calendario con sus dos participantes.
- [x] "Jamón" en Súper aparece en la lista; una nota rápida queda en Notas, familiar.
- [x] Sin monto, sin título o sin texto, no se guarda y lo dice; lo escrito se queda.
- [x] Más opciones abre la pantalla completa; Sofía (Menor) no ve De la casa / Mío, Quién pagó ni Por pagar.
- [x] Todo lo tocable mide al menos 44 × 44 y los chips activos se anuncian (`aria-pressed` / seleccionado).
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **Por pagar y Nueva lista se quedan en Agregar**, debajo del mosaico: el prototipo no los tiene, pero ya estaban aprobados (SPEC 11) o desaparecerían del +.
- **Un gasto rápido siempre es de hoy y para toda la casa**; lo demás va en Más opciones.
- **El evento rápido es familiar y sin aviso**; el aviso se pone en Más opciones.
