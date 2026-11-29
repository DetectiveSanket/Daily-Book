-- Migration 000005: Inbox, Reminders, Attachments, Private Storage Bucket, and Grants Hardening

-- 1. Inbox Items (frictionless quick-capture before classification)
create table if not exists public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  content text,
  suggested_type text not null default 'note',
  status text not null default 'new',
  converted_record_type text,
  converted_record_id uuid,
  processed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint inbox_items_title_not_empty check (char_length(trim(title)) > 0),
  constraint inbox_items_suggested_type_check check (
    suggested_type in ('task', 'learning', 'note', 'reminder')
  ),
  constraint inbox_items_status_check check (status in ('new', 'processed', 'archived')),
  constraint inbox_items_converted_type_check check (
    converted_record_type is null or
    converted_record_type in ('task', 'learning_item', 'daily_activity', 'milestone')
  )
);

create index if not exists inbox_items_user_status_idx
  on public.inbox_items (user_id, status, created_at desc)
  where archived_at is null;

drop trigger if exists set_inbox_items_updated_at on public.inbox_items;
create trigger set_inbox_items_updated_at
  before update on public.inbox_items
  for each row
  execute function public.set_updated_at();

-- 2. Reminders
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reminder_type text not null,
  related_record_type text,
  related_record_id uuid,
  title text not null,
  message text,
  scheduled_at timestamptz not null,
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  last_triggered_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint reminders_title_not_empty check (char_length(trim(title)) > 0),
  constraint reminders_type_check check (
    reminder_type in ('task', 'daily_plan', 'end_of_day', 'learning', 'custom')
  ),
  constraint reminders_related_type_check check (
    related_record_type is null or
    related_record_type in ('task', 'daily_note', 'learning_item', 'milestone')
  ),
  constraint reminders_timezone_not_empty check (char_length(trim(timezone)) > 0)
);

create index if not exists reminders_user_active_schedule_idx
  on public.reminders (user_id, is_active, scheduled_at);

drop trigger if exists set_reminders_updated_at on public.reminders;
create trigger set_reminders_updated_at
  before update on public.reminders
  for each row
  execute function public.set_updated_at();

-- 3. Attachments (metadata pointing to private Supabase Storage objects)
create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  owner_record_type text not null,
  owner_record_id uuid not null,
  storage_bucket text not null default 'personal-growth-private',
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint attachments_owner_type_check check (
    owner_record_type in (
      'daily_note',
      'daily_activity',
      'learning_item',
      'learning_journal_entry',
      'milestone'
    )
  ),
  constraint attachments_storage_path_not_empty check (char_length(trim(storage_path)) > 0),
  constraint attachments_file_name_not_empty check (char_length(trim(file_name)) > 0),
  constraint attachments_mime_type_not_empty check (char_length(trim(mime_type)) > 0),
  constraint attachments_size_bytes_check check (size_bytes > 0 and size_bytes <= 26214400),
  constraint attachments_bucket_path_unique unique (storage_bucket, storage_path)
);

create index if not exists attachments_owner_idx
  on public.attachments (user_id, owner_record_type, owner_record_id)
  where archived_at is null;

drop trigger if exists set_attachments_updated_at on public.attachments;
create trigger set_attachments_updated_at
  before update on public.attachments
  for each row
  execute function public.set_updated_at();

-- 4. Enable RLS + CRUD policies on inbox_items, reminders, attachments
alter table public.inbox_items enable row level security;
alter table public.reminders enable row level security;
alter table public.attachments enable row level security;

-- inbox_items
drop policy if exists "Users can view their own inbox items" on public.inbox_items;
create policy "Users can view their own inbox items" on public.inbox_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own inbox items" on public.inbox_items;
create policy "Users can insert their own inbox items" on public.inbox_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own inbox items" on public.inbox_items;
create policy "Users can update their own inbox items" on public.inbox_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own inbox items" on public.inbox_items;
create policy "Users can delete their own inbox items" on public.inbox_items for delete to authenticated using (auth.uid() = user_id);

-- reminders
drop policy if exists "Users can view their own reminders" on public.reminders;
create policy "Users can view their own reminders" on public.reminders for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own reminders" on public.reminders;
create policy "Users can insert their own reminders" on public.reminders for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own reminders" on public.reminders;
create policy "Users can update their own reminders" on public.reminders for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own reminders" on public.reminders;
create policy "Users can delete their own reminders" on public.reminders for delete to authenticated using (auth.uid() = user_id);

-- attachments
drop policy if exists "Users can view their own attachments" on public.attachments;
create policy "Users can view their own attachments" on public.attachments for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own attachments" on public.attachments;
create policy "Users can insert their own attachments" on public.attachments for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own attachments" on public.attachments;
create policy "Users can update their own attachments" on public.attachments for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own attachments" on public.attachments;
create policy "Users can delete their own attachments" on public.attachments for delete to authenticated using (auth.uid() = user_id);

-- 5. Private Supabase Storage bucket for diary photos, learning attachments, and personal documents
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'personal-growth-private',
  'personal-growth-private',
  false,
  26214400,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS policies: users may only access objects under their own `<user_id>/...` folder
drop policy if exists "Users can view their own private storage objects" on storage.objects;
create policy "Users can view their own private storage objects"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'personal-growth-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can upload to their own private storage folder" on storage.objects;
create policy "Users can upload to their own private storage folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'personal-growth-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update their own private storage objects" on storage.objects;
create policy "Users can update their own private storage objects"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'personal-growth-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'personal-growth-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own private storage objects" on storage.objects;
create policy "Users can delete their own private storage objects"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'personal-growth-private'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 6. Grants Hardening: Never allow anon role access to private user-owned tables
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
