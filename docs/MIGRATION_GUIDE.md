# Migration Guide — Personal Growth OS (V1)

## 1. Migration Inventory (`supabase/migrations/`)

| Order | File | Scope | Status |
|---|---|---|---|
| 1 | `20261129000001_create_profiles.sql` | `set_updated_at()`, `profiles`, `handle_new_user()` trigger | Existing foundation |
| 2 | `20261129000002_user_settings_and_profile_rls.sql` | `profiles` DELETE policy, `user_settings`, signup settings trigger | Pending review / apply |
| 3 | `20261129000003_end_note_and_tasks.sql` | `daily_notes`, `tasks`, `recurrence_rules`, `daily_activities`, `task_history` + RLS | Pending review / apply |
| 4 | `20261129000004_learning_and_milestones.sql` | `domains`, `categories`, `learning_items`, `learning_journal_entries`, `learning_references`, `milestones`, `milestone_tasks`, `milestone_learning_items` + RLS | Pending review / apply |
| 5 | `20261129000005_inbox_reminders_attachments_and_storage.sql` | `inbox_items`, `reminders`, `attachments`, `personal-growth-private` bucket + Storage RLS, `anon` grant revocation | Pending review / apply |

## 2. Rules Before Applying
- **Never edit already-applied migrations**; always add a new timestamped file.
- **Check remote migration state first** (`npx supabase migration list`) to verify whether `20261129000001_create_profiles.sql` is already applied.
- If `profiles` was created manually or before CLI tracking, use `npx supabase migration repair --status applied 20261129000001` before pushing `000002`–`000005`.

## 3. Local Testing Workflow (Requires Docker + Supabase CLI)
```bash
npx supabase start
npx supabase db reset
psql "$SUPABASE_DB_URL" -f supabase/tests/rls_and_constraints.sql
```
*(Note: In the current development environment, local Docker daemon and Supabase CLI are not running/installed, so `db reset` and live `psql` execution must be run once Docker + Supabase CLI are available.)*

## 4. Applying to Remote Supabase (After Review & Approval)
```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

## 5. Regenerating TypeScript Database Types
After applying the migrations to your Supabase project, generate `src/types/database.types.ts`:
```bash
npx supabase gen types typescript --project-id <your-project-id> > src/types/database.types.ts
```
