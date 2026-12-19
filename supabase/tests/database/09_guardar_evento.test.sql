-- Guardar un evento en un solo viaje (SPEC 06): crea o edita, guarda o quita mi recordatorio,
-- se puede repetir sin duplicar y respeta los permisos de evento y recordatorio.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated');
insert into public.familia (id, nombre, zona_horaria) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A', 'America/Mexico_City');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor');
update public.usuario set color = 'morado' where id = '11111111-1111-1111-1111-111111111111';

select ok(exists (select 1 from pg_indexes where indexname = 'recordatorio_persona_evento_idx'), 'Un recordatorio por persona y evento');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Crear con recordatorio, en un viaje.
create temp table r1 on commit drop as select public.guardar_evento('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cena', 'evento', '2030-12-24 20:00-06', null, false, null, 'familiar', '1 day') as j;
select is((select j ->> 'titulo' from r1), 'Cena', 'Ana crea un evento con una sola llamada');
select is((select j -> 'duenio' ->> 'color' from r1), 'morado', 'La respuesta trae el color de su dueña, para pintarlo');
select is((select enviar_en from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000001'),
  '2030-12-23 20:00-06'::timestamptz, 'Y su recordatorio "1 día antes", en la misma llamada');

-- Repetir la misma llamada (un reintento) no duplica.
select public.guardar_evento('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cena', 'evento', '2030-12-24 20:00-06', null, false, null, 'familiar', '1 day');
select is((select count(*)::int from public.evento where id = 'e0000000-0000-0000-0000-000000000001'), 1, 'Reintentar no crea un evento de más');
select is((select count(*)::int from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000001'), 1, 'Ni un recordatorio de más');

-- Editar mueve el recordatorio; "Ninguno" lo quita.
select public.guardar_evento('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cena de Navidad', 'evento', '2030-12-25 21:00-06', null, false, null, 'familiar', '1 hour');
select is((select enviar_en from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000001'),
  '2030-12-25 20:00-06'::timestamptz, 'Editar la hora y la antelación mueve el recordatorio');
select is((select titulo from public.evento where id = 'e0000000-0000-0000-0000-000000000001'), 'Cena de Navidad', 'Y cambia el evento');
select public.guardar_evento('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cena de Navidad', 'evento', '2030-12-25 21:00-06', null, false, null, 'familiar', null);
select is((select count(*)::int from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000001'), 0, '"Ninguno" quita el recordatorio');

-- Todo el día y anual.
select public.guardar_evento('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Posada', 'evento', '2030-12-20 12:00Z', null, true, null, 'familiar', '1 day');
select is((select enviar_en from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000002'),
  '2030-12-19 09:00 America/Mexico_City'::timestamptz, 'Todo el día, 1 día antes: a las 9:00 de la zona de la familia');
select public.guardar_evento('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cumpleaños de la abuela', 'cumpleanios', '1950-03-01 12:00Z', null, true, 'FREQ=YEARLY', 'familiar', '0');
select ok((select enviar_en > now() and not enviado from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000003'),
  'Un anual queda para su próxima vez');

-- Personal: sin familia.
select public.guardar_evento('e0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Regalo', 'evento', '2030-12-20 12:00-06', null, false, null, 'personal', null);
select ok((select familia_id is null from public.evento where id = 'e0000000-0000-0000-0000-000000000004'), 'Lo personal se guarda sin familia');

-- Permisos ------------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select throws_ok($$ select public.guardar_evento('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Cambiado', 'evento', '2030-12-25 21:00-06', null, false, null, 'familiar', null) $$,
  '42501', null, 'Un Menor no edita el evento de otra persona');
select throws_ok($$ select public.guardar_evento('e0000000-0000-0000-0000-000000000004', null,
  'Mío', 'evento', '2030-12-20 12:00-06', null, false, null, 'personal', null) $$,
  null, null, 'Ni toca uno personal ajeno que no puede ver');
select lives_ok($$ select public.guardar_evento('e0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000',
  'Festival', 'evento', '2030-05-10 09:00-06', null, false, null, 'familiar', '10 minutes') $$,
  'Pero sí crea los suyos, con su recordatorio');
select is((select duenio_id from public.evento where id = 'e0000000-0000-0000-0000-000000000005'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'El dueño siempre es quien llama, nunca otra persona');

select * from finish();
rollback;
