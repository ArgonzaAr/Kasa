-- Gastos de la casa (SPEC 07): guardar un gasto en un solo viaje que se puede repetir sin
-- duplicar dinero, total del mes para Inicio, y tres ajustes a lo que ya había desde la Fase 2.
-- Los permisos por rol no cambian: siguen en las políticas RLS de `gasto`.

-- Límites -------------------------------------------------------------------------------
alter table public.gasto
  add constraint gasto_nota_largo check (char_length(nota) <= 200),
  add constraint gasto_monto_maximo check (monto_centavos <= 999999999);

-- Quién lo registró y de qué familia es no se reescribe. Solo se cambian estas columnas.
revoke update on public.gasto from authenticated;
grant update (categoria_id, pago_usuario_id, beneficiario_id, monto_centavos, fecha, nota) on public.gasto to authenticated;

-- Integridad entre familias ---------------------------------------------------------------
-- Igual que antes, salvo `gasto`: al editar, quien pagó y el beneficiario se revisan solo si
-- cambian. Si no, el gasto de alguien que ya salió de la familia no se podría corregir (RN-15).
create or replace function privado.validar_misma_familia()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_familia uuid;
begin
  if tg_table_name = 'gasto' then
    v_familia := new.familia_id;
    if ((tg_op = 'INSERT' or new.familia_id is distinct from old.familia_id or new.pago_usuario_id is distinct from old.pago_usuario_id)
        and not privado.pertenece(new.pago_usuario_id, v_familia))
       or ((tg_op = 'INSERT' or new.familia_id is distinct from old.familia_id or new.beneficiario_id is distinct from old.beneficiario_id)
        and not privado.pertenece(new.beneficiario_id, v_familia)) then
      raise exception 'Quien pagó y el beneficiario deben ser de la familia' using errcode = '23514';
    end if;
    if new.categoria_id is not null and not exists (
      select 1 from public.categoria c where c.id = new.categoria_id and c.familia_id = v_familia) then
      raise exception 'La categoría no es de esta familia' using errcode = '23514';
    end if;
    if new.cuenta_compartida_id is not null and not exists (
      select 1 from public.cuenta_compartida c where c.id = new.cuenta_compartida_id and c.familia_id = v_familia) then
      raise exception 'La cuenta no es de esta familia' using errcode = '23514';
    end if;
  elsif tg_table_name = 'division' then
    select g.familia_id into v_familia from public.gasto g where g.id = new.gasto_id;
    if not privado.pertenece(new.usuario_id, v_familia) then
      raise exception 'La persona de la división no es de la familia' using errcode = '23514';
    end if;
  elsif tg_table_name = 'liquidacion' then
    if not privado.pertenece(new.paga_id, new.familia_id) or not privado.pertenece(new.recibe_id, new.familia_id) then
      raise exception 'La liquidación es entre personas de la familia' using errcode = '23514';
    end if;
  elsif tg_table_name = 'asignacion' then
    if not exists (select 1 from public.membresia m
                   where m.usuario_id = new.menor_id and m.familia_id = new.familia_id and m.rol = 'menor') then
      raise exception 'Solo se asigna dinero a un Menor de la familia' using errcode = '23514';
    end if;
  elsif tg_table_name = 'evento_participante' then
    select e.familia_id into v_familia from public.evento e where e.id = new.evento_id;
    if v_familia is not null and not privado.pertenece(new.usuario_id, v_familia) then
      raise exception 'El participante no es de la familia' using errcode = '23514';
    end if;
  elsif tg_table_name = 'articulo_lista' then
    if new.gasto_id is not null and not exists (
      select 1 from public.gasto g join public.lista l on l.familia_id = g.familia_id
      where g.id = new.gasto_id and l.id = new.lista_id) then
      raise exception 'El gasto no es de la familia de la lista' using errcode = '23514';
    end if;
  elsif tg_table_name = 'movimiento' then
    if new.gasto_id is not null and not exists (
      select 1 from public.gasto g join public.cuenta_compartida c on c.familia_id = g.familia_id
      where g.id = new.gasto_id and c.id = new.cuenta_id) then
      raise exception 'El gasto no es de la familia de la cuenta' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- Guardar un gasto -------------------------------------------------------------------------
-- Corre con los permisos de quien llama: las políticas RLS de `gasto` son la barrera.
-- p_nuevo: alta con el id que pone la app; si ese id ya es un gasto que registré yo (un
-- reintento), lo devuelve sin tocarlo, también a un Menor, que no puede editar.
-- Sin p_nuevo: edición. Un gasto borrado no revive: falla con P0002.
create or replace function public.guardar_gasto(
  p_id uuid,
  p_nuevo boolean,
  p_familia uuid,
  p_monto bigint,
  p_categoria uuid,
  p_pago uuid,
  p_beneficiario uuid,
  p_fecha date,
  p_nota text
)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_nota text := nullif(btrim(p_nota), '');
  v_gasto public.gasto;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  -- La fecha la pone la app con el día local. El día de margen cubre la diferencia con UTC.
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha de un gasto no puede ser futura' using errcode = '22023';
  end if;

  if p_nuevo then
    insert into public.gasto (id, familia_id, categoria_id, pago_usuario_id, beneficiario_id, creado_por, monto_centavos, fecha, nota)
    values (p_id, p_familia, p_categoria, p_pago, p_beneficiario, v_yo, p_monto, p_fecha, v_nota)
    on conflict do nothing
    returning * into v_gasto;
    if not found then
      select * into v_gasto from public.gasto g where g.id = p_id and g.creado_por = v_yo;
      if not found then
        raise exception 'No puedes guardar este gasto' using errcode = '42501';
      end if;
    end if;
  else
    update public.gasto set
      categoria_id = p_categoria, pago_usuario_id = p_pago, beneficiario_id = p_beneficiario,
      monto_centavos = p_monto, fecha = p_fecha, nota = v_nota
    where id = p_id
    returning * into v_gasto;
    if not found then
      if exists (select 1 from public.gasto g where g.id = p_id) then
        raise exception 'No puedes editar este gasto' using errcode = '42501';
      end if;
      raise exception 'Este gasto ya no existe' using errcode = 'P0002';
    end if;
  end if;

  return to_jsonb(v_gasto);
end;
$$;
revoke execute on function public.guardar_gasto from public, anon;
grant execute on function public.guardar_gasto to authenticated;

-- Total del mes ------------------------------------------------------------------------------
-- Del día 1 a p_hoy, y el mes anterior completo (RF-29). Suma solo lo que la RLS deja ver.
create or replace function public.resumen_gastos(p_familia uuid, p_hoy date)
returns table (total_centavos bigint, anterior_centavos bigint)
language sql stable security invoker set search_path = ''
as $$
  with mes as (select date_trunc('month', p_hoy::timestamp)::date as inicio)
  select
    coalesce(sum(g.monto_centavos) filter (where g.fecha >= mes.inicio), 0)::bigint,
    coalesce(sum(g.monto_centavos) filter (where g.fecha < mes.inicio), 0)::bigint
  from mes
  left join public.gasto g
    on g.familia_id = p_familia and g.fecha >= (mes.inicio - interval '1 month')::date and g.fecha <= p_hoy;
$$;
revoke execute on function public.resumen_gastos from public, anon;
grant execute on function public.resumen_gastos to authenticated;
