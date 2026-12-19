# SPEC 06 — Guardar un evento con "Avísame" sin esperar minutos

> **Estado:** Aprobado (pedido directo del dueño el 2026-12-18, después del diagnóstico en el teléfono)
> **Depende de:** PR #22 (`google-services.json`), para que el APK de prueba tenga Firebase
> **Fecha:** 2026-12-18
> **Objetivo:** Que guardar un evento en el teléfono, con o sin "Avísame", tarde segundos y no minutos, y que si la red falla la app lo diga en lugar de quedarse cargando.

## Por qué existe esta spec

En la prueba con un Android con datos móviles, tras la SPEC 05:

- Los eventos **sin** "Avísame" se guardaron enseguida ("Contraseña" y "Palomitas", 17:34 a 17:37).
- El evento **"Revisión", con "Avísame: 10 minutos antes"**, se quedó cargando. Se tocó Guardar a las 17:39 y llegó a la base a las **17:42:14**, unos 3 minutos después, con su recordatorio. La base no fue la lenta: la petición tardó en salir del teléfono.
- Al borrar la caché de la app mejoró, pero siguió tardando con "Avísame".
- Lo demás de la SPEC 05 sí funciona. El aviso "Cita" llegó por push al teléfono y Expo lo reportó como `entregado`.

**Causa probable**, deducida del código y del diagnóstico, sin comprobarse todavía en un teléfono:

1. Al elegir una opción de "Avísame", `EditorEvento` (móvil) llama en ese momento a `activarAvisos()`. Eso revisa el permiso, pide el token a Expo y Firebase y lo registra en la base. Al mismo tiempo, `useAvisosDelTelefono` también registra el teléfono cada vez que la app vuelve a primer plano. Todo esto compite con el guardado.
2. Las peticiones a Supabase **no tienen tiempo máximo**. En Android, una conexión que quedó muerta en la red móvil hace esperar a la petición hasta que el sistema se rinde, unos 2 o 3 minutos. Luego reintenta por una conexión nueva y entonces llega.
3. Guardar con "Avísame" son **tres viajes seguidos** a la base: crear el evento, intentar actualizar el recordatorio y crearlo. Cada viaje es otra oportunidad de toparse con una conexión mala.

## Alcance

**Dentro:**

- **Nada de notificaciones mientras se llena el formulario.** El permiso y el registro del teléfono se piden justo después de guardar un evento con aviso, ya de regreso en el calendario y sin esperar. El registro del teléfono se hace de uno en uno: si ya hay uno en curso, se reutiliza.
- **Tiempo máximo por petición** (20 segundos) en los dos clientes (web y móvil), mediante `crearCliente`. Si se pasa:
  - Las lecturas (`GET`) y el guardado de un evento (que no se duplica, ver abajo) se reintentan una vez por una conexión nueva.
  - Lo demás falla con un error claro ("No hubo respuesta. Revisa tu conexión y vuelve a intentarlo") y el formulario conserva lo escrito.
  - Las subidas a Storage (foto de perfil) no llevan límite, porque pueden tardar con mala señal.
- **Guardar un evento en un solo viaje**, con la RPC nueva `guardar_evento`. Crea o edita el evento y crea, cambia o quita mi recordatorio, todo en una transacción. El momento del aviso lo calcula la base con la misma regla del disparador de la SPEC 05: todo el día a las 9:00 de la zona de la familia, y los anuales en su próxima vez.
- **El id del evento lo genera la app.** Así, reintentar el guardado no crea un evento doble.
- `crearEvento` y `editarEvento` (en `datos/calendario.ts`) conservan sus firmas y usan la RPC. Web y móvil no cambian sus pantallas, salvo dónde se pide el permiso.

**Fuera:**

- Medir y optimizar la recarga del calendario después de guardar.
- Modo sin conexión (guardar en cola y subir después).
- Tiempo máximo en Realtime, que usa WebSocket y no `fetch`.

## Modelo de datos

**Una migración nueva**, `2026121800000x_guardar_evento.sql`:

- **Un recordatorio por persona y evento.** Antes se borran los duplicados, conservando el que avisa antes. Luego se crea un índice único `recordatorio (usuario_id, evento_id) where evento_id is not null`.
- **`public.guardar_evento(p_id uuid, p_familia uuid, p_titulo text, p_tipo tipo_evento, p_inicio timestamptz, p_fin timestamptz, p_todo_el_dia boolean, p_regla text, p_visibilidad visibilidad, p_anticipacion interval) returns jsonb`**:
  - `security invoker`: las políticas RLS de `evento` y `recordatorio` aplican igual que hoy.
  - Si el evento existe y lo veo, lo actualiza. Si no existe, lo crea con ese id; así "si alguien lo borró, guardar lo crea de nuevo" sigue funcionando.
  - Si existe pero no lo puedo editar, falla con `42501` y la app lo explica como hoy.
  - Si `p_anticipacion` es nulo, borra mi recordatorio. Si no, lo guarda con `insert … on conflict (usuario_id, evento_id) do update`.
  - Devuelve el evento con el color del dueño y si el recordatorio quedó guardado.
- `privado.zona_de` y `privado.momento_aviso` pasan a poder ejecutarse por `authenticated`, porque la RPC corre como quien llama. Siguen fuera de la API, ya que `privado` no se expone.
- `pnpm db:types` regenera `tipos.generados.ts`.

## Plan de implementación

1. **Migración y pgTAP** (`09_guardar_evento.test.sql`). Revisiones:
   - crear con recordatorio en un viaje;
   - repetir la misma llamada no duplica el evento ni el recordatorio;
   - editar mueve el recordatorio;
   - "Ninguno" lo borra;
   - todo el día a las 9:00 de la familia;
   - un anual queda en su próxima vez;
   - un Menor no edita el evento de otra persona;
   - nadie guarda a nombre de otra persona;
   - el índice único existe.

   Tipos regenerados. Commit propio.
2. **Tiempo máximo en `crearCliente`**: `fetchConLimite` en `packages/compartido/src/db`, con sus pruebas en vitest (vence, reintenta solo lo seguro, respeta la cancelación de quien llama y no limita Storage). Lo usan los dos clientes. Commit propio.
3. **`crearEvento` y `editarEvento` con la RPC**, un id generado en la app y el mensaje de "sin respuesta". Pruebas en `calendario.test.ts`. Commit propio.
4. **Móvil**: quitar `activarAvisos()` del selector de "Avísame". Llamarlo después de guardar en `calendario/nuevo.tsx` y `calendario/[id].tsx` si el evento lleva aviso. Hacer el registro de uno en uno en `push.ts`. Commit propio.
5. **CI y APK.** CI en verde, incluida `calendario.e2e.mjs`, que ya cubre crear, editar, el recordatorio y "Ninguno". Compilar el APK de prueba desde la rama. Commit de documentación en `docs/fase-3.md`.

## Criterios de aceptación

- [x] Guardar un evento con "Avísame" hace **un solo** viaje a la base (una llamada a `guardar_evento`).
- [x] Repetir el guardado del mismo evento, como al reintentar, no crea un evento ni un recordatorio de más.
- [x] El recordatorio queda con el mismo `enviar_en` que hoy: con hora, inicio menos antelación; todo el día, 9:00 de la familia menos antelación.
- [x] Una petición que no responde en 20 segundos se corta. Si es segura, se reintenta una vez; si no, la pantalla muestra un error y conserva lo escrito.
- [x] En el teléfono, elegir "Avísame" no pide el permiso ni registra el teléfono. Eso pasa después de guardar.
- [ ] Prueba en el teléfono con datos móviles: un evento con "Avísame" se guarda en segundos, y el aviso llega a su hora.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm db:test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI. Los tipos coinciden con el esquema.

## Decisiones

- **Sí:** limitar el tiempo en `crearCliente`, para los dos clientes. Una petición colgada sin límite es un defecto en cualquier pantalla, no solo en Calendario.
- **Sí:** reintentar automáticamente solo lo que no se duplica: lecturas y `guardar_evento`, que lleva su propio id. Reintentar un alta de nota o de artículo podría crearla dos veces.
- **No:** reintentar la renovación de la sesión. `auth-js` ya la reintenta a su manera, y repetir un `refresh_token` usado puede cerrar la sesión.
- **Sí:** `security invoker` en `guardar_evento`. Así la RLS sigue siendo la barrera y no se duplica la lógica de permisos.
- **Sí:** pedir el permiso después de guardar. Sigue siendo "en contexto", porque la persona acaba de pedir un aviso, y no compite con el guardado.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| La causa real es otra y el teléfono sigue tardando | Con el límite de 20 segundos, en el peor caso aparece un error en lugar de minutos de espera. El APK de prueba lo confirma, y si falla se diagnostica con la misma consulta del paso 8. |
| Un recordatorio duplicado de antes rompe el índice único | La migración borra los duplicados antes de crear el índice y lo prueba. |
| 20 segundos es poco para una red muy lenta | Solo afecta a peticiones que de verdad no responden. Las lecturas se reintentan solas. |
