-- Kasa: funciones auxiliares de permisos y reglas de integridad (ADR-002).
-- Las funciones auxiliares son security definer para leer membresia sin
-- chocar con sus propias políticas; leen el rol en cada consulta (supuesto T1).

-- Esquema privado: no se expone por la API de Supabase.
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
grant usage on schema privado to authenticated, service_role;

-- Funciones auxiliares ------------------------------------------------------------

-- La familia del usuario que hace la consulta (V1: una sola).
create or replace function public.mi_familia()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select m.familia_id from public.membresia m where m.usuario_id = (select auth.uid());
$$;

-- Su rol en esa familia, o null si no pertenece.
create or replace function public.mi_rol(p_familia uuid)
returns public.rol
language sql stable security definer
set search_path = ''
as $$
  select m.rol from public.membresia m
  where m.usuario_id = (select auth.uid()) and m.familia_id = p_familia;
$$;

create or replace function public.es_miembro(p_familia uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membresia m
    where m.usuario_id = (select auth.uid()) and m.familia_id = p_familia
  );
$$;

-- Administrador o Miembro.
create or replace function public.es_adulto(p_familia uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membresia m
    where m.usuario_id = (select auth.uid()) and m.familia_id = p_familia
      and m.rol in ('administrador', 'miembro')
  );
$$;

create or replace function public.es_admin(p_familia uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membresia m
    where m.usuario_id = (select auth.uid()) and m.familia_id = p_familia
      and m.rol = 'administrador'
  );
$$;

-- ¿El usuario que consulta comparte familia con otra persona? (perfiles, fotos)
create or replace function public.comparte_familia(p_otro uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.membresia yo
    join public.membresia otro on otro.familia_id = yo.familia_id
    where yo.usuario_id = (select auth.uid()) and otro.usuario_id = p_otro
  );
$$;

-- Uso interno: ¿una persona pertenece a una familia?
create or replace function privado.pertenece(p_usuario uuid, p_familia uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_usuario is null or exists (
    select 1 from public.membresia m where m.usuario_id = p_usuario and m.familia_id = p_familia
  );
$$;

revoke execute on function public.mi_familia, public.mi_rol, public.es_miembro, public.es_adulto,
  public.es_admin, public.comparte_familia from public, anon;
grant execute on function public.mi_familia, public.mi_rol, public.es_miembro, public.es_adulto,
  public.es_admin, public.comparte_familia to authenticated, service_role;

-- Perfil automático al registrarse ---------------------------------------------

create or replace function privado.crear_perfil()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.usuario (id, nombre)
  values (new.id, coalesce(nullif(btrim(new.raw_user_meta_data ->> 'nombre'), ''), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger crear_perfil_al_registrarse
after insert on auth.users
for each row execute function privado.crear_perfil();

-- Siempre al menos un Administrador (RN-01, RN-02) ------------------------------
-- Disparador diferido: permite nombrar a otro Administrador y luego cambiar el
-- propio rol dentro de la misma transacción.

create or replace function privado.validar_administrador()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.familia f where f.id = old.familia_id)
     and exists (select 1 from public.membresia m where m.familia_id = old.familia_id)
     and not exists (
       select 1 from public.membresia m
       where m.familia_id = old.familia_id and m.rol = 'administrador'
     ) then
    raise exception 'La familia debe tener al menos un Administrador. Nombra a otro antes de este cambio.'
      using errcode = 'P0001', hint = 'ultimo_administrador';
  end if;
  return null;
end;
$$;

create constraint trigger siempre_un_administrador
after update or delete on public.membresia
deferrable initially deferred
for each row execute function privado.validar_administrador();

-- Integridad entre familias -----------------------------------------------------
-- Una fila familiar solo puede apuntar a personas, categorías y cuentas de su
-- misma familia. Es defensa adicional a RLS: evita mezclar familias por error.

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
    if not privado.pertenece(new.pago_usuario_id, v_familia)
       or not privado.pertenece(new.beneficiario_id, v_familia) then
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

create trigger misma_familia before insert or update on public.gasto
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.division
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.liquidacion
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.asignacion
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.evento_participante
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.articulo_lista
  for each row execute function privado.validar_misma_familia();
create trigger misma_familia before insert or update on public.movimiento
  for each row execute function privado.validar_misma_familia();

-- Fecha de actualización de notas
create or replace function privado.tocar_actualizado()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;
create trigger tocar_actualizado before update on public.nota
  for each row execute function privado.tocar_actualizado();

-- Bitácora de lo familiar ----------------------------------------------------

create or replace function privado.registrar_bitacora()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_fila jsonb := to_jsonb(coalesce(new, old));
  v_familia uuid := (v_fila ->> 'familia_id')::uuid;
begin
  if v_familia is null and tg_table_name = 'movimiento' then
    select c.familia_id into v_familia from public.cuenta_compartida c
    where c.id = (v_fila ->> 'cuenta_id')::uuid;
  end if;
  if v_familia is null or not exists (select 1 from public.familia f where f.id = v_familia) then
    return null;
  end if;
  insert into public.bitacora (familia_id, actor_id, tabla, registro_id, accion, antes)
  values (
    v_familia,
    (select auth.uid()),
    tg_table_name,
    coalesce((v_fila ->> 'id')::uuid, (v_fila ->> 'usuario_id')::uuid),
    lower(tg_op),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end
  );
  return null;
end;
$$;

create trigger bitacora after insert or update or delete on public.gasto
  for each row execute function privado.registrar_bitacora();
create trigger bitacora after insert or update or delete on public.cuenta_por_pagar
  for each row execute function privado.registrar_bitacora();
create trigger bitacora after insert or update or delete on public.cuenta_compartida
  for each row execute function privado.registrar_bitacora();
create trigger bitacora after insert or update or delete on public.movimiento
  for each row execute function privado.registrar_bitacora();
create trigger bitacora after insert or update or delete on public.liquidacion
  for each row execute function privado.registrar_bitacora();
create trigger bitacora after insert or update or delete on public.membresia
  for each row execute function privado.registrar_bitacora();
