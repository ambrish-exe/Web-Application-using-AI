-- Migration 0005: Restrict Storage object deletion to active authenticated users
-- Prevents suspended users (is_active = false) from deleting Storage objects directly.

drop policy if exists "Users can delete own uploaded images" on storage.objects;
create policy "Users can delete own uploaded images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('item-images', 'avatars')
    and auth.uid() is not null
    and public.is_active_user(auth.uid())
    and auth.uid()::text = (storage.foldername(name))[1]
  );
