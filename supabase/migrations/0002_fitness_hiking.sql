create table if not exists public.weight_logs (
  id text primary key, user_id uuid not null default auth.uid(), weight numeric not null, unit text not null, date bigint not null, updated_at bigint not null default 0
);
create table if not exists public.templates (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, exercises jsonb not null, created_at bigint not null, updated_at bigint not null default 0, last_used_at bigint
);
create table if not exists public.exercises (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, force text, level text, mechanic text, equipment text, primary_muscles jsonb not null, secondary_muscles jsonb not null, instructions jsonb not null, category text not null, exercise_type text not null, is_custom boolean not null default true, updated_at bigint not null default 0
);
create table if not exists public.workouts (
  id text primary key, user_id uuid not null default auth.uid(), name text, template_id text, started_at bigint not null, completed_at bigint, duration integer, exercises jsonb not null, notes text, calories integer, trimp numeric, peak_hr integer, hrv_rmssd numeric, rpe integer, updated_at bigint not null default 0
);
create table if not exists public.hikes (
  id text primary key, user_id uuid not null default auth.uid(), name text not null, started_at bigint not null, completed_at bigint, duration integer, total_distance numeric not null, elevation_gain numeric not null, elevation_loss numeric not null, max_altitude numeric, min_altitude numeric, average_speed numeric not null, average_pace numeric not null, peak_hr integer, average_heart_rate integer, calories integer, trimp numeric, hrv_rmssd numeric, notes text, updated_at bigint not null default 0
);
create table if not exists public.workout_samples (
  id text primary key, user_id uuid not null default auth.uid(), parent_id text not null, parent_kind text not null check (parent_kind in ('workout', 'hike')), kind text not null check (kind in ('hr', 'gps')), chunk_index integer not null, data jsonb not null check (jsonb_typeof(data) = 'array' and jsonb_array_length(data) <= 500), updated_at bigint not null default 0
);
create table if not exists public.personal_records (
  id text primary key, user_id uuid not null default auth.uid(), exercise_id text not null, type text not null, value numeric not null, date bigint not null, workout_id text not null, updated_at bigint not null default 0
);

alter table public.weight_logs enable row level security;
alter table public.templates enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.hikes enable row level security;
alter table public.workout_samples enable row level security;
alter table public.personal_records enable row level security;

create policy "own weight_logs" on public.weight_logs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own templates" on public.templates for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own exercises" on public.exercises for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workouts" on public.workouts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own hikes" on public.hikes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own workout_samples" on public.workout_samples for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own personal_records" on public.personal_records for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
