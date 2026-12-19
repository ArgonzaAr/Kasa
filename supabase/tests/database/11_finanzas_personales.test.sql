-- Finanzas personales (SPEC 13, RN-06): cada movimiento es solo de su dueño, nadie más de la
-- familia lo ve ni lo toca, y no deja rastro en lo familiar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

-- ana (Administradora), luis (Miembro) y sofia (Menor), de la misma familia.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor');
create temp table antes on commit drop as
  select (select count(*) from public.bitacora) as bitacora,
    (select count(*) from public.bitacora where familia_id = 'aaaaaaaa-0000-0000-0000-000000000000') as bitacora_a;
grant select on antes to authenticated;

-- Luis, dueño ------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select lives_ok($$ insert into public.movimiento_personal (id, usuario_id, tipo, categoria, monto_centavos, fecha, nota) values
  ('d0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'ingreso', 'sueldo', 1000000, '2026-12-15', null),
  ('d0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'gasto', 'comida', 5000, '2026-12-16', 'Café') $$,
  'Luis registra un ingreso y un gasto suyos');
select is((select count(*)::int from public.movimiento_personal), 2, 'Y los ve');

-- El alta es un upsert: repetirla no duplica.
select lives_ok($$ insert into public.movimiento_personal (id, usuario_id, tipo, categoria, monto_centavos, fecha)
  values ('d0000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 'gasto', 'comida', 5500, '2026-12-16')
  on conflict (id) do update set monto_centavos = excluded.monto_centavos $$, 'Repetir un alta con el mismo id funciona');
select is((select count(*)::int from public.movimiento_personal), 2, 'Y no crea uno de más');
update public.movimiento_personal set nota = 'Café con Beto' where id = 'd0000000-0000-0000-0000-000000000002';
select is((select nota from public.movimiento_personal where id = 'd0000000-0000-0000-0000-000000000002'), 'Café con Beto', 'Luis edita lo suyo');

select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos)
  values ('11111111-1111-1111-1111-111111111111', 'gasto', 100) $$, '42501', null, 'Nadie crea un movimiento a nombre de otra persona');
select throws_ok($$ update public.movimiento_personal set usuario_id = '11111111-1111-1111-1111-111111111111' $$,
  '42501', null, 'Ni le pasa uno suyo');

-- Límites
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos)
  values ('22222222-2222-2222-2222-222222222222', 'gasto', 0) $$, '23514', null, 'El monto es mayor a cero');
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos)
  values ('22222222-2222-2222-2222-222222222222', 'gasto', 1000000000) $$, '23514', null, 'Y de hasta $9,999,999.99');
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos, nota)
  values ('22222222-2222-2222-2222-222222222222', 'gasto', 100, repeat('a', 201)) $$, '23514', null, 'La nota tiene hasta 200 caracteres');
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos, categoria)
  values ('22222222-2222-2222-2222-222222222222', 'gasto', 100, ' ') $$, '23514', null, 'La categoría no va en blanco');
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos, categoria)
  values ('22222222-2222-2222-2222-222222222222', 'gasto', 100, repeat('a', 41)) $$, '23514', null, 'Ni pasa de 40 caracteres');
select lives_ok($$ insert into public.movimiento_personal (id, usuario_id, tipo, monto_centavos, nota)
  values ('d0000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 'gasto', 999999999, repeat('a', 200)) $$,
  'En el límite sí se guarda, también sin categoría');
delete from public.movimiento_personal where id = 'd0000000-0000-0000-0000-000000000003';
select is((select count(*)::int from public.movimiento_personal), 2, 'Luis borra lo suyo');

-- Ana, Administradora -------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.movimiento_personal), 0, 'La Administradora no ve los movimientos de Luis');
select is_empty($$ update public.movimiento_personal set monto_centavos = 1
  where id = 'd0000000-0000-0000-0000-000000000002' returning id $$, 'Ni los edita');
select is_empty($$ delete from public.movimiento_personal
  where id = 'd0000000-0000-0000-0000-000000000002' returning id $$, 'Ni los borra');
select throws_ok($$ insert into public.movimiento_personal (id, usuario_id, tipo, monto_centavos)
  values ('d0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'gasto', 1)
  on conflict (id) do update set usuario_id = excluded.usuario_id, monto_centavos = excluded.monto_centavos $$,
  '42501', null, 'Un alta con el id de un movimiento ajeno falla');
select is((select count(*) from public.bitacora), (select bitacora_a from antes), 'Ni ve rastro de ellos en la bitácora');
select is((select count(*)::int from public.gasto), 0, 'No aparecen entre los gastos de la casa');
select lives_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos)
  values ('11111111-1111-1111-1111-111111111111', 'gasto', 700) $$, 'Ana registra el suyo');
select is((select sum(monto_centavos)::int from public.movimiento_personal), 700, 'Y solo ve el suyo');

-- Sofía, Menor -----------------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.movimiento_personal), 0, 'Un Menor no ve los de nadie');
select is_empty($$ update public.movimiento_personal set monto_centavos = 1 returning id $$, 'Ni los edita');
select is_empty($$ delete from public.movimiento_personal returning id $$, 'Ni los borra');

-- Sin sesión ---------------------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select * from public.movimiento_personal $$, '42501', null, 'Sin sesión no se lee nada');

reset role;
select is((select monto_centavos::int from public.movimiento_personal where id = 'd0000000-0000-0000-0000-000000000002'), 5500,
  'El gasto de Luis sigue como lo dejó');
select is((select count(*) from public.bitacora), (select bitacora from antes), 'Nada de esto quedó en la bitácora');

select * from finish();
rollback;
