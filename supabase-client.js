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

  window.dispatchEvent(new Event("darkmuscle:supabase-ready"));
  console.info("[DARK MUSCLE] Supabase client initialized.");
})();
