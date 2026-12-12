-- Migration 000014: Tech & Tool Vault (public.tool_vault_items)
-- Stores memorable tools, software, GitHub repositories, websites, AI platforms,
-- libraries, and creator channels alongside their descriptions, use cases, and links.

create table if not exists public.tool_vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  domain_id uuid references public.domains (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  description text not null,
  resource_kind text not null default 'tool',
  url text,
  use_cases text,
  discovered_from text,
  pricing text,
  tags text[] not null default '{}'::text[],
  try_status text not null default 'saved',
  is_favorite boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  updated_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  constraint tool_vault_items_name_not_empty check (char_length(trim(name)) > 0),
  constraint tool_vault_items_description_not_empty check (char_length(trim(description)) > 0),
  constraint tool_vault_items_kind_check check (
    resource_kind in (
      'tool',
      'github_repo',
      'website',
      'channel',
      'library',
      'ai_model',
      'other'
    )
  ),
  constraint tool_vault_items_url_check check (
    url is null or url ~* '^https?://'
  ),
  constraint tool_vault_items_pricing_check check (
    pricing is null or pricing in ('open_source', 'free', 'freemium', 'paid')
  ),
  constraint tool_vault_items_try_status_check check (
    try_status in ('saved', 'tried', 'using')
  )
);

comment on table public.tool_vault_items is
  'Personal Discovery & Tool Vault for remembering software, GitHub repos, websites, channels, and their future use cases.';

-- Composite ownership foreign keys to domains and categories
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'domains_id_user_id_unique'
  ) then
    alter table public.domains
      add constraint domains_id_user_id_unique unique (id, user_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'categories_id_user_id_unique'
  ) then
    alter table public.categories
      add constraint categories_id_user_id_unique unique (id, user_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tool_vault_items_domain_owner_fk'
  ) then
    alter table public.tool_vault_items
      add constraint tool_vault_items_domain_owner_fk
      foreign key (domain_id, user_id)
      references public.domains (id, user_id)
      on delete set null (domain_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'tool_vault_items_category_owner_fk'
  ) then
    alter table public.tool_vault_items
      add constraint tool_vault_items_category_owner_fk
      foreign key (category_id, user_id)
      references public.categories (id, user_id)
      on delete set null (category_id);
  end if;
end;
$$;

create index if not exists tool_vault_items_user_kind_idx
  on public.tool_vault_items (user_id, resource_kind, is_favorite desc, updated_at desc)
  where archived_at is null;

create index if not exists idx_tool_vault_items_search_trgm
  on public.tool_vault_items
  using gin (
    (
      coalesce(name, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(use_cases, '') || ' ' ||
      coalesce(discovered_from, '') || ' ' ||
      coalesce(url, '')
    ) gin_trgm_ops
  );

drop trigger if exists set_tool_vault_items_updated_at on public.tool_vault_items;
create trigger set_tool_vault_items_updated_at
  before update on public.tool_vault_items
  for each row
  execute function public.set_updated_at();

alter table public.tool_vault_items enable row level security;

drop policy if exists "Users can view their own tool vault items" on public.tool_vault_items;
create policy "Users can view their own tool vault items"
  on public.tool_vault_items for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own tool vault items" on public.tool_vault_items;
create policy "Users can insert their own tool vault items"
  on public.tool_vault_items for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own tool vault items" on public.tool_vault_items;
create policy "Users can update their own tool vault items"
  on public.tool_vault_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own tool vault items" on public.tool_vault_items;
create policy "Users can delete their own tool vault items"
  on public.tool_vault_items for delete to authenticated using (auth.uid() = user_id);

revoke all on table public.tool_vault_items from anon;
grant select, insert, update, delete on table public.tool_vault_items to authenticated;
