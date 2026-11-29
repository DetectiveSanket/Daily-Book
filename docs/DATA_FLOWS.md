# Data Flows & Scheduling Strategy — Personal Growth OS (V1)

## 1. END Note Data Flow (Idempotent Daily Entry)
1. User opens `/end-note` (or selects a calendar date) in their configured timezone (default `Asia/Kolkata`).
2. Server resolves `local_date` (`YYYY-MM-DD`) and executes an idempotent `INSERT ... ON CONFLICT (user_id, local_date) DO NOTHING` on `public.daily_notes`, then selects the row.
3. **Today's Plan (`activity_kind = 'planned'`)**:
   - Planned items link to `public.tasks` (`task_id`) and appear in `daily_activities` with `section_key = 'todays_plan'`, `'carried_forward'`, or `'tomorrows_focus'` (`is_focus = true`).
4. **End of Day (`activity_kind = 'unplanned'` or reflection)**:
   - Users can update reflection fields (`overall_summary`, `accomplishments_note`, `went_well_note`, `challenges_note`, `learning_note`, `mood`, `day_rating`, `lifecycle_status`).
   - Unplanned activities are inserted into `daily_activities` with `activity_kind = 'unplanned'` and `task_id = NULL`, without polluting `public.tasks`.
   - Closing/reviewing (`lifecycle_status = 'reviewed'`) records `reviewed_at` while remaining editable later.

## 2. Task Carry-Forward & Postponement Flow
1. User postpones/reschedules a pending activity from `from_date` to `to_date` with an optional `reason`:
   - Original `daily_activities` row on `from_date` is marked `status = 'postponed'` (never overwritten/deleted).
   - Canonical `tasks` row keeps `original_scheduled_date` unchanged, updates `current_scheduled_date = to_date`, and increments `postponement_count`.
   - Target `daily_notes` row for `to_date` is ensured idempotently.
   - New `daily_activities` row is created on `to_date` with `carried_from_activity_id`, `task_id`, `section_key = 'carried_forward'`, and `occurrence_key = 'carry:' || task_id || ':' || to_date`.
   - Unique partial index `(user_id, task_id, scheduled_date)` guarantees refreshing or re-running carry-forward never duplicates the same task on `to_date`.
   - `task_history` appends a `'postponed'` or `'carried_forward'` record with `from_date`, `to_date`, and `reason`.

## 3. Learning & Exploration Flow
1. **Quick Capture**: Creates a `learning_items` row with just `title` (`domain_id` and `category_id` nullable).
2. **Organization**: Assigns `domain_id` and nested `category_id`, `priority`, `status`, and `is_recommended` flag.
3. **Learning Journal & References**: Multiple dated entries go into `learning_journal_entries`; external URLs go into `learning_references`. Both remain readable even after `learning_items.status = 'completed'`.

## 4. Milestone Relationships Flow
- A `milestone` links to any number of `tasks` via `milestone_tasks` and any number of `learning_items` via `milestone_learning_items`.
- Progress metrics are computed by aggregating linked task completion counts and linked learning item statuses without duplicating underlying records.

## 5. Reminders Scheduling Mechanism (Separate from DB Storage)
- **Database Storage (`public.reminders` & `public.user_settings`)**: Stores reminder definitions, `scheduled_at` (`TIMESTAMPTZ`), `timezone`, `is_active`, `last_triggered_at`, and `acknowledged_at`.
- **Scheduling / Delivery Mechanism (Application Layer)**:
  - **In-app notifications**: Server queries `reminders` where `is_active = true` and `scheduled_at <= now()` and `acknowledged_at is null` when the user loads the workspace.
  - **Browser Notifications API**: Client checks due reminders and fires native browser notifications when permitted by the user.
  - **Optional Scheduled Trigger (Supabase Edge Function / Vercel Cron)**: If background email/push delivery is added later, a cron job evaluates `scheduled_at` + `timezone` and updates `last_triggered_at` idempotently.

## 6. Private Storage & Signed URL Flow
- Binary files (daily diary photos, learning attachments, personal documents) are uploaded directly to the private bucket `personal-growth-private` under `<user_id>/<owner_record_type>/<owner_record_id>/<filename>`.
- Metadata is saved in `public.attachments`.
- **Access**: Never use `getPublicUrl()`. Always generate short-lived signed URLs (`createSignedUrl(storage_path, 300)`) or authenticated downloads on the server after verifying `auth.uid() = user_id`.
