-- Dinero del Menor (SPEC 12): dar dinero repetible, saldo = asignado − lo que pagó él (RF-41),
-- lo comprado para él no baja su saldo, permisos por rol, aviso y bitácora.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'pepe@menores.kasa.app', now(), '{"nombre":"Pepe"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx', now(), '{"nombre":"Beto"}',  'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('55555555-5555-5555-5555-555555555555', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Dar dinero (RF-40) ---------------------------------------------------------------------------------
select lives_ok($$ select public.dar_dinero('d1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  '33333333-3333-3333-3333-333333333333', 20000, ' Domingo ', '2026-12-20') $$, 'Ana le da a Sofía $200 de domingo');
select lives_ok($$ select public.dar_dinero('d1000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  '33333333-3333-3333-3333-333333333333', 20000, 'Domingo', '2026-12-20') $$, 'Repetir no falla');
select is((select count(*)::int from public.asignacion), 1, 'Ni lo duplica');
select is((select concepto from public.asignacion), 'Domingo', 'El concepto se guarda sin espacios de más');
select throws_ok($$ select public.dar_dinero(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '22222222-2222-2222-2222-222222222222', 100, 'Domingo', '2026-12-20') $$, '23514', null, 'Solo se da dinero a un Menor de la familia');
select throws_ok($$ select public.dar_dinero(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '33333333-3333-3333-3333-333333333333', 100, ' ', '2026-12-20') $$, '23514', null, 'Con un concepto');
select throws_ok($$ select public.dar_dinero(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '33333333-3333-3333-3333-333333333333', 100, 'Domingo', current_date + 2) $$, '22023', null, 'Y sin fecha futura');
select results_eq($$ select * from public.dinero_menor('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333') $$,
  $$ values (20000::bigint, 0::bigint, 20000::bigint) $$, 'Sofía tiene $200');

-- Gastos (RF-41) ----------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 30000, null,
  '22222222-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', '2026-12-21', 'Uniforme');
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 5000, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-21', 'Papelería');
select results_eq($$ select * from public.dinero_menor('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333') $$,
  $$ values (20000::bigint, 5000::bigint, 15000::bigint) $$, 'Sofía gasta $50 y le quedan $150; el uniforme que compró Luis no cuenta');
select is((select count(*)::int from public.dinero_menor('aaaaaaaa-0000-0000-0000-000000000000', '55555555-5555-5555-5555-555555555555')), 0,
  'Sofía no ve el dinero de Pepe');
select throws_ok($$ select public.dar_dinero(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '33333333-3333-3333-3333-333333333333', 100000, 'Premio', '2026-12-21') $$, '42501', null, 'Ni se da dinero a sí misma');
delete from public.asignacion;
select is((select count(*)::int from public.asignacion), 1, 'Ni borra lo que le dieron');
select results_eq($$ select concepto, monto_centavos::int from public.asignacion $$, $$ values ('Domingo', 20000) $$, 'Y sí ve lo suyo');

select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select saldo_centavos::int from public.dinero_menor('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333') $$,
  $$ values (15000) $$, 'Ana (Administradora) ve el saldo de Sofía (RF-41)');
select throws_ok($$ update public.asignacion set monto_centavos = 1 $$, '42501', null, 'Lo que se dio no se edita: se borra y se da de nuevo');

-- Otra familia ------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select is((select count(*)::int from public.dinero_menor('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333')), 0,
  'Otra familia no ve el dinero de Sofía');

-- Aviso y bitácora ----------------------------------------------------------------------------------------
reset role;
select results_eq($$ select usuario_id::text, cuerpo, datos ->> 'ruta' from public.aviso where titulo = 'Tu dinero' $$,
  $$ values ('33333333-3333-3333-3333-333333333333', 'Te dieron $200.00: Domingo', '/finanzas') $$, 'Sofía recibe un aviso, una sola vez');
select results_eq($$ select accion, actor_id::text from public.bitacora where tabla = 'asignacion' $$,
  $$ values ('insert', '11111111-1111-1111-1111-111111111111') $$, 'Queda en la bitácora quién dio el dinero');

select * from finish();
rollback;
