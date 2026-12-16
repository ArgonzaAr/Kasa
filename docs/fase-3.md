# Fase 3: la app por dentro

## Sprint 1, tarea 1: navegación

- **Móvil** (`apps/movil`): barra inferior de siete elementos (Inicio, Calendario, Listas, +, Notas, Finanzas, Perfil). El + es parte de la barra (no flota) y abre una hoja con Evento, Lista, Nota y Gasto.
- **Web** (`apps/web`): barra lateral con Agregar arriba y las seis secciones. En pantallas de menos de 720 px se vuelve barra inferior con el + al centro, igual que en el teléfono. Agregar abre un diálogo con las mismas cuatro acciones.
- **Perfil** reúne Editar mi perfil (`/perfil/editar`, antes `/perfil`), Mi familia, Invitar (solo Administrador, con `permisos(rol).invitar`) y Cerrar sesión. Mi familia, Invitar y Editar mi perfil marcan Perfil como sección actual.
- **Solo con sesión y familia**: todo lo que lleva navegación vive en el grupo de rutas `(app)`; su layout manda a Entrar o a Empezar si falta algo, muestra un esqueleto mientras carga y un banner con Reintentar si falla. Portada, acceso, empezar, crear familia y unirme quedan fuera, sin barra.
- **Lo que aún no existe** (resumen de Inicio, Calendario, Listas, Notas, Finanzas y las cuatro acciones del +) muestra un estado vacío con "Llega pronto". A un Menor, Finanzas le describe solo sus finanzas.
- **Accesibilidad**: todo lo tocable mide al menos 44 × 44; los botones de solo ícono tienen nombre (Agregar, Cerrar); la sección actual se marca con `aria-current="page"` en web o el estado "seleccionada" en móvil, además de texto en negritas y una barra o píldora, no solo con color. El diálogo web usa `<dialog>` nativo: atrapa el foco, cierra con Escape y devuelve el foco a Agregar.

## Dónde está cada cosa

| Qué | Compartido | Móvil | Web |
| --- | --- | --- | --- |
| Secciones, acciones del +, íconos y textos de "llega pronto" | `packages/compartido/src/navegacion` | | |
| Barra | | `src/navegacion/BarraInferior.tsx` | `src/navegacion/Navegacion.tsx` |
| Hoja o diálogo del + | | `src/navegacion/HojaAgregar.tsx` | dentro de `Navegacion.tsx` |
| Esqueleto, estado vacío y banner de error | | `src/componentes/Estados.tsx` | `src/componentes/Estados.tsx` |
| Hoja inferior / diálogo | | `src/componentes/HojaInferior.tsx` | `src/componentes/Dialogo.tsx` |
| Ícono | | `src/componentes/Icono.tsx` | `src/componentes/Icono.tsx` |

Los componentes tienen el mismo nombre y las mismas props en las dos plataformas (`Esqueleto`, `EstadoVacio`, `BannerError`), con los tokens de `@kasa/compartido/tokens`.

## Notas y Listas en paralelo

Cada sección tiene sus carpetas y su punto para conectar el +, así que dos personas (o dos agentes) pueden trabajar a la vez sin tocar los mismos archivos.

| | Notas | Listas |
| --- | --- | --- |
| Pantallas móvil | `apps/movil/src/app/(app)/(pestanas)/notas/` (con su propia pila en `_layout.tsx`; la barra sigue visible) | `apps/movil/src/app/(app)/(pestanas)/listas/` |
| Pantallas web | `apps/web/src/app/(app)/notas/` | `apps/web/src/app/(app)/listas/` |
| Acción del + | `apps/movil/src/secciones/notas/agregar.ts` y `apps/web/src/secciones/notas/agregar.ts` | `apps/*/src/secciones/listas/agregar.ts` |
| Componentes propios | `apps/*/src/secciones/notas/` | `apps/*/src/secciones/listas/` |
| Datos compartidos | `packages/compartido/src/datos/notas.ts` (nuevo) | `packages/compartido/src/datos/listas.ts` (nuevo) |
| Prueba de punta a punta | `apps/web/pruebas/notas.e2e.mjs` (nuevo) | `apps/web/pruebas/listas.e2e.mjs` (nuevo) |

- **Conectar el +**: cambiar en el `agregar.ts` de la sección `{ disponible: false, ruta: "/notas" }` por `{ disponible: true, ruta: "/notas/nueva" }` (o la ruta del formulario). El registro `src/navegacion/acciones.ts` ya importa los cuatro archivos y no se toca.
- **Reemplazar el "llega pronto"**: la página de la sección (`notas/index.tsx` en móvil, `notas/page.tsx` en web) deja de usar `<Pronto>` y usa `Esqueleto`, `EstadoVacio` (una frase y una acción) y `BannerError` con Reintentar.
- **Pruebas**: cada sección crea su archivo `apps/web/pruebas/<sección>.e2e.mjs` con las ayudas de `pruebas/comun.mjs` (`conFamilia`, `irA`, `ok`, `correr`…). CI corre todos los `*.e2e.mjs`, así que no hace falta tocar `ci.yml` ni `familia.e2e.mjs`.
- **Archivos que sí comparten**: `packages/compartido/src/datos/index.ts` y `packages/compartido/package.json` si exportan algo nuevo (una línea cada quien; si chocan, se resuelve fácil), y las migraciones de `supabase/` si alguna sección necesita cambios en la base (las tablas `nota`, `lista` y `articulo_lista` ya existen con RLS desde la Fase 2).
- **Fuera de su carpeta**: si una sección necesita un componente común nuevo (por ejemplo, el aviso temporal de "Guardado"), mejor que lo agregue una sola de las dos en `src/componentes/` y la otra lo reutilice después.

## Sin probar

- La app móvil solo se revisó con tipos y con el bundle de Android de CI (`expo export`); falta probarla en un teléfono: barra inferior, hoja del +, VoiceOver y TalkBack, y letra grande del sistema.
