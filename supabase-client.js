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
    dmClearQueued("dm_routines",routine.id,userId);
    return true;
  };

  window.dmDeleteRoutine = async (routineId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const {data:sessionData,error:sessionError}=await window.dmSupabase.auth.getSession();
    if(sessionError)throw sessionError;
    const sessionUserId=sessionData.session?.user?.id;
    if(!sessionUserId||sessionUserId!==userId)throw new Error("La sesión no coincide con el propietario de esta rutina.");
    const result = await window.dmSupabase.from("dm_routines")
      .delete().eq("user_id", sessionUserId).eq("legacy_id", String(routineId));
    if (result.error) throw result.error;
    dmClearQueued("dm_routines",routineId,sessionUserId);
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
    dmClearQueued("dm_metrics",metric.id,userId);
    return true;
  };

  window.dmDeleteMetric = async (metricId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const {data:sessionData,error:sessionError}=await window.dmSupabase.auth.getSession();
    if(sessionError)throw sessionError;
    const sessionUserId=sessionData.session?.user?.id;
    if(!sessionUserId||sessionUserId!==userId)throw new Error("La sesión no coincide con el propietario de estas medidas.");
    const result = await window.dmSupabase.from("dm_metrics")
      .delete().eq("user_id", sessionUserId).eq("legacy_id", String(metricId));
    if (result.error) throw result.error;
    dmClearQueued("dm_metrics",metricId,sessionUserId);
    return true;
  };


  window.dmDeleteWorkout = async (workoutId, userId) => {
    if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
    const {data:sessionData,error:sessionError}=await window.dmSupabase.auth.getSession();
    if(sessionError)throw sessionError;
    const sessionUserId=sessionData.session?.user?.id;
    if(!sessionUserId||sessionUserId!==userId)throw new Error("La sesión no coincide con el propietario de este entrenamiento.");
    const result = await window.dmSupabase.from("dm_workouts")
      .delete().eq("user_id", sessionUserId).eq("legacy_id", String(workoutId));
    if (result.error) throw result.error;
    dmClearQueued("dm_workouts",workoutId,sessionUserId);
    return true;
  };


  // Persistent offline queue. Every operation is revalidated against the active
  // Supabase session before it can reach the database.
  const DM_QUEUE_KEY="dm_cloud_sync_queue_v1";
  const DM_ALLOWED_TABLES=new Set(["dm_workouts","dm_routines","dm_metrics"]);
  const dmReadQueue=()=>{try{const q=JSON.parse(localStorage.getItem(DM_QUEUE_KEY));return Array.isArray(q)?q:[];}catch{return [];}};
  const dmWriteQueue=q=>{localStorage.setItem(DM_QUEUE_KEY,JSON.stringify(q));window.dispatchEvent(new Event("darkmuscle:queue-updated"));};
  const dmQueueKey=(table,userId,id)=>[table,userId,String(id)].join(":");
  const dmClearQueued=(table,id,userId)=>{const key=dmQueueKey(table,userId,id);dmWriteQueue(dmReadQueue().filter(x=>x?.key!==key));};
  const dmValidateQueueInput=({table,operation="upsert",row=null,userId,legacyId})=>{
    if(!DM_ALLOWED_TABLES.has(table)||!["upsert","delete"].includes(operation)||typeof userId!=="string"||!userId.trim()||legacyId===undefined||legacyId===null||String(legacyId)==="")throw new Error("Operación de sincronización no válida.");
    if(operation==="upsert"&&(!row||typeof row!=="object"||Array.isArray(row)||row.user_id!==userId||String(row.legacy_id)!==String(legacyId)||(row.payload?.userId&&row.payload.userId!==userId)))throw new Error("El propietario o identificador del registro no coincide.");
  };
  const dmValidateQueuedItem=(item,sessionUserId)=>{
    if(!item||typeof item!=="object"||!DM_ALLOWED_TABLES.has(item.table)||!["upsert","delete"].includes(item.operation)||item.userId!==sessionUserId||item.legacyId===undefined||item.legacyId===null||String(item.legacyId)===""||item.key!==dmQueueKey(item.table,item.userId,item.legacyId))throw new Error("Operación pendiente inválida o no perteneciente a la sesión activa.");
    if(item.operation==="upsert"&&(!item.row||typeof item.row!=="object"||Array.isArray(item.row)||item.row.user_id!==sessionUserId||String(item.row.legacy_id)!==String(item.legacyId)||(item.row.payload?.userId&&item.row.payload.userId!==sessionUserId)))throw new Error("El registro pendiente no pertenece a la sesión activa.");
    return true;
  };
  window.dmClearSyncQueue=dmClearQueued;
  window.dmQueueSync=({table,operation="upsert",row=null,userId,legacyId})=>{
    dmValidateQueueInput({table,operation,row,userId,legacyId});
    const key=dmQueueKey(table,userId,legacyId),q=dmReadQueue(),item={key,table,operation,row:operation==="upsert"?row:null,userId,legacyId:String(legacyId),queuedAt:new Date().toISOString()};
    const i=q.findIndex(x=>x?.key===key);if(i>=0)q[i]=item;else q.push(item);dmWriteQueue(q);if(navigator.onLine)setTimeout(()=>window.dmFlushSyncQueue?.().catch(console.error),0);return q.length;
  };
  window.dmQueueRoutine=r=>window.dmQueueSync({table:"dm_routines",userId:r.userId,legacyId:r.id,row:{user_id:r.userId,legacy_id:String(r.id),name:r.name||"Mi rutina",goal:r.goal||"",days:r.days||[],created_at:r.createdAt||new Date().toISOString(),updated_at:new Date().toISOString(),payload:r}});
  window.dmQueueMetric=m=>window.dmQueueSync({table:"dm_metrics",userId:m.userId,legacyId:m.id,row:{user_id:m.userId,legacy_id:String(m.id),recorded_on:m.date,weight:m.weight??null,waist:m.waist??null,chest:m.chest??null,arm:m.arm??null,payload:m}});
  window.dmQueueWorkout=w=>window.dmQueueSync({table:"dm_workouts",userId:w.userId,legacyId:w.id,row:{user_id:w.userId,legacy_id:String(w.id),performed_on:w.date,title:w.name||"Entrenamiento",duration_minutes:w.duration??null,workout_type:w.type||"",notes:w.notes||"",routine_legacy_id:w.routineId?String(w.routineId):null,planned_day_key:w.plannedDayKey||null,exercises:w.exercises||[],payload:w}});
  window.dmQueueDelete=(table,id,userId)=>window.dmQueueSync({table,operation:"delete",userId,legacyId:id});
  window.dmGetSyncQueue=()=>dmReadQueue();
  window.dmFlushSyncQueue=async()=>{
    if(!navigator.onLine||!window.dmSupabase)return {synced:0,pending:dmReadQueue().length};
    const {data:s,error}=await window.dmSupabase.auth.getSession();if(error)throw error;
    const userId=s.session?.user?.id;if(!userId)return {synced:0,pending:dmReadQueue().length};
    if(window.__dmQueueFlushing)return {synced:0,pending:dmReadQueue().length};
    window.__dmQueueFlushing=true;let synced=0;
    try{
      const pendingForSession=dmReadQueue().filter(x=>x?.userId===userId);
      for(const item of pendingForSession){
        try{
          dmValidateQueuedItem(item,userId);
          const result=item.operation==="delete"
            ?await window.dmSupabase.from(item.table).delete().eq("user_id",userId).eq("legacy_id",String(item.legacyId))
            :await window.dmSupabase.from(item.table).upsert(item.row,{onConflict:"user_id,legacy_id"});
          if(result.error)throw result.error;
          const q=dmReadQueue(),same=q.find(x=>x?.key===item.key&&x.queuedAt===item.queuedAt);
          if(same){
            dmWriteQueue(q.filter(x=>!(x?.key===item.key&&x.queuedAt===item.queuedAt)));
            if(item.operation==="upsert"){
              const map={dm_workouts:"workouts",dm_routines:"routines",dm_metrics:"metrics"};
              try{const state=JSON.parse(localStorage.getItem("darkMuscleUniverse_v1"))||{};const entity=(state[map[item.table]]||[]).find(x=>String(x.id)===String(item.legacyId)&&x.userId===userId);if(entity){entity.cloudSynced=true;localStorage.setItem("darkMuscleUniverse_v1",JSON.stringify(state));}}catch{}
            }
          }
          synced++;
        }catch(error){console.warn("[DARK MUSCLE] Pending sync retained after validation/sync failure:",item?.table,item?.legacyId,error?.message||error);break;}
      }
    }finally{window.__dmQueueFlushing=false;window.dispatchEvent(new Event("darkmuscle:queue-updated"));}
    return {synced,pending:dmReadQueue().length};
  };
  const dmRenderQueueStatus=()=>{
    let el=document.getElementById("dmOfflineStatus");
    if(!el){el=document.createElement("div");el.id="dmOfflineStatus";el.style.cssText="position:fixed;z-index:9999;right:16px;bottom:16px;padding:9px 13px;border-radius:999px;background:#171717;color:#fff;border:1px solid #444;font:600 12px system-ui;box-shadow:0 4px 18px #0005;display:none";document.body.appendChild(el);}
    const count=dmReadQueue().length;
    if(!navigator.onLine){el.textContent="● SIN CONEXIÓN · DATOS LOCALES";el.style.display="block";el.style.borderColor="#d97706";}
    else if(count){el.textContent="↻ "+count+" CAMBIOS PENDIENTES";el.style.display="block";el.style.borderColor="#d97706";}
    else{el.textContent="✓ TODO SINCRONIZADO";el.style.display="block";el.style.borderColor="#16865b";setTimeout(()=>{if(el&&dmReadQueue().length===0&&navigator.onLine)el.style.display="none";},3500);}
  };
  window.addEventListener("online",()=>{dmRenderQueueStatus();window.dmFlushSyncQueue?.().catch(console.error);});
  window.addEventListener("offline",dmRenderQueueStatus);
  window.addEventListener("darkmuscle:queue-updated",dmRenderQueueStatus);
  window.addEventListener("darkmuscle:supabase-ready",()=>window.dmFlushSyncQueue?.().catch(console.error));
  setTimeout(()=>{dmRenderQueueStatus();window.dmFlushSyncQueue?.().catch(console.error);},1200);

  window.dispatchEvent(new Event("darkmuscle:supabase-ready"));
  console.info("[DARK MUSCLE] Supabase client initialized.");
})();
