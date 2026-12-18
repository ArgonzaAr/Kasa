# Fase 2: base técnica

Duración estimada: 2 a 3 semanas. Entrega: una persona crea su cuenta, crea su familia e invita a otra que se une.

## Hitos

1. **Cimientos** (este PR): monorepo, tokens claro y oscuro, esquema completo con migraciones, seguridad por fila según la matriz de permisos, pruebas de permisos e integración continua.
2. **Acceso**: crear cuenta (P02), verificar correo, iniciar sesión (P03), recuperar contraseña, cerrar sesión; en móvil y web. Requiere el proyecto de Supabase de desarrollo.
3. **Familia**: crear familia, invitar y unirse con código o enlace (P07 incluida), crear la cuenta del Menor (Edge Function), Mi familia y roles, editar mi perfil con foto y color.
4. **Cierre**: flujos 1, 2 y 7 de la especificación probados de punta a punta, build de desarrollo para el teléfono y portal publicado en un ambiente de prueba.

## Notas de implementación del hito 1

Decisiones tomadas al pasar el diagrama entidad-relación a migraciones. Ninguna cambia una regla aprobada.

- **24 tablas** en lugar de 21: se agregan `intento_invitacion` (límite de 10 intentos fallidos por hora, ADR-004), `aviso` y `preferencia_aviso` (la especificación los pide; el diagrama no los tenía).
- **Perfil en `usuario`, no en `membresia`**: color, foto y cumpleaños viven en `usuario`, como dice ADR-007. La especificación los ponía en membresía.
- **`usuario` no guarda el correo**: ya está en `auth.users` y así el correo interno del Menor nunca llega a la familia.
- **Lo Personal no lleva `familia_id`**: notas, listas y eventos personales tienen `familia_id` vacío, de modo que siguen a su dueño si sale de la familia (RN-15). Una restricción lo garantiza.
- **Recordatorios con dueño** (`recordatorio.usuario_id`): son "recordatorios propios" según la matriz.
- **Transferencias entre cuentas**: dos movimientos (`transferencia_salida` y `transferencia_entrada`) que comparten `transferencia_id`.
- **Columnas protegidas**: `articulo_lista.gasto_id`, `membresia.rol` y todo lo de `invitacion` no se escriben directo; solo con funciones rpc. Así un artículo se cobra una sola vez (RN-17) y nadie se cambia el rol.
- **Integridad entre familias**: un disparador impide que un gasto, división, liquidación, asignación o participante apunte a personas, categorías o cuentas de otra familia.
- **Siempre un Administrador**: disparador diferido, para que en una misma operación se pueda nombrar a otro y luego cambiar el propio rol (RN-02).
- **Modo oscuro**: la especificación dejó por definir dos tonos; quedaron `marcaPresionada` #0F559C y `azulClaro` #16304D. Una prueba verifica contraste AA de todos los pares de texto en ambos modos.
- **Cumpleaños de perfil**: se calcularán desde `usuario.fecha_nacimiento` en el hito 3 de la Fase 3, sin crear eventos duplicados.
- **Pendiente para la Fase 4**: función `guardar_gasto` (gasto y divisiones en una transacción), vistas de saldos y registro de compra como gasto.

## Notas de implementación del hito 2 (acceso)

- **Pantallas** en móvil (`apps/movil/src/app/(acceso)`) y web (`apps/web/src/app/(acceso)`): crear cuenta (P02), revisa tu correo, confirmado, entrar (P03), recuperar y nueva contraseña. Validaciones y mensajes de error en español viven en `packages/compartido/src/dominio/acceso.ts`.
- **Entrar con usuario**: si lo escrito no tiene arroba se arma el correo interno del Menor (ADR-003), así el Menor ya puede entrar cuando el hito 3 cree su cuenta.
- **Ligas de correo con PKCE**: la liga trae un código de un solo uso que la pantalla `confirmado` o `nueva-contrasena` canjea por la sesión. En el teléfono regresa con `kasa://`; en web, a la misma dirección del portal.
- **Correos en español**: plantillas en `supabase/templates`. La liga de recuperación vence en 1 hora (`otp_expiry`).
- **Llaves**: la URL y la llave publicable de kasa-dev están en `apps/*/.env.development` y `.env.production`; son públicas por diseño. Para trabajar contra la base local se crea `apps/web/.env.local` (no se sube).
- **Despliegue de la base**: `.github/workflows/desplegar-base.yml` aplica las migraciones en kasa-dev al fusionar en `main`. Necesita los secretos `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD`. Las 5 migraciones se aplicaron el 9 de diciembre de 2026.
- **Auth en kasa-dev se configura en el panel**, no con `config push`: `config.jsonc` describe el ambiente local, y en el plan gratuito Supabase rechaza cambiar plantillas de correo sin SMTP propio. En Authentication > URL Configuration: Site URL `http://localhost:3000` y Redirect URLs `kasa://**`, `exp://**` y `http://localhost:3000/**` (más la dirección del portal cuando se publique).
- **Correos en español en kasa-dev**: requieren un SMTP propio (por ejemplo Resend, con plan gratuito). El correo de Supabase de fábrica además tiene un límite muy bajo de envíos por hora. Se resuelve antes de la prueba con la familia.
- **Probado** contra Supabase local: crear cuenta, no poder entrar sin confirmar, confirmar con la liga, entrar, contraseña equivocada, cerrar sesión y recuperar contraseña.
- **Correo que ya tiene cuenta**: con "Confirm email" activo, Supabase no revela que el correo ya está registrado: `signUp` responde sin error con un usuario ofuscado (`identities` vacío) y no manda correo. Crear cuenta lo reconoce (también los errores `user_already_exists` y `email_exists`) y muestra "Ya existe una cuenta con ese correo" con accesos a Iniciar sesión y Recuperar contraseña, en lugar de mandar a "Revisa tu correo". El dueño aceptó que este aviso revela si un correo tiene cuenta. Un correo registrado sin confirmar sí sigue a "Revisa tu correo": Supabase le reenvía la liga y ahí está "Reenviar correo". La lógica es `interpretarRegistro` y `registrarCuenta` en `packages/compartido/src/dominio/acceso.ts`.
- **Crear cuenta nunca se queda cargando**: si la petición lanza una excepción o no responde en 20 segundos (`SEGUNDOS_ESPERA_REGISTRO`), el botón deja de cargar y aparece un error para reintentar sin perder lo escrito.
- **Pendiente**: proteger páginas en el servidor del portal (por ahora se revisa la sesión en el navegador) y entrar con Google o Apple (RF-03, Debería).

## Notas de implementación del hito 3 (familia)

- **Pantallas** en móvil y web: empezar (crear o unirme), crear familia (P04), unirme con código (P05), Mi familia (P06), invitar (P07), agregar a un Menor (P08), contraseña del Menor y editar mi perfil (P09). Las funciones de datos compartidas están en `packages/compartido/src/datos/familia.ts`.
- **Enlace de invitación** `/i/CÓDIGO`: en web es una redirección a `/unirme?codigo=`; en el teléfono abre la misma pantalla con `kasa://i/CÓDIGO`. El enlace que se comparte desde web y móvil apunta al portal (`URL_PORTAL` en `packages/compartido/src/dominio/invitacion.ts`), el único lugar que hay que cambiar cuando haya dominio propio.
- **Cuentas de Menor** con la función `supabase/functions/menores` (ADR-003): solo un Administrador de la familia puede crear la cuenta (usuario y contraseña, correo interno `@menores.kasa.app`), cambiarle la contraseña o eliminarla. La función revisa la sesión por sí misma, por eso se despliega con `--no-verify-jwt`. Se despliega a kasa-dev junto con las migraciones al fusionar en `main`.
- **Bajas (RN-15)**: al quitar a alguien o eliminar su cuenta, lo que agregó a la familia se queda con su nombre. La tabla `integrante_historico` guarda nombre y rol de quien salió, y al borrar una cuenta se borra lo personal y el perfil queda en blanco con `dado_de_baja_en`.
- **Siempre un Administrador**: la base no deja que el último Administrador deje de serlo mientras haya más integrantes. La última persona sí puede salir; la familia queda vacía.
- **Fotos**: se recortan al centro a 512 × 512 en JPEG antes de subirlas al bucket privado `avatares`, y se muestran con un enlace firmado de una hora.
- **Pruebas**: `supabase/tests/database/03_bajas.test.sql` (pgTAP), `supabase/tests/funciones/menores.mjs` (14 revisiones de la función) y `apps/web/pruebas/familia.e2e.mjs` (22 pasos en el portal con Playwright: crear familia, invitar, códigos inválido y usado, unirse por enlace, cambiar rol, cuenta de Menor, perfil con foto, quitar y salir). Los dos últimos corren contra Supabase local con `pnpm dev` del portal y `apps/web/.env.local` apuntando a la base local.

## Prueba en un teléfono (hito 4)

- Expo Go de las tiendas todavía no corre SDK 58, así que la prueba se hace con una compilación propia (EAS Build, plan gratuito de Expo).
- **Android**: el flujo `.github/workflows/app-de-prueba.yml` (se corre a mano en Actions) manda a compilar un APK con el perfil `prueba` de `apps/movil/eas.json`. Necesita el secreto `EXPO_TOKEN`. El APK apunta a kasa-dev.
- **iPhone**: instalar una compilación propia requiere la membresía de Apple Developer (99 USD al año). Mientras tanto, el portal web se puede probar en Safari.
- **Portal de prueba**: https://kasa-nine-delta.vercel.app/ (Vercel, se publica desde `main` con Root Directory `apps/web`). Los enlaces de invitación usan esta dirección.

## Flujos 1, 2 y 7 probados de punta a punta (hito 4)

- **Dónde corren**: trabajo "Flujos de punta a punta" de `.github/workflows/ci.yml`, en cada pull request. Levanta Supabase local (base, Auth, buzón Mailpit, Storage y la función `menores`), construye el portal contra esa base y corre `apps/web/pruebas/familia.e2e.mjs` con Playwright y luego `supabase/tests/funciones/menores.mjs`. No usa secretos ni toca kasa-dev: la prueba se niega a correr con direcciones que no sean locales, el navegador aborta cualquier llamada a `*.supabase.co` y el build revisa que no lleve la dirección de kasa-dev. El resumen de cada corrida queda en la pestaña Summary del trabajo.
- **Flujo 1**: crear cuenta en el portal, no poder entrar sin confirmar, abrir la liga del correo (desde el buzón local), intentar crear otra cuenta con ese correo ya confirmado (avisa que ya existe y ofrece Iniciar sesión y Recuperar contraseña), crear familia, código de invitación que vence a las 24 horas, unirse con el enlace `/i/`, código inexistente, código ya usado por otra persona y código vencido.
- **Flujo 2**: crear la cuenta de un Menor con usuario y contraseña (usuario inválido, color libre por omisión), entrar con el usuario, contraseña equivocada, vista reducida del Menor, y que aunque abra las direcciones no pueda invitar ni crear cuentas; cambiar su contraseña.
- **Flujo 7**: hacer Administrador a un Miembro y regresarlo (lo ve al recargar), la única Administradora no puede dejar de serlo, elegir color propio, ver que un color ya lo usa alguien y repetirlo; con el mismo color, los avatares se distinguen por la inicial (RN-18; con foto se muestra la foto, como dice ADR-007).
- **Fallos conocidos**: se marcan con `falloConocido` en la prueba; no tumban el trabajo pero salen como advertencia en el PR y en el resumen. Hoy no hay ninguno. El que se encontró (Editar mi perfil leía el perfil dos veces al abrir y, si la segunda lectura tardaba, pisaba el nombre o el color ya cambiados) se corrigió en web y móvil, y quedó como prueba de regresión.
- **Sin cubrir aquí**: la app móvil (estos flujos solo se prueban en el portal) y el reenvío del correo de confirmación.

## Avisos en kasa-dev (SPEC 05)

La función `avisos` se despliega sola con `desplegar-base.yml`, y la migración `20261218000001_avisos.sql` deja programado `pg_cron` cada minuto. Para que de verdad corra y el push llegue, en kasa-dev se hace una sola vez a mano:

1. **Llave de la función.** Inventa una cadena larga y aleatoria (por ejemplo, `openssl rand -hex 32`) y guárdala en dos lugares:
   - en Vault (SQL Editor): `select vault.create_secret('<la cadena>', 'avisos_llave');`
   - como secreto de la función: `npx supabase secrets set AVISOS_LLAVE=<la cadena> --project-ref zuxebkqpwohnqhqomkyt`
2. **Dirección del proyecto en Vault**: `select vault.create_secret('https://zuxebkqpwohnqhqomkyt.supabase.co', 'project_url');`. Sin estos dos secretos, `privado.llamar_avisos()` no hace nada: los avisos se acumulan en la bandeja, pero no salen por push.
3. **Firebase (Android).** Crea un proyecto en Firebase, descarga la llave de la cuenta de servicio de FCM V1 y súbela en expo.dev, en el proyecto `kasa` > Credentials > Android > FCM V1 service account key.
4. **APK nuevo.** Corre `app-de-prueba.yml`, porque `expo-notifications` es código nativo. El `projectId` de EAS lo pone `eas init` al compilar. En Expo Go de Android no hay push.
5. **Opcional.** Si activas la seguridad reforzada de Expo Push (expo.dev > Access tokens), guarda el token: `npx supabase secrets set EXPO_ACCESS_TOKEN=<token> --project-ref zuxebkqpwohnqhqomkyt`.
6. **iOS.** Necesita la cuenta de Apple Developer de pago para la llave de APNs (`eas credentials`). El código ya está listo.

Para revisar que corre: `select * from cron.job_run_details where jobid = (select jobid from cron.job where jobname = 'avisos') order by start_time desc limit 5;` y las bitácoras de la función en el panel (Edge Functions > avisos > Logs).

