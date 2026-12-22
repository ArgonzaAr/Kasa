# SPEC 13 — Finanzas personales

> **Estado:** Implementado (probado en el teléfono el 2026-12-21)
> **Depende de:** ninguna para los pasos 1 a 5. Los pasos 6 a 9 (integración) esperan a que la SPEC 07 esté en `main`
> **Fecha:** 2026-12-18
> **Objetivo:** Que cada adulto lleve sus propios ingresos y gastos, en privado, y vea cuánto entró, cuánto salió y la diferencia de cada mes, en web y móvil.

## Por qué existe esta spec

Es parte de la Fase 4 (Finanzas) y se puede trabajar en paralelo con la SPEC 07, porque lo personal no se relaciona con los gastos de la casa.

Cubre estos requerimientos:

- **RF-42** (Debe): registrar ingresos y gastos personales con categoría. "Dado un gasto personal, entonces no aparece en ninguna vista familiar ni para el Administrador (RN-06)".
- **RF-43** (Debe): resumen mensual personal con ingresos, gastos y diferencia. "El usuario ve sus totales y puede revisar meses anteriores".

La tabla `movimiento_personal` existe desde la Fase 2, con una sola política RLS: "solo el dueño". Las pruebas `02_privacidad_por_rol` y `03_bajas` ya revisan que nadie más la lea y que se borre con la cuenta. Le faltan límites de largo y de monto, y ninguna pantalla la usa.

## Alcance

**Dentro:**

- **Control "De la casa / Mío"** arriba de Finanzas, solo para adultos. "De la casa" es `/finanzas` (SPEC 07) y "Mío" es `/finanzas/personal`. Finanzas siempre abre en "De la casa".
- **Ver mis movimientos** (`/finanzas/personal`).
  - Arriba dice "Solo tú ves esto".
  - Resumen del mes: Ingresos, Gastos y Diferencia. La diferencia se explica con texto: "Te quedan $2,300.00", "Gastaste $450.00 más de lo que entró" o "Saliste a mano".
  - Debajo, los movimientos agrupados por día, del más reciente al más antiguo. Cada fila muestra categoría, nota, si es ingreso o gasto, y monto con signo (+ o −).
  - Se puede ir a meses anteriores y regresar, pero no a meses futuros.
- **Registrar un movimiento** (`/finanzas/personal/nuevo`), con el botón "Registrar" de la pantalla Mío.
  - A la vista hay tres campos (RF-12): **Gasto o Ingreso**, **Monto** y **Categoría**.
  - "Más opciones" despliega **Fecha** y **Nota**.
  - Valores por defecto: Gasto, categoría Otros, hoy y sin nota. Solo el monto es obligatorio.
  - Al cambiar entre Gasto e Ingreso cambian las categorías y se elige Otros. Lo demás se conserva.
  - Al guardar, regresa a Mío con el aviso "Movimiento guardado". Si falla, muestra el error y conserva lo escrito.
- **Ver, editar y borrar** (`/finanzas/personal/[id]`). Borrar pide confirmación y regresa con el aviso "Movimiento borrado".
- **Categorías fijas**:
  - Gasto: Comida, Casa, Transporte, Escuela, Salud y Otros.
  - Ingreso: Sueldo, Negocio, Regalo y Otros.
- **Estados de toda pantalla**: esqueleto, vacío con una acción ("Aún no tienes movimientos en diciembre" y "Registrar") y error con Reintentar.
- **Actualización**: se lee al abrir, después de guardar o borrar, y al volver a la pestaña o a la app. Se puede refrescar a mano igual que en la SPEC 07: deslizar en móvil y botón "Actualizar" en web.
- **Paridad**: las mismas pantallas, nombres y textos en web y móvil.
- **Pruebas**: pgTAP, vitest y `apps/web/pruebas/finanzas-personales.e2e.mjs`.

**Fuera (para otras specs):**

- Finanzas personales para un Menor (ver Decisiones). Su dinero va en la SPEC 12.
- Agregar o renombrar categorías personales.
- Pasar un movimiento personal a gasto de la casa, o al revés.
- Filtros, movimientos que se repiten, presupuestos, metas de ahorro y gráficas.
- Cualquier dato personal en Inicio o en los avisos.
- Registrar sin conexión.

## Cómo trabajarla en paralelo con la SPEC 07

- **Rama y worktree propios**, desde `main`: `spec-13-finanzas-personales`.
- **Archivos que no se tocan hasta que la 07 esté en `main`:**
  - `finanzas/page.tsx` en web y `(pestanas)/finanzas.tsx` en móvil;
  - `src/secciones/finanzas/`, incluido `agregar.ts`;
  - Inicio, `navegacion/iconos.ts` y `db/limite.ts`.
- **Rutas web** (`finanzas/personal/…`): se pueden crear desde el principio, porque son carpetas nuevas. Se abren por dirección hasta que exista el control.
- **Rutas móvil**: esperan a la integración. La 07 convierte `finanzas.tsx` en carpeta, y tener las dos formas a la vez choca en Expo Router.
- **Ayudas que la 07 también crea** (`rangoDelMes`, `sumarMeses`, `textoMonto`, `nuevoId`, íconos de categoría):
  - mientras tanto, esta spec usa funciones internas **sin exportar**, para que no choquen los nombres en `dominio/index.ts`, y el `nuevoIdEvento` que ya está en `main`;
  - al integrar, se borran y se usan las de la 07.
- **Base local**: los worktrees comparten el mismo Supabase local (`project_id` "kasa"). Un `db:reset` en uno borra los datos y cambia las migraciones del otro. No se corren a la vez pruebas pgTAP ni e2e de las dos specs; CI no tiene este problema.
- **Orden de fusión**: primero la 07 y luego la 13. La migración de la 13 lleva fecha posterior, y así `db push` las aplica en orden.

## Modelo de datos

No hay tablas, columnas ni funciones nuevas. **Una migración**, `20261220000001_finanzas_personales.sql`, agrega límites a `movimiento_personal`:

- `nota` de hasta 200 caracteres;
- `categoria` de 1 a 40 caracteres, o nula;
- `monto_centavos` de hasta 999,999,999 ($9,999,999.99), el mismo tope de `gasto`.

Las políticas RLS y los permisos no cambian. `tipos.generados.ts` no debería cambiar, porque las restricciones `check` no aparecen en los tipos; CI lo confirma.

Tipos en `packages/compartido`:

```ts
// dominio/finanzasPersonales.ts
export type TipoMovimiento = "ingreso" | "gasto";

export interface MovimientoPersonal {
  id: string;
  tipo: TipoMovimiento;
  categoria: string | null; // clave: "comida", "sueldo"… null o desconocida = Otros
  montoCentavos: number; // siempre positivo; el signo lo da `tipo`
  moneda: Moneda;
  fecha: string; // "AAAA-MM-DD", sin hora
  nota: string | null;
  creadoEn: Date;
}

export interface BorradorMovimiento {
  tipo: TipoMovimiento;
  monto: string; // como lo escribe la persona
  categoria: string;
  fecha: string;
  nota: string;
}

export interface ResumenPersonal {
  ingresosCentavos: number;
  gastosCentavos: number;
  diferenciaCentavos: number;
}
```

Convenciones:

- Los montos son centavos enteros y se leen con `centavosDesdeTexto`. Nunca flotantes (RN-08).
- La app siempre manda el día local del dispositivo; no usa el `current_date` de la base, que es UTC.
- El resumen es la suma de los movimientos que se ven.
- **Alta**: `upsert` por `id`, con el id que pone la app una vez por formulario. Volver a tocar Guardar después de un corte no duplica. No hace falta una RPC: solo hay un dueño y puede editar lo suyo.
- **Edición**: `update`. Si no cambia ninguna fila, avisa "Este movimiento ya no existe" y no lo revive.

## Plan de implementación

**En paralelo con la SPEC 07:**

1. **Migración y pgTAP** (`supabase/tests/database/11_finanzas_personales.test.sql`). Revisiones:
   - el dueño crea, lee, edita y borra lo suyo;
   - otro Miembro, el Administrador y un Menor de la misma familia no lo leen, no lo editan y no lo borran;
   - nadie crea un movimiento a nombre de otra persona ni le pasa uno suyo;
   - un alta con el id de un movimiento ajeno falla y no lo cambia;
   - límites de nota, categoría y monto;
   - un movimiento personal no deja rastro en `bitacora`, que la ven los adultos, ni cambia los gastos de la familia.
2. **Dominio** (`dominio/finanzasPersonales.ts`) con `test/finanzasPersonales.test.ts`: categorías por tipo, borrador nuevo, validación, agrupar por día, resumen del mes y textos de la diferencia.
3. **Datos** (`datos/finanzasPersonales.ts`, exportado en `datos/index.ts`): `leerMovimientosDelMes`, en páginas de 1,000 para que el total nunca quede corto, `obtenerMovimiento`, `crearMovimiento`, `editarMovimiento` y `borrarMovimiento`.
4. **Web**: `apps/web/src/secciones/finanzas-personales/` (`VerPersonales.tsx`, `ResumenPersonal.tsx`, `FilaMovimiento.tsx`, `EditorMovimiento.tsx`, `NuevoMovimiento.tsx`, `VerMovimiento.tsx`, `datos.ts` y su CSS) y las páginas de `finanzas/personal/`.
5. **Móvil, componentes**: los mismos en `apps/movil/src/secciones/finanzas-personales/`, con teclado decimal y el selector de fecha de Calendario, todavía sin rutas.

**Integración, con la SPEC 07 ya en `main`:**

6. **Traer `main`** a la rama y cambiar las ayudas internas por las de la 07, con los íconos de categoría. Los ingresos usan el ícono `finanzas`.
7. **Rutas móvil** en `(pestanas)/finanzas/personal/`.
8. **Control "De la casa / Mío"** en las dos apps, y la prueba de punta a punta completa (`finanzas-personales.e2e.mjs`).
9. **Documentación**: sección en `docs/fase-4.md`, que crea la 07, con lo que falte probar en un teléfono.

Cada paso es un commit propio y deja la app funcionando.

## Criterios de aceptación

- [x] Escribir solo el monto y guardar crea un gasto personal con categoría Otros y la fecha de hoy.
- [x] Con un ingreso de $10,000 y gastos por $7,700, el mes muestra Ingresos $10,000.00, Gastos $7,700.00 y "Te quedan $2,300.00".
- [x] Si los gastos superan a los ingresos, la pantalla lo dice con texto, no solo con color o signo.
- [x] Luis registra un gasto personal. Ana, que es Administradora, no lo ve en ninguna pantalla, ni consultando la base directo, ni abriendo su dirección `/finanzas/personal/[id]`.
- [x] Un movimiento personal no cambia el total de la casa, ni en Finanzas ni en Inicio.
- [x] Se pueden ver meses anteriores y regresar. En el mes actual no hay forma de avanzar.
- [x] Editar y borrar cambian el resumen. Borrar pide confirmación.
- [x] Monto vacío, en cero, con letras o mayor a $9,999,999.99 no se guarda y muestra un mensaje en español. Tampoco se guarda una fecha futura.
- [x] Un movimiento registrado el último día del mes a las 11 de la noche en México queda en ese día y en ese mes.
- [x] Repetir un guardado no crea un movimiento de más.
- [x] Al cerrar sesión y entrar con otra persona en el mismo navegador o teléfono, no se ve nada de la anterior, ni por un instante.
- [x] Un Menor no ve el control "De la casa / Mío". Si abre `/finanzas/personal`, regresa a Finanzas.
- [x] Si Actualizar falla, lo ya cargado sigue en pantalla junto al error con Reintentar.
- [x] El control dice cuál opción está activa al lector de pantalla, y todo lo tocable mide al menos 44 × 44.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

**Del dueño (2026-12-18), al aprobar las tres propuestas:**

- **El Menor no tiene "Mío" en esta spec.**
  - Los documentos no coinciden. La matriz de la Fase 0 da finanzas personales a los tres roles; la especificación de la Fase 1 dice que la Finanzas de un Menor muestra solo su gasto diario, compras y mesada.
  - Con la SPEC 07 ya tiene "Tus gastos", que los adultos sí ven. Dos lugares parecidos, uno privado y otro no, se prestan a confusión.
  - Solo se oculta en la interfaz. La base lo sigue permitiendo, así que se puede agregar después sin migración.
- **Las categorías son fijas**, con las mismas seis de la casa para los gastos. Los ingresos usan Sueldo, Negocio, Regalo y Otros.
- **La acción Gasto del + sigue registrando un gasto de la casa.** Lo personal se registra desde Mío, para que nadie guarde algo en el lugar equivocado.

**Técnicas:**

- **Sí:** rutas propias y no un filtro dentro de `/finanzas`. Separa lo privado de lo familiar en el código y evita choques con la 07.
- **Sí:** guardar la clave de la categoría y no su nombre. El texto puede cambiar sin tocar datos.
- **No:** usar la tabla `categoria`. Es de la familia, y lo personal cuelga solo del usuario (RN-06).
- **No:** Realtime ni bitácora. Solo hay una persona interesada, y la bitácora la ven los adultos.
- **No:** rojo para los gastos o para una diferencia negativa. El rojo se reserva para errores y pagos vencidos.
- **No:** impedir fechas futuras en la base. Es una regla de captura sobre datos propios; la revisa la app.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La 07 se retrasa y la integración queda esperando | Los pasos 1 a 5 se terminan y se revisan solos. El PR queda en borrador hasta integrar. |
| La 07 cambia sus ayudas o su pantalla antes de fusionarse | No se copia su código sin confirmar. El paso 6 parte de lo que haya en `main`. |
| Next.js conserva ocultas las páginas visitadas, con sus datos, al cambiar de cuenta | Los datos se guardan ligados al id de la persona y se descartan si cambia. La prueba de punta a punta cambia de cuenta en el mismo navegador. |
| Ya hay filas en kasa-dev que no cumplen los límites nuevos | Ninguna pantalla escribe en la tabla. Se confirma antes de fusionar. |
| La app móvil solo se valida en CI con tipos y bundle | Lo que falte probar en un teléfono se anota en `docs/fase-4.md`. |

## Lo que **no** está en esta spec

- Finanzas personales o saldo del Menor.
- Edición de categorías personales.
- Convertir movimientos entre lo personal y lo de la casa.
- Presupuestos, metas de ahorro, repeticiones y gráficas.

Cada una va en su propia spec.
