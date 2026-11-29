-- Migration 000008: Year-End Harvest (Dec 31-only unlocked reflection fields on year_blueprints)

alter table public.year_blueprints
  add column if not exists year_end_achievement text not null default '',
  add column if not exists year_end_experience text not null default '',
  add column if not exists year_end_message text not null default '';
