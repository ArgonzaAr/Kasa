# SPEC 02 — CI en verde para el PR #17 (Notas)

> **Estado:** Implementado
> **Depende de:** ninguna (se coordina con la SPEC 01; ver "Convivencia con la SPEC 01")
> **Fecha:** 2026-12-17
> **Objetivo:** Corregir el defecto de Notas que hace fallar el trabajo de punta a punta del PR #17 para que sus tres trabajos de CI pasen y se pueda fusionar a `main`.

## Por qué existe esta spec

En el PR #17 (`ArgonzaAr/notas`) pasan "Código" y "Base de datos". Falla "Flujos de punta a punta" (corrida `49976218237`):

    ✗ La prueba se detuvo: locator.click: Timeout 15000ms exceeded.
      - waiting for getByRole('button', { name: 'Guardar nota' })
      at apps/web/pruebas/notas.e2e.mjs:40

La captura `error-portal-notas-0.png` muestra `/notas/nueva` con el formulario lleno y el botón deshabilitado con el texto "Un momento…".

**Causa:** `apps/web/next.config.ts` tiene `cacheComponents: true`. Con eso, Next 16 no desmonta la página al salir de ella: la oculta con `<Activity mode="hidden">` y conserva su estado de React. `EditorNota` pone `guardando` en `true` al guardar y solo lo regresa a `false` si hay error. La primera nota se guarda bien y se navega a `/notas`. Al volver a `/notas/nueva` (desde el +), la página reaparece con `guardando === true`. El botón ya no se llama "Guardar nota" y está deshabilitado.

No es solo un problema de la prueba. Cualquier persona que crea dos notas seguidas en el portal se queda con el botón trabado. Pasa lo mismo en `VerNota`: después de guardar una edición, `editando` sigue con valor. Al volver a abrir esa nota aparece "Editar nota" con el botón en "Un momento…".

Hoy `notas.e2e.mjs` se detiene en su 5.ª revisión. Lo que sigue (Personal, en vivo, Menor, aviso al editar, fijar y borrar) todavía no se verifica en CI.

## Alcance

**Dentro:**

- Reiniciar el formulario de Nueva nota en el portal después de guardar bien y después de Cancelar.
- Que `EditorNota` regrese `guardando` a `false` cuando `alGuardar` termina, salga bien o mal.
- Que `VerNota` salga del modo edición (`editando = null`) después de guardar bien.
- Agregar a `notas.e2e.mjs` revisiones que fallarían con el defecto. Al volver a Nueva nota, el formulario aparece vacío y con "Guardar nota" disponible. Al volver a abrir una nota editada, se ve la nota y no el editor.
- Corregir lo que aparezca en `notas.e2e.mjs` cuando corra completo, siempre que sea un defecto de Notas o de su prueba.
- Actualizar la descripción del PR #17 si cambia la cantidad de revisiones o lo que se probó.

**Fuera (para otras specs):**

- Prueba manual en teléfono: crear de texto y de casillas, en vivo con web, volver a primer plano sin conexión, borrar con la alerta del sistema, Guardar y Cancelar desde el +, VoiceOver y TalkBack.
- La app móvil (`apps/movil`). Expo Router no usa `<Activity>` y el fallo es solo del portal.
- Quitar `cacheComponents` o cambiar `next.config.ts`. Afecta a todo el portal, incluida Listas.
- El mismo defecto en el formulario de Nueva lista (`apps/web/src/secciones/listas/FormularioLista.tsx`, PR #16). Es zona de la SPEC 01: se reporta y no se toca.
- Rebasar sobre `main` y resolver choques con el PR #16 cuando este se fusione.
- Cambios en `apps/web/pruebas/comun.mjs`, `navegacion.e2e.mjs`, `docs/fase-3.md`, migraciones o `tipos.generados.ts`.

## Modelo de datos

Esta spec no introduce estructuras de datos, migraciones ni cambios en `tipos.generados.ts`.

Único estado nuevo, local a `NuevaNota`: un contador que sirve de `key` al editor. Cambiarlo lo vuelve a montar vacío.

    const [vuelta, setVuelta] = useState(0);
    // <EditorNota key={vuelta} … />  →  setVuelta((v) => v + 1) al guardar bien o al Cancelar

## Plan de implementación

Todo se hace en `ArgonzaAr/notas-2` y se sube con `git push origin HEAD:ArgonzaAr/notas`, para que corra CI del PR #17.

1. **`EditorNota`.** En `apps/web/src/secciones/notas/EditorNota.tsx`, `guardar()` regresa `guardando` a `false` en un `finally`. El error se sigue mostrando como hoy y lo escrito se queda en pantalla. Commit propio.
2. **`NuevaNota`.** En `apps/web/src/secciones/notas/NuevaNota.tsx`, el editor recibe `key={vuelta}`. Después de `crearNota` y `dejarAviso`, y también en `alCancelar`, se incrementa `vuelta` antes de `router.push("/notas")`. Si `crearNota` falla, no se incrementa y lo escrito se queda. Commit propio.
3. **`VerNota`.** En `apps/web/src/secciones/notas/VerNota.tsx`, `guardar()` llama `setEditando(null)` después de guardar bien y antes de `router.push("/notas")`. Commit propio.
4. **Revisiones nuevas en `notas.e2e.mjs`.** Ninguna se relaja ni se quita.
   - Después de crear la nota Personal desde el +, volver a abrir Nueva nota. Revisar que "Título" está vacío, que "Familiar" está marcado y que "Guardar nota" está habilitado.
   - En la sección que edita una nota, después de guardar, volver a abrir esa nota. Revisar que se ve la nota (botón "Editar") y no el encabezado "Editar nota".

   Commit propio.
5. **Push y lectura de CI.** Subir los pasos 1 a 4 y leer la corrida nueva de "Flujos de punta a punta". Si `notas.e2e.mjs` revela fallos nuevos, corregir cada causa en un commit separado, en archivos de Notas. Si una causa está en un archivo de la lista de "Convivencia con la SPEC 01", detenerse y pedir validación.
6. **Descripción del PR #17.** Si cambió la cantidad de revisiones o se corrigió algo más, actualizar la sección "Pruebas" de la descripción con `gh pr edit 17`.

## Criterios de aceptación

- [x] El trabajo "Flujos de punta a punta (portal y Supabase local)" del PR #17 termina en verde.
- [x] El log de CI muestra `notas.e2e.mjs` completo hasta su última sección, sin `La prueba se detuvo`.
- [x] El log de CI muestra la revisión nueva de Nueva nota vacía y con "Guardar nota" habilitado al volver a abrirla.
- [x] El log de CI muestra la revisión nueva de que, al volver a abrir una nota editada, se ve la nota y no el editor.
- [x] Los trabajos "Código (tipos, lint, pruebas y build web)" y "Base de datos (migraciones y pruebas de permisos)" siguen en verde.
- [x] El diff del PR #17 contra su commit `7503388` no toca `apps/web/pruebas/comun.mjs`, `apps/web/pruebas/navegacion.e2e.mjs`, `apps/web/next.config.ts`, `docs/fase-3.md`, `supabase/` ni nada de Listas.
- [x] No hay migraciones nuevas ni cambios en `tipos.generados.ts`.

## Convivencia con la SPEC 01

La SPEC 01 (`specs/01-ci-verde-listas.md`) se implementa en la rama `ArgonzaAr/fase3-listas` (PR #16) y deja fuera, de forma explícita, "el timeout del PR #17". Esta spec es ese pendiente.

Archivos que toca la SPEC 01 y que esta spec **no** toca sin validación del usuario:

- `apps/web/pruebas/comun.mjs` (`correoDe` sin acentos). Notas ya usa "Sofia" sin acento y no lo necesita.
- `apps/web/pruebas/navegacion.e2e.mjs`. Las dos ramas lo cambian; el choque se resuelve al rebasar, fuera de esta spec.
- `docs/fase-3.md`.
- `supabase/tests/database/06_listas.test.sql`, `apps/web/pruebas/listas.e2e.mjs` y todo `apps/web/src/secciones/listas/`.

Si algún paso necesita uno de esos archivos, la implementación se detiene y pide validación antes de editarlo.

## Decisiones

- **Sí:** reiniciar el editor con `key` en `NuevaNota`. Es local a Notas y no depende de cómo maneje Next las páginas ocultas.
- **Sí:** reiniciar también al Cancelar. Quien cancela no espera encontrar su borrador la próxima vez.
- **No:** arrancar siempre vacío al entrar a `/notas/nueva`. Perdería un borrador a medias si la persona sale por la navegación sin guardar ni cancelar.
- **No:** quitar `cacheComponents: true`. Es un cambio global que afecta a Listas y a todo el portal (zona de la SPEC 01).
- **Sí:** `finally` en `EditorNota`. Ninguna salida de `alGuardar` deja el botón trabado.
- **Sí:** corregir también `VerNota`. Es el mismo defecto, en archivos de Notas.
- **No:** tocar `FormularioLista.tsx` aunque probablemente tenga el mismo defecto. Se reporta al usuario para que decida en la SPEC 01.
- **Sí:** commits en `ArgonzaAr/notas-2` y push a `ArgonzaAr/notas`. Así CI corre sobre el PR #17 sin abrir otro PR.
- **Sí:** se verifica en CI. Esta máquina no tiene Docker.
- **No:** prueba en teléfono ni rebase sobre el PR #16. Van en otras specs.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Al correr completo, `notas.e2e.mjs` revela fallos que hoy no se ven | El paso 5 los aborda uno por uno. Si alguno es un defecto funcional grande, se saca a otra spec y se registra como `falloConocido`. |
| El arreglo de un fallo nuevo cae en un archivo de la SPEC 01 | La implementación se detiene y pide validación antes de editarlo. |
| `navegacion.e2e.mjs` ("Elegir Nota… abre una nota nueva") deja `/notas/nueva` oculta con estado | Ese flujo no guarda. Con el `finally` y la `key`, la página oculta queda en un estado válido. |
| El PR #16 se fusiona antes que el #17 | El rebase y los choques quedan fuera de esta spec; se atienden al fusionar. |
| Nueva lista (PR #16) tiene el mismo defecto | Se reporta al usuario. No se toca aquí. |

## Lo que **no** entra en esta spec

- Prueba en teléfono (Android o iPhone) y cualquier cambio en `apps/movil`.
- Quitar `cacheComponents` o cambiar `next.config.ts`.
- El mismo defecto en Nueva lista (PR #16).
- Rebase sobre `main` y conflictos con el PR #16.
- Cambios en `comun.mjs`, `navegacion.e2e.mjs`, `docs/fase-3.md`, `supabase/` o migraciones.

Cada uno, si llega, va en su propia spec.
