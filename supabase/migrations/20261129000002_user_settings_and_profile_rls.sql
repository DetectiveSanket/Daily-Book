-- Migration 000002: User settings + complete profiles DELETE RLS policy
-- Incremental migration: does not modify 20261129000001_create_profiles.sql.

-- 1. Ensure profiles has explicit DELETE policy for authenticated owner
drop policy if exists "Users can delete their own profile" on public.profiles;
create policy "Users can delete their own profile"
  on public.profiles
  for delete
  to authenticated
  using (auth.uid() = id);

-- 2. Extended user preferences (relational columns instead of unstructured JSONB)
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  week_starts_on smallint not null default 1,
  default_end_note_view text not null default 'plan',
  daily_plan_reminder_enabled boolean not null default false,
  daily_plan_reminder_time time,
  eod_reflection_reminder_enabled boolean not null default false,
  eod_reflection_reminder_time time,
  browser_notifications_enabled boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint user_settings_week_starts_on_check
    check (week_starts_on between 0 and 6),
  constraint user_settings_default_end_note_view_check
    check (default_end_note_view in ('plan', 'eod', 'all'))
);

comment on table public.user_settings is
  'Extended per-user workspace and reminder preferences linked 1:1 with auth.users.';

drop trigger if exists set_user_settings_updated_at on public.user_settings;
create trigger set_user_settings_updated_at
  before update on public.user_settings
  for each row
  execute function public.set_updated_at();

alter table public.user_settings enable row level security;

drop policy if exists "Users can view their own settings" on public.user_settings;
create policy "Users can view their own settings"
  on public.user_settings
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own settings" on public.user_settings;
create policy "Users can insert their own settings"
  on public.user_settings
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own settings" on public.user_settings;
create policy "Users can update their own settings"
  on public.user_settings
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own settings" on public.user_settings;
create policy "Users can delete their own settings"
  on public.user_settings
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- 3. Idempotent automatic settings initialization on new user signup
create or replace function public.handle_new_user_settings()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_settings on auth.users;
create trigger on_auth_user_created_settings
  after insert on auth.users
  for each row
  execute function public.handle_new_user_settings();
