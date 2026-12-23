# Fase 5: rediseño según el prototipo

El dueño pidió adaptar el portal y la app móvil al prototipo de Claude Design ("Kasa, prototipo de la app familiar": páginas Componentes, Portal, Main y MainOscuro). Va en nueve specs, una por sección (14 a 22), más las metas de las cuentas (23); el plan completo está en `specs/14-rediseno-base-y-navegacion.md`.

Reglas del rediseño:

- **Paridad**: lo que cambia en el portal cambia en la app.
- **Lo nuevo con datos reales**: Quién tiene qué hoy, el buscador, las metas de las cuentas y los formularios rápidos de Agregar.
- **Lo aprobado gana, con el aspecto del prototipo**: si el prototipo hace algo distinto de una spec ya aprobada, se conserva lo de la spec y solo cambia cómo se ve.

## Base y navegación (SPEC 14)

- **Tokens**: radios del prototipo (`radio.boton` 18, `radio.campo` 16, `radio.segmento` 12, `radio.seccion` 22, `radio.seccionGrande` 26, `radio.dialogo` 28, `radio.etiqueta` 10), `tamano.botonSecundario`, `tamano.campo` y `tamano.botonMas`. En oscuro, `azulClaro` es `#15304F`.
- **Piezas**: botón principal de 56 y radio 18 (deshabilitado en gris); secundario de 48, radio 16, con borde y texto de marca; campos de 52 con radio 16 y borde de 2 al enfocar o con error; segmentado con la opción activa en marca; estado vacío con borde punteado y la acción como enlace; avisos temporales oscuros (en el portal, abajo al centro y sin tapar clics).
- **Portal**: barra lateral blanca con Kasa, el nombre de la familia, las secciones (Perfil se llama **Familia y ajustes**) y, abajo, quien usa la app. Cada sección empieza con `EncabezadoPagina`: antetítulo (la fecha en Inicio; el nombre de la familia en las demás), título ("Hola, Ana" en Inicio) y **Agregar**. En pantallas angostas, Agregar es el + de la barra inferior.
- **Móvil**: la raíz de cada pestaña lleva antetítulo (el nombre de la familia; en Inicio, "Hola, Ana" y la fecha como título) y los avatares de la familia, que abren Mi familia. La barra inferior tiene el + de 54 con radio 18 y, en Perfil, el avatar de quien usa la app.
- **Pruebas**: `botonAgregar(p)` en `pruebas/comun.mjs` toca el Agregar visible; las pruebas usan "Familia y ajustes" en el escritorio.
- **Probado en un teléfono Android** el 2026-12-22 con el APK de prueba: el encabezado con los avatares, la barra con el avatar en Perfil, los botones y campos nuevos y los avisos oscuros.

## Agregar (SPEC 15)

- **Mosaico**: Evento, Artículo de lista, Nota y Gasto; debajo, Por pagar (solo adultos) y Nueva lista. Cada uno abre su formulario rápido en el mismo diálogo y **Más opciones** abre la pantalla completa.
- **En el portal**, Agregar vive en el encabezado de cada sección; la barra lateral solo lo muestra en las pantallas sin encabezado (detalle y formularios), y lo sabe por la ruta para no enseñarlo mientras la página carga.
- **Probado en un teléfono Android** el 2026-12-22.

## Inicio (SPEC 16)

- **Quién tiene qué hoy**: una tarjeta por integrante con lo primero que le toca (cuenta para quienes van; si no hay nadie, para quien lo creó). Lo de todo el día va antes que lo que tiene hora.
- **Hoy y mañana** (no "Esta semana": la SPEC 04 aprobó solo hoy y mañana), **Por pagar** en tarjeta azul, **Falta del súper** con la primera lista de Compras de la familia, y Listas activas, Notas y Finanzas como secciones del prototipo.
- **Probado en un teléfono Android** el 2026-12-22.

## Calendario (SPEC 17)

- **Mes en su tarjeta** con la semana de lunes a domingo, días de 52 × 52 (nunca menos de 44), hoy en `azulClaro` y el día elegido en azul de marca. **Un punto por integrante** con algo ese día (`puntosDelDia`) y, para adultos, un aro por los pagos sin pagar en su fecha límite (`pagosPorDia`).
- **Detalle del día** al lado del mes en el portal y debajo en el teléfono, con la hora en su columna; los pagos abren la cuenta. Sin nada: "Día libre…".
- Se quedan Agenda, Mes anterior, Mes siguiente, Hoy y "+ Nuevo evento" (SPEC 03), y el color de cada evento es el de quien lo creó.
- **Probado en un teléfono Android** el 2026-12-22.

## Listas (SPEC 18)

- **Portal**: Tus listas a la izquierda (De la familia y Solo para ti, con sus pendientes; la actual con `aria-current="page"`) y la lista abierta a la derecha, con un layout (`app/(app)/listas/layout.tsx`) que solo envuelve `/listas` y `/listas/<id>`. `/listas` abre la primera.
- **Teléfono**: las listas como pestañas desplazables con un + punteado para Nueva lista; la elegida se abre debajo. `/listas/[id]` abre esa pestaña.
- **Agregar en línea** con el botón de 52 al lado (Precio y Cantidad siguen en Compras), artículos en renglones y el **carrito** con "En el carrito, N artículos", el total y **Terminar compra** (lo de Registrar como gasto de la SPEC 09).
- **Probado en un teléfono Android** el 2026-12-22.

## Notas (SPEC 19)

- **Buscador** "Buscar en notas" (`buscarNotas`): título, texto y casillas, sin acentos ni mayúsculas.
- **Portal**: Tus notas (buscador, Todas / Familiares / Personales, Fijadas arriba; la abierta con `aria-current="page"` y una barra) a la izquierda y la nota abierta a la derecha, con un layout que solo envuelve `/notas` y `/notas/<id>`. `/notas` abre la primera.
- **Teléfono**: el buscador y las notas en dos columnas; las fijadas con fondo `azulClaro`.
- **Nota abierta**: quién la ve y la última edición (`quienLaVe`), **Fijar** / **Fijada** con `aria-pressed`, el título grande y Editar y Borrar. Se queda ver antes de editar (SPEC 02).
- **Probado en un teléfono Android** el 2026-12-22.

## Finanzas (SPEC 20)

- **Cifra grande**: "Total del mes" (o "Suma con estos filtros", o "Tus gastos") en grande, cuántos gastos son y, para adultos, una barra por categoría (`barraDeCategorias`: las cuatro de más gasto y "Otras" si hay más de cinco) con su leyenda.
- **Tarjetas** de Por pagar, Saldos, Cuentas y Menores lado a lado (`.tarjetas`); en el teléfono, una debajo de otra.
- **Mío**: "Solo tú ves esta parte", lo que te queda en grande, la frase de siempre y "$X gastado de $Y que entró" con su barra (`avanceDelMes`).
- **Probado en un teléfono Android** el 2026-12-22.
- Las metas de las cuentas compartidas llegaron en la SPEC 23.

## Perfil, familia y acceso (SPEC 21)

- **Familia y ajustes (portal)**: Integrantes ("Se unió el…" con `textoSeUnio` y el rol en una etiqueta; Mi familia, Invitar a alguien y Agregar a un Menor para quien puede), Mi perfil (Editar mi perfil) y Ajustes (Avisos, Modo oscuro y Cerrar sesión), lado a lado.
- **Perfil (teléfono)**: tarjeta con la foto, el nombre, el rol y Editar mi perfil; lista con Mi familia (`textoMiFamilia`), Invitar a alguien, Avisos y Modo oscuro.
- **Mi familia**: rol y "Se unió el…" en cada integrante y la nota de lo que usan los menores.
- **Portada**: "Lo de la casa, entre todos…" y **Crear mi familia** (empieza por crear la cuenta). **Entrar**: "Qué gusto verte".
- Fuera: Google o Apple, Eliminar mi cuenta y los atajos del prototipo.
- **Probado en un teléfono Android** el 2026-12-23: Perfil con su tarjeta y su lista, y Sofía sin Invitar a alguien.

## Buscador del portal (SPEC 22)

- **Encabezado**: "Buscar notas, eventos y gastos" (`Buscador`, 280 × 46) a la izquierda de Agregar en cada sección; en pantallas angostas, su propio renglón debajo del título. El panel queda debajo de la barra inferior y nunca tapa el +.
- **Base**: `public.buscar(texto, limite)`, `security invoker` (la RLS decide qué sale), con `unaccent` y sin comodines de lo escrito; notas por título, texto y casillas, eventos por título y gastos por nota y categoría. Hasta 5 por grupo.
- **Compartido**: `datos/buscador.ts` (`buscar`, `resultadosDeRespuesta`) y `dominio/buscador.ts` (`textoDeGasto`, `ordenarEventos`, `textoFechaResultado`, `BUSQUEDA`). Ícono `buscar`.
- **Combobox**: flechas, Enter y Escape; el elegido con `aria-selected` y una barra. Al abrir un resultado se cierra el panel y se borra el texto.
- Fuera: el teléfono (Notas ya tiene su buscador), listas, cuentas, por pagar, Mío y dinero del Menor.

## Metas de las cuentas compartidas (SPEC 23)

- **Meta opcional** en la cuenta (`cuenta_compartida.meta_centavos`, de 1 a 999,999,999; nula es sin meta), con el campo **Meta (opcional)** en el formulario. Un APK anterior que edita la cuenta no la toca.
- **El avance es el saldo** (RN-13): `avanceDeMeta` redondea hacia abajo (100 % solo al llegar) y no baja de 0 con saldo negativo.
- **En la cuenta**, la barra de 14 en `azulClaro` con "62 % de la meta de $20,000.00" o "Llegaron a la meta de…", y "Faltan $X". **En Cuentas y en la tarjeta de Finanzas**, "meta $20,000.00, 62 %" o "meta cumplida" (`textoMetaCorta`).
- Fuera: fecha límite, aportaciones programadas, metas en Mío o del Menor y avisos al llegar.
- **Probado en un teléfono Android** el 2026-12-23: el campo Meta y la barra en el detalle.
