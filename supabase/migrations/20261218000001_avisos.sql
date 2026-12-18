-- Notificaciones (SPEC 05). Las tablas recordatorio, dispositivo_push, aviso y
-- preferencia_aviso existen con RLS desde la Fase 2; aquí se arma lo que las conecta:
--
-- 1. El aviso es a la vez la bandeja de cada persona y la cola de envío por push.
-- 2. Tres disparadores crean avisos: un recordatorio que llega a su hora (vía la función
--    programada), un artículo nuevo en una lista familiar y alguien que entra a la familia.
-- 3. Mover un evento mueve los recordatorios de todos, no solo el de quien lo edita.
-- 4. pg_cron llama cada minuto a la Edge Function `avisos`, que manda por Expo Push.
--    Las funciones de envío solo las ejecuta service_role (la Edge Function).

-- Modelo -------------------------------------------------------------------------------

alter table public.aviso
  -- null = falta decidir el push; con fecha, ya se mandó (o se decidió no mandarlo).
  add column enviado_en timestamptz,
  -- Clave para juntar avisos seguidos de la misma persona en la misma lista.
  add column agrupa text,
  add column actualizado_en timestamptz not null default now(),
  add constraint aviso_tipo check (tipo in ('recordatorio', 'lista', 'familia'));
create index aviso_pendiente_idx on public.aviso (creado_en) where enviado_en is null;
create index aviso_usuario_idx on public.aviso (usuario_id, creado_en desc);

alter table public.preferencia_aviso
  add constraint preferencia_tipo check (tipo in ('recordatorio', 'lista', 'familia'));

-- Resultado de cada envío, para leer después los recibos de Expo.
create table public.envio_push (
  id uuid primary key default gen_random_uuid(),
  aviso_id uuid not null references public.aviso (id) on delete cascade,
  dispositivo_id uuid references public.dispositivo_push (id) on delete set null,
  ticket text,
  estado text not null check (estado in ('enviado', 'error', 'entregado')),
  detalle text,
  creado_en timestamptz not null default now()
);
create index envio_push_ticket_idx on public.envio_push (creado_en) where estado = 'enviado' and ticket is not null;
-- Solo la Edge Function (service_role) la usa: RLS activa y sin políticas.
alter table public.envio_push enable row level security;
revoke all on public.envio_push from anon, authenticated;

-- Ayudas ------------------------------------------------------------------------------

-- Zona horaria de la familia de una persona (la de México si no tiene).
create or replace function privado.zona_de(p_usuario uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select f.zona_horaria from public.membresia m join public.familia f on f.id = m.familia_id where m.usuario_id = p_usuario),
    'America/Mexico_City');
$$;

-- Momento del aviso de un recordatorio. Un evento de todo el día se guarda a las 12:00 UTC
-- de su fecha y avisa desde las 9:00 de la zona de la familia (RF-44).
create or replace function privado.momento_aviso(p_inicio timestamptz, p_todo_el_dia boolean, p_anticipacion interval, p_zona text)
returns timestamptz language sql immutable set search_path = '' as $$
  select case when p_todo_el_dia
    then ((p_inicio at time zone 'UTC')::date + time '09:00') at time zone p_zona
    else p_inicio end - p_anticipacion;
$$;

-- "Hoy a las 8:00 p. m.", "Mañana, todo el día" o "24 de diciembre a las 9:30 a. m.".
create or replace function privado.texto_momento(p_inicio timestamptz, p_todo_el_dia boolean, p_zona text)
returns text language plpgsql stable set search_path = '' as $$
declare
  v_meses text[] := array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
    'septiembre', 'octubre', 'noviembre', 'diciembre'];
  v_local timestamp := case when p_todo_el_dia then (p_inicio at time zone 'UTC') else (p_inicio at time zone p_zona) end;
  v_hoy date := (now() at time zone p_zona)::date;
  v_dia text;
  v_hora text;
begin
  v_dia := case v_local::date
    when v_hoy then 'Hoy'
    when v_hoy + 1 then 'Mañana'
    else extract(day from v_local)::int || ' de ' || v_meses[extract(month from v_local)::int] end;
  if p_todo_el_dia then
    return v_dia || ', todo el día';
  end if;
  v_hora := to_char(v_local, 'FMHH12:MI') || case when extract(hour from v_local) < 12 then ' a. m.' else ' p. m.' end;
  return v_dia || ' a las ' || v_hora;
end;
$$;

-- Mover un evento mueve los recordatorios de todos ---------------------------------------

create or replace function privado.recalcular_recordatorios()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_cuando timestamptz;
begin
  for r in select id, usuario_id, anticipacion from public.recordatorio where evento_id = new.id loop
    v_cuando := privado.momento_aviso(new.inicio, new.todo_el_dia, r.anticipacion, privado.zona_de(r.usuario_id));
    -- Un evento anual avisa en su próxima vez.
    while new.regla_repeticion = 'FREQ=YEARLY' and v_cuando <= now() loop
      v_cuando := v_cuando + interval '1 year';
    end loop;
    update public.recordatorio set enviar_en = v_cuando, enviado = v_cuando <= now() where id = r.id;
  end loop;
  return null;
end;
$$;
create trigger recalcular_recordatorios after update of inicio, todo_el_dia on public.evento
  for each row when (old.inicio is distinct from new.inicio or old.todo_el_dia is distinct from new.todo_el_dia)
  execute function privado.recalcular_recordatorios();

-- Artículo nuevo en una lista familiar: aviso para los demás ------------------------------

create or replace function privado.avisar_articulo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_lista record;
  v_autor uuid := coalesce(new.agregado_por, (select auth.uid()));
  v_nombre text;
  v_clave text;
  m record;
  v_aviso record;
  v_cantidad int;
begin
  select id, nombre, familia_id, visibilidad into v_lista from public.lista where id = new.lista_id;
  if v_autor is null or v_lista.visibilidad <> 'familiar' then
    return null;
  end if;
  select nombre into v_nombre from public.usuario where id = v_autor;
  v_clave := 'lista:' || v_lista.id || ':' || v_autor;
  for m in select usuario_id from public.membresia where familia_id = v_lista.familia_id and usuario_id <> v_autor loop
    -- Lo que la misma persona agrega a la misma lista en 10 minutos se junta en un aviso.
    select id, datos into v_aviso from public.aviso
      where usuario_id = m.usuario_id and agrupa = v_clave and enviado_en is null and creado_en > now() - interval '10 minutes'
      order by creado_en desc limit 1 for update;
    if found then
      v_cantidad := coalesce((v_aviso.datos ->> 'cantidad')::int, 1) + 1;
      update public.aviso set
        cuerpo = coalesce(v_nombre, 'Alguien') || ' agregó ' || v_cantidad || ' cosas a ' || v_lista.nombre,
        datos = jsonb_build_object('ruta', '/listas/' || v_lista.id, 'cantidad', v_cantidad),
        leido = false,
        actualizado_en = now()
      where id = v_aviso.id;
    else
      insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos, agrupa)
      values (m.usuario_id, 'lista', v_lista.nombre,
        coalesce(v_nombre, 'Alguien') || ' agregó ' || new.texto || ' a ' || v_lista.nombre,
        jsonb_build_object('ruta', '/listas/' || v_lista.id, 'cantidad', 1), v_clave);
    end if;
  end loop;
  return null;
end;
$$;
create trigger avisar_articulo after insert on public.articulo_lista
  for each row execute function privado.avisar_articulo();

-- Alguien entra a la familia: aviso para quienes la administran --------------------------

create or replace function privado.avisar_integrante()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_nombre text;
begin
  select nombre into v_nombre from public.usuario where id = new.usuario_id;
  insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
  select m.usuario_id, 'familia', 'Familia', coalesce(v_nombre, 'Alguien') || ' se unió a la familia',
    jsonb_build_object('ruta', '/familia')
  from public.membresia m
  where m.familia_id = new.familia_id and m.rol = 'administrador' and m.usuario_id <> new.usuario_id;
  return null;
end;
$$;
create trigger avisar_integrante after insert on public.membresia
  for each row execute function privado.avisar_integrante();

-- Registrar el teléfono ----------------------------------------------------------------

-- Guarda el token de Expo de quien llama. Si el teléfono era de otra persona (por ejemplo,
-- uno compartido), pasa a quien inició sesión: los avisos siguen a la sesión.
create or replace function public.registrar_dispositivo(p_token text, p_plataforma text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if coalesce(p_token, '') !~ '^Expo(nent)?PushToken\[.+\]$' or p_plataforma not in ('ios', 'android') then
    raise exception 'Dispositivo no válido' using errcode = '22023';
  end if;
  insert into public.dispositivo_push (usuario_id, token_expo, plataforma) values (v_yo, p_token, p_plataforma)
  on conflict (token_expo) do update set usuario_id = excluded.usuario_id, plataforma = excluded.plataforma, creado_en = now();
end;
$$;
revoke execute on function public.registrar_dispositivo from public, anon;
grant execute on function public.registrar_dispositivo to authenticated;

-- Envío (solo service_role) ------------------------------------------------------------

-- Recordatorios que ya llegaron a su hora → avisos. Un recordatorio anual se reprograma;
-- uno con más de 1 hora de atraso queda en la bandeja sin push. Devuelve cuántos tomó.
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
  return v_total;
end;
$$;

-- Avisos listos para mandar por push, con los teléfonos de su dueño. Los marca como
-- enviados en la misma transacción para que dos llamadas no manden lo mismo. Los de una
-- lista esperan 2 minutos sin cambios (o 10 desde el primero) para juntar lo que llega
-- seguido. Quien apagó ese tipo, o no tiene teléfono, no recibe push: el aviso queda en
-- su bandeja.
create or replace function public.avisos_por_enviar(p_limite integer default 500)
returns table (aviso_id uuid, titulo text, cuerpo text, datos jsonb, dispositivos jsonb)
language plpgsql security definer set search_path = '' as $$
begin
  return query
  with listos as (
    select a.id from public.aviso a
    where a.enviado_en is null
      and (a.tipo <> 'lista' or a.actualizado_en <= now() - interval '2 minutes' or a.creado_en <= now() - interval '10 minutes')
    order by a.creado_en
    limit greatest(p_limite, 1)
    for update skip locked
  ), marcados as (
    update public.aviso a set enviado_en = now() from listos where a.id = listos.id
    returning a.id, a.usuario_id, a.tipo, a.titulo, a.cuerpo, a.datos
  )
  select m.id, m.titulo, m.cuerpo, m.datos,
    (select jsonb_agg(jsonb_build_object('id', d.id, 'token', d.token_expo)) from public.dispositivo_push d where d.usuario_id = m.usuario_id)
  from marcados m
  where not exists (select 1 from public.preferencia_aviso p where p.usuario_id = m.usuario_id and p.tipo = m.tipo and not p.activo)
    and exists (select 1 from public.dispositivo_push d where d.usuario_id = m.usuario_id);
end;
$$;

-- Guarda el resultado de cada mensaje y borra los teléfonos que Expo ya no reconoce.
-- p_envios: [{ "aviso": uuid, "dispositivo": uuid, "ticket": text|null, "estado": text, "detalle": text|null }]
create or replace function public.avisos_registrar_envios(p_envios jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.envio_push (aviso_id, dispositivo_id, ticket, estado, detalle)
  select (e ->> 'aviso')::uuid, (e ->> 'dispositivo')::uuid, e ->> 'ticket', e ->> 'estado', e ->> 'detalle'
  from jsonb_array_elements(coalesce(p_envios, '[]'::jsonb)) e;
  delete from public.dispositivo_push d
  using jsonb_array_elements(coalesce(p_envios, '[]'::jsonb)) e
  where d.id = (e ->> 'dispositivo')::uuid and e ->> 'detalle' = 'DeviceNotRegistered';
end;
$$;

-- Tickets que ya pueden tener recibo (Expo los da tras ~15 minutos y los guarda 24 horas).
create or replace function public.avisos_por_revisar(p_limite integer default 1000)
returns table (ticket text) language sql security definer set search_path = '' as $$
  select e.ticket from public.envio_push e
  where e.estado = 'enviado' and e.ticket is not null
    and e.creado_en <= now() - interval '15 minutes' and e.creado_en > now() - interval '24 hours'
  order by e.creado_en
  limit greatest(p_limite, 1);
$$;

-- p_recibos: [{ "ticket": text, "estado": "ok" | "error", "detalle": text|null }]
create or replace function public.avisos_registrar_recibos(p_recibos jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.envio_push e set
    estado = case when r ->> 'estado' = 'ok' then 'entregado' else 'error' end,
    detalle = r ->> 'detalle'
  from jsonb_array_elements(coalesce(p_recibos, '[]'::jsonb)) r
  where e.ticket = r ->> 'ticket';
  delete from public.dispositivo_push d
  using public.envio_push e
  where e.dispositivo_id = d.id and e.detalle = 'DeviceNotRegistered';
end;
$$;

revoke execute on function public.avisos_preparar, public.avisos_por_enviar, public.avisos_registrar_envios,
  public.avisos_por_revisar, public.avisos_registrar_recibos from public, anon, authenticated;
grant execute on function public.avisos_preparar, public.avisos_por_enviar, public.avisos_registrar_envios,
  public.avisos_por_revisar, public.avisos_registrar_recibos to service_role;

revoke execute on all functions in schema privado from public, anon, authenticated;
-- Excepción de la Fase 2: las políticas RLS llaman a estas funciones con el rol de quien consulta.
grant execute on function privado.familia_de_gasto, privado.familia_de_cuenta, privado.participa_en_gasto
  to authenticated;

-- Planificador -------------------------------------------------------------------------

-- Llama a la Edge Function `avisos`. La dirección del proyecto y la llave viven en Vault
-- (project_url, avisos_llave) y no en el repositorio; sin ellas (base local, CI) no hace nada.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create or replace function privado.llamar_avisos()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
  v_llave text := (select decrypted_secret from vault.decrypted_secrets where name = 'avisos_llave');
begin
  if v_url is null or v_llave is null then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', v_llave),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000);
end;
$$;
revoke execute on function privado.llamar_avisos from public, anon, authenticated;

select cron.schedule('avisos', '* * * * *', 'select privado.llamar_avisos()');
