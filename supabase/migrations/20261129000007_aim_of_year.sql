-- Migration 000007: Aim of the Year (year_blueprints, year_pillar_scores, year_goals, year_in_out_items)
-- Dynamic annual planning, life pillars, quarterly goals, ins/outs, and sealed time capsule.

-- 1. Year Blueprints (one per user per calendar year)
create table if not exists public.year_blueprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year integer not null,
  word_of_year text not null default '',
  north_star_mantra text not null default '',
  anti_goals text[] not null default '{}'::text[],
  time_capsule_letter text not null default '',
  time_capsule_sealed boolean not null default false,
  time_capsule_sealed_at date,
  created_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  updated_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  constraint year_blueprints_year_check check (year between 2000 and 2100),
  constraint year_blueprints_user_year_unique unique (user_id, year),
  constraint year_blueprints_id_user_id_unique unique (id, user_id)
);

create index if not exists year_blueprints_user_year_idx
  on public.year_blueprints (user_id, year desc);

drop trigger if exists set_year_blueprints_updated_at on public.year_blueprints;
create trigger set_year_blueprints_updated_at
  before update on public.year_blueprints
  for each row
  execute function public.set_updated_at();

-- 2. Year Pillar Scores (6 life pillars per blueprint)
create table if not exists public.year_pillar_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blueprint_id uuid not null,
  pillar text not null,
  current_score smallint not null default 5,
  target_score smallint not null default 8,
  created_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  updated_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  constraint year_pillar_scores_blueprint_owner_fkey
    foreign key (blueprint_id, user_id)
    references public.year_blueprints (id, user_id) on delete cascade,
  constraint year_pillar_scores_pillar_check check (
    pillar in (
      'Career & Craft',
      'Health & Energy',
      'Learning & Mind',
      'Wealth & Freedom',
      'Relationships',
      'Inner Peace'
    )
  ),
  constraint year_pillar_scores_current_check check (current_score between 1 and 10),
  constraint year_pillar_scores_target_check check (target_score between 1 and 10),
  constraint year_pillar_scores_blueprint_pillar_unique unique (blueprint_id, pillar)
);

drop trigger if exists set_year_pillar_scores_updated_at on public.year_pillar_scores;
create trigger set_year_pillar_scores_updated_at
  before update on public.year_pillar_scores
  for each row
  execute function public.set_updated_at();

-- 3. Year Goals & Agendas
create table if not exists public.year_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blueprint_id uuid not null,
  year integer not null,
  title text not null,
  why_it_matters text not null default '',
  tier text not null default 'target',
  pillar text not null,
  quarter text not null default 'Full Year',
  current_value integer not null default 0,
  target_value integer not null default 1,
  unit text not null default 'milestones',
  momentum text not null default 'on_track',
  pinned_to_today boolean not null default false,
  created_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  updated_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  constraint year_goals_blueprint_owner_fkey
    foreign key (blueprint_id, user_id)
    references public.year_blueprints (id, user_id) on delete cascade,
  constraint year_goals_year_check check (year between 2000 and 2100),
  constraint year_goals_title_not_empty check (char_length(trim(title)) > 0),
  constraint year_goals_tier_check check (tier in ('moonshot', 'target', 'agenda')),
  constraint year_goals_pillar_check check (
    pillar in (
      'Career & Craft',
      'Health & Energy',
      'Learning & Mind',
      'Wealth & Freedom',
      'Relationships',
      'Inner Peace'
    )
  ),
  constraint year_goals_quarter_check check (
    quarter in ('Full Year', 'Q1', 'Q2', 'Q3', 'Q4')
  ),
  constraint year_goals_current_value_check check (current_value >= 0),
  constraint year_goals_target_value_check check (target_value >= 1),
  constraint year_goals_unit_not_empty check (char_length(trim(unit)) > 0),
  constraint year_goals_momentum_check check (
    momentum in ('on_track', 'needs_push', 'at_risk', 'achieved')
  )
);

create index if not exists year_goals_user_blueprint_idx
  on public.year_goals (user_id, blueprint_id, quarter, created_at desc);

drop trigger if exists set_year_goals_updated_at on public.year_goals;
create trigger set_year_goals_updated_at
  before update on public.year_goals
  for each row
  execute function public.set_updated_at();

-- 4. Year Ins & Outs Items
create table if not exists public.year_in_out_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blueprint_id uuid not null,
  kind text not null,
  text text not null,
  active boolean not null default true,
  created_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  updated_at timestamptz not null default pg_catalog.timezone('utc', pg_catalog.now()),
  constraint year_in_out_items_blueprint_owner_fkey
    foreign key (blueprint_id, user_id)
    references public.year_blueprints (id, user_id) on delete cascade,
  constraint year_in_out_items_kind_check check (kind in ('in', 'out')),
  constraint year_in_out_items_text_not_empty check (char_length(trim(text)) > 0)
);

create index if not exists year_in_out_items_blueprint_idx
  on public.year_in_out_items (user_id, blueprint_id, created_at desc);

drop trigger if exists set_year_in_out_items_updated_at on public.year_in_out_items;
create trigger set_year_in_out_items_updated_at
  before update on public.year_in_out_items
  for each row
  execute function public.set_updated_at();

-- 5. Enable RLS & CRUD policies on all 4 tables
alter table public.year_blueprints enable row level security;
alter table public.year_pillar_scores enable row level security;
alter table public.year_goals enable row level security;
alter table public.year_in_out_items enable row level security;

-- year_blueprints
drop policy if exists "Users can view their own year blueprints" on public.year_blueprints;
create policy "Users can view their own year blueprints" on public.year_blueprints for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own year blueprints" on public.year_blueprints;
create policy "Users can insert their own year blueprints" on public.year_blueprints for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own year blueprints" on public.year_blueprints;
create policy "Users can update their own year blueprints" on public.year_blueprints for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own year blueprints" on public.year_blueprints;
create policy "Users can delete their own year blueprints" on public.year_blueprints for delete to authenticated using (auth.uid() = user_id);

-- year_pillar_scores
drop policy if exists "Users can view their own year pillar scores" on public.year_pillar_scores;
create policy "Users can view their own year pillar scores" on public.year_pillar_scores for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own year pillar scores" on public.year_pillar_scores;
create policy "Users can insert their own year pillar scores" on public.year_pillar_scores for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own year pillar scores" on public.year_pillar_scores;
create policy "Users can update their own year pillar scores" on public.year_pillar_scores for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own year pillar scores" on public.year_pillar_scores;
create policy "Users can delete their own year pillar scores" on public.year_pillar_scores for delete to authenticated using (auth.uid() = user_id);

-- year_goals
drop policy if exists "Users can view their own year goals" on public.year_goals;
create policy "Users can view their own year goals" on public.year_goals for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own year goals" on public.year_goals;
create policy "Users can insert their own year goals" on public.year_goals for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own year goals" on public.year_goals;
create policy "Users can update their own year goals" on public.year_goals for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own year goals" on public.year_goals;
create policy "Users can delete their own year goals" on public.year_goals for delete to authenticated using (auth.uid() = user_id);

-- year_in_out_items
drop policy if exists "Users can view their own year in/out items" on public.year_in_out_items;
create policy "Users can view their own year in/out items" on public.year_in_out_items for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert their own year in/out items" on public.year_in_out_items;
create policy "Users can insert their own year in/out items" on public.year_in_out_items for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update their own year in/out items" on public.year_in_out_items;
create policy "Users can update their own year in/out items" on public.year_in_out_items for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users can delete their own year in/out items" on public.year_in_out_items;
create policy "Users can delete their own year in/out items" on public.year_in_out_items for delete to authenticated using (auth.uid() = user_id);

-- 6. Grants hardening
revoke all on public.year_blueprints, public.year_pillar_scores, public.year_goals, public.year_in_out_items from anon;
grant select, insert, update, delete on public.year_blueprints, public.year_pillar_scores, public.year_goals, public.year_in_out_items to authenticated;
