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
  let exerciseCount = 0;
  function addSet(container) {
    const n = container.querySelectorAll("tbody tr").length + 1;
    const row = document.createElement("tr");
    row.innerHTML = '<td class="set-number">'+n+'</td><td><input aria-label="Repeticiones" type="number" min="1" max="300" placeholder="10" required></td><td><input aria-label="Peso en kilos" type="number" min="0" max="1000" step="0.5" placeholder="60" required></td><td><input aria-label="RIR" type="number" min="0" max="10" step="1" placeholder="2"></td><td><button type="button" class="delete-btn remove-set" aria-label="Eliminar serie">×</button></td>';
    container.querySelector("tbody").appendChild(row);
  }
  function addExercise(name="") {
    exerciseCount++;
    const card = document.createElement("div");
    card.className = "exercise-card";
    card.innerHTML = '<div class="exercise-card-top"><input class="exercise-name" aria-label="Nombre del ejercicio" placeholder="Ej. Press banca" value="'+safe(name)+'" required><button type="button" class="remove-exercise" aria-label="Eliminar ejercicio">×</button></div><table class="set-table"><thead><tr><th>SERIE</th><th>REPS</th><th>KG</th><th>RIR</th><th></th></tr></thead><tbody></tbody></table><div class="set-actions"><button type="button" class="mini-btn add-set">＋ AÑADIR SERIE</button><span class="form-hint">Peso · repeticiones · esfuerzo</span></div>';
    $("exerciseBuilder").appendChild(card);
    addSet(card);
    addSet(card);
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
  form.addEventListener("submit",e=>{
    e.preventDefault();
    const exercises=[...document.querySelectorAll(".exercise-card")].map(card=>({
      name:card.querySelector(".exercise-name").value.trim(),
      sets:[...card.querySelectorAll("tbody tr")].map(row=>{
        const inputs=row.querySelectorAll("input");
        return {reps:Number(inputs[0].value),weight:Number(inputs[1].value),rir:inputs[2].value===""?null:Number(inputs[2].value)};
      })
    })).filter(x=>x.name && x.sets.length);
    if(!exercises.length) { alert("Añade al menos un ejercicio con una serie."); return; }
    const data=read();
    data.workouts=Array.isArray(data.workouts)?data.workouts:[];
    const userId=data.currentUser;
    const workout={
      id:uid(),userId,name:$("smartWorkoutName").value.trim(),date:$("smartWorkoutDate").value,
      duration:$("smartWorkoutDuration").value?Number($("smartWorkoutDuration").value):null,
      type:$("smartWorkoutType").value,notes:$("smartWorkoutNotes").value.trim(),exercises,
      totalSets:exercises.reduce((sum,x)=>sum+x.sets.length,0),
      volume:exercises.reduce((sum,x)=>sum+x.sets.reduce((s,set)=>s+set.reps*set.weight,0),0)
    };
    data.workouts.push(workout); write(data);
    alert("Entrenamiento guardado: "+workout.totalSets+" series registradas.");
    location.reload();
  });
  // Enrich the existing history renderer after the original app has rendered it.
  function enhanceHistory() {
    const data=read(), workouts=(data.workouts||[]).filter(w=>w.userId===data.currentUser).sort((a,b)=>b.date.localeCompare(a.date));
    const list=$("workoutList"); if(!list) return;
    if(!workouts.length) return;
    list.innerHTML=workouts.map(w=>{
      const date=new Date(w.date+"T12:00:00");
      const summary=Array.isArray(w.exercises)?w.exercises.map(ex=>'<div><b>'+safe(ex.name)+'</b> · '+ex.sets.map(s=>s.reps+'×'+s.weight+' kg'+(s.rir===null?'':' · RIR '+s.rir)).join(' / ')+'</div>').join(''):'';
      const total=w.totalSets??(w.exercises||[]).reduce((n,x)=>n+(x.sets||[]).length,0);
      const volume=w.volume??(w.exercises||[]).reduce((n,x)=>n+(x.sets||[]).reduce((a,s)=>a+s.reps*s.weight,0),0);
      return '<div class="history-item"><div class="history-date">'+date.getDate()+'<small>'+date.toLocaleDateString("es-ES",{month:"short"}).toUpperCase()+'</small></div><div class="history-detail"><b>'+safe(w.name)+'</b><div class="history-meta">'+date.toLocaleDateString("es-ES")+(w.duration?' · '+w.duration+' MIN':'')+(w.type?' · '+safe(w.type):'')+'</div><div class="session-volume">'+total+' SERIES · '+Math.round(volume).toLocaleString("es-ES")+' KG DE VOLUMEN</div>'+(summary?'<div class="exercise-summary">'+summary+'</div>':'')+(w.notes?'<p>'+safe(w.notes)+'</p>':'')+'</div><button class="delete-btn" data-remove="workouts" data-id="'+safe(w.id)+'" aria-label="Eliminar sesión">×</button></div>';
    }).join('');
    $("workoutCount").textContent=workouts.length+" SESIONES";
  }
  setTimeout(enhanceHistory,80);
})();