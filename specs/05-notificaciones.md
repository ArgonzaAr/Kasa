# SPEC 05 — Notificaciones (recordatorios y avisos de listas)

> **Estado:** Implementado (probado en un Android el 2026-12-18; iOS pendiente)
> **Depende de:** ninguna (usa Calendario y Listas, ya fusionados en `main`)
> **Fecha:** 2026-12-18
> **Objetivo:** Que los recordatorios de eventos que la gente ya guarda lleguen de verdad al teléfono, que la familia se entere cuando alguien agrega algo a una lista, que quien administra sepa cuando alguien se une y que cada quien elija qué avisos recibe. Con esto cierra la Fase 3 (Organización).

## Por qué existe esta spec

El plan de trabajo pone las notificaciones en la Fase 3, junto con Inicio, Calendario, Listas y Notas. Son lo único de esa fase que falta.

- **RF-17**: recordatorio por evento (a la hora, 1 hora o 1 día antes). La SPEC 03 ya guarda la preferencia en `recordatorio` (`anticipacion`, `enviar_en`, `enviado`), pero nada la envía. El formulario lo admite: "Guardamos tu preferencia; los avisos en el teléfono llegan pronto".
- **RF-44**: avisos push de recordatorios de eventos y de pagos por vencer. La parte de pagos depende de Finanzas (Fase 4).
- **RF-45** (Debería): avisos de actividad, como un artículo agregado o una liquidación, con preferencias por tipo. Criterio: "Cuando un usuario apaga 'Listas', deja de recibir esos avisos y sigue recibiendo los demás".
- La SPEC 03 dejó dos pendientes para esta spec (`docs/fase-3.md`):
  - Si alguien mueve un evento, los recordatorios de las demás personas se quedan con la hora anterior, porque la RLS no deja tocarlos.
  - Un recordatorio anual (cumpleaños) hay que reprogramarlo cada año.

La base ya tiene las tablas desde la Fase 2, todas con RLS: `recordatorio`, `dispositivo_push` (`token_expo`, `plataforma`), `aviso` (`tipo`, `titulo`, `cuerpo`, `datos`, `leido`) y `preferencia_aviso` (`tipo`, `activo`). El ADR-001 incluye `pg_cron` en el backend. Fase 0 define al "Planificador" como el proceso programado que genera los recordatorios y al "Servicio de notificaciones" como Expo Push (APNs y FCM).

## Alcance

**Dentro:**

- **Enviar los recordatorios de eventos.** Cada minuto, un proceso programado (`pg_cron`) llama a una Edge Function nueva, `avisos`, que:
  1. toma los `recordatorio` con `enviar_en <= now()` y `enviado = false`;
  2. por cada uno crea un `aviso` para su dueño ("Cena familiar, hoy a las 8:00 p.m.");
  3. lo marca `enviado`. Si el evento es anual, lo reprograma para el año siguiente.

  Un recordatorio con más de 1 hora de atraso (por ejemplo, si el proceso estuvo detenido) se marca enviado sin mandar push, para no despertar a nadie con algo viejo.
- **Avisos de listas (RF-45).** Cuando alguien agrega un artículo a una lista **familiar**, las demás personas de la familia reciben un aviso: "Luis agregó Leche a Súper". Para no llenar el teléfono, los artículos que la misma persona agrega a la misma lista en 10 minutos se juntan en un solo aviso: "Luis agregó 3 cosas a Súper". Las listas personales no avisan a nadie, y quien agrega no se avisa a sí mismo.
- **Avisos de familia.** Cuando alguien entra a la familia, ya sea porque aceptó una invitación o porque un Administrador creó la cuenta de un Menor, los Administradores reciben "Ana se unió a la familia". Quien entra no se avisa a sí mismo. Viene del diagrama de invitación de la Fase 0 ("Aviso 'Ana se unió' al Administrador").
- **Push al teléfono.** La misma función manda por Expo Push los `aviso` pendientes a los dispositivos registrados de su dueño, si ese tipo está activo en sus preferencias. Guarda el resultado y, con los recibos, borra los tokens que Expo reporta como `DeviceNotRegistered`. Los envíos van en tandas de hasta 100.
- **Registrar el teléfono.** La app móvil pide permiso de notificaciones cuando hace falta, no al abrir: al elegir "Avísame" en un evento o al prender un aviso en Preferencias. Registra su token de Expo con una RPC nueva, `registrar_dispositivo(token, plataforma)`, que reasigna el token si el teléfono cambió de dueño (por ejemplo, un teléfono compartido). Al cerrar sesión, el token se borra.
- **Tocar un aviso.** Abre lo que corresponde: el evento (`/calendario/[id]`), la lista (`/listas/[id]`) o Mi familia (`/familia`), también con la app cerrada.
- **Avisos en Perfil** (web y móvil), una pantalla nueva `/perfil/avisos`:
  - **Preferencias**: "Recordatorios de eventos", "Listas" y "Familia", cada una con su interruptor. "Familia" solo se muestra a quien administra. Si no hay fila en `preferencia_aviso`, el aviso está activo.
  - **Recientes**: los últimos 30 avisos, con los no leídos marcados en texto y no solo con color, "Marcar todo como leído" y tocar para abrir.
  - En móvil, el estado del permiso del sistema. Si está negado, explica cómo activarlo en Ajustes.
- **Mover un evento mueve los recordatorios de todos.** Un disparador en `evento` recalcula `enviar_en` de todos sus recordatorios al cambiar `inicio` o `todo_el_dia`, no solo el de quien lo edita. Los de todo el día usan las 9:00 de la zona horaria de la familia (`familia.zona_horaria`), como pide RF-44. Si el nuevo momento ya pasó, el recordatorio queda como enviado.
- **Menor**: recibe los recordatorios de sus eventos y los avisos de las listas familiares, igual que cualquier integrante.
- Quitar el "los avisos en el teléfono llegan pronto" del formulario de evento.
- **Pruebas**: pgTAP, la Edge Function contra un Expo Push simulado y la e2e del portal.

**Fuera (para otras specs):**

- **Pagos por vencer** (RF-44, parte de dinero) y **liquidaciones** (RF-45, parte de dinero). Llegan con Finanzas, que solo agrega tipos de aviso nuevos a esta misma función.
- **Push en el navegador** (Web Push). El portal muestra Avisos y sus preferencias, pero el push llega solo al teléfono.
- **Avisos de notas o de eventos nuevos** ("Ana agregó un evento"). RF-45 solo pide listas y liquidaciones.
- **Recordatorios para "los participantes"** de un evento. Hoy cada quien elige su propio aviso, porque `evento_participante` no tiene interfaz (SPEC 03).
- **iOS en un iPhone real.** Necesita la cuenta de Apple Developer de pago, que todavía no existe. El código queda listo para iOS, pero la prueba real es solo en Android.

## Modelo de datos

**Una migración nueva**, `2026121800000x_avisos.sql`:

```sql
-- Cola de envío: el aviso es a la vez la bandeja de la persona y lo que falta mandar por push.
alter table public.aviso
  add column enviado_en timestamptz,        -- null = falta mandarlo por push (o decidir no mandarlo)
  add column agrupa text;                   -- clave para juntar avisos: 'lista:<id>:<autor>'
create index aviso_pendiente_idx on public.aviso (creado_en) where enviado_en is null;

-- Tipos de aviso de esta spec; Finanzas agrega los suyos.
alter table public.aviso add constraint aviso_tipo check (tipo in ('recordatorio', 'lista', 'familia'));
alter table public.preferencia_aviso add constraint preferencia_tipo check (tipo in ('recordatorio', 'lista', 'familia'));

-- Resultado del envío, para leer los recibos de Expo después.
create table public.envio_push (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.aviso (id) on delete cascade,
  dispositivo_id uuid references public.dispositivo_push (id) on delete set null,
  ticket text,                              -- id del ticket de Expo
  estado text not null,                     -- 'enviado' | 'error' | 'entregado'
  detalle text,
  creado_en timestamptz not null default now()
);
-- RLS activa y sin políticas para authenticated: solo la función (service_role) la usa.
```

- **`privado.recalcular_recordatorios()`**: disparador `after update of inicio, todo_el_dia on evento`, `security definer`. Recalcula `enviar_en` de todos los recordatorios del evento.
- **`privado.avisar_articulo()`**: disparador `after insert on articulo_lista`, `security definer`. En lista familiar, crea o junta el aviso `lista` de cada integrante salvo quien agregó.
- **`privado.avisar_integrante()`**: disparador `after insert on membresia`, `security definer`. Crea el aviso `familia` para cada Administrador de esa familia, menos quien entra.
- **`public.registrar_dispositivo(token text, plataforma text)`**: RPC `security definer`. Guarda o reasigna el token a quien llama.
- **`cron.schedule('avisos', '* * * * *', …)`**: llama a la función con `net.http_post`. La URL y la llave secreta salen de Vault (`project_url`, `avisos_llave`), así que no se suben al repositorio. En la base local, la migración deja el trabajo creado y la prueba llama a la función directamente.
- Después de la migración, `pnpm db:types` regenera `tipos.generados.ts`, que sí cambia esta vez.

**Datos compartidos** nuevos, en `packages/compartido/src/datos/avisos.ts`: `listarAvisos`, `marcarLeidos`, `leerPreferencias`, `guardarPreferencia`, `registrarDispositivo` y `olvidarDispositivo`. En `dominio/avisos.ts`: los tipos y sus nombres ("Recordatorios de eventos", "Listas", "Familia"), la ruta que abre cada aviso y el texto de cada aviso, con pruebas.

## Plan de implementación

1. **Migración y pruebas de la base.** Crear la migración del modelo de datos y `08_avisos.test.sql` (pgTAP):
   - mover un evento mueve los recordatorios de todos;
   - el de todo el día queda a las 9:00 de la familia;
   - agregar un artículo a una lista familiar avisa a los demás, no a quien lo agregó;
   - tres artículos en 10 minutos dan un solo aviso;
   - una lista personal no avisa;
   - una persona nueva en la familia avisa a los Administradores y no a sí misma ni a los Miembros;
   - `envio_push` no se lee como usuario;
   - `registrar_dispositivo` reasigna el token;
   - el trabajo de `pg_cron` existe.

   Después, `pnpm db:types`. Commit propio.
2. **Edge Function `avisos`.** Va en `supabase/functions/avisos/index.ts`, con `verify_jwt: false` en `config.jsonc`. Solo acepta la llave secreta en el encabezado `apikey`, como la llamada de `pg_cron`. Hace tres pasos:
   1. recordatorios vencidos → avisos;
   2. avisos pendientes → Expo Push, respetando preferencias, en tandas de 100;
   3. recibos de hace más de 15 minutos → borrar los tokens muertos.

   La URL de Expo sale de una variable (`EXPO_PUSH_URL`) para poder probarla contra un servidor simulado. Si existe `EXPO_ACCESS_TOKEN`, se manda como `Authorization: Bearer`. La prueba va en `supabase/tests/funciones/avisos.mjs`, con un Expo Push falso local. Commit propio.
3. **Datos y dominio compartidos.** Crear `datos/avisos.ts` y `dominio/avisos.ts`, exportarlos y probarlos en `test/avisos.test.ts`. Commit propio.
4. **Web: Avisos en Perfil.** Página `/perfil/avisos` con Preferencias y Recientes. Agregar la fila "Avisos" en Perfil y quitar el "llegan pronto" del formulario de evento. Commit propio.
5. **Móvil: push.** Instalar `expo-notifications` y `expo-device` con `npx expo install` y agregar el plugin en `app.json`. (Al implementar: el `projectId` no se sube; lo escribe `eas init --force` al compilar el APK.) Crear el canal de Android "Kasa" antes de pedir el token. Pedir permiso al elegir "Avísame" o al prender una preferencia. Registrar y olvidar el token, mostrar el aviso con la app abierta (`setNotificationHandler`) y, al tocarlo, abrir su pantalla en frío y en caliente (`useLastNotificationResponse` en el layout raíz). Commit propio.
6. **Móvil: Avisos en Perfil.** La misma pantalla que en web, más el estado del permiso del sistema. Commit propio.
7. **CI y despliegue.**
   - `ci.yml` sirve también la función `avisos` en el trabajo de punta a punta.
   - `desplegar-base.yml` despliega `avisos` con `--no-verify-jwt`.
   - En kasa-dev, el dueño crea los secretos de Vault y de la función (ver "Lo que hace el dueño").

   Commit propio.
8. **Prueba de punta a punta.** Crear `apps/web/pruebas/avisos.e2e.mjs`:
   - Luis agrega Leche a Súper y Ana ve "Luis agregó Leche a Súper" en Avisos, después de llamar a la función.
   - Ana apaga "Listas", Luis agrega Pan y a Ana no le llega nada nuevo por push. El aviso sí queda en la bandeja, pero con `enviado_en` puesto y sin intento de push.
   - Un recordatorio vencido de Ana aparece en sus Avisos.
   - Cuando Luis se une con la invitación de Ana, Ana (Administradora) ve "Luis se unió a la familia" y Luis no.
   - Un Miembro no ve la preferencia "Familia".
   - Tocar un aviso abre el evento o la lista.
   - "Marcar todo como leído" funciona.

   Commit propio.
9. **Documentación.** Agregar "Notificaciones (SPEC 05)" en `docs/fase-3.md` y los pasos de configuración de kasa-dev en `docs/fase-2.md`. Commit propio.

## Criterios de aceptación

- [x] Un recordatorio cuyo momento llega se convierte en un aviso para su dueño, se manda por push a sus teléfonos y queda `enviado`.
- [x] Un recordatorio anual, después de enviarse, queda programado para el año siguiente.
- [x] Al mover un evento, cambia el `enviar_en` de los recordatorios de todas las personas que lo tienen, no solo el de quien lo editó.
- [x] Un recordatorio de todo el día "1 día antes" se envía a las 9:00 de la zona horaria de la familia del día anterior.
- [x] Agregar un artículo a una lista familiar crea un aviso para cada integrante menos quien lo agregó. Tres artículos de la misma persona en 10 minutos dan un solo aviso.
- [x] Agregar a una lista personal no crea avisos.
- [x] Cuando alguien entra a la familia, cada Administrador recibe "<nombre> se unió a la familia", que abre Mi familia. Quien entra y los Miembros no lo reciben.
- [x] Con "Listas" apagado, esa persona no recibe push de listas y sí de recordatorios (criterio de RF-45).
- [x] Un token que Expo reporta como `DeviceNotRegistered` se borra de `dispositivo_push`.
- [x] La función rechaza llamadas sin la llave secreta.
- [x] En el teléfono (Android, APK de prueba), el permiso se pide después de guardar un evento con "Avísame" (cambió en la SPEC 06) y no al abrir la app. Un aviso llega con la app cerrada y aparece en Perfil → Avisos. (Probado el 2026-12-18: llegó "Cita" por push, con Expo en `entregado`.)
- [x] Perfil → Avisos muestra las preferencias y los avisos recientes en web y móvil. Lo no leído se distingue también por texto, y todo lo tocable mide al menos 44 × 44. (Web, en la e2e. Móvil, revisado en el código; falta probarlo en el teléfono.)
- [x] El formulario de evento ya no dice "los avisos en el teléfono llegan pronto".
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, la prueba de la función y todos los `*.e2e.mjs` pasan en CI, y el bundle de Android se genera.
- [x] `tipos.generados.ts` coincide con el esquema (CI lo compara).

## Lo que hace el dueño (no lo puede hacer Claude)

1. **Firebase para Android**: crear el proyecto, descargar la llave de cuenta de servicio de FCM V1 y subirla a EAS (Credentials del proyecto en expo.dev). Sin esto, el push no llega a Android.
2. ~~**`projectId` de EAS**~~: ya no hace falta. `app-de-prueba.yml` corre `eas init --force`, que lo escribe al compilar.
3. **kasa-dev**:
   - crear en Vault `project_url` y `avisos_llave`. Al implementar, `avisos_llave` es una cadena aleatoria que también se guarda como secreto `AVISOS_LLAVE` de la función: así no depende del sistema nuevo de llaves de Supabase. En local y en CI la función acepta la llave de servicio. Los pasos están en `docs/fase-2.md`, "Avisos en kasa-dev";
   - opcionalmente, el secreto `EXPO_ACCESS_TOKEN` de la función, si se activa la seguridad reforzada de Expo Push.
4. **Compilar un APK nuevo** (`app-de-prueba.yml`), porque `expo-notifications` es código nativo. En Expo Go no hay push en Android.
5. **iOS**: cuando exista la cuenta de Apple Developer, generar la llave de APNs con `eas credentials`. No bloquea esta spec.

## Decisiones

- **Sí:** el `aviso` es a la vez la bandeja y la cola de envío. Un solo lugar para "qué le avisamos a quién", que sirve también para el portal, donde no hay push.
- **Sí:** `pg_cron` cada minuto llama a una Edge Function, como dice el ADR-001 y la guía de Supabase. La lógica de envío queda en TypeScript y se prueba contra un Expo simulado.
- **Sí:** juntar en 10 minutos los avisos de la misma persona en la misma lista. "Luis agregó 3 cosas a Súper" en lugar de tres avisos.
- **Sí:** los recordatorios de todo el día se calculan con la zona de la familia en la base. RF-44 habla de "9:00 hora de la familia", y la base no conoce la zona del teléfono de cada quien.
- **Sí:** pedir permiso de notificaciones en contexto (al elegir "Avísame" o prender un aviso) y no al abrir la app. Si alguien lo niega de entrada, es difícil recuperarlo.
- **Sí:** un recordatorio atrasado más de 1 hora no se manda por push. Queda en la bandeja.
- **No:** Web Push en esta spec. Necesita su propio servicio y llaves, y la familia usa el teléfono para los avisos. En el portal se ven la bandeja y las preferencias. *(Decidido por el usuario el 2026-12-18.)*
- **No:** avisos de pagos y liquidaciones. Los agrega Finanzas sobre esta misma función.
- **Sí:** el aviso "Ana se unió a la familia" para los Administradores, como tercer tipo, "Familia", con su preferencia. *(Decidido por el usuario el 2026-12-18.)*

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Las credenciales de FCM o el `projectId` no están listos y el push no llega | Todo lo demás (bandeja, preferencias, cola) funciona sin push. La prueba en el teléfono se hace cuando el dueño suba la llave. |
| `pg_cron` llama dos veces a la vez y un aviso sale doble | La función toma los pendientes con `for update skip locked` (vía RPC privada) y marca `enviado_en` en la misma transacción. |
| Tokens muertos que se acumulan | Se leen los recibos y se borra lo que Expo reporta como `DeviceNotRegistered`. |
| Avisos de listas demasiado frecuentes | Se juntan en 10 minutos y se pueden apagar con "Listas". |
| La hora de todo el día no coincide entre el formulario (zona del teléfono) y la base (zona de la familia) | El disparador recalcula con la zona de la familia al guardar. El formulario muestra el mismo cálculo y la prueba cubre una zona distinta. |
| `pg_cron` y Vault no están en la base de las pruebas de CI | La migración crea el trabajo solo si existen las extensiones. La e2e llama a la función directamente. |

## Lo que **no** entra en esta spec

- Pagos por vencer y liquidaciones (Finanzas).
- Web Push.
- Avisos de notas y de eventos nuevos.
- Recordatorios para participantes.
- Prueba en un iPhone.

Cada uno, si llega, va en su propia spec.
