-- Migration 000006: Database Security Hardening
-- Addresses Audit Findings:
--   High-1:   Cross-user FK ownership protection via composite (id, user_id) FKs
--   Medium-1: Append-only task_history immutability (no UPDATE/DELETE, no task cascade delete)
--   Low-1:    Fixed empty search_path on public.set_updated_at()
--   Low-2:    Default privileges hardening for future public tables/sequences
--   Low-3:    recurrence_rules.weekdays range validation (0..6)

-- ============================================================================
-- 1. Pre-flight data integrity check (fails safely without deleting data)
-- ============================================================================
do $$
begin
  if exists (
    select 1 from public.daily_activities da
    join public.daily_notes dn on dn.id = da.daily_note_id
    where da.user_id <> dn.user_id
  ) then
    raise exception 'Data integrity error: daily_activities.user_id mismatches daily_notes.user_id';
  end if;

  if exists (
    select 1 from public.daily_activities da
    join public.tasks t on t.id = da.task_id
    where da.task_id is not null and da.user_id <> t.user_id
  ) then
    raise exception 'Data integrity error: daily_activities.user_id mismatches tasks.user_id';
  end if;

  if exists (
    select 1 from public.daily_activities da
    join public.recurrence_rules rr on rr.id = da.recurrence_rule_id
    where da.recurrence_rule_id is not null and da.user_id <> rr.user_id
  ) then
    raise exception 'Data integrity error: daily_activities.user_id mismatches recurrence_rules.user_id';
  end if;

  if exists (
    select 1 from public.daily_activities da
    join public.daily_activities parent_da on parent_da.id = da.carried_from_activity_id
    where da.carried_from_activity_id is not null and da.user_id <> parent_da.user_id
  ) then
    raise exception 'Data integrity error: daily_activities.user_id mismatches carried_from_activity_id owner';
  end if;

  if exists (
    select 1 from public.recurrence_rules rr
    join public.tasks t on t.id = rr.template_task_id
    where rr.template_task_id is not null and rr.user_id <> t.user_id
  ) then
    raise exception 'Data integrity error: recurrence_rules.user_id mismatches template_task_id owner';
  end if;

  if exists (
    select 1 from public.task_history th
    join public.tasks t on t.id = th.task_id
    where th.task_id is not null and th.user_id <> t.user_id
  ) then
    raise exception 'Data integrity error: task_history.user_id mismatches tasks.user_id';
  end if;

  if exists (
    select 1 from public.task_history th
    join public.daily_activities da on da.id = th.daily_activity_id
    where th.daily_activity_id is not null and th.user_id <> da.user_id
  ) then
    raise exception 'Data integrity error: task_history.user_id mismatches daily_activities.user_id';
  end if;

  if exists (
    select 1 from public.categories c
    join public.domains d on d.id = c.domain_id
    where c.user_id <> d.user_id
  ) then
    raise exception 'Data integrity error: categories.user_id mismatches domains.user_id';
  end if;

  if exists (
    select 1 from public.categories c
    join public.categories pc on pc.id = c.parent_category_id
    where c.parent_category_id is not null and c.user_id <> pc.user_id
  ) then
    raise exception 'Data integrity error: categories.user_id mismatches parent_category_id owner';
  end if;

  if exists (
    select 1 from public.learning_items li
    join public.domains d on d.id = li.domain_id
    where li.domain_id is not null and li.user_id <> d.user_id
  ) then
    raise exception 'Data integrity error: learning_items.user_id mismatches domains.user_id';
  end if;

  if exists (
    select 1 from public.learning_items li
    join public.categories c on c.id = li.category_id
    where li.category_id is not null and li.user_id <> c.user_id
  ) then
    raise exception 'Data integrity error: learning_items.user_id mismatches categories.user_id';
  end if;

  if exists (
    select 1 from public.learning_journal_entries lje
    join public.learning_items li on li.id = lje.learning_item_id
    where lje.user_id <> li.user_id
  ) then
    raise exception 'Data integrity error: learning_journal_entries.user_id mismatches learning_items.user_id';
  end if;

  if exists (
    select 1 from public.learning_references lr
    join public.learning_items li on li.id = lr.learning_item_id
    where lr.user_id <> li.user_id
  ) then
    raise exception 'Data integrity error: learning_references.user_id mismatches learning_items.user_id';
  end if;

  if exists (
    select 1 from public.milestone_tasks mt
    join public.milestones m on m.id = mt.milestone_id
    where mt.user_id <> m.user_id
  ) or exists (
    select 1 from public.milestone_tasks mt
    join public.tasks t on t.id = mt.task_id
    where mt.user_id <> t.user_id
  ) then
    raise exception 'Data integrity error: milestone_tasks.user_id mismatches milestone or task owner';
  end if;

  if exists (
    select 1 from public.milestone_learning_items mli
    join public.milestones m on m.id = mli.milestone_id
    where mli.user_id <> m.user_id
  ) or exists (
    select 1 from public.milestone_learning_items mli
    join public.learning_items li on li.id = mli.learning_item_id
    where mli.user_id <> li.user_id
  ) then
    raise exception 'Data integrity error: milestone_learning_items.user_id mismatches milestone or learning_item owner';
  end if;
end;
$$;

-- ============================================================================
-- 2. Composite (id, user_id) unique constraints on parent tables
-- ============================================================================
alter table public.daily_notes
  drop constraint if exists daily_notes_id_user_id_unique,
  add constraint daily_notes_id_user_id_unique unique (id, user_id);

alter table public.tasks
  drop constraint if exists tasks_id_user_id_unique,
  add constraint tasks_id_user_id_unique unique (id, user_id);

alter table public.recurrence_rules
  drop constraint if exists recurrence_rules_id_user_id_unique,
  add constraint recurrence_rules_id_user_id_unique unique (id, user_id);

alter table public.daily_activities
  drop constraint if exists daily_activities_id_user_id_unique,
  add constraint daily_activities_id_user_id_unique unique (id, user_id);

alter table public.domains
  drop constraint if exists domains_id_user_id_unique,
  add constraint domains_id_user_id_unique unique (id, user_id);

alter table public.categories
  drop constraint if exists categories_id_user_id_unique,
  add constraint categories_id_user_id_unique unique (id, user_id);

alter table public.learning_items
  drop constraint if exists learning_items_id_user_id_unique,
  add constraint learning_items_id_user_id_unique unique (id, user_id);

alter table public.milestones
  drop constraint if exists milestones_id_user_id_unique,
  add constraint milestones_id_user_id_unique unique (id, user_id);

-- ============================================================================
-- 3. Replace single-column FKs with composite (parent_id, user_id) FKs
--    Note: Uses PostgreSQL 15+ ON DELETE SET NULL (column) so user_id stays NOT NULL.
-- ============================================================================

-- daily_activities
alter table public.daily_activities
  drop constraint if exists daily_activities_daily_note_id_fkey,
  drop constraint if exists daily_activities_task_id_fkey,
  drop constraint if exists daily_activities_recurrence_rule_id_fkey,
  drop constraint if exists daily_activities_carried_from_activity_id_fkey,
  add constraint daily_activities_daily_note_owner_fkey
    foreign key (daily_note_id, user_id)
    references public.daily_notes (id, user_id) on delete cascade,
  add constraint daily_activities_task_owner_fkey
    foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete set null (task_id),
  add constraint daily_activities_recurrence_rule_owner_fkey
    foreign key (recurrence_rule_id, user_id)
    references public.recurrence_rules (id, user_id) on delete set null (recurrence_rule_id),
  add constraint daily_activities_carried_from_owner_fkey
    foreign key (carried_from_activity_id, user_id)
    references public.daily_activities (id, user_id) on delete set null (carried_from_activity_id);

-- recurrence_rules
alter table public.recurrence_rules
  drop constraint if exists recurrence_rules_template_task_id_fkey,
  add constraint recurrence_rules_template_task_owner_fkey
    foreign key (template_task_id, user_id)
    references public.tasks (id, user_id) on delete set null (template_task_id);

-- categories
alter table public.categories
  drop constraint if exists categories_domain_id_fkey,
  drop constraint if exists categories_parent_category_id_fkey,
  add constraint categories_domain_owner_fkey
    foreign key (domain_id, user_id)
    references public.domains (id, user_id) on delete cascade,
  add constraint categories_parent_category_owner_fkey
    foreign key (parent_category_id, user_id)
    references public.categories (id, user_id) on delete set null (parent_category_id);

-- learning_items
alter table public.learning_items
  drop constraint if exists learning_items_domain_id_fkey,
  drop constraint if exists learning_items_category_id_fkey,
  add constraint learning_items_domain_owner_fkey
    foreign key (domain_id, user_id)
    references public.domains (id, user_id) on delete set null (domain_id),
  add constraint learning_items_category_owner_fkey
    foreign key (category_id, user_id)
    references public.categories (id, user_id) on delete set null (category_id);

-- learning_journal_entries
alter table public.learning_journal_entries
  drop constraint if exists learning_journal_entries_learning_item_id_fkey,
  add constraint learning_journal_entries_item_owner_fkey
    foreign key (learning_item_id, user_id)
    references public.learning_items (id, user_id) on delete cascade;

-- learning_references
alter table public.learning_references
  drop constraint if exists learning_references_learning_item_id_fkey,
  add constraint learning_references_item_owner_fkey
    foreign key (learning_item_id, user_id)
    references public.learning_items (id, user_id) on delete cascade;

-- milestone_tasks
alter table public.milestone_tasks
  drop constraint if exists milestone_tasks_milestone_id_fkey,
  drop constraint if exists milestone_tasks_task_id_fkey,
  add constraint milestone_tasks_milestone_owner_fkey
    foreign key (milestone_id, user_id)
    references public.milestones (id, user_id) on delete cascade,
  add constraint milestone_tasks_task_owner_fkey
    foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete cascade;

-- milestone_learning_items
alter table public.milestone_learning_items
  drop constraint if exists milestone_learning_items_milestone_id_fkey,
  drop constraint if exists milestone_learning_items_learning_item_id_fkey,
  add constraint milestone_learning_items_milestone_owner_fkey
    foreign key (milestone_id, user_id)
    references public.milestones (id, user_id) on delete cascade,
  add constraint milestone_learning_items_item_owner_fkey
    foreign key (learning_item_id, user_id)
    references public.learning_items (id, user_id) on delete cascade;

-- ============================================================================
-- 4. Task History Immutability (append-only for authenticated users)
--    - Preserves historical audit rows if a task is deleted (SET NULL on task_id)
--    - Allows SELECT and INSERT only; denies UPDATE and DELETE via grants + RLS
-- ============================================================================
alter table public.task_history
  alter column task_id drop not null,
  drop constraint if exists task_history_task_id_fkey,
  drop constraint if exists task_history_daily_activity_id_fkey,
  add constraint task_history_task_owner_fkey
    foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete set null (task_id),
  add constraint task_history_daily_activity_owner_fkey
    foreign key (daily_activity_id, user_id)
    references public.daily_activities (id, user_id) on delete set null (daily_activity_id);

drop policy if exists "Users can update their own task history" on public.task_history;
create policy "Task history is immutable on update"
  on public.task_history
  for update
  to authenticated
  using (false)
  with check (false);

drop policy if exists "Users can delete their own task history" on public.task_history;
create policy "Task history is immutable on delete"
  on public.task_history
  for delete
  to authenticated
  using (false);

revoke update, delete on table public.task_history from authenticated;

-- ============================================================================
-- 5. Secure public.set_updated_at() with fixed empty search_path
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.timezone('utc', pg_catalog.now());
  return new;
end;
$$;

-- ============================================================================
-- 6. Default privileges hardening for future tables/sequences in public
-- ============================================================================
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- ============================================================================
-- 7. Recurrence weekday validation (0 = Sunday .. 6 = Saturday)
-- ============================================================================
alter table public.recurrence_rules
  drop constraint if exists recurrence_rules_weekdays_range_check,
  add constraint recurrence_rules_weekdays_range_check
    check (weekdays is null or weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]);
