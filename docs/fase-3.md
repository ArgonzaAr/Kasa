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
- **Páginas ocultas en las pruebas**: con `cacheComponents`, Next.js 16 deja en el DOM, ocultas (`display: none`), las páginas ya visitadas. `getByText`, `getByLabel` y `locator` también las encuentran: usa `getByRole` (no ve lo oculto) o agrega `.filter({ visible: true })`. Si no, Playwright falla con `strict mode violation` o un conteo incluye texto de otra página.
- **Correos de prueba**: `correoDe(nombre)` quita los acentos (`Sofía` → `sofia…@prueba.mx`), porque Auth rechaza correos con acento. El nombre visible sigue con acento.
- **Archivos que sí comparten**: `packages/compartido/src/datos/index.ts` y `packages/compartido/package.json` si exportan algo nuevo (una línea cada quien; si chocan, se resuelve fácil), y las migraciones de `supabase/` si alguna sección necesita cambios en la base (las tablas `nota`, `lista` y `articulo_lista` ya existen con RLS desde la Fase 2).
- **Fuera de su carpeta**: si una sección necesita un componente común nuevo (por ejemplo, el aviso temporal de "Guardado"), mejor que lo agregue una sola de las dos en `src/componentes/` y la otra lo reutilice después.

## Sprint 1: Listas

- **Pantallas** en web (`/listas`, `/listas/nueva`, `/listas/[id]`) y móvil (las mismas rutas dentro de la pestaña Listas). El + abre Nueva lista y, al guardar, abre la lista con el aviso "Lista creada".
- **Qué hace**: listas De la familia y Solo para ti (RF-19); agregar, marcar, editar y borrar artículos, con quién lo agregó o lo marcó (RF-20); tipo Compras con precio, cantidad y "Total de lo tachado" (RF-47, RF-48); renombrar, cambiar tipo o borrar la lista. Solo el dueño la vuelve personal o familiar.
- **En vivo** (RF-21): Realtime de Supabase con `escucharLista` y `escucharListas` (`packages/compartido/src/datos/listas.ts`). Altas y cambios llegan filtrados por RLS; los borrados llegan solo con el id (Realtime no aplica RLS a los DELETE), así que la pantalla los ignora si no los tiene. Al reconectar se vuelve a leer.
- **Base** (`20261216140001_listas_autoria_y_precios.sql`): quién agregó y quién marcó lo pone la base con la sesión; precio y cantidad solo en Compras; un artículo ya ligado a un gasto no se desmarca ni cambia de precio (RN-17). Los permisos por rol no cambian: la matriz da al Menor ver, crear y editar listas familiares, como al Miembro.
- **Pruebas**: `supabase/tests/database/06_listas.test.sql` (pgTAP, 45), `packages/compartido/test/listas.test.ts` (total de $101 del criterio de RF-48) y `apps/web/pruebas/listas.e2e.mjs` (tres personas en vivo, Menor incluido).
- **Pendiente**: registrar la compra como gasto (RF-49, Fase 4), limpiar hechos y reordenar (RF-22, Podría), marcar artículos sin conexión en el teléfono (S7) y avisos de actividad (RF-45).

## Sprint 1, tarea 2: Notas

- **Qué hace**: notas de texto o con casillas, con título opcional, Familiar o Personal (se elige al crearla y la tarjeta siempre lo dice) y fijadas arriba. La lista se ordena con las fijadas primero y luego por la última edición, y se filtra en Todas, Familiares y Personales. El + abre "Nueva nota"; al guardar o borrar se regresa a Notas con un aviso temporal.
- **En vivo**: web y móvil escuchan la tabla `nota` con Realtime (`suscribirNotas` en `packages/compartido/src/datos/notas.ts`). Una nota nueva, editada, fijada o una casilla marcada aparece en las otras pantallas sin recargar; un borrado llega solo con el id. Además se vuelve a leer al reconectar y al regresar a la pestaña o a la app, por si algo se perdió sin conexión.
- **Casillas**: se marcan directo desde la nota, sin entrar a editar. Al editar, si alguien más cambia la nota se avisa ("Si guardas, se queda tu versión") con la opción de ver la versión nueva; si alguien la borra, guardar la crea de nuevo. Nunca se pierde lo escrito.
- **Permisos** (sin cambios en las políticas de la Fase 2): una nota Familiar la ve toda la familia y la editan o borran su dueño o un adulto (Administrador o Miembro); un Menor solo edita, marca o borra las suyas. Una Personal solo la ve su dueño, ni el Administrador. Solo el dueño cambia Familiar o Personal. La interfaz solo oculta (`puedeEditarNota` en `packages/compartido/src/dominio/notas.ts`).
- **Base** (`supabase/migrations/20261216000001_notas.sql`): el contenido tiene una de dos formas, `{"tipo":"texto","texto":…}` o `{"tipo":"casillas","casillas":[{"id","texto","hecha"}]}`, y una restricción lo revisa junto con los límites (título 120, texto 10,000, hasta 100 casillas de 300). Las notas con el `{}` de antes pasan a texto vacío. Índice para el orden de la lista. Los tipos generados no cambian.
- **Pruebas**: `supabase/tests/database/06_notas.test.sql` (39 revisiones pgTAP: forma del contenido, límites, Realtime y permisos por rol), `packages/compartido/test/notas.test.ts` (reglas de dominio) y `apps/web/pruebas/notas.e2e.mjs` (crear, Personal, en vivo entre dos personas, aviso al editar, Menor, fijar y borrar). `navegacion.e2e.mjs` ya no espera "llega pronto" en Notas.
- **Pendiente de decidir**: si un Menor debería poder marcar casillas de las notas familiares de otros (hoy no, igual que la matriz de permisos). Fotos y adjuntos quedan para la V2.

## Sin probar

- La app móvil solo se revisó con tipos y con el bundle de Android de CI (`expo export`); falta probarla en un teléfono: barra inferior, hoja del +, VoiceOver y TalkBack, y letra grande del sistema.
- Listas en el teléfono: marcar y desmarcar con dos teléfonos a la vez (cambios en vivo), teclado decimal de precio y cantidad, VoiceOver y TalkBack en la casilla de cada artículo, letra grande y la confirmación al borrar.
- Notas en el teléfono: crear de texto y de casillas, Enter para la siguiente casilla, marcar en vivo con otra persona en web, volver a primer plano después de un rato sin conexión, borrar con la alerta del sistema, y que Guardar y Cancelar regresen a Notas también cuando se abrió desde el +.
