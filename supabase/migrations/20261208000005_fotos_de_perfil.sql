-- Kasa: fotos de perfil (ADR-007). Bucket privado "avatares" con ruta
-- <usuario_id>/avatar.jpg. Cada quien sube, cambia y borra solo en su carpeta;
-- solo su familia puede ver la foto. Máximo 2 MB y solo imágenes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "avatares: ver mi familia" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatares'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.comparte_familia(nullif((storage.foldername(name))[1], '')::uuid)
    )
  );
create policy "avatares: subir la mía" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatares: cambiar la mía" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatares: borrar la mía" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = (select auth.uid())::text);
