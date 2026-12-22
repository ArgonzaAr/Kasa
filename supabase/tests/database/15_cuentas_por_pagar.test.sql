-- Cuentas por pagar (SPEC 11): alta y edición repetibles, pagar crea el gasto y la siguiente
-- una sola vez (con el día original), deshacer, vencida, avisos a los adultos y el resumen
-- para Inicio. Las fechas de 2030 no dependen del día en que corre la prueba.
begin;
create extension if not exists pgtap with schema extensions;
select plan(42);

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
insert into public.cuenta_compartida (id, familia_id, nombre, saldo_inicial_centavos) values
  ('cc000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Nómina', 1000000);

-- La repetición recuerda el día original (RN-11) ----------------------------------------------------
select is(privado.siguiente_fecha('2030-01-31', 'mensual', 31::smallint), '2030-02-28'::date, '31 de enero, cada mes: 28 de febrero');
select is(privado.siguiente_fecha('2030-02-28', 'mensual', 31::smallint), '2030-03-31'::date, 'Y de ahí, 31 de marzo');
select is(privado.siguiente_fecha('2028-01-31', 'mensual', 31::smallint), '2028-02-29'::date, 'En año bisiesto, 29 de febrero');
select is(privado.siguiente_fecha('2030-01-15', 'bimestral', 15::smallint), '2030-03-15'::date, 'Cada 2 meses');
select is(privado.siguiente_fecha('2030-02-28', 'anual', 28::smallint), '2031-02-28'::date, 'Cada año');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Crear y editar (RF-30) ----------------------------------------------------------------------------
select lives_ok($$ select public.guardar_cuenta_por_pagar('c9000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000',
  ' Luz ', 62000, '2030-01-31', 'mensual', 3::smallint) $$, 'Ana crea la Luz, cada mes, con aviso 3 días antes');
select results_eq($$ select nombre, dia_original::int, estado::text, creado_por::text from public.cuenta_por_pagar
                     where id = 'c9000000-0000-0000-0000-000000000001' $$,
  $$ values ('Luz', 31, 'pendiente', '11111111-1111-1111-1111-111111111111') $$, 'Queda pendiente, con su día original y quién la creó');
select lives_ok($$ select public.guardar_cuenta_por_pagar('c9000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000',
  'Luz', 62000, '2030-01-31', 'mensual', 3::smallint) $$, 'Repetir el alta no falla');
select is((select count(*)::int from public.cuenta_por_pagar), 1, 'Ni la duplica');
select is((select (public.guardar_cuenta_por_pagar('c9000000-0000-0000-0000-000000000001', false, null, 'Luz', 65000, '2030-01-31', 'mensual',
  3::smallint) ->> 'monto_centavos')::int), 65000, 'Se edita el monto');
select throws_ok($$ select public.guardar_cuenta_por_pagar(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', ' ', 100, '2030-01-01', null, null) $$,
  '23514', null, 'Sin nombre no se guarda');
select throws_ok($$ select public.guardar_cuenta_por_pagar(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 'Agua', 100, '2030-01-01', 'semanal', null) $$,
  '23514', null, 'Solo cada mes, cada 2 meses o cada año');
select throws_ok($$ select public.guardar_cuenta_por_pagar(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 'Agua', 100, '2030-01-01', null, 2::smallint) $$,
  '23514', null, 'Y avisos de 0, 1, 3 o 7 días');

-- Pagar (RF-31, RN-12, RN-13, RN-11) ------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok($$ select public.pagar_cuenta('c9000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001',
  '22222222-2222-2222-2222-222222222222', '2026-12-20', 64000, 'cc000000-0000-0000-0000-000000000001', true, 'ca000000-0000-0000-0000-00000000000a') $$,
  'Luis la paga desde Nómina con $640');
select results_eq($$ select monto_centavos::int, pago_usuario_id::text, cuenta_compartida_id::text, nota from public.gasto
                     where id = '9a000000-0000-0000-0000-000000000001' $$,
  $$ values (64000, '22222222-2222-2222-2222-222222222222', 'cc000000-0000-0000-0000-000000000001', 'Luz') $$,
  'Se crea el gasto de $640 pagado por Luis desde Nómina (RN-12)');
select is((select count(*)::int from public.movimiento where gasto_id = '9a000000-0000-0000-0000-000000000001'), 1, 'Con su retiro en la cuenta (RN-13)');
select results_eq($$ select estado::text, gasto_id::text, pagada_por::text from public.cuenta_por_pagar where id = 'c9000000-0000-0000-0000-000000000001' $$,
  $$ values ('pagada', '9a000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222') $$, 'Y la cuenta queda pagada, ligada al gasto');
select results_eq($$ select fecha_limite, monto_centavos::int, estado::text, aviso_dias::int from public.cuenta_por_pagar
                     where id = (select siguiente_id from public.cuenta_por_pagar where id = 'c9000000-0000-0000-0000-000000000001') $$,
  $$ values ('2030-02-28'::date, 65000, 'pendiente', 3) $$, 'Se crea la de febrero con el monto original y el mismo aviso (RN-11)');
select lives_ok($$ select public.pagar_cuenta('c9000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001',
  '22222222-2222-2222-2222-222222222222', '2026-12-20', 64000, 'cc000000-0000-0000-0000-000000000001', true, 'ca000000-0000-0000-0000-00000000000a') $$,
  'Repetir el pago no falla');
select is((select count(*)::int from public.gasto), 1, 'Ni crea otro gasto');
select is((select count(*)::int from public.cuenta_por_pagar), 2, 'Ni otra cuenta siguiente');
select throws_ok($$ select public.pagar_cuenta('c9000000-0000-0000-0000-000000000001', gen_random_uuid(),
  '22222222-2222-2222-2222-222222222222', '2026-12-20', 64000, null, true, null) $$, '22023', null, 'Pagar dos veces con otro gasto avisa');
select throws_ok($$ select public.guardar_cuenta_por_pagar('c9000000-0000-0000-0000-000000000001', false, null, 'Luz', 1, '2030-01-31', null, null) $$,
  '22023', null, 'Una pagada no se edita');
select lives_ok($$ select public.pagar_cuenta((select siguiente_id from public.cuenta_por_pagar where id = 'c9000000-0000-0000-0000-000000000001'),
  gen_random_uuid(), '22222222-2222-2222-2222-222222222222', '2026-12-21', 65000, null, false, null) $$, 'Febrero se paga sin registrar el gasto');
select is((select max(fecha_limite) from public.cuenta_por_pagar), '2030-03-31'::date, 'Y marzo vuelve al 31');
select is((select count(*)::int from public.gasto), 1, 'Sin gasto nuevo');

-- Deshacer ------------------------------------------------------------------------------------------------
select lives_ok($$ select public.deshacer_pago((select siguiente_id from public.cuenta_por_pagar where id = 'c9000000-0000-0000-0000-000000000001')) $$,
  'Se deshace el pago de febrero');
select is((select count(*)::int from public.cuenta_por_pagar where fecha_limite = '2030-03-31'), 0, 'Marzo, que nadie tocó, se va');
select lives_ok($$ select public.deshacer_pago('c9000000-0000-0000-0000-000000000001') $$, 'Se deshace el pago de enero');
select is((select count(*)::int from public.gasto), 0, 'Su gasto se borra');
select is((select count(*)::int from public.movimiento), 0, 'Y su retiro también');
select results_eq($$ select estado::text, count(*) over ()::int from public.cuenta_por_pagar $$, $$ values ('pendiente', 1) $$,
  'Enero queda pendiente y febrero, sin cambios, se va');

-- Avisos (RF-33, RF-44) -----------------------------------------------------------------------------------
reset role;
insert into public.cuenta_por_pagar (id, familia_id, nombre, monto_centavos, fecha_limite, aviso_dias, estado) values
  ('c9000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Agua', 10000,
   (now() at time zone 'America/Mexico_City')::date + 2, 3, 'pendiente'),
  ('c9000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', 'Renta', 800000,
   (now() at time zone 'America/Mexico_City')::date + 30, 7, 'pendiente'),
  ('c9000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', 'Gas', 5000,
   (now() at time zone 'America/Mexico_City')::date - 1, null, 'pendiente');
select ok(privado.avisar_pagos() >= 2, 'El paso de avisos encuentra lo que toca');
select results_eq($$ select usuario_id::text, cuerpo from public.aviso where tipo = 'pago' and cuerpo like 'Agua%' order by usuario_id $$,
  $$ values ('11111111-1111-1111-1111-111111111111', 'Agua vence en 2 días: $100.00'), ('22222222-2222-2222-2222-222222222222', 'Agua vence en 2 días: $100.00') $$,
  'El aviso de lo que vence llega a los adultos y no a Sofía (RF-44)');
select is((select count(*)::int from public.aviso where cuerpo like 'Renta%'), 0, 'Lo que todavía no toca no avisa');
select results_eq($$ select estado::text from public.cuenta_por_pagar where id = 'c9000000-0000-0000-0000-000000000004' $$,
  $$ values ('vencida') $$, 'Al día siguiente del límite, pasa a Vencida (RF-33)');
select is((select count(*)::int from public.aviso where cuerpo = 'Gas venció ayer ($50.00)'), 2, 'Y avisa a los adultos');
select is(privado.avisar_pagos(), 0, 'Correr el paso otra vez no repite avisos');

-- Inicio y quién ve qué (RF-11) -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select nombre from public.resumen_por_pagar('aaaaaaaa-0000-0000-0000-000000000000', (now() at time zone 'America/Mexico_City')::date) $$,
  $$ values ('Gas'), ('Agua') $$, 'Inicio muestra lo vencido y lo que vence en 7 días, por fecha');
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select is((select count(*)::int from public.resumen_por_pagar('aaaaaaaa-0000-0000-0000-000000000000', current_date)), 0, 'A Sofía (Menor), nada');
select throws_ok($$ select public.guardar_cuenta_por_pagar(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 'Dulces', 100, '2030-01-01', null, null) $$,
  '42501', null, 'Ni puede crear cuentas por pagar');
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select is((select count(*)::int from public.cuenta_por_pagar), 0, 'Otra familia no ve nada');

select * from finish();
rollback;
