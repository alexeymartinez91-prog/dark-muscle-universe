(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = "darkMuscleUniverse_v1";
  let data = loadData();
  let authMode = "login";
  let toastTimer;

  function loadData() {
    try { return JSON.parse(localStorage.getItem(STORE)) || { users: [], currentUser: null, metrics: [], workouts: [], routines: [] }; }
    catch { return { users: [], currentUser: null, metrics: [], workouts: [], routines: [] }; }
  }
  function save() { localStorage.setItem(STORE, JSON.stringify(data)); }
  function currentUser() { return data.users.find(u => u.id === data.currentUser); }
  function userData() {
    const id = data.currentUser;
    return {
      metrics: data.metrics.filter(x => x.userId === id).sort((a,b) => a.date.localeCompare(b.date)),
      workouts: data.workouts.filter(x => x.userId === id).sort((a,b) => b.date.localeCompare(a.date)),
      routines: data.routines.filter(x => x.userId === id)
    };
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  function dateToday() { return new Date().toISOString().slice(0,10); }
  function fmtDate(date) { return new Date(date + "T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"}); }
  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function notify(message) {
    $("toast").textContent = message; $("toast").classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>$("toast").classList.remove("show"),2600);
  }
  function setAuthMode(mode) {
    authMode = mode;
    $("authEyebrow").textContent = mode === "login" ? "WELCOME BACK" : "JOIN THE UNIVERSE";
    $("authTitle").innerHTML = mode === "login" ? "ENTRA EN<br>EL UNIVERSO." : "EMPIEZA TU<br>EVOLUCIÓN.";
    $("authSubtitle").textContent = mode === "login" ? "Accede a tu centro de control." : "Crea tu perfil de atleta.";
    $("nameField").classList.toggle("hidden", mode === "login");
    $("authSubmit").innerHTML = mode === "login" ? "INICIAR SESIÓN <span>↗</span>" : "CREAR CUENTA <span>↗</span>";
    $("authSwitch").innerHTML = mode === "login" ? '¿Aún no tienes cuenta? <button type="button" id="toggleAuth">Crear cuenta</button>' : '¿Ya tienes cuenta? <button type="button" id="toggleAuth">Iniciar sesión</button>';
    $("toggleAuth").addEventListener("click",()=>setAuthMode(authMode === "login" ? "register" : "login"));
    $("authError").textContent = "";
  }
  $("toggleAuth").addEventListener("click",()=>setAuthMode("register"));

  function getSupabase() {
    if (!window.dmSupabase) throw new Error("No se ha podido conectar con Supabase. Recarga la página e inténtalo de nuevo.");
    return window.dmSupabase;
  }

  async function migrateLegacyData(authUser, displayName) {
    const email = (authUser.email || "").toLowerCase();
    const legacyUser = data.users.find(u => (u.email || "").toLowerCase() === email);
    const legacyId = legacyUser?.id;
    const userId = authUser.id;
    const name = displayName || legacyUser?.name || authUser.user_metadata?.display_name || email.split("@")[0];

    const profileResult = await getSupabase().from("dm_profiles")
      .upsert({ id: userId, display_name: name }, { onConflict: "id" });
    if (profileResult.error) throw profileResult.error;

    if (legacyId) {
      const metrics = data.metrics.filter(x => x.userId === legacyId);
      const routines = data.routines.filter(x => x.userId === legacyId);
      const workouts = data.workouts.filter(x => x.userId === legacyId);

      if (metrics.length) {
        const rows = metrics.map(x => ({
          user_id: userId, legacy_id: String(x.id), recorded_on: x.date,
          weight: x.weight ?? null, waist: x.waist ?? null, chest: x.chest ?? null,
          arm: x.arm ?? null, payload: x
        }));
        const result = await getSupabase().from("dm_metrics")
          .upsert(rows, { onConflict: "user_id,legacy_id" }).select("legacy_id");
        if (result.error) throw result.error;
        if ((result.data || []).length !== rows.length) throw new Error("No se pudo verificar la migración de todas las medidas.");
      }

      if (routines.length) {
        const rows = routines.map(x => ({
          user_id: userId, legacy_id: String(x.id), name: x.name || "Mi rutina",
          goal: x.goal || "", days: x.days || [],
          created_at: x.createdAt || new Date().toISOString(),
          updated_at: new Date().toISOString(), payload: x
        }));
        const result = await getSupabase().from("dm_routines")
          .upsert(rows, { onConflict: "user_id,legacy_id" }).select("legacy_id");
        if (result.error) throw result.error;
        if ((result.data || []).length !== rows.length) throw new Error("No se pudo verificar la migración de todas las rutinas.");
      }

      if (workouts.length) {
        const rows = workouts.map(x => ({
          user_id: userId, legacy_id: String(x.id), performed_on: x.date,
          title: x.name || "Entrenamiento", duration_minutes: x.duration ?? null,
          workout_type: x.type || "", notes: x.notes || "",
          routine_legacy_id: x.routineId ? String(x.routineId) : null,
          planned_day_key: x.plannedDayKey || null, exercises: x.exercises || [],
          payload: x
        }));
        const result = await getSupabase().from("dm_workouts")
          .upsert(rows, { onConflict: "user_id,legacy_id" }).select("legacy_id");
        if (result.error) throw result.error;
        if ((result.data || []).length !== rows.length) throw new Error("No se pudo verificar la migración de todos los entrenamientos.");
      }

      // Solo remapea el almacenamiento local después de confirmar todas las escrituras remotas.
      for (const key of ["metrics", "routines", "workouts"]) {
        data[key].forEach(item => { if (item.userId === legacyId) item.userId = userId; });
      }
      data.users = data.users.filter(u => u.id !== legacyId);
    }

    // Descarga la copia cloud de las rutinas para recuperar cambios al iniciar sesión en otro dispositivo.
    const remoteRoutinesResult = await getSupabase().from("dm_routines").select("*").eq("user_id", userId);
    if (remoteRoutinesResult.error) throw remoteRoutinesResult.error;
    const remoteRoutines = (remoteRoutinesResult.data || []).filter(row => row.legacy_id).map(row => {
      const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
      return {
        ...payload,
        id: String(row.legacy_id),
        userId,
        name: row.name || payload.name || "Mi rutina",
        goal: row.goal || payload.goal || "",
        days: Array.isArray(row.days) ? row.days : (payload.days || []),
        createdAt: row.created_at || payload.createdAt || new Date().toISOString(),
        cloudSynced: true
      };
    });
    const remoteIds = new Set(remoteRoutines.map(r => r.id));
    data.routines = [
      ...data.routines.filter(r => r.userId !== userId || !remoteIds.has(String(r.id))),
      ...remoteRoutines
    ];
    // Descarga las medidas cloud para recuperar el historial en otros dispositivos.
    const remoteMetricsResult = await getSupabase().from("dm_metrics").select("*").eq("user_id", userId);
    if (remoteMetricsResult.error) throw remoteMetricsResult.error;
    const remoteMetrics = (remoteMetricsResult.data || []).filter(row => row.legacy_id).map(row => {
      const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
      return {
        ...payload,
        id: String(row.legacy_id),
        userId,
        date: row.recorded_on || payload.date || dateToday(),
        weight: row.weight ?? payload.weight ?? null,
        waist: row.waist ?? payload.waist ?? null,
        chest: row.chest ?? payload.chest ?? null,
        arm: row.arm ?? payload.arm ?? null,
        cloudSynced: true
      };
    });
    const remoteMetricIds = new Set(remoteMetrics.map(m => m.id));
    data.metrics = [
      ...data.metrics.filter(m => m.userId !== userId || !remoteMetricIds.has(String(m.id))),
      ...remoteMetrics
    ];
    // Descarga entrenamientos cloud para recuperar el historial en otros dispositivos.
    const remoteWorkoutsResult = await getSupabase().from("dm_workouts").select("*").eq("user_id", userId);
    if (remoteWorkoutsResult.error) throw remoteWorkoutsResult.error;
    const remoteWorkouts = (remoteWorkoutsResult.data || []).filter(row => row.legacy_id).map(row => {
      const payload = row.payload && typeof row.payload === "object" ? row.payload : {};
      return {
        ...payload,
        id: String(row.legacy_id),
        userId,
        name: row.title || payload.name || "Entrenamiento",
        date: row.performed_on || payload.date || dateToday(),
        duration: row.duration_minutes ?? payload.duration ?? null,
        type: row.workout_type || payload.type || "",
        notes: row.notes ?? payload.notes ?? "",
        routineId: row.routine_legacy_id ?? payload.routineId ?? null,
        plannedDayKey: row.planned_day_key ?? payload.plannedDayKey ?? null,
        exercises: Array.isArray(row.exercises) ? row.exercises : (payload.exercises || []),
        cloudSynced: true
      };
    });
    const remoteWorkoutIds = new Set(remoteWorkouts.map(w => w.id));
    data.workouts = [
      ...data.workouts.filter(w => w.userId !== userId || !remoteWorkoutIds.has(String(w.id))),
      ...remoteWorkouts
    ];

    let localUser = data.users.find(u => u.id === userId);
    if (!localUser) {
      localUser = { id: userId, name, email };
      data.users.push(localUser);
    } else {
      localUser.name = name;
      localUser.email = email;
      delete localUser.password;
    }
    data.currentUser = userId;
    save();
    return localUser;
  }

  // Si la nube falla temporalmente después de autenticar, permite entrar con la copia local.
  // La sesión sigue validada por Supabase Auth; RLS continúa protegiendo cualquier escritura remota.
  function useLocalCacheForAuthenticatedUser(authUser, displayName) {
    data.metrics = Array.isArray(data.metrics) ? data.metrics : [];
    data.routines = Array.isArray(data.routines) ? data.routines : [];
    data.workouts = Array.isArray(data.workouts) ? data.workouts : [];
    data.users = Array.isArray(data.users) ? data.users : [];

    const email = (authUser.email || "").toLowerCase();
    const cachedUser = data.users.find(u => u.id === authUser.id)
      || data.users.find(u => (u.email || "").toLowerCase() === email);
    const oldId = cachedUser?.id;
    const userId = authUser.id;
    if (oldId && oldId !== userId) {
      for (const key of ["metrics", "routines", "workouts"]) {
        data[key].forEach(item => { if (item.userId === oldId) item.userId = userId; });
      }
      data.users = data.users.filter(u => u.id !== oldId);
    }
    const user = { ...(cachedUser || {}), id: userId,
      name: displayName || cachedUser?.name || authUser.user_metadata?.display_name || email.split("@")[0],
      email };
    delete user.password;
    const existingIndex = data.users.findIndex(u => u.id === userId);
    if (existingIndex >= 0) data.users[existingIndex] = user;
    else data.users.push(user);
    data.currentUser = userId;
    save();
    return user;
  }

  async function restoreAuthenticatedUser(authUser, displayName) {
    try {
      await migrateLegacyData(authUser, displayName);
      return { cloud: true };
    } catch (error) {
      console.error("[DARK MUSCLE] Cloud restore unavailable; using local cache:", error);
      useLocalCacheForAuthenticatedUser(authUser, displayName);
      return { cloud: false, error };
    }
  }

  $("authForm").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("emailInput").value.trim().toLowerCase();
    const password = $("passwordInput").value;
    const name = $("nameInput").value.trim();
    const submit = $("authSubmit");
    submit.disabled = true;
    $("authError").textContent = "Conectando con DARK MUSCLE...";
    try {
      const supabase = getSupabase();
      if (authMode === "register") {
        if (!name) throw new Error("Escribe tu nombre.");
        const { data: result, error } = await supabase.auth.signUp({
          email, password, options: { data: { display_name: name } }
        });
        if (error) throw error;
        if (!result.session) {
          $("authError").textContent = "Cuenta creada. Revisa tu correo para confirmar la dirección y después inicia sesión. Tus datos locales siguen guardados.";
          return;
        }
        const restore = await restoreAuthenticatedUser(result.user, name);
        enterApp();
        if (!restore.cloud) notify("Sesión iniciada. La nube no está disponible; estás viendo la copia local de este dispositivo.");
      } else {
        const { data: result, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const restore = await restoreAuthenticatedUser(result.user);
        enterApp();
        if (!restore.cloud) notify("Sesión iniciada. La nube no está disponible; estás viendo la copia local de este dispositivo.");
      }
    } catch (error) {
      console.error("[DARK MUSCLE] Auth error:", error);
      $("authError").textContent = error.message || "No se pudo completar la operación. Inténtalo de nuevo.";
    } finally {
      submit.disabled = false;
    }
  });
  function enterApp() {
    $("authView").classList.add("hidden"); $("appView").classList.remove("hidden");
    const user=currentUser(); if (!user) return;
    $("topName").textContent=user.name.toUpperCase(); $("welcomeName").textContent=user.name.split(" ")[0].toUpperCase();
    $("avatar").textContent=user.name.trim().charAt(0).toUpperCase();
    $("todayDate").textContent=new Date().toLocaleDateString("es-ES",{weekday:"long",day:"2-digit",month:"long",year:"numeric"}).toUpperCase();
    if ($("workoutDate")) $("workoutDate").value=dateToday(); $("metricDate").value=dateToday();
    renderAll(); window.dispatchEvent(new Event("darkmuscle:data-updated")); showPage("overview");
  }
  $("logoutBtn").addEventListener("click", async () => {
    try { if (window.dmSupabase) await window.dmSupabase.auth.signOut(); }
    catch (error) { console.error("[DARK MUSCLE] Sign-out error:", error); }
    data.currentUser = null; save();
    $("appView").classList.add("hidden"); $("authView").classList.remove("hidden");
    $("passwordInput").value = "";
  });
  function showPage(page) {
    document.querySelectorAll(".page").forEach(el=>el.classList.toggle("active",el.id==="page-"+page));
    document.querySelectorAll(".nav-link[data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
    $("crumb").textContent=({overview:"RESUMEN",training:"ENTRENAMIENTOS",progress:"MI PROGRESO",routines:"RUTINAS",library:"BIBLIOTECA",analytics:"ANALYTICS",coach:"AI COACH",intelligent:"SISTEMA INTELIGENTE",adaptive:"ADAPTIVE ENGINE"})[page];
    $("sidebar").classList.remove("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.go)));
  $("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

  $("metricsForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const metric={id:uid(),userId:data.currentUser,date:$("metricDate").value,weight:num("metricWeight"),waist:num("metricWaist"),chest:num("metricChest"),arm:num("metricArm")};
    if (![metric.weight,metric.waist,metric.chest,metric.arm].some(v=>v!==null)) return notify("Introduce al menos una medida.");
    data.metrics.push(metric); save();
    const submit=e.target.querySelector('button[type="submit"]'); if(submit) submit.disabled=true;
    let cloudMessage=" · guardado localmente; pendiente de sincronización";
    try {
      if (!window.dmSyncMetric) throw new Error("Sincronización de medidas no disponible.");
      await window.dmSyncMetric(metric);
      const latest=loadData();
      const saved=latest.metrics.find(m=>String(m.id)===String(metric.id)&&m.userId===metric.userId);
      if(saved) saved.cloudSynced=true;
      localStorage.setItem(STORE,JSON.stringify(latest));
      data=latest;
      cloudMessage=" · sincronizado con Supabase";
    } catch(error) {
      console.error("[DARK MUSCLE] Metric sync error:",error);
      try { window.dmQueueMetric?.(metric); cloudMessage=" · guardado localmente; añadido a la cola de sincronización"; }
      catch(queueError) { cloudMessage=" · guardado localmente; no se pudo registrar en la cola"; }
    } finally {
      if(submit) submit.disabled=false;
    }
    e.target.reset(); $("metricDate").value=dateToday(); renderAll();
    notify("Registro corporal guardado"+cloudMessage+".");
  });
  if ($("workoutForm")) $("workoutForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const workout={id:uid(),userId:data.currentUser,name:$("workoutName").value.trim(),date:$("workoutDate").value,duration:num("workoutDuration"),notes:$("workoutNotes").value.trim()};
    if(!workout.name) return notify("Escribe un nombre para el entrenamiento.");
    data.workouts.push(workout); save();
    const submit=e.target.querySelector('button[type="submit"]'); if(submit) submit.disabled=true;
    let cloudMessage=" · guardado localmente; pendiente de sincronización";
    try {
      if(!window.dmSupabase) throw new Error("Supabase no está disponible.");
      const cloudRow={
        user_id:workout.userId,
        legacy_id:String(workout.id),
        performed_on:workout.date,
        title:workout.name,
        duration_minutes:workout.duration,
        workout_type:"",
        notes:workout.notes||"",
        routine_legacy_id:null,
        planned_day_key:null,
        exercises:[],
        payload:workout
      };
      const {error}=await window.dmSupabase.from("dm_workouts")
        .upsert(cloudRow,{onConflict:"user_id,legacy_id"});
      if(error) throw error;
      const latest=loadData();
      const saved=latest.workouts.find(x=>String(x.id)===String(workout.id)&&x.userId===workout.userId);
      if(saved) saved.cloudSynced=true;
      localStorage.setItem(STORE,JSON.stringify(latest));
      data=latest;
      window.dmClearSyncQueue?.("dm_workouts",workout.id,workout.userId);
      cloudMessage=" · sincronizado con Supabase";
    } catch(error) {
      console.error("[DARK MUSCLE] Basic workout sync error:",error);
      try {
        if(!window.dmQueueWorkout) throw new Error("Cola de sincronización no disponible.");
        window.dmQueueWorkout(workout);
        cloudMessage=" · guardado localmente; añadido a la cola de sincronización";
      } catch(queueError) {
        console.error("[DARK MUSCLE] Basic workout queue error:",queueError);
        cloudMessage=" · guardado localmente; no se pudo registrar en la cola";
      }
    } finally {
      if(submit) submit.disabled=false;
    }
    e.target.reset(); $("workoutDate").value=dateToday(); renderAll();
    notify("Entrenamiento registrado"+cloudMessage+".");
  });
  function num(id) { const v=$(id).value.trim(); return v===""?null:Number(v); }
  async function removeItem(type,id) {
    data=loadData();
    if (type === "routines") {
      const routine=data.routines.find(x=>String(x.id)===String(id)&&x.userId===data.currentUser);
      if (routine && window.dmDeleteRoutine) {
        try { await window.dmDeleteRoutine(id,data.currentUser); }
        catch(error) {
          console.error("[DARK MUSCLE] Routine delete sync error:",error);
          try { window.dmQueueDelete?.("dm_routines",id,data.currentUser); notify("Eliminado de este dispositivo; borrado remoto pendiente."); }
          catch(queueError) { notify("No se pudo registrar el borrado pendiente; conserva los datos y reintenta online."); return; }
        }
      }
    }
    if (type === "metrics") {
      const metric=data.metrics.find(x=>String(x.id)===String(id)&&x.userId===data.currentUser);
      if (metric && window.dmDeleteMetric) {
        try { await window.dmDeleteMetric(id,data.currentUser); }
        catch(error) {
          console.error("[DARK MUSCLE] Metric delete sync error:",error);
          try { window.dmQueueDelete?.("dm_metrics",id,data.currentUser); notify("Eliminado de este dispositivo; borrado remoto pendiente."); }
          catch(queueError) { notify("No se pudo registrar el borrado pendiente; conserva los datos y reintenta online."); return; }
        }
      }
    }
    if (type === "workouts") {
      const workout=data.workouts.find(x=>String(x.id)===String(id)&&x.userId===data.currentUser);
      if (workout && window.dmDeleteWorkout) {
        try { await window.dmDeleteWorkout(id,data.currentUser); }
        catch(error) {
          console.error("[DARK MUSCLE] Workout delete sync error:",error);
          try { window.dmQueueDelete?.("dm_workouts",id,data.currentUser); notify("Eliminado de este dispositivo; borrado remoto pendiente."); }
          catch(queueError) { notify("No se pudo registrar el borrado pendiente; conserva los datos y reintenta online."); return; }
        }
      }
    }
    data[type]=data[type].filter(x=>String(x.id)!==String(id)); save(); renderAll(); notify("Elemento eliminado.");
  }
  window.addEventListener("darkmuscle:data-updated",()=>{data=loadData();renderAll();});
  function renderAll() { renderOverview(); renderWorkouts(); renderMetrics(); renderRoutines(); }
  function renderOverview() {
    const d=userData(), latest=d.metrics[d.metrics.length-1], previous=d.metrics[d.metrics.length-2];
    $("statWeight").innerHTML=latest?.weight!==null && latest?.weight!==undefined ? latest.weight.toFixed(1)+' <small>kg</small>' : '— <small>kg</small>';
    $("statWaist").innerHTML=latest?.waist!==null && latest?.waist!==undefined ? latest.waist.toFixed(1)+' <small>cm</small>' : '— <small>cm</small>';
    $("statWorkouts").textContent=d.workouts.length;
    $("weightChange").textContent=latest?.weight!=null && previous?.weight!=null ? (latest.weight-previous.weight>0?"+":"")+(latest.weight-previous.weight).toFixed(1)+" kg desde el registro anterior" : "Último registro corporal";
    const days=new Set(d.workouts.map(w=>w.date)); let streak=0, cursor=new Date(); cursor.setHours(0,0,0,0);
    while(days.has(cursor.toISOString().slice(0,10))){streak++;cursor.setDate(cursor.getDate()-1);}
    $("statStreak").innerHTML=streak+' <small>días</small>';
    drawChart("weightChart",d.metrics);
  }
  function drawChart(target,metrics) {
    const el=$(target), points=metrics.filter(m=>m.weight!==null);
    if(points.length<2){el.innerHTML='<div class="empty-state">Añade al menos dos registros de peso<br>para visualizar tu evolución.</div>';return;}
    const vals=points.map(p=>p.weight), min=Math.min(...vals)-1, max=Math.max(...vals)+1, w=600,h=165,pad=28;
    const coords=vals.map((v,i)=>({x:pad+i*(w-2*pad)/(vals.length-1),y:h-pad-(v-min)/(max-min)*(h-2*pad)}));
    const path=coords.map((p,i)=>(i?"L":"M")+p.x+" "+p.y).join(" ");
    const area=path+" L "+coords[coords.length-1].x+" "+(h-pad)+" L "+coords[0].x+" "+(h-pad)+" Z";
    el.innerHTML='<svg class="chart-svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e32636" stop-opacity=".28"/><stop offset="1" stop-color="#e32636" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#chartFill)"/><path d="'+path+'" fill="none" stroke="#e32636" stroke-width="3" vector-effect="non-scaling-stroke"/>'+coords.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#e32636" stroke="#111" stroke-width="2"/>').join("")+'<text x="'+pad+'" y="'+(h-5)+'" class="chart-label">'+escapeHtml(fmtDate(points[0].date))+'</text><text x="'+(w-pad)+'" y="'+(h-5)+'" text-anchor="end" class="chart-label">'+escapeHtml(fmtDate(points[points.length-1].date))+'</text></svg>';
  }
  function renderWorkouts() {
    const d=userData(); $("workoutCount").textContent=d.workouts.length+" SESIONES";
    $("workoutList").innerHTML=d.workouts.length?d.workouts.map(w=>'<div class="history-item"><div class="history-date">'+new Date(w.date+"T12:00:00").getDate()+'<small>'+new Date(w.date+"T12:00:00").toLocaleDateString("es-ES",{month:"short"}).toUpperCase()+'</small></div><div class="history-detail"><b>'+escapeHtml(w.name)+'</b><div class="history-meta">'+fmtDate(w.date)+(w.duration?' · '+w.duration+' MIN':'')+'</div>'+(w.notes?'<p>'+escapeHtml(w.notes)+'</p>':'')+'</div><button class="delete-btn" data-remove="workouts" data-id="'+w.id+'" aria-label="Eliminar sesión">×</button></div>').join(""):'<div class="empty-state">Tus sesiones aparecerán aquí.</div>';
  }
  function renderMetrics() {
    const d=userData(); drawChart("progressChart",d.metrics);
    $("metricsTable").innerHTML=d.metrics.length?[...d.metrics].reverse().map(m=>'<tr><td>'+fmtDate(m.date)+'</td><td>'+(m.weight??"—")+'</td><td>'+(m.waist??"—")+'</td><td>'+(m.chest??"—")+'</td><td>'+(m.arm??"—")+'</td><td><button class="delete-btn" data-remove="metrics" data-id="'+m.id+'" aria-label="Eliminar registro">×</button></td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">Todavía no hay registros.</td></tr>';
  }
  function renderRoutines() {
    const d=userData(), list=$("routineList");
    if (!list) return;
    list.innerHTML=d.routines.length?d.routines.map(r=>{
      if (Array.isArray(r.days)) {
        const trainingDays=r.days.filter(day=>day.exercises&&day.exercises.length);
        const summary=trainingDays.map(day=>'<div class="saved-day"><b>'+escapeHtml(day.label)+'</b><span>'+day.exercises.length+' ejercicios</span><ul>'+day.exercises.map(ex=>'<li>'+escapeHtml(ex.name)+' · '+ex.sets+'×'+escapeHtml(ex.reps)+' · RIR '+escapeHtml(ex.rir)+' · '+ex.rest+'s descanso</li>').join("")+'</ul></div>').join("");
        return '<article class="routine-card advanced-routine-card"><div class="panel-heading"><div><p class="eyebrow">'+escapeHtml(r.goal||"TRAINING PLAN")+'</p><h3>'+escapeHtml(r.name)+'</h3></div><button class="delete-btn" data-remove="routines" data-id="'+r.id+'" aria-label="Eliminar rutina">×</button></div><p class="muscles">'+trainingDays.length+' días de entrenamiento · '+r.days.length+' días planificados</p><div class="saved-week">'+summary+'</div></article>';
      }
      return '<article class="routine-card"><div class="panel-heading"><div><p class="eyebrow">TRAINING SPLIT</p><h3>'+escapeHtml(r.name)+'</h3></div><button class="delete-btn" data-remove="routines" data-id="'+r.id+'" aria-label="Eliminar rutina">×</button></div><p class="muscles">'+escapeHtml(r.muscles)+'</p><pre>'+escapeHtml(r.exercises||"Sin ejercicios añadidos todavía.")+'</pre></article>';
    }).join(""):'<div class="empty-state panel">Todavía no has creado ningún plan semanal.</div>';
    const total=$("routineTotal"); if(total) total.textContent=d.routines.length+" PROGRAMAS";
  }
  document.addEventListener("click",e=>{const btn=e.target.closest("[data-remove]");if(btn)removeItem(btn.dataset.remove,btn.dataset.id);});
  async function restoreSupabaseSession() {
    try {
      const { data: result, error } = await getSupabase().auth.getSession();
      if (error) throw error;
      if (result.session?.user) {
        const restore = await restoreAuthenticatedUser(result.session.user);
        enterApp();
        if (!restore.cloud) notify("Sin conexión con la nube. Se ha abierto la copia local de este dispositivo.");
      } else {
        data.currentUser = null;
        save();
        $("appView").classList.add("hidden");
        $("authView").classList.remove("hidden");
      }
    } catch (error) {
      console.error("[DARK MUSCLE] Session restore error:", error);
      $("authError").textContent = "No se pudo restaurar la sesión. Comprueba tu conexión e inicia sesión de nuevo. Tus datos locales siguen guardados.";
      $("appView").classList.add("hidden");
      $("authView").classList.remove("hidden");
    }
  }
  restoreSupabaseSession();
})();