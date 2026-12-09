-- Al quitar o eliminar una cuenta, lo familiar se queda con su nombre (RN-15, T6, T10).
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofi@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor');
insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'familiar', 'Nota familiar de Sofía'),
  ('a0000000-0000-0000-0000-000000000002', null, '33333333-3333-3333-3333-333333333333', 'personal', 'Diario de Sofía');
insert into public.gasto (id, familia_id, pago_usuario_id, monto_centavos) values
  ('9a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 85000);
insert into public.movimiento_personal (usuario_id, tipo, monto_centavos) values
  ('33333333-3333-3333-3333-333333333333', 'gasto', 100);

-- Luis sale de la familia
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.quitar_miembro('22222222-2222-2222-2222-222222222222') $$, 'Ana quita a Luis');
select is((select nombre from public.integrante_historico where usuario_id = '22222222-2222-2222-2222-222222222222'), 'Luis',
  'La familia sigue viendo el nombre de Luis');
select is((select pago_usuario_id::text from public.gasto where id = '9a000000-0000-0000-0000-000000000001'),
  '22222222-2222-2222-2222-222222222222', 'El gasto conserva quién pagó');

-- Se elimina la cuenta de Sofía (como lo hace la función menores)
reset role;
delete from auth.users where id = '33333333-3333-3333-3333-333333333333';
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000001'), 1,
  'La nota familiar de Sofía se queda en la familia');
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000002'), 0,
  'Su nota personal se borra');
select is((select count(*)::int from public.movimiento_personal where usuario_id = '33333333-3333-3333-3333-333333333333'), 0,
  'Sus finanzas personales se borran');
select is((select count(*)::int from public.membresia where usuario_id = '33333333-3333-3333-3333-333333333333'), 0,
  'Ya no es integrante');
select ok((select dado_de_baja_en is not null and color is null and nombre = '' from public.usuario
           where id = '33333333-3333-3333-3333-333333333333'), 'Su perfil queda vacío y dado de baja');
select is((select nombre from public.integrante_historico where usuario_id = '33333333-3333-3333-3333-333333333333'), 'Sofía',
  'Su nombre queda en el historial de la familia');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.integrante_historico), 2, 'Ana ve a los ex integrantes de su familia');
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.integrante_historico), 0, 'Quien ya salió no ve el historial');

-- El último Administrador no puede eliminar su cuenta sin nombrar a otro
reset role;
insert into public.membresia (usuario_id, familia_id, rol) values
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro');
select is((select count(*)::int from public.integrante_historico where usuario_id = '22222222-2222-2222-2222-222222222222'), 0,
  'Si Luis vuelve a la familia deja de contar como ex integrante');
set constraints all immediate;
select throws_ok($$ delete from auth.users where id = '11111111-1111-1111-1111-111111111111' $$, 'P0001', null,
  'El último Administrador no elimina su cuenta sin nombrar a otro (RN-02)');

select * from finish();
rollback;
