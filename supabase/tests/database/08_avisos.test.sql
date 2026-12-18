-- Notificaciones (SPEC 05): recordatorios que se mueven con su evento, avisos de listas y
-- de familia, la cola de envío, el registro del teléfono, permisos y el planificador.
begin;
create extension if not exists pgtap with schema extensions;
select plan(33);

-- Datos (como postgres, sin RLS): ana (Administradora), luis (Miembro), sofia (Menor).
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',  now(), '{"nombre":"Ana"}',   'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx', now(), '{"nombre":"Luis"}',  'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofia@menores.kasa.app', now(), '{"nombre":"Sofía"}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx', now(), '{"nombre":"Beto"}',  'authenticated', 'authenticated');
insert into public.familia (id, nombre, zona_horaria) values ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A', 'America/Mexico_City');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor');

-- Familia --------------------------------------------------------------------------------
select is((select count(*)::int from public.aviso where tipo = 'familia' and usuario_id = '11111111-1111-1111-1111-111111111111'), 2,
  'Ana (Administradora) recibe un aviso por cada persona que entra');
select is((select cuerpo from public.aviso where tipo = 'familia' order by creado_en, cuerpo limit 1), 'Luis se unió a la familia',
  'El aviso dice quién se unió');
select is((select count(*)::int from public.aviso where tipo = 'familia' and usuario_id <> '11111111-1111-1111-1111-111111111111'), 0,
  'Ni quien entra ni los Miembros reciben el aviso de familia');
select is((select datos ->> 'ruta' from public.aviso where tipo = 'familia' limit 1), '/familia', 'Tocarlo abre Mi familia');

-- Mover un evento mueve los recordatorios de todos ------------------------------------------
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Cena', '2030-12-24 20:00-06');
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio, todo_el_dia) values
  ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Posada', '2030-12-20 12:00Z', true);
insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values
  ('22222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000001', '1 hour', '2030-12-24 19:00-06'),
  ('33333333-3333-3333-3333-333333333333', 'e0000000-0000-0000-0000-000000000001', '0', '2030-12-24 20:00-06'),
  ('22222222-2222-2222-2222-222222222222', 'e0000000-0000-0000-0000-000000000002', '1 day', '2030-12-19 09:00-06');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
update public.evento set inicio = '2030-12-25 21:00-06' where id = 'e0000000-0000-0000-0000-000000000001';
update public.evento set inicio = '2030-12-21 12:00Z' where id = 'e0000000-0000-0000-0000-000000000002';
reset role;
select is((select enviar_en from public.recordatorio where usuario_id = '22222222-2222-2222-2222-222222222222' and evento_id = 'e0000000-0000-0000-0000-000000000001'),
  '2030-12-25 20:00-06'::timestamptz, 'Ana mueve la cena y el recordatorio de Luis (1 hora antes) se mueve con ella');
select is((select enviar_en from public.recordatorio where usuario_id = '33333333-3333-3333-3333-333333333333'),
  '2030-12-25 21:00-06'::timestamptz, 'Y también el de Sofía (al momento)');
select is((select enviar_en from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000002'),
  '2030-12-20 09:00 America/Mexico_City'::timestamptz, 'Uno de todo el día, 1 día antes, avisa a las 9:00 de la zona de la familia');

-- Recordatorios que llegan a su hora ---------------------------------------------------------
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, tipo, inicio, todo_el_dia, regla_repeticion) values
  ('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Cumpleaños de la abuela', 'cumpleanios',
   '1950-01-01 12:00Z', true, 'FREQ=YEARLY'),
  ('e0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Dentista', 'evento',
   now() + interval '5 minutes', false, null),
  ('e0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Junta vieja', 'evento',
   now() - interval '3 hours', false, null);
insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en) values
  ('11111111-1111-1111-1111-111111111111', 'e0000000-0000-0000-0000-000000000004', '10 minutes', now() - interval '5 minutes'),
  ('11111111-1111-1111-1111-111111111111', 'e0000000-0000-0000-0000-000000000003', '1 day', now() - interval '1 minute'),
  ('11111111-1111-1111-1111-111111111111', 'e0000000-0000-0000-0000-000000000005', '0', now() - interval '3 hours');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ select public.avisos_preparar() $$, '42501', null, 'Una persona no puede disparar los envíos');
select throws_ok($$ select count(*) from public.envio_push $$, '42501', null, 'Ni leer el registro de envíos');
reset role;

set local role service_role;
select is(public.avisos_preparar(), 3, 'La función programada toma los tres recordatorios vencidos');
reset role;
select is((select cuerpo from public.aviso where tipo = 'recordatorio' and titulo = 'Dentista'), 'Hoy a las '
  || to_char((now() + interval '5 minutes') at time zone 'America/Mexico_City', 'FMHH12:MI')
  || case when extract(hour from (now() + interval '5 minutes') at time zone 'America/Mexico_City') < 12 then ' a. m.' else ' p. m.' end,
  'El aviso dice cuándo es, en la hora de la familia');
select ok((select enviado from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000004'), 'El recordatorio queda enviado');
select ok((select not enviado and enviar_en > now() from public.recordatorio where evento_id = 'e0000000-0000-0000-0000-000000000003'),
  'Uno anual queda programado para su siguiente vez');
select ok((select cuerpo like '%, todo el día' from public.aviso where titulo = 'Cumpleaños de la abuela'), 'El de todo el día lo dice');
select ok((select enviado_en is not null from public.aviso where titulo = 'Junta vieja'),
  'Uno con más de 1 hora de atraso queda en la bandeja sin push');
set local role service_role;
select is(public.avisos_preparar(), 0, 'Una segunda llamada no repite nada');
reset role;

-- Listas -------------------------------------------------------------------------------------
insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo) values
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Súper', 'compras'),
  ('b0000000-0000-0000-0000-000000000002', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Mis pendientes', 'tareas');
set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000001', 'Leche');
reset role;
select is((select cuerpo from public.aviso where tipo = 'lista' and usuario_id = '11111111-1111-1111-1111-111111111111'),
  'Luis agregó Leche a Súper', 'Luis agrega Leche a Súper y Ana recibe el aviso');
select is((select count(*)::int from public.aviso where tipo = 'lista'), 2, 'También Sofía; Luis no se avisa a sí mismo');
set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000001', 'Pan'), ('b0000000-0000-0000-0000-000000000001', 'Huevo');
insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000002', 'Llamar al plomero');
reset role;
select is((select count(*)::int from public.aviso where tipo = 'lista'), 2, 'Tres artículos seguidos dan un solo aviso por persona');
select is((select cuerpo from public.aviso where tipo = 'lista' and usuario_id = '11111111-1111-1111-1111-111111111111'),
  'Luis agregó 3 cosas a Súper', 'El aviso dice cuántas cosas agregó');
select is((select count(*)::int from public.aviso where cuerpo like '%Mis pendientes%'), 0, 'Una lista personal no avisa a nadie');

-- Teléfonos ----------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ select public.registrar_dispositivo('ExponentPushToken[ana-1]', 'android') $$, 'Ana registra su teléfono');
select throws_ok($$ select public.registrar_dispositivo('no-es-token', 'android') $$, '22023', null, 'Un token que no es de Expo se rechaza');
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select lives_ok($$ select public.registrar_dispositivo('ExponentPushToken[compartido]', 'ios') $$, 'Beto registra un teléfono');
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select public.registrar_dispositivo('ExponentPushToken[compartido]', 'ios');
reset role;
select is((select usuario_id from public.dispositivo_push where token_expo = 'ExponentPushToken[compartido]'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'Si Luis entra en ese teléfono, sus avisos le llegan a él');

-- Cola de envío ------------------------------------------------------------------------------
insert into public.preferencia_aviso (usuario_id, tipo, activo) values ('11111111-1111-1111-1111-111111111111', 'lista', false);
update public.aviso set actualizado_en = now() - interval '3 minutes' where tipo = 'lista';
set local role service_role;
create temp table por_enviar on commit drop as select * from public.avisos_por_enviar(500);
reset role;
select ok(exists (select 1 from por_enviar where titulo = 'Dentista' and dispositivos -> 0 ->> 'token' = 'ExponentPushToken[ana-1]'),
  'El recordatorio de Ana sale para su teléfono');
select ok(not exists (select 1 from por_enviar where cuerpo like 'Luis agregó%'),
  'Ana apagó Listas y Sofía no tiene teléfono: ningún aviso de lista sale por push');
select is((select count(*)::int from public.aviso where enviado_en is null), 0, 'Todo lo tomado queda marcado, salga o no por push');
select ok(not exists (select 1 from por_enviar where titulo = 'Junta vieja'), 'Lo atrasado no se manda');

set local role service_role;
select public.avisos_registrar_envios(jsonb_build_array(
  jsonb_build_object('aviso', (select aviso_id from por_enviar where titulo = 'Dentista'),
    'dispositivo', (select id from public.dispositivo_push where token_expo = 'ExponentPushToken[ana-1]'),
    'ticket', null, 'estado', 'error', 'detalle', 'DeviceNotRegistered')));
reset role;
select is((select count(*)::int from public.dispositivo_push where token_expo = 'ExponentPushToken[ana-1]'), 0,
  'Un teléfono que Expo ya no reconoce se borra');

-- Bandeja ------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.aviso), 1, 'Sofía solo ve sus avisos');
update public.aviso set leido = true;
select ok((select leido from public.aviso limit 1), 'Y los marca como leídos');
reset role;

-- Planificador -------------------------------------------------------------------------------
select is((select schedule from cron.job where jobname = 'avisos'), '* * * * *', 'La función de avisos corre cada minuto');

select * from finish();
rollback;
