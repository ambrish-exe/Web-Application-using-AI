-- Lost & Found Matcher: Initial PostgreSQL Schema, Indexes, Triggers, RLS & Storage
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

-- Extensions
create extension if not exists "pgcrypto";

-- Helper: updated_at trigger function
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. PROFILES TABLE
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2 and char_length(full_name) <= 120),
  email text not null,
  avatar_url text,
  campus_id text check (campus_id is null or char_length(campus_id) <= 40),
  department text check (department is null or char_length(department) <= 100),
  role text not null default 'student' check (role in ('student', 'moderator', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_created_at on public.profiles(created_at desc);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- Helper functions (SECURITY DEFINER to avoid RLS recursion on public.profiles)
-- Each helper scopes non-service-role checks strictly to auth.uid() to prevent cross-user probing.
create or replace function public.is_admin(check_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    check_uid is not null
    and (
      check_uid = auth.uid()
      or current_setting('request.jwt.claim.role', true) = 'service_role'
    )
    and exists (
      select 1 from public.profiles
      where id = check_uid
        and role in ('admin', 'moderator')
        and is_active = true
    );
$$;

create or replace function public.is_super_admin(check_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    check_uid is not null
    and (
      check_uid = auth.uid()
      or current_setting('request.jwt.claim.role', true) = 'service_role'
    )
    and exists (
      select 1 from public.profiles
      where id = check_uid
        and role = 'admin'
        and is_active = true
    );
$$;

create or replace function public.is_active_user(check_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    check_uid is not null
    and (
      check_uid = auth.uid()
      or current_setting('request.jwt.claim.role', true) = 'service_role'
    )
    and exists (
      select 1 from public.profiles
      where id = check_uid
        and is_active = true
    );
$$;

create or replace function public.get_profile_role(check_uid uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = check_uid
    and (
      check_uid = auth.uid()
      or current_setting('request.jwt.claim.role', true) = 'service_role'
    );
$$;

create or replace function public.get_profile_active(check_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_active
  from public.profiles
  where id = check_uid
    and (
      check_uid = auth.uid()
      or current_setting('request.jwt.claim.role', true) = 'service_role'
    );
$$;

-- Safe public view (never exposes email, campus_id, or role; server-only via service_role)
create or replace view public.public_profiles
  with (security_invoker = true) as
  select id, full_name, avatar_url
  from public.profiles
  where is_active = true;

revoke all on public.public_profiles from public, anon, authenticated;
grant select on public.public_profiles to service_role;

-- Auto-create profile when a user registers via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  derived_name text;
begin
  derived_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, 'Student'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    left(derived_name, 120),
    coalesce(new.email, ''),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Lock down EXECUTE permissions on all helper & trigger functions
revoke all on function public.handle_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

revoke all on function public.is_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

revoke all on function public.is_super_admin(uuid) from public, anon, authenticated;
grant execute on function public.is_super_admin(uuid) to authenticated, service_role;

revoke all on function public.is_active_user(uuid) from public, anon, authenticated;
grant execute on function public.is_active_user(uuid) to authenticated, service_role;

revoke all on function public.get_profile_role(uuid) from public, anon, authenticated;
grant execute on function public.get_profile_role(uuid) to authenticated, service_role;

revoke all on function public.get_profile_active(uuid) from public, anon, authenticated;
grant execute on function public.get_profile_active(uuid) to authenticated, service_role;

-- 2. LOST REPORTS TABLE
create table if not exists public.lost_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_name text not null check (char_length(trim(item_name)) >= 2 and char_length(item_name) <= 140),
  category text not null check (char_length(trim(category)) >= 2 and char_length(category) <= 60),
  description text not null check (char_length(trim(description)) >= 10 and char_length(description) <= 2000),
  last_seen_location text not null check (char_length(trim(last_seen_location)) >= 2 and char_length(last_seen_location) <= 160),
  date_lost date not null,
  image_url text,
  identifying_details text check (identifying_details is null or char_length(identifying_details) <= 1000),
  color text check (color is null or char_length(color) <= 50),
  brand text check (brand is null or char_length(brand) <= 80),
  model text check (model is null or char_length(model) <= 80),
  status text not null default 'active' check (status in ('active', 'matched', 'claimed', 'closed')),
  is_flagged boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_lost_reports_user_id on public.lost_reports(user_id);
create index if not exists idx_lost_reports_status on public.lost_reports(status);
create index if not exists idx_lost_reports_category on public.lost_reports(category);
create index if not exists idx_lost_reports_date_lost on public.lost_reports(date_lost desc);
create index if not exists idx_lost_reports_created_at on public.lost_reports(created_at desc);

drop trigger if exists trg_lost_reports_updated_at on public.lost_reports;
create trigger trg_lost_reports_updated_at
  before update on public.lost_reports
  for each row execute function public.handle_updated_at();

-- 3. FOUND REPORTS TABLE
create table if not exists public.found_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_name text not null check (char_length(trim(item_name)) >= 2 and char_length(item_name) <= 140),
  category text not null check (char_length(trim(category)) >= 2 and char_length(category) <= 60),
  description text not null check (char_length(trim(description)) >= 10 and char_length(description) <= 2000),
  found_location text not null check (char_length(trim(found_location)) >= 2 and char_length(found_location) <= 160),
  date_found date not null,
  image_url text,
  identifying_details text check (identifying_details is null or char_length(identifying_details) <= 1000),
  color text check (color is null or char_length(color) <= 50),
  brand text check (brand is null or char_length(brand) <= 80),
  model text check (model is null or char_length(model) <= 80),
  status text not null default 'active' check (status in ('active', 'matched', 'claimed', 'closed')),
  is_flagged boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_found_reports_user_id on public.found_reports(user_id);
create index if not exists idx_found_reports_status on public.found_reports(status);
create index if not exists idx_found_reports_category on public.found_reports(category);
create index if not exists idx_found_reports_date_found on public.found_reports(date_found desc);
create index if not exists idx_found_reports_created_at on public.found_reports(created_at desc);

drop trigger if exists trg_found_reports_updated_at on public.found_reports;
create trigger trg_found_reports_updated_at
  before update on public.found_reports
  for each row execute function public.handle_updated_at();

-- 4. POTENTIAL MATCHES TABLE
create table if not exists public.potential_matches (
  id uuid primary key default gen_random_uuid(),
  lost_report_id uuid not null references public.lost_reports(id) on delete cascade,
  found_report_id uuid not null references public.found_reports(id) on delete cascade,
  similarity_score numeric(5,2) not null check (similarity_score >= 0 and similarity_score <= 100),
  confidence_level text not null check (confidence_level in ('high', 'medium', 'low')),
  score_breakdown jsonb not null default '{}'::jsonb,
  matching_reasons text[] not null default '{}'::text[],
  common_keywords text[] not null default '{}'::text[],
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'dismissed')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint uq_potential_matches_pair unique (lost_report_id, found_report_id)
);

create index if not exists idx_potential_matches_lost on public.potential_matches(lost_report_id);
create index if not exists idx_potential_matches_found on public.potential_matches(found_report_id);
create index if not exists idx_potential_matches_score on public.potential_matches(similarity_score desc);
create index if not exists idx_potential_matches_confidence on public.potential_matches(confidence_level);

drop trigger if exists trg_potential_matches_updated_at on public.potential_matches;
create trigger trg_potential_matches_updated_at
  before update on public.potential_matches
  for each row execute function public.handle_updated_at();

-- 5. CLAIM REQUESTS TABLE
create table if not exists public.claim_requests (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references public.potential_matches(id) on delete set null,
  lost_report_id uuid references public.lost_reports(id) on delete set null,
  found_report_id uuid not null references public.found_reports(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  identifying_proof text not null check (char_length(trim(identifying_proof)) >= 10 and char_length(identifying_proof) <= 1500),
  additional_notes text check (additional_notes is null or char_length(additional_notes) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewer_note text check (reviewer_note is null or char_length(reviewer_note) <= 800),
  reviewed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint chk_claim_reviewer_not_claimant check (reviewed_by is null or reviewed_by <> claimant_id)
);

create index if not exists idx_claim_requests_found on public.claim_requests(found_report_id);
create index if not exists idx_claim_requests_claimant on public.claim_requests(claimant_id);
create index if not exists idx_claim_requests_status on public.claim_requests(status);
create unique index if not exists uq_pending_claim_per_user_item
  on public.claim_requests(found_report_id, claimant_id)
  where status = 'pending';

create or replace function public.protect_claim_review_integrity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id is distinct from old.id
     or new.match_id is distinct from old.match_id
     or new.lost_report_id is distinct from old.lost_report_id
     or new.found_report_id is distinct from old.found_report_id
     or new.claimant_id is distinct from old.claimant_id
     or new.identifying_proof is distinct from old.identifying_proof
     or new.additional_notes is distinct from old.additional_notes
     or new.created_at is distinct from old.created_at then
    raise exception 'Claim submission details are immutable after creation';
  end if;

  if old.status <> 'pending'
     and current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'Reviewed claims cannot be modified';
  end if;

  if new.status in ('approved', 'rejected') then
    if new.reviewed_by is null or new.reviewed_by = old.claimant_id then
      raise exception 'Claimant cannot review their own claim';
    end if;

    if auth.uid() is not null
       and current_setting('request.jwt.claim.role', true) <> 'service_role'
       and new.reviewed_by <> auth.uid() then
      raise exception 'Reviewer identity must match the authenticated user';
    end if;

    if new.reviewed_at is null then
      new.reviewed_at = timezone('utc', now());
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_claim_review_integrity() from public, anon, authenticated;

drop trigger if exists trg_claim_requests_protect_review on public.claim_requests;
create trigger trg_claim_requests_protect_review
  before update on public.claim_requests
  for each row execute function public.protect_claim_review_integrity();

drop trigger if exists trg_claim_requests_updated_at on public.claim_requests;
create trigger trg_claim_requests_updated_at
  before update on public.claim_requests
  for each row execute function public.handle_updated_at();

-- 6. NOTIFICATIONS TABLE
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('potential_match', 'claim_received', 'claim_approved', 'claim_rejected', 'report_updated', 'system')),
  title text not null check (char_length(title) <= 160),
  message text not null check (char_length(message) <= 600),
  link text check (link is null or char_length(link) <= 300),
  is_read boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_notifications_user_unread
  on public.notifications(user_id, is_read, created_at desc);

-- 7. CONTENT FLAGS TABLE (Moderation / Admin Review)
create table if not exists public.content_flags (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  report_type text not null check (report_type in ('lost', 'found')),
  report_id uuid not null,
  reason text not null check (char_length(trim(reason)) >= 3 and char_length(reason) <= 120),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'action_taken')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_content_flags_status on public.content_flags(status, created_at desc);

drop trigger if exists trg_content_flags_updated_at on public.content_flags;
create trigger trg_content_flags_updated_at
  before update on public.content_flags
  for each row execute function public.handle_updated_at();

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) & COLUMN PRIVILEGE HARDENING
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.lost_reports enable row level security;
alter table public.found_reports enable row level security;
alter table public.potential_matches enable row level security;
alter table public.claim_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.content_flags enable row level security;

-- Restrict UPDATE columns for authenticated clients
revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_url, campus_id, department, role, is_active) on public.profiles to authenticated;

revoke update on public.claim_requests from anon, authenticated;
grant update (status, reviewed_by, reviewer_note, reviewed_at) on public.claim_requests to authenticated;

revoke update on public.notifications from anon, authenticated;
grant update (is_read) on public.notifications to authenticated;

-- PROFILES POLICIES
drop policy if exists "Users can view own profile or admins view all" on public.profiles;
create policy "Users can view own profile or admins view all"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_admin(auth.uid()));

drop policy if exists "Users can update own non-privileged profile fields" on public.profiles;
create policy "Users can update own non-privileged profile fields"
  on public.profiles for update
  to authenticated
  using (
    (auth.uid() = id and public.is_active_user(auth.uid()))
    or public.is_super_admin(auth.uid())
  )
  with check (
    (
      auth.uid() = id
      and public.is_active_user(auth.uid())
      and role = public.get_profile_role(auth.uid())
      and is_active = public.get_profile_active(auth.uid())
    )
    or public.is_super_admin(auth.uid())
  );

-- LOST REPORTS POLICIES
drop policy if exists "Public can view non-flagged lost reports or own/admin" on public.lost_reports;
drop policy if exists "Anonymous users can view non-flagged lost reports" on public.lost_reports;
create policy "Anonymous users can view non-flagged lost reports"
  on public.lost_reports for select
  to anon
  using (is_flagged = false);

drop policy if exists "Authenticated users can view non-flagged lost reports or own/admin" on public.lost_reports;
create policy "Authenticated users can view non-flagged lost reports or own/admin"
  on public.lost_reports for select
  to authenticated
  using (is_flagged = false or auth.uid() = user_id or public.is_admin(auth.uid()));

drop policy if exists "Authenticated users can create own lost reports" on public.lost_reports;
create policy "Authenticated users can create own lost reports"
  on public.lost_reports for insert
  to authenticated
  with check (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  );

drop policy if exists "Users can update own lost reports or admins" on public.lost_reports;
create policy "Users can update own lost reports or admins"
  on public.lost_reports for update
  to authenticated
  using (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  )
  with check (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  );

drop policy if exists "Users can delete own lost reports or admins" on public.lost_reports;
create policy "Users can delete own lost reports or admins"
  on public.lost_reports for delete
  to authenticated
  using (
    (auth.uid() = user_id and public.is_active_user(auth.uid()))
    or public.is_admin(auth.uid())
  );

-- FOUND REPORTS POLICIES
drop policy if exists "Public can view non-flagged found reports or own/admin" on public.found_reports;
drop policy if exists "Anonymous users can view non-flagged found reports" on public.found_reports;
create policy "Anonymous users can view non-flagged found reports"
  on public.found_reports for select
  to anon
  using (is_flagged = false);

drop policy if exists "Authenticated users can view non-flagged found reports or own/admin" on public.found_reports;
create policy "Authenticated users can view non-flagged found reports or own/admin"
  on public.found_reports for select
  to authenticated
  using (is_flagged = false or auth.uid() = user_id or public.is_admin(auth.uid()));

drop policy if exists "Authenticated users can create own found reports" on public.found_reports;
create policy "Authenticated users can create own found reports"
  on public.found_reports for insert
  to authenticated
  with check (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  );

drop policy if exists "Users can update own found reports or admins" on public.found_reports;
create policy "Users can update own found reports or admins"
  on public.found_reports for update
  to authenticated
  using (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  )
  with check (
    (auth.uid() = user_id and public.is_active_user(auth.uid()) and is_flagged = false)
    or public.is_admin(auth.uid())
  );

drop policy if exists "Users can delete own found reports or admins" on public.found_reports;
create policy "Users can delete own found reports or admins"
  on public.found_reports for delete
  to authenticated
  using (
    (auth.uid() = user_id and public.is_active_user(auth.uid()))
    or public.is_admin(auth.uid())
  );

-- POTENTIAL MATCHES POLICIES
drop policy if exists "Public can view active potential matches" on public.potential_matches;
drop policy if exists "Match participants and admins can view potential matches" on public.potential_matches;
create policy "Match participants and admins can view potential matches"
  on public.potential_matches for select
  to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (
      select 1 from public.lost_reports lr
      where lr.id = lost_report_id and lr.user_id = auth.uid()
    )
    or exists (
      select 1 from public.found_reports fr
      where fr.id = found_report_id and fr.user_id = auth.uid()
    )
  );

drop policy if exists "Admins or service role can manage matches" on public.potential_matches;
drop policy if exists "Admins can insert matches" on public.potential_matches;
create policy "Admins can insert matches"
  on public.potential_matches for insert
  to authenticated
  with check (public.is_admin(auth.uid()));

drop policy if exists "Admins can update matches" on public.potential_matches;
create policy "Admins can update matches"
  on public.potential_matches for update
  to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

drop policy if exists "Admins can delete matches" on public.potential_matches;
create policy "Admins can delete matches"
  on public.potential_matches for delete
  to authenticated
  using (public.is_admin(auth.uid()));

-- CLAIM REQUESTS POLICIES
drop policy if exists "Claimants, found report owners, and admins can view claims" on public.claim_requests;
create policy "Claimants, found report owners, and admins can view claims"
  on public.claim_requests for select
  to authenticated
  using (
    auth.uid() = claimant_id
    or public.is_admin(auth.uid())
    or exists (
      select 1 from public.found_reports fr
      where fr.id = found_report_id and fr.user_id = auth.uid()
    )
  );

drop policy if exists "Authenticated users can submit claims for others' found reports" on public.claim_requests;
create policy "Authenticated users can submit claims for others' found reports"
  on public.claim_requests for insert
  to authenticated
  with check (
    auth.uid() = claimant_id
    and public.is_active_user(auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and reviewer_note is null
    and reviewed_at is null
    and exists (
      select 1 from public.found_reports fr
      where fr.id = found_report_id
        and fr.user_id <> auth.uid()
        and fr.status in ('active', 'matched')
        and fr.is_flagged = false
    )
    and (
      lost_report_id is null
      or exists (
        select 1 from public.lost_reports lr
        where lr.id = lost_report_id and lr.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Found report owners or admins can update claim status" on public.claim_requests;
create policy "Found report owners or admins can update claim status"
  on public.claim_requests for update
  to authenticated
  using (
    public.is_active_user(auth.uid())
    and claimant_id <> auth.uid()
    and status = 'pending'
    and (
      public.is_admin(auth.uid())
      or exists (
        select 1 from public.found_reports fr
        where fr.id = found_report_id and fr.user_id = auth.uid()
      )
    )
  )
  with check (
    public.is_active_user(auth.uid())
    and claimant_id <> auth.uid()
    and status in ('approved', 'rejected')
    and reviewed_by = auth.uid()
    and reviewed_at is not null
    and (
      public.is_admin(auth.uid())
      or exists (
        select 1 from public.found_reports fr
        where fr.id = found_report_id and fr.user_id = auth.uid()
      )
    )
  );

-- NOTIFICATIONS POLICIES
drop policy if exists "Users can view own notifications" on public.notifications;
create policy "Users can view own notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can mark own notifications read" on public.notifications;
create policy "Users can mark own notifications read"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- CONTENT FLAGS POLICIES
drop policy if exists "Users can view own flags and admins view all" on public.content_flags;
create policy "Users can view own flags and admins view all"
  on public.content_flags for select
  to authenticated
  using (auth.uid() = reporter_id or public.is_admin(auth.uid()));

drop policy if exists "Authenticated users can flag content" on public.content_flags;
create policy "Authenticated users can flag content"
  on public.content_flags for insert
  to authenticated
  with check (
    auth.uid() = reporter_id
    and public.is_active_user(auth.uid())
    and status = 'open'
    and reviewed_by is null
  );

drop policy if exists "Admins can update content flags" on public.content_flags;
create policy "Admins can update content flags"
  on public.content_flags for update
  to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- =====================================================================
-- SUPABASE STORAGE BUCKETS & POLICIES
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('item-images', 'item-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Public read access for item images" on storage.objects;
create policy "Public read access for item images"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('item-images', 'avatars'));

drop policy if exists "Authenticated users upload to own folder" on storage.objects;
create policy "Authenticated users upload to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('item-images', 'avatars')
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own uploaded images" on storage.objects;
create policy "Users can delete own uploaded images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('item-images', 'avatars')
    and auth.uid() is not null
    and auth.uid()::text = (storage.foldername(name))[1]
  );
```