-- Kasa: seguridad a nivel de fila según la matriz de permisos de la Fase 0 (ADR-002).
-- Regla central: lo Personal solo lo ve su dueño, incluso frente al Administrador,
-- y un Menor solo ve de dinero lo que le corresponde (RN-06, RN-07).
-- Ninguna tabla queda sin RLS. La interfaz solo oculta; la barrera es esta.

-- Funciones auxiliares que leen tablas protegidas sin recursión de políticas.
create or replace function privado.familia_de_gasto(p_gasto uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.familia_id from public.gasto g where g.id = p_gasto;
$$;

create or replace function privado.familia_de_cuenta(p_cuenta uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.familia_id from public.cuenta_compartida c where c.id = p_cuenta;
$$;

create or replace function privado.participa_en_gasto(p_gasto uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.division d where d.gasto_id = p_gasto and d.usuario_id = (select auth.uid())
  );
$$;

-- Solo el dueño cambia la visibilidad o la familia de un registro (RN-05), y el
-- dueño nunca cambia.
create or replace function privado.solo_duenio_cambia_visibilidad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.duenio_id is distinct from old.duenio_id then
    raise exception 'El dueño de un registro no cambia' using errcode = '42501';
  end if;
  if (new.visibilidad is distinct from old.visibilidad or new.familia_id is distinct from old.familia_id)
     and old.duenio_id is distinct from (select auth.uid())
     and (select auth.uid()) is not null then
    raise exception 'Solo el dueño cambia si algo es Familiar o Personal' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger solo_duenio_visibilidad before update on public.nota
  for each row execute function privado.solo_duenio_cambia_visibilidad();
create trigger solo_duenio_visibilidad before update on public.lista
  for each row execute function privado.solo_duenio_cambia_visibilidad();
create trigger solo_duenio_visibilidad before update on public.evento
  for each row execute function privado.solo_duenio_cambia_visibilidad();

-- Permisos base de tabla --------------------------------------------------------
-- Nadie anónimo toca datos. Los usuarios autenticados reciben solo lo necesario;
-- las columnas sensibles se cambian únicamente con funciones rpc.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select on all tables in schema public to authenticated;
revoke select on public.intento_invitacion from authenticated;

grant update (nombre, color, foto_ruta, fecha_nacimiento) on public.usuario to authenticated;
grant update (nombre, zona_horaria) on public.familia to authenticated;
grant update (division_predeterminada) on public.membresia to authenticated;

grant insert, delete on public.nota, public.lista, public.evento to authenticated;
grant update (titulo, contenido, fijada, visibilidad, familia_id) on public.nota to authenticated;
grant update (nombre, tipo, visibilidad, familia_id) on public.lista to authenticated;
grant update (titulo, tipo, inicio, fin, todo_el_dia, regla_repeticion, visibilidad, familia_id)
  on public.evento to authenticated;

-- gasto_id de un artículo solo lo pone la función que registra la compra (RN-17).
grant insert (id, lista_id, texto, hecho, hecho_por, agregado_por, orden, precio_centavos, cantidad)
  on public.articulo_lista to authenticated;
grant update (texto, hecho, hecho_por, orden, precio_centavos, cantidad) on public.articulo_lista to authenticated;
grant delete on public.articulo_lista to authenticated;

grant insert, delete on public.evento_participante to authenticated;
grant insert, update, delete on public.recordatorio, public.categoria, public.gasto, public.division,
  public.liquidacion, public.cuenta_por_pagar, public.cuenta_compartida, public.movimiento,
  public.asignacion, public.movimiento_personal, public.dispositivo_push, public.preferencia_aviso
  to authenticated;
grant update (leido), delete on public.aviso to authenticated;

alter table public.articulo_lista alter column agregado_por set default auth.uid();
alter table public.gasto alter column creado_por set default auth.uid();

-- RLS en todas las tablas -------------------------------------------------------

alter table public.usuario enable row level security;
alter table public.familia enable row level security;
alter table public.membresia enable row level security;
alter table public.invitacion enable row level security;
alter table public.intento_invitacion enable row level security;
alter table public.nota enable row level security;
alter table public.lista enable row level security;
alter table public.articulo_lista enable row level security;
alter table public.evento enable row level security;
alter table public.evento_participante enable row level security;
alter table public.recordatorio enable row level security;
alter table public.categoria enable row level security;
alter table public.gasto enable row level security;
alter table public.division enable row level security;
alter table public.liquidacion enable row level security;
alter table public.cuenta_por_pagar enable row level security;
alter table public.cuenta_compartida enable row level security;
alter table public.movimiento enable row level security;
alter table public.asignacion enable row level security;
alter table public.movimiento_personal enable row level security;
alter table public.dispositivo_push enable row level security;
alter table public.aviso enable row level security;
alter table public.preferencia_aviso enable row level security;
alter table public.bitacora enable row level security;

-- Perfil (ADR-007): lo ve la familia, lo edita solo su dueño, sin excepción. ----

create policy "perfil: me ve mi familia" on public.usuario for select to authenticated
  using (id = (select auth.uid()) or public.comparte_familia(id));
create policy "perfil: solo yo lo edito" on public.usuario for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Familia, membresía e invitaciones ---------------------------------------------

create policy "familia: la ven sus miembros" on public.familia for select to authenticated
  using (public.es_miembro(id));
create policy "familia: la edita un Administrador" on public.familia for update to authenticated
  using (public.es_admin(id)) with check (public.es_admin(id));

create policy "membresia: la ve la familia" on public.membresia for select to authenticated
  using (public.es_miembro(familia_id));
-- Solo su propia división predeterminada; rol y familia cambian por rpc.
create policy "membresia: mi división predeterminada" on public.membresia for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));

create policy "invitacion: la ve un Administrador" on public.invitacion for select to authenticated
  using (public.es_admin(familia_id));

-- intento_invitacion: sin políticas, nadie lo lee por la API.

-- Notas, listas y eventos: Familiar o Personal (RN-05) ---------------------------

create policy "nota: ver" on public.nota for select to authenticated
  using (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  );
create policy "nota: crear" on public.nota for insert to authenticated
  with check (
    duenio_id = (select auth.uid())
    and (visibilidad = 'personal' or public.es_miembro(familia_id))
  );
-- El Menor edita o borra solo las suyas.
create policy "nota: editar" on public.nota for update to authenticated
  using (
    duenio_id = (select auth.uid())
    or (visibilidad = 'familiar' and public.es_adulto(familia_id))
  )
  with check (
    (visibilidad = 'personal' and duenio_id = (select auth.uid()))
    or (visibilidad = 'familiar' and public.es_miembro(familia_id)
        and (duenio_id = (select auth.uid()) or public.es_adulto(familia_id)))
  );
create policy "nota: borrar" on public.nota for delete to authenticated
  using (
    duenio_id = (select auth.uid())
    or (visibilidad = 'familiar' and public.es_adulto(familia_id))
  );

create policy "lista: ver" on public.lista for select to authenticated
  using (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  );
create policy "lista: crear" on public.lista for insert to authenticated
  with check (
    duenio_id = (select auth.uid())
    and (visibilidad = 'personal' or public.es_miembro(familia_id))
  );
-- Las listas familiares las edita toda la familia, Menor incluido.
create policy "lista: editar" on public.lista for update to authenticated
  using (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  )
  with check (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  );
create policy "lista: borrar" on public.lista for delete to authenticated
  using (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  );

-- Un artículo se ve y se edita si su lista se ve (la subconsulta aplica RLS de lista).
create policy "articulo: ver" on public.articulo_lista for select to authenticated
  using (exists (select 1 from public.lista l where l.id = lista_id));
create policy "articulo: crear" on public.articulo_lista for insert to authenticated
  with check (exists (select 1 from public.lista l where l.id = lista_id));
create policy "articulo: editar" on public.articulo_lista for update to authenticated
  using (exists (select 1 from public.lista l where l.id = lista_id))
  with check (exists (select 1 from public.lista l where l.id = lista_id));
create policy "articulo: borrar" on public.articulo_lista for delete to authenticated
  using (exists (select 1 from public.lista l where l.id = lista_id));

create policy "evento: ver" on public.evento for select to authenticated
  using (
    (visibilidad = 'familiar' and public.es_miembro(familia_id))
    or (visibilidad = 'personal' and duenio_id = (select auth.uid()))
  );
create policy "evento: crear" on public.evento for insert to authenticated
  with check (
    duenio_id = (select auth.uid())
    and (visibilidad = 'personal' or public.es_miembro(familia_id))
  );
create policy "evento: editar" on public.evento for update to authenticated
  using (
    duenio_id = (select auth.uid())
    or (visibilidad = 'familiar' and public.es_adulto(familia_id))
  )
  with check (
    (visibilidad = 'personal' and duenio_id = (select auth.uid()))
    or (visibilidad = 'familiar' and public.es_miembro(familia_id)
        and (duenio_id = (select auth.uid()) or public.es_adulto(familia_id)))
  );
create policy "evento: borrar" on public.evento for delete to authenticated
  using (
    duenio_id = (select auth.uid())
    or (visibilidad = 'familiar' and public.es_adulto(familia_id))
  );

create policy "participante: ver" on public.evento_participante for select to authenticated
  using (exists (select 1 from public.evento e where e.id = evento_id));
create policy "participante: agregar" on public.evento_participante for insert to authenticated
  with check (exists (
    select 1 from public.evento e where e.id = evento_id
      and (e.duenio_id = (select auth.uid()) or (e.visibilidad = 'familiar' and public.es_adulto(e.familia_id)))
  ));
create policy "participante: quitar" on public.evento_participante for delete to authenticated
  using (exists (
    select 1 from public.evento e where e.id = evento_id
      and (e.duenio_id = (select auth.uid()) or (e.visibilidad = 'familiar' and public.es_adulto(e.familia_id)))
  ));

-- Recordatorios propios, solo sobre algo que la persona puede ver.
create policy "recordatorio: los míos" on public.recordatorio for all to authenticated
  using (usuario_id = (select auth.uid()))
  with check (
    usuario_id = (select auth.uid())
    and (evento_id is null or exists (select 1 from public.evento e where e.id = evento_id))
    and (cuenta_por_pagar_id is null or exists (select 1 from public.cuenta_por_pagar c where c.id = cuenta_por_pagar_id))
  );

-- Finanzas familiares: solo adultos; el Menor solo lo suyo (RN-07) --------------

create policy "categoria: la ve la familia" on public.categoria for select to authenticated
  using (public.es_miembro(familia_id));
create policy "categoria: la editan adultos" on public.categoria for insert to authenticated
  with check (public.es_adulto(familia_id));
create policy "categoria: la editan adultos (cambiar)" on public.categoria for update to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));
create policy "categoria: la editan adultos (borrar)" on public.categoria for delete to authenticated
  using (public.es_adulto(familia_id));

create policy "gasto: ver" on public.gasto for select to authenticated
  using (
    public.es_adulto(familia_id)
    or (public.es_miembro(familia_id)
        and (beneficiario_id = (select auth.uid()) or privado.participa_en_gasto(id)))
  );
-- El Menor solo crea gastos propios: los paga él, son para él y sin cuenta compartida.
create policy "gasto: crear" on public.gasto for insert to authenticated
  with check (
    creado_por = (select auth.uid())
    and (
      public.es_adulto(familia_id)
      or (public.mi_rol(familia_id) = 'menor'
          and pago_usuario_id = (select auth.uid())
          and beneficiario_id = (select auth.uid())
          and cuenta_compartida_id is null)
    )
  );
create policy "gasto: editar" on public.gasto for update to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));
create policy "gasto: borrar" on public.gasto for delete to authenticated
  using (public.es_adulto(familia_id));

create policy "division: ver" on public.division for select to authenticated
  using (
    public.es_adulto(privado.familia_de_gasto(gasto_id))
    or (usuario_id = (select auth.uid()) and public.es_miembro(privado.familia_de_gasto(gasto_id)))
  );
create policy "division: crear" on public.division for insert to authenticated
  with check (public.es_adulto(privado.familia_de_gasto(gasto_id)));
create policy "division: editar" on public.division for update to authenticated
  using (public.es_adulto(privado.familia_de_gasto(gasto_id)))
  with check (public.es_adulto(privado.familia_de_gasto(gasto_id)));
create policy "division: borrar" on public.division for delete to authenticated
  using (public.es_adulto(privado.familia_de_gasto(gasto_id)));

create policy "liquidacion: ver" on public.liquidacion for select to authenticated
  using (
    public.es_adulto(familia_id)
    or (public.es_miembro(familia_id) and (select auth.uid()) in (paga_id, recibe_id))
  );
create policy "liquidacion: crear" on public.liquidacion for insert to authenticated
  with check (public.es_adulto(familia_id));
create policy "liquidacion: editar" on public.liquidacion for update to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));
create policy "liquidacion: borrar" on public.liquidacion for delete to authenticated
  using (public.es_adulto(familia_id));

create policy "cuenta por pagar: adultos" on public.cuenta_por_pagar for all to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));

create policy "cuenta compartida: adultos" on public.cuenta_compartida for all to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));

create policy "movimiento: adultos" on public.movimiento for all to authenticated
  using (public.es_adulto(privado.familia_de_cuenta(cuenta_id)))
  with check (public.es_adulto(privado.familia_de_cuenta(cuenta_id)));

create policy "asignacion: ver" on public.asignacion for select to authenticated
  using (
    public.es_adulto(familia_id)
    or (menor_id = (select auth.uid()) and public.es_miembro(familia_id))
  );
create policy "asignacion: crear" on public.asignacion for insert to authenticated
  with check (public.es_adulto(familia_id));
create policy "asignacion: editar" on public.asignacion for update to authenticated
  using (public.es_adulto(familia_id)) with check (public.es_adulto(familia_id));
create policy "asignacion: borrar" on public.asignacion for delete to authenticated
  using (public.es_adulto(familia_id));

-- Lo personal: solo el dueño, ninguna política menciona al Administrador (RN-06) --

create policy "finanzas personales: solo el dueño" on public.movimiento_personal for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "dispositivo: solo el dueño" on public.dispositivo_push for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "preferencias: solo el dueño" on public.preferencia_aviso for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "aviso: ver los míos" on public.aviso for select to authenticated
  using (usuario_id = (select auth.uid()));
create policy "aviso: marcar leído" on public.aviso for update to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
create policy "aviso: borrar los míos" on public.aviso for delete to authenticated
  using (usuario_id = (select auth.uid()));

create policy "bitacora: la ven adultos" on public.bitacora for select to authenticated
  using (public.es_adulto(familia_id));

-- Tiempo real para listas, notas y calendario (RF-21). Realtime respeta RLS.
alter publication supabase_realtime add table public.lista, public.articulo_lista, public.nota, public.evento;
