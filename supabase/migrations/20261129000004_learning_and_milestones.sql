-- Migration 000004: Learning / Exploration and Personal Milestones

-- 1. Domains (top-level learning areas)
create table if not exists public.domains (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint domains_name_not_empty check (char_length(trim(name)) > 0)
);

create unique index if not exists domains_user_name_uidx
  on public.domains (user_id, lower(trim(name)))
  where archived_at is null;

drop trigger if exists set_domains_updated_at on public.domains;
create trigger set_domains_updated_at
  before update on public.domains
  for each row
  execute function public.set_updated_at();

-- 2. Categories (nested subcategories within a domain)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  domain_id uuid not null references public.domains (id) on delete cascade,
  parent_category_id uuid references public.categories (id) on delete set null,
  name text not null,
  sort_order integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint categories_name_not_empty check (char_length(trim(name)) > 0),
  constraint categories_no_self_parent check (
    parent_category_id is null or parent_category_id <> id
  )
);

create index if not exists categories_domain_idx
  on public.categories (user_id, domain_id, parent_category_id, sort_order)
  where archived_at is null;

drop trigger if exists set_categories_updated_at on public.categories;
create trigger set_categories_updated_at
  before update on public.categories
  for each row
  execute function public.set_updated_at();

-- 3. Learning Items
create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  domain_id uuid references public.domains (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'medium',
  status text not null default 'pending',
  is_recommended boolean not null default false,
  target_date date,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint learning_items_title_not_empty check (char_length(trim(title)) > 0),
  constraint learning_items_priority_check check (priority in ('low', 'medium', 'high')),
  constraint learning_items_status_check check (
    status in ('pending', 'in_progress', 'completed', 'on_hold')
  )
);

create index if not exists learning_items_user_status_idx
  on public.learning_items (user_id, status, priority)
  where archived_at is null;

create index if not exists learning_items_user_domain_idx
  on public.learning_items (user_id, domain_id, category_id)
  where archived_at is null;

drop trigger if exists set_learning_items_updated_at on public.learning_items;
create trigger set_learning_items_updated_at
  before update on public.learning_items
  for each row
  execute function public.set_updated_at();

-- 4. Learning Journal Entries (multiple dated notes per learning item)
create table if not exists public.learning_journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  learning_item_id uuid not null references public.learning_items (id) on delete cascade,
  entry_date date not null,
  title text,
  content text not null,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint learning_journal_entries_content_not_empty check (char_length(trim(content)) > 0)
);

create index if not exists learning_journal_entries_item_date_idx
  on public.learning_journal_entries (learning_item_id, entry_date desc)
  where archived_at is null;

drop trigger if exists set_learning_journal_entries_updated_at on public.learning_journal_entries;
create trigger set_learning_journal_entries_updated_at
  before update on public.learning_journal_entries
  for each row
  execute function public.set_updated_at();

-- 5. Learning References (external links & resources)
create table if not exists public.learning_references (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  learning_item_id uuid not null references public.learning_items (id) on delete cascade,
  title text not null,
  url text not null,
  reference_type text not null default 'article',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint learning_references_title_not_empty check (char_length(trim(title)) > 0),
  constraint learning_references_url_valid check (url ~* '^https?://'),
  constraint learning_references_type_check check (
    reference_type in ('article', 'documentation', 'video', 'book', 'course', 'other')
  )
);

create index if not exists learning_references_item_idx
  on public.learning_references (learning_item_id, created_at desc);

drop trigger if exists set_learning_references_updated_at on public.learning_references;
create trigger set_learning_references_updated_at
  before update on public.learning_references
  for each row
  execute function public.set_updated_at();

-- 6. Milestones
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  priority text not null default 'medium',
  status text not null default 'not_started',
  start_date date,
  target_date date,
  completed_at timestamptz,
  progress_note text,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint milestones_title_not_empty check (char_length(trim(title)) > 0),
  constraint milestones_priority_check check (priority in ('low', 'medium', 'high')),
  constraint milestones_status_check check (
    status in ('not_started', 'in_progress', 'completed', 'on_hold', 'cancelled')
  ),
  constraint milestones_date_range_check check (
    target_date is null or start_date is null or target_date >= start_date
  )
);

create index if not exists milestones_user_status_idx
  on public.milestones (user_id, status, target_date)
  where archived_at is null;

drop trigger if exists set_milestones_updated_at on public.milestones;
create trigger set_milestones_updated_at
  before update on public.milestones
  for each row
  execute function public.set_updated_at();

-- 7. Milestone <-> Tasks (M:N)
create table if not exists public.milestone_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  milestone_id uuid not null references public.milestones (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  constraint milestone_tasks_unique unique (milestone_id, task_id)
);

create index if not exists milestone_tasks_task_idx on public.milestone_tasks (task_id);

-- 8. Milestone <-> Learning Items (M:N)
create table if not exists public.milestone_learning_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  milestone_id uuid not null references public.milestones (id) on delete cascade,
  learning_item_id uuid not null references public.learning_items (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  constraint milestone_learning_items_unique unique (milestone_id, learning_item_id)
);

create index if not exists milestone_learning_items_item_idx
  on public.milestone_learning_items (learning_item_id);

-- 9. Enable RLS and create SELECT/INSERT/UPDATE/DELETE policies
alter table public.domains enable row level security;
alter table public.categories enable row level security;
alter table public.learning_items enable row level security;
alter table public.learning_journal_entries enable row level security;
alter table public.learning_references enable row level security;
alter table public.milestones enable row level security;
alter table public.milestone_tasks enable row level security;
alter table public.milestone_learning_items enable row level security;

-- domains
drop policy if exists "Users can view their own domains" on public.domains;
create policy "Users can view their own domains" on public.domains for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own domains" on public.domains;
create policy "Users can insert their own domains" on public.domains for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own domains" on public.domains;
create policy "Users can update their own domains" on public.domains for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own domains" on public.domains;
create policy "Users can delete their own domains" on public.domains for delete to authenticated using (auth.uid() = user_id);

-- categories
drop policy if exists "Users can view their own categories" on public.categories;
create policy "Users can view their own categories" on public.categories for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own categories" on public.categories;
create policy "Users can insert their own categories" on public.categories for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own categories" on public.categories;
create policy "Users can update their own categories" on public.categories for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own categories" on public.categories;
create policy "Users can delete their own categories" on public.categories for delete to authenticated using (auth.uid() = user_id);

-- learning_items
drop policy if exists "Users can view their own learning items" on public.learning_items;
create policy "Users can view their own learning items" on public.learning_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own learning items" on public.learning_items;
create policy "Users can insert their own learning items" on public.learning_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own learning items" on public.learning_items;
create policy "Users can update their own learning items" on public.learning_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own learning items" on public.learning_items;
create policy "Users can delete their own learning items" on public.learning_items for delete to authenticated using (auth.uid() = user_id);

-- learning_journal_entries
drop policy if exists "Users can view their own learning journal entries" on public.learning_journal_entries;
create policy "Users can view their own learning journal entries" on public.learning_journal_entries for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own learning journal entries" on public.learning_journal_entries;
create policy "Users can insert their own learning journal entries" on public.learning_journal_entries for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own learning journal entries" on public.learning_journal_entries;
create policy "Users can update their own learning journal entries" on public.learning_journal_entries for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own learning journal entries" on public.learning_journal_entries;
create policy "Users can delete their own learning journal entries" on public.learning_journal_entries for delete to authenticated using (auth.uid() = user_id);

-- learning_references
drop policy if exists "Users can view their own learning references" on public.learning_references;
create policy "Users can view their own learning references" on public.learning_references for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own learning references" on public.learning_references;
create policy "Users can insert their own learning references" on public.learning_references for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own learning references" on public.learning_references;
create policy "Users can update their own learning references" on public.learning_references for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own learning references" on public.learning_references;
create policy "Users can delete their own learning references" on public.learning_references for delete to authenticated using (auth.uid() = user_id);

-- milestones
drop policy if exists "Users can view their own milestones" on public.milestones;
create policy "Users can view their own milestones" on public.milestones for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own milestones" on public.milestones;
create policy "Users can insert their own milestones" on public.milestones for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own milestones" on public.milestones;
create policy "Users can update their own milestones" on public.milestones for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own milestones" on public.milestones;
create policy "Users can delete their own milestones" on public.milestones for delete to authenticated using (auth.uid() = user_id);

-- milestone_tasks
drop policy if exists "Users can view their own milestone tasks" on public.milestone_tasks;
create policy "Users can view their own milestone tasks" on public.milestone_tasks for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own milestone tasks" on public.milestone_tasks;
create policy "Users can insert their own milestone tasks" on public.milestone_tasks for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own milestone tasks" on public.milestone_tasks;
create policy "Users can update their own milestone tasks" on public.milestone_tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own milestone tasks" on public.milestone_tasks;
create policy "Users can delete their own milestone tasks" on public.milestone_tasks for delete to authenticated using (auth.uid() = user_id);

-- milestone_learning_items
drop policy if exists "Users can view their own milestone learning items" on public.milestone_learning_items;
create policy "Users can view their own milestone learning items" on public.milestone_learning_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own milestone learning items" on public.milestone_learning_items;
create policy "Users can insert their own milestone learning items" on public.milestone_learning_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own milestone learning items" on public.milestone_learning_items;
create policy "Users can update their own milestone learning items" on public.milestone_learning_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own milestone learning items" on public.milestone_learning_items;
create policy "Users can delete their own milestone learning items" on public.milestone_learning_items for delete to authenticated using (auth.uid() = user_id);
