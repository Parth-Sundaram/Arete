-- ════════════════════════════════════════════════════════════════════════════
-- Arete — Supabase Migration (v2)
-- Paste this entire file into your Supabase SQL Editor and click Run.
-- Safe to re-run; uses IF NOT EXISTS / OR REPLACE throughout.
-- ════════════════════════════════════════════════════════════════════════════

-- ─── EXTENSIONS ─────────────────────────────────────────────────────────────
create extension if not exists "pgcrypto";  -- for gen_random_uuid()

-- ─── HELPER: auto-update updated_at ─────────────────────────────────────────
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─── PROFILES ───────────────────────────────────────────────────────────────
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,

  -- Recovery & Health
  sleep_target numeric default 8.0,
  water_target numeric default 12,
  weight_goal numeric default 175,

  -- Nutrition Targets
  calorie_target numeric default 2200,
  protein_target numeric default 160,
  carbs_target numeric default 220,
  fat_target numeric default 70,
  sugar_max numeric default 45,
  fiber_min numeric default 38,

  -- Habit Goals (renamed to match Settings UI)
  workout_sessions numeric default 5,
  cooking_sessions numeric default 6,
  focus_hours numeric default 6,

  -- Lifestyle Preferences
  screen_limit numeric default 2,
  weekly_budget numeric default 120,

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table profiles enable row level security;

drop policy if exists "Users manage own profile" on profiles;
create policy "Users manage own profile" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop trigger if exists profiles_updated_at on profiles;
create trigger profiles_updated_at
  before update on profiles
  for each row execute function set_updated_at();

-- Auto-create profile on signup (resilient: never blocks signup)
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  -- Don't block signup if profile insert fails for any reason
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ─── DAILY LOGS ─────────────────────────────────────────────────────────────
create table if not exists daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,

  -- Sleep
  sleep_hours numeric,
  sleep_hit boolean,

  -- Cooking ('Y' = cooked, 'N' = didn't, '-' = N/A)
  cooked text check (cooked in ('Y','N','-')),
  cook_minutes integer,

  -- Workout (null = rest day)
  workout_type text check (
    workout_type in ('Lift','Run','Bike','Swim','Walk','Yoga','HIIT','Sport','Other','rest')
  ),
  workout_minutes integer,
  workout_intensity integer check (workout_intensity between 1 and 5),

  -- Nutrition
  calories numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  sugar_g numeric,
  fiber_g numeric,
  water_cups numeric,

  -- Body & Lifestyle
  weight_lbs numeric,
  time_worked_hrs numeric,
  money_spent numeric,
  screen_time_hrs numeric,
  mood integer check (mood between 1 and 5),

  -- Score
  score integer,
  score_max integer default 8,

  -- Reflections
  notes_slipped text,
  notes_worked text,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  unique(user_id, date)
);

alter table daily_logs enable row level security;

drop policy if exists "Users manage own logs" on daily_logs;
create policy "Users manage own logs" on daily_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop trigger if exists daily_logs_updated_at on daily_logs;
create trigger daily_logs_updated_at
  before update on daily_logs
  for each row execute function set_updated_at();

-- (user_id, date) unique constraint already provides the index for hot queries.

-- ─── FOOD ENTRIES ────────────────────────────────────────────────────────────
create table if not exists food_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  daily_log_id uuid references daily_logs(id) on delete cascade,
  date date not null,
  food_name text not null,
  calories numeric default 0,
  protein_g numeric default 0,
  carbs_g numeric default 0,
  fat_g numeric default 0,
  sugar_g numeric default 0,
  fiber_g numeric default 0,
  serving_unit text,
  serving_quantity numeric default 1,
  grams_equivalent numeric,
  source text default 'open_food_facts',
  created_at timestamptz default now()
);

alter table food_entries enable row level security;

drop policy if exists "Users manage own food entries" on food_entries;
create policy "Users manage own food entries" on food_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists food_entries_user_date_idx
  on food_entries(user_id, date);

-- ─── WEEKLY REVIEWS ──────────────────────────────────────────────────────────
create table if not exists weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  sleep_hits integer,
  cooking_hits integer,
  workout_count integer,
  avg_calories numeric,
  avg_protein numeric,
  notes_slipped text,
  notes_worked text,
  one_change text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, week_start)
);

alter table weekly_reviews enable row level security;

drop policy if exists "Users manage own reviews" on weekly_reviews;
create policy "Users manage own reviews" on weekly_reviews
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop trigger if exists weekly_reviews_updated_at on weekly_reviews;
create trigger weekly_reviews_updated_at
  before update on weekly_reviews
  for each row execute function set_updated_at();

-- ════════════════════════════════════════════════════════════════════════════
-- Done. Verify with:
--   select table_name from information_schema.tables where table_schema = 'public';
-- Should show: profiles, daily_logs, food_entries, weekly_reviews
-- ════════════════════════════════════════════════════════════════════════════
