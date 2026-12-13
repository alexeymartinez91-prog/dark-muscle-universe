-- DARK MUSCLE UNIVERSE · Supabase Data Core
-- Fase 11 · Esquema inicial seguro e idempotente.
-- Ejecutar en Supabase SQL Editor. No modifica ni borra datos locales.

create extension if not exists pgcrypto;

create table if not exists public.dm_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.dm_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  recorded_on date not null,
  weight numeric(6,2),
  waist numeric(6,2),
  chest numeric(6,2),
  arm numeric(6,2),
  legacy_id text,
  created_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

create table if not exists public.dm_routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  legacy_id text,
  name text not null default 'Mi rutina',
  goal text not null default '',
  days jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

create table if not exists public.dm_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  legacy_id text,
  performed_on date not null,
  title text not null default 'Entrenamiento',
  duration_minutes integer,
  workout_type text not null default '',
  notes text not null default '',
  routine_legacy_id text,
  planned_day_key text,
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb
);

create index if not exists dm_metrics_user_date_idx
  on public.dm_metrics(user_id, recorded_on desc);
create index if not exists dm_routines_user_created_idx
  on public.dm_routines(user_id, created_at desc);
create index if not exists dm_workouts_user_date_idx
  on public.dm_workouts(user_id, performed_on desc);
create index if not exists dm_workouts_user_routine_idx
  on public.dm_workouts(user_id, routine_legacy_id, planned_day_key);

alter table public.dm_profiles enable row level security;
alter table public.dm_metrics enable row level security;
alter table public.dm_routines enable row level security;
alter table public.dm_workouts enable row level security;

drop policy if exists "Users manage own profile" on public.dm_profiles;
create policy "Users manage own profile" on public.dm_profiles
  for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users manage own metrics" on public.dm_metrics;
create policy "Users manage own metrics" on public.dm_metrics
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own routines" on public.dm_routines;
create policy "Users manage own routines" on public.dm_routines
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own workouts" on public.dm_workouts;
create policy "Users manage own workouts" on public.dm_workouts
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.dm_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.dm_profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists dm_on_auth_user_created on auth.users;
create trigger dm_on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.dm_handle_new_user();

-- La función solo debe ejecutarse desde el trigger, no como RPC pública.
revoke all on function public.dm_handle_new_user() from public, anon, authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.dm_profiles, public.dm_metrics, public.dm_routines, public.dm_workouts
  to authenticated;

-- Nota: nunca expongas la service_role key en el navegador.
-- La app actual sigue funcionando con localStorage hasta completar la integración.
