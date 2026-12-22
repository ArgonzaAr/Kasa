-- Dividir y liquidar (SPEC 08): las partes las calcula la base y siempre suman el total,
-- los saldos son netos por par, una liquidación se repite sin duplicar y avisa, y quien ya
-- salió conserva sus partes y se le puede liquidar.
-- La suma de partes se revisa al terminar la transacción; aquí se fuerza con
-- `set constraints all immediate`.
begin;
create extension if not exists pgtap with schema extensions;
select plan(58);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx', now(), '{"nombre":"Beto"}',  'authenticated', 'authenticated'),
  ('55555555-5555-5555-5555-555555555555', 'carla@prueba.mx', now(), '{"nombre":"Carla"}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('55555555-5555-5555-5555-555555555555', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Partes iguales -----------------------------------------------------------------------------
create temp table r1 on commit drop as select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true,
  'aaaaaaaa-0000-0000-0000-000000000000', 100000, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-01', 'Cena',
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222","44444444-4444-4444-4444-444444444444"]}') as j;
select results_eq($$ select usuario_id::text, parte_centavos::int, porcentaje from public.division
                     where gasto_id = '9a000000-0000-0000-0000-000000000001' order by usuario_id $$,
  $$ values ('11111111-1111-1111-1111-111111111111', 33334, null::smallint),
            ('22222222-2222-2222-2222-222222222222', 33333, null::smallint),
            ('44444444-4444-4444-4444-444444444444', 33333, null::smallint) $$,
  '$1,000 entre 3: el centavo extra va a quien pagó (RN-09)');
select is((select jsonb_array_length(j -> 'division') from r1), 3, 'guardar_gasto devuelve la división');
select lives_ok('set constraints all immediate', 'Las partes suman el total');
set constraints all deferred;
select is((select division_predeterminada ->> 'forma' from public.membresia where usuario_id = '11111111-1111-1111-1111-111111111111'),
  'iguales', 'La forma usada queda como propuesta para el siguiente gasto (RF-37)');
select is((select jsonb_array_length(division_predeterminada -> 'partes') from public.membresia
           where usuario_id = '11111111-1111-1111-1111-111111111111'), 3, 'Con los mismos participantes');

select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', true, 'aaaaaaaa-0000-0000-0000-000000000000', 100000, null,
  '11111111-1111-1111-1111-111111111111', null, '2026-12-01', 'Cena', '{"forma":"ninguna"}') $$, 'Repetir el alta no falla');
select is((select count(*)::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000001'), 3,
  'Ni cambia la división ya guardada');

-- Por porcentaje -------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000002', true, 'aaaaaaaa-0000-0000-0000-000000000000', 9999, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"porcentaje","partes":[{"usuario":"22222222-2222-2222-2222-222222222222","porcentaje":50},
    {"usuario":"11111111-1111-1111-1111-111111111111","porcentaje":30},{"usuario":"44444444-4444-4444-4444-444444444444","porcentaje":20}]}') $$,
  'Luis divide $99.99 en 50, 30 y 20 %');
select results_eq($$ select usuario_id::text, parte_centavos::int, porcentaje::int from public.division
                     where gasto_id = '9a000000-0000-0000-0000-000000000002' order by usuario_id $$,
  $$ values ('11111111-1111-1111-1111-111111111111', 2999, 30), ('22222222-2222-2222-2222-222222222222', 5001, 50),
            ('44444444-4444-4444-4444-444444444444', 1999, 20) $$,
  'Cada parte se redondea hacia abajo y lo que sobra es de quien pagó');
select lives_ok('set constraints all immediate', 'Y suman exactamente $99.99');
set constraints all deferred;
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"porcentaje","partes":[{"usuario":"22222222-2222-2222-2222-222222222222","porcentaje":50},
    {"usuario":"11111111-1111-1111-1111-111111111111","porcentaje":40}]}') $$,
  '22023', null, 'Porcentajes que no suman 100 no se guardan');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"porcentaje","partes":[{"usuario":"22222222-2222-2222-2222-222222222222","porcentaje":"mitad"},
    {"usuario":"11111111-1111-1111-1111-111111111111","porcentaje":50}]}') $$,
  '22023', null, 'Ni porcentajes que no son números enteros');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"iguales","usuarios":["22222222-2222-2222-2222-222222222222"]}') $$,
  '22023', null, 'Se divide entre dos personas o más');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"iguales","usuarios":["22222222-2222-2222-2222-222222222222","22222222-2222-2222-2222-222222222222"]}') $$,
  '22023', null, 'Sin repetir a nadie');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"iguales","usuarios":["22222222-2222-2222-2222-222222222222","33333333-3333-3333-3333-333333333333"]}') $$,
  '23514', null, 'Un Menor no participa en una división');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null,
  '{"forma":"iguales","usuarios":["22222222-2222-2222-2222-222222222222","55555555-5555-5555-5555-555555555555"]}') $$,
  '23514', null, 'Ni alguien de otra familia');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null, '{"forma":"montos"}') $$,
  '22023', null, 'Una forma desconocida no se guarda');

-- Editar recalcula --------------------------------------------------------------------------------
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 60000, null,
  '11111111-1111-1111-1111-111111111111', null, '2026-12-01', 'Cena') $$,
  'La llamada de nueve parámetros de la SPEC 07 sigue funcionando');
select results_eq($$ select parte_centavos::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000001' order by usuario_id $$,
  $$ values (20000), (20000), (20000) $$, 'Y al cambiar el monto recalcula las partes con la misma forma');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000001', false, 'aaaaaaaa-0000-0000-0000-000000000000', 100000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-01', 'Cena') $$, 'Cambiar quién pagó también recalcula');
select is((select parte_centavos::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000001'
           and usuario_id = '22222222-2222-2222-2222-222222222222'), 33334, 'El centavo extra pasa al nuevo pagador');
select lives_ok('set constraints all immediate', 'Las partes siguen sumando el total');
set constraints all deferred;
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000002', false, 'aaaaaaaa-0000-0000-0000-000000000000', 9999, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-02', null, '{"forma":"ninguna"}') $$, 'Se puede quitar la división');
select is((select count(*)::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000002'), 0, 'Y ya no tiene partes');
select is((select division_predeterminada ->> 'forma' from public.membresia where usuario_id = '22222222-2222-2222-2222-222222222222'),
  'porcentaje', 'Editar no cambia la forma que se propone');

-- Nadie rompe la suma, ni directo en la base --------------------------------------------------------
select throws_ok($$ do $x$ begin
    insert into public.division (gasto_id, usuario_id, parte_centavos) values
      ('9a000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 10),
      ('9a000000-0000-0000-0000-000000000002', '22222222-2222-2222-2222-222222222222', 10);
    set constraints all immediate;
  end $x$ $$, '23514', null, 'Una división que no suma el total no se guarda');
select throws_ok($$ do $x$ begin
    update public.gasto set monto_centavos = 1 where id = '9a000000-0000-0000-0000-000000000001';
    set constraints all immediate;
  end $x$ $$, '23514', null, 'Ni se cambia el monto de un gasto dividido sin recalcular');
select throws_ok($$ do $x$ begin
    update public.division set porcentaje = 50 where gasto_id = '9a000000-0000-0000-0000-000000000001';
    set constraints all immediate;
  end $x$ $$, '23514', null, 'Ni se mezclan porcentajes que no suman 100');

-- Menor -----------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '2026-12-02', null,
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}') $$,
  '42501', null, 'Un Menor no escribe divisiones');
select is((select count(*)::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000')), 0, 'Ni ve saldos');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 100, '2026-12-02') $$,
  '42501', null, 'Ni registra pagos');

-- Quién debe a quién (RF-38) ---------------------------------------------------------------------------
-- Ana le debe $300 a Luis (cena de $600 que pagó Luis) y Luis le debe $100 a Ana ($200 que pagó Ana).
reset role;
delete from public.gasto;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select public.guardar_gasto('9a000000-0000-0000-0000-000000000011', true, 'aaaaaaaa-0000-0000-0000-000000000000', 60000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-03', null,
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}');
select public.guardar_gasto('9a000000-0000-0000-0000-000000000012', true, 'aaaaaaaa-0000-0000-0000-000000000000', 20000, null,
  '11111111-1111-1111-1111-111111111111', null, '2026-12-04', null,
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}');
select results_eq($$ select debe_id::text, acreedor_id::text, monto_centavos::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000') $$,
  $$ values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 20000) $$,
  'En neto, Ana le debe $200 a Luis');

-- Liquidar (RF-39) -----------------------------------------------------------------------------------------
create temp table l1 on commit drop as select public.guardar_liquidacion('1a000000-0000-0000-0000-000000000001',
  'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222',
  20000, '2026-12-05') as j;
select is((select j ->> 'creado_por' from l1), '11111111-1111-1111-1111-111111111111', 'Queda quién registró el pago');
select is((select count(*)::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000')), 0,
  'Ana paga $200 a Luis y quedan a mano');
select lives_ok($$ select public.guardar_liquidacion('1a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 20000, '2026-12-05') $$, 'Repetir el pago no falla');
select is((select count(*)::int from public.liquidacion), 1, 'Ni lo duplica');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 100, current_date + 2) $$,
  '22023', null, 'La fecha de un pago no puede ser futura');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 100, '2026-12-05') $$,
  '23514', null, 'Nadie se paga a sí mismo');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 1000000000, '2026-12-05') $$,
  '23514', null, 'Ni un pago de diez millones');
select throws_ok($$ insert into public.liquidacion (familia_id, paga_id, recibe_id, monto_centavos, creado_por) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 100,
   '22222222-2222-2222-2222-222222222222') $$, '42501', null, 'Nadie registra un pago a nombre de otra persona');
select throws_ok($$ update public.liquidacion set monto_centavos = 1 $$, '42501', null, 'Un pago no se edita');

-- Un tercero registra que Luis le pagó $50 a Ana: el saldo cambia de dirección.
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select public.guardar_liquidacion('1a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000',
  '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 5000, '2026-12-06');
select results_eq($$ select debe_id::text, acreedor_id::text, monto_centavos::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000') $$,
  $$ values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 5000) $$,
  'Pagar de más deja la deuda del otro lado');

-- Avisos ----------------------------------------------------------------------------------------------------
reset role;
select results_eq($$ select usuario_id::text, cuerpo from public.aviso where tipo = 'liquidacion' order by usuario_id, cuerpo $$,
  $$ values ('11111111-1111-1111-1111-111111111111', 'Beto registró que Luis te pagó $50.00'),
            ('22222222-2222-2222-2222-222222222222', 'Ana registró que te pagó $200.00'),
            ('22222222-2222-2222-2222-222222222222', 'Beto registró que le pagaste $50.00 a Ana') $$,
  'Avisan a quien pagó y a quien recibió, menos a quien lo registró, y una sola vez aunque se repita');
select is((select datos ->> 'ruta' from public.aviso where tipo = 'liquidacion' limit 1), '/finanzas/saldos',
  'Tocar el aviso abre Quién debe a quién');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select lives_ok($$ insert into public.preferencia_aviso (usuario_id, tipo, activo)
  values ('22222222-2222-2222-2222-222222222222', 'liquidacion', false) $$, 'Luis puede apagar los avisos de pagos (RF-45)');

-- Otra familia -------------------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"55555555-5555-5555-5555-555555555555","role":"authenticated"}', true);
select is((select count(*)::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000')), 0, 'Otra familia no ve saldos ajenos');
select is((select count(*)::int from public.liquidacion), 0, 'Ni sus pagos');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 100, '2026-12-05') $$,
  '42501', null, 'Ni registra pagos en ella');
reset role;
set local role anon;
select throws_ok($$ select * from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000') $$, '42501', null, 'Sin sesión no hay saldos');
reset role;

-- Quien ya salió de la familia (RN-15) ---------------------------------------------------------------------------
delete from public.membresia where usuario_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select debe_id::text, acreedor_id::text, monto_centavos::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000') $$,
  $$ values ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 5000) $$,
  'El saldo con Luis sigue después de que sale');
select lives_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 5000, '2026-12-07') $$,
  'Y Ana le puede pagar');
select is((select count(*)::int from public.saldos_familia('aaaaaaaa-0000-0000-0000-000000000000')), 0, 'Con eso quedan a mano');
select throws_ok($$ select public.guardar_liquidacion(gen_random_uuid(), 'aaaaaaaa-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555', 100, '2026-12-07') $$,
  '23514', null, 'Pero no con alguien que nunca fue de la familia');
select lives_ok($$ select public.guardar_gasto('9a000000-0000-0000-0000-000000000011', false, 'aaaaaaaa-0000-0000-0000-000000000000', 80000, null,
  '22222222-2222-2222-2222-222222222222', null, '2026-12-03', null) $$, 'Un gasto dividido con Luis se corrige aunque ya no esté');
select results_eq($$ select parte_centavos::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000011' order by usuario_id $$,
  $$ values (40000), (40000) $$, 'Y su parte se recalcula');
select throws_ok($$ select public.guardar_gasto(gen_random_uuid(), true, 'aaaaaaaa-0000-0000-0000-000000000000', 1000, null,
  '11111111-1111-1111-1111-111111111111', null, '2026-12-07', null,
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}') $$,
  '23514', null, 'Pero no se le agrega a una división nueva');

-- Bitácora (RNF-11) -------------------------------------------------------------------------------------------------
reset role;
select ok((select count(*) from public.bitacora where tabla = 'division' and registro_id = '9a000000-0000-0000-0000-000000000011'
           and accion = 'update' and actor_id = '11111111-1111-1111-1111-111111111111') >= 2,
  'Los cambios de una división quedan en la bitácora, con el gasto y quién los hizo');
select results_eq($$ select actor_id::text from public.bitacora where tabla = 'liquidacion' and accion = 'insert' order by id $$,
  $$ values ('11111111-1111-1111-1111-111111111111'), ('44444444-4444-4444-4444-444444444444'), ('11111111-1111-1111-1111-111111111111') $$,
  'Cada pago queda en la bitácora con quién lo registró');

select * from finish();
rollback;
