-- Kasa: esquema base (Fase 2, hito 1).
-- Fuente: diagrama entidad-relación de la Fase 0 y ADR-002, ADR-005, ADR-007.
-- Toda tabla familiar lleva familia_id y toda tabla personal lleva usuario_id
-- (o duenio_id): son las columnas sobre las que se escriben las políticas RLS.

-- Tipos ----------------------------------------------------------------------

create type public.rol as enum ('administrador', 'miembro', 'menor');
create type public.visibilidad as enum ('familiar', 'personal');
create type public.estado_invitacion as enum ('vigente', 'aceptada', 'vencida', 'cancelada');
create type public.tipo_lista as enum ('compras', 'tareas', 'peliculas', 'otra');
create type public.tipo_evento as enum ('evento', 'cita', 'cumpleanios');
create type public.estado_cxp as enum ('pendiente', 'pagada', 'vencida');
create type public.tipo_movimiento as enum ('deposito', 'retiro', 'transferencia_entrada', 'transferencia_salida');
create type public.ingreso_gasto as enum ('ingreso', 'gasto');
-- Lista fija de colores de integrante (RN-18, ADR-007). Única excepción a solo azules.
create type public.color_integrante as enum ('azul', 'morado', 'rosa', 'naranja', 'verde', 'turquesa', 'cafe', 'olivo');

-- Moneda: código ISO 4217. En V1 solo MXN (ADR-005); agregar USD es ampliar este dominio.
create domain public.moneda as char(3) check (value in ('MXN'));
-- Montos en centavos enteros, nunca flotantes (RN-08).
create domain public.centavos as bigint;

-- Perfil y familia -------------------------------------------------------------

-- Perfil de cada persona. Lo ve su familia y solo lo edita su dueño (ADR-007).
create table public.usuario (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '' check (char_length(nombre) <= 60),
  color public.color_integrante,
  foto_ruta text,
  fecha_nacimiento date,
  creado_en timestamptz not null default now()
);

create table public.familia (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(btrim(nombre)) between 1 and 80),
  zona_horaria text not null default 'America/Mexico_City',
  moneda_base public.moneda not null default 'MXN',
  creado_en timestamptz not null default now()
);

-- Una persona en una sola familia en V1: usuario_id es la llave primaria.
-- En V2 la llave pasa a (usuario_id, familia_id) y nada más cambia (ADR-002).
create table public.membresia (
  usuario_id uuid primary key references public.usuario (id) on delete cascade,
  familia_id uuid not null references public.familia (id) on delete cascade,
  rol public.rol not null,
  desde timestamptz not null default now(),
  -- Última forma de dividir usada, propuesta por defecto (RF-37).
  division_predeterminada jsonb
);
create index membresia_familia_idx on public.membresia (familia_id);

create table public.invitacion (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  codigo char(6) not null unique check (codigo ~ '^[A-HJ-NP-Z2-9]{6}$'),
  rol public.rol not null check (rol in ('miembro', 'administrador')),
  estado public.estado_invitacion not null default 'vigente',
  creada_por uuid references public.usuario (id) on delete set null,
  aceptada_por uuid references public.usuario (id) on delete set null,
  creada_en timestamptz not null default now(),
  vence_en timestamptz not null default (now() + interval '24 hours')
);
create index invitacion_familia_idx on public.invitacion (familia_id);

-- Intentos de aceptar invitación, para limitar adivinanzas (ADR-004).
create table public.intento_invitacion (
  id bigint generated always as identity primary key,
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  exitoso boolean not null,
  en timestamptz not null default now()
);
create index intento_invitacion_usuario_idx on public.intento_invitacion (usuario_id, en);

-- Organización: notas, listas, eventos ----------------------------------------

-- Lo Familiar lleva familia_id; lo Personal no, así sigue a su dueño (RN-05, RN-15).
create table public.nota (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid references public.familia (id) on delete cascade,
  duenio_id uuid not null references public.usuario (id) on delete cascade,
  visibilidad public.visibilidad not null default 'familiar',
  titulo text not null default '',
  contenido jsonb not null default '{}'::jsonb,
  fijada boolean not null default false,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  check ((visibilidad = 'familiar') = (familia_id is not null))
);
create index nota_familia_idx on public.nota (familia_id);
create index nota_duenio_idx on public.nota (duenio_id);

create table public.lista (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid references public.familia (id) on delete cascade,
  duenio_id uuid not null references public.usuario (id) on delete cascade,
  visibilidad public.visibilidad not null default 'familiar',
  nombre text not null check (char_length(btrim(nombre)) between 1 and 60),
  tipo public.tipo_lista not null default 'otra',
  creado_en timestamptz not null default now(),
  check ((visibilidad = 'familiar') = (familia_id is not null))
);
create index lista_familia_idx on public.lista (familia_id);
create index lista_duenio_idx on public.lista (duenio_id);

create table public.categoria (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 1 and 40),
  icono text,
  unique (familia_id, nombre)
);

create table public.cuenta_compartida (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  nombre text not null,
  banco text,
  -- Nunca el número completo, CLABE ni contraseñas (RF-34).
  ultimos4 char(4) check (ultimos4 ~ '^[0-9]{4}$'),
  saldo_inicial_centavos public.centavos not null default 0,
  moneda public.moneda not null default 'MXN',
  creado_en timestamptz not null default now()
);
create index cuenta_compartida_familia_idx on public.cuenta_compartida (familia_id);

-- Finanzas familiares ---------------------------------------------------------

create table public.gasto (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  categoria_id uuid references public.categoria (id) on delete set null,
  pago_usuario_id uuid references public.usuario (id) on delete set null,
  -- Para quién fue el gasto (por ejemplo, un Menor). Opcional.
  beneficiario_id uuid references public.usuario (id) on delete set null,
  cuenta_compartida_id uuid references public.cuenta_compartida (id) on delete set null,
  creado_por uuid references public.usuario (id) on delete set null,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  moneda public.moneda not null default 'MXN',
  fecha date not null default current_date,
  nota text,
  creado_en timestamptz not null default now()
);
create index gasto_familia_fecha_idx on public.gasto (familia_id, fecha desc);
create index gasto_beneficiario_idx on public.gasto (beneficiario_id);

create table public.articulo_lista (
  id uuid primary key default gen_random_uuid(),
  lista_id uuid not null references public.lista (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 200),
  hecho boolean not null default false,
  hecho_por uuid references public.usuario (id) on delete set null,
  agregado_por uuid references public.usuario (id) on delete set null,
  orden integer not null default 0,
  -- Solo en listas de Compras (RF-48).
  precio_centavos public.centavos check (precio_centavos >= 0),
  cantidad numeric(10, 3) check (cantidad > 0),
  -- Gasto que ya cobró este artículo; cada artículo se liga a un solo gasto (RN-17).
  gasto_id uuid references public.gasto (id) on delete set null,
  creado_en timestamptz not null default now()
);
create index articulo_lista_lista_idx on public.articulo_lista (lista_id, orden);

create table public.evento (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid references public.familia (id) on delete cascade,
  duenio_id uuid not null references public.usuario (id) on delete cascade,
  visibilidad public.visibilidad not null default 'familiar',
  titulo text not null check (char_length(btrim(titulo)) between 1 and 120),
  tipo public.tipo_evento not null default 'evento',
  inicio timestamptz not null,
  fin timestamptz,
  todo_el_dia boolean not null default false,
  -- Regla RFC 5545 (RRULE), por ejemplo FREQ=YEARLY para cumpleaños (RN-14).
  regla_repeticion text,
  creado_en timestamptz not null default now(),
  check ((visibilidad = 'familiar') = (familia_id is not null)),
  check (fin is null or fin >= inicio)
);
create index evento_familia_inicio_idx on public.evento (familia_id, inicio);
create index evento_duenio_idx on public.evento (duenio_id);

create table public.evento_participante (
  evento_id uuid not null references public.evento (id) on delete cascade,
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  primary key (evento_id, usuario_id)
);
create index evento_participante_usuario_idx on public.evento_participante (usuario_id);

create table public.cuenta_por_pagar (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  nombre text not null,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  moneda public.moneda not null default 'MXN',
  fecha_limite date not null,
  regla_repeticion text,
  estado public.estado_cxp not null default 'pendiente',
  -- Gasto generado al marcarla pagada, una sola vez (RN-12).
  gasto_id uuid unique references public.gasto (id) on delete set null,
  creado_en timestamptz not null default now()
);
create index cuenta_por_pagar_familia_idx on public.cuenta_por_pagar (familia_id, fecha_limite);

-- Recordatorios propios de un evento o de una cuenta por pagar.
create table public.recordatorio (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  evento_id uuid references public.evento (id) on delete cascade,
  cuenta_por_pagar_id uuid references public.cuenta_por_pagar (id) on delete cascade,
  anticipacion interval not null default interval '0',
  enviar_en timestamptz not null,
  enviado boolean not null default false,
  check (num_nonnulls(evento_id, cuenta_por_pagar_id) = 1)
);
create index recordatorio_pendiente_idx on public.recordatorio (enviar_en) where not enviado;

-- Parte de un gasto que le toca a cada persona (pagos en conjunto, RN-09).
create table public.division (
  gasto_id uuid not null references public.gasto (id) on delete cascade,
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  parte_centavos public.centavos not null check (parte_centavos >= 0),
  primary key (gasto_id, usuario_id)
);
create index division_usuario_idx on public.division (usuario_id);

create table public.liquidacion (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  paga_id uuid not null references public.usuario (id) on delete cascade,
  recibe_id uuid not null references public.usuario (id) on delete cascade,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  moneda public.moneda not null default 'MXN',
  fecha date not null default current_date,
  creado_en timestamptz not null default now(),
  check (paga_id <> recibe_id)
);
create index liquidacion_familia_idx on public.liquidacion (familia_id);

create table public.movimiento (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.cuenta_compartida (id) on delete cascade,
  gasto_id uuid unique references public.gasto (id) on delete set null,
  -- Las dos mitades de una transferencia comparten este id (RF-35).
  transferencia_id uuid,
  tipo public.tipo_movimiento not null,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  fecha date not null default current_date,
  nota text,
  creado_en timestamptz not null default now()
);
create index movimiento_cuenta_idx on public.movimiento (cuenta_id, fecha desc);

-- Dinero asignado a un Menor: domingo, gasto diario (RF-40).
create table public.asignacion (
  id uuid primary key default gen_random_uuid(),
  familia_id uuid not null references public.familia (id) on delete cascade,
  menor_id uuid not null references public.usuario (id) on delete cascade,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  moneda public.moneda not null default 'MXN',
  concepto text,
  fecha date not null default current_date,
  creado_en timestamptz not null default now()
);
create index asignacion_menor_idx on public.asignacion (menor_id);

-- Finanzas personales: cuelgan solo del usuario, nunca de la familia (RN-06).
create table public.movimiento_personal (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  tipo public.ingreso_gasto not null,
  categoria text,
  monto_centavos public.centavos not null check (monto_centavos > 0),
  moneda public.moneda not null default 'MXN',
  fecha date not null default current_date,
  nota text,
  creado_en timestamptz not null default now()
);
create index movimiento_personal_usuario_idx on public.movimiento_personal (usuario_id, fecha desc);

-- Avisos ------------------------------------------------------------------------

create table public.dispositivo_push (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  token_expo text not null unique,
  plataforma text not null check (plataforma in ('ios', 'android', 'web')),
  creado_en timestamptz not null default now()
);
create index dispositivo_push_usuario_idx on public.dispositivo_push (usuario_id);

create table public.aviso (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  tipo text not null,
  titulo text not null,
  cuerpo text,
  datos jsonb,
  leido boolean not null default false,
  creado_en timestamptz not null default now()
);
create index aviso_usuario_idx on public.aviso (usuario_id, creado_en desc);

-- Preferencias por tipo de aviso (RF-45). Sin fila = activado.
create table public.preferencia_aviso (
  usuario_id uuid not null references public.usuario (id) on delete cascade,
  tipo text not null,
  activo boolean not null default true,
  primary key (usuario_id, tipo)
);

-- Bitácora de cambios en lo familiar; la llenan disparadores.
create table public.bitacora (
  id bigint generated always as identity primary key,
  familia_id uuid not null references public.familia (id) on delete cascade,
  actor_id uuid references public.usuario (id) on delete set null,
  tabla text not null,
  registro_id uuid,
  accion text not null,
  antes jsonb,
  en timestamptz not null default now()
);
create index bitacora_familia_idx on public.bitacora (familia_id, en desc);
