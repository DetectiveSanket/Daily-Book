-- Migration 000015: Expand tasks and daily_activities status check constraints
-- to support 'not_started' and 'on_hold' statuses natively.

alter table public.tasks
  drop constraint if exists tasks_status_check;

alter table public.tasks
  add constraint tasks_status_check check (
    status in (
      'not_started',
      'pending',
      'in_progress',
      'on_hold',
      'completed',
      'postponed',
      'blocked',
      'cancelled'
    )
  );

alter table public.daily_activities
  drop constraint if exists daily_activities_status_check;

alter table public.daily_activities
  add constraint daily_activities_status_check check (
    status in (
      'not_started',
      'pending',
      'in_progress',
      'on_hold',
      'completed',
      'postponed',
      'blocked',
      'cancelled'
    )
  );
