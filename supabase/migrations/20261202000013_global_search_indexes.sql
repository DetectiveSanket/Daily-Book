-- Migration 000013: Add pg_trgm GIN indexes to accelerate Global Search ILIKE queries
-- across Tasks, Daily Activities, END Notes, Learning, Inbox, and Milestones.

create extension if not exists pg_trgm;

-- Tasks
create index if not exists idx_tasks_search_trgm
  on public.tasks
  using gin (
    (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, '')) gin_trgm_ops
  );

-- Daily Activities
create index if not exists idx_daily_activities_search_trgm
  on public.daily_activities
  using gin (
    (coalesce(title, '') || ' ' || coalesce(notes, '')) gin_trgm_ops
  );

-- END Notes (daily_notes)
create index if not exists idx_daily_notes_search_trgm
  on public.daily_notes
  using gin (
    (
      coalesce(title, '') || ' ' ||
      coalesce(slogan, '') || ' ' ||
      coalesce(overall_summary, '') || ' ' ||
      coalesce(accomplishments_note, '') || ' ' ||
      coalesce(pending_note, '') || ' ' ||
      coalesce(went_well_note, '') || ' ' ||
      coalesce(challenges_note, '') || ' ' ||
      coalesce(learning_note, '') || ' ' ||
      coalesce(unplanned_note, '') || ' ' ||
      coalesce(tomorrow_note, '')
    ) gin_trgm_ops
  );

-- Learning Items
create index if not exists idx_learning_items_search_trgm
  on public.learning_items
  using gin (
    (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(personal_notes, '')) gin_trgm_ops
  );

-- Learning Journal Entries
create index if not exists idx_learning_journal_search_trgm
  on public.learning_journal_entries
  using gin (
    (
      coalesce(title, '') || ' ' ||
      coalesce(content, '') || ' ' ||
      coalesce(what_learned, '') || ' ' ||
      coalesce(what_understood, '') || ' ' ||
      coalesce(difficulties, '') || ' ' ||
      coalesce(key_concepts, '') || ' ' ||
      coalesce(practical_experiments, '') || ' ' ||
      coalesce(questions, '') || ' ' ||
      coalesce(next_steps, '')
    ) gin_trgm_ops
  );

-- Inbox Items
create index if not exists idx_inbox_items_search_trgm
  on public.inbox_items
  using gin (
    (coalesce(title, '') || ' ' || coalesce(content, '') || ' ' || coalesce(external_url, '')) gin_trgm_ops
  );

-- Milestones
create index if not exists idx_milestones_search_trgm
  on public.milestones
  using gin (
    (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(progress_note, '')) gin_trgm_ops
  );
