-- Listas (Fase 3, Sprint 1). Las tablas lista y articulo_lista ya existen con RLS y
-- tiempo real desde la Fase 2; aquí se cierran tres huecos que la interfaz no debe
-- poder saltarse (la interfaz solo oculta; la barrera es la base):
--
-- 1. Quién agregó y quién marcó un artículo (RF-20) lo pone la base con la sesión,
--    no el cliente: nadie puede marcar "a nombre de" otra persona.
-- 2. Precio y cantidad solo en listas de Compras (RF-47, RF-48).
-- 3. Un artículo ya ligado a un gasto no se desmarca ni cambia de precio o cantidad,
--    para que el gasto no quede descuadrado (RN-17).
--
-- Las funciones viven en el esquema privado: no cambian la API ni los tipos generados.
-- Los permisos por rol no cambian: según la matriz de la Fase 0, las listas familiares
-- y sus artículos los ven, crean y editan Administrador, Miembro y Menor por igual, y
-- las personales solo su dueño.

create or replace function privado.articulo_autoria_y_reglas()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  yo uuid := (select auth.uid());
  tipo_lista public.tipo_lista;
begin
  -- Con sesión de usuario, la autoría sale de la sesión. Sin sesión (migraciones,
  -- service_role) se respeta lo que venga, para cargas y pruebas.
  if tg_op = 'INSERT' then
    if yo is not null then
      new.agregado_por := yo;
      new.hecho_por := case when new.hecho then yo end;
    end if;
  else
    if old.gasto_id is not null and (
         new.hecho is distinct from old.hecho
      or new.precio_centavos is distinct from old.precio_centavos
      or new.cantidad is distinct from old.cantidad) then
      raise exception 'Este artículo ya se registró como gasto; no se puede desmarcar ni cambiar su precio'
        using errcode = 'P0001';
    end if;
    if yo is not null then
      new.agregado_por := old.agregado_por;
      if new.hecho is distinct from old.hecho then
        new.hecho_por := case when new.hecho then yo end;
      else
        new.hecho_por := old.hecho_por;
      end if;
    end if;
  end if;

  if (new.precio_centavos is not null or new.cantidad is not null)
     and (tg_op = 'INSERT'
          or new.precio_centavos is distinct from old.precio_centavos
          or new.cantidad is distinct from old.cantidad) then
    select l.tipo into tipo_lista from public.lista l where l.id = new.lista_id;
    if tipo_lista is distinct from 'compras' then
      raise exception 'El precio y la cantidad solo van en listas de Compras' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function privado.articulo_autoria_y_reglas() from public, anon, authenticated;

create trigger articulo_autoria_y_reglas before insert or update on public.articulo_lista
  for each row execute function privado.articulo_autoria_y_reglas();

-- Para listar artículos en orden de llegada sin ordenar en memoria.
create index if not exists articulo_lista_lista_creado_idx on public.articulo_lista (lista_id, creado_en);
