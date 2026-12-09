-- Kasa: al quitar a alguien o eliminar su cuenta, lo familiar se queda con su
-- nombre y lo personal se va con la persona (RN-15, supuestos T6 y T10).
--
-- 1. integrante_historico guarda el nombre de quien deja una familia, para que
--    la familia siga viendo "Pagó: Luis" aunque Luis ya no esté.
-- 2. Eliminar una cuenta en Auth ya no borra la fila de usuario (eso borraba en
--    cascada notas y eventos familiares, y dejaba gastos sin "quién pagó"). La
--    fila se da de baja: se vacían sus datos y se borra todo lo personal.

create table public.integrante_historico (
  familia_id uuid not null references public.familia (id) on delete cascade,
  usuario_id uuid not null,
  nombre text not null,
  rol public.rol not null,
  salio_en timestamptz not null default now(),
  primary key (familia_id, usuario_id)
);
alter table public.integrante_historico enable row level security;
grant select on public.integrante_historico to authenticated;
create policy "historico: lo ve la familia" on public.integrante_historico for select to authenticated
  using (public.es_miembro(familia_id));

-- Al salir de una familia (quitar, salir o baja) se guarda su nombre.
create or replace function privado.guardar_historico()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.familia f where f.id = old.familia_id) then
    insert into public.integrante_historico (familia_id, usuario_id, nombre, rol)
    select old.familia_id, old.usuario_id, u.nombre, old.rol from public.usuario u where u.id = old.usuario_id
    on conflict (familia_id, usuario_id) do update set nombre = excluded.nombre, rol = excluded.rol, salio_en = now();
  end if;
  return null;
end;
$$;
create trigger guardar_historico after delete on public.membresia
  for each row execute function privado.guardar_historico();

-- Al volver a la familia, deja de contar como ex integrante.
create or replace function privado.limpiar_historico()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.integrante_historico h where h.familia_id = new.familia_id and h.usuario_id = new.usuario_id;
  return null;
end;
$$;
create trigger limpiar_historico after insert on public.membresia
  for each row execute function privado.limpiar_historico();

-- La fila de usuario ya no depende de auth.users: se da de baja en lugar de borrarse.
alter table public.usuario drop constraint usuario_id_fkey;
alter table public.usuario add column dado_de_baja_en timestamptz;

create or replace function privado.dar_de_baja()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Sale de su familia: el disparador guarda su nombre en el historial y el
  -- disparador diferido sigue exigiendo que quede un Administrador (RN-02).
  delete from public.membresia where usuario_id = old.id;
  -- Lo personal se va con la persona (RN-06, RN-15).
  delete from public.nota where duenio_id = old.id and visibilidad = 'personal';
  delete from public.lista where duenio_id = old.id and visibilidad = 'personal';
  delete from public.evento where duenio_id = old.id and visibilidad = 'personal';
  delete from public.movimiento_personal where usuario_id = old.id;
  delete from public.recordatorio where usuario_id = old.id;
  delete from public.aviso where usuario_id = old.id;
  delete from public.preferencia_aviso where usuario_id = old.id;
  delete from public.dispositivo_push where usuario_id = old.id;
  delete from public.intento_invitacion where usuario_id = old.id;
  -- Perfil vacío: la foto se borra del bucket aparte (T10).
  update public.usuario
  set nombre = '', color = null, foto_ruta = null, fecha_nacimiento = null, dado_de_baja_en = now()
  where id = old.id;
  return old;
end;
$$;
create trigger dar_de_baja_al_eliminar_cuenta before delete on auth.users
  for each row execute function privado.dar_de_baja();

revoke execute on function privado.guardar_historico, privado.limpiar_historico, privado.dar_de_baja
  from public, anon, authenticated;
