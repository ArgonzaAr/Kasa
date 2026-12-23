# Kasa

App familiar para organizar la casa: notas, calendario, listas y finanzas, en iOS, Android y web.

## Estructura

| Carpeta | Qué es |
| --- | --- |
| `apps/movil` | App móvil con Expo (SDK 58, React Native 0.88) y Expo Router |
| `apps/web` | Portal web con Next.js 16 |
| `packages/compartido` | Tokens de diseño, dinero en centavos, reglas de dominio, tipos y cliente de Supabase |
| `supabase/migrations` | Esquema de la base, seguridad por fila (RLS) y funciones |
| `supabase/tests` | Pruebas pgTAP de permisos: lo que no te toca ver debe fallar |

## Requisitos

- Node 22 y pnpm 10 (`corepack enable`)
- Docker, para la base de datos local de Supabase

## Comandos

```bash
pnpm install          # dependencias de todo el monorepo
pnpm db:start         # Postgres local con las migraciones aplicadas (o pnpm supabase db start)
pnpm db:test          # pruebas de permisos (pgTAP)
pnpm db:types         # regenera los tipos de TypeScript desde el esquema
pnpm typecheck        # tipos en las tres partes
pnpm test             # pruebas del paquete compartido
pnpm --filter @kasa/web dev     # portal web en http://localhost:3000
pnpm --filter @kasa/movil start # app móvil con Expo
```

## Reglas del proyecto

- Los permisos viven en la base de datos (RLS). La interfaz solo oculta; nunca es la barrera.
- Ninguna tabla sin RLS: una prueba lo verifica en cada cambio.
- Todo monto es un entero en centavos con su moneda. Nunca flotantes.
- Lo Personal solo lo ve su dueño, ni el Administrador.
- Cada migración nueva llega con sus pruebas de permisos.
- Ramas y pull requests; nada directo a `main`.

## Documentos

- Plan de trabajo: https://claude.ai/artifact/SsFpJaR1ai352Ta3SQfNYd
- Requerimientos y UML (Fase 0): https://claude.ai/artifact/9CiuZA4WboUHSh1z9LFqUU
- Decisiones de arquitectura (ADR): https://claude.ai/artifact/QTyz1XP3dvC9MWy1ou8xtp
- Especificación para desarrollo (Fase 1): https://claude.ai/artifact/NJ9o94aFmSrx6oiEv5apzG
- Plan de la Fase 2 y notas de implementación: [docs/fase-2.md](docs/fase-2.md)
- Fase 3, navegación y cómo trabajar las secciones en paralelo: [docs/fase-3.md](docs/fase-3.md)
- Fase 4, finanzas: [docs/fase-4.md](docs/fase-4.md)
- Fase 5, rediseño según el prototipo: [docs/fase-5.md](docs/fase-5.md)
- Lanzamiento, compilación para las tiendas y kasa-prod: [docs/lanzamiento.md](docs/lanzamiento.md)
