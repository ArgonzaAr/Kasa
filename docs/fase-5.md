# Fase 5: rediseño según el prototipo

El dueño pidió adaptar el portal y la app móvil al prototipo de Claude Design ("Kasa, prototipo de la app familiar": páginas Componentes, Portal, Main y MainOscuro). Va en nueve specs, una por sección (14 a 22); el plan completo está en `specs/14-rediseno-base-y-navegacion.md`.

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
- **Sin probar en el teléfono**: el encabezado con los avatares, la barra con el avatar en Perfil, los botones y campos nuevos, los avisos oscuros, VoiceOver, TalkBack y letra grande.
