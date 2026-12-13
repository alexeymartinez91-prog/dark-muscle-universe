(() => {
  const STORE = "darkMuscleUniverse_v1";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const norm = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const validSets = exercise => (exercise.sets || []).filter(set => Number(set.reps) > 0 && Number.isFinite(Number(set.weight)) && Number(set.weight) >= 0);
  const e1rm = set => Number(set.weight) * (1 + Number(set.reps) / 30);
  const fmt = value => Number(value || 0).toLocaleString("es-ES",{maximumFractionDigits:1});
  const dateLabel = value => new Date(value + "T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"});
  function targetTop(exercise, workout, routines) {
    let target = exercise.planned?.reps;
    if (!target && workout.routineId) {
      const routine = routines.find(item => item.id === workout.routineId);
      const day = routine?.days?.find(item => item.key === workout.plannedDayKey);
      const planned = day?.exercises?.find(item => norm(item.name) === norm(exercise.name));
      target = planned?.reps;
    }
    const numbers = String(target ?? "").match(/\d+(?:[.,]\d+)?/g);
    return numbers?.length ? Math.max(...numbers.map(value => Number(value.replace(",",".")))) : null;
  }
  function collect() {
    const data = read(), user = data.currentUser;
    if (!user) return null;
    const routines = (data.routines || []).filter(item => item.userId === user);
    const workouts = (data.workouts || []).filter(item => item.userId === user && Array.isArray(item.exercises) && item.date)
      .sort((a,b) => a.date.localeCompare(b.date));
    const map = new Map();
    workouts.forEach(workout => (workout.exercises || []).forEach(exercise => {
      const sets = validSets(exercise);
      if (!sets.length || !norm(exercise.name)) return;
      const key = norm(exercise.name);
      const best = sets.reduce((a,b) => e1rm(b) > e1rm(a) ? b : a);
      const record = {date:workout.date, workout:workout.name, sets, best, e1rm:e1rm(best), target:targetTop(exercise,workout,routines)};
      if (!map.has(key)) map.set(key,{name:exercise.name,entries:[]});
      map.get(key).entries.push(record);
    }));
    return {workouts,map};
  }
  function recommendation(group) {
    const entries = group.entries, last = entries[entries.length-1], previous = entries[entries.length-2];
    const delta = previous && previous.e1rm > 0 ? (last.e1rm - previous.e1rm) / previous.e1rm * 100 : null;
    const lastThree = entries.slice(-3);
    const spread = lastThree.length === 3 && Math.max(...lastThree.map(x=>x.e1rm)) > 0
      ? (Math.max(...lastThree.map(x=>x.e1rm))-Math.min(...lastThree.map(x=>x.e1rm))) / Math.max(...lastThree.map(x=>x.e1rm)) * 100 : null;
    if (lastThree.length === 3 && spread <= 1.5) {
      return {state:"POSIBLE ESTANCAMIENTO",title:"Rompe el estancamiento sin forzar",body:"Las tres últimas exposiciones tienen una fuerza estimada muy similar. Mantén la técnica, intenta sumar 1 repetición total o utiliza un microincremento si completas el rango con margen. Revisa también descanso y recuperación."};
    }
    if (delta !== null && delta <= -5) {
      return {state:"REVISAR RENDIMIENTO",title:"No cambies la carga por una sola sesión",body:"La fuerza estimada ha bajado "+fmt(Math.abs(delta))+"% frente a la exposición anterior. Comprueba sueño, fatiga, técnica y condiciones. Si se repite en otra sesión, valora ajustar el volumen con tu entrenador."};
    }
    const target = last.target;
    const allAtTop = target !== null && last.sets.length > 0 && last.sets.every(set => Number(set.reps) >= target);
    const rirKnown = last.sets.every(set => set.rir !== null && set.rir !== undefined && set.rir !== "");
    const enoughRir = rirKnown && last.sets.every(set => Number(set.rir) >= 2);
    if (allAtTop && enoughRir && last.best.weight > 0) {
      return {state:"PROGRESIÓN POSIBLE",title:"Puedes probar un pequeño aumento",body:"Has alcanzado el extremo superior del rango ("+target+" reps) en todas las series y has registrado al menos 2 RIR. Prueba el incremento mínimo disponible, aproximadamente 2–2,5%, y vuelve al extremo bajo del rango manteniendo la técnica."};
    }
    if (allAtTop && !rirKnown) {
      return {state:"FALTA DATO DE ESFUERZO",title:"Confirma el RIR antes de subir peso",body:"Has alcanzado "+target+" repeticiones en todas las series, pero faltan datos de RIR. Repite la carga y registra el esfuerzo; no conviene recomendar un aumento sin saber cuánto margen te quedaba."};
    }
    if (last.sets.some(set => set.rir !== null && set.rir !== undefined && Number(set.rir) <= 1)) {
      return {state:"CONSOLIDAR",title:"Mantén la carga y consolida",body:"Has registrado alguna serie a 0–1 RIR. Prioriza repetir el rendimiento con buena técnica antes de aumentar peso. No necesitas llevar todas las series al límite."};
    }
    if (delta !== null && delta > 1) {
      return {state:"PROGRESO",title:"Consolida la mejora",body:"La fuerza estimada ha subido "+fmt(delta)+"% respecto a la exposición anterior. Mantén el esquema y busca una repetición adicional o una ejecución más sólida antes de subir carga."};
    }
    return {state:entries.length < 2 ? "PRIMER REGISTRO" : "MANTENER Y MEDIR",title:"Construye una referencia consistente",body:"Repite el ejercicio con el mismo rango, técnica y condiciones. Registra peso, repeticiones y RIR para que el sistema pueda recomendar una progresión con más confianza."};
  }
  function render() {
    const root = $("adaptiveExerciseList");
    if (!root) return;
    const result = collect();
    if (!result) return;
    const {workouts,map} = result;
    const exercises = [...map.values()].sort((a,b) => a.name.localeCompare(b.name,"es"));
    const sessions28 = workouts.filter(item => {
      const date = new Date(item.date + "T12:00:00");
      const limit = new Date(); limit.setHours(23,59,59,999);
      const start = new Date(limit); start.setDate(start.getDate()-27); start.setHours(0,0,0,0);
      return date >= start && date <= limit;
    }).length;
    const totalSets = exercises.reduce((sum,group) => sum + group.entries.reduce((n,entry)=>n+entry.sets.length,0),0);
    $("adaptiveSessions").textContent = sessions28;
    $("adaptiveExercises").textContent = exercises.length;
    $("adaptiveSets").textContent = totalSets;
    $("adaptiveUpdated").textContent = "ANÁLISIS · " + new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    if (!exercises.length) {
      root.innerHTML = '<div class="empty-state">Registra sesiones con ejercicios, peso y repeticiones para activar las recomendaciones adaptativas.</div>';
      $("adaptiveSummary").textContent = "Todavía no hay datos suficientes para proponer progresiones.";
      return;
    }
    const cards = exercises.map(group => {
      const last = group.entries[group.entries.length-1], advice = recommendation(group);
      const best = last.best;
      const rir = best.rir === null || best.rir === undefined || best.rir === "" ? "RIR no registrado" : "RIR "+esc(best.rir);
      return '<article class="adaptive-card"><div class="adaptive-card-head"><div><p class="eyebrow">'+esc(advice.state)+'</p><h3>'+esc(group.name)+'</h3></div><strong>'+fmt(last.e1rm)+' kg<small>1RM ESTIMADO</small></strong></div><p class="adaptive-meta">Última exposición: '+dateLabel(last.date)+' · '+esc(last.workout)+' · Mejor serie: '+best.reps+' × '+fmt(best.weight)+' kg · '+rir+'</p><div class="adaptive-advice"><b>'+esc(advice.title)+'</b><p>'+esc(advice.body)+'</p></div></article>';
    });
    root.innerHTML = cards.join("");
    const suggestions = exercises.map(group => recommendation(group).state);
    const progress = suggestions.filter(value => value === "PROGRESIÓN POSIBLE").length;
    const review = suggestions.filter(value => value === "POSIBLE ESTANCAMIENTO" || value === "REVISAR RENDIMIENTO").length;
    $("adaptiveSummary").innerHTML = '<b>'+progress+'</b> ejercicios con posible progresión de carga · <b>'+review+'</b> para revisar · <b>'+exercises.length+'</b> ejercicios analizados. Las propuestas solo aparecen cuando los registros cumplen criterios mínimos.';
  }
  const button = $("runAdaptiveAnalysis");
  if (button) button.addEventListener("click",render);
  window.addEventListener("darkmuscle:data-updated",render);
  window.addEventListener("storage",render);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",render);
  else render();
})();