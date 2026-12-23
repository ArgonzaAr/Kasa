-- Buscador del portal (SPEC 22): notas, eventos y gastos con una palabra, sin importar acentos
-- ni mayúsculas. La función es `security invoker`: corre con los permisos de quien busca, así
-- que la RLS de `nota`, `evento`, `gasto` y `categoria` decide qué sale. Lo Personal de otros no
-- sale ni para el Administrador, el Menor solo encuentra sus gastos y un Miembro los que ve en
-- Finanzas. No hace falta índice: lo que guarda una familia se recorre rápido (ver la SPEC).

create extension if not exists unaccent with schema extensions;

-- "Súper Café" → "super cafe". Con el diccionario explícito: la forma de un solo argumento lo
-- busca en el search_path, y aquí va vacío.
create or replace function privado.texto_plano(p text)
returns text
language sql stable
set search_path = ''
as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p, '')));
$$;

-- La usa `buscar` con el rol de quien busca.
revoke execute on function privado.texto_plano from public, anon;
grant execute on function privado.texto_plano to authenticated, service_role;

-- Devuelve {"notas": [...], "eventos": [...], "gastos": [...]}, hasta `limite` de cada uno.
--   Notas: por título, texto y el texto de cada casilla (nunca las llaves del JSON); las
--          fijadas primero y después la última editada.
--   Eventos: por título; primero los que vienen (el más cercano arriba) y después los pasados
--          (el más reciente arriba). Uno de todo el día (12:00 UTC de su fecha) sigue viniendo
--          hasta que acaba su día.
--   Gastos: por su nota y el nombre de su categoría; el más reciente arriba.
create or replace function public.buscar(texto text, limite int default 5)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(buscar.texto, ''));
  v_patron text;
  v_notas jsonb;
  v_eventos jsonb;
  v_gastos jsonb;
begin
  if char_length(v_texto) < 2 or char_length(v_texto) > 100 then
    raise exception 'Escribe de 2 a 100 letras para buscar' using errcode = '22023';
  end if;
  if buscar.limite is null or buscar.limite not between 1 and 20 then
    raise exception 'El límite va de 1 a 20' using errcode = '22023';
  end if;
  -- Lo que escribió la persona no trae comodines: \, % y _ se buscan tal cual.
  v_patron := '%' || replace(replace(replace(privado.texto_plano(v_texto), '\', '\\'), '%', '\%'), '_', '\_') || '%';

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', n.id, 'titulo', n.titulo, 'visibilidad', n.visibilidad,
           'fijada', n.fijada, 'actualizado_en', n.actualizado_en)
           order by n.fijada desc, n.actualizado_en desc, n.id), '[]'::jsonb)
    into v_notas
    from (
      select x.* from public.nota x
      where privado.texto_plano(x.titulo) like v_patron escape '\'
         or privado.texto_plano(x.contenido ->> 'texto') like v_patron escape '\'
         or exists (
              select 1 from jsonb_array_elements(
                case when jsonb_typeof(x.contenido -> 'casillas') = 'array' then x.contenido -> 'casillas' else '[]'::jsonb end) c
              where privado.texto_plano(c ->> 'texto') like v_patron escape '\')
      order by x.fijada desc, x.actualizado_en desc, x.id
      limit buscar.limite
    ) n;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', e.id, 'titulo', e.titulo, 'inicio', e.inicio, 'fin', e.fin, 'todo_el_dia', e.todo_el_dia)
           order by e.viene desc, case when e.viene then e.inicio end, e.inicio desc, e.id), '[]'::jsonb)
    into v_eventos
    from (
      select y.* from (
        select x.id, x.titulo, x.inicio, x.fin, x.todo_el_dia,
               coalesce(x.fin, x.inicio) + case when x.todo_el_dia then interval '12 hours' else interval '0' end >= now() as viene
        from public.evento x
        where privado.texto_plano(x.titulo) like v_patron escape '\'
      ) y
      order by y.viene desc, case when y.viene then y.inicio end, y.inicio desc, y.id
      limit buscar.limite
    ) e;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', g.id, 'nota', g.nota, 'categoria', g.categoria, 'monto_centavos', g.monto_centavos,
           'moneda', g.moneda, 'fecha', g.fecha)
           order by g.fecha desc, g.creado_en desc, g.id), '[]'::jsonb)
    into v_gastos
    from (
      select x.id, x.nota, c.nombre as categoria, x.monto_centavos, x.moneda, x.fecha, x.creado_en
      from public.gasto x
      left join public.categoria c on c.id = x.categoria_id
      where privado.texto_plano(x.nota) like v_patron escape '\'
         or privado.texto_plano(c.nombre) like v_patron escape '\'
      order by x.fecha desc, x.creado_en desc, x.id
      limit buscar.limite
    ) g;

  return jsonb_build_object('notas', v_notas, 'eventos', v_eventos, 'gastos', v_gastos);
end;
$$;

revoke execute on function public.buscar from public, anon;
grant execute on function public.buscar to authenticated;
