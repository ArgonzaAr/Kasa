# SPEC 01 — CI en verde para el PR #16 (Listas)

> **Estado:** Implementado
> **Depende de:** ninguna
> **Fecha:** 2026-12-17
> **Objetivo:** Corregir las pruebas que fallan en CI del PR #16 para que sus tres trabajos pasen y se pueda fusionar a `main`.

## Por qué existe esta spec

El PR #16 (`ArgonzaAr/fase3-listas`) trae la sección Listas completa, pero CI falla en dos trabajos:

- **Base de datos:** `supabase/tests/database/06_listas.test.sql:86` falla con `WITH clause containing a data-modifying statement must be at the top level`. Solo corren 17 de 43 pruebas.
- **Flujos de punta a punta:**
  - `listas.e2e.mjs` se detiene con `No se pudo crear la cuenta de Sofía: Unable to validate email address: invalid format`.
  - `navegacion.e2e.mjs` marca `✗ Listas abre su página, queda como actual y ya no dice "llega pronto"`.

Los fallos están en las pruebas, no en la funcionalidad publicada. Hasta que se corrijan, las 26 pruebas pgTAP que no corren y el resto de `listas.e2e.mjs` no verifican nada.

## Alcance

**Dentro:**

- Reescribir en `06_listas.test.sql` las 5 pruebas que usan `with … update/delete … returning` dentro de `is()`.
- Quitar acentos en `correoDe()` de `apps/web/pruebas/comun.mjs`.
- Encontrar y corregir la causa del fallo de Listas en `navegacion.e2e.mjs`.
- Corregir lo que aparezca en `listas.e2e.mjs` cuando corra completo, siempre que sea un defecto de Listas o de su prueba.

**Fuera (para otras specs):**

- Prueba manual en teléfono: en vivo entre dos teléfonos, teclado decimal, TalkBack, VoiceOver y letra grande.
- RF-49 (registrar la compra como gasto, Fase 4), RF-22 (limpiar lo hecho y reordenar), marcar sin conexión (S7) y avisos de actividad (RF-45).
- Los fallos del PR #17 (Notas). Se benefician del cambio a `correoDe`, pero su timeout va en su propia spec.
- Cambios a la migración `20261216140001_listas_autoria_y_precios.sql`, salvo que una prueba demuestre un defecto real de permisos.

## Modelo de datos

Esta spec no introduce estructuras de datos nuevas ni migraciones. `tipos.generados.ts` no cambia.

Único cambio de forma: `correoDe(nombre)` produce el correo sin diacríticos.

    correoDe('Sofía') // 'sofia<t>@prueba.mx' (antes 'sofía<t>@prueba.mx')

## Plan de implementación

1. **pgTAP.** Partir del cambio sin commit que ya existe en el worktree `hind`. Cada `is((with … returning 1) select count(*) …))` se reemplaza por una de dos formas:
   - **Lo permitido:** `lives_ok($$ update/delete … $$)` y después `is()` sobre un `select` de lectura.
   - **Lo que RLS no deja ver:** el `update`/`delete` suelto, luego `reset role`, la revisión con `is()` sin RLS y `set local role authenticated` para volver.
   
   Ajustar `select plan(N)` al total real. Commit propio.
2. **Correo de prueba.** En `comun.mjs`, `correoDe` aplica `normalize('NFD')` y quita las marcas diacríticas (`\p{M}`) antes de `toLowerCase()`. Como `cuentaConfirmada`, `entrar` y las consultas `sql` usan `correoDe`, todas reciben el mismo correo. El nombre visible sigue siendo "Sofía". Commit propio.
3. **Push y lectura de CI.** Subir los pasos 1 y 2 y leer la corrida nueva: pgTAP completo y `listas.e2e.mjs` sin detenerse. Si salen fallos nuevos en `listas.e2e.mjs`, corregirlos en commits separados, uno por causa.
4. **Navegación.** Descargar el artefacto `capturas-flujos` (`gh run download`) y revisar la captura y el paso de Listas. Confirmar cuál de las dos condiciones falla:
   - `actual(p) === 'Listas'`
   - `getByText(/llegan? pronto/i).count() === 0`
   
   Corregir la causa en la pantalla si es un defecto, o en la prueba si es una carrera de espera. En el segundo caso, esperar la condición con `esperar()` de `comun.mjs` en lugar de leerla una sola vez. No relajar lo que la prueba verifica. Commit propio.
5. **Documentación.** Si algún paso cambió la cantidad de pruebas o una convención de las pruebas, actualizar la descripción del PR #16 y `docs/fase-3.md`. Esto incluye las 43 pruebas pgTAP que menciona el PR.

## Criterios de aceptación

- [ ] El trabajo "Base de datos (migraciones y pruebas de permisos)" del PR #16 termina en verde.
- [ ] `06_listas.test.sql` corre todas las pruebas de su `plan()`, sin `Bad plan`.
- [ ] `06_listas.test.sql` no contiene `with … as (update` ni `with … as (delete` dentro de una expresión.
- [ ] Las pruebas "Sofía no edita la lista personal de Luis", "no borra artículos de la lista personal de Luis" y "Ana no borra listas personales ajenas" siguen existiendo y comprueban sin RLS que nada cambió.
- [ ] `correoDe('Sofía')` devuelve un correo sin `í`, y Auth local lo acepta.
- [ ] El trabajo "Flujos de punta a punta (portal y Supabase local)" del PR #16 termina en verde.
- [ ] El log de CI muestra `✓ Listas abre su página, queda como actual y ya no dice "llega pronto"`.
- [ ] El log de CI muestra `listas.e2e.mjs` completo hasta su última sección, sin `La prueba se detuvo`.
- [ ] El trabajo "Código (tipos, lint, pruebas y build web)" sigue en verde.
- [ ] No hay migraciones nuevas ni cambios en `tipos.generados.ts`.

## Decisiones

- **Sí:** quitar los acentos en `correoDe` (archivo compartido). Corrige cualquier nombre con acento, también en Notas (PR #17).
- **No:** renombrar a "Sofia" solo en `listas.e2e.mjs`. El problema seguiría latente para la siguiente prueba.
- **Sí:** "ejecutar y luego leer" en pgTAP. Es el patrón que ya usa el resto del archivo.
- **No:** una función auxiliar que devuelva las filas afectadas. Agrega código de prueba sin necesidad.
- **Sí:** revisar sin RLS (`reset role`) lo que un rol no ve. Con RLS, un `update`/`delete` sobre filas invisibles no falla: no toca nada, y leer con el mismo rol tampoco mostraría la fila.
- **Sí:** la spec vive en la rama del PR #16 y entra a `main` con él.
- **Sí:** se verifica en CI. Esta máquina no tiene Docker ni `psql`.
- **No:** la prueba en teléfono y los pendientes funcionales. Van en otras specs para no agrandar el PR.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Al correr completo, `listas.e2e.mjs` revela fallos que hoy no se ven | El paso 3 los aborda uno por uno. Si alguno es un defecto funcional grande, se saca a otra spec y se registra como `falloConocido`. |
| La causa del fallo de navegación es una carrera intermitente | Esperar la condición con `esperar()`. Si sigue siendo intermitente, correr el trabajo dos veces antes de darlo por resuelto. |
| Cambiar `correoDe` choca con el PR #17 (Notas) | Es un cambio de una línea. Si #17 se fusiona antes, se resuelve el conflicto al rebasar. |
| El cambio sin commit del worktree `hind` es de otra sesión | Se revisa antes de construir sobre él. No se descarta sin preguntar. |

## Lo que **no** entra en esta spec

- Prueba en teléfono (Android o iPhone).
- RF-49, RF-22, marcar sin conexión y avisos de actividad.
- El timeout del PR #17 (Notas).
- Migraciones nuevas.

Cada uno, si llega, va en su propia spec.
