/* DARK MUSCLE UNIVERSE · Backup & Restore Engine
   Versioned JSON backups. Same-account restore only; imports merge without overwriting. */
(() => {
  const STORE_KEY = "darkMuscleUniverse_v1";
  const $ = id => document.getElementById(id);
  let pendingBackup = null;

  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));

  function notify(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  async function getActiveUserId() {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const result = await window.dmSupabase.auth.getSession();
    if (result.error) throw result.error;
    const authId = result.data.session?.user?.id;
    const state = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    if (!authId || !state.currentUser || state.currentUser !== authId) {
      throw new Error("Inicia sesión con la cuenta propietaria de estos datos antes de continuar.");
    }
    return { userId: authId, state };
  }

  function accountRecords(state, userId) {
    const own = key => (Array.isArray(state[key]) ? state[key] : [])
      .filter(item => item && item.userId === userId);
    return {
      metrics: own("metrics"),
      workouts: own("workouts"),
      routines: own("routines")
    };
  }

  function downloadBackup() {
    (async () => {
      try {
        const { userId, state } = await getActiveUserId();
        const records = accountRecords(state, userId);
        const user = (state.users || []).find(item => item.id === userId) || {};
        const backup = {
          format: "DARK_MUSCLE_UNIVERSE_BACKUP",
          formatVersion: 1,
          createdAt: new Date().toISOString(),
          account: { id: userId, displayName: user.name || "", email: user.email || "" },
          data: records,
          notes: "Copia de datos de la cuenta. No incluye contraseña, tokens ni credenciales."
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const date = new Date().toISOString().slice(0, 10);
        link.href = url;
        link.download = "dark-muscle-backup-" + date + ".json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        const total = records.metrics.length + records.workouts.length + records.routines.length;
        notify("Copia JSON descargada · " + total + " registros incluidos.");
        $("dmBackupStatus").textContent = "Última copia creada: " + new Date().toLocaleString("es-ES") + ".";
      } catch (error) {
        notify(error?.message || "No se pudo crear la copia.");
      }
    })();
  }

  function validateBackup(input, userId) {
    if (!input || input.format !== "DARK_MUSCLE_UNIVERSE_BACKUP" || input.formatVersion !== 1) {
      throw new Error("El archivo no es una copia DARK MUSCLE compatible.");
    }
    if (!input.account || input.account.id !== userId) {
      throw new Error("Esta copia pertenece a otra cuenta. Inicia sesión con la cuenta original; no mezclaremos perfiles.");
    }
    if (!input.data || typeof input.data !== "object") throw new Error("La estructura de datos está incompleta.");
    const clean = {};
    for (const key of ["metrics", "workouts", "routines"]) {
      const list = input.data[key];
      if (!Array.isArray(list) || list.length > 10000) throw new Error("La sección " + key + " no es válida.");
      const seen = new Set();
      clean[key] = list.filter(item => {
        if (!item || typeof item !== "object" || !["string", "number"].includes(typeof item.id) ||
            item.userId !== userId || seen.has(String(item.id))) return false;
        seen.add(String(item.id));
        return true;
      });
      if (clean[key].length !== list.length) {
        throw new Error("La copia contiene registros duplicados o vinculados a otra cuenta (" + key + ").");
      }
    }
    return { ...input, data: clean };
  }

  function showPreview(backup) {
    const counts = {
      workouts: backup.data.workouts.length,
      routines: backup.data.routines.length,
      metrics: backup.data.metrics.length
    };
    $("dmRestorePreview").innerHTML =
      "<b>Copia válida · " + escapeHtml(new Date(backup.createdAt).toLocaleString("es-ES")) + "</b>" +
      "<span>" + counts.workouts + " entrenamientos · " + counts.routines + " rutinas · " +
      counts.metrics + " registros corporales</span>" +
      "<small>La restauración añadirá los registros que falten. Los existentes no se sobrescribirán.</small>";
    $("dmRestorePreview").classList.remove("hidden");
    $("dmRestoreConfirm").disabled = false;
  }

  async function inspectFile(file) {
    pendingBackup = null;
    $("dmRestoreConfirm").disabled = true;
    $("dmRestorePreview").classList.add("hidden");
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      notify("El archivo supera el límite de 10 MB.");
      return;
    }
    try {
      const { userId } = await getActiveUserId();
      const parsed = JSON.parse(await file.text());
      pendingBackup = validateBackup(parsed, userId);
      showPreview(pendingBackup);
    } catch (error) {
      notify(error?.message || "No se pudo validar el archivo JSON.");
    }
  }

  async function restoreBackup() {
    if (!pendingBackup) return;
    try {
      const { userId, state } = await getActiveUserId();
      const backup = validateBackup(pendingBackup, userId);
      let added = { workouts: 0, routines: 0, metrics: 0 };
      const newlyAdded = { workouts: [], routines: [], metrics: [] };
      for (const key of ["workouts", "routines", "metrics"]) {
        if (!Array.isArray(state[key])) state[key] = [];
        const existing = new Set(state[key].filter(item => item?.userId === userId).map(item => String(item.id)));
        for (const item of backup.data[key]) {
          if (!existing.has(String(item.id))) {
            state[key].push(item);
            existing.add(String(item.id));
            newlyAdded[key].push(item);
            added[key]++;
          }
        }
      }
      localStorage.setItem(STORE_KEY, JSON.stringify(state));

      // Queue only records newly merged from this backup. The queue performs
      // account-scoped upserts and retries automatically when connectivity returns.
      // Rebuild exact added sets from the merge result without altering stored state.
      const queued = { workouts: 0, routines: 0, metrics: 0 };
      let queueWarning = "";
      try {
        if (typeof window.dmQueueWorkout !== "function" ||
            typeof window.dmQueueRoutine !== "function" ||
            typeof window.dmQueueMetric !== "function") {
          throw new Error("El motor de sincronización no está disponible.");
        }
        for (const item of newlyAdded.workouts) { window.dmQueueWorkout(item); queued.workouts++; }
        for (const item of newlyAdded.routines) { window.dmQueueRoutine(item); queued.routines++; }
        for (const item of newlyAdded.metrics) { window.dmQueueMetric(item); queued.metrics++; }
        if (navigator.onLine && typeof window.dmFlushSyncQueue === "function") {
          await window.dmFlushSyncQueue();
        }
      } catch (syncError) {
        console.error("[DARK MUSCLE] Backup cloud sync pending:", syncError);
        queueWarning = " Los datos están guardados localmente, pero la sincronización cloud necesita atención: " +
          (syncError.message || "error de sincronización") + ".";
      }

      window.dispatchEvent(new Event("darkmuscle:data-updated"));
      const total = added.workouts + added.routines + added.metrics;
      const pendingForAccount = (window.dmGetSyncQueue?.() || []).filter(item => item.userId === userId).length;
      const cloudStatus = pendingForAccount === 0 && !queueWarning
        ? " Sincronización cloud completada o sin cambios pendientes."
        : " " + pendingForAccount + " operaciones pendientes de sincronizar.";
      $("dmRestorePreview").innerHTML =
        "<b>Restauración completada</b><span>" + added.workouts + " entrenamientos · " +
        added.routines + " rutinas · " + added.metrics + " registros añadidos.</span>" +
        "<small>Los registros existentes se conservaron sin cambios." + escapeHtml(cloudStatus + queueWarning) + "</small>";
      $("dmRestoreConfirm").disabled = true;
      pendingBackup = null;
      $("dmRestoreFile").value = "";
      $("dmBackupStatus").textContent = "Última restauración: " + new Date().toLocaleString("es-ES") + ".";
      notify(total ? "Restauración completada · " + total + " registros añadidos." : "La copia ya estaba contenida en tus datos; no había registros nuevos.");
    } catch (error) {
      notify(error?.message || "No se pudo restaurar la copia.");
    }
  }

  window.addEventListener("load", () => {
    $("dmBackupExport")?.addEventListener("click", downloadBackup);
    $("dmRestoreFile")?.addEventListener("change", event => inspectFile(event.target.files?.[0]));
    $("dmRestoreConfirm")?.addEventListener("click", restoreBackup);
  });
})();
