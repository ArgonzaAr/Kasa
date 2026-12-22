-- Cuentas por pagar, sus avisos y su bloque en Inicio (SPEC 11, RF-30 a RF-33, RF-44, RF-11,
-- RN-11, RN-12). `cuenta_por_pagar` existe con RLS (solo adultos) y bitácora desde la Fase 2;
-- aquí se arma lo que faltaba:
--
-- 1. El aviso vive en la cuenta (`aviso_dias`): avisa a todos los adultos a las 9:00 de la
--    familia, una vez por fecha límite.
-- 2. Pagar en un paso: marca pagada, crea el gasto (RN-12, con su movimiento si hay cuenta,
--    RN-13) y la siguiente si se repite (RN-11), sin duplicar.
-- 3. Vencida: al día siguiente del límite, con un solo aviso.
-- 4. La repetición recuerda el día original (31 de enero → 28 de febrero → 31 de marzo).

-- Modelo -----------------------------------------------------------------------------------------
alter table public.cuenta_por_pagar
  add column aviso_dias smallint check (aviso_dias in (0, 1, 3, 7)),
  add column avisado_para date,
  add column vencida_avisada boolean not null default false,
  add column dia_original smallint check (dia_original between 1 and 31),
  add column pagada_por uuid references public.usuario (id) on delete set null,
  add column pagada_en date,
  add column siguiente_id uuid references public.cuenta_por_pagar (id) on delete set null,
  add column creado_por uuid references public.usuario (id) on delete set null default auth.uid(),
  add constraint cxp_nombre_largo check (char_length(btrim(nombre)) between 1 and 60),
  add constraint cxp_monto_maximo check (monto_centavos <= 999999999),
  add constraint cxp_regla check (regla_repeticion in ('mensual', 'bimestral', 'anual'));
create index cuenta_por_pagar_abierta_idx on public.cuenta_por_pagar (fecha_limite) where estado <> 'pagada';

-- El día de hoy de una familia, en su zona horaria.
create or replace function privado.hoy_de_familia(p_familia uuid)
returns date language sql stable security definer set search_path = '' as $$
  select (now() at time zone coalesce((select f.zona_horaria from public.familia f where f.id = p_familia), 'America/Mexico_City'))::date;
$$;

-- La siguiente fecha de una cuenta que se repite, con el día original o el último del mes.
create or replace function privado.siguiente_fecha(p_fecha date, p_regla text, p_dia smallint)
returns date language sql immutable set search_path = '' as $$
  with mes as (
    select (date_trunc('month', p_fecha) + make_interval(months => case p_regla when 'mensual' then 1 when 'bimestral' then 2 else 12 end))::date as inicio
  )
  select inicio + (least(coalesce(p_dia, extract(day from p_fecha)::int),
                         extract(day from (inicio + interval '1 month' - interval '1 day'))::int) - 1)
  from mes;
$$;

-- "$620.00", para los textos de los avisos.
create or replace function privado.texto_pesos(p_centavos bigint)
returns text language sql immutable set search_path = '' as $$
  select '$' || to_char(p_centavos / 100.0, 'FM999,999,990.00');
$$;

revoke execute on function privado.hoy_de_familia, privado.siguiente_fecha, privado.texto_pesos from public, anon;
grant execute on function privado.hoy_de_familia, privado.siguiente_fecha, privado.texto_pesos to authenticated;

-- Crear y editar ----------------------------------------------------------------------------------
-- Alta con el id que pone la app (repetible) y edición. Una cuenta ya vencida al crearla no
-- avisa que venció: quien la registra ya lo sabe. Una pagada no se edita: se deshace el pago.
create or replace function public.guardar_cuenta_por_pagar(
  p_id uuid, p_nuevo boolean, p_familia uuid, p_nombre text, p_monto bigint, p_fecha_limite date, p_regla text, p_aviso_dias smallint
)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_cuenta public.cuenta_por_pagar;
  v_hoy date;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_fecha_limite is null then
    raise exception 'Elige la fecha límite' using errcode = '22023';
  end if;
  if p_nuevo then
    v_hoy := privado.hoy_de_familia(p_familia);
    insert into public.cuenta_por_pagar (id, familia_id, nombre, monto_centavos, fecha_limite, regla_repeticion, aviso_dias, dia_original,
      estado, vencida_avisada, creado_por)
    values (p_id, p_familia, btrim(p_nombre), p_monto, p_fecha_limite, p_regla, p_aviso_dias, extract(day from p_fecha_limite)::smallint,
      case when p_fecha_limite < v_hoy then 'vencida' else 'pendiente' end::public.estado_cxp, p_fecha_limite < v_hoy, v_yo)
    on conflict do nothing
    returning * into v_cuenta;
    if not found then
      select * into v_cuenta from public.cuenta_por_pagar c where c.id = p_id and c.creado_por = v_yo;
      if not found then
        raise exception 'No puedes guardar esta cuenta' using errcode = '42501';
      end if;
    end if;
  else
    select * into v_cuenta from public.cuenta_por_pagar c where c.id = p_id for update;
    if not found then
      raise exception 'Esta cuenta por pagar ya no existe' using errcode = 'P0002';
    end if;
    if v_cuenta.estado = 'pagada' then
      raise exception 'Una cuenta pagada no se edita; deshaz el pago primero' using errcode = '22023';
    end if;
    v_hoy := privado.hoy_de_familia(v_cuenta.familia_id);
    update public.cuenta_por_pagar c set
      nombre = btrim(p_nombre), monto_centavos = p_monto, fecha_limite = p_fecha_limite, regla_repeticion = p_regla, aviso_dias = p_aviso_dias,
      dia_original = case when p_fecha_limite is distinct from c.fecha_limite then extract(day from p_fecha_limite)::smallint else c.dia_original end,
      estado = case when p_fecha_limite < v_hoy then 'vencida' else 'pendiente' end::public.estado_cxp,
      -- Con otra fecha se vuelve a avisar; si ya estaba vencida y sigue así, no se repite el aviso.
      avisado_para = case when p_fecha_limite is distinct from c.fecha_limite then null else c.avisado_para end,
      vencida_avisada = case when p_fecha_limite < v_hoy then (c.vencida_avisada or c.estado = 'vencida') else false end
    where c.id = p_id
    returning * into v_cuenta;
  end if;
  return to_jsonb(v_cuenta);
end;
$$;

-- Pagar (RF-31, RN-11, RN-12) ------------------------------------------------------------------------
-- En una transacción: crea el gasto con guardar_gasto (id p_gasto, la cuenta de la SPEC 10
-- crea su movimiento), la marca pagada y crea la siguiente si se repite. Un reintento con el
-- mismo gasto devuelve lo ya guardado.
create or replace function public.pagar_cuenta(
  p_id uuid, p_gasto uuid, p_pago uuid, p_fecha date, p_monto bigint, p_cuenta uuid, p_registrar_gasto boolean, p_categoria uuid
)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_cuenta public.cuenta_por_pagar;
  v_siguiente uuid;
  v_fecha date;
  v_hoy date;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha del pago no puede ser futura' using errcode = '22023';
  end if;
  select * into v_cuenta from public.cuenta_por_pagar c where c.id = p_id for update;
  if not found then
    raise exception 'Esta cuenta por pagar ya no existe' using errcode = 'P0002';
  end if;
  if v_cuenta.estado = 'pagada' then
    if (p_registrar_gasto and v_cuenta.gasto_id = p_gasto) or (not p_registrar_gasto and v_cuenta.gasto_id is null and v_cuenta.pagada_por = p_pago) then
      return to_jsonb(v_cuenta);
    end if;
    raise exception 'Esta cuenta ya se pagó' using errcode = '22023';
  end if;

  if p_registrar_gasto then
    perform public.guardar_gasto(p_gasto, true, v_cuenta.familia_id, p_monto, p_categoria, p_pago, null, p_fecha, v_cuenta.nombre, null,
      case when p_cuenta is null then null else jsonb_build_object('id', p_cuenta) end);
  end if;

  if v_cuenta.regla_repeticion is not null and v_cuenta.siguiente_id is null then
    v_fecha := privado.siguiente_fecha(v_cuenta.fecha_limite, v_cuenta.regla_repeticion, v_cuenta.dia_original);
    v_hoy := privado.hoy_de_familia(v_cuenta.familia_id);
    insert into public.cuenta_por_pagar (familia_id, nombre, monto_centavos, moneda, fecha_limite, regla_repeticion, aviso_dias, dia_original,
      estado, vencida_avisada, creado_por)
    values (v_cuenta.familia_id, v_cuenta.nombre, v_cuenta.monto_centavos, v_cuenta.moneda, v_fecha, v_cuenta.regla_repeticion, v_cuenta.aviso_dias,
      v_cuenta.dia_original, case when v_fecha < v_hoy then 'vencida' else 'pendiente' end::public.estado_cxp, v_fecha < v_hoy, v_yo)
    returning id into v_siguiente;
  end if;

  update public.cuenta_por_pagar c set
    estado = 'pagada', gasto_id = case when p_registrar_gasto then p_gasto end, pagada_por = p_pago, pagada_en = p_fecha,
    siguiente_id = coalesce(v_siguiente, c.siguiente_id)
  where c.id = p_id
  returning * into v_cuenta;
  return to_jsonb(v_cuenta);
end;
$$;

-- Deshacer un pago ---------------------------------------------------------------------------------------
-- La regresa a pendiente (o vencida, sin volver a avisar), borra su gasto (y con él su
-- movimiento) y la siguiente que creó, si nadie la pagó ni la cambió.
create or replace function public.deshacer_pago(p_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_cuenta public.cuenta_por_pagar;
  v_hoy date;
  v_borrada boolean := false;
  v_gasto uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  select * into v_cuenta from public.cuenta_por_pagar c where c.id = p_id for update;
  if not found then
    raise exception 'Esta cuenta por pagar ya no existe' using errcode = 'P0002';
  end if;
  if v_cuenta.estado <> 'pagada' then
    raise exception 'Esta cuenta no está pagada' using errcode = '22023';
  end if;
  if v_cuenta.siguiente_id is not null then
    delete from public.cuenta_por_pagar s
    where s.id = v_cuenta.siguiente_id and s.estado <> 'pagada' and s.nombre = v_cuenta.nombre and s.monto_centavos = v_cuenta.monto_centavos
      and s.fecha_limite = privado.siguiente_fecha(v_cuenta.fecha_limite, v_cuenta.regla_repeticion, v_cuenta.dia_original)
      and s.regla_repeticion is not distinct from v_cuenta.regla_repeticion and s.aviso_dias is not distinct from v_cuenta.aviso_dias;
    v_borrada := found;
  end if;
  v_gasto := v_cuenta.gasto_id;
  v_hoy := privado.hoy_de_familia(v_cuenta.familia_id);
  update public.cuenta_por_pagar c set
    estado = case when c.fecha_limite < v_hoy then 'vencida' else 'pendiente' end::public.estado_cxp,
    vencida_avisada = c.fecha_limite < v_hoy,
    gasto_id = null, pagada_por = null, pagada_en = null,
    siguiente_id = case when v_borrada then null else c.siguiente_id end
  where c.id = p_id
  returning * into v_cuenta;
  if v_gasto is not null then
    delete from public.gasto g where g.id = v_gasto;
  end if;
  return to_jsonb(v_cuenta);
end;
$$;

revoke execute on function public.guardar_cuenta_por_pagar, public.pagar_cuenta, public.deshacer_pago from public, anon;
grant execute on function public.guardar_cuenta_por_pagar, public.pagar_cuenta, public.deshacer_pago to authenticated;

-- Para Inicio (RF-11) -----------------------------------------------------------------------------------
-- Lo vencido y lo que vence de hoy a 7 días. Solo lo que la RLS deja ver: nada a un Menor.
create or replace function public.resumen_por_pagar(p_familia uuid, p_hoy date)
returns table (id uuid, nombre text, monto_centavos bigint, fecha_limite date, estado public.estado_cxp)
language sql stable security invoker set search_path = '' as $$
  select c.id, c.nombre, c.monto_centavos::bigint, c.fecha_limite, c.estado
  from public.cuenta_por_pagar c
  where c.familia_id = p_familia and c.estado <> 'pagada' and c.fecha_limite <= p_hoy + 7
  order by c.fecha_limite, c.nombre;
$$;
revoke execute on function public.resumen_por_pagar from public, anon;
grant execute on function public.resumen_por_pagar to authenticated;

-- Avisos de pagos (RF-33, RF-44) -------------------------------------------------------------------------
alter table public.aviso drop constraint aviso_tipo;
alter table public.aviso
  add constraint aviso_tipo check (tipo in ('recordatorio', 'lista', 'familia', 'liquidacion', 'pago'));
alter table public.preferencia_aviso drop constraint preferencia_tipo;
alter table public.preferencia_aviso
  add constraint preferencia_tipo check (tipo in ('recordatorio', 'lista', 'familia', 'liquidacion', 'pago'));

-- Dos pasos, para cada familia en su zona horaria:
-- 1. Por vencer: el día del aviso, desde las 9:00, a cada adulto; una vez por fecha límite.
-- 2. Vencidas: al día siguiente del límite, pasa a Vencida y avisa una sola vez.
-- Lo llama avisos_preparar, que corre cada minuto.
create or replace function privado.avisar_pagos()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  c record;
  v_dias int;
  v_texto text;
  v_total int := 0;
begin
  for c in
    select cp.id, cp.familia_id, cp.nombre, cp.monto_centavos, cp.fecha_limite,
      (now() at time zone coalesce(f.zona_horaria, 'America/Mexico_City'))::date as hoy
    from public.cuenta_por_pagar cp join public.familia f on f.id = cp.familia_id
    where cp.estado = 'pendiente' and cp.aviso_dias is not null and cp.avisado_para is distinct from cp.fecha_limite
      and ((cp.fecha_limite - cp.aviso_dias)::timestamp + time '09:00') at time zone coalesce(f.zona_horaria, 'America/Mexico_City') <= now()
    for update of cp skip locked
  loop
    v_dias := c.fecha_limite - c.hoy;
    if v_dias >= 0 then
      v_texto := c.nombre || case v_dias when 0 then ' vence hoy' when 1 then ' vence mañana' else ' vence en ' || v_dias || ' días' end
        || ': ' || privado.texto_pesos(c.monto_centavos);
      insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
      select m.usuario_id, 'pago', 'Por pagar', v_texto, jsonb_build_object('ruta', '/finanzas/por-pagar/' || c.id)
      from public.membresia m where m.familia_id = c.familia_id and m.rol <> 'menor';
      v_total := v_total + 1;
    end if;
    update public.cuenta_por_pagar set avisado_para = fecha_limite where id = c.id;
  end loop;

  for c in
    select cp.id, cp.familia_id, cp.nombre, cp.monto_centavos, cp.fecha_limite, cp.vencida_avisada,
      (now() at time zone coalesce(f.zona_horaria, 'America/Mexico_City'))::date as hoy
    from public.cuenta_por_pagar cp join public.familia f on f.id = cp.familia_id
    where cp.estado = 'pendiente' and cp.fecha_limite < (now() at time zone coalesce(f.zona_horaria, 'America/Mexico_City'))::date
    for update of cp skip locked
  loop
    if not c.vencida_avisada then
      v_dias := c.hoy - c.fecha_limite;
      v_texto := c.nombre || case when v_dias = 1 then ' venció ayer' else ' venció hace ' || v_dias || ' días' end
        || ' (' || privado.texto_pesos(c.monto_centavos) || ')';
      insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
      select m.usuario_id, 'pago', 'Vencida', v_texto, jsonb_build_object('ruta', '/finanzas/por-pagar/' || c.id)
      from public.membresia m where m.familia_id = c.familia_id and m.rol <> 'menor';
      v_total := v_total + 1;
    end if;
    update public.cuenta_por_pagar set estado = 'vencida', vencida_avisada = true where id = c.id;
  end loop;
  return v_total;
end;
$$;
revoke execute on function privado.avisar_pagos from public, anon, authenticated;

-- avisos_preparar de la SPEC 05, más los pagos.
create or replace function public.avisos_preparar()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_zona text;
  v_siguiente timestamptz;
  v_total int := 0;
begin
  for r in
    select rc.id, rc.usuario_id, rc.enviar_en, rc.anticipacion, e.id as evento_id, e.titulo, e.inicio, e.todo_el_dia, e.regla_repeticion
    from public.recordatorio rc join public.evento e on e.id = rc.evento_id
    where rc.enviado = false and rc.enviar_en <= now()
    order by rc.enviar_en
    for update of rc skip locked
  loop
    v_zona := privado.zona_de(r.usuario_id);
    -- Un evento anual lleva su fecha original: se cuenta la vez que toca, la del aviso más su antelación.
    insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos, enviado_en)
    values (r.usuario_id, 'recordatorio', r.titulo,
      privado.texto_momento(
        case when r.regla_repeticion = 'FREQ=YEARLY'
          then r.inicio + make_interval(years => extract(year from ((r.enviar_en + r.anticipacion) at time zone v_zona))::int
            - extract(year from (r.inicio at time zone 'UTC'))::int)
          else r.inicio end,
        r.todo_el_dia, v_zona),
      jsonb_build_object('ruta', '/calendario/' || r.evento_id),
      case when r.enviar_en < now() - interval '1 hour' then now() end);
    if r.regla_repeticion = 'FREQ=YEARLY' then
      v_siguiente := r.enviar_en + interval '1 year';
      while v_siguiente <= now() loop
        v_siguiente := v_siguiente + interval '1 year';
      end loop;
      update public.recordatorio set enviar_en = v_siguiente where id = r.id;
    else
      update public.recordatorio set enviado = true where id = r.id;
    end if;
    v_total := v_total + 1;
  end loop;
  -- Pagos por vencer y vencidos (SPEC 11).
  v_total := v_total + privado.avisar_pagos();
  return v_total;
end;
$$;
