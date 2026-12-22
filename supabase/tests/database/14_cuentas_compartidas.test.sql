-- Cuentas compartidas (SPEC 10): saldo = inicial + movimientos (RN-13), transferencias enteras,
-- movimientos repetibles, el retiro de un gasto lo mantiene la base y nadie lo toca a mano.
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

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
  ('ca000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Casa', 'casa');
insert into public.cuenta_compartida (id, familia_id, nombre, banco, ultimos4, saldo_inicial_centavos) values
  ('cc000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Nómina', 'Banorte', '1234', 1000000),
  ('cc000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Ahorro', null, null, 0),
  ('cc000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000000', 'Otra', null, null, 0);

set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

-- Depósitos y retiros (RF-35) ------------------------------------------------------------------
select lives_ok($$ select public.guardar_movimiento('d0000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-000000000001',
  'deposito', 200000, '2026-12-20', 'Aguinaldo') $$, 'Luis (Miembro) registra un depósito de $2,000');
select lives_ok($$ select public.guardar_movimiento('d0000000-0000-0000-0000-000000000002', 'cc000000-0000-0000-0000-000000000001',
  'retiro', 50000, '2026-12-20', null) $$, 'Y un retiro de $500');
select results_eq($$ select saldo_centavos::int from public.saldos_cuentas('aaaaaaaa-0000-0000-0000-000000000000')
                     where cuenta_id = 'cc000000-0000-0000-0000-000000000001' $$,
  $$ values (1150000) $$, 'El saldo es el inicial más los movimientos: $11,500 (RN-13)');
select lives_ok($$ select public.guardar_movimiento('d0000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-000000000001',
  'deposito', 200000, '2026-12-20', 'Aguinaldo') $$, 'Repetir un movimiento no falla');
select is((select count(*)::int from public.movimiento where cuenta_id = 'cc000000-0000-0000-0000-000000000001'), 2, 'Ni lo duplica');
select throws_ok($$ select public.guardar_movimiento(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001',
  'transferencia_salida', 100, '2026-12-20', null) $$, '22023', null, 'Una transferencia no se registra como movimiento suelto');
select throws_ok($$ select public.guardar_movimiento(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001',
  'deposito', 100, current_date + 2, null) $$, '22023', null, 'La fecha no puede ser futura');
select throws_ok($$ select public.guardar_movimiento(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001',
  'deposito', 1000000000, '2026-12-20', null) $$, '23514', null, 'Ni el monto pasar de $9,999,999.99');

-- Transferencias -------------------------------------------------------------------------------
select lives_ok($$ select public.transferir('70000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-000000000001',
  'cc000000-0000-0000-0000-000000000002', 100000, '2026-12-21', 'Para el ahorro') $$, 'Luis transfiere $1,000 de Nómina a Ahorro');
select results_eq($$ select saldo_centavos::int from public.saldos_cuentas('aaaaaaaa-0000-0000-0000-000000000000') order by cuenta_id $$,
  $$ values (1050000), (100000) $$, 'Una baja y la otra sube en la misma cantidad');
select lives_ok($$ select public.transferir('70000000-0000-0000-0000-000000000001', 'cc000000-0000-0000-0000-000000000001',
  'cc000000-0000-0000-0000-000000000002', 100000, '2026-12-21', 'Para el ahorro') $$, 'Repetir la transferencia no falla');
select is((select count(*)::int from public.movimiento where transferencia_id = '70000000-0000-0000-0000-000000000001'), 2, 'Ni la duplica');
select throws_ok($$ select public.transferir(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001',
  'cc000000-0000-0000-0000-000000000001', 100, '2026-12-21', null) $$, '22023', null, 'No se transfiere a la misma cuenta');
select throws_ok($$ select public.transferir(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001',
  'cc000000-0000-0000-0000-000000000003', 100, '2026-12-21', null) $$, '42501', null, 'Ni a una cuenta de otra familia');
delete from public.movimiento where transferencia_id = '70000000-0000-0000-0000-000000000001' and tipo = 'transferencia_entrada';
select is((select count(*)::int from public.movimiento where transferencia_id = '70000000-0000-0000-0000-000000000001'), 0,
  'Borrar una mitad borra las dos');

-- Pagar un gasto desde una cuenta (RN-13) --------------------------------------------------------
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000', 62000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Luz', null,
  '{"id":"cc000000-0000-0000-0000-000000000001"}') $$, 'Un gasto de $620 pagado desde Nómina');
select results_eq($$ select cuenta_id::text, tipo::text, monto_centavos::int, nota from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001' $$,
  $$ values ('cc000000-0000-0000-0000-000000000001', 'retiro', 62000, 'Gasto: Casa') $$, 'Crea su retiro en la cuenta');
select results_eq($$ select saldo_centavos::int from public.saldos_cuentas('aaaaaaaa-0000-0000-0000-000000000000')
                     where cuenta_id = 'cc000000-0000-0000-0000-000000000001' $$,
  $$ values (1088000) $$, 'Y el saldo baja $620');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 70000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Luz') $$,
  'La llamada de nueve parámetros sigue funcionando');
select results_eq($$ select cuenta_id::text, monto_centavos::int from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001' $$,
  $$ values ('cc000000-0000-0000-0000-000000000001', 70000) $$, 'Conserva la cuenta y el retiro sigue al monto');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 70000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Luz', null,
  '{"id":"cc000000-0000-0000-0000-000000000002"}') $$, 'Se cambia a Ahorro');
select is((select cuenta_id::text from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001'),
  'cc000000-0000-0000-0000-000000000002', 'Y el retiro se mueve de cuenta');
select throws_ok($$ update public.movimiento set monto_centavos = 1 where gasto_id = '9a000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'El retiro de un gasto no se edita a mano');
select throws_ok($$ delete from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Ni se borra a mano');
select throws_ok($$ insert into public.movimiento (cuenta_id, gasto_id, tipo, monto_centavos) values
  ('cc000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'retiro', 1) $$,
  '42501', null, 'Ni se crea a mano');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 70000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Luz', null, '{"id":null}') $$,
  'Se le quita la cuenta');
select is((select count(*)::int from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001'), 0, 'Y el retiro desaparece');
select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 70000,
  'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Luz', null,
  '{"id":"cc000000-0000-0000-0000-000000000001"}');
delete from public.gasto where id = '9a000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.movimiento where nota = 'Gasto: Casa'), 0, 'Borrar el gasto borra su retiro');

-- Menor y otra familia ----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.saldos_cuentas('aaaaaaaa-0000-0000-0000-000000000000')), 0, 'Sofía (Menor) no ve cuentas');
select throws_ok($$ select public.guardar_movimiento(gen_random_uuid(), 'cc000000-0000-0000-0000-000000000001', 'deposito', 100, '2026-12-21', null) $$,
  '42501', null, 'Ni registra movimientos');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 100, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-21', null, null,
  '{"id":"cc000000-0000-0000-0000-000000000001"}') $$, '42501', null, 'Ni paga un gasto desde una cuenta');
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select is((select count(*)::int from public.cuenta_compartida where familia_id = 'aaaaaaaa-0000-0000-0000-000000000000'), 0,
  'Otra familia no ve las cuentas');

-- Límites y borrar una cuenta ---------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ insert into public.cuenta_compartida (familia_id, nombre, ultimos4) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Tarjeta', '12ab') $$, '23514', null, 'Solo se guardan los últimos 4 dígitos (RF-34)');
select throws_ok($$ insert into public.cuenta_compartida (familia_id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000000', repeat('a', 41)) $$,
  '23514', null, 'El nombre llega a 40 caracteres');
select public.guardar_gasto('9a000000-0000-0000-0000-000000000002', true, 'aaaaaaaa-0000-0000-0000-000000000000', 100,
  null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null, null, '{"id":"cc000000-0000-0000-0000-000000000001"}');
select lives_ok($$ delete from public.cuenta_compartida where id = 'cc000000-0000-0000-0000-000000000001' $$,
  'Borrar una cuenta con el retiro de un gasto funciona');
select ok((select cuenta_compartida_id is null from public.gasto where id = '9a000000-0000-0000-0000-000000000002'),
  'Y el gasto se queda, sin cuenta');

select * from finish();
rollback;
