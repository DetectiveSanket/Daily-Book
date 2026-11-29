# Database Schema — Personal Growth OS (V1)

All V1 tables live in the `public` schema (linked to `auth.users(id)`), use `uuid` primary keys, `TIMESTAMPTZ` for instants, `DATE` for user-local calendar dates, and enforce Row Level Security (`auth.uid() = user_id` or `auth.uid() = id`). Default user timezone is `'Asia/Kolkata'` (configurable per user).

## 1. User Management

### `public.profiles` (`20261129000001_create_profiles.sql`)
- `id` (`uuid`, PK, FK → `auth.users(id) on delete cascade`)
- `display_name` (`text`, nullable)
- `timezone` (`text`, not null, default `'Asia/Kolkata'`, non-empty check)
- `avatar_url` (`text`, nullable)
- `created_at`, `updated_at` (`timestamptz`)

### `public.user_settings` (`20261129000002_user_settings_and_profile_rls.sql`)
- `user_id` (`uuid`, PK, FK → `auth.users(id) on delete cascade`)
- `week_starts_on` (`smallint`, default `1`, `0..6`)
- `default_end_note_view` (`text`, default `'plan'`, `'plan' | 'eod' | 'all'`)
- `daily_plan_reminder_enabled` (`boolean`, default `false`)
- `daily_plan_reminder_time` (`time`, nullable)
- `eod_reflection_reminder_enabled` (`boolean`, default `false`)
- `eod_reflection_reminder_time` (`time`, nullable)
- `browser_notifications_enabled` (`boolean`, default `false`)
- `created_at`, `updated_at` (`timestamptz`)

## 2. END Note & Task Management (`20261129000003_end_note_and_tasks.sql`)

### `public.daily_notes`
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK → `auth.users(id)`)
- `local_date` (`date`, not null) — **Unique `(user_id, local_date)`** enforces one primary daily note per user per local calendar date.
- `timezone` (`text`, default `'Asia/Kolkata'`)
- `title`, `slogan`, `overall_summary`, `accomplishments_note`, `pending_note`, `went_well_note`, `challenges_note`, `learning_note`, `unplanned_note`, `tomorrow_note` (`text`, nullable)
- `mood` (`text`, nullable: `'energized' | 'focused' | 'calm' | 'neutral' | 'tired' | 'stressed' | 'low'`)
- `day_rating` (`smallint`, nullable, `1..5`)
- `lifecycle_status` (`text`, default `'draft'`, `'draft' | 'in_progress' | 'reviewed'`)
- `reviewed_at`, `archived_at`, `created_at`, `updated_at` (`timestamptz`)

### `public.tasks`
- Canonical task commitments and scheduled work.
- `id` (`uuid`, PK), `user_id` (`uuid`, FK → `auth.users(id)`)
- `title` (`text`, not null), `description` (`text`), `category` (`text`)
- `priority` (`'low' | 'medium' | 'high'`, default `'medium'`)
- `status` (`'pending' | 'in_progress' | 'completed' | 'postponed' | 'blocked' | 'cancelled'`, default `'pending'`)
- `source` (`'manual' | 'inbox' | 'recurring' | 'milestone' | 'end_note'`, default `'manual'`)
- `original_scheduled_date` (`date`, not null) — preserved across postponements.
- `current_scheduled_date` (`date`, not null)
- `due_at`, `completed_at`, `archived_at`, `created_at`, `updated_at` (`timestamptz`)
- `postponement_count` (`integer`, default `0`, `>= 0`)

### `public.recurrence_rules`
- Schedule definitions decoupled from generated occurrences.
- `id` (`uuid`, PK), `user_id` (`uuid`, FK → `auth.users(id)`), `template_task_id` (`uuid`, nullable FK → `public.tasks(id)`)
- `title`, `description`, `category`, `priority`
- `frequency` (`'daily' | 'weekly' | 'monthly' | 'yearly'`), `interval_count` (`>= 1`), `weekdays` (`smallint[]`), `day_of_month` (`1..31`)
- `start_date` (`date`), `end_date` (`date`, `>= start_date`), `timezone` (`'Asia/Kolkata'`)
- `is_active` (`boolean`), `last_generated_date` (`date`), `next_generation_at` (`timestamptz`), `archived_at`, `created_at`, `updated_at`

### `public.daily_activities`
- Actual planned and unplanned activities for a day.
- `id` (`uuid`, PK), `user_id`, `daily_note_id` (FK → `daily_notes`), `task_id` (nullable FK → `tasks`), `recurrence_rule_id` (nullable FK → `recurrence_rules`), `carried_from_activity_id` (nullable self-FK)
- `title`, `notes`, `activity_kind` (`'planned' | 'unplanned'`), `section_key` (default `'todays_plan'`), `scheduled_date` (`date`), `priority`, `status`, `is_focus` (`boolean`), `sort_order` (`integer`), `occurrence_key` (`text`)
- `completed_at`, `archived_at`, `created_at`, `updated_at`
- **Unique partial indexes**:
  - `(user_id, occurrence_key)` where `occurrence_key is not null and archived_at is null` (prevents duplicate recurring/idempotent occurrences)
  - `(user_id, task_id, scheduled_date)` where `task_id is not null and archived_at is null` (prevents duplicate task carry-forward on the same date)

### `public.task_history`
- Audit log of postponements, carry-forwards, reschedules, and status/priority changes.
- `id` (`uuid`, PK), `user_id`, `task_id` (FK → `tasks`), `daily_activity_id` (nullable FK → `daily_activities`)
- `event_type` (`'created' | 'status_changed' | 'priority_changed' | 'rescheduled' | 'carried_forward' | 'postponed' | 'completed' | 'reopened' | 'archived'`)
- `from_date` (`date`), `to_date` (`date`), `previous_status`, `new_status`, `previous_priority`, `new_priority`, `reason`, `created_at`

## 3. Learning & Milestones (`20261129000004_learning_and_milestones.sql`)

- `public.domains`: Custom learning domains (`id`, `user_id`, `name`, `description`, `sort_order`, `archived_at`, unique `(user_id, lower(trim(name)))` for active domains).
- `public.categories`: Nested subcategories (`domain_id` FK → `domains`, `parent_category_id` self-FK with non-self check).
- `public.learning_items`: Learning backlog items (`domain_id`, `category_id` nullable for quick capture, `priority`, `status`: `'pending' | 'in_progress' | 'completed' | 'on_hold'`, `is_recommended`, `target_date`, `completed_at`, `archived_at`).
- `public.learning_journal_entries`: Multiple dated notes per `learning_item_id` (`entry_date`, `title`, `content`, `archived_at`).
- `public.learning_references`: External links (`learning_item_id`, `title`, `url` checked `^https?://`, `reference_type`, `notes`).
- `public.milestones`: Personal goals (`title`, `description`, `priority`, `status`, `start_date`, `target_date >= start_date`, `completed_at`, `progress_note`, `archived_at`).
- `public.milestone_tasks`: M:N join (`milestone_id`, `task_id`, unique `(milestone_id, task_id)`).
- `public.milestone_learning_items`: M:N join (`milestone_id`, `learning_item_id`, unique `(milestone_id, learning_item_id)`).

## 4. Supporting Features (`20261129000005_inbox_reminders_attachments_and_storage.sql`)

- `public.inbox_items`: Frictionless capture (`title`, `content`, `suggested_type`, `status`: `'new' | 'processed' | 'archived'`, `converted_record_type`, `converted_record_id`, `processed_at`, `archived_at`).
- `public.reminders`: Reminder rules (`reminder_type`: `'task' | 'daily_plan' | 'end_of_day' | 'learning' | 'custom'`, `related_record_type`, `related_record_id`, `title`, `message`, `scheduled_at`, `timezone`, `is_active`, `last_triggered_at`, `acknowledged_at`).
- `public.attachments`: Metadata pointing to private Supabase Storage (`owner_record_type`, `owner_record_id`, `storage_bucket` default `'personal-growth-private'`, `storage_path`, `file_name`, `mime_type`, `size_bytes` <= 25 MB, unique `(storage_bucket, storage_path)`).
