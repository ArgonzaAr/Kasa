-- Notas (Fase 3, Sprint 1; migración 20261216000001). Forma del contenido, límites y
-- permisos por rol: Familiar la ve la familia y la editan su dueño o un adulto; un
-- Menor solo edita o borra las suyas; Personal solo su dueño, ni el Administrador.
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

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

-- Estructura -------------------------------------------------------------------
select is((select column_default from information_schema.columns
           where table_schema = 'public' and table_name = 'nota' and column_name = 'contenido')::text,
  $v$'{"tipo": "texto", "texto": ""}'::jsonb$v$, 'Una nota nueva es de texto y vacía');
select ok(exists (select 1 from pg_publication_tables
                  where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nota'),
  'Las notas se transmiten en vivo (Realtime)');
select ok(privado.contenido_nota_valido('{"tipo":"texto","texto":"Hola"}'), 'Contenido de texto válido');
select ok(privado.contenido_nota_valido('{"tipo":"casillas","casillas":[{"id":"a1","texto":"Leche","hecha":true}]}'),
  'Contenido de casillas válido');
select ok(privado.contenido_nota_valido('{"tipo":"casillas","casillas":[]}'), 'Una nota de casillas puede empezar sin casillas');
select ok(not privado.contenido_nota_valido('{}'), 'El contenido vacío de antes ya no vale');
select ok(not privado.contenido_nota_valido('{"tipo":"texto"}'), 'Texto sin texto no vale');
select ok(not privado.contenido_nota_valido('{"tipo":"texto","texto":"a","extra":1}'), 'No se cuelan campos de más');
select ok(not privado.contenido_nota_valido('{"tipo":"casillas","casillas":[{"id":"a1","texto":"Leche"}]}'),
  'Cada casilla dice si está hecha');
select ok(not privado.contenido_nota_valido('{"tipo":"casillas","casillas":[{"id":"","texto":"Leche","hecha":false}]}'),
  'Cada casilla tiene id');
select ok(not privado.contenido_nota_valido('{"tipo":"casillas","casillas":[{"id":"a1","texto":1,"hecha":false}]}'),
  'El texto de una casilla es texto');
select ok(not privado.contenido_nota_valido('{"tipo":"dibujo"}'), 'Solo hay notas de texto o de casillas');
select ok(not privado.contenido_nota_valido('[]'), 'El contenido es un objeto');
select ok(not privado.contenido_nota_valido(jsonb_build_object('tipo', 'texto', 'texto', repeat('a', 10001))),
  'El texto llega hasta 10,000 caracteres');
select ok(not privado.contenido_nota_valido(jsonb_build_object('tipo', 'casillas', 'casillas',
            (select jsonb_agg(jsonb_build_object('id', i::text, 'texto', 'x', 'hecha', false)) from generate_series(1, 101) i))),
  'Hasta 100 casillas');

-- Notas de la familia A ---------------------------------------------------------
insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo, contenido) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Pendientes de la casa',
   '{"tipo":"casillas","casillas":[{"id":"c1","texto":"Pagar la luz","hecha":false}]}'),
  ('a0000000-0000-0000-0000-000000000002', null, '11111111-1111-1111-1111-111111111111', 'personal', 'Regalo para Luis',
   '{"tipo":"texto","texto":"Unos audífonos"}');

set local role authenticated;

-- Ana (Administradora) ------------------------------------------------------------
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select lives_ok($$ insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo)
                   values ('a0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000',
                           '11111111-1111-1111-1111-111111111111', 'familiar', 'Clave del wifi') $$,
  'Ana crea una nota familiar sin contenido');
select is((select contenido from public.nota where id = 'a0000000-0000-0000-0000-000000000003'),
  '{"tipo":"texto","texto":""}'::jsonb, 'Y queda como nota de texto vacía');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, visibilidad, titulo, contenido)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Mal', '{"tipo":"dibujo"}') $$,
  '23514', null, 'Un contenido que no es texto ni casillas se rechaza');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, visibilidad, titulo)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', repeat('t', 121)) $$,
  '23514', null, 'El título llega hasta 120 caracteres');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, visibilidad, titulo)
                    values (null, '11111111-1111-1111-1111-111111111111', 'familiar', 'Sin familia') $$,
  '42501', null, 'Una nota familiar lleva familia');
update public.nota set fijada = true where id = 'a0000000-0000-0000-0000-000000000003';
select ok((select fijada from public.nota where id = 'a0000000-0000-0000-0000-000000000003'), 'Ana fija una nota');

-- Luis (Miembro) ----------------------------------------------------------------
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.nota), 2, 'Luis ve las dos notas familiares, no la personal de Ana');
update public.nota set contenido = '{"tipo":"casillas","casillas":[{"id":"c1","texto":"Pagar la luz","hecha":true}]}'
  where id = 'a0000000-0000-0000-0000-000000000001';
select is((select contenido #>> '{casillas,0,hecha}' from public.nota where id = 'a0000000-0000-0000-0000-000000000001'), 'true',
  'Un Miembro marca una casilla de una nota familiar de otra persona');
select throws_ok($$ update public.nota set visibilidad = 'personal', familia_id = null
                    where id = 'a0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Pero no la vuelve Personal: eso solo lo hace su dueña');
update public.nota set titulo = 'Me la llevo' where id = 'a0000000-0000-0000-0000-000000000002';
select lives_ok($$ insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo)
                   values ('a0000000-0000-0000-0000-000000000004', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Mi diario') $$,
  'Luis crea una nota personal');

-- Sofía (Menor) -------------------------------------------------------------------
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
select is((select count(*)::int from public.nota), 2, 'Sofía ve las notas familiares, no las personales de nadie');
update public.nota set titulo = 'Cambio de Sofía' where id = 'a0000000-0000-0000-0000-000000000001';
delete from public.nota where id = 'a0000000-0000-0000-0000-000000000003';
select lives_ok($$ insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo, contenido)
                   values ('a0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000',
                           '33333333-3333-3333-3333-333333333333', 'familiar', 'Material para la escuela',
                           '{"tipo":"casillas","casillas":[{"id":"s1","texto":"Cartulina","hecha":false}]}') $$,
  'Sofía crea una nota familiar');
update public.nota set contenido = '{"tipo":"casillas","casillas":[{"id":"s1","texto":"Cartulina","hecha":true}]}', fijada = true
  where id = 'a0000000-0000-0000-0000-000000000005';
select is((select fijada from public.nota where id = 'a0000000-0000-0000-0000-000000000005'), true, 'Sofía edita y fija la suya');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, visibilidad, titulo)
                    values ('aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'A nombre de Ana') $$,
  '42501', null, 'Nadie escribe una nota a nombre de otra persona');
select throws_ok($$ insert into public.nota (familia_id, duenio_id, visibilidad, titulo)
                    values ('bbbbbbbb-0000-0000-0000-000000000000', '33333333-3333-3333-3333-333333333333', 'familiar', 'Intrusa') $$,
  '42501', null, 'Nadie escribe en otra familia');

-- Beto (otra familia) -------------------------------------------------------------
set local request.jwt.claims to '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}';
select is((select count(*)::int from public.nota), 0, 'Beto no ve ninguna nota de la familia A');
update public.nota set titulo = 'Beto estuvo aquí' where familia_id = 'aaaaaaaa-0000-0000-0000-000000000000';
delete from public.nota where familia_id = 'aaaaaaaa-0000-0000-0000-000000000000';

-- Resultados, como postgres -------------------------------------------------------
reset role;
select is((select titulo from public.nota where id = 'a0000000-0000-0000-0000-000000000001'), 'Pendientes de la casa',
  'Sofía no edita la nota familiar de otra persona, y Beto tampoco');
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000003'), 1,
  'Sofía no borra la nota familiar de otra persona');
select is((select titulo from public.nota where id = 'a0000000-0000-0000-0000-000000000002'), 'Regalo para Luis',
  'Luis no toca la nota personal de Ana');
select is((select count(*)::int from public.nota where familia_id = 'aaaaaaaa-0000-0000-0000-000000000000'), 3,
  'Beto no borra nada de la familia A');

-- Borrar ------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
delete from public.nota where id = 'a0000000-0000-0000-0000-000000000005';
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000005'), 0, 'Sofía borra la suya');
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
delete from public.nota where id = 'a0000000-0000-0000-0000-000000000003';
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000003'), 0,
  'Un Miembro borra una nota familiar de otra persona');
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000004'), 0,
  'La Administradora no ve la nota personal de Luis');
delete from public.nota where id = 'a0000000-0000-0000-0000-000000000004';
reset role;
select is((select count(*)::int from public.nota where id = 'a0000000-0000-0000-0000-000000000004'), 1,
  'Ni la puede borrar');

select * from finish();
rollback;
