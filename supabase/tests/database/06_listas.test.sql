-- Listas familiares y personales (Fase 3, Sprint 1; RF-19 a RF-21, RF-47, RF-48, RN-05,
-- RN-06, RN-17) y la migración 20261216140001. Matriz de permisos de la Fase 0: las
-- listas familiares y sus artículos los ven, crean y editan Administrador, Miembro y
-- Menor; las personales solo su dueño, ni el Administrador.
begin;
create extension if not exists pgtap with schema extensions;
select plan(45);

-- Personas de prueba ---------------------------------------------------------
-- ana: Administradora de A | luis: Miembro de A | sofi: Menor de A | beto: Administrador de B
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role) values
  ('11111111-1111-1111-1111-111111111111', 'ana@prueba.mx',         now(), '{"nombre":"Ana"}',                'authenticated', 'authenticated'),
  ('22222222-2222-2222-2222-222222222222', 'luis@prueba.mx',        now(), '{"nombre":"Luis"}',               'authenticated', 'authenticated'),
  ('33333333-3333-3333-3333-333333333333', 'sofi@menores.kasa.app', now(), '{"nombre":"Sofía","menor":true}', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-4444-444444444444', 'beto@prueba.mx',        now(), '{"nombre":"Beto"}',               'authenticated', 'authenticated');
insert into public.familia (id, nombre) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'Familia A'),
  ('bbbbbbbb-0000-0000-0000-000000000000', 'Familia B');
insert into public.membresia (usuario_id, familia_id, rol) values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000000', 'administrador'),
  ('22222222-2222-2222-2222-222222222222', 'aaaaaaaa-0000-0000-0000-000000000000', 'miembro'),
  ('33333333-3333-3333-3333-333333333333', 'aaaaaaaa-0000-0000-0000-000000000000', 'menor'),
  ('44444444-4444-4444-4444-444444444444', 'bbbbbbbb-0000-0000-0000-000000000000', 'administrador');

insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo) values
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Súper', 'compras'),
  ('b0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Por hacer', 'tareas'),
  ('b0000000-0000-0000-0000-000000000003', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Regalos de Luis', 'otra'),
  ('b0000000-0000-0000-0000-000000000004', null, '33333333-3333-3333-3333-333333333333', 'personal', 'Mis pendientes', 'tareas'),
  ('b0000000-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'familiar', 'Súper B', 'compras');
insert into public.articulo_lista (id, lista_id, texto, agregado_por, precio_centavos, cantidad) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Leche', '11111111-1111-1111-1111-111111111111', 2800, 2),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000003', 'Reloj para Ana', '22222222-2222-2222-2222-222222222222', null, null),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004', 'Tarea de mate', '33333333-3333-3333-3333-333333333333', null, null);

set local role authenticated;

-- Tiempo real (RF-21) -----------------------------------------------------------
select ok((select count(*) = 2 from pg_publication_tables
           where pubname = 'supabase_realtime' and schemaname = 'public' and tablename in ('lista', 'articulo_lista')),
  'Listas y artículos se publican en tiempo real');

-- Menor: ve, crea y edita lo familiar; lo personal solo lo suyo ---------------------
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.lista), 3, 'Sofía (Menor) ve las 2 listas familiares y su lista personal');
select is((select count(*)::int from public.lista where id = 'b0000000-0000-0000-0000-000000000003'), 0,
  'Sofía no ve la lista personal de Luis');
select is((select count(*)::int from public.articulo_lista where lista_id = 'b0000000-0000-0000-0000-000000000003'), 0,
  'Sofía no ve los artículos de la lista personal de Luis');
select lives_ok($$ insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo)
  values ('b0000000-0000-0000-0000-000000000006', 'aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'familiar', 'Fiesta', 'otra') $$,
  'Sofía crea una lista familiar');
select lives_ok($$ insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo)
  values ('b0000000-0000-0000-0000-000000000007', null, '33333333-3333-3333-3333-333333333333', 'personal', 'Mis libros', 'otra') $$,
  'Sofía crea una lista personal');
select throws_ok($$ insert into public.lista (familia_id, duenio_id, visibilidad, nombre)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'A nombre de Ana') $$,
  '42501', null, 'Nadie crea una lista a nombre de otra persona');
select throws_ok($$ insert into public.lista (familia_id, duenio_id, visibilidad, nombre)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'personal', 'Personal con familia') $$,
  '23514', null, 'Una lista personal no lleva familia');
select lives_ok($$ insert into public.articulo_lista (id, lista_id, texto, agregado_por)
  values ('c0000000-0000-0000-0000-000000000010', 'b0000000-0000-0000-0000-000000000001', 'Pan', '22222222-2222-2222-2222-222222222222') $$,
  'Sofía agrega un artículo al Súper');
select is((select agregado_por from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000010'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'El artículo queda como agregado por Sofía aunque diga Luis');
select lives_ok($$ insert into public.articulo_lista (id, lista_id, texto, hecho, hecho_por)
  values ('c0000000-0000-0000-0000-000000000011', 'b0000000-0000-0000-0000-000000000002', 'Tender la cama', true, '11111111-1111-1111-1111-111111111111') $$,
  'Sofía agrega un artículo ya hecho');
select is((select hecho_por from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000011'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'Un artículo que nace hecho queda marcado por quien lo agregó');

select lives_ok($$ update public.articulo_lista set hecho = true where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'Sofía marca la leche');
select is((select hecho_por from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000001'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'La leche muestra que la marcó Sofía (RF-20)');
update public.articulo_lista set hecho_por = '11111111-1111-1111-1111-111111111111' where id = 'c0000000-0000-0000-0000-000000000001';
select is((select hecho_por from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000001'),
  '33333333-3333-3333-3333-333333333333'::uuid, 'Nadie cambia a mano quién marcó un artículo');
select throws_ok($$ update public.articulo_lista set agregado_por = '33333333-3333-3333-3333-333333333333' where id = 'c0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Ni quién lo agregó');
select lives_ok($$ update public.articulo_lista set texto = 'Leche deslactosada' where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'Sofía edita un artículo que agregó Ana');

select lives_ok($$ update public.lista set nombre = 'Súper del mes' where id = 'b0000000-0000-0000-0000-000000000001' $$,
  'Sofía renombra una lista familiar de Ana');
select is((select nombre from public.lista where id = 'b0000000-0000-0000-0000-000000000001'), 'Súper del mes', 'El nombre nuevo queda guardado');
select throws_ok($$ update public.lista set visibilidad = 'personal', familia_id = null where id = 'b0000000-0000-0000-0000-000000000001' $$,
  '42501', 'Solo el dueño cambia si algo es Familiar o Personal', 'Sofía no vuelve personal una lista de Ana');
select throws_ok($$ insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000003', 'Espía') $$,
  '42501', null, 'Sofía no agrega artículos a la lista personal de Luis');
-- RLS no lanza error al cambiar o borrar lo que no se ve: no toca nada. Se revisa sin RLS.
update public.lista set nombre = 'Hackeada' where id = 'b0000000-0000-0000-0000-000000000003';
delete from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000002';
reset role;
select is((select nombre from public.lista where id = 'b0000000-0000-0000-0000-000000000003'), 'Regalos de Luis',
  'Sofía no edita la lista personal de Luis');
select is((select count(*)::int from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000002'), 1,
  'Sofía no borra artículos de la lista personal de Luis');
set local role authenticated;
select lives_ok($$ delete from public.lista where id = 'b0000000-0000-0000-0000-000000000006' $$, 'Sofía borra una lista familiar');
select is((select count(*)::int from public.lista where id = 'b0000000-0000-0000-0000-000000000006'), 0, 'La lista Fiesta ya no existe');

-- Precio y cantidad solo en Compras (RF-47, RF-48) --------------------------------
select throws_ok($$ insert into public.articulo_lista (lista_id, texto, precio_centavos) values ('b0000000-0000-0000-0000-000000000002', 'Barrer', 1000) $$,
  '22023', 'El precio y la cantidad solo van en listas de Compras', 'Una lista de Tareas no lleva precio');
select throws_ok($$ update public.articulo_lista set cantidad = 2 where id = 'c0000000-0000-0000-0000-000000000011' $$,
  '22023', 'El precio y la cantidad solo van en listas de Compras', 'Tampoco se le pone cantidad después');
select lives_ok($$ insert into public.articulo_lista (lista_id, texto, precio_centavos, cantidad) values ('b0000000-0000-0000-0000-000000000001', 'Huevo', 4500, 1.5) $$,
  'En Compras un artículo lleva precio y cantidad');
select throws_ok($$ insert into public.articulo_lista (lista_id, texto, precio_centavos) values ('b0000000-0000-0000-0000-000000000001', 'Regalo', -100) $$,
  '23514', null, 'El precio no es negativo');

-- Miembro --------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select lives_ok($$ update public.articulo_lista set hecho = false where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'Luis desmarca la leche');
select is((select hecho_por from public.articulo_lista where id = 'c0000000-0000-0000-0000-000000000001'), null,
  'Al desmarcar ya no dice quién la marcó');
select is((select count(*)::int from public.lista where visibilidad = 'personal'), 1, 'Luis solo ve su lista personal');
select lives_ok($$ update public.lista set visibilidad = 'familiar', familia_id = 'aaaaaaaa-0000-0000-0000-000000000000'
  where id = 'b0000000-0000-0000-0000-000000000003' $$, 'Luis comparte su lista personal con la familia');
select lives_ok($$ update public.lista set visibilidad = 'personal', familia_id = null
  where id = 'b0000000-0000-0000-0000-000000000003' $$, 'Luis la vuelve a hacer personal');
select throws_ok($$ update public.lista set familia_id = 'bbbbbbbb-0000-0000-0000-000000000000', visibilidad = 'familiar'
  where id = 'b0000000-0000-0000-0000-000000000003' $$, '42501', null, 'Luis no comparte su lista con otra familia');

-- Administrador: lo personal de otros tampoco (RN-06) -------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.lista where visibilidad = 'personal'), 0, 'Ana (Administradora) no ve listas personales de nadie');
select is((select count(*)::int from public.articulo_lista where id in ('c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003')), 0,
  'Ana no ve artículos de listas personales ajenas');
delete from public.lista where id in ('b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004');
reset role;
select is((select count(*)::int from public.lista where id in ('b0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000004')), 2,
  'Ana no borra listas personales ajenas');

-- Artículo ya cobrado (RN-17) --------------------------------------------------------
reset role;
insert into public.gasto (id, familia_id, pago_usuario_id, monto_centavos) values
  ('9a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 5600);
update public.articulo_lista set hecho = true, gasto_id = '9a000000-0000-0000-0000-000000000001' where id = 'c0000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select throws_ok($$ update public.articulo_lista set hecho = false where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'P0001', null, 'Un artículo ya registrado como gasto no se desmarca');
select throws_ok($$ update public.articulo_lista set precio_centavos = 100 where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'P0001', null, 'Ni cambia de precio');
select lives_ok($$ update public.articulo_lista set texto = 'Leche entera' where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'Su texto sí se puede corregir');
select throws_ok($$ update public.articulo_lista set gasto_id = null where id = 'c0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Nadie desliga un artículo de su gasto escribiendo directo');

-- Otra familia -------------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.lista), 1, 'Beto solo ve la lista de su familia');
select throws_ok($$ insert into public.articulo_lista (lista_id, texto) values ('b0000000-0000-0000-0000-000000000001', 'Intruso') $$,
  '42501', null, 'Beto no agrega artículos a listas de otra familia');
select throws_ok($$ insert into public.lista (familia_id, duenio_id, visibilidad, nombre)
  values ('aaaaaaaa-0000-0000-0000-000000000000', '44444444-4444-4444-4444-444444444444', 'familiar', 'Intrusa') $$,
  '42501', null, 'Beto no crea listas en otra familia');

select * from finish();
rollback;
