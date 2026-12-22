-- Compra como gasto (SPEC 09): registrar_compra crea el gasto y liga los tachados en una sola
-- transacción, se puede repetir sin duplicar, no se lleva nada si alguien se adelantó, solo
-- la usan adultos con listas de Compras de la familia, y borrar el gasto desliga.
begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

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
insert into public.categoria (id, familia_id, nombre, icono) values
  ('ca000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000000', 'Comida', 'comida');
insert into public.lista (id, familia_id, duenio_id, visibilidad, nombre, tipo) values
  ('b0000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Súper', 'compras'),
  ('b0000000-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Por hacer', 'tareas'),
  ('b0000000-0000-0000-0000-000000000003', null, '22222222-2222-2222-2222-222222222222', 'personal', 'Mi súper', 'compras'),
  ('b0000000-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'familiar', 'Ferretería', 'compras');
insert into public.articulo_lista (id, lista_id, texto, hecho, precio_centavos, cantidad) values
  ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Leche', true, 2800, 2),
  ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'Pan', true, 4500, null),
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'Jamón', true, null, null),
  ('c0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000001', 'Huevo', false, 3000, null),
  ('c0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000002', 'Barrer', true, null, null),
  ('c0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000003', 'Café', true, 9000, null),
  ('c0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000004', 'Clavos', true, 1500, null);

set local role authenticated;
set local request.jwt.claims to '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

-- Registrar (RF-49) ------------------------------------------------------------------------
create temp table r1 on commit drop as select public.registrar_compra('9a000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003']::uuid[],
  10100, 'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Súper') as j;
select is((select (j ->> 'monto_centavos')::int from r1), 10100, 'Luis (Miembro) registra la compra como un gasto de $101.00');
select is((select j ->> 'creado_por' from r1), '22222222-2222-2222-2222-222222222222', 'Con él como quien lo registró');
select is((select (j ->> 'articulos')::int from r1), 3, 'Y dice cuántos artículos quedaron ligados');
select is((select familia_id::text from public.gasto where id = '9a000000-0000-0000-0000-000000000001'),
  'aaaaaaaa-0000-0000-0000-000000000000', 'El gasto es de la familia de la lista');
select results_eq($$ select texto, gasto_id::text from public.articulo_lista where lista_id = 'b0000000-0000-0000-0000-000000000001' order by id $$,
  $$ values ('Leche', '9a000000-0000-0000-0000-000000000001'), ('Pan', '9a000000-0000-0000-0000-000000000001'),
            ('Jamón', '9a000000-0000-0000-0000-000000000001'), ('Huevo', null) $$,
  'Quedan ligados los tachados, también el que no tiene precio; lo no tachado, no');
select is((select coalesce(sum(precio_centavos), 0)::int from public.articulo_lista
           where lista_id = 'b0000000-0000-0000-0000-000000000001' and hecho and gasto_id is null), 0,
  'Ya no queda nada tachado sin ligar: el total de la lista baja a cero (RN-17)');

select lives_ok($$ select public.registrar_compra('9a000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003']::uuid[],
  10100, 'ca000000-0000-0000-0000-00000000000a', '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Súper') $$,
  'Repetir la llamada, como al reintentar, no falla');
select is((select count(*)::int from public.gasto), 1, 'Ni crea otro gasto');

-- Alguien se adelantó --------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000002']::uuid[], 4500, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null) $$,
  'P0001', 'Alguien ya registró parte de esta compra', 'Si Luis ya registró el Pan, a Ana se le avisa');
select is((select count(*)::int from public.gasto), 1, 'Y no queda un segundo gasto');
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000004']::uuid[], 3000, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null) $$,
  'P0001', null, 'Un artículo sin tachar no se liga');
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000007']::uuid[], 1500, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null) $$,
  'P0001', null, 'Ni uno de otra lista');
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000001',
  array[]::uuid[], 1500, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null) $$,
  '22023', null, 'Sin artículos no hay compra que registrar');

-- Qué listas y quiénes ---------------------------------------------------------------------------
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000002',
  array['c0000000-0000-0000-0000-000000000005']::uuid[], 100, null, '11111111-1111-1111-1111-111111111111', null, '2026-12-21', null) $$,
  '42501', null, 'Una lista de Tareas no se registra como gasto');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000003',
  array['c0000000-0000-0000-0000-000000000006']::uuid[], 9000, null, '22222222-2222-2222-2222-222222222222', null, '2026-12-21', null) $$,
  '42501', null, 'Ni una lista personal, aunque sea de Compras');
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000004',
  array['c0000000-0000-0000-0000-000000000007']::uuid[], 1500, null, '33333333-3333-3333-3333-333333333333',
  '33333333-3333-3333-3333-333333333333', '2026-12-21', null) $$,
  '42501', null, 'Sofía (Menor) ve la lista pero no registra la compra (RN-17)');
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","role":"authenticated"}', true);
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000004',
  array['c0000000-0000-0000-0000-000000000007']::uuid[], 1500, null, '44444444-4444-4444-4444-444444444444', null, '2026-12-21', null) $$,
  '42501', null, 'Ni alguien de otra familia');
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}', true);
select throws_ok($$ select privado.ligar_articulos('9a000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000004',
  array['c0000000-0000-0000-0000-000000000007']::uuid[]) $$,
  '42501', null, 'Ni llamando directo a la función que liga');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
select throws_ok($$ update public.articulo_lista set gasto_id = null where id = 'c0000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'Nadie escribe gasto_id directo');
select throws_ok($$ update public.articulo_lista set hecho = false where id = 'c0000000-0000-0000-0000-000000000001' $$,
  'P0001', null, 'Un artículo ligado no se desmarca');
select throws_ok($$ update public.articulo_lista set precio_centavos = 1 where id = 'c0000000-0000-0000-0000-000000000002' $$,
  'P0001', null, 'Ni cambia de precio');

-- Con división (SPEC 08) ---------------------------------------------------------------------------
select lives_ok($$ select public.registrar_compra('9a000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000004',
  array['c0000000-0000-0000-0000-000000000007']::uuid[], 1500, null, '22222222-2222-2222-2222-222222222222', null, '2026-12-21', 'Ferretería',
  '{"forma":"iguales","usuarios":["11111111-1111-1111-1111-111111111111","22222222-2222-2222-2222-222222222222"]}') $$,
  'Luis registra la compra de la Ferretería dividida con Ana');
select results_eq($$ select parte_centavos::int from public.division where gasto_id = '9a000000-0000-0000-0000-000000000002' order by usuario_id $$,
  $$ values (750), (750) $$, 'Las partes salen del monto de la compra');
select lives_ok('set constraints all immediate', 'Y suman el total');
set constraints all deferred;

-- Borrar el gasto desliga ------------------------------------------------------------------------------
delete from public.gasto where id = '9a000000-0000-0000-0000-000000000001';
select is((select count(*)::int from public.articulo_lista where gasto_id is null and hecho
           and lista_id = 'b0000000-0000-0000-0000-000000000001'), 3, 'Borrar el gasto desliga sus artículos, que vuelven a contar');
select lives_ok($$ update public.articulo_lista set hecho = false where id = 'c0000000-0000-0000-0000-000000000003' $$,
  'Y se pueden desmarcar de nuevo');

reset role;
set local role anon;
select throws_ok($$ select public.registrar_compra(gen_random_uuid(), 'b0000000-0000-0000-0000-000000000001',
  array['c0000000-0000-0000-0000-000000000001']::uuid[], 100, null, null, null, '2026-12-21', null) $$, '42501', null, 'Sin sesión no se registra nada');
reset role;

select * from finish();
rollback;
