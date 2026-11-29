-- Security & Integrity Verification Script for Personal Growth OS V1
-- Run against a local Supabase PostgreSQL instance (wrapped in ROLLBACK).
-- Note: Cannot be executed in this environment because local Docker/Supabase CLI is unavailable.

begin;

-- 1. Seed two isolated test users inside auth.users (rolled back at end)
insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'rls-test-a@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'rls-test-b@example.com')
on conflict (id) do nothing;

-- 2. Verify anonymous role cannot read private diary records
set local role anon;
do $$
declare
  v_count integer;
begin
  begin
    select count(*) into v_count from public.daily_notes;
    raise exception 'SECURITY FAILURE: anon role was able to query public.daily_notes';
  exception
    when insufficient_privilege then
      null; -- expected
  end;
end;
$$;

-- 3. Switch to User A (authenticated) and create records
set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
set local request.jwt.claim.role = 'authenticated';

insert into public.daily_notes (id, user_id, local_date, slogan, overall_summary, day_rating)
values (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  '11111111-1111-1111-1111-111111111111',
  '2026-11-29',
  'One clear step at a time.',
  'Focused morning work.',
  4
);

insert into public.tasks (id, user_id, title, original_scheduled_date, current_scheduled_date)
values (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  '11111111-1111-1111-1111-111111111111',
  'Ship database schema',
  '2026-11-29',
  '2026-11-29'
);

insert into public.daily_activities (
  id, user_id, daily_note_id, task_id, title, activity_kind, scheduled_date
)
values (
  'cccccccc-cccc-cccc-cccc-ccccccccccc1',
  '11111111-1111-1111-1111-111111111111',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  'Ship database schema',
  'planned',
  '2026-11-29'
);

insert into public.learning_items (id, user_id, title, priority, status)
values (
  'dddddddd-dddd-dddd-dddd-ddddddddddd1',
  '11111111-1111-1111-1111-111111111111',
  'PostgreSQL RLS internals',
  'high',
  'in_progress'
);

insert into public.attachments (
  id, user_id, owner_record_type, owner_record_id, storage_path, file_name, mime_type, size_bytes
)
values (
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1',
  '11111111-1111-1111-1111-111111111111',
  'daily_note',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
  '11111111-1111-1111-1111-111111111111/daily/2026-11-29/note.png',
  'note.png',
  'image/png',
  1024
);

-- 4. Verify uniqueness & CHECK constraints for User A
do $$
begin
  -- Duplicate daily_note for same user + local_date must fail
  begin
    insert into public.daily_notes (user_id, local_date)
    values ('11111111-1111-1111-1111-111111111111', '2026-11-29');
    raise exception 'CONSTRAINT FAILURE: duplicate daily_notes allowed';
  exception
    when unique_violation then null;
  end;

  -- Duplicate task carry-forward on same date must fail
  begin
    insert into public.daily_activities (
      user_id, daily_note_id, task_id, title, activity_kind, scheduled_date
    )
    values (
      '11111111-1111-1111-1111-111111111111',
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
      'Duplicate carry-forward',
      'planned',
      '2026-11-29'
    );
    raise exception 'CONSTRAINT FAILURE: duplicate task on same date allowed';
  exception
    when unique_violation then null;
  end;

  -- Invalid day_rating (> 5) must fail
  begin
    insert into public.daily_notes (user_id, local_date, day_rating)
    values ('11111111-1111-1111-1111-111111111111', '2026-11-30', 6);
    raise exception 'CONSTRAINT FAILURE: day_rating = 6 allowed';
  exception
    when check_violation then null;
  end;

  -- Invalid recurrence weekday (7) must fail
  begin
    insert into public.recurrence_rules (
      user_id, title, frequency, weekdays, start_date
    )
    values (
      '11111111-1111-1111-1111-111111111111',
      'Weekly review',
      'weekly',
      array[7]::smallint[],
      '2026-11-29'
    );
    raise exception 'CONSTRAINT FAILURE: weekday = 7 allowed';
  exception
    when check_violation then null;
  end;

  -- task_history immutability: INSERT allowed, UPDATE and DELETE must fail
  insert into public.task_history (
    id, user_id, task_id, event_type, new_status
  )
  values (
    'ffffffff-ffff-ffff-ffff-fffffffffff1',
    '11111111-1111-1111-1111-111111111111',
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
    'created',
    'pending'
  );

  begin
    update public.task_history
    set reason = 'tampered'
    where id = 'ffffffff-ffff-ffff-ffff-fffffffffff1';
    raise exception 'SECURITY FAILURE: User A was able to UPDATE task_history';
  exception
    when insufficient_privilege then null;
  end;

  begin
    delete from public.task_history
    where id = 'ffffffff-ffff-ffff-ffff-fffffffffff1';
    raise exception 'SECURITY FAILURE: User A was able to DELETE task_history';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

-- 5. Switch to User B (authenticated) and verify cross-user isolation
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

do $$
declare
  v_notes integer;
  v_tasks integer;
  v_learning integer;
  v_attachments integer;
  v_updated integer;
  v_deleted integer;
begin
  select count(*) into v_notes from public.daily_notes where user_id = '11111111-1111-1111-1111-111111111111';
  select count(*) into v_tasks from public.tasks where user_id = '11111111-1111-1111-1111-111111111111';
  select count(*) into v_learning from public.learning_items where user_id = '11111111-1111-1111-1111-111111111111';
  select count(*) into v_attachments from public.attachments where user_id = '11111111-1111-1111-1111-111111111111';

  if v_notes <> 0 or v_tasks <> 0 or v_learning <> 0 or v_attachments <> 0 then
    raise exception 'RLS FAILURE: User B could SELECT User A records';
  end if;

  update public.daily_notes set overall_summary = 'tampered' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1';
  get diagnostics v_updated = row_count;
  if v_updated <> 0 then
    raise exception 'RLS FAILURE: User B could UPDATE User A daily_note';
  end if;

  delete from public.tasks where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1';
  get diagnostics v_deleted = row_count;
  if v_deleted <> 0 then
    raise exception 'RLS FAILURE: User B could DELETE User A task';
  end if;

  -- User B cannot INSERT a record claiming User A's user_id
  begin
    insert into public.tasks (user_id, title, original_scheduled_date, current_scheduled_date)
    values ('11111111-1111-1111-1111-111111111111', 'Spoofed task', '2026-11-29', '2026-11-29');
    raise exception 'RLS FAILURE: User B could INSERT with User A user_id';
  exception
    when insufficient_privilege then null;
  end;

  -- User B cannot link their own milestone to User A's task_id (composite FK check)
  insert into public.milestones (id, user_id, title)
  values (
    '99999999-9999-9999-9999-999999999991',
    '22222222-2222-2222-2222-222222222222',
    'User B Milestone'
  );

  begin
    insert into public.milestone_tasks (user_id, milestone_id, task_id)
    values (
      '22222222-2222-2222-2222-222222222222',
      '99999999-9999-9999-9999-999999999991',
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1'
    );
    raise exception 'FK OWNERSHIP FAILURE: User B linked User A task into milestone_tasks';
  exception
    when foreign_key_violation then null;
  end;
end;
$$;

rollback;
