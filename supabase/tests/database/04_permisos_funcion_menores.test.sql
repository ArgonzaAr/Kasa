-- Permisos de service_role para la función menores (migración 20261215000001).
-- service_role ignora RLS: sus permisos de tabla son el único candado. Debe tener
-- justo lo que la función usa, igual en la base local y en la nube.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- Lo que la función necesita ----------------------------------------------------
select ok(has_table_privilege('service_role', 'public.usuario', 'SELECT'), 'service_role lee usuario');
select ok(has_column_privilege('service_role', 'public.usuario', 'nombre', 'UPDATE'), 'service_role cambia el nombre en usuario');
select ok(has_column_privilege('service_role', 'public.usuario', 'color', 'UPDATE'), 'service_role cambia el color en usuario');
select ok(has_table_privilege('service_role', 'public.membresia', 'SELECT'), 'service_role lee membresia');
select ok(has_table_privilege('service_role', 'public.membresia', 'INSERT'), 'service_role agrega a membresia');

-- Lo que no debe tener ----------------------------------------------------------
select ok(not has_table_privilege('service_role', 'public.usuario', 'DELETE'), 'service_role no borra usuario');
select ok(not has_table_privilege('service_role', 'public.usuario', 'INSERT'), 'service_role no agrega a usuario');
select ok(not has_table_privilege('service_role', 'public.usuario', 'TRUNCATE'), 'service_role no vacía usuario');
select ok(not has_column_privilege('service_role', 'public.usuario', 'dado_de_baja_en', 'UPDATE'),
  'service_role no cambia dado_de_baja_en');
select ok(not has_column_privilege('service_role', 'public.usuario', 'id', 'UPDATE'), 'service_role no cambia el id de usuario');
select ok(not has_table_privilege('service_role', 'public.membresia', 'UPDATE'), 'service_role no cambia membresia');
select ok(not has_table_privilege('service_role', 'public.membresia', 'DELETE'), 'service_role no borra membresia');
select ok(not has_table_privilege('service_role', 'public.membresia', 'TRUNCATE'), 'service_role no vacía membresia');

-- Lo mismo en acción, como lo hace la función al crear un Menor -----------------
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx', now(), '{"nombre":"Ana"}', 'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofi@menores.kasa.app', now(), '{"nombre":"Sofía","menor":true}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador');

set local role service_role;
select lives_ok($$ insert into public.membresia (usuario_id, familia_id, rol)
  values ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor') $$,
  'service_role agrega al Menor a la familia');
select lives_ok($$ update public.usuario set nombre = 'Sofía', color = 'morado'
  where id = '33333333-3333-3333-3333-333333333333' $$, 'service_role pone nombre y color al Menor');
select is((select count(*)::int from public.membresia m join public.usuario u on u.id = m.usuario_id
           where m.familia_id = 'aaaaaaaa-0000-0000-0000-000000000000'), 2,
  'service_role ve la familia y sus colores');
select throws_ok($$ delete from public.usuario where id = '33333333-3333-3333-3333-333333333333' $$, '42501', null,
  'service_role no borra perfiles');
select throws_ok($$ update public.usuario set dado_de_baja_en = now() where id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'service_role no da de baja perfiles a mano');
select throws_ok($$ delete from public.membresia where usuario_id = '33333333-3333-3333-3333-333333333333' $$, '42501', null,
  'service_role no quita integrantes directo');
select throws_ok($$ update public.membresia set rol = 'administrador' where usuario_id = '33333333-3333-3333-3333-333333333333' $$,
  '42501', null, 'service_role no cambia roles directo');
reset role;

select * from finish();
rollback;
