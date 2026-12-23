# SPEC 21 — Rediseño 8: Perfil, familia y acceso

> **Estado:** Implementada (criterios del portal cubiertos en CI y probada en un teléfono Android el 2026-12-23; plan en la SPEC 14)
> **Depende de:** SPEC 14 a 20
> **Fecha:** 2026-12-22
> **Objetivo:** Que Familia y ajustes (portal), Perfil (teléfono), Mi familia, la portada y Entrar se vean como en el prototipo, sin cambiar lo que aprobaron las SPEC de acceso, familia y Menor.

## Alcance

**Dentro:**

- **Familia y ajustes (portal)**, en tres secciones lado a lado: **Integrantes** (cada uno con su foto o inicial, su nombre, "Se unió el 4 de diciembre" y su rol en una etiqueta; Mi familia, y para quien puede, Invitar a alguien y Agregar a un Menor, con "Las invitaciones vencen en 24 horas y sirven para una sola persona."), **Mi perfil** (fondo superficie: foto, nombre, rol y Editar mi perfil) y **Ajustes** (Avisos, Modo oscuro "Como el equipo" y Cerrar sesión). Sigue "Eres Administrador." debajo del encabezado.
- **Perfil (teléfono)**: arriba, una tarjeta con la foto grande, el nombre, el rol y Editar mi perfil; debajo, una lista con Mi familia ("4 integrantes, roles e invitaciones"), Invitar a alguien (si puede), Avisos y Modo oscuro "Como el teléfono"; al final, Cerrar sesión.
- **Mi familia** (las dos apps): cada integrante con su rol y "Se unió el…"; debajo, la nota "Los menores (desde unos 12 años) usan agenda, listas y recordatorios. En dinero solo ven lo suyo." para quien puede agregar menores.
- **Portada**: el logotipo grande, "Lo de la casa, entre todos: la agenda, las listas, las notas y el dinero.", **Crear mi familia** (crea la cuenta, como antes) y **Ya tengo cuenta**.
- **Entrar**: "Qué gusto verte" y "Entra con tu correo o con tu usuario si tu cuenta es de menor."; los campos y los mensajes no cambian.
- **Paridad** web y móvil; e2e ajustadas.

**Fuera:** entrar con Google o Apple y "Eliminar mi cuenta" (no existen todavía), los atajos "Para probar el prototipo" y editar el perfil dentro de la misma tarjeta (sigue en Editar mi perfil).

## Modelo de datos

Sin migraciones. En `packages/compartido/dominio/roles.ts`: `textoSeUnio(desde)` y `textoMiFamilia(integrantes, rol)`.

## Criterios de aceptación

- [x] En Familia y ajustes, Ana (Administradora) ve Integrantes con "Se unió el…" y el rol de cada quien, Invitar a alguien y Agregar a un Menor; Luis (Miembro) no ve Agregar a un Menor.
- [x] Perfil en el teléfono muestra la tarjeta con Editar mi perfil y la lista con Mi familia, Avisos y Modo oscuro; Sofía (Menor) no ve Invitar a alguien.
- [x] La portada dice "Lo de la casa, entre todos…" y Crear mi familia lleva a crear la cuenta.
- [x] Entrar dice "Qué gusto verte" y sigue aceptando correo o usuario de Menor.
- [x] Editar mi perfil, Mi familia, Avisos, Invitar y Cerrar sesión siguen funcionando como antes.
- [x] Todo lo tocable mide al menos 44 × 44.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, todos los `*.e2e.mjs` y el bundle de Android pasan en CI.

## Decisiones

- **"Agregar a un Menor" se queda** en lugar de "Crear cuenta para un menor": es el nombre que aprobó la spec del Menor y el de su pantalla.
- **"Crear mi familia" en la portada lleva a crear la cuenta**: sin cuenta no se puede crear una familia; después de confirmarla sigue Empezar, como hoy. "Tengo un código de invitación" no se agrega en la portada: el código se usa después de crear la cuenta (Empezar → Tengo un código) o con la liga `/i/CÓDIGO`.
- **Modo oscuro solo se informa**: la app sigue al equipo; no hay interruptor.
