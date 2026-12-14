/* DARK MUSCLE UNIVERSE · System diagnostics
   Read-only checks. Never modifies user records. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let running = false;

  function card(label, title, state, detail, tone="ok") {
    return '<article class="panel diagnostic-card"><span class="eyebrow">'+label+'</span><h3>'+title+'</h3><div class="diagnostic-state '+tone+'">'+state+'</div><p>'+detail+'</p></article>';
  }

  async function runDiagnostics() {
    if (running) return;
    running = true;
    const button = $("dmDiagnosticsRefresh");
    if (button) { button.disabled = true; button.textContent = "ANALIZANDO..."; }
    const checks = [];
    try {
      const online = navigator.onLine;
      checks.push({title:"Conexión",tone:online?"ok":"warn",state:online?"Online":"Offline",detail:online?"El navegador tiene conexión de red.":"Sin conexión. La app puede seguir usando datos locales y la cola offline."});

      let userId = null, authState = "No disponible", cloudDetail = "No se pudo comprobar el cliente Supabase.", cloudTone = "warn";
      if (window.dmSupabase) {
        try {
          const sessionResult = await window.dmSupabase.auth.getSession();
          if (sessionResult.error) throw sessionResult.error;
          userId = sessionResult.data.session?.user?.id || null;
          authState = userId ? "Sesión activa" : "Sin sesión";
          if (!online) {
            cloudDetail = "Cliente cargado; la comprobación remota requiere conexión.";
            cloudTone = "warn";
          } else if (!userId) {
            cloudDetail = "No hay una sesión autenticada en este navegador.";
            cloudTone = "warn";
          } else {
            const probe = await window.dmSupabase.from("dm_profiles").select("id").eq("id", userId).maybeSingle();
            if (probe.error) throw probe.error;
            cloudDetail = "Conexión con Supabase y consulta protegida completadas correctamente.";
            cloudTone = "ok";
          }
        } catch (error) {
          authState = "Error de conexión";
          cloudDetail = "No se pudo completar la comprobación: "+(error?.message || "error desconocido");
          cloudTone = "bad";
        }
      }
      checks.push({title:"Supabase",tone:cloudTone,state:authState,detail:cloudDetail});

      let swState = "No disponible", swDetail = "Este navegador no ofrece Service Worker.", swTone = "warn";
      let cacheNames = [];
      if ("serviceWorker" in navigator) {
        try {
          const registration = await navigator.serviceWorker.getRegistration();
          swState = registration?.active?.state || "No registrado";
          swDetail = registration?.active ? "Service Worker activo y controlando la aplicación." : "No se ha encontrado un Service Worker activo.";
          swTone = registration?.active?.state === "activated" ? "ok" : "warn";
        } catch (error) {
          swDetail = "Error al consultar el Service Worker: "+(error?.message || "desconocido");
          swTone = "bad";
        }
      }
      try { cacheNames = await caches.keys(); } catch {}
      const appCaches = cacheNames.filter(name => name.startsWith("dark-muscle-shell-"));
      checks.push({title:"Service Worker",tone:swTone,state:swState,detail:swDetail});

      let queue = [];
      try { queue = window.dmGetSyncQueue?.() || []; } catch {}
      const userQueue = userId ? queue.filter(item => item.userId === userId) : queue;
      const queueTone = userQueue.length ? "warn" : "ok";
      checks.push({title:"Cola de sincronización",tone:queueTone,state:userQueue.length ? userQueue.length+" pendiente(s)" : "Sin pendientes",detail:userId?"Cambios en cola para esta cuenta: "+userQueue.length+".":"Elementos en cola en este dispositivo: "+userQueue.length+"."});

      let localDetail = "No se ha podido leer el almacenamiento local.";
      let localTone = "warn";
      try {
        const saved = JSON.parse(localStorage.getItem("darkMuscleUniverse_v1") || "{}");
        const belongs = list => (Array.isArray(list)?list:[]).filter(item => !userId || item.userId === userId).length;
        localDetail = belongs(saved.workouts)+" entrenamientos · "+belongs(saved.routines)+" rutinas · "+belongs(saved.metrics)+" registros corporales guardados localmente.";
        localTone = "ok";
      } catch (error) {
        localDetail = "No se pudo leer el almacenamiento local: "+(error?.message || "error desconocido");
        localTone = "bad";
      }
      checks.push({title:"Datos locales",tone:localTone,state:"Almacenamiento consultado",detail:localDetail});

      const cacheState = appCaches.length ? appCaches.join(", ") : "Sin caché de aplicación";
      const cacheTone = appCaches.length === 1 ? "ok" : appCaches.length > 1 ? "warn" : "bad";
      checks.push({title:"Versión instalada",tone:cacheTone,state:cacheState,detail:"Cachés de DARK MUSCLE detectadas: "+appCaches.length+"."});

      $("dmDiagnosticsGrid").innerHTML =
        card("NETWORK","Conexión",checks[0].state,checks[0].detail,checks[0].tone)+
        card("CLOUD","Supabase",checks[1].state,checks[1].detail,checks[1].tone)+
        card("PWA","Service Worker",checks[2].state,checks[2].detail,checks[2].tone)+
        card("OFFLINE QUEUE","Cola de sincronización",checks[3].state,checks[3].detail,checks[3].tone)+
        card("LOCAL STORAGE","Datos de este dispositivo",checks[4].state,checks[4].detail,checks[4].tone)+
        card("APP SHELL","Caché instalada",checks[5].state,checks[5].detail,checks[5].tone);

      const bad = checks.filter(item=>item.tone==="bad").length;
      const warn = checks.filter(item=>item.tone==="warn").length;
      const summary = $("dmDiagnosticsSummary");
      summary.className = "diagnostics-summary "+(bad?"bad":warn?"warn":"ok");
      summary.innerHTML = '<span class="diagnostic-dot"></span><b>'+(bad?"Se han detectado errores":warn?"Revisión necesaria":"Sistema operativo")+'</b> · '+checks.length+" comprobaciones realizadas.";
      $("dmDiagnosticsUpdated").textContent = "Última comprobación: "+new Date().toLocaleString("es-ES")+". Este diagnóstico es de solo lectura y no modifica ni elimina tus datos.";
    } catch (error) {
      console.error("[DARK MUSCLE] Diagnostics error:",error);
      $("dmDiagnosticsSummary").className = "diagnostics-summary bad";
      $("dmDiagnosticsSummary").textContent = "No se pudo completar el diagnóstico. Revisa la consola del navegador.";
    } finally {
      running = false;
      if (button) { button.disabled = false; button.textContent = "ANALIZAR AHORA ↻"; }
    }
  }

  window.addEventListener("load", () => {
    $("dmDiagnosticsRefresh")?.addEventListener("click",runDiagnostics);
    document.querySelectorAll('[data-page="diagnostics"]').forEach(button => button.addEventListener("click", () => {
      const crumb = $("crumb");
      if (crumb) crumb.textContent = "DIAGNÓSTICO";
      runDiagnostics();
    }));
    window.addEventListener("online",runDiagnostics);
    window.addEventListener("offline",runDiagnostics);
    window.addEventListener("darkmuscle:queue-updated",runDiagnostics);
  });
})();
