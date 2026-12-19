-- Guardar un evento en un solo viaje (SPEC 06). En el teléfono, con datos móviles, cada
-- viaje a la base es una oportunidad de toparse con una conexión mala; guardar con
-- "Avísame" eran tres (crear el evento, intentar actualizar el recordatorio y crearlo).
-- Ahora es una RPC que hace todo en una transacción y que se puede repetir sin duplicar:
-- el id del evento lo pone la app.

-- Un recordatorio por persona y evento ---------------------------------------------------
-- Si hubiera duplicados de antes, se conserva el que avisa antes.
delete from public.recordatorio r
using public.recordatorio otro
where r.evento_id is not null and r.evento_id = otro.evento_id and r.usuario_id = otro.usuario_id
  and (r.enviar_en, r.id) > (otro.enviar_en, otro.id);
create unique index recordatorio_persona_evento_idx on public.recordatorio (usuario_id, evento_id) where evento_id is not null;

-- La RPC corre como quien llama y usa estas dos ayudas de la SPEC 05 para calcular el aviso.
-- `privado` no se expone en la API: solo se alcanzan desde SQL.
grant execute on function privado.zona_de, privado.momento_aviso to authenticated;

-- Crea o edita el evento y guarda, cambia o quita mi recordatorio. Corre con los permisos
-- de quien llama: las políticas RLS de evento y recordatorio son la barrera, igual que antes.
-- Si el evento no existe (nuevo, o alguien lo borró mientras lo editaba) se crea con ese id;
-- si existe pero no lo puedo editar, falla con 42501.
create or replace function public.guardar_evento(
  p_id uuid,
  p_familia uuid,
  p_titulo text,
  p_tipo public.tipo_evento,
  p_inicio timestamptz,
  p_fin timestamptz,
  p_todo_el_dia boolean,
  p_regla text,
  p_visibilidad public.visibilidad,
  p_anticipacion interval
)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_yo uuid := (select auth.uid());
  v_familia uuid := case when p_visibilidad = 'familiar' then p_familia end;
  v_evento public.evento;
  v_cuando timestamptz;
  v_color public.color_integrante;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;

  update public.evento set
    titulo = p_titulo, tipo = p_tipo, inicio = p_inicio, fin = p_fin, todo_el_dia = p_todo_el_dia,
    regla_repeticion = p_regla, visibilidad = p_visibilidad, familia_id = v_familia
  where id = p_id
  returning * into v_evento;

  if not found then
    if exists (select 1 from public.evento where id = p_id) then
      -- Lo veo, pero la política no me deja editarlo (por ejemplo, un Menor con un evento ajeno).
      raise exception 'No puedes editar este evento' using errcode = '42501';
    end if;
    insert into public.evento (id, familia_id, duenio_id, visibilidad, titulo, tipo, inicio, fin, todo_el_dia, regla_repeticion)
    values (p_id, v_familia, v_yo, p_visibilidad, p_titulo, p_tipo, p_inicio, p_fin, p_todo_el_dia, p_regla)
    returning * into v_evento;
  end if;

  if p_anticipacion is null then
    delete from public.recordatorio where usuario_id = v_yo and evento_id = v_evento.id;
  else
    v_cuando := privado.momento_aviso(v_evento.inicio, v_evento.todo_el_dia, p_anticipacion, privado.zona_de(v_yo));
    -- Un evento anual avisa en su próxima vez.
    while v_evento.regla_repeticion = 'FREQ=YEARLY' and v_cuando <= now() loop
      v_cuando := v_cuando + interval '1 year';
    end loop;
    insert into public.recordatorio (usuario_id, evento_id, anticipacion, enviar_en, enviado)
    values (v_yo, v_evento.id, p_anticipacion, v_cuando, v_cuando <= now())
    on conflict (usuario_id, evento_id) where evento_id is not null
    do update set anticipacion = excluded.anticipacion, enviar_en = excluded.enviar_en, enviado = excluded.enviado;
  end if;

  select u.color into v_color from public.usuario u where u.id = v_evento.duenio_id;
  return jsonb_build_object(
    'id', v_evento.id, 'duenio_id', v_evento.duenio_id, 'visibilidad', v_evento.visibilidad, 'titulo', v_evento.titulo,
    'tipo', v_evento.tipo, 'inicio', v_evento.inicio, 'fin', v_evento.fin, 'todo_el_dia', v_evento.todo_el_dia,
    'regla_repeticion', v_evento.regla_repeticion, 'duenio', jsonb_build_object('color', v_color));
end;
$$;
revoke execute on function public.guardar_evento from public, anon;
grant execute on function public.guardar_evento to authenticated;
