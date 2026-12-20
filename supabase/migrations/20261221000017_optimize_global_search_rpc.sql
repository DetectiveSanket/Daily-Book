-- Migration 000017: Single-round-trip Global Search RPC aligned with pg_trgm GIN indexes
--
-- Why this exists:
-- Migrations 000013 and 000014 created 8 concatenated expression `gin_trgm_ops` indexes
-- (`idx_tasks_search_trgm`, `idx_daily_activities_search_trgm`, `idx_daily_notes_search_trgm`,
-- `idx_learning_items_search_trgm`, `idx_learning_journal_search_trgm`,
-- `idx_tool_vault_items_search_trgm`, `idx_inbox_items_search_trgm`, `idx_milestones_search_trgm`).
-- Querying separate columns via PostgREST `.or('title.ilike...,description.ilike...')`
-- fired 8 HTTP requests per keystroke and could not use the concatenated expression GIN indexes.
--
-- `public.search_workspace_records` runs as `SECURITY INVOKER` (strictly enforcing RLS +
-- explicit `user_id = auth.uid()`) and predicates on the exact indexed expressions so
-- PostgreSQL uses the existing GIN trigram indexes in 1 single database round-trip.

create or replace function public.search_workspace_records(
  p_pattern text,
  p_module text default 'all',
  p_status text default null,
  p_date_from date default null,
  p_date_to date default null,
  p_slice_limit integer default 6,
  p_slice_offset integer default 0
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_like text;
  v_limit integer := greatest(1, least(coalesce(p_slice_limit, 6), 50));
  v_offset integer := greatest(0, coalesce(p_slice_offset, 0));
  v_from_ts timestamptz := case
    when p_date_from is not null then (p_date_from::text || 'T00:00:00.000Z')::timestamptz
    else null
  end;
  v_to_ts timestamptz := case
    when p_date_to is not null then (p_date_to::text || 'T23:59:59.999Z')::timestamptz
    else null
  end;

  v_tasks jsonb := '{"rows":[],"count":0}'::jsonb;
  v_activities jsonb := '{"rows":[],"count":0}'::jsonb;
  v_notes jsonb := '{"rows":[],"count":0}'::jsonb;
  v_learning_items jsonb := '{"rows":[],"count":0}'::jsonb;
  v_learning_journal jsonb := '{"rows":[],"count":0}'::jsonb;
  v_tool_vault jsonb := '{"rows":[],"count":0}'::jsonb;
  v_inbox jsonb := '{"rows":[],"count":0}'::jsonb;
  v_milestones jsonb := '{"rows":[],"count":0}'::jsonb;
begin
  if v_uid is null or p_pattern is null or char_length(trim(p_pattern)) = 0 then
    return jsonb_build_object(
      'tasks', v_tasks,
      'daily_activities', v_activities,
      'daily_notes', v_notes,
      'learning_items', v_learning_items,
      'learning_journal_entries', v_learning_journal,
      'tool_vault_items', v_tool_vault,
      'inbox_items', v_inbox,
      'milestones', v_milestones
    );
  end if;

  v_like := '%' || p_pattern || '%';

  -- 1. Tasks & Daily Activities
  if p_module = 'all' or p_module = 'tasks' then
    with matched as (
      select
        id,
        title,
        description,
        category,
        priority,
        status,
        current_scheduled_date,
        updated_at
      from public.tasks
      where user_id = v_uid
        and archived_at is null
        and (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(category, '')) ilike v_like escape '\'
        and (p_status is null or status::text = p_status)
        and (p_date_from is null or current_scheduled_date >= p_date_from)
        and (p_date_to is null or current_scheduled_date <= p_date_to)
    ),
    paged as (
      select *
      from matched
      order by current_scheduled_date desc, updated_at desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_tasks;

    with matched as (
      select
        id,
        task_id,
        title,
        notes,
        activity_kind,
        scheduled_date,
        priority,
        status,
        updated_at
      from public.daily_activities
      where user_id = v_uid
        and archived_at is null
        and (coalesce(title, '') || ' ' || coalesce(notes, '')) ilike v_like escape '\'
        and (p_status is null or status::text = p_status)
        and (p_date_from is null or scheduled_date >= p_date_from)
        and (p_date_to is null or scheduled_date <= p_date_to)
    ),
    paged as (
      select *
      from matched
      order by scheduled_date desc, updated_at desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_activities;
  end if;

  -- 2. END Notes (daily_notes)
  if p_module = 'all' or p_module = 'end_notes' then
    with matched as (
      select
        id,
        local_date,
        title,
        slogan,
        overall_summary,
        accomplishments_note,
        pending_note,
        went_well_note,
        challenges_note,
        learning_note,
        unplanned_note,
        tomorrow_note,
        mood,
        day_rating,
        lifecycle_status,
        updated_at
      from public.daily_notes
      where user_id = v_uid
        and archived_at is null
        and (
          coalesce(title, '') || ' ' ||
          coalesce(slogan, '') || ' ' ||
          coalesce(overall_summary, '') || ' ' ||
          coalesce(accomplishments_note, '') || ' ' ||
          coalesce(pending_note, '') || ' ' ||
          coalesce(went_well_note, '') || ' ' ||
          coalesce(challenges_note, '') || ' ' ||
          coalesce(learning_note, '') || ' ' ||
          coalesce(unplanned_note, '') || ' ' ||
          coalesce(tomorrow_note, '')
        ) ilike v_like escape '\'
        and (p_status is null or lifecycle_status::text = p_status)
        and (p_date_from is null or local_date >= p_date_from)
        and (p_date_to is null or local_date <= p_date_to)
    ),
    paged as (
      select *
      from matched
      order by local_date desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_notes;
  end if;

  -- 3. Learning (learning_items, learning_journal_entries, tool_vault_items)
  if p_module = 'all' or p_module = 'learning' then
    with matched as (
      select
        id,
        title,
        description,
        personal_notes,
        priority,
        status,
        target_date,
        start_date,
        updated_at
      from public.learning_items
      where user_id = v_uid
        and archived_at is null
        and (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(personal_notes, '')) ilike v_like escape '\'
        and (p_status is null or status::text = p_status)
        and (v_from_ts is null or updated_at >= v_from_ts)
        and (v_to_ts is null or updated_at <= v_to_ts)
    ),
    paged as (
      select *
      from matched
      order by updated_at desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_learning_items;

    if p_status is null then
      with matched as (
        select
          id,
          learning_item_id,
          entry_date,
          title,
          content,
          what_learned,
          what_understood,
          difficulties,
          key_concepts,
          practical_experiments,
          questions,
          next_steps,
          updated_at
        from public.learning_journal_entries
        where user_id = v_uid
          and archived_at is null
          and (
            coalesce(title, '') || ' ' ||
            coalesce(content, '') || ' ' ||
            coalesce(what_learned, '') || ' ' ||
            coalesce(what_understood, '') || ' ' ||
            coalesce(difficulties, '') || ' ' ||
            coalesce(key_concepts, '') || ' ' ||
            coalesce(practical_experiments, '') || ' ' ||
            coalesce(questions, '') || ' ' ||
            coalesce(next_steps, '')
          ) ilike v_like escape '\'
          and (p_date_from is null or entry_date >= p_date_from)
          and (p_date_to is null or entry_date <= p_date_to)
      ),
      paged as (
        select *
        from matched
        order by entry_date desc
        limit v_limit offset v_offset
      )
      select jsonb_build_object(
        'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
        'count', (select count(*)::integer from matched)
      )
      into v_learning_journal;

      if to_regclass('public.tool_vault_items') is not null then
        with matched as (
          select
            id,
            name,
            description,
            resource_kind,
            url,
            use_cases,
            discovered_from,
            try_status,
            updated_at
          from public.tool_vault_items
          where user_id = v_uid
            and archived_at is null
            and (
              coalesce(name, '') || ' ' ||
              coalesce(description, '') || ' ' ||
              coalesce(use_cases, '') || ' ' ||
              coalesce(discovered_from, '') || ' ' ||
              coalesce(url, '')
            ) ilike v_like escape '\'
            and (v_from_ts is null or updated_at >= v_from_ts)
            and (v_to_ts is null or updated_at <= v_to_ts)
        ),
        paged as (
          select *
          from matched
          order by updated_at desc
          limit v_limit offset v_offset
        )
        select jsonb_build_object(
          'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
          'count', (select count(*)::integer from matched)
        )
        into v_tool_vault;
      end if;
    end if;
  end if;

  -- 4. Inbox
  if p_module = 'all' or p_module = 'inbox' then
    with matched as (
      select
        id,
        title,
        content,
        suggested_type,
        priority,
        external_url,
        status,
        created_at,
        updated_at
      from public.inbox_items
      where user_id = v_uid
        and (
          case
            when p_status = 'archived' then status::text = 'archived'
            when p_status is not null then status::text = p_status and archived_at is null
            else archived_at is null
          end
        )
        and (coalesce(title, '') || ' ' || coalesce(content, '') || ' ' || coalesce(external_url, '')) ilike v_like escape '\'
        and (v_from_ts is null or created_at >= v_from_ts)
        and (v_to_ts is null or created_at <= v_to_ts)
    ),
    paged as (
      select *
      from matched
      order by created_at desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_inbox;
  end if;

  -- 5. Milestones
  if p_module = 'all' or p_module = 'milestones' then
    with matched as (
      select
        id,
        title,
        description,
        priority,
        status,
        target_date,
        progress_note,
        updated_at
      from public.milestones
      where user_id = v_uid
        and archived_at is null
        and (coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(progress_note, '')) ilike v_like escape '\'
        and (p_status is null or status::text = p_status)
        and (p_date_from is null or target_date >= p_date_from)
        and (p_date_to is null or target_date <= p_date_to)
    ),
    paged as (
      select *
      from matched
      order by updated_at desc
      limit v_limit offset v_offset
    )
    select jsonb_build_object(
      'rows', coalesce((select jsonb_agg(to_jsonb(paged)) from paged), '[]'::jsonb),
      'count', (select count(*)::integer from matched)
    )
    into v_milestones;
  end if;

  return jsonb_build_object(
    'tasks', v_tasks,
    'daily_activities', v_activities,
    'daily_notes', v_notes,
    'learning_items', v_learning_items,
    'learning_journal_entries', v_learning_journal,
    'tool_vault_items', v_tool_vault,
    'inbox_items', v_inbox,
    'milestones', v_milestones
  );
end;
$$;

revoke all on function public.search_workspace_records(text, text, text, date, date, integer, integer) from public, anon;
grant execute on function public.search_workspace_records(text, text, text, date, date, integer, integer) to authenticated;
