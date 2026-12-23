# SPEC 24 — Compilación para las tiendas

> **Estado:** Implementada (falta crear kasa-prod y las cuentas de las tiendas; pasos en `docs/lanzamiento.md`)
> **Depende de:** todas las specs de la V1 (01 a 23), probadas en un teléfono Android
> **Fecha:** 2026-12-23
> **Objetivo:** Que Kasa se compile para Google Play y App Store apuntando a una base de producción propia, sin poder salir por error hacia kasa-dev.

## Por qué existe esta spec

El plan de trabajo cierra la Fase 5 con "listo para publicar". Hasta ahora solo existía el perfil `prueba` (APK interno), que, como el portal, apunta a kasa-dev. El dueño decidió (2026-12-23) una base aparte, **kasa-prod**, y preparar Android e iOS a la vez, aunque iOS espere la cuenta de Apple Developer.

## Alcance

- Perfil `produccion` en `apps/movil/eas.json`: `.aab` para Android, distribución de tienda, `autoIncrement` con la versión remota de EAS y la URL y llave publicable de kasa-prod en `env`.
- Perfil `prueba` con kasa-dev explícito en `env`, para que no dependa de qué `.env` se cargue.
- `submit.produccion`: Android a la prueba interna de Google Play como borrador; iOS a TestFlight.
- `ios.config.usesNonExemptEncryption: false` en `app.json`.
- `app-para-tiendas.yml` (a mano): plataforma `android`, `ios` o `all` y "Mandar a la tienda".
- `desplegar-produccion.yml` (a mano, solo `main`, ambiente `produccion` de GitHub): migraciones y las funciones `menores` y `avisos` en kasa-prod.
- `docs/lanzamiento.md` con los pasos a mano.
- Fuera: el portal de producción (variables de Vercel y dominio), proteger páginas en el servidor, fichas de las tiendas y política de privacidad. Quedan anotados como pendientes en `docs/lanzamiento.md`.

## Criterios de aceptación

- [x] `app-para-tiendas.yml` se niega a compilar si el perfil `produccion` sigue con `PENDIENTE`, apunta a kasa-dev, no tiene una URL `https://<id>.supabase.co` o la llave no es `sb_publishable_…`.
- [x] `desplegar-produccion.yml` no corre al fusionar, se niega fuera de `main` y se niega si `SUPABASE_PROJECT_REF` es el de kasa-dev.
- [x] En la compilación, el `env` del perfil gana sobre `.env.production` (`@expo/env` no sobrescribe variables ya definidas).
- [x] El APK de prueba sigue apuntando a kasa-dev.
- [x] CI sigue en verde: tipos y el bundle de Android.
- [ ] Primera `.aab` en la prueba interna de Google Play, contra kasa-prod (necesita la cuenta de Google Play y kasa-prod).
- [ ] Primera compilación de iOS en TestFlight (necesita la cuenta de Apple Developer).

## Decisiones

| Decisión | Por qué |
| --- | --- |
| URL y llave de kasa-prod en `eas.json`, no en variables de Expo | Igual que `.env.development` y `.env.production`: la llave publicable es pública por diseño y así queda revisada en un PR. |
| Los despliegues a kasa-prod son a mano | kasa-dev recibe cada fusión; producción solo lo que ya pasó por ahí. |
| Mismo paquete `app.kasa.movil` para la prueba y la tienda | Reutiliza la llave de FCM y el proyecto de EAS. El APK de prueba y la app de la tienda no conviven en el mismo teléfono. |

## Riesgos

| Riesgo | Qué se hace |
| --- | --- |
| Que la app de las tiendas salga hacia kasa-dev | El flujo revisa el perfil antes de compilar. |
| El portal sigue en kasa-dev y las invitaciones abren el portal | Pendiente antes de publicar (`docs/lanzamiento.md`). |
| Google no deja subir la primera `.aab` por API | La primera se sube a mano en Play Console. |
