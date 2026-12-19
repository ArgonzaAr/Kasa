-- Finanzas personales (SPEC 13): límites de lo que se escribe. La tabla, su RLS ("solo el
-- dueño") y sus permisos ya están desde la Fase 2 y no cambian.
alter table public.movimiento_personal
  add constraint movimiento_personal_nota_largo check (char_length(nota) <= 200),
  add constraint movimiento_personal_categoria_largo check (char_length(btrim(categoria)) >= 1 and char_length(categoria) <= 40),
  add constraint movimiento_personal_monto_maximo check (monto_centavos <= 999999999);
