-- Registrar la compra de una lista como gasto (SPEC 09, RF-49, RN-17). `articulo_lista.gasto_id`
-- existe desde la Fase 2 y nadie lo puede escribir desde la API; aquí llega la función que lo
-- escribe: crea el gasto con guardar_gasto y liga los artículos tachados en la misma
-- transacción, para que no se cuenten dos veces.

-- Ligar artículos a un gasto ---------------------------------------------------------------
-- security definer porque `gasto_id` no se concede a authenticated. Por eso revisa ella misma
-- todo lo que importa: la lista es de Compras y de la familia, soy adulto de esa familia, el
-- gasto es de la misma familia y lo registré yo. `privado` no se expone en la API; solo la
-- llama registrar_compra.
-- Cada artículo debe ser de la lista, estar tachado y no tener gasto, o tener ya este mismo
-- (un reintento). Si alguno no cumple, alguien se adelantó: falla y no queda nada (P0001).
create or replace function privado.ligar_articulos(p_gasto uuid, p_lista uuid, p_articulos uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_familia uuid;
  v_pedidos int := (select count(distinct x) from unnest(p_articulos) x);
  v_validos int;
  v_ligados int;
begin
  select l.familia_id into v_familia from public.lista l
  where l.id = p_lista and l.tipo = 'compras' and l.visibilidad = 'familiar';
  if v_familia is null or not public.es_adulto(v_familia) or not exists (
       select 1 from public.gasto g where g.id = p_gasto and g.familia_id = v_familia and g.creado_por = v_yo) then
    raise exception 'Solo un adulto registra la compra de una lista de Compras de la familia' using errcode = '42501';
  end if;
  -- Bloquea los artículos: si dos personas registran la misma compra a la vez, la segunda
  -- espera y luego ve que ya tienen gasto.
  perform 1 from public.articulo_lista a where a.id = any(p_articulos) for update;
  select count(*) into v_validos from public.articulo_lista a
  where a.id = any(p_articulos) and a.lista_id = p_lista and a.hecho and (a.gasto_id is null or a.gasto_id = p_gasto);
  if v_validos <> v_pedidos then
    raise exception 'Alguien ya registró parte de esta compra' using errcode = 'P0001';
  end if;
  update public.articulo_lista a set gasto_id = p_gasto where a.id = any(p_articulos) and a.gasto_id is null;
  get diagnostics v_ligados = row_count;
  return v_ligados;
end;
$$;
revoke execute on function privado.ligar_articulos from public, anon;
grant execute on function privado.ligar_articulos to authenticated;

-- Registrar la compra ------------------------------------------------------------------------
-- Con los permisos de quien llama: el gasto lo crea guardar_gasto (alta con el id que pone la
-- app), que valida montos, fecha, división y la RLS de `gasto`. Se puede repetir sin
-- duplicar: guardar_gasto devuelve el gasto ya guardado y ligar_articulos acepta los que ya
-- son suyos. La app manda qué artículos vio al abrir el formulario.
create or replace function public.registrar_compra(
  p_id uuid,
  p_lista uuid,
  p_articulos uuid[],
  p_monto bigint,
  p_categoria uuid,
  p_pago uuid,
  p_beneficiario uuid,
  p_fecha date,
  p_nota text,
  p_division jsonb default null
)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_lista record;
  v_gasto jsonb;
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_articulos is null or cardinality(p_articulos) = 0 then
    raise exception 'No hay artículos tachados que registrar' using errcode = '22023';
  end if;
  select l.familia_id, l.tipo, l.visibilidad into v_lista from public.lista l where l.id = p_lista;
  if not found or v_lista.tipo <> 'compras' or v_lista.visibilidad <> 'familiar' or v_lista.familia_id is null
     or not public.es_adulto(v_lista.familia_id) then
    raise exception 'Solo un adulto registra la compra de una lista de Compras de la familia' using errcode = '42501';
  end if;
  v_gasto := public.guardar_gasto(p_id, true, v_lista.familia_id, p_monto, p_categoria, p_pago, p_beneficiario, p_fecha, p_nota, p_division);
  perform privado.ligar_articulos(p_id, p_lista, p_articulos);
  return v_gasto || jsonb_build_object('articulos', (select count(*) from public.articulo_lista a where a.gasto_id = p_id));
end;
$$;
revoke execute on function public.registrar_compra from public, anon;
grant execute on function public.registrar_compra to authenticated;
