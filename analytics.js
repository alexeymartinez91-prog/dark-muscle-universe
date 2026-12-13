(() => {
  const STORE = "darkMuscleUniverse_v1";
  const $ = id => document.getElementById(id);
  const fmt = n => Number(n || 0).toLocaleString("es-ES",{maximumFractionDigits:1});
  const safe = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read = () => { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; } };
  const norm = value => String(value || "").trim().toLocaleLowerCase("es").replace(/\s+/g," ");
  const parseDate = value => { const [y,m,d]=String(value||"").split("-").map(Number); return y&&m&&d ? new Date(y,m-1,d,12) : null; };
  const dateKey = date => [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const monday = date => { const d=new Date(date); d.setHours(12,0,0,0); d.setDate(d.getDate()-((d.getDay()+6)%7)); return d; };
  const labelDate = date => date.toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit"});
  function plannedMuscle(workout, exercise, routines) {
    if (exercise.planned?.muscle) return exercise.planned.muscle;
    const routine = routines.find(r => r.id === workout.routineId);
    const day = routine?.days?.find(d => d.key === workout.plannedDayKey);
    const match = day?.exercises?.find(x => norm(x.name) === norm(exercise.name));
    return match?.muscle || "";
  }
  function render() {
    const box=$("muscleVolumeChart");
    if(!box)return;
    const data=read(), userId=data.currentUser;
    if(!userId){ $("anSessions").textContent="0"; $("anSets").textContent="0"; $("anVolume").textContent="0"; $("anMuscles").textContent="0"; return; }
    const routines=(data.routines||[]).filter(r=>r.userId===userId);
    const today=new Date(); today.setHours(12,0,0,0);
    const thisMonday=monday(today), rangeStart=new Date(thisMonday); rangeStart.setDate(rangeStart.getDate()-21);
    const workouts=(data.workouts||[]).filter(w=>w.userId===userId && parseDate(w.date) && parseDate(w.date)>=rangeStart && parseDate(w.date)<=today);
    const groups=new Map(), weeks=Array.from({length:4},(_,i)=>({start:new Date(rangeStart.getFullYear(),rangeStart.getMonth(),rangeStart.getDate()+i*7,12),sets:0}));
    let totalSets=0,totalVolume=0,classifiedSets=0;
    workouts.forEach(workout=>{
      const d=parseDate(workout.date), weekIndex=Math.max(0,Math.min(3,Math.floor((monday(d)-rangeStart)/604800000)));
      (workout.exercises||[]).forEach(exercise=>{
        const sets=(exercise.sets||[]).filter(s=>Number(s.reps)>0 && Number(s.weight)>=0);
        const muscle=plannedMuscle(workout,exercise,routines);
        const validMuscle=muscle && !["Otro","Cardio"].includes(muscle);
        totalSets+=sets.length;
        totalVolume+=sets.reduce((sum,s)=>sum+Number(s.reps)*Number(s.weight),0);
        if(validMuscle){
          classifiedSets+=sets.length;
          if(!groups.has(muscle))groups.set(muscle,{muscle,sets:0,volume:0,days:new Set(),weeks:[0,0,0,0]});
          const g=groups.get(muscle);g.sets+=sets.length;g.volume+=sets.reduce((sum,s)=>sum+Number(s.reps)*Number(s.weight),0);g.days.add(workout.date);g.weeks[weekIndex]+=sets.length;
          weeks[weekIndex].sets+=sets.length;
        }
      });
    });
    $("anSessions").textContent=workouts.length;
    $("anSets").textContent=totalSets;
    $("anVolume").textContent=fmt(totalVolume);
    $("anMuscles").textContent=groups.size;
    $("anCoverage").textContent=totalSets?Math.round(classifiedSets/totalSets*100)+"% CLASIFICADO":"SIN DATOS";
    if(!workouts.length){
      box.innerHTML='<div class="empty-state">Todavía no hay entrenamientos en los últimos 28 días.</div>';
      $("muscleFrequencyList").innerHTML='<div class="empty-state">Registra sesiones para ver la frecuencia muscular.</div>';
      $("weeklyTrend").innerHTML='<div class="empty-state">Aún no hay datos semanales.</div>';
      $("analyticsInsights").textContent="Guarda entrenamientos y asocia los ejercicios a un grupo muscular mediante tus rutinas para desbloquear el análisis.";
      return;
    }
    const sorted=[...groups.values()].sort((a,b)=>b.sets-a.sets);
    const max=Math.max(1,...sorted.map(g=>g.sets));
    box.innerHTML=sorted.length?sorted.map(g=>'<div class="muscle-bar-row"><span class="muscle-bar-label">'+safe(g.muscle)+'</span><div class="muscle-bar-track"><div class="muscle-bar-fill" style="width:'+Math.round(g.sets/max*100)+'%"></div></div><strong class="muscle-bar-value">'+g.sets+'</strong></div>').join(""):'<div class="empty-state">No hay grupos musculares identificados todavía. Registra sesiones desde una rutina para asociar los músculos.</div>';
    $("muscleFrequencyList").innerHTML=sorted.length?sorted.map(g=>'<div class="analytics-list-row"><span>'+safe(g.muscle)+'</span><strong>'+g.days.size+' días</strong></div>').join(""):'<div class="empty-state">No hay frecuencia clasificable.</div>';
    const weekMax=Math.max(1,...weeks.map(w=>w.sets));
    $("weeklyTrend").innerHTML=weeks.map(w=>'<div class="week-trend-row"><span>'+labelDate(w.start)+'</span><div class="week-trend-track"><div class="week-trend-fill" style="width:'+Math.round(w.sets/weekMax*100)+'%"></div></div><b>'+w.sets+'</b></div>').join("");
    const coverage=totalSets?Math.round(classifiedSets/totalSets*100):0;
    const highest=sorted[0], lowest=sorted.length>1?sorted[sorted.length-1]:null;
    let insight='<b>'+coverage+'%</b> de las series tienen un grupo muscular identificado. ';
    if(highest)insight+='El grupo con más series registradas es <b>'+safe(highest.muscle)+'</b> ('+highest.sets+' series en 28 días). ';
    if(lowest)insight+='El que menos acumula entre los grupos identificados es <b>'+safe(lowest.muscle)+'</b> ('+lowest.sets+' series). ';
    insight+='Esto describe el reparto de tus registros, no diagnostica desequilibrios ni determina por sí solo si el volumen es adecuado. La clasificación depende de que el ejercicio tenga un músculo asociado en la rutina.';
    $("analyticsInsights").innerHTML=insight;
  }
  document.addEventListener("DOMContentLoaded",render);
  window.addEventListener("darkmuscle:data-updated",render);
  window.addEventListener("storage",render);
  render();
})();