-- Pruebas de familia, invitaciones y roles (RF-04 a RF-07, RN-01 a RN-04, ADR-004).
-- Cada prueba corre en una transacción que se deshace al final.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

-- Personas de prueba ---------------------------------------------------------
-- ana: crea la familia A | luis: se une a A | beto: crea la familia B
-- nuevo: sin familia | sinver: correo sin verificar
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',    now(), '{"nombre":"Ana"}',  'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx',   now(), '{"nombre":"Luis"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx',   now(), '{"nombre":"Beto"}', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'nuevo@prueba.mx',  now(), '{}',                'authenticated', 'authenticated'),
  ('66666666-6666-6666-6666-666666666666', 'sinver@prueba.mx', null,  '{}',                'authenticated', 'authenticated');

select is((select nombre from public.usuario where id = '11111111-1111-1111-1111-111111111111'), 'Ana',
  'Al registrarse se crea el perfil con su nombre');

-- Sin correo verificado no se crea familia (RF-01) ----------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"66666666-6666-6666-6666-666666666666","role":"authenticated"}';
select throws_ok($$ select public.crear_familia('Familia Sin Verificar') $$, '42501', null,
  'Sin correo verificado no se puede crear una familia');

-- Ana crea la familia A (RF-04, RF-18, RF-27) -----------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select set_config('prueba.familia_a', public.crear_familia('Familia Argonza Rangel')::text, true) $$,
  'Ana crea "Familia Argonza Rangel"');
select is(public.mi_rol(current_setting('prueba.familia_a')::uuid), 'administrador'::public.rol,
  'Quien crea la familia queda como Administrador (RN-01)');
select is((select count(*)::int from public.lista where familia_id = current_setting('prueba.familia_a')::uuid), 3,
  'La familia nueva tiene sus 3 listas iniciales');
select results_eq(
  $$ select tipo::text from public.lista where familia_id = current_setting('prueba.familia_a')::uuid order by tipo $$,
  $$ values ('compras'), ('peliculas'), ('tareas') $$,
  'Súper es de Compras, Por hacer de Tareas y Películas de Películas');
select is((select count(*)::int from public.categoria where familia_id = current_setting('prueba.familia_a')::uuid), 6,
  'La familia nueva tiene 6 categorías');
select is((select color::text from public.usuario where id = '11111111-1111-1111-1111-111111111111'), 'azul',
  'Ana recibe el primer color libre');
select throws_ok($$ select public.crear_familia('Otra familia') $$, '23505', null,
  'Una persona no puede tener dos familias (RN-04)');

-- Beto crea la familia B
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select lives_ok($$ select set_config('prueba.familia_b', public.crear_familia('Familia Beto')::text, true) $$,
  'Beto crea otra familia');

-- Invitaciones (RF-05, RN-03, ADR-004) ------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select set_config('prueba.codigo', (select codigo from public.crear_invitacion('miembro')), true) $$,
  'Ana crea una invitación de Miembro');
select matches(current_setting('prueba.codigo'), '^[A-HJ-NP-Z2-9]{6}$',
  'El código tiene 6 caracteres sin 0, O, 1 ni I');
select ok((select vence_en between now() + interval '23 hours 59 minutes' and now() + interval '24 hours 1 minute'
           from public.invitacion where codigo = current_setting('prueba.codigo')),
  'La invitación vence a las 24 horas');
select throws_ok($$ select public.crear_invitacion('menor') $$, '22023', null,
  'El rol Menor no se invita (supuesto T7)');

-- Beto no ve las invitaciones de la familia A
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.invitacion where codigo = current_setting('prueba.codigo')), 0,
  'Otra familia no ve las invitaciones');
select is((public.aceptar_invitacion(current_setting('prueba.codigo')) ->> 'resultado'), 'ya_tienes_familia',
  'Quien ya tiene familia no puede aceptar otra invitación (RN-04)');

-- Luis no tiene familia: no puede invitar
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select throws_ok($$ select public.crear_invitacion('miembro') $$, '42501', null,
  'Sin familia no se puede invitar');
select is((public.aceptar_invitacion(lower(current_setting('prueba.codigo'))) ->> 'resultado'), 'aceptada',
  'Luis se une con el código (aunque lo escriba en minúsculas)');
select is(public.mi_rol(current_setting('prueba.familia_a')::uuid), 'miembro'::public.rol,
  'Luis queda con el rol de la invitación');
select is((select color::text from public.usuario where id = '22222222-2222-2222-2222-222222222222'), 'morado',
  'Luis recibe un color que nadie usa en la familia (RN-18)');
select is((select count(*)::int from public.invitacion), 0,
  'Un Miembro no ve las invitaciones de su familia');
select throws_ok($$ select public.crear_invitacion('miembro') $$, '42501', null,
  'Un Miembro no puede invitar');
select throws_ok($$ select public.cambiar_rol('11111111-1111-1111-1111-111111111111', 'menor') $$, '42501', null,
  'Un Miembro no puede cambiar roles');
select throws_ok($$ update public.membresia set rol = 'administrador' where usuario_id = '22222222-2222-2222-2222-222222222222' $$,
  '42501', null, 'Nadie se cambia el rol escribiendo directo en la tabla');
select throws_ok($$ insert into public.membresia (usuario_id, familia_id, rol)
                    values ('22222222-2222-2222-2222-222222222222', current_setting('prueba.familia_b')::uuid, 'miembro') $$,
  '42501', null, 'Nadie se agrega a una familia escribiendo directo en la tabla');

-- El código es de un solo uso
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select is((public.aceptar_invitacion(current_setting('prueba.codigo')) ->> 'resultado'), 'usada',
  'Un código ya usado no sirve para otra persona');
select is((public.aceptar_invitacion('ZZZZZZ') ->> 'resultado'), 'no_existe',
  'Un código que no existe se rechaza con su motivo');

-- Vencida y cancelada
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select set_config('prueba.vencida', (select codigo from public.crear_invitacion('miembro')), true);
select set_config('prueba.cancelada', (select codigo from public.crear_invitacion('miembro')), true);
select lives_ok($$ select public.cancelar_invitacion((select id from public.invitacion where codigo = current_setting('prueba.cancelada'))) $$,
  'El Administrador cancela una invitación vigente');
reset role;
update public.invitacion set vence_en = now() - interval '1 minute' where codigo = current_setting('prueba.vencida');
set local role authenticated;
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select is((public.aceptar_invitacion(current_setting('prueba.vencida')) ->> 'resultado'), 'vencida',
  'Una invitación de más de 24 horas no sirve');
select is((public.aceptar_invitacion(current_setting('prueba.cancelada')) ->> 'resultado'), 'cancelada',
  'Una invitación cancelada no sirve');

-- Límite de intentos: 10 fallidos por hora
reset role;
insert into public.intento_invitacion (usuario_id, exitoso)
select '55555555-5555-5555-5555-555555555555', false from generate_series(1, 7);
set local role authenticated;
set local request.jwt.claims to '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}';
select is((public.aceptar_invitacion('ABCDEF') ->> 'resultado'), 'demasiados_intentos',
  'Después de 10 intentos fallidos en una hora se bloquea');
select throws_ok($$ select * from public.intento_invitacion $$, '42501', null,
  'Los intentos no se leen por la API');

-- Siempre al menos un Administrador (RN-01, RN-02) ------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
set constraints all immediate;
select throws_ok($$ select public.cambiar_rol('11111111-1111-1111-1111-111111111111', 'miembro') $$, 'P0001', null,
  'El único Administrador no puede quitarse el rol');
select throws_ok($$ select public.quitar_miembro('11111111-1111-1111-1111-111111111111') $$, 'P0001', null,
  'El único Administrador no puede salir sin nombrar a otro');
select lives_ok($$ select public.cambiar_rol('22222222-2222-2222-2222-222222222222', 'administrador') $$,
  'Ana nombra a Luis Administrador');
select lives_ok($$ select public.cambiar_rol('11111111-1111-1111-1111-111111111111', 'miembro') $$,
  'Con otro Administrador, Ana ya puede ser Miembro');

-- Salir de la familia y quitar integrantes
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select throws_ok($$ select public.quitar_miembro('22222222-2222-2222-2222-222222222222') $$, 'P0002', null,
  'Un Administrador no puede quitar a alguien de otra familia');
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.quitar_miembro('11111111-1111-1111-1111-111111111111') $$,
  'Una persona puede salir de su familia');

select * from finish();
rollback;
