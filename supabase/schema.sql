create table if not exists public.health_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  health_data_consent_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.health_profiles
  add column if not exists health_data_consent_at timestamptz,
  add column if not exists consent_version text;

alter table public.health_profiles enable row level security;

revoke all on table public.health_profiles from anon;
grant select, insert, update, delete on table public.health_profiles to authenticated;

drop policy if exists "Users can read their own health profile" on public.health_profiles;
create policy "Users can read their own health profile"
  on public.health_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own health profile" on public.health_profiles;
create policy "Users can create their own health profile"
  on public.health_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own health profile" on public.health_profiles;
create policy "Users can update their own health profile"
  on public.health_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own health profile" on public.health_profiles;
create policy "Users can delete their own health profile"
  on public.health_profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_health_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_health_profile_updated_at on public.health_profiles;
create trigger set_health_profile_updated_at
  before update on public.health_profiles
  for each row execute function public.set_health_profile_updated_at();
