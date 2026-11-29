-- Migration 000003: END Note (daily_notes, daily_activities) and Task Management (tasks, recurrence_rules, task_history)

-- 1. Daily Notes: One primary diary entry per user per local calendar date
create table if not exists public.daily_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  timezone text not null default 'Asia/Kolkata',
  title text,
  slogan text,
  overall_summary text,
  accomplishments_note text,
  pending_note text,
  went_well_note text,
  challenges_note text,
  learning_note text,
  unplanned_note text,
  tomorrow_note text,
  mood text,
  day_rating smallint,
  lifecycle_status text not null default 'draft',
  reviewed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint daily_notes_user_date_unique unique (user_id, local_date),
  constraint daily_notes_timezone_not_empty check (char_length(trim(timezone)) > 0),
  constraint daily_notes_mood_check check (
    mood is null or mood in ('energized', 'focused', 'calm', 'neutral', 'tired', 'stressed', 'low')
  ),
  constraint daily_notes_day_rating_check check (
    day_rating is null or (day_rating between 1 and 5)
  ),
  constraint daily_notes_lifecycle_status_check check (
    lifecycle_status in ('draft', 'in_progress', 'reviewed')
  )
);

comment on table public.daily_notes is
  'Primary daily planning and end-of-day reflection entry; strictly one row per user per local calendar date.';

create index if not exists daily_notes_user_date_idx
  on public.daily_notes (user_id, local_date desc)
  where archived_at is null;

drop trigger if exists set_daily_notes_updated_at on public.daily_notes;
create trigger set_daily_notes_updated_at
  before update on public.daily_notes
  for each row
  execute function public.set_updated_at();

-- 2. Tasks: Canonical task commitments and scheduled work
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text,
  category text,
  priority text not null default 'medium',
  status text not null default 'pending',
  source text not null default 'manual',
  original_scheduled_date date not null,
  current_scheduled_date date not null,
  due_at timestamptz,
  completed_at timestamptz,
  postponement_count integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint tasks_title_not_empty check (char_length(trim(title)) > 0),
  constraint tasks_priority_check check (priority in ('low', 'medium', 'high')),
  constraint tasks_status_check check (
    status in ('pending', 'in_progress', 'completed', 'postponed', 'blocked', 'cancelled')
  ),
  constraint tasks_source_check check (
    source in ('manual', 'inbox', 'recurring', 'milestone', 'end_note')
  ),
  constraint tasks_postponement_count_check check (postponement_count >= 0)
);

comment on table public.tasks is
  'Canonical task commitments; preserves original_scheduled_date and postponement_count across reschedules.';

create index if not exists tasks_user_scheduled_idx
  on public.tasks (user_id, current_scheduled_date, status)
  where archived_at is null;

create index if not exists tasks_user_status_idx
  on public.tasks (user_id, status)
  where archived_at is null;

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row
  execute function public.set_updated_at();

-- 3. Recurrence Rules: Separated from generated task/activity occurrences
create table if not exists public.recurrence_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  template_task_id uuid references public.tasks (id) on delete set null,
  title text not null,
  description text,
  category text,
  priority text not null default 'medium',
  frequency text not null,
  interval_count integer not null default 1,
  weekdays smallint[],
  day_of_month smallint,
  start_date date not null,
  end_date date,
  timezone text not null default 'Asia/Kolkata',
  is_active boolean not null default true,
  last_generated_date date,
  next_generation_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint recurrence_rules_title_not_empty check (char_length(trim(title)) > 0),
  constraint recurrence_rules_priority_check check (priority in ('low', 'medium', 'high')),
  constraint recurrence_rules_frequency_check check (
    frequency in ('daily', 'weekly', 'monthly', 'yearly')
  ),
  constraint recurrence_rules_interval_check check (interval_count >= 1),
  constraint recurrence_rules_day_of_month_check check (
    day_of_month is null or (day_of_month between 1 and 31)
  ),
  constraint recurrence_rules_date_range_check check (
    end_date is null or end_date >= start_date
  ),
  constraint recurrence_rules_timezone_not_empty check (char_length(trim(timezone)) > 0)
);

comment on table public.recurrence_rules is
  'Schedule definitions for recurring tasks, decoupled from generated daily_activities occurrences.';

create index if not exists recurrence_rules_user_active_idx
  on public.recurrence_rules (user_id, is_active, next_generation_at)
  where archived_at is null;

drop trigger if exists set_recurrence_rules_updated_at on public.recurrence_rules;
create trigger set_recurrence_rules_updated_at
  before update on public.recurrence_rules
  for each row
  execute function public.set_updated_at();

-- 4. Daily Activities: Actual planned and unplanned activities for a day
create table if not exists public.daily_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  daily_note_id uuid not null references public.daily_notes (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  recurrence_rule_id uuid references public.recurrence_rules (id) on delete set null,
  carried_from_activity_id uuid references public.daily_activities (id) on delete set null,
  title text not null,
  notes text,
  activity_kind text not null,
  section_key text not null default 'todays_plan',
  scheduled_date date not null,
  priority text not null default 'medium',
  status text not null default 'pending',
  is_focus boolean not null default false,
  sort_order integer not null default 0,
  occurrence_key text,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint daily_activities_title_not_empty check (char_length(trim(title)) > 0),
  constraint daily_activities_kind_check check (activity_kind in ('planned', 'unplanned')),
  constraint daily_activities_section_not_empty check (char_length(trim(section_key)) > 0),
  constraint daily_activities_priority_check check (priority in ('low', 'medium', 'high')),
  constraint daily_activities_status_check check (
    status in ('pending', 'in_progress', 'completed', 'postponed', 'blocked', 'cancelled')
  )
);

comment on table public.daily_activities is
  'Dated planned (optionally linked to tasks) and standalone unplanned activities recorded inside a daily_note.';

-- Prevent duplicate recurring/idempotent occurrences
create unique index if not exists daily_activities_occurrence_uidx
  on public.daily_activities (user_id, occurrence_key)
  where occurrence_key is not null and archived_at is null;

-- Prevent duplicating the same canonical task on the same date during carry-forward
create unique index if not exists daily_activities_task_date_uidx
  on public.daily_activities (user_id, task_id, scheduled_date)
  where task_id is not null and archived_at is null;

create index if not exists daily_activities_note_idx
  on public.daily_activities (daily_note_id, section_key, sort_order)
  where archived_at is null;

create index if not exists daily_activities_user_date_idx
  on public.daily_activities (user_id, scheduled_date, status)
  where archived_at is null;

drop trigger if exists set_daily_activities_updated_at on public.daily_activities;
create trigger set_daily_activities_updated_at
  before update on public.daily_activities
  for each row
  execute function public.set_updated_at();

-- 5. Task History: Append-only audit trail for postponements, carry-forwards, and status changes
create table if not exists public.task_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  daily_activity_id uuid references public.daily_activities (id) on delete set null,
  event_type text not null,
  from_date date,
  to_date date,
  previous_status text,
  new_status text,
  previous_priority text,
  new_priority text,
  reason text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint task_history_event_type_check check (
    event_type in (
      'created',
      'status_changed',
      'priority_changed',
      'rescheduled',
      'carried_forward',
      'postponed',
      'completed',
      'reopened',
      'archived'
    )
  )
);

comment on table public.task_history is
  'Immutable-style audit log preserving every postponement, carry-forward, status transition, and completion event.';

create index if not exists task_history_task_created_idx
  on public.task_history (task_id, created_at desc);

create index if not exists task_history_user_created_idx
  on public.task_history (user_id, created_at desc);

-- 6. Row Level Security (SELECT, INSERT, UPDATE, DELETE) for all 5 tables
alter table public.daily_notes enable row level security;
alter table public.tasks enable row level security;
alter table public.recurrence_rules enable row level security;
alter table public.daily_activities enable row level security;
alter table public.task_history enable row level security;

-- daily_notes policies
drop policy if exists "Users can view their own daily notes" on public.daily_notes;
create policy "Users can view their own daily notes"
  on public.daily_notes for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own daily notes" on public.daily_notes;
create policy "Users can insert their own daily notes"
  on public.daily_notes for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own daily notes" on public.daily_notes;
create policy "Users can update their own daily notes"
  on public.daily_notes for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own daily notes" on public.daily_notes;
create policy "Users can delete their own daily notes"
  on public.daily_notes for delete to authenticated using (auth.uid() = user_id);

-- tasks policies
drop policy if exists "Users can view their own tasks" on public.tasks;
create policy "Users can view their own tasks"
  on public.tasks for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own tasks" on public.tasks;
create policy "Users can insert their own tasks"
  on public.tasks for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own tasks" on public.tasks;
create policy "Users can update their own tasks"
  on public.tasks for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own tasks" on public.tasks;
create policy "Users can delete their own tasks"
  on public.tasks for delete to authenticated using (auth.uid() = user_id);

-- recurrence_rules policies
drop policy if exists "Users can view their own recurrence rules" on public.recurrence_rules;
create policy "Users can view their own recurrence rules"
  on public.recurrence_rules for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own recurrence rules" on public.recurrence_rules;
create policy "Users can insert their own recurrence rules"
  on public.recurrence_rules for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own recurrence rules" on public.recurrence_rules;
create policy "Users can update their own recurrence rules"
  on public.recurrence_rules for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own recurrence rules" on public.recurrence_rules;
create policy "Users can delete their own recurrence rules"
  on public.recurrence_rules for delete to authenticated using (auth.uid() = user_id);

-- daily_activities policies
drop policy if exists "Users can view their own daily activities" on public.daily_activities;
create policy "Users can view their own daily activities"
  on public.daily_activities for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own daily activities" on public.daily_activities;
create policy "Users can insert their own daily activities"
  on public.daily_activities for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own daily activities" on public.daily_activities;
create policy "Users can update their own daily activities"
  on public.daily_activities for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own daily activities" on public.daily_activities;
create policy "Users can delete their own daily activities"
  on public.daily_activities for delete to authenticated using (auth.uid() = user_id);

-- task_history policies
drop policy if exists "Users can view their own task history" on public.task_history;
create policy "Users can view their own task history"
  on public.task_history for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert their own task history" on public.task_history;
create policy "Users can insert their own task history"
  on public.task_history for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own task history" on public.task_history;
create policy "Users can update their own task history"
  on public.task_history for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own task history" on public.task_history;
create policy "Users can delete their own task history"
  on public.task_history for delete to authenticated using (auth.uid() = user_id);
