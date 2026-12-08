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
