(() => {
  const $ = id => document.getElementById(id);
  const STORE = "darkMuscleUniverse_v1";
  const today = () => new Date().toISOString().slice(0,10);
  const safe = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const write = d => localStorage.setItem(STORE,JSON.stringify(d));
  const form = $("smartWorkoutForm");
  if (!form) return;
  $("smartWorkoutDate").value = today();
  let selectedPlan = null;
  let selectedDay = null;
  let exerciseCount = 0;
  const routineSelect=$("executionRoutineSelect"), daySelect=$("executionDaySelect");
  const parseTarget = value => {
    const nums=String(value??"").match(/\d+(?:\.\d+)?/g);
    return nums?.length ? Number(nums[0]) : 0;
  };
  function addSet(container, target={}) {
    const n = container.querySelectorAll("tbody tr").length + 1;
    const row = document.createElement("tr");
    row.innerHTML = '<td class="set-number">'+n+'</td><td><input aria-label="Repeticiones" type="number" min="1" max="300" value="'+(target.reps||"")+'" required></td><td><input aria-label="Peso en kilos" type="number" min="0" max="1000" step="0.5" placeholder="60" required></td><td><input aria-label="RIR" type="number" min="0" max="10" step="1" value="'+(target.rir??"")+'"></td><td><button type="button" class="delete-btn remove-set" aria-label="Eliminar serie">×</button></td>';
    container.querySelector("tbody").appendChild(row);
  }
  function addExercise(name="", planned=null) {
    exerciseCount++;
    const card = document.createElement("div");
    card.className = "exercise-card";
    card.dataset.planned = planned ? JSON.stringify(planned) : "";
    const targetLabel=planned ? '<p class="planned-target">OBJETIVO · '+planned.sets+' SERIES · '+safe(planned.reps)+' REPS · RIR '+safe(planned.rir)+' · '+safe(planned.muscle||"")+'</p>' : "";
    card.innerHTML = '<div class="exercise-card-top"><input class="exercise-name" aria-label="Nombre del ejercicio" placeholder="Ej. Press banca" value="'+safe(name)+'" required><button type="button" class="remove-exercise" aria-label="Eliminar ejercicio">×</button></div>'+targetLabel+'<table class="set-table"><thead><tr><th>SERIE</th><th>REPS</th><th>KG</th><th>RIR</th><th></th></tr></thead><tbody></tbody></table><div class="set-actions"><button type="button" class="mini-btn add-set">＋ AÑADIR SERIE</button><span class="form-hint">Peso · repeticiones · esfuerzo</span></div>';
    $("exerciseBuilder").appendChild(card);
    const count=planned ? Math.max(1,Number(planned.sets)||1) : 2;
    const targetReps=planned ? parseTarget(planned.reps) : 0;
    for(let i=0;i<count;i++) addSet(card,{reps:targetReps||"",rir:planned?.rir});
  }
  $("addExerciseBtn").addEventListener("click",()=>addExercise());
  $("exerciseBuilder").addEventListener("click",e=>{
    if(e.target.closest(".remove-exercise")) e.target.closest(".exercise-card").remove();
    if(e.target.closest(".add-set")) addSet(e.target.closest(".exercise-card"));
    if(e.target.closest(".remove-set")) {
      const body=e.target.closest("tbody"); e.target.closest("tr").remove();
      [...body.rows].forEach((row,i)=>row.cells[0].textContent=i+1);
    }
  });
  addExercise();

  function getCurrentWeek(date=new Date()) {
    const d=new Date(date); d.setHours(0,0,0,0);
    const day=(d.getDay()+6)%7; d.setDate(d.getDate()-day);
    const start=d.toISOString().slice(0,10);
    const end=new Date(d); end.setDate(end.getDate()+6);
    return {start,end:end.toISOString().slice(0,10)};
  }
  function routinesForUser(data) {
    return (data.routines||[]).filter(r=>r.userId===data.currentUser && Array.isArray(r.days));
  }
  function refreshRoutineOptions() {
    if(!routineSelect)return;
    const data=read(), routines=routinesForUser(data), previous=routineSelect.value;
    routineSelect.innerHTML='<option value="">Selecciona una rutina guardada</option>'+routines.map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join("");
    if(routines.some(r=>r.id===previous)) routineSelect.value=previous;
    updateDayOptions();
  }
  function updateDayOptions() {
    if(!routineSelect||!daySelect)return;
    const data=read(), routine=routinesForUser(data).find(r=>r.id===routineSelect.value);
    selectedPlan=routine||null; selectedDay=null;
    const active=(routine?.days||[]).filter(d=>d.exercises?.length);
    daySelect.innerHTML=active.length?active.map(d=>'<option value="'+safe(d.key)+'">'+safe(d.label)+' · '+d.exercises.length+' ejercicios</option>').join(""):'<option value="">No hay días con ejercicios</option>';
    daySelect.disabled=!active.length;
    $("loadPlannedWorkoutBtn").disabled=!active.length;
    renderCompliance();
    $("executionHint").textContent=active.length?"Selecciona el día y carga sus ejercicios, series, repeticiones y RIR.":"Guarda primero una rutina semanal con al menos un día de entrenamiento.";
  }
  function loadPlannedWorkout() {
    const data=read(), routine=routinesForUser(data).find(r=>r.id===routineSelect.value);
    const day=routine?.days.find(d=>d.key===daySelect.value && d.exercises?.length);
    if(!routine||!day)return;
    selectedPlan=routine; selectedDay=day;
    $("smartWorkoutName").value=routine.name+" · "+day.label;
    $("smartWorkoutDate").value=today();
    $("exerciseBuilder").innerHTML="";
    day.exercises.forEach(ex=>addExercise(ex.name,{sets:ex.sets,reps:ex.reps,rir:ex.rir,muscle:ex.muscle}));
    $("executionHint").textContent="Plan cargado: "+day.label+". Introduce los kilos y ajusta las repeticiones reales de cada serie antes de guardar.";
    document.querySelector(".session-builder").scrollIntoView({behavior:"smooth",block:"start"});
  }
  $("loadPlannedWorkoutBtn").addEventListener("click",loadPlannedWorkout);
  routineSelect.addEventListener("change",updateDayOptions);
  daySelect.addEventListener("change",()=>{selectedDay=null;});
  function renderCompliance() {
    const box=$("weeklyCompliance"); if(!box)return;
    const data=read(), routines=routinesForUser(data), routine=routines.find(r=>r.id===routineSelect.value);
    if(!routine){box.innerHTML='<div class="empty-state">Selecciona una rutina para consultar tu cumplimiento semanal.</div>';return;}
    const week=getCurrentWeek();
    const planned=(routine.days||[]).filter(d=>d.exercises?.length);
    const sessions=(data.workouts||[]).filter(w=>w.userId===data.currentUser&&w.routineId===routine.id&&w.date>=week.start&&w.date<=week.end);
    const completed=new Set(sessions.map(w=>w.plannedDayKey));
    const done=planned.filter(d=>completed.has(d.key)).length;
    const pct=planned.length?Math.round(done/planned.length*100):0;
    box.innerHTML='<div class="compliance-summary"><div><span>ESTA SEMANA</span><strong>'+done+' / '+planned.length+' DÍAS</strong></div><div class="compliance-percent">'+pct+'%</div></div><div class="compliance-track"><i style="width:'+pct+'%"></i></div><div class="compliance-days">'+planned.map(d=>'<span class="'+(completed.has(d.key)?'is-done':'')+'">'+safe(d.label)+(completed.has(d.key)?' ✓':'')+'</span>').join("")+'</div><p class="form-hint">Semana '+week.start.split("-").reverse().join("/")+' – '+week.end.split("-").reverse().join("/")+'. Se cuentan los días registrados desde este programa.</p>';
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const exercises=[...document.querySelectorAll(".exercise-card")].map(card=>{
      let planned=null;try{planned=card.dataset.planned?JSON.parse(card.dataset.planned):null;}catch{}
      return {
        name:card.querySelector(".exercise-name").value.trim(),
        planned,
        sets:[...card.querySelectorAll("tbody tr")].map(row=>{
          const inputs=row.querySelectorAll("input");
          return {reps:Number(inputs[0].value),weight:Number(inputs[1].value),rir:inputs[2].value===""?null:Number(inputs[2].value)};
        })
      };
    }).filter(x=>x.name && x.sets.length);
    if(!exercises.length) { alert("Añade al menos un ejercicio con una serie."); return; }
    const data=read();
    data.workouts=Array.isArray(data.workouts)?data.workouts:[];
    const workout={
      id:uid(),userId:data.currentUser,name:$("smartWorkoutName").value.trim(),date:$("smartWorkoutDate").value,
      duration:$("smartWorkoutDuration").value?Number($("smartWorkoutDuration").value):null,
      type:$("smartWorkoutType").value,notes:$("smartWorkoutNotes").value.trim(),exercises,
      routineId:selectedPlan?.id||null,plannedDayKey:selectedDay?.key||null,plannedDayLabel:selectedDay?.label||null,
      totalSets:exercises.reduce((sum,x)=>sum+x.sets.length,0),
      volume:exercises.reduce((sum,x)=>sum+x.sets.reduce((s,set)=>s+set.reps*set.weight,0),0)
    };
    data.workouts.push(workout); write(data);

    // Guardado local inmediato como respaldo; después se confirma la copia en Supabase.
    let cloudMessage="";
    try {
      if (!window.dmSupabase) throw new Error("Supabase no está disponible.");
      const cloudRow={
        user_id:data.currentUser,
        legacy_id:String(workout.id),
        performed_on:workout.date,
        title:workout.name||"Entrenamiento",
        duration_minutes:workout.duration,
        workout_type:workout.type||"",
        notes:workout.notes||"",
        routine_legacy_id:workout.routineId?String(workout.routineId):null,
        planned_day_key:workout.plannedDayKey||null,
        exercises:workout.exercises,
        payload:workout
      };
      const {error}=await window.dmSupabase.from("dm_workouts")
        .upsert(cloudRow,{onConflict:"user_id,legacy_id"});
      if(error) throw error;
      const saved=read();
      const local=saved.workouts?.find(x=>x.id===workout.id);
      if(local){local.cloudSynced=true;write(saved);}
      window.dmClearSyncQueue?.("dm_workouts",workout.id,workout.userId);
      window.dmClearSyncQueue?.("dm_workouts",workout.id,workout.userId);
      cloudMessage=" y sincronizado con la nube";
    } catch(error) {
      console.error("[DARK MUSCLE] Workout cloud sync error:",error);
      try { window.dmQueueWorkout?.(workout); cloudMessage=" · guardado localmente; añadido a la cola de sincronización"; }
      catch(queueError) { cloudMessage=" · guardado localmente; no se pudo registrar en la cola"; }
    }

    alert("Entrenamiento guardado"+cloudMessage+". "+workout.totalSets+" series registradas.");

    // Actualiza los paneles sin recargar la aplicación ni interrumpir la sesión.
    window.dispatchEvent(new Event("darkmuscle:data-updated"));
    renderCompliance();
    enhanceHistory();

    // Limpia el formulario para la siguiente sesión, manteniendo la aplicación abierta.
    form.reset();
    $("smartWorkoutDate").value=today();
    $("exerciseBuilder").innerHTML="";
    exerciseCount=0;
    addExercise();
    $("executionHint").textContent="Sesión guardada. Puedes cargar otro día de tu programa o registrar un entrenamiento nuevo.";
  });
  function enhanceHistory() {
    const data=read(), workouts=(data.workouts||[]).filter(w=>w.userId===data.currentUser).sort((a,b)=>b.date.localeCompare(a.date));
    const list=$("workoutList"); if(!list)return;
    if(!workouts.length)return;
    list.innerHTML=workouts.map(w=>{
      const date=new Date(w.date+"T12:00:00");
      const summary=Array.isArray(w.exercises)?w.exercises.map(ex=>{
        const target=ex.planned?' <small class="planned-comparison">PLAN: '+ex.planned.sets+'×'+safe(ex.planned.reps)+' · RIR '+safe(ex.planned.rir)+'</small>':'';
        return '<div><b>'+safe(ex.name)+'</b>'+target+' · '+ex.sets.map(s=>s.reps+'×'+s.weight+' kg'+(s.rir===null?'':' · RIR '+s.rir)).join(' / ')+'</div>';
      }).join(''):'';
      const total=w.totalSets??(w.exercises||[]).reduce((n,x)=>n+(x.sets||[]).length,0);
      const volume=w.volume??(w.exercises||[]).reduce((n,x)=>n+(x.sets||[]).reduce((a,s)=>a+s.reps*s.weight,0),0);
      const plannedTag=w.plannedDayLabel?' · PLAN '+safe(w.plannedDayLabel):'';
      return '<div class="history-item"><div class="history-date">'+date.getDate()+'<small>'+date.toLocaleDateString("es-ES",{month:"short"}).toUpperCase()+'</small></div><div class="history-detail"><b>'+safe(w.name)+'</b><div class="history-meta">'+date.toLocaleDateString("es-ES")+(w.duration?' · '+w.duration+' MIN':'')+(w.type?' · '+safe(w.type):'')+plannedTag+'</div><div class="session-volume">'+total+' SERIES · '+Math.round(volume).toLocaleString("es-ES")+' KG DE VOLUMEN</div>'+(summary?'<div class="exercise-summary">'+summary+'</div>':'')+(w.notes?'<p>'+safe(w.notes)+'</p>':'')+'</div><button class="delete-btn" data-remove="workouts" data-id="'+safe(w.id)+'" aria-label="Eliminar sesión">×</button></div>';
    }).join('');
    $("workoutCount").textContent=workouts.length+" SESIONES";
  }
  window.addEventListener("darkmuscle:data-updated",refreshRoutineOptions);
  window.addEventListener("storage",refreshRoutineOptions);
  refreshRoutineOptions();
  setTimeout(enhanceHistory,80);
})();