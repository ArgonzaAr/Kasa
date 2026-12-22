# SPEC 14 — Rediseño 1: base y navegación

> **Estado:** Implementado (probado en un teléfono Android el 2026-12-22)
> **Depende de:** SPEC 10 a 12 (PR #31 a #33); se apila sobre ellas
> **Fecha:** 2026-12-22
> **Objetivo:** Que las dos apps usen las piezas y la navegación del prototipo "Kasa, prototipo de la app familiar" (páginas Componentes, Portal, Main y MainOscuro), para que las secciones que siguen solo cambien su contenido.

## El rediseño completo

El dueño pidió adaptar el portal web y la app móvil al prototipo, con estas reglas:

- **En las dos apps**, con paridad.
- **Lo nuevo se construye con datos reales**: "Quién tiene qué hoy", el buscador del portal, las metas de las cuentas compartidas y los formularios rápidos de Agregar.
- **Si el prototipo choca con una spec aprobada, gana lo aprobado con el aspecto del prototipo.** Por ejemplo, "Terminar compra" se ve como en el prototipo pero hace lo que pide la SPEC 09, y la tarjeta azul de Por pagar muestra lo de la SPEC 11 (vencidas y lo que vence en 7 días), no "antes del 15".
- **Una spec y un PR por sección**, en este orden:

| Spec | Sección | Lo principal |
| --- | --- | --- |
| 14 | Base y navegación | Botones, campos, controles, etiquetas, avisos, barras y encabezados |
| 15 | Agregar | Mosaico de acciones y formularios rápidos de gasto, evento, artículo y nota |
| 16 | Inicio | Quién tiene qué hoy, Esta semana, Por pagar en azul, Falta del súper |
| 17 | Calendario | Mes con puntos por integrante y el detalle del día al lado |
| 18 | Listas | Listas como pestañas (móvil) o columna (web), agregar en línea, carrito |
| 19 | Notas | Buscador, tarjetas, editor con Fijar y Casillas, Quién la ve |
| 20 | Finanzas | Cifra grande, barra por categoría, tarjetas, metas de cuentas, Mío |
| 21 | Perfil, familia y acceso | Familia y ajustes (web), Perfil, Mi familia, portada y entrada |
| 22 | Buscador del portal | Buscar notas, eventos y gastos desde el encabezado |

Fuera de todo el rediseño: entrar con Google o Apple (necesita configurar proveedores en Supabase; va aparte) y los atajos "Para probar el prototipo".

## Alcance de esta spec

**Dentro:**

- **Tokens** (`packages/compartido/src/tokens`):
  - radios: botón principal 18, campo y botón secundario 16, control chico 14, segmentado interno 12, tarjeta 22, tarjeta grande 26, diálogo 28, etiqueta 10;
  - títulos: página 32 (web) y 30 (móvil) con `letter-spacing` −0.02 a −0.03 em; sección 19 con −0.01 em; antetítulo 14–15 en secundario;
  - modo oscuro: `azulClaro` pasa a `#15304F`, como el prototipo. La prueba de contraste se actualiza.
- **Componentes base**, mismos nombres y props en web y móvil:
  - `Boton` principal 56 de alto, radio 18, 17/600; presionado en `marcaPresionada`; deshabilitado en `borde` con texto secundario.
  - `Boton` secundario 48, radio 16, borde 1.5 y texto en marca.
  - `Enlace` ("Ver todo") de 44 de alto, en marca 600.
  - `BotonVolver`: cuadrado de 44, radio 14, con borde.
  - `Campo`: 52 de alto, radio 16, fondo superficie, borde 1.5; enfocado, borde de 2 en marca; con error, borde de 2 en error y el mensaje debajo en error.
  - `CampoMonto`: el signo "$" a la izquierda y la cifra en 20/700.
  - `Segmentado`: dos columnas en un contenedor de superficie con borde, radio 16 y 4 de relleno; la opción activa en marca con texto blanco.
  - `Etiqueta` de estado: 28 de alto, radio 10, 13/500 (Pendiente, Vencida, Pagada, Solo tú).
  - `Avatar`: círculo con el color del integrante y su inicial o foto (40 por defecto, 24 en la barra).
  - `Aviso` temporal (toast): fondo tinta, texto blanco, mínimo 52 de alto, con una acción opcional ("Deshacer", "Listo"). Reemplaza los avisos temporales azules de cada sección.
  - `EstadoVacio`: borde punteado, título 17/700, texto secundario y una acción.
- **Navegación del portal**:
  - barra lateral con el logo de Kasa y el nombre de la familia debajo (12, secundario);
  - secciones Inicio, Calendario, Listas, Notas, Finanzas y **Familia y ajustes** (ruta `/perfil`; la página se rehace en la SPEC 21);
  - abajo, la ficha de quien usa la app (avatar y nombre), que abre Familia y ajustes;
  - encabezado de cada página: antetítulo y título a la izquierda ("Martes 22 de diciembre" / "Hola, Ana" en Inicio; el nombre de la familia y el de la sección en las demás) y **Agregar** a la derecha, de 46 de alto y radio 14. El buscador llega en la SPEC 22.
- **Navegación móvil**:
  - encabezado de cada pestaña: antetítulo 15 y título 30/700 (en Inicio, "Hola, Ana" y la fecha); a la derecha los avatares de la familia, encimados, que abren Mi familia;
  - barra inferior de 84 de alto, con el + de 54 y radio 18 al centro; en Perfil, el avatar de 24 con el color de quien usa la app en lugar del ícono.
- **Paridad y pruebas**: vitest de tokens (contraste), e2e de navegación ajustada a "Familia y ajustes" y al nuevo encabezado.

**Fuera:** el contenido de cada sección (SPEC 15 a 22).

## Plan de implementación

1. Tokens y su prueba.
2. Componentes base en web (`apps/web/src/componentes`) y su CSS.
3. Componentes base en móvil (`apps/movil/src/componentes`).
4. Navegación y encabezado del portal; cambiar los avisos temporales por `Aviso`.
5. Encabezado de pestaña y barra inferior en móvil.
6. Pruebas de punta a punta que dependan de textos o del orden, y `docs/fase-5.md` (rediseño) con lo que falte probar en un teléfono.

## Criterios de aceptación

- [x] Botones, campos, segmentados, etiquetas, avatares, avisos y estados vacíos se ven como en la página Componentes, en claro y en oscuro, en las dos apps.
- [x] El portal muestra la barra lateral con el nombre de la familia, "Familia y ajustes" y la ficha de quien usa la app; cada página tiene su antetítulo, su título y Agregar.
- [x] En móvil, cada pestaña tiene su antetítulo y su título, los avatares de la familia arriba a la derecha, y la barra inferior con el + al centro y el avatar en Perfil.
- [x] La sección actual se marca con `aria-current` / estado seleccionado y no solo con color; todo lo tocable mide al menos 44 × 44; la prueba de contraste AA pasa.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Al implementar

- `CampoMonto`, `Etiqueta` de estado y `BotonVolver` llegan con la primera sección que los usa (Finanzas, Por pagar y los formularios), para no dejar componentes sin uso.
- Los enlaces propios de cada sección ("+ Nuevo gasto", "+ Nueva nota"...) siguen junto a Agregar hasta que su sección se rehaga.
- Inicio conserva "Eres Administrador." debajo del encabezado: el prototipo no lo tiene, pero es la única pista del rol en esa pantalla. La SPEC 16 decide.
- El documento del rediseño es `docs/fase-5.md`.

## Decisiones

- **"Familia y ajustes" solo en el portal**, como en el prototipo; en móvil la pestaña sigue llamándose Perfil.
- **El `Aviso` oscuro reemplaza a los avisos azules** ("Gasto guardado", "Pago registrado"...), con los mismos textos.
- **El buscador del encabezado no aparece hasta que funcione** (SPEC 22): no se pone un campo que no hace nada.
