-- Dinero del Menor: domingo y saldo (SPEC 12, RF-40, RF-41). `asignacion` existe desde la Fase 2
-- con RLS (adultos todo; el Menor ve las suyas) y la revisión de que sea un Menor de la
-- familia; aquí se arma lo que faltaba:
--
-- 1. El saldo: lo que se le asignó menos los gastos que pagó él (RF-41). Lo que un adulto le
--    compra lo pagó el adulto y no baja su saldo.
-- 2. Dar dinero se puede repetir sin duplicar, con quién lo dio y en la bitácora.
-- 3. El Menor recibe un aviso cuando le dan dinero.

-- Modelo -------------------------------------------------------------------------------------------
alter table public.asignacion
  add column creado_por uuid references public.usuario (id) on delete set null default auth.uid(),
  add constraint asignacion_monto_maximo check (monto_centavos <= 999999999),
  add constraint asignacion_concepto_largo check (char_length(btrim(concepto)) between 1 and 40);

-- Una asignación no se edita: se borra y se da de nuevo. Así nadie reescribe quién la dio.
revoke update on public.asignacion from authenticated;
drop policy "asignacion: editar" on public.asignacion;
drop policy "asignacion: crear" on public.asignacion;
create policy "asignacion: crear" on public.asignacion for insert to authenticated
  with check (public.es_adulto(familia_id) and creado_por = (select auth.uid()));

create trigger bitacora after insert or update or delete on public.asignacion
  for each row execute function privado.registrar_bitacora();

-- Dar dinero (RF-40) ----------------------------------------------------------------------------------
-- Con el id que pone la app: si ya existe y la di yo (un reintento), la devuelve.
create or replace function public.dar_dinero(p_id uuid, p_familia uuid, p_menor uuid, p_monto bigint, p_concepto text, p_fecha date)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_yo uuid := (select auth.uid());
  v_asignacion public.asignacion;
begin
  if v_yo is null then
    raise exception 'Inicia sesión de nuevo' using errcode = '42501';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha no puede ser futura' using errcode = '22023';
  end if;
  insert into public.asignacion (id, familia_id, menor_id, monto_centavos, concepto, fecha, creado_por)
  values (p_id, p_familia, p_menor, p_monto, btrim(p_concepto), p_fecha, v_yo)
  on conflict do nothing
  returning * into v_asignacion;
  if not found then
    select * into v_asignacion from public.asignacion a where a.id = p_id and a.creado_por = v_yo;
    if not found then
      raise exception 'No puedes guardar esto' using errcode = '42501';
    end if;
  end if;
  return to_jsonb(v_asignacion);
end;
$$;

-- El dinero de un Menor (RF-40, RF-41) --------------------------------------------------------------------
-- Asignado: sus asignaciones. Gastado: los gastos de la familia que pagó él. A un adulto le
-- responde el de cualquier Menor de su familia; a un Menor, solo el suyo; a nadie más, nada.
create or replace function public.dinero_menor(p_familia uuid, p_menor uuid)
returns table (asignado_centavos bigint, gastado_centavos bigint, saldo_centavos bigint)
language sql stable security invoker set search_path = '' as $$
  select a.total, g.total, a.total - g.total
  from (select coalesce(sum(x.monto_centavos), 0)::bigint as total from public.asignacion x
        where x.familia_id = p_familia and x.menor_id = p_menor) a,
       (select coalesce(sum(x.monto_centavos), 0)::bigint as total from public.gasto x
        where x.familia_id = p_familia and x.pago_usuario_id = p_menor) g
  where public.es_adulto(p_familia) or (select auth.uid()) = p_menor;
$$;

revoke execute on function public.dar_dinero, public.dinero_menor from public, anon;
grant execute on function public.dar_dinero, public.dinero_menor to authenticated;

-- Aviso al Menor ------------------------------------------------------------------------------------------
-- "Te dieron $200.00: Domingo". Usa el tipo `familia`, que el Menor no apaga.
create or replace function privado.avisar_asignacion()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.membresia m where m.usuario_id = new.menor_id and m.familia_id = new.familia_id) then
    insert into public.aviso (usuario_id, tipo, titulo, cuerpo, datos)
    values (new.menor_id, 'familia', 'Tu dinero',
      'Te dieron ' || privado.texto_pesos(new.monto_centavos) || coalesce(': ' || nullif(btrim(new.concepto), ''), ''),
      jsonb_build_object('ruta', '/finanzas'));
  end if;
  return null;
end;
$$;
create trigger avisar_asignacion after insert on public.asignacion
  for each row execute function privado.avisar_asignacion();
revoke execute on function privado.avisar_asignacion from public, anon, authenticated;
