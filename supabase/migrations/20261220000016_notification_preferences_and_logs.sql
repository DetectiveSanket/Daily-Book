-- Migration 000016 (Optional): Extend user_settings with midday & email digest columns
-- Runtime already persists full notification preferences in Supabase Auth user_metadata
-- and syncs base columns in public.user_settings, so the app works even before applying this migration.

alter table public.user_settings
  add column if not exists email_notifications_enabled boolean not null default true,
  add column if not exists midday_reminder_enabled boolean not null default true,
  add column if not exists midday_reminder_time time default '17:00:00';
