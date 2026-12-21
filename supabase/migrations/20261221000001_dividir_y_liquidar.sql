-- Dividir gastos, quién debe a quién y liquidar (SPEC 08). Las tablas `division` y
-- `liquidacion` existen con RLS desde la Fase 2; aquí se arma lo que les faltaba:
--
-- 1. La forma de dividir se guarda (`division.porcentaje`) para poder recalcular las partes.
-- 2. Las partes siempre suman el total (RN-09), revisado al terminar cada transacción.
-- 3. Las partes las calcula la base: `guardar_gasto` recibe la división y la aplica.
-- 4. Los saldos salen de divisiones y liquidaciones (RN-10), neto por par.
-- 5. Una liquidación se guarda con una RPC repetible y avisa a quien pagó y a quien recibió.
-- 6. Quien ya salió conserva sus partes, y se le puede liquidar (RN-15).
-- 7. Los cambios de una división quedan en la bitácora (RNF-11).

-- Modelo -------------------------------------------------------------------------------------

-- Nulo en partes iguales. Por porcentaje, todos los del gasto lo tienen y suman 100.
alter table public.division
  add column porcentaje smallint check (porcentaje between 1 and 100);

alter table public.liquidacion
  add column creado_por uuid references public.usuario (id) default auth.uid(),
  add constraint liquidacion_monto_maximo check (monto_centavos <= 999999999);

-- Una liquidación no se edita: se borra y se registra de nuevo. Así nadie reescribe quién
-- la registró.
revoke update on public.liquidacion from authenticated;
drop policy "liquidacion: editar" on public.liquidacion;
drop policy "liquidacion: crear" on public.liquidacion;
create policy "liquidacion: crear" on public.liquidacion for insert to authenticated
  with check (public.es_adulto(familia_id) and creado_por = (select auth.uid()));

-- Las partes suman el total (RN-09) --------------------------------------------------------------
-- Se revisa al final de la transacción: guardar_gasto cambia el monto y las partes en
-- varias instrucciones, y solo al terminar tiene sentido comparar.
create or replace function privado.revisar_division()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_gasto uuid;
  v_monto bigint;
  v_n int;
  v_suma bigint;
  v_con_porcentaje int;
  v_porcentajes int;
begin
  if tg_table_name = 'gasto' then
    v_gasto := new.id;
  elsif tg_op = 'DELETE' then
    v_gasto := old.gasto_id;
  else
    v_gasto := new.gasto_id;
  end if;
  select g.monto_centavos into v_monto from public.gasto g where g.id = v_gasto;
  if not found then
    return null;
  end if;
  select count(*), coalesce(sum(d.parte_centavos), 0), count(d.porcentaje), coalesce(sum(d.porcentaje), 0)
    into v_n, v_suma, v_con_porcentaje, v_porcentajes
  from public.division d where d.gasto_id = v_gasto;
  if v_n = 0 then
    return null;
  end if;
  if v_n < 2 or v_suma <> v_monto
     or (v_con_porcentaje > 0 and (v_con_porcentaje <> v_n or v_porcentajes <> 100)) then
    raise exception 'Las partes no suman el total' using errcode = '23514';
  end if;
  return null;
end;
$$;
create constraint trigger partes_suman after insert or update or delete on public.division
  deferrable initially deferred for each row execute function privado.revisar_division();
create constraint trigger partes_suman after update of monto_centavos on public.gasto
  deferrable initially deferred for each row execute function privado.revisar_division();

-- Cómo se calculan las partes (RN-09) --------------------------------------------------------
-- p_partes: [{"usuario": uuid, "porcentaje": entero o null}]. Sin porcentaje, partes iguales.
-- Cada parte se redondea hacia abajo y los centavos que sobran van a quien pagó; si no
-- participa, al participante de id menor. `calcularPartes` en @kasa/compartido hace lo mismo.
create or replace function privado.calcular_division(p_monto bigint, p_pago uuid, p_partes jsonb)
returns table (usuario_id uuid, parte_centavos bigint, porcentaje smallint)
language sql immutable set search_path = '' as $$
  with p as (
    select (e ->> 'usuario')::uuid as u, (e ->> 'porcentaje')::smallint as pct
    from jsonb_array_elements(p_partes) e
  ),
  base as (
    select p.u, p.pct,
      case when p.pct is null then p_monto / (select count(*) from p) else p_monto * p.pct / 100 end as parte
    from p
  ),
  resto as (select p_monto - sum(b.parte) as r from base b),
  quien as (
    select coalesce((select b.u from base b where b.u = p_pago), (select b.u from base b order by b.u limit 1)) as u
  )
  select b.u, (b.parte + case when b.u = q.u then r.r else 0 end)::bigint, b.pct
  from base b, resto r, quien q;
$$;

-- Integridad entre familias ---------------------------------------------------------------------
-- Igual que en la SPEC 07, salvo dos ramas:
-- - division: al editar, la persona se revisa solo si cambió. Así las partes de quien ya
--   salió se pueden recalcular (RN-15).
-- - liquidacion: quien paga y quien recibe pueden ser de la familia o haber salido de ella.
--   La deuda no desaparece porque alguien deje la familia.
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
    if tg_op = 'INSERT' or new.usuario_id is distinct from old.usuario_id or new.gasto_id is distinct from old.gasto_id then
      select g.familia_id into v_familia from public.gasto g where g.id = new.gasto_id;
      if not privado.pertenece(new.usuario_id, v_familia) then
        raise exception 'La persona de la división no es de la familia' using errcode = '23514';
      end if;
    end if;
  elsif tg_table_name = 'liquidacion' then
    if tg_op = 'INSERT' or new.familia_id is distinct from old.familia_id
       or new.paga_id is distinct from old.paga_id or new.recibe_id is distinct from old.recibe_id then
      if not (privado.pertenece(new.paga_id, new.familia_id) or exists (
                select 1 from public.integrante_historico h where h.usuario_id = new.paga_id and h.familia_id = new.familia_id))
         or not (privado.pertenece(new.recibe_id, new.familia_id) or exists (
                select 1 from public.integrante_historico h where h.usuario_id = new.recibe_id and h.familia_id = new.familia_id)) then
        raise exception 'La liquidación es entre personas de la familia' using errcode = '23514';
      end if;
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

-- Bitácora de lo familiar --------------------------------------------------------------------
-- Igual que antes, más `division`: la familia sale de su gasto y el registro es el gasto.
-- Si el gasto ya se borró (en cascada), su propio borrado ya quedó en la bitácora.
create or replace function privado.registrar_bitacora()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_fila jsonb := to_jsonb(coalesce(new, old));
  v_familia uuid := (v_fila ->> 'familia_id')::uuid;
  v_registro uuid := coalesce((v_fila ->> 'id')::uuid, (v_fila ->> 'usuario_id')::uuid);
begin
  if v_familia is null and tg_table_name = 'movimiento' then
    select c.familia_id into v_familia from public.cuenta_compartida c
    where c.id = (v_fila ->> 'cuenta_id')::uuid;
  elsif tg_table_name = 'division' then
    v_registro := (v_fila ->> 'gasto_id')::uuid;
    select g.familia_id into v_familia from public.gasto g where g.id = v_registro;
  end if;
  if v_familia is null or not exists (select 1 from public.familia f where f.id = v_familia) then
    return null;
  end if;
  insert into public.bitacora (familia_id, actor_id, tabla, registro_id, accion, antes)
  values (
    v_familia,
    (select auth.uid()),
    tg_table_name,
    v_registro,
    lower(tg_op),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end
  );
  return null;
end;
$$;
create trigger bitacora after insert or update or delete on public.division
  for each row execute function privado.registrar_bitacora();

-- Guardar un gasto, ahora con su división --------------------------------------------------
-- La de la SPEC 07 más p_division, con valor por defecto para que un APK anterior siga
-- guardando con nueve parámetros:
-- - null: en un alta, sin división; en una edición, se conserva la forma y se recalculan
--   las partes con el monto y quien pagó nuevos.
-- - {"forma": "ninguna"}: quita la división.
-- - {"forma": "iguales", "usuarios": [uuid, ...]}
-- - {"forma": "porcentaje", "partes": [{"usuario": uuid, "porcentaje": 50}, ...]}
-- Las partes nunca llegan del cliente: las calcula privado.calcular_division.
drop function public.guardar_gasto(uuid, boolean, uuid, bigint, uuid, uuid, uuid, date, text);
create or replace function public.guardar_gasto(
  p_id uuid,
  p_nuevo boolean,
  p_familia uuid,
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
  v_yo uuid := (select auth.uid());
  v_nota text := nullif(btrim(p_nota), '');
  v_gasto public.gasto;
  v_forma text := p_division ->> 'forma';
  v_partes jsonb;
  v_parte record;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  -- La fecha la pone la app con el día local. El día de margen cubre la diferencia con UTC.
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha de un gasto no puede ser futura' using errcode = '22023';
  end if;

  -- La división pedida, como [{"usuario", "porcentaje"}].
  if p_division is not null then
    if v_forma = 'ninguna' then
      v_partes := '[]'::jsonb;
    elsif v_forma = 'iguales' and jsonb_typeof(p_division -> 'usuarios') = 'array' then
      select coalesce(jsonb_agg(jsonb_build_object('usuario', u)), '[]'::jsonb) into v_partes
      from jsonb_array_elements_text(p_division -> 'usuarios') u;
    elsif v_forma = 'porcentaje' and jsonb_typeof(p_division -> 'partes') = 'array' then
      -- Primero que cada uno sea un entero de 1 a 100; luego, la suma. En dos pasos para
      -- no convertir a número algo que no lo es.
      if exists (select 1 from jsonb_array_elements(p_division -> 'partes') e
                 where case when coalesce(e ->> 'porcentaje', '') ~ '^[0-9]{1,3}$'
                            then (e ->> 'porcentaje')::int not between 1 and 100 else true end) then
        raise exception 'Cada porcentaje es un entero de 1 a 100' using errcode = '22023';
      end if;
      if (select coalesce(sum((e ->> 'porcentaje')::int), 0) from jsonb_array_elements(p_division -> 'partes') e) <> 100 then
        raise exception 'Los porcentajes deben sumar 100 %%' using errcode = '22023';
      end if;
      select coalesce(jsonb_agg(jsonb_build_object('usuario', e ->> 'usuario', 'porcentaje', (e ->> 'porcentaje')::int)), '[]'::jsonb)
        into v_partes
      from jsonb_array_elements(p_division -> 'partes') e;
    else
      raise exception 'La forma de dividir no es válida' using errcode = '22023';
    end if;
    if v_forma <> 'ninguna' and (
         jsonb_array_length(v_partes) < 2
         or (select count(distinct e ->> 'usuario') from jsonb_array_elements(v_partes) e) <> jsonb_array_length(v_partes)) then
      raise exception 'Se divide entre dos personas o más' using errcode = '22023';
    end if;
  end if;

  if p_nuevo then
    insert into public.gasto (id, familia_id, categoria_id, pago_usuario_id, beneficiario_id, creado_por, monto_centavos, fecha, nota)
    values (p_id, p_familia, p_categoria, p_pago, p_beneficiario, v_yo, p_monto, p_fecha, v_nota)
    on conflict do nothing
    returning * into v_gasto;
    if not found then
      -- Un reintento: se devuelve lo ya guardado, sin tocarlo.
      select * into v_gasto from public.gasto g where g.id = p_id and g.creado_por = v_yo;
      if not found then
        raise exception 'No puedes guardar este gasto' using errcode = '42501';
      end if;
      return to_jsonb(v_gasto) || jsonb_build_object('division', privado.division_json(v_gasto.id));
    end if;
    -- La forma usada se propone en el siguiente gasto (RF-37). Un APK anterior no la manda.
    if p_division is not null then
      update public.membresia set division_predeterminada = jsonb_build_object('forma', v_forma, 'partes', v_partes)
      where usuario_id = v_yo and familia_id = v_gasto.familia_id;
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
    -- Sin división pedida, se recalcula la que ya tenía.
    if p_division is null then
      select coalesce(jsonb_agg(jsonb_build_object('usuario', d.usuario_id, 'porcentaje', d.porcentaje)), '[]'::jsonb)
        into v_partes
      from public.division d where d.gasto_id = v_gasto.id;
    end if;
  end if;

  if v_partes is not null then
    -- Quien se agrega a una división es un adulto de la familia. Quien ya estaba y salió
    -- se conserva.
    if exists (
      select 1 from jsonb_array_elements(v_partes) e
      where not exists (select 1 from public.division d where d.gasto_id = v_gasto.id and d.usuario_id = (e ->> 'usuario')::uuid)
        and not exists (select 1 from public.membresia m
                        where m.usuario_id = (e ->> 'usuario')::uuid and m.familia_id = v_gasto.familia_id and m.rol <> 'menor')) then
      raise exception 'Solo se divide entre adultos de la familia' using errcode = '23514';
    end if;
    delete from public.division d
    where d.gasto_id = v_gasto.id
      and not exists (select 1 from jsonb_array_elements(v_partes) e where (e ->> 'usuario')::uuid = d.usuario_id);
    for v_parte in select * from privado.calcular_division(v_gasto.monto_centavos, v_gasto.pago_usuario_id, v_partes) loop
      update public.division set parte_centavos = v_parte.parte_centavos, porcentaje = v_parte.porcentaje
      where gasto_id = v_gasto.id and usuario_id = v_parte.usuario_id;
      if not found then
        insert into public.division (gasto_id, usuario_id, parte_centavos, porcentaje)
        values (v_gasto.id, v_parte.usuario_id, v_parte.parte_centavos, v_parte.porcentaje);
      end if;
    end loop;
  end if;

  return to_jsonb(v_gasto) || jsonb_build_object('division', privado.division_json(v_gasto.id));
end;
$$;

-- Las partes de un gasto, como las devuelve guardar_gasto. Lee con los permisos de quien llama.
create or replace function privado.division_json(p_gasto uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('usuario_id', d.usuario_id, 'parte_centavos', d.parte_centavos,
    'porcentaje', d.porcentaje) order by d.parte_centavos desc, d.usuario_id), '[]'::jsonb)
  from public.division d where d.gasto_id = p_gasto;
$$;

revoke execute on function public.guardar_gasto from public, anon;
grant execute on function public.guardar_gasto to authenticated;
revoke execute on function privado.calcular_division, privado.division_json, privado.revisar_division
  from public, anon, authenticated;
grant execute on function privado.calcular_division, privado.division_json to authenticated;

-- Quién debe a quién (RF-38, RN-10) --------------------------------------------------------------
-- Por cada gasto dividido, cada participante que no pagó le debe su parte a quien pagó.
-- Cada liquidación resta de lo que quien paga le debe a quien recibe. Neto por par, sin
-- simplificar cadenas. Solo para adultos de la familia.
create or replace function public.saldos_familia(p_familia uuid)
returns table (debe_id uuid, acreedor_id uuid, monto_centavos bigint)
language sql stable security invoker set search_path = ''
as $$
  with deudas as (
    select d.usuario_id as deudor, g.pago_usuario_id as acreedor, d.parte_centavos::bigint as monto
    from public.division d
    join public.gasto g on g.id = d.gasto_id
    where g.familia_id = p_familia and g.pago_usuario_id is not null and d.usuario_id <> g.pago_usuario_id
    union all
    select l.recibe_id, l.paga_id, l.monto_centavos::bigint
    from public.liquidacion l
    where l.familia_id = p_familia
  ),
  netos as (
    select least(x.deudor, x.acreedor) as a, greatest(x.deudor, x.acreedor) as b,
      sum(case when x.deudor < x.acreedor then x.monto else -x.monto end) as neto
    from deudas x
    group by 1, 2
  )
  select
    case when n.neto > 0 then n.a else n.b end,
    case when n.neto > 0 then n.b else n.a end,
    abs(n.neto)::bigint
  from netos n
  where n.neto <> 0 and public.es_adulto(p_familia)
  order by abs(n.neto) desc, 1, 2;
$$;
revoke execute on function public.saldos_familia from public, anon;
grant execute on function public.saldos_familia to authenticated;

-- Registrar una liquidación (RF-39) --------------------------------------------------------------
-- Con el id que pone la app. Si ese id ya es una liquidación que registré yo (un reintento),
-- la devuelve sin tocarla: ni duplica el pago ni manda otro aviso.
create or replace function public.guardar_liquidacion(
  p_id uuid,
  p_familia uuid,
  p_paga uuid,
  p_recibe uuid,
  p_monto bigint,
  p_fecha date
)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_liquidacion public.liquidacion;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha de un pago no puede ser futura' using errcode = '22023';
  end if;
  insert into public.liquidacion (id, familia_id, paga_id, recibe_id, monto_centavos, fecha, creado_por)
  values (p_id, p_familia, p_paga, p_recibe, p_monto, p_fecha, v_yo)
  on conflict do nothing
  returning * into v_liquidacion;
  if not found then
    select * into v_liquidacion from public.liquidacion l where l.id = p_id and l.creado_por = v_yo;
    if not found then
      raise exception 'No puedes guardar este pago' using errcode = '42501';
    end if;
  end if;
  return to_jsonb(v_liquidacion);
end;
$$;
revoke execute on function public.guardar_liquidacion from public, anon;
grant execute on function public.guardar_liquidacion to authenticated;

-- Aviso de liquidación (RF-39, RF-45) --------------------------------------------------------------
alter table public.aviso drop constraint aviso_tipo;
alter table public.aviso
  add constraint aviso_tipo check (tipo in ('recordatorio', 'lista', 'familia', 'liquidacion'));
alter table public.preferencia_aviso drop constraint preferencia_tipo;
alter table public.preferencia_aviso
  add constraint preferencia_tipo check (tipo in ('recordatorio', 'lista', 'familia', 'liquidacion'));

-- Quien pagó y quien recibió reciben aviso, menos quien lo registró, que ya lo sabe. Quien
-- ya salió de la familia no recibe avisos de ella.
create or replace function privado.avisar_liquidacion()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_autor uuid := coalesce(new.creado_por, (select auth.uid()));
  v_quien text;
  v_paga text;
  v_recibe text;
  v_monto text := '$' || to_char(new.monto_centavos / 100.0, 'FM999,999,990.00');
  v_datos jsonb := jsonb_build_object('ruta', '/finanzas/saldos');
begin
  select coalesce(nullif(nombre, ''), 'Alguien') into v_quien from public.usuario where id = v_autor;
  select coalesce(nullif(nombre, ''), 'Alguien') into v_paga from public.usuario where id = new.paga_id;
  select coalesce(nullif(nombre, ''), 'Alguien') into v_recibe from public.usuario where id = new.recibe_id;
  v_quien := coalesce(v_quien, 'Alguien');

  if new.recibe_id is distinct from v_autor and exists (
       select 1 from public.membresia m where m.usuario_id = new.recibe_id and m.familia_id = new.familia_id) then
    insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
    values (new.recibe_id, 'liquidacion', 'Pagos entre la familia',
      case when new.paga_id = v_autor then v_quien || ' registró que te pagó ' || v_monto
           else v_quien || ' registró que ' || v_paga || ' te pagó ' || v_monto end,
      v_datos);
  end if;
  if new.paga_id is distinct from v_autor and exists (
       select 1 from public.membresia m where m.usuario_id = new.paga_id and m.familia_id = new.familia_id) then
    insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
    values (new.paga_id, 'liquidacion', 'Pagos entre la familia',
      case when new.recibe_id = v_autor then v_quien || ' registró que le pagaste ' || v_monto
           else v_quien || ' registró que le pagaste ' || v_monto || ' a ' || v_recibe end,
      v_datos);
  end if;
  return null;
end;
$$;
create trigger avisar_liquidacion after insert on public.liquidacion
  for each row execute function privado.avisar_liquidacion();
revoke execute on function privado.avisar_liquidacion from public, anon, authenticated;
