-- DARK MUSCLE UNIVERSE · Fase 11.3
-- Índices para que la migración local → Supabase sea repetible sin duplicar registros.
-- No borra ni modifica datos existentes.

create unique index if not exists dm_metrics_user_legacy_uidx
  on public.dm_metrics(user_id, legacy_id);

create unique index if not exists dm_routines_user_legacy_uidx
  on public.dm_routines(user_id, legacy_id);

create unique index if not exists dm_workouts_user_legacy_uidx
  on public.dm_workouts(user_id, legacy_id);
