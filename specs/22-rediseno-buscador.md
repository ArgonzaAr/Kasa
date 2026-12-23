# SPEC 22 — Rediseño 9: Buscador del portal

> **Estado:** Implementada (criterios cubiertos en CI; solo en el portal; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 21
> **Fecha:** 2026-12-23
> **Objetivo:** Que desde el encabezado de cualquier sección del portal se encuentren notas, eventos y gastos escribiendo una palabra, con lo que cada quien ya puede ver y nada más.

## Alcance

**Dentro:**

- **Campo "Buscar"** en `EncabezadoPagina`, a la izquierda de Agregar: 46 de alto (como Agregar), radio 14, ícono de lupa, texto de ayuda "Buscar notas, eventos y gastos" y 280 de ancho. En pantallas angostas (menos de 720) baja a su propio renglón, a todo lo ancho, debajo del título.
- **Resultados** en un panel debajo del campo (tarjeta con borde, radio 22), agrupados en **Notas**, **Eventos** y **Gastos**, hasta 5 por grupo; los grupos sin resultados no se muestran.
  - Nota: título (o "Sin título") y Familiar o Personal; abre `/notas/<id>`. Las fijadas van primero y después la última editada.
  - Evento: título y fecha ("Sáb 12 de enero", con la hora si la tiene); abre `/calendario/<id>`. Primero los que vienen (el más cercano arriba) y después los pasados (el más reciente arriba).
  - Gasto: la categoría, la nota y el monto ("Súper · Despensa de la semana · $1,250.00") con la fecha; abre `/finanzas/<id>`. El más reciente arriba.
- **Cómo busca**: desde 2 letras, con una pausa de 250 ms al escribir. Sin importar acentos ni mayúsculas, como "Buscar en notas" (SPEC 19). Notas por título, texto y casillas; eventos por título; gastos por su nota y el nombre de su categoría. Sin resultados: "Nada coincide con «…»."
- **Con el teclado**: el campo es un combobox. Flecha abajo y flecha arriba recorren los resultados, Enter abre el elegido y Escape cierra el panel (si ya está cerrado, borra el texto). Al abrir un resultado se cierra el panel y se borra el texto.
- **Lo que ve cada quien** lo decide la base (RLS), no la interfaz: lo Personal de otros no sale ni para el Administrador, el Menor solo encuentra sus gastos y un Miembro ve los de la familia como en Finanzas.
- **Pruebas**: pgTAP de la función y `pruebas/buscador.e2e.mjs`.

**Fuera:**

- **El buscador en la app móvil.** El plan de la SPEC 14 lo pone solo en el encabezado del portal, y el prototipo del teléfono no lo tiene. Notas ya tiene su propio buscador en las dos apps (SPEC 19).
- Buscar en listas y artículos, cuentas, por pagar, finanzas personales y dinero del Menor.
- Los cumpleaños que se calculan de la fecha de nacimiento (no son eventos guardados).
- Un atajo de teclado para enfocar el buscador y una página con todos los resultados.

## Modelo de datos

Una migración, `supabase/migrations/20261226000001_buscador.sql`:

- `create extension if not exists unaccent with schema extensions`.
- `public.buscar(texto text, limite int default 5) returns jsonb`, **`security invoker`** (corre con los permisos de quien busca, así que aplica la RLS de `nota`, `evento`, `gasto` y `categoria`), `stable`. Devuelve `{ notas: [...], eventos: [...], gastos: [...] }` con lo que cada grupo necesita para mostrarse.
  - Compara `lower(unaccent(campo)) like '%' || lower(unaccent(texto)) || '%'`, escapando `%`, `_` y `\` de lo que escribió la persona.
  - En las notas busca en el título, en `contenido->>'texto'` y en el texto de cada casilla; nunca en las llaves del JSON.
  - Rechaza un texto de menos de 2 o más de 100 caracteres y un `limite` fuera de 1 a 20.
- Tipos generados con `pnpm db:types` (hace falta Docker con Supabase local).

En `packages/compartido`: `datos/buscador.ts` con `buscar(db, texto)` (convierte la respuesta a `ResultadosBusqueda` y lanza `ErrorKasa` en español) y `dominio/buscador.ts` con `textoDeGasto(gasto, categoria)` y `ordenarEventos(eventos, ahora)`, con sus pruebas de vitest.

## Criterios de aceptación

- [x] Ana escribe "dentista" en el encabezado de Inicio y ve el evento "Dentista de Sofía" en Eventos; Enter lo abre en `/calendario/<id>`.
- [x] "cafe" encuentra la nota "Café para la oficina" y el gasto con la nota "Café"; "SÚPER" encuentra los gastos de la categoría Súper.
- [x] Una palabra que solo está en una casilla encuentra esa nota.
- [x] Ana no encuentra una nota Personal de Luis con la palabra exacta, y Sofía (Menor) no encuentra los gastos de Ana.
- [x] Con una letra no se busca; con una palabra que no existe sale "Nada coincide con «…»."
- [x] Flecha abajo, Enter y Escape funcionan como se describe; el campo se anuncia como combobox y el resultado elegido con `aria-selected`.
- [x] En una pantalla de 390 de ancho, el buscador ocupa su renglón y no tapa el + de la barra inferior.
- [x] Todo lo tocable mide al menos 44 × 44.
- [x] pgTAP: `buscar` respeta la RLS (Personal de otro, gastos para el Menor), ignora acentos y mayúsculas, no toma `%` ni `_` como comodines y respeta el límite.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, el diff de `tipos.generados.ts`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Plan de implementación

1. Migración, pgTAP (`supabase/tests/database/17_buscador.test.sql`) y `pnpm db:types`.
2. `datos/buscador.ts`, `dominio/buscador.ts` y sus pruebas.
3. `Buscador` en `apps/web/src/componentes` (combobox, panel y CSS) y montarlo en `EncabezadoPagina`.
4. `pruebas/buscador.e2e.mjs`.

## Decisiones

- **Una función en la base y no filtrar en el navegador**: para buscar en el navegador habría que bajar todos los eventos y todos los gastos de la familia; la función devuelve solo 5 por grupo. Al ser `security invoker`, la RLS sigue siendo la barrera (ADR de permisos en la base).
- **`unaccent` con `like` y sin índice**: para lo que guarda una familia, recorrer sus filas es rápido. Si algún día crece, se agrega un índice de trigramas sin cambiar la función.
- **Solo en el portal**, como dice el plan de la SPEC 14 (ver Fuera).
