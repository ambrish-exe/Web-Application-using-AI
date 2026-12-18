-- Patch: Harden public.public_profiles view for zero public exposure
-- Safe to apply on an existing Supabase database.

create or replace view public.public_profiles
  with (security_invoker = true) as
  select id, full_name, avatar_url
  from public.profiles
  where is_active = true;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to service_role;
