-- Metas de las cuentas compartidas (SPEC 23). Una cuenta puede tener a lo más una meta; nula es
-- sin meta. El avance es el saldo de la cuenta (RN-13), así que no hay aportaciones aparte.
-- La cuenta se sigue escribiendo con insert/update directos y la RLS de adultos (SPEC 10); un APK
-- anterior no manda la columna y la meta se conserva.
alter table public.cuenta_compartida
  add column meta_centavos public.centavos,
  add constraint cuenta_meta_rango check (meta_centavos between 1 and 999999999);

comment on column public.cuenta_compartida.meta_centavos is
  'Cuánto quiere juntar la familia en esta cuenta (SPEC 23). Nula: sin meta.';
