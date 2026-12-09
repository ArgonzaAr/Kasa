-- Pruebas de privacidad por rol (matriz de permisos de la Fase 0, RN-05 a RN-07,
-- ADR-002, ADR-007). Cada intento de ver o tocar lo que no corresponde debe fallar.
begin;
create extension if not exists pgtap with schema extensions;
select plan(59);

-- Datos de prueba (como postgres, sin RLS) ---------------------------------------
-- Familia A: ana (Administradora), luis (Miembro), sofia (Menor). Familia B: beto.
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

insert into public.categoria (id, familia_id, nombre) values
  ('ca000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Comida'),
  ('ca000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000000', 'Comida');
insert into public.cuenta_compartida (id, familia_id, nombre, saldo_inicial_centavos) values
  ('cc000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Cuenta de la casa', 500000);
insert into public.movimiento (cuenta_id, tipo, monto_centavos) values
  ('cc000000-0000-0000-0000-00000000000a', 'deposito', 100000);
insert into public.cuenta_por_pagar (id, familia_id, nombre, monto_centavos, fecha_limite) values
  ('cb000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Luz', 62000, current_date + 3);

-- Gastos de la familia A: uno de la casa, uno para Sofía, uno dividido con Sofía.
insert into public.gasto (id, familia_id, categoria_id, pago_usuario_id, beneficiario_id, monto_centavos) values
  ('9a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-00000000000a', '11111111-1111-1111-1111-111111111111', null, 85000),
  ('9a000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', null, '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', 30000),
  ('9a000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', null, '22222222-2222-2222-2222-222222222222', null, 30000);
insert into public.division (gasto_id, usuario_id, parte_centavos) values
  ('9a000000-0000-0000-0000-000000000003', '22222222-2222-2222-2222-222222222222', 10000),
  ('9a000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 10000),
  ('9a000000-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', 10000);
insert into public.liquidacion (familia_id, paga_id, recibe_id, monto_centavos) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 10000),
  ('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 5000);
insert into public.asignacion (familia_id, menor_id, monto_centavos, concepto) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 20000, 'Domingo');

-- Notas, listas y eventos
insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Clave del wifi'),
  ('a0000000-0000-0000-0000-000000000002', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Regalo sorpresa para Ana'),
  ('a0000000-0000-0000-0000-000000000003', 'bbbbbbbb-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'familiar', 'Nota de la familia B'),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'familiar', 'Horario de Luis');
insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo) values
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Súper', 'compras'),
  ('b0000000-0000-0000-0000-000000000002', null, '33333333-3333-3333-3333-333333333333', 'personal', 'Mis pendientes', 'tareas');
insert into public.articulo_lista (id, lista_id, texto, precio_centavos, cantidad) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Leche', 2800, 2),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Tarea de mate', null, null);
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Cita con el dentista', now() + interval '1 day'),
  ('e0000000-0000-0000-0000-000000000002', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Cita personal', now() + interval '2 days');
insert into public.movimiento_personal (usuario_id, tipo, monto_centavos) values
  ('22222222-2222-2222-2222-222222222222', 'ingreso', 1500000);

-- Anónimo -------------------------------------------------------------------------
set local role anon;
select throws_ok($$ select * from public.familia $$, '42501', null, 'Sin sesión no se lee nada');
select throws_ok($$ select * from public.gasto $$, '42501', null, 'Sin sesión no se leen gastos');

-- Otra familia: Beto no ve nada de la familia A ----------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.familia), 1, 'Beto solo ve su familia');
select is((select count(*)::int from public.membresia), 1, 'Beto no ve integrantes de otra familia');
select is((select count(*)::int from public.usuario), 1, 'Beto no ve perfiles de otra familia');
select is((select count(*)::int from public.nota), 1, 'Beto no ve notas de otra familia');
select is((select count(*)::int from public.lista), 0, 'Beto no ve listas de otra familia');
select is((select count(*)::int from public.articulo_lista), 0, 'Beto no ve artículos de otra familia');
select is((select count(*)::int from public.evento), 0, 'Beto no ve eventos de otra familia');
select is((select count(*)::int from public.gasto), 0, 'Beto no ve gastos de otra familia');
select is((select count(*)::int from public.division), 0, 'Beto no ve divisiones de otra familia');
select is((select count(*)::int from public.cuenta_compartida), 0, 'Beto no ve cuentas de otra familia');
select is((select count(*)::int from public.movimiento), 0, 'Beto no ve movimientos de otra familia');
select is((select count(*)::int from public.categoria), 1, 'Beto solo ve sus categorías');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, titulo)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'Intruso') $$,
  '42501', null, 'Beto no puede escribir en la familia A');
select throws_ok($$ insert into public.gasto (familia_id, monto_centavos, creado_por)
                    values ('bbbbbbbb-0000-0000-0000-000000000000', 100, '11111111-1111-1111-1111-111111111111') $$,
  '42501', null, 'Nadie registra un gasto como si lo hubiera creado otra persona');
select throws_ok($$ insert into public.gasto (familia_id, pago_usuario_id, monto_centavos)
                    values ('bbbbbbbb-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 100) $$,
  '23514', null, 'Un gasto no puede apuntar a una persona de otra familia');
select throws_ok($$ insert into public.gasto (familia_id, categoria_id, monto_centavos)
                    values ('bbbbbbbb-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-00000000000a', 100) $$,
  '23514', null, 'Un gasto no puede usar la categoría de otra familia');

-- Lo Personal solo lo ve su dueño, ni el Administrador (RN-06) -------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000002'), 0,
  'La Administradora no ve la nota personal de Luis');
select is((select count(*)::int from public.evento where id = 'e0000000-0000-0000-0000-000000000002'), 0,
  'La Administradora no ve el evento personal de Luis');
select is((select count(*)::int from public.lista where id = 'b0000000-0000-0000-0000-000000000002'), 0,
  'La Administradora no ve la lista personal de Sofía');
select is((select count(*)::int from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000002'), 0,
  'Ni sus artículos');
select is((select count(*)::int from public.movimiento_personal), 0,
  'La Administradora no ve las finanzas personales de nadie');
select throws_ok($$ insert into public.movimiento_personal (usuario_id, tipo, monto_centavos)
                    values ('22222222-2222-2222-2222-222222222222', 'gasto', 100) $$,
  '42501', null, 'Nadie escribe en las finanzas personales de otro');
select is((select count(*)::int from public.gasto), 3, 'La Administradora ve los gastos de la casa');
select is((select count(*)::int from public.bitacora where tabla = 'gasto'), 3, 'Los adultos ven la bitácora');
select throws_ok($$ update public.nota set visibilidad = 'personal', familia_id = null
                    where id = 'a0000000-0000-0000-0000-000000000004' $$,
  '42501', null, 'Solo el dueño cambia algo de Familiar a Personal (RN-05)');
select throws_ok($$ update public.nota set duenio_id = '11111111-1111-1111-1111-111111111111'
                    where id = 'a0000000-0000-0000-0000-000000000004' $$,
  '42501', null, 'El dueño de una nota no se cambia');
update public.nota set titulo = 'Horario de Luis (revisado)' where id = 'a0000000-0000-0000-0000-000000000004';
select is((select titulo from public.nota where id = 'a0000000-0000-0000-0000-000000000004'), 'Horario de Luis (revisado)',
  'Un adulto puede editar las notas familiares de otros');

-- Luis ve su propio dinero personal
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.movimiento_personal), 1, 'Luis ve sus finanzas personales');
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000002'), 1,
  'Luis ve su nota personal');

-- El Menor: listas, notas y calendario sí; dinero solo lo suyo (RN-07) -----------
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.nota), 2, 'Sofía ve las notas familiares (no la personal de Luis)');
select is((select count(*)::int from public.evento), 1, 'Sofía ve el calendario familiar');
select is((select count(*)::int from public.lista), 2, 'Sofía ve las listas familiares y la suya');
select results_eq($$ select id::text from public.gasto order by id $$,
  $$ values ('9a000000-0000-0000-0000-000000000002'), ('9a000000-0000-0000-0000-000000000003') $$,
  'Sofía solo ve el gasto hecho para ella y el que se dividió con ella');
select is((select count(*)::int from public.division), 1, 'De una división, Sofía solo ve su parte');
select is((select count(*)::int from public.liquidacion), 1, 'Sofía solo ve las liquidaciones que la incluyen');
select is((select count(*)::int from public.asignacion), 1, 'Sofía ve su domingo');
select is((select count(*)::int from public.cuenta_por_pagar), 0, 'Sofía no ve las cuentas por pagar');
select is((select count(*)::int from public.cuenta_compartida), 0, 'Sofía no ve las cuentas compartidas');
select is((select count(*)::int from public.movimiento), 0, 'Sofía no ve movimientos de cuentas');
select is((select count(*)::int from public.bitacora), 0, 'Sofía no ve la bitácora');
select is((select count(*)::int from public.categoria), 1, 'Sofía ve las categorías para sus gastos');
select lives_ok($$ insert into public.gasto (familia_id, pago_usuario_id, beneficiario_id, monto_centavos, nota)
                   values ('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333',
                           '33333333-3333-3333-3333-333333333333', 5000, 'Papelería') $$,
  'Sofía registra un gasto propio (RF-41)');
select throws_ok($$ insert into public.gasto (familia_id, pago_usuario_id, beneficiario_id, monto_centavos)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111',
                            '33333333-3333-3333-3333-333333333333', 5000) $$,
  '42501', null, 'Sofía no registra gastos a nombre de otra persona');
select throws_ok($$ insert into public.cuenta_por_pagar (familia_id, nombre, monto_centavos, fecha_limite)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', 'Internet', 50000, current_date) $$,
  '42501', null, 'Sofía no crea cuentas por pagar');
update public.nota set titulo = 'Cambio de Sofía' where id = 'a0000000-0000-0000-0000-000000000001';
select is((select titulo from public.nota where id = 'a0000000-0000-0000-0000-000000000001'), 'Clave del wifi',
  'Sofía no edita notas familiares de otros');
delete from public.evento where id = 'e0000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.evento where id = 'e0000000-0000-0000-0000-000000000001'), 1,
  'Sofía no borra eventos de otros');
select lives_ok($$ insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000001', 'Pan') $$,
  'Sofía agrega artículos a la lista familiar');
select throws_ok($$ update public.articulo_lista set gasto_id = '9a000000-0000-0000-0000-000000000001'
                    where id = 'c0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Ligar un artículo a un gasto solo se hace con la función de registrar compra (RN-17)');

-- Perfil (ADR-007): lo ve la familia, solo lo edita su dueño ----------------------
select is((select count(*)::int from public.usuario), 3, 'Sofía ve los perfiles de su familia');
update public.usuario set nombre = 'Hackeado' where id = '11111111-1111-1111-1111-111111111111';
select is((select nombre from public.usuario where id = '11111111-1111-1111-1111-111111111111'), 'Ana',
  'Nadie edita el perfil de otra persona');
select lives_ok($$ update public.usuario set color = 'verde', nombre = 'Sofi' where id = '33333333-3333-3333-3333-333333333333' $$,
  'Sofía edita su propio perfil');
select throws_ok($$ update public.usuario set color = 'rojo' where id = '33333333-3333-3333-3333-333333333333' $$,
  '22P02', null, 'Solo se aceptan colores de la lista fija');

-- Fotos (bucket privado avatares)
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('avatares', '33333333-3333-3333-3333-333333333333/avatar.jpg') $$,
  'Sofía sube su foto en su carpeta');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('avatares', '11111111-1111-1111-1111-111111111111/avatar.jpg') $$,
  '42501', null, 'Nadie sube una foto en la carpeta de otro');

set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 1, 'La familia ve la foto de Sofía');
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'avatares'), 0, 'Otra familia no ve la foto de Sofía');

-- Cambio de rol al instante (RF-07, supuesto T1) ---------------------------------
reset role;
update public.membresia set rol = 'menor' where usuario_id = '22222222-2222-2222-2222-222222222222';
set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.cuenta_por_pagar), 0,
  'Al pasar a Menor, Luis deja de ver las finanzas familiares en la siguiente consulta');

select * from finish();
rollback;
