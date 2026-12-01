-- Migration 000012: Add optional domain_id and category_id to milestones
-- Self-contained: ensures composite (id, user_id) unique constraints exist on
-- domains and categories before adding composite ownership foreign keys.

alter table public.milestones
  add column if not exists domain_id uuid references public.domains (id) on delete set null,
  add column if not exists category_id uuid references public.categories (id) on delete set null;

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
    select 1 from pg_constraint where conname = 'milestones_domain_owner_fk'
  ) then
    alter table public.milestones
      add constraint milestones_domain_owner_fk
      foreign key (domain_id, user_id)
      references public.domains (id, user_id)
      on delete set null (domain_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'milestones_category_owner_fk'
  ) then
    alter table public.milestones
      add constraint milestones_category_owner_fk
      foreign key (category_id, user_id)
      references public.categories (id, user_id)
      on delete set null (category_id);
  end if;
end;
$$;

create index if not exists milestones_user_domain_idx
  on public.milestones (user_id, domain_id, category_id)
  where archived_at is null;
