-- Un Menor no cambia de rol y nadie se vuelve Menor con cambiar_rol
-- (migración 20261215000002). Lo demás sigue igual: el cambio
-- Administrador/Miembro, las invitaciones y el alta de Menores con service_role.
begin;
create extension if not exists pgtap with schema extensions;
select plan(19);

-- Personas de prueba ---------------------------------------------------------
-- ana: Administrador de A | luis: Miembro de A | sofi: Menor de A
-- beto: Administrador de B | pepe: Menor nuevo que da de alta la función menores
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',          now(), '{"nombre":"Ana"}',                 'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx',         now(), '{"nombre":"Luis"}',                'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofi@menores.kasa.app',  now(), '{"nombre":"Sofía","menor":true}',  'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx',         now(), '{"nombre":"Beto"}',                'authenticated', 'authenticated'),
  ('77777777-7777-7777-7777-777777777777', 'pepe@menores.kasa.app',  now(), '{"nombre":"Pepe","menor":true}',   'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');

set local role authenticated;
set constraints all immediate;

-- Lo que se rechaza -------------------------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ select public.cambiar_rol('33333333-3333-3333-3333-333333333333', 'administrador') $$,
  '22023', 'El rol de un Menor no se puede cambiar',
  'Un Administrador no convierte a un Menor en Administrador');
select throws_ok($$ select public.cambiar_rol('33333333-3333-3333-3333-333333333333', 'miembro') $$,
  '22023', 'El rol de un Menor no se puede cambiar',
  'Un Administrador no convierte a un Menor en Miembro');
select throws_ok($$ select public.cambiar_rol('22222222-2222-2222-2222-222222222222', 'menor') $$,
  '22023', 'Nadie se vuelve Menor cambiando su rol: el Menor se crea desde Mi familia',
  'Un Administrador no convierte a un Miembro en Menor');
select throws_ok($$ select public.cambiar_rol('11111111-1111-1111-1111-111111111111', 'menor') $$,
  '22023', 'Nadie se vuelve Menor cambiando su rol: el Menor se crea desde Mi familia',
  'Un Administrador no se convierte a sí mismo en Menor');
select is((select rol from public.membresia where usuario_id = '33333333-3333-3333-3333-333333333333'),
  'menor'::public.rol, 'Sofía sigue siendo Menor');
select is((select rol from public.membresia where usuario_id = '22222222-2222-2222-2222-222222222222'),
  'miembro'::public.rol, 'Luis sigue siendo Miembro');

-- El Menor mismo tampoco puede: no es Administrador
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$ select public.cambiar_rol('33333333-3333-3333-3333-333333333333', 'administrador') $$,
  '42501', null, 'Un Menor no se cambia el rol a sí mismo');
select throws_ok($$ update public.membresia set rol = 'administrador' where usuario_id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'Un Menor no se cambia el rol escribiendo directo en la tabla');

-- Otra familia no toca al Menor de A
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select throws_ok($$ select public.cambiar_rol('33333333-3333-3333-3333-333333333333', 'administrador') $$,
  'P0002', null, 'Un Administrador de otra familia no encuentra al Menor');

-- Invitaciones: no son otra vía para el rol Menor
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ select public.crear_invitacion('menor') $$, '22023', null,
  'No se crea una invitación con rol Menor');
select throws_ok($$ insert into public.invitacion (familia_id, codigo, rol)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', 'ABCDEF', 'menor') $$,
  '42501', null, 'No se escribe una invitación directo en la tabla');
reset role;
select throws_ok($$ insert into public.invitacion (familia_id, codigo, rol)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', 'ABCDEF', 'menor') $$,
  '23514', null, 'La tabla de invitaciones no admite el rol Menor');
set local role authenticated;

-- Lo que sigue funcionando ------------------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.cambiar_rol('22222222-2222-2222-2222-222222222222', 'administrador') $$,
  'Ana nombra a Luis Administrador');
select lives_ok($$ select public.cambiar_rol('22222222-2222-2222-2222-222222222222', 'miembro') $$,
  'Ana regresa a Luis a Miembro');
select is((select rol from public.membresia where usuario_id = '22222222-2222-2222-2222-222222222222'),
  'miembro'::public.rol, 'Luis queda como Miembro');
select lives_ok($$ select * from public.crear_invitacion('administrador') $$,
  'Ana sigue invitando como Administrador');
select lives_ok($$ select * from public.crear_invitacion('miembro') $$,
  'Ana sigue invitando como Miembro');

-- El alta de Menores con service_role (función menores) sigue igual
reset role;
set local role service_role;
select lives_ok($$ insert into public.membresia (usuario_id, familia_id, rol)
  values ('77777777-7777-7777-7777-777777777777', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor') $$,
  'service_role da de alta a un Menor nuevo');
reset role;
select is((select rol from public.membresia where usuario_id = '77777777-7777-7777-7777-777777777777'),
  'menor'::public.rol, 'Pepe queda como Menor');

select * from finish();
rollback;
