-- Reglas de estructura que protegen a las tablas futuras también (RNF-08).
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select is(
  array(select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity order by 1),
  array[]::text[],
  'Ninguna tabla de public queda sin seguridad por fila');

select is(
  array(select distinct table_name::text from information_schema.role_table_grants
        where grantee = 'anon' and table_schema = 'public' order by 1),
  array[]::text[],
  'El rol anónimo no tiene permisos sobre ninguna tabla');

select is(
  array(select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'privado') and p.prosecdef
          and not coalesce(p.proconfig @> array['search_path=""'], false) order by 1),
  array[]::text[],
  'Toda función security definer fija search_path vacío');

select is(
  array(select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute') order by 1),
  array[]::text[],
  'El rol anónimo no ejecuta ninguna función de public');

select * from finish();
rollback;
