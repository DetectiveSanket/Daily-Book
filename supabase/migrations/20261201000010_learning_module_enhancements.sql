-- Migration 000010: Learning & Exploring Module Enhancements + Table Grants
-- Adds optional category descriptions, learning item start_date & personal_notes,
-- structured learning journal prompt columns, and explicit table grants for `authenticated`.

-- 1. Ensure `authenticated` has table-level CRUD privileges (RLS still enforces user_id = auth.uid())
grant select, insert, update, delete on table public.domains to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.learning_items to authenticated;
grant select, insert, update, delete on table public.learning_journal_entries to authenticated;
grant select, insert, update, delete on table public.learning_references to authenticated;
grant select, insert, update, delete on table public.milestones to authenticated;
grant select, insert, update, delete on table public.milestone_tasks to authenticated;
grant select, insert, update, delete on table public.milestone_learning_items to authenticated;

revoke all on table public.domains from anon;
revoke all on table public.categories from anon;
revoke all on table public.learning_items from anon;
revoke all on table public.learning_journal_entries from anon;
revoke all on table public.learning_references from anon;
revoke all on table public.milestones from anon;
revoke all on table public.milestone_tasks from anon;
revoke all on table public.milestone_learning_items from anon;

-- 2. Learning schema enhancements
alter table public.categories
  add column if not exists description text;

alter table public.learning_items
  add column if not exists start_date date,
  add column if not exists personal_notes text;

alter table public.learning_journal_entries
  add column if not exists what_learned text,
  add column if not exists what_understood text,
  add column if not exists difficulties text,
  add column if not exists key_concepts text,
  add column if not exists practical_experiments text,
  add column if not exists questions text,
  add column if not exists next_steps text;
