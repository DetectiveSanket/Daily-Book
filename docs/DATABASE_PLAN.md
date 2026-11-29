# Database Plan — Personal Growth OS

## 1. Initial Foundation (Implemented)

The initial migration [`supabase/migrations/20261129000001_create_profiles.sql`](../supabase/migrations/20261129000001_create_profiles.sql) establishes:

- `public.profiles`:
  - `id` (`uuid`, PK, FK → `auth.users(id) on delete cascade`)
  - `display_name` (`text`)
  - `timezone` (`text`, not null, default `'Asia/Kolkata'`)
  - `avatar_url` (`text`)
  - `created_at` (`timestamptz`, default `timezone('utc', now())`)
  - `updated_at` (`timestamptz`, auto-updated via `public.set_updated_at()` trigger)
- **Row Level Security:** Enabled on `public.profiles` with `SELECT`, `INSERT`, and `UPDATE` policies restricted to `auth.uid() = id`.
- **Automatic Profile Initialization:** `public.handle_new_user()` (`SECURITY DEFINER`, `set search_path = ''`) runs `AFTER INSERT ON auth.users` and safely inserts a profile row with `ON CONFLICT (id) DO NOTHING`.

## 2. How Future Schema Changes Will Be Introduced

1. Author a new timestamped SQL migration in `supabase/migrations/` (never edit applied migrations).
2. Enable RLS and define ownership policies (`auth.uid() = user_id`) in the same migration that creates any user-owned table.
3. Apply the migration to your Supabase project (`npx supabase db push` or via Supabase SQL Editor).
4. Regenerate TypeScript types into `src/types/database.types.ts` using the Supabase CLI:
   ```bash
   npx supabase gen types typescript --project-id <your-project-id> > src/types/database.types.ts
   ```
   Do not manually invent generated schema types.

## 3. Core Data & Business Rules

All future tables must preserve these domain rules:

1. **One primary DailyNote per user per local calendar date:**
   - Enforce `UNIQUE (user_id, local_date)`.
   - Use PostgreSQL `date` for `local_date` and `timestamptz` for all instant timestamps.
   - Use the user's configurable timezone, initially defaulting to `Asia/Kolkata`.
2. **Planned vs. Actual End-of-Day activities:**
   - A `DailyNote` represents the user's diary entry for a specific local calendar date.
   - It must support both **planned** activities (`Today's Plan`) and **unplanned / actual** end-of-day activities (`End of Day`).
   - Planned activities and actual end-of-day activities remain conceptually distinct yet connected.
3. **Activity & Task lifecycle:**
   - Activities/occurrences support statuses: `pending`, `in_progress`, `completed`, `postponed` (plus `blocked` / `cancelled` per `project.md`).
   - Status and priority (`low`, `medium`, `high`) are independent.
4. **Postponement & Carry-Forward History:**
   - Postponement must preserve the original scheduled date and record every reschedule/carry-forward event in `TaskHistory` (`from_date`, `to_date`, `timestamp`, `reason`) rather than overwriting or duplicating the canonical `Task`.
5. **Private by default:**
   - Every table below includes `user_id uuid not null references auth.users(id) on delete cascade` with RLS enabled.
   - Private diary content and `Attachment` records (and their Supabase Storage buckets) must never be publicly readable by default.

## 4. Planned Entities (Next Stages)

| Entity | Purpose | Key Fields & Relationships |
|---|---|---|
| **DailyNote** | Primary diary entry for one user-local calendar date | `id`, `user_id`, `local_date` (`date`), `timezone`, `slogan`, `overall_summary`, `reflection_json` / structured prompts, `day_rating`, `mood`, `lifecycle_status` (`draft`, `in_progress`, `reviewed`), `created_at`, `updated_at`. Unique `(user_id, local_date)`. |
| **Task** | Canonical task definition shared across dates | `id`, `user_id`, `title`, `description`, `priority`, `source` (`manual`, `inbox`, `recurring`, `milestone`), `original_scheduled_date` (`date`), `archived_at`, `created_at`, `updated_at`. |
| **DailyActivity** | Dated planned or actual/unplanned activity linked to a `DailyNote` and optional canonical `Task` | `id`, `user_id`, `daily_note_id` (FK → `DailyNote`), `task_id` (nullable FK → `Task`), `activity_kind` (`planned`, `unplanned`), `section_key` (`todays_plan`, `tomorrows_focus`, `carried_forward`, `end_of_day`, or custom), `scheduled_date` (`date`), `due_at` (`timestamptz`), `status` (`pending`, `in_progress`, `completed`, `postponed`, `blocked`, `cancelled`), `is_focus`, `carried_from_activity_id` (self-FK), `recurrence_rule_id` (FK), `occurrence_key` (idempotency), `completed_at` (`timestamptz`), `created_at`, `updated_at`. |
| **TaskHistory** | Append-only audit log of task/activity changes and postponements | `id`, `user_id`, `task_id` (FK → `Task`), `daily_activity_id` (FK → `DailyActivity`), `event_type` (`created`, `status_changed`, `priority_changed`, `rescheduled`, `carried_forward`, `postponed`, `completed`, `reopened`, `archived`), `from_date` (`date`), `to_date` (`date`), `previous_value`, `new_value`, `reason`, `created_at` (`timestamptz`). |
| **Domain** | Top-level learning subject area | `id`, `user_id`, `name`, `sort_order`, `archived_at`, `created_at`, `updated_at`. |
| **Category** | Nested learning category/subcategory within a `Domain` | `id`, `user_id`, `domain_id` (FK → `Domain`), `parent_category_id` (nullable self-FK), `name`, `sort_order`, `archived_at`, `created_at`, `updated_at`. |
| **LearningItem** | Canonical topic the user wants to learn or explore | `id`, `user_id`, `domain_id` (FK → `Domain`), `category_id` (nullable FK → `Category`), `title`, `description`, `priority`, `status` (`pending`, `in_progress`, `completed`, `on_hold`), `is_recommended` (`boolean`), `target_date` (`date`), `completed_at` (`timestamptz`), `archived_at`, `created_at`, `updated_at`. |
| **LearningJournalEntry** | Dated observation/note attached to a `LearningItem` | `id`, `user_id`, `learning_item_id` (FK → `LearningItem`), `entry_date` (`date`), `content`, `created_at`, `updated_at`. |
| **Milestone** | Larger personal or professional goal | `id`, `user_id`, `title`, `description`, `start_date` (`date`), `target_date` (`date`), `status` (`not_started`, `in_progress`, `completed`, `on_hold`, `cancelled`), `priority`, `progress_note`, `created_at`, `updated_at`. Joined via `milestone_tasks` and `milestone_learning_items`. |
| **InboxItem** | Frictionless quick-capture item before classification | `id`, `user_id`, `title`, `content`, `suggested_type` (`task`, `learning`, `note`, `reminder`), `status` (`new`, `processed`, `archived`), `converted_record_type`, `converted_record_id`, `created_at`, `processed_at`. |
| **Reminder** | Scheduled reminder rule for a task, daily note, or learning item | `id`, `user_id`, `related_record_type`, `related_record_id`, `reminder_type`, `scheduled_at` (`timestamptz`), `timezone`, `is_active`, `created_at`, `updated_at`. |
| **RecurrenceRule** | Schedule definition for recurring `Task` generation | `id`, `user_id`, `task_id` (FK → `Task`), `frequency` (`daily`, `weekly`, `monthly`, `yearly`, `custom`), `interval`, `weekdays`, `day_of_month`, `start_date` (`date`), `end_date` (`date`), `timezone`, `is_active`, `next_generation_at` (`timestamptz`). |
| **Attachment** | Private file/image metadata stored in private Supabase Storage | `id`, `user_id`, `owner_record_type`, `owner_record_id`, `storage_bucket`, `storage_path`, `mime_type`, `size_bytes`, `created_at`. |
| **UserSettings** | Extended personal preferences beyond `profiles` | `user_id` (PK/FK → `auth.users`), `week_starts_on`, `default_end_note_view`, `reminder_preferences` (`jsonb`), `updated_at`. |
