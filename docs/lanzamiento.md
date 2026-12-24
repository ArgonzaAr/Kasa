# Lanzamiento: compilación para las tiendas

La app de las tiendas apunta a **kasa-prod**, un proyecto de Supabase aparte de kasa-dev, para que los datos de la familia no se mezclen con los de las pruebas. Plan en `specs/24-compilacion-para-tiendas.md`.

| Pieza | Dónde | Qué hace |
| --- | --- | --- |
| Perfil `produccion` | `apps/movil/eas.json` | Android en `.aab`, iOS para la tienda, número de compilación que sube solo (`autoIncrement`) y la URL y llave de kasa-prod en `env` |
| Perfil `prueba` | `apps/movil/eas.json` | El APK de siempre; ahora dice en `env` que va a kasa-dev |
| Perfil `prueba-produccion` | `apps/movil/eas.json` | La app de las tiendas (kasa-prod) en APK, para instalarla directo en un Android. Se elige con "A qué base apunta: kasa-prod" en `app-de-prueba.yml`; con "Dónde compilar: github" se compila en GitHub (`eas build --local`) sin gastar las compilaciones gratis de Expo y el APK queda en Artifacts. Reemplaza al APK de kasa-dev en el teléfono (mismo paquete) |
| `app-para-tiendas.yml` | Actions, a mano | Compila Android, iOS o las dos; se niega si el perfil sigue en `PENDIENTE`, si apunta a kasa-dev o si la llave no es la publicable. Con "Mandar a la tienda" la sube al terminar |
| `desplegar-produccion.yml` | Actions, a mano | Migraciones y las funciones `menores` y `avisos` en kasa-prod. Solo desde `main` y nunca sola al fusionar |
| `ios.config.usesNonExemptEncryption: false` | `apps/movil/app.json` | Contesta una sola vez la pregunta de cifrado de Apple (Kasa solo usa HTTPS del sistema) |

Lo que gana en la compilación es el `env` del perfil de `eas.json`: `@expo/env` no sobrescribe una variable que ya existe, así que `.env.production` (kasa-dev) ya no decide a qué base va la app de las tiendas.

## Pasos a mano, una sola vez

### 1. Crear kasa-prod

Hecho el 2026-12-23: `froywfkvajljaxsnqiji` (https://froywfkvajljaxsnqiji.supabase.co), ya en `eas.json` y en el ambiente `produccion` de GitHub.

1. En el panel de Supabase, **New project** con el nombre `kasa-prod`, en la misma organización y región que kasa-dev. Guarda la contraseña de la base.
2. En Settings > API Keys copia la **URL** y la **llave publicable** (`sb_publishable_…`, nunca la secreta) y ponlas en `build.produccion.env` de `apps/movil/eas.json`, en un PR.
3. En GitHub, Settings > Environments > **New environment** `produccion`, con la variable `SUPABASE_PROJECT_REF` (el id del proyecto, lo que va antes de `.supabase.co`) y el secreto `SUPABASE_DB_PASSWORD`. Ahí mismo puedes activar **Required reviewers** para aprobar cada despliegue.
4. Corre **Desplegar base de datos (producción)** desde Actions sobre `main`.

### 2. Auth, avisos y correos de kasa-prod

Igual que kasa-dev (`docs/fase-2.md`), en el panel:

- **URL Configuration**: Site URL = la dirección del portal y Redirect URLs `kasa://**` y `<portal>/**`. Sin `exp://**` ni `localhost`: son solo de desarrollo.
- **Plantillas de correo** en español (`supabase/templates`) y un **SMTP propio** (por ejemplo, Resend). Sin él, Supabase manda pocos correos por hora y no deja cambiar las plantillas.
- **Avisos**: la llave `avisos_llave` y `project_url` en Vault y `AVISOS_LLAVE` como secreto de la función, con el id de kasa-prod ("Avisos en kasa-dev", pasos 1 y 2).

### 3. Google Play (25 USD, un solo pago)

1. Crea la cuenta de desarrollador y la app **Kasa** con el paquete `app.kasa.movil`.
2. Corre **App para las tiendas** con `android` y sin "Mandar a la tienda". La **primera** `.aab` se sube a mano en Play Console (Prueba interna): Google no deja que una herramienta suba la primera.
3. Para las siguientes, crea una cuenta de servicio de Google Cloud con acceso a Play Console y sube su llave en expo.dev > proyecto `kasa` > Credentials > Android > Google Service Account. Desde ahí, "Mandar a la tienda" deja cada compilación como borrador en la prueba interna.
4. Los avisos push usan la misma llave de FCM que el APK de prueba (mismo paquete), ya subida en expo.dev.

### 4. App Store (99 USD al año)

1. Inscríbete en Apple Developer y crea la app en App Store Connect con el identificador `app.kasa.movil`.
2. Una sola vez, en tu Mac: `cd apps/movil && npx eas-cli@latest credentials -p ios`. Entra con tu cuenta de Apple y deja que EAS cree el certificado de distribución, el perfil y la **llave de APNs** (los avisos push en iPhone). Agrega también una **llave de la API de App Store Connect** para que CI pueda subir a TestFlight sin pedirte la cuenta.
3. Corre **App para las tiendas** con `ios` (o `all`) y "Mandar a la tienda": llega a TestFlight.

## Pendiente antes de publicar

- **El portal sigue en kasa-dev.** Los enlaces de invitación (`URL_PORTAL`) abren el portal, así que una invitación hecha en la app de las tiendas no se encontraría ahí. Antes de publicar, el portal de producción necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_KEY` de kasa-prod en las variables de Vercel (ganan sobre `.env.production`) y, de preferencia, un dominio propio.
- **Proteger las páginas del portal en el servidor** (`docs/fase-2.md`).
- **Fichas de las tiendas**: capturas, descripción, política de privacidad (las dos tiendas la piden) y la clasificación por edad. Kasa tiene cuentas de Menores desde unos 12 años, así que el formulario de Google sobre público infantil y la declaración de datos de Apple se contestan con eso en mente.
- **Plan de kasa-prod**: en el plan gratuito Supabase pausa un proyecto sin actividad después de una semana. Para la familia de diario es poco probable, pero conviene revisarlo antes de abrir Kasa a otras familias.
