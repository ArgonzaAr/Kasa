-- Gastos de la casa (SPEC 07): guardar_gasto crea y edita, se puede repetir sin duplicar y
-- respeta los permisos por rol; resumen_gastos suma solo lo que cada quien puede ver.
begin;
create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx', now(), '{"nombre":"Beto"}',  'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');
insert into public.categoria (id, familia_id, nombre, icono) values
  ('ca000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Comida', 'comida'),
  ('ca000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000000', 'Comida', 'comida');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Alta y reintento -------------------------------------------------------------------------
create temp table r1 on commit drop as select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true,
  'aaaaaaaa-0000-0000-0000-000000000000', 85000, 'ca000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111',
  null, '2026-11-30', '  Súper de la semana ') as j;
select is((select (j ->> 'monto_centavos')::int from r1), 85000, 'Ana registra un gasto con una sola llamada');
select is((select j ->> 'nota' from r1), 'Súper de la semana', 'La nota se guarda sin espacios de más');
select is((select j ->> 'fecha' from r1), '2026-11-30', 'Con el día que manda la app, no el de UTC');
select is((select creado_por::text from public.gasto where id = '9a000000-0000-0000-0000-000000000001'),
  '11111111-1111-1111-1111-111111111111', 'Queda quién lo registró');

select is((select (public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000', 99999, null,
  '11111111-1111-1111-1111-111111111111', null, '2026-11-30', null) ->> 'monto_centavos')::int), 85000,
  'Repetir el alta devuelve lo ya guardado, sin cambiarlo');
select is((select count(*)::int from public.gasto), 1, 'Y no crea un gasto de más');

-- Editar -------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select is((select (public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 90000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-01', '') ->> 'monto_centavos')::int), 90000,
  'Luis (Miembro) edita un gasto que registró Ana');
select is((select nota from public.gasto where id = '9a000000-0000-0000-0000-000000000001'), null, 'Una nota vacía queda sin nota');
select is((select creado_por::text from public.gasto where id = '9a000000-0000-0000-0000-000000000001'),
  '11111111-1111-1111-1111-111111111111', 'Y quien lo registró sigue siendo Ana');
select throws_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-0000000000ff', false, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, 'P0002', null, 'Editar un gasto borrado avisa y no lo revive');
select throws_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, '42501', null, 'Nadie reusa el id de un gasto que registró otra persona');
select throws_ok($$ update public.gasto set creado_por = '22222222-2222-2222-2222-222222222222' $$, '42501', null, 'Nadie reescribe quién registró un gasto');
select throws_ok($$ update public.gasto set familia_id = 'bbbbbbbb-0000-0000-0000-000000000000' $$, '42501', null, 'Ni lo pasa a otra familia');

-- Límites --------------------------------------------------------------------------------------
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 0, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, '23514', null, 'Un gasto de cero no se guarda');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000000000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, '23514', null, 'Ni uno de diez millones');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', repeat('a', 201)) $$, '23514', null, 'La nota llega a 200 caracteres');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, current_date + 2, null) $$, '22023', null, 'La fecha no puede ser futura');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000002', true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, current_date + 1, null) $$, 'Con un día de margen por la zona horaria');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 100,
  'ca000000-0000-0000-0000-00000000000b', '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$,
  '23514', null, 'La categoría es de la misma familia');
delete from public.gasto where id = '9a000000-0000-0000-0000-000000000002';

-- Menor --------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000003', true, 'aaaaaaaa-0000-0000-0000-000000000000', 5000, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-10', 'Papelería') $$, 'Sofía registra un gasto propio (RF-41)');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000003', true, 'aaaaaaaa-0000-0000-0000-000000000000', 5000, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-10', 'Papelería') $$, 'Y lo puede reintentar');
select is((select count(*)::int from public.gasto), 1, 'Sin duplicarlo; y no ve el gasto de la casa');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 5000, null,
  '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '2026-12-10', null) $$, '42501', null, 'No registra gastos a nombre de otra persona');
select throws_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000003', false, 'aaaaaaaa-0000-0000-0000-000000000000', 1, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-10', null) $$, '42501', null, 'No edita ni los suyos');
select throws_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 1, null,
  '33333333-3333-3333-3333-333333333333', null, '2026-12-10', null) $$, 'P0002', null, 'Uno de la casa, para ella, no existe');
delete from public.gasto;
select is((select count(*)::int from public.gasto), 1, 'Ni borra');
select results_eq($$ select * from public.resumen_gastos('aaaaaaaa-0000-0000-0000-000000000000', '2026-12-15') $$,
  $$ values (5000::bigint, 0::bigint) $$, 'Su resumen no revela el total de la casa');

-- Resumen del mes -------------------------------------------------------------------------------
reset role;
insert into public.gasto (familia_id, pago_usuario_id, monto_centavos, fecha) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 1000, '2026-12-15'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 7000, '2026-12-16'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 300, '2026-12-31'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 20000, '2026-11-01'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 40000, '2026-11-30'),
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 999, '2026-10-31'),
  ('bbbbbbbb-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 123, '2026-12-01');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select * from public.resumen_gastos('aaaaaaaa-0000-0000-0000-000000000000', '2026-12-15') $$,
  $$ values (96000::bigint, 60000::bigint) $$, 'El día 15: del 1 al 15, y noviembre completo. Cuenta lo que registró Sofía');
select results_eq($$ select * from public.resumen_gastos('aaaaaaaa-0000-0000-0000-000000000000', '2027-01-01') $$,
  $$ values (0::bigint, 103300::bigint) $$, 'En enero, el mes anterior es diciembre del año pasado');
select results_eq($$ select * from public.resumen_gastos('aaaaaaaa-0000-0000-0000-000000000000', '2025-06-10') $$,
  $$ values (0::bigint, 0::bigint) $$, 'Sin gastos, ceros');
select results_eq($$ select * from public.resumen_gastos('bbbbbbbb-0000-0000-0000-000000000000', '2026-12-15') $$,
  $$ values (0::bigint, 0::bigint) $$, 'De otra familia no se ve nada');
reset role;
set local role anon;
select throws_ok($$ select * from public.resumen_gastos('aaaaaaaa-0000-0000-0000-000000000000', '2026-12-15') $$, '42501', null, 'Sin sesión no hay resumen');
reset role;

-- Quien ya salió de la familia (RN-15) ------------------------------------------------------------
delete from public.membresia where usuario_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 91000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$,
  'El gasto que pagó Luis se corrige aunque ya no esté en la familia');
select is((select monto_centavos::int from public.gasto where id = '9a000000-0000-0000-0000-000000000001'), 91000, 'Con su monto nuevo');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, '23514', null, 'Pero no se le registra uno nuevo');
select throws_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000003', false, 'aaaaaaaa-0000-0000-0000-000000000000', 5000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', null) $$, '23514', null, 'Ni se le pasa el de otra persona');

-- Bitácora (RNF-11) --------------------------------------------------------------------------------
delete from public.gasto where id = '9a000000-0000-0000-0000-000000000001';
select results_eq($$ select accion, actor_id::text from public.bitacora where tabla = 'gasto'
                     and registro_id = '9a000000-0000-0000-0000-000000000001' order by id $$,
  $$ values ('insert', '11111111-1111-1111-1111-111111111111'), ('update', '22222222-2222-2222-2222-222222222222'),
            ('update', '11111111-1111-1111-1111-111111111111'), ('delete', '11111111-1111-1111-1111-111111111111') $$,
  'Alta, cambios y borrado quedan en la bitácora con quién los hizo');
select is((select (antes ->> 'monto_centavos')::int from public.bitacora where accion = 'delete'
  and registro_id = '9a000000-0000-0000-0000-000000000001'), 91000,
  'Y al borrar se conserva lo que había');

select * from finish();
rollback;
