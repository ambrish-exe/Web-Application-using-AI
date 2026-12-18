-- Migration 0004: Security Hardening
-- Prevents suspended users (is_active = false) from uploading objects to Supabase Storage.

drop policy if exists "Authenticated users upload to own folder" on storage.objects;
create policy "Authenticated users upload to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('item-images', 'avatars')
    and auth.uid() is not null
    and public.is_active_user(auth.uid())
    and (storage.foldername(name))[1] = auth.uid()::text
  );
