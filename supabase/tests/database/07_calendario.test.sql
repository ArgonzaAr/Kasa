-- Calendario (SPEC 03): no hay migración nueva; se comprueba que lo que ya existe desde la
-- Fase 2 cubre los permisos de eventos por rol y que el recordatorio es de cada quien.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- Datos (como postgres, sin RLS): ana (Administradora), luis (Miembro), sofia (Menor).
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor');
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Cena', '2030-12-24 20:00-06'),
  ('e0000000-0000-0000-0000-000000000002', null, '11111111-1111-1111-1111-111111111111', 'personal', 'Regalo', '2030-12-20 12:00-06');

select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'evento'),
  'Los eventos se publican en Realtime');

-- Sofía (Menor) -------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select lives_ok($$ insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio)
  values ('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'familiar', 'Festival', '2030-05-10 09:00-06') $$,
  'El Menor crea un evento familiar');
update public.evento set titulo = 'Festival de primavera' where id = 'e0000000-0000-0000-0000-000000000003';
select is((select titulo from public.evento where id = 'e0000000-0000-0000-0000-000000000003'), 'Festival de primavera', 'El Menor edita su evento');
update public.evento set titulo = 'Cambiado' where id = 'e0000000-0000-0000-0000-000000000001';
select is((select titulo from public.evento where id = 'e0000000-0000-0000-0000-000000000001'), 'Cena', 'El Menor no edita el evento de otra persona');
select throws_ok($$ insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'A nombre de Ana', now()) $$,
  '42501', null, 'Nadie crea eventos a nombre de otra persona');

-- Luis (Miembro) ------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.evento), 2, 'Luis ve los dos eventos familiares, no el personal de Ana');
update public.evento set titulo = 'Cena de Navidad' where id = 'e0000000-0000-0000-0000-000000000001';
select is((select titulo from public.evento where id = 'e0000000-0000-0000-0000-000000000001'), 'Cena de Navidad', 'Un adulto edita un evento familiar de otra persona');
select throws_ok($$ update public.evento set visibilidad = 'personal', familia_id = null where id = 'e0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Pero solo el dueño lo vuelve Personal');
select lives_ok($$ insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en)
  values ('22222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000001', '1 day', '2030-12-23 20:00-06') $$,
  'Luis guarda su recordatorio de un evento familiar');
select is((select anticipacion::text from public.recordatorio), '1 day', 'La antelación se lee como la espera la app');
select throws_ok($$ insert into public.recordatorio (usuario_id, evento_id, enviar_en)
  values ('11111111-1111-1111-1111-111111111111', 'e0000000-0000-0000-0000-000000000001', now()) $$,
  '42501', null, 'No pone recordatorios a nombre de Ana');
select throws_ok($$ insert into public.recordatorio (usuario_id, evento_id, enviar_en)
  values ('22222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000002', now()) $$,
  '42501', null, 'Ni sobre un evento que no puede ver');

-- Ana (Administradora) ------------------------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.recordatorio), 0, 'Ana no ve el recordatorio de Luis, ni como Administradora');
delete from public.recordatorio;
select lives_ok($$ insert into public.evento (familia_id, duenio_id, visibilidad, titulo, tipo, inicio, todo_el_dia, regla_repeticion)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Cumpleaños de la abuela', 'cumpleanios', '1952-12-15 12:00+00', true, 'FREQ=YEARLY') $$,
  'Se guarda un cumpleaños anual de alguien que no está en la familia');
select throws_ok($$ insert into public.evento (familia_id, duenio_id, visibilidad, titulo, inicio, fin)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Al revés', '2030-01-02', '2030-01-01') $$,
  '23514', null, 'Un evento no termina antes de empezar');

reset role;
select is((select count(*)::int from public.recordatorio), 1, 'Ana tampoco pudo borrar el recordatorio de Luis');
delete from public.evento where id = 'e0000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.recordatorio), 0, 'Al borrar el evento se van sus recordatorios');

select * from finish();
rollback;
