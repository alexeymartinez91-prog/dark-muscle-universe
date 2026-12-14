/* DARK MUSCLE UNIVERSE · Supabase public client configuration
   The publishable key is intended for browser use. Protect data with RLS.
   NEVER place a service_role or secret key in this file. */
(() => {
  const SUPABASE_URL = "https://ccvdyntyfgdkkjcslxfd.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_uiLwiZTFzu1-pe54X6c5eg__0P69PM2";

  if (!window.supabase?.createClient) {
    console.error("[DARK MUSCLE] Supabase JS SDK did not load.");
    window.dispatchEvent(new CustomEvent("darkmuscle:supabase-error", {
      detail: { message: "No se pudo cargar la librería de Supabase." }
    }));
    return;
  }

  window.dmSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    }
  );


  // Centralized routine sync helpers. Local storage remains the immediate backup.
  window.dmSyncRoutine = async routine => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const { data: sessionData, error: sessionError } = await window.dmSupabase.auth.getSession();
    if (sessionError) throw sessionError;
    const userId = sessionData.session?.user?.id;
    if (!userId || routine.userId !== userId) throw new Error("No hay una sesión válida para sincronizar esta rutina.");
    const result = await window.dmSupabase.from("dm_routines").upsert({
      user_id: userId,
      legacy_id: String(routine.id),
      name: routine.name || "Mi rutina",
      goal: routine.goal || "",
      days: routine.days || [],
      created_at: routine.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
      payload: routine
    }, { onConflict: "user_id,legacy_id" });
    if (result.error) throw result.error;
    return true;
  };

  window.dmDeleteRoutine = async (routineId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const result = await window.dmSupabase.from("dm_routines")
      .delete().eq("user_id", userId).eq("legacy_id", String(routineId));
    if (result.error) throw result.error;
    return true;
  };


  // Body metric sync helpers. Local storage remains the immediate backup.
  window.dmSyncMetric = async metric => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const { data: sessionData, error: sessionError } = await window.dmSupabase.auth.getSession();
    if (sessionError) throw sessionError;
    const userId = sessionData.session?.user?.id;
    if (!userId || metric.userId !== userId) throw new Error("No hay una sesión válida para sincronizar estas medidas.");
    const result = await window.dmSupabase.from("dm_metrics").upsert({
      user_id: userId,
      legacy_id: String(metric.id),
      recorded_on: metric.date,
      weight: metric.weight ?? null,
      waist: metric.waist ?? null,
      chest: metric.chest ?? null,
      arm: metric.arm ?? null,
      payload: metric
    }, { onConflict: "user_id,legacy_id" });
    if (result.error) throw result.error;
    return true;
  };

  window.dmDeleteMetric = async (metricId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const result = await window.dmSupabase.from("dm_metrics")
      .delete().eq("user_id", userId).eq("legacy_id", String(metricId));
    if (result.error) throw result.error;
    return true;
  };


  window.dmDeleteWorkout = async (workoutId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const result = await window.dmSupabase.from("dm_workouts")
      .delete().eq("user_id", userId).eq("legacy_id", String(workoutId));
    if (result.error) throw result.error;
    return true;
  };

  window.dispatchEvent(new Event("darkmuscle:supabase-ready"));
  console.info("[DARK MUSCLE] Supabase client initialized.");
})();
