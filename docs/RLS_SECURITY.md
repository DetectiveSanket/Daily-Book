# Row Level Security (RLS) & Storage Security — Personal Growth OS (V1)

## 1. Core Security Guarantees
- **RLS Enabled Everywhere**: Every table in `public` has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY`.
- **Zero Anonymous Access**:
  - All `public` table policies target `TO authenticated` only.
  - `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;` and `REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;` explicitly block the `anon` role at the PostgreSQL grant level.
- **Explicit Per-Operation Policies**: Every user-owned table defines separate `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies:
  - `profiles`: `auth.uid() = id`
  - `user_settings`, `daily_notes`, `tasks`, `recurrence_rules`, `daily_activities`, `task_history`, `domains`, `categories`, `learning_items`, `learning_journal_entries`, `learning_references`, `milestones`, `milestone_tasks`, `milestone_learning_items`, `inbox_items`, `reminders`, `attachments`: `auth.uid() = user_id` (`USING` on `SELECT`/`UPDATE`/`DELETE`, `WITH CHECK` on `INSERT`/`UPDATE`).

## 2. Private Supabase Storage Security
- Bucket: `personal-growth-private` (`public = false`, `file_size_limit = 26214400` / 25 MB, restricted MIME types: JPEG, PNG, WebP, GIF, PDF).
- Storage RLS policies on `storage.objects` restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to `authenticated` users where:
  ```sql
  bucket_id = 'personal-growth-private'
  and (storage.foldername(name))[1] = auth.uid()::text
  ```
- No public URLs are permitted; reads must use authenticated requests or short-lived signed URLs.

## 3. Server-Side Auth & Credential Hygiene
- `src/proxy.ts` and Server Components verify sessions using `supabase.auth.getClaims()` (and `getUser()` when full Auth metadata is needed).
- `SUPABASE_SERVICE_ROLE_KEY` is never exposed to client bundles or required in application code.

## 4. Security Verification Suite
- See [`supabase/tests/rls_and_constraints.sql`](../supabase/tests/rls_and_constraints.sql) for the transactional (`BEGIN; ... ROLLBACK;`) test script covering:
  - `anon` rejection on `public.daily_notes`
  - Cross-user `SELECT`, `UPDATE`, `DELETE`, and spoofed `INSERT` rejection between User A and User B
  - Uniqueness and `CHECK` constraint enforcement (`daily_notes_user_date_unique`, `daily_activities_task_date_uidx`, `daily_notes_day_rating_check`).
