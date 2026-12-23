-- Metas de las cuentas compartidas (SPEC 23): columna opcional con su rango, que un update sin
-- ella (APK anterior) la conserva y que solo los adultos de la familia la ven y la cambian.
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx', now(), '{"nombre":"Beto"}',  'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok($$ insert into public.cuenta_compartida (id, familia_id, nombre, saldo_inicial_centavos, meta_centavos)
  values ('cc000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Vacaciones', 1240000, 2000000) $$,
  'Ana crea Vacaciones con meta de $20,000');
select lives_ok($$ insert into public.cuenta_compartida (id, familia_id, nombre)
  values ('cc000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', 'Nómina') $$,
  'Una cuenta sin meta sigue siendo válida');
select is((select meta_centavos from public.cuenta_compartida where id = 'cc000000-0000-0000-0000-000000000002'), null::public.centavos,
  'Sin meta, la columna queda nula');
select throws_ok($$ update public.cuenta_compartida set meta_centavos = 0 where id = 'cc000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Una meta de 0 se rechaza');
select throws_ok($$ update public.cuenta_compartida set meta_centavos = 1000000000 where id = 'cc000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Ni una de más de $9,999,999.99');

-- El APK anterior edita la cuenta sin mandar la meta.
update public.cuenta_compartida set nombre = 'Viaje', banco = null, ultimos4 = null, saldo_inicial_centavos = 1240000
  where id = 'cc000000-0000-0000-0000-000000000001';
select is((select meta_centavos::bigint from public.cuenta_compartida where id = 'cc000000-0000-0000-0000-000000000001'), 2000000::bigint,
  'Editar sin la columna conserva la meta');
update public.cuenta_compartida set meta_centavos = null where id = 'cc000000-0000-0000-0000-000000000001';
select is((select meta_centavos from public.cuenta_compartida where id = 'cc000000-0000-0000-0000-000000000001'), null::public.centavos,
  'Ana quita la meta');
update public.cuenta_compartida set meta_centavos = 2000000 where id = 'cc000000-0000-0000-0000-000000000001';

-- Sofía (Menor) no ve cuentas ni metas, ni las cambia.
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.cuenta_compartida where meta_centavos is not null), 0, 'Sofía (Menor) no ve las metas');
update public.cuenta_compartida set meta_centavos = 1 where id = 'cc000000-0000-0000-0000-000000000001';

-- Beto, de otra familia, tampoco.
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.cuenta_compartida), 0, 'Beto (otra familia) no ve las cuentas');
update public.cuenta_compartida set meta_centavos = 1 where id = 'cc000000-0000-0000-0000-000000000001';

reset role;
select is((select meta_centavos::bigint from public.cuenta_compartida where id = 'cc000000-0000-0000-0000-000000000001'), 2000000::bigint,
  'Ni Sofía ni Beto cambiaron la meta');

select * from finish();
rollback;
