-- Buscador del portal (SPEC 22): `buscar` corre con los permisos de quien busca (RLS), sin
-- importar acentos ni mayúsculas, sin comodines de lo escrito, en las casillas pero no en las
-- llaves del JSON, en orden y con límite.
begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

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

-- Notas ---------------------------------------------------------------------------------------
insert into public.nota (id, familia_id, duenio_id, visibilidad, titulo, contenido, fijada, actualizado_en) values
  ('a0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar',
   'Café para la oficina', '{"tipo":"texto","texto":"Dos bolsas"}', false, now() - interval '1 day'),
  ('a0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar',
   'Ferretería', '{"tipo":"casillas","casillas":[{"id":"c1","texto":"Tornillos de 2\"","hecha":false},{"id":"c2","texto":"Pegamento","hecha":true}]}', false, now()),
  ('a0000000-0000-0000-0000-000000000003', null, '22222222-2222-2222-2222-222222222222', 'personal',
   'Regalo sorpresa para Ana', '{"tipo":"texto","texto":"Unos aretes"}', false, now()),
  ('a0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'familiar',
   'Recetas', '{"tipo":"texto","texto":"El pastel de la abuela lleva café"}', true, now() - interval '5 days');
-- Siete notas iguales, para el límite.
insert into public.nota (familia_id, duenio_id, visibilidad, titulo, actualizado_en)
  select 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Pendientes ' || i, now() - i * interval '1 hour'
  from generate_series(1, 7) i;

-- Eventos -------------------------------------------------------------------------------------
insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, inicio) values
  ('e0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Dentista de Sofía', now() + interval '3 days'),
  ('e0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Junta de la escuela', now() + interval '10 days'),
  ('e0000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Junta de la escuela', now() - interval '30 days'),
  ('e0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Junta de la escuela', now() + interval '2 days'),
  ('e0000000-0000-0000-0000-000000000005', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Junta de la escuela', now() - interval '3 days');

-- Gastos --------------------------------------------------------------------------------------
insert into public.categoria (id, familia_id, nombre) values
  ('c0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'Súper'),
  ('c0000000-0000-0000-0000-000000000002', 'bbbbbbbb-0000-0000-0000-000000000000', 'Súper');
insert into public.gasto (id, familia_id, categoria_id, pago_usuario_id, beneficiario_id, creado_por, monto_centavos, fecha, nota) values
  ('90000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', null, '11111111-1111-1111-1111-111111111111', 125000, current_date - 1, 'Despensa de la semana'),
  ('90000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', null,
   '11111111-1111-1111-1111-111111111111', null, '11111111-1111-1111-1111-111111111111', 4500, current_date, 'Café'),
  ('90000000-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000001',
   '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', 3000, current_date, 'Dulces'),
  ('90000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', null,
   '11111111-1111-1111-1111-111111111111', null, '11111111-1111-1111-1111-111111111111', 9900, current_date - 2, 'Playera 100% algodón'),
  ('90000000-0000-0000-0000-000000000005', 'bbbbbbbb-0000-0000-0000-000000000000', 'c0000000-0000-0000-0000-000000000002',
   '44444444-4444-4444-4444-444444444444', null, '44444444-4444-4444-4444-444444444444', 2000, current_date, 'Café de Beto');

set local role authenticated;

-- Ana (Administradora) --------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select results_eq($$ select e ->> 'id', e ->> 'titulo' from jsonb_array_elements(public.buscar('dentista') -> 'eventos') e $$,
  $$ values ('e0000000-0000-0000-0000-000000000001', 'Dentista de Sofía') $$, '"dentista" encuentra el evento "Dentista de Sofía"');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('cafe')) -> 'notas') x),
  array['a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000001'],
  '"cafe" encuentra "Café para la oficina" por el título y "Recetas" por el texto; la fijada va primero');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('cafe')) -> 'gastos') x), array['90000000-0000-0000-0000-000000000002'],
  'Y el gasto con la nota "Café", no el de otra familia');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('SÚPER')) -> 'gastos') x),
  array['90000000-0000-0000-0000-000000000003', '90000000-0000-0000-0000-000000000001'],
  '"SÚPER" encuentra los gastos de la categoría Súper, el más reciente arriba');
select results_eq($$ select g ->> 'categoria', g ->> 'nota', (g ->> 'monto_centavos')::int, g ->> 'moneda', g ->> 'fecha'
                     from jsonb_array_elements(public.buscar('despensa') -> 'gastos') g $$,
  $$ values ('Súper', 'Despensa de la semana', 125000, 'MXN', (current_date - 1)::text) $$,
  'Cada gasto trae su categoría, nota, monto y fecha');
select results_eq($$ select n ->> 'titulo', n ->> 'visibilidad', (n ->> 'fijada')::boolean from jsonb_array_elements(public.buscar('recetas') -> 'notas') n $$,
  $$ values ('Recetas', 'familiar', true) $$, 'Y cada nota su título, si es Familiar o Personal y si está fijada');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('tornillos')) -> 'notas') x), array['a0000000-0000-0000-0000-000000000002'],
  'Una palabra que solo está en una casilla encuentra esa nota');
select is(jsonb_array_length((public.buscar('hecha')) -> 'notas') + jsonb_array_length((public.buscar('casillas')) -> 'notas'), 0,
  'Pero no busca en las llaves del JSON');
select is(jsonb_array_length((public.buscar('sorpresa')) -> 'notas'), 0, 'Ana no encuentra la nota Personal de Luis con la palabra exacta');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('junta')) -> 'eventos') x),
  array['e0000000-0000-0000-0000-000000000004', 'e0000000-0000-0000-0000-000000000002',
        'e0000000-0000-0000-0000-000000000005', 'e0000000-0000-0000-0000-000000000003'],
  'Eventos: primero los que vienen (el más cercano arriba) y después los pasados (el más reciente arriba)');

-- Comodines -------------------------------------------------------------------------------------
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('0% al')) -> 'gastos') x), array['90000000-0000-0000-0000-000000000004'],
  'Un % se busca tal cual');
select is((select jsonb_array_length((b) -> 'notas') + jsonb_array_length((b) -> 'eventos') + jsonb_array_length((b) -> 'gastos') from public.buscar('%%') b), 0,
  'Y no es un comodín');
select is((select jsonb_array_length((b) -> 'notas') + jsonb_array_length((b) -> 'eventos') + jsonb_array_length((b) -> 'gastos') from public.buscar('c_fe') b), 0,
  'Ni el _');
select is(array(select x ->> 'id' from jsonb_array_elements((public.buscar('2"')) -> 'notas') x), array['a0000000-0000-0000-0000-000000000002'], 'Las comillas tampoco estorban');
select is(jsonb_array_length((public.buscar('a\')) -> 'notas'), 0, 'Ni una diagonal invertida al final rompe el patrón');

-- Límite --------------------------------------------------------------------------------------------
select is(jsonb_array_length((public.buscar('pendientes')) -> 'notas'), 5, 'Hasta 5 por grupo de entrada');
select is(jsonb_array_length((public.buscar('pendientes', 2)) -> 'notas'), 2, 'Respeta el límite que se pide');
select is(jsonb_array_length((public.buscar('pendientes', 20)) -> 'notas'), 7, 'Hasta 20');
select throws_ok($$ select public.buscar('a') $$, '22023', null, 'Con una letra no busca');
select throws_ok($$ select public.buscar('  a  ') $$, '22023', null, 'Ni con una letra entre espacios');
select throws_ok($$ select public.buscar(repeat('a', 101)) $$, '22023', null, 'Ni con más de 100');
select throws_ok($$ select public.buscar('cafe', 21) $$, '22023', null, 'Ni con un límite fuera de 1 a 20');

-- Luis (Miembro) --------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select ok(jsonb_array_length((public.buscar('sorpresa')) -> 'notas') = 1 and jsonb_array_length((public.buscar('super')) -> 'gastos') = 2,
  'Luis sí encuentra su nota Personal y, como en Finanzas, los gastos de la familia');

-- Sofía (Menor) -------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select ok(array(select x ->> 'id' from jsonb_array_elements((public.buscar('super')) -> 'gastos') x) = array['90000000-0000-0000-0000-000000000003']
          and jsonb_array_length((public.buscar('cafe')) -> 'gastos') = 0,
  'Sofía (Menor) solo encuentra sus gastos, no los de Ana');

-- Otra familia ---------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select ok(jsonb_array_length((public.buscar('cafe')) -> 'notas') = 0
          and array(select x ->> 'id' from jsonb_array_elements((public.buscar('cafe')) -> 'gastos') x) = array['90000000-0000-0000-0000-000000000005'],
  'Beto, de otra familia, solo encuentra lo suyo');

select * from finish();
rollback;
