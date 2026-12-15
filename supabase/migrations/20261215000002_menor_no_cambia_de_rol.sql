-- Kasa: un Menor no cambia de rol y nadie se vuelve Menor con cambiar_rol.
--
-- Web y móvil ya ocultan los botones de rol para un Menor, pero el rpc aceptaba
-- convertir a un Menor en Administrador o Miembro, y a un adulto en Menor, si un
-- Administrador lo llamaba por fuera de la pantalla. Los permisos viven en la
-- base: aquí se cierra ese hueco.
--
-- El Menor solo nace con la función menores (service_role inserta en
-- membresia con rol menor) y no tiene otra vía para cambiar de rol:
--   - authenticated solo actualiza division_predeterminada en membresia.
--   - service_role no tiene UPDATE en membresia (20261215000001).
--   - invitacion.rol tiene CHECK (miembro, administrador) y crear_invitacion
--     rechaza el rol menor.
-- Por eso basta con validar dentro de cambiar_rol. Firma y permisos no cambian.

create or replace function public.cambiar_rol(p_usuario uuid, p_rol public.rol)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_familia uuid := public.mi_familia();
  v_actual public.rol;
begin
  if v_familia is null or not public.es_admin(v_familia) then
    raise exception 'Solo un Administrador cambia roles' using errcode = '42501';
  end if;

  select m.rol into v_actual from public.membresia m
  where m.usuario_id = p_usuario and m.familia_id = v_familia
  for update;
  if not found then
    raise exception 'Esa persona no es de tu familia' using errcode = 'P0002';
  end if;

  if v_actual = 'menor' then
    raise exception 'El rol de un Menor no se puede cambiar' using errcode = '22023', hint = 'menor_sin_cambio_de_rol';
  end if;
  if p_rol = 'menor' then
    raise exception 'Nadie se vuelve Menor cambiando su rol: el Menor se crea desde Mi familia'
      using errcode = '22023', hint = 'menor_sin_cambio_de_rol';
  end if;

  update public.membresia set rol = p_rol where usuario_id = p_usuario and familia_id = v_familia;
end;
$$;
