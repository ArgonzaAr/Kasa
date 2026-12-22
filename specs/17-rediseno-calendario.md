# SPEC 17 — Rediseño 4: Calendario

> **Estado:** Implementada (criterios cubiertos en CI y probada en un teléfono Android el 2026-12-22; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 16
> **Fecha:** 2026-12-22
> **Objetivo:** Que el Calendario se vea como en el prototipo: el mes en su tarjeta, con un punto por integrante y los pagos, y el detalle del día al lado (en el teléfono, debajo), sin perder lo que aprobaron las SPEC 03 y 11.

## Alcance

**Dentro:**

- **Mes en su tarjeta** (borde, radio 22 en el portal y 26 en el teléfono): título "Diciembre 2026" con Mes anterior, Mes siguiente y Hoy; iniciales L a D; días de 52 × 52 (en el teléfono, lo que quepa sin bajar de 44) con radio 15. Hoy con fondo `azulClaro` y negritas; el día elegido en azul de marca con el número y los puntos en blanco. En el portal, "Toca un día para ver su detalle" junto al título.
- **Un punto por integrante** con algo ese día (no uno por evento), en su color, hasta 3 y "+N". Los cumpleaños automáticos, con el color de quien cumple (SPEC 03).
- **Pagos** (solo adultos, SPEC 11): las cuentas por pagar sin pagar se marcan el día de su fecha límite con un aro `azulMedio`.
- **Leyenda** debajo de la cuadrícula: cada integrante con su color y su nombre ("Tú" para quien mira) y, para adultos, "Pagos" con el aro.
- **Detalle del día** al lado del mes en el portal (dos columnas que se apilan en pantalla angosta), en tarjeta con fondo superficie y radio 22; en el teléfono, debajo, con el día como título de 21. Cada fila: franja del color, la hora (o "Día" si es de todo el día) en azul, el título y el detalle (tipo, Personal, de quién). Los pagos, con franja de aro, el monto y "Vencida" o el vencimiento; abren la cuenta. Sin nada: "Día libre. Usa Agregar para poner algo." (portal) o "Día libre. Toca + si quieres agendar algo." (teléfono).
- **Agenda** (SPEC 03) sigue, con las mismas filas con hora.
- **Paridad** web y móvil; e2e del calendario ajustada y con lo nuevo.

**Fuera:** Inicio (SPEC 16) conserva su línea de tiempo; los formularios de evento no cambian.

## Modelo de datos

Sin migraciones. En `packages/compartido/dominio`: `puntosDelDia(eventos, yo)` (un color por integrante, en orden de aparición) y `pagosPorDia(cuentas)` (las no pagadas por fecha límite). Los pagos se leen con `listarCuentasPorPagar` (ya existe) solo si el rol ve finanzas familiares.

## Criterios de aceptación

- [x] El mes se ve en su tarjeta y el detalle del día al lado en el portal (debajo en el teléfono); tocar un día cambia el detalle.
- [x] Dos eventos de Ana y uno de Luis el mismo día dan dos puntos: el de Ana y el de Luis.
- [x] Una cuenta por pagar sin pagar marca su día con el aro de Pagos y sale en el detalle con su monto; abrirla lleva a la cuenta. Sofía (Menor) no ve pagos ni "Pagos" en la leyenda.
- [x] Un día sin nada dice "Día libre…".
- [x] Mes y Agenda, crear, color por integrante, cumpleaños automáticos y en vivo siguen como en la SPEC 03.
- [x] Todo lo tocable mide al menos 44 × 44; el día elegido se anuncia (`aria-pressed` / seleccionado) y hoy con `aria-current="date"`.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **Se queda Agenda** aunque el prototipo solo tenga el mes: la aprobó la SPEC 03.
- **Color del dueño, no "Toda la familia" en azul**: la SPEC 03 aprobó pintar cada evento con el color de quien lo creó; la leyenda del prototipo ("Toda la familia", "Cumpleaños") no aplica.
- **Se quedan Mes anterior, Mes siguiente, Hoy y "+ Nuevo evento"**: el prototipo del portal no los tiene, pero sin ellos no se puede cambiar de mes y Nuevo evento es la entrada aprobada en la SPEC 03.
- **Los pagos solo cuando no están pagados** y en su fecha límite: las siguientes de una cuenta que se repite aparecen cuando existen (SPEC 11, RN-11).
