-- Migration 000009: Add custom_sections jsonb column to public.daily_notes

alter table public.daily_notes
  add column if not exists custom_sections jsonb not null default '[]'::jsonb;

alter table public.daily_notes
  drop constraint if exists daily_notes_custom_sections_array,
  add constraint daily_notes_custom_sections_array check (
    jsonb_typeof(custom_sections) = 'array'
  );
