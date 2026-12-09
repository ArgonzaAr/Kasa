-- Kasa: crear familia, invitaciones y miembros (RF-04 a RF-07, ADR-002, ADR-004).
-- Las operaciones con varias reglas a la vez son funciones rpc que validan el
-- rol dentro de una transacción. Las tablas familia, membresia e invitacion no
-- tienen permisos de escritura directa para usuarios.

-- ¿El correo del usuario actual está verificado? (RF-01)
create or replace function privado.correo_verificado()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select u.email_confirmed_at is not null from auth.users u where u.id = (select auth.uid())), false);
$$;

-- Primer color de integrante que nadie usa en la familia; si todos están
-- ocupados, el primero de la lista (RN-18, supuesto T11).
create or replace function privado.color_libre(p_familia uuid)
returns public.color_integrante language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select c from unnest(enum_range(null::public.color_integrante)) as c
     where c not in (
       select u.color from public.usuario u
       join public.membresia m on m.usuario_id = u.id
       where m.familia_id = p_familia and u.color is not null)
     limit 1),
    'azul'::public.color_integrante);
$$;

-- Código de 6 caracteres sin 0, O, 1 ni I. 256 es múltiplo de 32: sin sesgo.
create or replace function privado.nuevo_codigo()
returns char(6) language plpgsql volatile set search_path = '' as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  codigo text := '';
begin
  for i in 0..5 loop
    codigo := codigo || substr(alfabeto, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return codigo;
end;
$$;

-- Crear familia: familia, membresía de Administrador, 3 listas y categorías
-- iniciales en una sola transacción (RF-04, RF-18, RF-27).
create or replace function public.crear_familia(p_nombre text, p_zona_horaria text default 'America/Mexico_City')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_familia uuid;
begin
  if v_yo is null then
    raise exception 'Inicia sesión para crear una familia' using errcode = '28000';
  end if;
  if not privado.correo_verificado() then
    raise exception 'Confirma tu correo antes de crear una familia' using errcode = '42501', hint = 'correo_sin_verificar';
  end if;
  if exists (select 1 from public.membresia m where m.usuario_id = v_yo) then
    raise exception 'Ya perteneces a una familia' using errcode = '23505', hint = 'ya_tienes_familia';
  end if;
  if p_zona_horaria not in (select name from pg_catalog.pg_timezone_names) then
    raise exception 'Zona horaria no válida' using errcode = '22023';
  end if;

  insert into public.familia (nombre, zona_horaria) values (btrim(p_nombre), p_zona_horaria)
  returning id into v_familia;

  insert into public.membresia (usuario_id, familia_id, rol) values (v_yo, v_familia, 'administrador');
  update public.usuario set color = coalesce(color, privado.color_libre(v_familia)) where id = v_yo;

  insert into public.lista (familia_id, duenio_id, visibilidad, nombre, tipo) values
    (v_familia, v_yo, 'familiar', 'Súper', 'compras'),
    (v_familia, v_yo, 'familiar', 'Por hacer', 'tareas'),
    (v_familia, v_yo, 'familiar', 'Películas', 'peliculas');

  insert into public.categoria (familia_id, nombre, icono) values
    (v_familia, 'Comida', 'comida'),
    (v_familia, 'Casa', 'casa'),
    (v_familia, 'Transporte', 'transporte'),
    (v_familia, 'Escuela', 'escuela'),
    (v_familia, 'Salud', 'salud'),
    (v_familia, 'Otros', 'otros');

  return v_familia;
end;
$$;

-- Crear invitación: solo Administrador, solo roles Miembro o Administrador (T7).
create or replace function public.crear_invitacion(p_rol public.rol default 'miembro')
returns table (id uuid, codigo text, vence_en timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare
  v_familia uuid := public.mi_familia();
  v_inv public.invitacion;
begin
  if v_familia is null or not public.es_admin(v_familia) then
    raise exception 'Solo un Administrador puede invitar' using errcode = '42501';
  end if;
  if p_rol = 'menor' then
    raise exception 'El Menor no se invita: se crea desde Mi familia' using errcode = '22023';
  end if;
  loop
    begin
      insert into public.invitacion (familia_id, codigo, rol, creada_por)
      values (v_familia, privado.nuevo_codigo(), p_rol, (select auth.uid()))
      returning * into v_inv;
      exit;
    exception when unique_violation then
      -- Choque de código (muy raro): se intenta con otro.
    end;
  end loop;
  return query select v_inv.id, v_inv.codigo::text, v_inv.vence_en;
end;
$$;

create or replace function public.cancelar_invitacion(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.invitacion i set estado = 'cancelada'
  where i.id = p_id and i.estado = 'vigente' and public.es_admin(i.familia_id);
  if not found then
    raise exception 'No hay una invitación vigente que puedas cancelar' using errcode = 'P0002';
  end if;
end;
$$;

-- Aceptar invitación (RF-06, RN-03, RN-04). Devuelve un resultado en lugar de
-- lanzar error para que el intento fallido quede registrado (límite: 10 por hora).
create or replace function public.aceptar_invitacion(p_codigo text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_codigo text := upper(regexp_replace(coalesce(p_codigo, ''), '[\s-]', '', 'g'));
  v_inv public.invitacion;
  v_resultado text;
begin
  if v_yo is null then
    raise exception 'Inicia sesión para unirte' using errcode = '28000';
  end if;

  if (select count(*) from public.intento_invitacion t
      where t.usuario_id = v_yo and not t.exitoso and t.en > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('resultado', 'demasiados_intentos');
  end if;

  select * into v_inv from public.invitacion i where i.codigo = v_codigo for update;

  v_resultado := case
    when not privado.correo_verificado() then 'correo_sin_verificar'
    when exists (select 1 from public.membresia m where m.usuario_id = v_yo) then 'ya_tienes_familia'
    when v_inv.id is null then 'no_existe'
    when v_inv.estado = 'aceptada' then 'usada'
    when v_inv.estado = 'cancelada' then 'cancelada'
    when v_inv.estado = 'vencida' or v_inv.vence_en <= now() then 'vencida'
    else 'aceptada'
  end;

  insert into public.intento_invitacion (usuario_id, exitoso) values (v_yo, v_resultado = 'aceptada');

  if v_resultado <> 'aceptada' then
    return jsonb_build_object('resultado', v_resultado);
  end if;

  insert into public.membresia (usuario_id, familia_id, rol) values (v_yo, v_inv.familia_id, v_inv.rol);
  update public.usuario set color = coalesce(color, privado.color_libre(v_inv.familia_id)) where id = v_yo;
  update public.invitacion set estado = 'aceptada', aceptada_por = v_yo where id = v_inv.id;

  return jsonb_build_object('resultado', 'aceptada', 'familia_id', v_inv.familia_id);
end;
$$;

-- Cambiar el rol de un integrante (RF-07). El disparador diferido impide dejar
-- a la familia sin Administrador (RN-02).
create or replace function public.cambiar_rol(p_usuario uuid, p_rol public.rol)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_familia uuid := public.mi_familia();
begin
  if v_familia is null or not public.es_admin(v_familia) then
    raise exception 'Solo un Administrador cambia roles' using errcode = '42501';
  end if;
  update public.membresia set rol = p_rol where usuario_id = p_usuario and familia_id = v_familia;
  if not found then
    raise exception 'Esa persona no es de tu familia' using errcode = 'P0002';
  end if;
end;
$$;

-- Quitar a un integrante (Administrador) o salir uno mismo (RF-07, RF-10).
-- Lo familiar se queda con su nombre; lo personal se va con la persona (RN-15).
-- La cuenta de un Menor se elimina aparte, en la Edge Function (supuesto T6).
create or replace function public.quitar_miembro(p_usuario uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_familia uuid := public.mi_familia();
begin
  if v_familia is null then
    raise exception 'No perteneces a una familia' using errcode = 'P0002';
  end if;
  if p_usuario <> (select auth.uid()) and not public.es_admin(v_familia) then
    raise exception 'Solo un Administrador quita integrantes' using errcode = '42501';
  end if;
  delete from public.membresia where usuario_id = p_usuario and familia_id = v_familia;
  if not found then
    raise exception 'Esa persona no es de tu familia' using errcode = 'P0002';
  end if;
  -- Sus recordatorios y avisos de cosas familiares dejan de tener sentido.
  delete from public.recordatorio r where r.usuario_id = p_usuario
    and (r.cuenta_por_pagar_id is not null
         or exists (select 1 from public.evento e where e.id = r.evento_id and e.visibilidad = 'familiar'));
end;
$$;

revoke execute on function public.crear_familia, public.crear_invitacion, public.cancelar_invitacion,
  public.aceptar_invitacion, public.cambiar_rol, public.quitar_miembro from public, anon;
grant execute on function public.crear_familia, public.crear_invitacion, public.cancelar_invitacion,
  public.aceptar_invitacion, public.cambiar_rol, public.quitar_miembro to authenticated;

-- Las funciones internas no se llaman desde la API.
revoke execute on all functions in schema privado from public, anon, authenticated;
-- Excepción: las políticas RLS llaman a estas funciones con el rol de quien consulta.
grant execute on function privado.familia_de_gasto, privado.familia_de_cuenta, privado.participa_en_gasto
  to authenticated;
