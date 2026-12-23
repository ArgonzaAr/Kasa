# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Kasa es una app familiar (notas, calendario, listas y finanzas) para iOS, Android y web. Código, nombres, rutas, commits y documentos están en español; mantén esa convención.

## Comandos

Monorepo con pnpm 10 (workspaces `apps/*` y `packages/*`) y Turborepo. Node 22 (`.nvmrc`). `.npmrc` usa `node-linker=hoisted` porque Expo y React Native lo necesitan. Supabase local requiere Docker.

```bash
pnpm install
pnpm typecheck                       # turbo: web (next typegen + tsc), movil y compartido
pnpm lint                            # solo apps/web tiene lint (ESLint 10 + eslint-config-next)
pnpm test                            # vitest de packages/compartido
pnpm build                           # turbo build (en la práctica, el portal web)

pnpm --filter @kasa/web dev          # portal en http://localhost:3000
pnpm --filter @kasa/movil start      # Expo (también android / ios / web)

# Un solo test de vitest
pnpm --filter @kasa/compartido exec vitest run test/dinero.test.ts
pnpm --filter @kasa/compartido exec vitest run -t "nombre del caso"

# Base de datos (Supabase CLI 3.5.0, viene como devDependency)
pnpm db:start                        # Postgres local con las migraciones aplicadas
pnpm db:reset                        # reaplica migraciones
pnpm db:test                         # pruebas pgTAP de supabase/tests/database
pnpm supabase test db supabase/tests/database/03_bajas.test.sql   # un solo archivo pgTAP
pnpm db:types                        # regenera packages/compartido/src/db/tipos.generados.ts
```

En `apps/movil`, instala dependencias con `npx expo install <paquete>` (resuelve versiones compatibles con el SDK), no con `pnpm add`. CI valida la app móvil solo con tipos y `npx expo export --platform android`.

### Pruebas de punta a punta (portal)

`apps/web/pruebas/*.e2e.mjs` son scripts de Node con Playwright (no un test runner). Corren **solo contra Supabase local**: se niegan a arrancar si `SUPABASE_URL`, `WEB_URL` o `DB_URL` no son locales y abortan cualquier petición a `*.supabase.co`. Para correrlos a mano:

1. `supabase start` (con Mailpit en :54324 y la función `menores` servida).
2. Crear `apps/web/.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_KEY` de `supabase status` (no se sube).
3. Portal en :3000 (`pnpm --filter @kasa/web dev`, o `build` + `start` como en CI). Necesita `psql` en el PATH y Chromium de Playwright.
4. `node apps/web/pruebas/familia.e2e.mjs` (uno) o `pnpm --filter @kasa/web e2e` (todos). La función Edge se prueba con `node supabase/tests/funciones/menores.mjs`.

Variables y ayudas (`conFamilia`, `irA`, `ok`, `correr`, `falloConocido`…) están en `apps/web/pruebas/comun.mjs`. Lo que se comprueba en pantalla va como `ok(await pronto(async () => …), 'mensaje')`: la página tarda en ponerse al día después de guardar, navegar o recibir un cambio en vivo, y una comprobación instantánea falla de vez en cuando en CI. Una sección nueva agrega su propio `pruebas/<sección>.e2e.mjs`; CI corre todos sin tocar `ci.yml`.

### CI (`.github/workflows/ci.yml`)

Tres trabajos en cada PR: código (typecheck, lint, test, build web, bundle Android), base de datos (`supabase db lint`, `supabase test db` y **diff de `tipos.generados.ts` contra el esquema**: si cambias una migración, corre `pnpm db:types` y súbelo) y flujos e2e. `desplegar-base.yml` aplica migraciones y despliega la función `menores` a kasa-dev al fusionar en `main`. `app-de-prueba.yml` (manual) compila un APK con EAS, perfil `prueba` (kasa-dev). Para las tiendas, `app-para-tiendas.yml` (manual, perfil `produccion`, apunta a kasa-prod y se niega si apunta a kasa-dev) y `desplegar-produccion.yml` (manual, solo `main`, ambiente `produccion` de GitHub) para la base; pasos en `docs/lanzamiento.md`. La URL y llave de cada app móvil van en el `env` de su perfil de `eas.json`, que gana sobre `.env.production`.

## Arquitectura

```
apps/movil           Expo SDK 58, React Native 0.88, Expo Router (rutas en src/app)
apps/web             Next.js 16 App Router (src/app), alias @/ → src/
packages/compartido  @kasa/compartido: TypeScript sin compilar, lo consumen ambas apps
supabase/            migraciones, pruebas pgTAP, Edge Function menores, plantillas de correo
```

**No hay backend propio.** Ambas apps hablan directo con Supabase desde el cliente usando la llave publicable. Los permisos viven en la base de datos con RLS; la interfaz solo oculta (`permisos(rol)` en `dominio/roles.ts`), nunca es la barrera.

### `@kasa/compartido`

Se publica como `.ts` sin build (`transpilePackages` en `next.config.ts`). Subrutas exportadas en su `package.json`:

- `db`: `crearCliente()` (cliente tipado `ClienteKasa`, auth con PKCE) y los tipos generados del esquema. Nunca edites `tipos.generados.ts` a mano.
- `datos`: funciones de acceso a datos que reciben el cliente (`obtenerMiFamilia`, etc.). Las secciones nuevas agregan aquí su archivo (`datos/notas.ts`, `datos/listas.ts`) y lo exportan en `datos/index.ts`.
- `dominio`: roles, invitaciones, Menor, validaciones y mensajes de acceso en español (`acceso.ts`), `URL_PORTAL`.
- `dinero`: montos como enteros en centavos con moneda. Nunca flotantes.
- `tokens`: colores claro/oscuro, forma, CSS; una prueba verifica contraste AA.
- `navegacion`: secciones, acciones del +, íconos (también los de categorías de gasto) y el aviso "Llega pronto".

Cada app crea su cliente: web en `apps/web/src/lib/supabase.ts` (sesión en localStorage, solo en el navegador) y móvil en `apps/movil/src/datos/supabase.ts` (AsyncStorage, auto-refresh según `AppState`).

### Sesión, familia y rutas

- Web: `ProveedorCuenta` en `src/lib/cuenta.tsx` mantiene sesión, familia y rol. Móvil: `ProveedorSesion` (`src/datos/sesion.tsx`) + `ProveedorFamilia` (`src/datos/familia.tsx`). El rol se relee al recargar.
- La sesión se revisa en el cliente; todavía no hay protección de páginas en el servidor del portal.
- Grupos de rutas iguales en ambas apps: `(acceso)` (crear cuenta, entrar, recuperar, confirmado…), `(app)` (todo lo que exige sesión **y** familia; su layout redirige a Entrar o Empezar, muestra esqueleto y banner de error, y monta la navegación) y pantallas sueltas sin barra (`empezar`, `crear-familia`, `unirme`). En móvil las pestañas están en `(app)/(pestanas)`.
- Ligas de correo usan PKCE: `confirmado` y `nueva-contrasena` canjean el código. En móvil regresan con el esquema `kasa://`.
- Invitación `/i/CÓDIGO`: en web es un redirect de `next.config.ts` a `/unirme?codigo=`; en móvil es la ruta `i/[codigo]`.
- El Menor entra con usuario sin arroba; se convierte en un correo interno `@menores.kasa.app`. Sus cuentas las crea/edita/borra solo un Administrador mediante la Edge Function `supabase/functions/menores` (valida la sesión ella misma, por eso se despliega con `--no-verify-jwt`).

### Paridad móvil/web

Las dos apps replican pantallas y componentes con el mismo nombre y props (`Esqueleto`, `EstadoVacio`, `BannerError`, `Icono`, `Avatar`…), estilizados con los tokens compartidos (CSS modules en web). Al cambiar una pantalla, cámbiala en ambas. Cada sección (notas, listas, calendario, finanzas) tiene su carpeta `src/secciones/<sección>/` en cada app con un `agregar.ts` que conecta la acción del + (`{ disponible, ruta }`); el registro `src/navegacion/acciones.ts` ya los importa. Ver `docs/fase-3.md` para el reparto de archivos al trabajar secciones en paralelo.

### Base de datos

- Migraciones en `supabase/migrations` con prefijo de fecha. 24 tablas; ninguna sin RLS (una prueba lo verifica). Cada migración nueva llega con sus pruebas pgTAP en `supabase/tests/database`.
- Columnas protegidas (`membresia.rol`, `articulo_lista.gasto_id`, todo `invitacion`) solo se escriben vía funciones RPC.
- Lo Personal (notas, listas, eventos) tiene `familia_id` nulo y solo lo ve su dueño, ni el Administrador. `usuario` guarda perfil (color, foto, cumpleaños) pero no el correo (está en `auth.users`).
- Disparadores: integridad entre familias y siempre al menos un Administrador (diferido).
- Bajas: lo aportado a la familia conserva el nombre vía `integrante_historico`.
- Fotos de perfil en el bucket privado `avatares`, 512×512 JPEG, con URL firmada de una hora.
- `supabase/config.jsonc` describe solo el ambiente local. Auth de kasa-dev (URLs de redirección, SMTP, plantillas) se configura en el panel de Supabase, no con `config push`.

### Variables de entorno

- Web: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_KEY`. Móvil: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_KEY`.
- `apps/*/.env.development` y `.env.production` se versionan y apuntan a kasa-dev (llave publicable, pública por diseño). Para trabajar contra la base local usa `apps/web/.env.local` (ignorado).
- La llave de servicio nunca va en el cliente. Secretos de CI: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `EXPO_TOKEN`.
- Portal de prueba: https://kasa-nine-delta.vercel.app/ (Vercel, desde `main`, Root Directory `apps/web`).

## Reglas del proyecto

- Ramas y pull requests; nada directo a `main`.
- **Next.js 16 y Expo SDK 58 traen cambios incompatibles con lo que recuerdas.** Antes de tocar APIs, lee `apps/web/AGENTS.md` (docs en `node_modules/next/dist/docs/`) y `apps/movil/AGENTS.md` (docs versionados de Expo). No edites `ios/`/`android/` (se generan); configura en `app.json`.
- Accesibilidad: todo lo tocable mide al menos 44×44, botones de solo ícono con nombre accesible, la sección actual se marca con `aria-current="page"` / estado seleccionado y no solo con color.
- Plan y decisiones: `docs/fase-2.md`, `docs/fase-3.md`, `docs/fase-4.md` y los enlaces del `README.md` (requerimientos, ADR, especificación). Las referencias tipo RN-15, ADR-003 o P07 apuntan a esos documentos.
