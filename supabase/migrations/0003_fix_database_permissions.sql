-- Migration 0003: Explicit PostgreSQL Schema, Table, Column & Sequence GRANTs
-- Fixes 42501 permission denied errors while preserving all RLS policies,
-- column-level UPDATE restrictions, and service_role-only public_profiles access.
-- Do not grant table-level UPDATE on profiles, claim_requests, or notifications to authenticated.

-- 1. Schema usage
grant usage on schema public to anon, authenticated, service_role;

-- 2. Reset baseline privileges on all application tables before granting least-privilege access
revoke all on table
  public.profiles,
  public.lost_reports,
  public.found_reports,
  public.potential_matches,
  public.claim_requests,
  public.notifications,
  public.content_flags
from public, anon, authenticated;

-- 3. Profiles (SELECT + column-restricted UPDATE for authenticated; full DML for service_role)
grant select on table public.profiles to authenticated;
grant update (full_name, avatar_url, campus_id, department, role, is_active)
  on table public.profiles to authenticated;
grant select, insert, update, delete on table public.profiles to service_role;

-- 4. Public Profiles View (service_role-only SELECT; security_invoker = true preserved)
revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to service_role;

-- 5. Lost & Found Reports (anon SELECT only; authenticated & service_role full DML)
grant select on table public.lost_reports, public.found_reports to anon;
grant select, insert, update, delete
  on table public.lost_reports, public.found_reports
  to authenticated, service_role;

-- 6. Potential Matches (no anon access; authenticated & service_role DML, gated by RLS)
grant select, insert, update, delete
  on table public.potential_matches
  to authenticated, service_role;

-- 7. Claim Requests (no anon access; authenticated SELECT/INSERT + column-restricted UPDATE; service_role full DML)
grant select, insert on table public.claim_requests to authenticated;
grant update (status, reviewed_by, reviewer_note, reviewed_at)
  on table public.claim_requests to authenticated;
grant select, insert, update, delete on table public.claim_requests to service_role;

-- 8. Notifications (no anon access; authenticated SELECT + is_read-only UPDATE; service_role full DML)
grant select on table public.notifications to authenticated;
grant update (is_read) on table public.notifications to authenticated;
grant select, insert, update, delete on table public.notifications to service_role;

-- 9. Content Flags (no anon access; authenticated SELECT/INSERT/UPDATE gated by RLS; service_role full DML)
grant select, insert, update on table public.content_flags to authenticated;
grant select, insert, update, delete on table public.content_flags to service_role;

-- 10. Sequence privileges (tables use UUIDs today; restrict any future sequences to authenticated & service_role)
revoke all on all sequences in schema public from public, anon;
grant usage, select on all sequences in schema public to authenticated, service_role;
