-- Migration 000011: Quick Capture / Inbox Enhancements
-- Extends existing `public.inbox_items` and `public.attachments` for full Quick Capture support.

-- 1. Add optional priority and external_url to inbox_items
alter table public.inbox_items
  add column if not exists priority text,
  add column if not exists external_url text;

alter table public.inbox_items
  drop constraint if exists inbox_items_priority_check;
alter table public.inbox_items
  add constraint inbox_items_priority_check check (
    priority is null or priority in ('low', 'medium', 'high')
  );

alter table public.inbox_items
  drop constraint if exists inbox_items_external_url_check;
alter table public.inbox_items
  add constraint inbox_items_external_url_check check (
    external_url is null or external_url ~* '^https?://'
  );

-- 2. Expand suggested_type to cover all Quick Capture categories
alter table public.inbox_items
  drop constraint if exists inbox_items_suggested_type_check;
alter table public.inbox_items
  add constraint inbox_items_suggested_type_check check (
    suggested_type in ('task', 'idea', 'learning', 'link', 'note', 'reminder')
  );

-- 3. Expand converted_record_type to include daily_note
alter table public.inbox_items
  drop constraint if exists inbox_items_converted_type_check;
alter table public.inbox_items
  add constraint inbox_items_converted_type_check check (
    converted_record_type is null or
    converted_record_type in ('task', 'learning_item', 'daily_activity', 'daily_note', 'milestone')
  );

-- 4. Allow attachments to be owned by inbox_item records
alter table public.attachments
  drop constraint if exists attachments_owner_type_check;
alter table public.attachments
  add constraint attachments_owner_type_check check (
    owner_record_type in (
      'daily_note',
      'daily_activity',
      'learning_item',
      'learning_journal_entry',
      'milestone',
      'inbox_item'
    )
  );
