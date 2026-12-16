(() => {
  const STORE = "darkMuscleUniverse_v1";
  const $ = id => document.getElementById(id);
  const safe = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const keyOf = name => String(name || "").trim().toLocaleLowerCase("es").replace(/\s+/g," ");
  const estimate = set => set.weight * (1 + set.reps / 30);
  const fmt = n => Number(n).toLocaleString("es-ES",{maximumFractionDigits:1});
  const dateFmt = value => new Date(value+"T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"});
  function render() {
    const data = read();
    const userId = data.currentUser;
    const workouts = (Array.isArray(data.workouts)?data.workouts:[])
      .filter(w => w.userId === userId && Array.isArray(w.exercises))
      .sort((a,b) => a.date.localeCompare(b.date));
    const groups = new Map();
    workouts.forEach(workout => workout.exercises.forEach(exercise => {
      const key = keyOf(exercise.name);
      const sets = (exercise.sets || []).filter(s => Number(s.weight) >= 0 && Number(s.reps) > 0);
      if (!key || !sets.length) return;
      const best = sets.reduce((a,b) => estimate(b)>estimate(a)?b:a);
      const entry = {date:workout.date,workout:workout.name,best, e1rm:estimate(best),sets};
      if (!groups.has(key)) groups.set(key,{name:exercise.name,entries:[]});
      groups.get(key).entries.push(entry);
    }));
    const exercises = [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,"es"));
    const prs = exercises.filter(group => {
      const best = Math.max(...group.entries.map(x=>x.e1rm));
      const latest = group.entries[group.entries.length-1];
      return latest.e1rm >= best - 0.05;
    }).length;
    $("progExerciseCount").textContent = exercises.length;
    $("progPrCount").textContent = prs;
    const latestWorkout = workouts[workouts.length-1];
    $("progLastDate").textContent = latestWorkout ? new Date(latestWorkout.date+"T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short"}) : "—";
    $("progLastName").textContent = latestWorkout ? latestWorkout.name : "Aún sin sesiones";
    $("progUpdated").textContent = exercises.length ? "ANÁLISIS ACTUALIZADO" : "ESPERANDO DATOS";
    const list = $("progressionList");
    if (!exercises.length) {
      list.innerHTML = '<div class="empty-state">Registra sesiones con ejercicios, peso y repeticiones para desbloquear tu análisis.</div>';
      return;
    }
    list.innerHTML = exercises.map(group => {
      const entries = group.entries;
      const latest = entries[entries.length-1];
      const previous = entries.length>1 ? entries[entries.length-2] : null;
      const allTimeBest = Math.max(...entries.map(x=>x.e1rm));
      const isPR = latest.e1rm >= allTimeBest - 0.05;
      let status = "PR ACTUAL";
      let advice = "Primera referencia guardada. Repite el ejercicio con técnica consistente para construir una comparación.";
      if (previous) {
        const delta = ((latest.e1rm-previous.e1rm)/previous.e1rm)*100;
        if (delta > 1) {
          status = "MEJORA VS. ANTERIOR";
          advice = "Tu fuerza estimada subió "+fmt(delta)+"% respecto a la exposición anterior. Consolida esta carga y busca una repetición más manteniendo la técnica.";
        } else if (delta < -1) {
          status = "POR DEBAJO DE LA ANTERIOR";
          advice = "Rendimiento inferior al registro anterior. Revisa descanso, fatiga, técnica y condiciones antes de cambiar la programación.";
        } else {
          status = "RENDIMIENTO ESTABLE";
          advice = "Rendimiento similar al anterior. Intenta sumar una repetición total con el mismo peso y una ejecución limpia.";
        }
        const lastThree = entries.slice(-3);
        if (lastThree.length===3 && Math.max(...lastThree.map(x=>x.e1rm))-Math.min(...lastThree.map(x=>x.e1rm)) <= allTimeBest*0.01) {
          status = "SIN CAMBIO CLARO · 3 EXPOSICIONES";
          advice = "Las últimas tres exposiciones están muy próximas. Mantén la carga, busca una repetición total adicional y revisa recuperación y técnica.";
        }
      }
      const set = latest.best;
      const rir = set.rir===null || set.rir===undefined ? "" : " · RIR "+set.rir;
      return '<article class="progression-item"><div><div class="progression-title">'+safe(group.name)+'</div><div class="progression-sub">Última: '+dateFmt(latest.date)+' · '+safe(latest.workout)+'<br>Mejor serie: '+safe(set.reps)+' reps × '+fmt(set.weight)+' kg'+safe(rir)+'<br>Récord histórico estimado: '+fmt(allTimeBest)+' kg</div><div class="progression-status '+(isPR?'is-pr':'')+'">'+status+'</div><div class="progression-sub">'+advice+'</div></div><div class="progression-metrics"><strong>'+fmt(latest.e1rm)+' kg</strong><small>1RM ESTIMADO</small></div></article>';
    }).join("");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",render);
  else render();
  window.addEventListener("storage",render);
})();
