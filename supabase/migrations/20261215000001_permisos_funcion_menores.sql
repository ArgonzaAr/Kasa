-- Kasa: permisos explícitos para la función menores (rol service_role).
--
-- La función supabase/functions/menores usa la llave de servicio. En la base
-- local service_role recibe todo por omisión, pero en la nube no recibe nada:
-- crear un Menor fallaba con "permission denied for table usuario/membresia".
-- Aquí se le da solo lo que la función usa, y nada más, en las dos bases.
--
-- Qué usa la función (admin.from(...)):
--   membresia: SELECT (¿el Menor es de la familia?, colores usados) e INSERT (alta).
--   usuario:   SELECT (color de cada integrante, filtro por id) y UPDATE de
--              nombre y color (perfil del Menor recién creado).
-- createUser, updateUserById y deleteUser van por Auth (supabase_auth_admin);
-- sus disparadores en public son security definer. Storage tiene sus propios
-- permisos. Ninguno necesita más permisos de tabla para service_role.
--
-- service_role ignora RLS, por eso sus permisos de tabla son el único candado.

revoke all on public.usuario, public.membresia from service_role;

grant select on public.usuario to service_role;
grant update (nombre, color) on public.usuario to service_role;

grant select, insert on public.membresia to service_role;
