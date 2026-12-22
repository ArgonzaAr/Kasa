-- Cuentas compartidas y pagar un gasto desde una cuenta (SPEC 10, RF-34 a RF-36, RN-13). Las
-- tablas `cuenta_compartida` y `movimiento` existen con RLS (solo adultos) y bitácora desde la
-- Fase 2; aquí se arma lo que faltaba:
--
-- 1. El movimiento de un gasto pagado desde una cuenta lo mantiene la base (RN-13).
-- 2. Ese movimiento no se edita ni se borra a mano: cambia con su gasto.
-- 3. Una transferencia se guarda entera (salida y entrada) y se borra entera.
-- 4. Depósitos, retiros y transferencias se pueden repetir sin duplicar.
-- 5. guardar_gasto recibe la cuenta, con valor por defecto para el APK anterior.

-- Límites -------------------------------------------------------------------------------------
alter table public.cuenta_compartida
  add constraint cuenta_nombre_largo check (char_length(btrim(nombre)) between 1 and 40),
  add constraint cuenta_banco_largo check (char_length(banco) <= 40),
  add constraint cuenta_saldo_inicial check (saldo_inicial_centavos between 0 and 999999999);
alter table public.movimiento
  add constraint movimiento_monto_maximo check (monto_centavos <= 999999999),
  add constraint movimiento_nota_largo check (char_length(nota) <= 200);

-- El gasto ahora puede cambiar de cuenta.
grant update (cuenta_compartida_id) on public.gasto to authenticated;

-- El movimiento de un gasto (RN-13) ------------------------------------------------------------
-- Lo crea, mueve y borra la base al cambiar el gasto. Mientras lo hace deja una marca en la
-- transacción para que el disparador de protección la deje pasar.
create or replace function privado.sincronizar_movimiento_de_gasto()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_nota text;
begin
  perform set_config('kasa.sincronizando', 'si', true);
  if tg_op = 'DELETE' then
    delete from public.movimiento where gasto_id = old.id;
  elsif new.cuenta_compartida_id is null then
    delete from public.movimiento where gasto_id = new.id;
  else
    select 'Gasto: ' || c.nombre into v_nota from public.categoria c where c.id = new.categoria_id;
    v_nota := coalesce(v_nota, 'Gasto');
    update public.movimiento
    set cuenta_id = new.cuenta_compartida_id, monto_centavos = new.monto_centavos, fecha = new.fecha, nota = v_nota
    where gasto_id = new.id;
    if not found then
      insert into public.movimiento (cuenta_id, gasto_id, tipo, monto_centavos, fecha, nota)
      values (new.cuenta_compartida_id, new.id, 'retiro', new.monto_centavos, new.fecha, v_nota);
    end if;
  end if;
  perform set_config('kasa.sincronizando', '', true);
  -- Antes de borrar, devolver la fila deja seguir el borrado; después, no importa.
  return case when tg_op = 'DELETE' then old end;
end;
$$;
-- Al borrar el gasto va antes: después, `on delete set null` ya habría soltado el movimiento.
create trigger sincronizar_movimiento_al_borrar before delete on public.gasto
  for each row execute function privado.sincronizar_movimiento_de_gasto();
create trigger sincronizar_movimiento after insert or update of cuenta_compartida_id, monto_centavos, fecha, categoria_id on public.gasto
  for each row execute function privado.sincronizar_movimiento_de_gasto();

-- Nadie crea, cambia ni borra a mano el movimiento de un gasto. Al borrar la cuenta, sus
-- movimientos se van en cascada: para entonces la cuenta ya no existe y se deja pasar.
create or replace function privado.proteger_movimiento_de_gasto()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_fila public.movimiento := case when tg_op = 'INSERT' then new else old end;
begin
  if v_fila.gasto_id is not null
     and coalesce(current_setting('kasa.sincronizando', true), '') <> 'si'
     and exists (select 1 from public.cuenta_compartida c where c.id = v_fila.cuenta_id) then
    raise exception 'Este movimiento es de un gasto: cámbialo desde el gasto' using errcode = '42501';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger proteger_movimiento_de_gasto before insert or update or delete on public.movimiento
  for each row execute function privado.proteger_movimiento_de_gasto();

-- Una transferencia se borra entera ------------------------------------------------------------
create or replace function privado.borrar_otra_mitad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.movimiento where transferencia_id = old.transferencia_id and id <> old.id;
  return null;
end;
$$;
create trigger borrar_otra_mitad after delete on public.movimiento
  for each row when (old.transferencia_id is not null) execute function privado.borrar_otra_mitad();

revoke execute on function privado.sincronizar_movimiento_de_gasto, privado.proteger_movimiento_de_gasto, privado.borrar_otra_mitad
  from public, anon, authenticated;

-- Depósito o retiro a mano ---------------------------------------------------------------------
-- Con el id que pone la app: si ya existe en esa cuenta (un reintento), lo devuelve.
create or replace function public.guardar_movimiento(p_id uuid, p_cuenta uuid, p_tipo public.tipo_movimiento, p_monto bigint, p_fecha date, p_nota text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_mov public.movimiento;
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_tipo not in ('deposito', 'retiro') then
    raise exception 'Para pasar dinero entre cuentas usa Transferir' using errcode = '22023';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha de un movimiento no puede ser futura' using errcode = '22023';
  end if;
  insert into public.movimiento (id, cuenta_id, tipo, monto_centavos, fecha, nota)
  values (p_id, p_cuenta, p_tipo, p_monto, p_fecha, nullif(btrim(p_nota), ''))
  on conflict do nothing
  returning * into v_mov;
  if not found then
    select * into v_mov from public.movimiento m where m.id = p_id and m.cuenta_id = p_cuenta;
    if not found then
      raise exception 'No puedes guardar este movimiento' using errcode = '42501';
    end if;
  end if;
  return to_jsonb(v_mov);
end;
$$;

-- Transferir entre cuentas (RF-35) -------------------------------------------------------------
-- Las dos mitades juntas, con el mismo monto y fecha, y `transferencia_id` = p_id. Repetible.
create or replace function public.transferir(p_id uuid, p_origen uuid, p_destino uuid, p_monto bigint, p_fecha date, p_nota text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_origen uuid;
  v_destino uuid;
  v_nota text := nullif(btrim(p_nota), '');
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_origen = p_destino then
    raise exception 'Elige dos cuentas distintas' using errcode = '22023';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha de un movimiento no puede ser futura' using errcode = '22023';
  end if;
  -- Dos intentos a la vez no crean dos transferencias.
  perform pg_advisory_xact_lock(hashtext(p_id::text));
  if not exists (select 1 from public.movimiento m where m.transferencia_id = p_id) then
    select c.familia_id into v_origen from public.cuenta_compartida c where c.id = p_origen;
    select c.familia_id into v_destino from public.cuenta_compartida c where c.id = p_destino;
    if v_origen is null or v_destino is null then
      raise exception 'No puedes usar esas cuentas' using errcode = '42501';
    end if;
    if v_origen <> v_destino then
      raise exception 'Las dos cuentas deben ser de la familia' using errcode = '23514';
    end if;
    insert into public.movimiento (cuenta_id, transferencia_id, tipo, monto_centavos, fecha, nota) values
      (p_origen, p_id, 'transferencia_salida', p_monto, p_fecha, v_nota),
      (p_destino, p_id, 'transferencia_entrada', p_monto, p_fecha, v_nota);
  end if;
  return (select jsonb_build_object('transferencia_id', p_id, 'movimientos', jsonb_agg(to_jsonb(m) order by m.tipo))
          from public.movimiento m where m.transferencia_id = p_id);
end;
$$;

-- Saldos (RF-36, RN-13) --------------------------------------------------------------------------
-- Saldo inicial más depósitos y entradas, menos retiros y salidas. Solo lo que la RLS deja ver.
create or replace function public.saldos_cuentas(p_familia uuid)
returns table (cuenta_id uuid, saldo_centavos bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id,
    (c.saldo_inicial_centavos + coalesce(sum(case when m.tipo in ('deposito', 'transferencia_entrada') then m.monto_centavos
                                                  else -m.monto_centavos end), 0))::bigint
  from public.cuenta_compartida c
  left join public.movimiento m on m.cuenta_id = c.id
  where c.familia_id = p_familia
  group by c.id, c.saldo_inicial_centavos;
$$;

revoke execute on function public.guardar_movimiento, public.transferir, public.saldos_cuentas from public, anon;
grant execute on function public.guardar_movimiento, public.transferir, public.saldos_cuentas to authenticated;

-- Guardar un gasto, ahora con la cuenta de la que se pagó ------------------------------------------
-- La de la SPEC 08 más p_cuenta. Las llamadas de 9 y 10 parámetros siguen funcionando.
drop function public.guardar_gasto(uuid, boolean, uuid, bigint, uuid, uuid, uuid, date, text, jsonb);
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
  p_division jsonb default null,
  p_cuenta jsonb default null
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
  -- {"id": …} pone la cuenta, {"id": null} la quita; sin p_cuenta, un alta va sin cuenta y una
  -- edición conserva la que tenía (SPEC 10).
  v_cuenta uuid := (p_cuenta ->> 'id')::uuid;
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
    insert into public.gasto (id, familia_id, categoria_id, pago_usuario_id, beneficiario_id, creado_por, monto_centavos, fecha, nota, cuenta_compartida_id)
    values (p_id, p_familia, p_categoria, p_pago, p_beneficiario, v_yo, p_monto, p_fecha, v_nota, v_cuenta)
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
      monto_centavos = p_monto, fecha = p_fecha, nota = v_nota,
      cuenta_compartida_id = case when p_cuenta is null then cuenta_compartida_id else v_cuenta end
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
revoke execute on function public.guardar_gasto from public, anon;
grant execute on function public.guardar_gasto to authenticated;
