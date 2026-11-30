-- Migration 000009: Add custom_sections jsonb column to public.daily_notes
-- and ensure authenticated grants on END Note & Task tables.

alter table public.daily_notes
  add column if not exists custom_sections jsonb not null default '[]'::jsonb;

alter table public.daily_notes
  drop constraint if exists daily_notes_custom_sections_array,
  add constraint daily_notes_custom_sections_array check (
    jsonb_typeof(custom_sections) = 'array'
  );

revoke all on public.daily_notes, public.tasks, public.recurrence_rules, public.daily_activities, public.task_history from anon;
grant select, insert, update, delete on public.daily_notes, public.tasks, public.recurrence_rules, public.daily_activities to authenticated;
grant select, insert on public.task_history to authenticated;
