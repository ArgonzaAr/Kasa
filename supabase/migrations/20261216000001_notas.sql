-- Notas (Fase 3, Sprint 1): texto o casillas, fijar, Familiar o Personal, en vivo.
-- La tabla, sus políticas y el tiempo real ya existen desde la Fase 2. Aquí se fija
-- la forma del contenido para que web y móvil lean lo mismo, y se ponen límites.
-- Los permisos no cambian (matriz de la Fase 0):
--   - Familiar: la ve toda la familia; la edita o borra su dueño o un adulto
--     (Administrador o Miembro). Un Menor solo edita o borra las suyas.
--   - Personal: solo su dueño, ni el Administrador.
--   - Solo el dueño cambia una nota de Familiar a Personal (y al revés).

-- Contenido de una nota. Dos formas, nada más:
--   {"tipo": "texto", "texto": "..."}                                   (hasta 10,000 caracteres)
--   {"tipo": "casillas", "casillas": [{"id": "...", "texto": "...", "hecha": false}, ...]}
--   (hasta 100 casillas; cada una con id de 1 a 40 caracteres y texto de hasta 300)
create or replace function privado.contenido_nota_valido(p jsonb)
returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
  v_casilla jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' then
    return false;
  end if;
  if p ->> 'tipo' = 'texto' then
    return coalesce((select array_agg(k order by k) from jsonb_object_keys(p) k) = array['texto', 'tipo']
      and jsonb_typeof(p -> 'texto') = 'string'
      and char_length(p ->> 'texto') <= 10000, false);
  end if;
  if p ->> 'tipo' = 'casillas' then
    if (select array_agg(k order by k) from jsonb_object_keys(p) k) is distinct from array['casillas', 'tipo']
       or jsonb_typeof(p -> 'casillas') <> 'array'
       or jsonb_array_length(p -> 'casillas') > 100 then
      return false;
    end if;
    for v_casilla in select * from jsonb_array_elements(p -> 'casillas') loop
      if jsonb_typeof(v_casilla) <> 'object'
         or (select array_agg(k order by k) from jsonb_object_keys(v_casilla) k) is distinct from array['hecha', 'id', 'texto']
         or jsonb_typeof(v_casilla -> 'id') <> 'string'
         or char_length(v_casilla ->> 'id') not between 1 and 40
         or jsonb_typeof(v_casilla -> 'texto') <> 'string'
         or char_length(v_casilla ->> 'texto') > 300
         or jsonb_typeof(v_casilla -> 'hecha') <> 'boolean' then
        return false;
      end if;
    end loop;
    return true;
  end if;
  return false;
end;
$$;

-- Interna, pero la restricción de la tabla la evalúa con el rol de quien escribe.
revoke execute on function privado.contenido_nota_valido from public, anon;
grant execute on function privado.contenido_nota_valido to authenticated, service_role;

-- Las notas que ya existan con el contenido vacío de antes pasan a ser de texto.
update public.nota set contenido = jsonb_build_object('tipo', 'texto', 'texto', '')
  where not privado.contenido_nota_valido(contenido);

alter table public.nota
  alter column contenido set default '{"tipo": "texto", "texto": ""}'::jsonb,
  add constraint nota_contenido_valido check (privado.contenido_nota_valido(contenido)),
  add constraint nota_titulo_largo check (char_length(titulo) <= 120);

-- La sección se ordena con las fijadas arriba y luego por la última edición.
create index nota_orden_idx on public.nota (fijada desc, actualizado_en desc);
