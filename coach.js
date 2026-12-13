(() => {
  const STORE="darkMuscleUniverse_v1";
  const $=id=>document.getElementById(id);
  const fmt=n=>Number(n||0).toLocaleString("es-ES",{maximumFractionDigits:1});
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const read=()=>{try{return JSON.parse(localStorage.getItem(STORE))||{};}catch{return {};}};
  const norm=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const parseDate=v=>{const [y,m,d]=String(v||"").split("-").map(Number);return y&&m&&d?new Date(y,m-1,d,12):null;};
  const estimate=s=>Number(s.weight)*(1+Number(s.reps)/30);
  const aliases=[
    [/\b(jalon|jalon al pecho|lat pulldown|lat machine|dominada|dominadas|pull up|pullup|chin up|remo|row|low row|seated row|remo bajo|remo sentado|remo con barra|remo mancuerna|pullover|peso muerto|deadlift|face pull espalda)\b/,"Espalda"],
    [/\b(press banca|bench press|press inclinado|incline press|aperturas|chest fly|pec deck|contractora|press pecho|chest press|flexiones|push up|pushup)\b/,"Pecho"],
    [/\b(press militar|shoulder press|overhead press|elevacion lateral|lateral raise|elevacion frontal|front raise|pajaro|reverse fly|rear delt|face pull)\b/,"Hombros"],
    [/\b(curl femoral|leg curl|curl de piernas)\b/,"Piernas"],
    [/\b(curl|biceps|martillo|hammer curl)\b/,"Bíceps"],
    [/\b(triceps|extension de triceps|pushdown|press frances|skull crusher|fondos triceps)\b/,"Tríceps"],
    [/\b(sentadilla|squat|prensa|leg press|extension de cuadriceps|leg extension|curl femoral|leg curl|zancada|lunge|hack squat|peso muerto rumano|romanian deadlift)\b/,"Piernas"],
    [/\b(hip thrust|puente de gluteo|glute bridge|patada de gluteo|kickback|abduccion de cadera)\b/,"Glúteos"],
    [/\b(gemelo|gemelos|calf raise|elevacion de talones|soleo)\b/,"Gemelos"],
    [/\b(crunch|abdominal|elevacion de piernas|plank|plancha|sit up|rueda abdominal)\b/,"Abdominales"]
  ];
  function inferMuscle(name){
    const key=norm(name);
    for(const [pattern,muscle] of aliases)if(pattern.test(key))return muscle;
    return "";
  }
  function muscleFor(workout,ex,routines){
    if(ex.planned?.muscle&&ex.planned.muscle!=="Otro"&&ex.planned.muscle!=="Cardio")return ex.planned.muscle;
    const plan=routines.find(r=>r.id===workout.routineId);
    const day=plan?.days?.find(d=>d.key===workout.plannedDayKey);
    const planned=day?.exercises?.find(x=>norm(x.name)===norm(ex.name))?.muscle;
    if(planned&&planned!=="Otro"&&planned!=="Cardio")return planned;
    return inferMuscle(ex.name);
  }
  function report(){
    const data=read(),user=data.currentUser;
    if(!user)return null;
    const now=new Date();now.setHours(23,59,59,999);
    const start=new Date(now);start.setDate(start.getDate()-27);start.setHours(0,0,0,0);
    const routines=(data.routines||[]).filter(r=>r.userId===user);
    const workouts=(data.workouts||[]).filter(w=>w.userId===user&&parseDate(w.date)&&parseDate(w.date)>=start&&parseDate(w.date)<=now).sort((a,b)=>a.date.localeCompare(b.date));
    const muscleMap=new Map(),exerciseMap=new Map();
    let setsTotal=0,setsClassified=0,autoClassified=0;
    workouts.forEach(w=>(w.exercises||[]).forEach(ex=>{
      const valid=(ex.sets||[]).filter(s=>Number(s.reps)>0&&Number(s.weight)>=0);
      if(!valid.length)return;
      setsTotal+=valid.length;
      const explicit=!!(ex.planned?.muscle||routines.find(r=>r.id===w.routineId)?.days?.find(d=>d.key===w.plannedDayKey)?.exercises?.some(x=>norm(x.name)===norm(ex.name)&&x.muscle));
      const muscle=muscleFor(w,ex,routines);
      if(muscle&&muscle!=="Otro"&&muscle!=="Cardio"){
        setsClassified+=valid.length;
        if(!explicit)autoClassified+=valid.length;
        if(!muscleMap.has(muscle))muscleMap.set(muscle,{sets:0,days:new Set(),volume:0});
        const m=muscleMap.get(muscle);m.sets+=valid.length;m.days.add(w.date);m.volume+=valid.reduce((n,s)=>n+s.reps*s.weight,0);
      }
      const key=norm(ex.name);
      if(!exerciseMap.has(key))exerciseMap.set(key,{name:ex.name,entries:[]});
      const best=valid.reduce((a,b)=>estimate(b)>estimate(a)?b:a);
      exerciseMap.get(key).entries.push({date:w.date,best,e1rm:estimate(best)});
    }));
    return {workouts,muscleMap,exerciseMap,setsTotal,setsClassified,autoClassified};
  }
  function card(tag,title,body){return '<article class="coach-recommendation"><div class="coach-tag">'+safe(tag)+'</div><h4>'+safe(title)+'</h4><p>'+body+'</p></article>';}
  function run(){
    const r=report();if(!r)return;
    const {workouts,muscleMap,exerciseMap,setsTotal,setsClassified,autoClassified}=r;
    $("coachSessions").textContent=workouts.length;
    $("coachSets").textContent=setsTotal;
    $("coachMuscles").textContent=muscleMap.size;
    $("coachCoverage").textContent=setsTotal?Math.round(setsClassified/setsTotal*100)+"%":"—";
    $("coachLastRun").textContent="INFORME ACTUALIZADO · "+new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    $("coachStatus").textContent=workouts.length?"ANÁLISIS COMPLETADO":"DATOS INSUFICIENTES";
    const recommendations=[];
    if(!workouts.length)recommendations.push(card("PRIMER PASO","Todavía no hay sesiones recientes","Registra entrenamientos durante los últimos 28 días. El entrenador necesita datos reales para detectar tendencias."));
    else{
      if(setsTotal&&setsClassified/setsTotal<.7)recommendations.push(card("CALIDAD DEL DATO","Mejora la clasificación muscular","Se ha podido clasificar el "+Math.round(setsClassified/setsTotal*100)+"% de las series. El Coach reconoce automáticamente ejercicios habituales por su nombre; revisa los nombres poco claros o asígnalos en tu rutina."));
      else if(setsClassified)recommendations.push(card("CLASIFICACIÓN","Grupos musculares identificados","El "+Math.round(setsClassified/setsTotal*100)+"% de las series tiene grupo muscular. "+autoClassified+" series se han clasificado automáticamente por el nombre del ejercicio."));
      if(workouts.length<4)recommendations.push(card("MUESTRA PEQUEÑA","Aún falta historial","Hay "+workouts.length+" sesiones registradas en 28 días. Toma estas observaciones como preliminares y acumula más registros antes de cambiar tu programación."));
      const stable=[],declining=[];
      for(const ex of exerciseMap.values()){
        const e=ex.entries;
        if(e.length>=3){const last=e.slice(-3).map(x=>x.e1rm),base=Math.max(...last);if(base>0&&(Math.max(...last)-Math.min(...last))/base<=.01)stable.push(ex.name);}
        if(e.length>=2){const a=e[e.length-2].e1rm,b=e[e.length-1].e1rm;if(a>0&&(b-a)/a<-.05)declining.push(ex.name);}
      }
      if(stable.length)recommendations.push(card("PROGRESIÓN","Ejercicios con rendimiento estable","En "+stable.slice(0,3).map(safe).join(", ")+(stable.length>3?" y otros":"")+" no se aprecia una variación clara en las últimas tres exposiciones. Revisa técnica, recorrido y esfuerzo; no fuerces aumentos de carga."));
      if(declining.length)recommendations.push(card("SEGUIMIENTO","Rendimiento inferior al registro anterior","Se observa una bajada superior al 5% en la fuerza estimada de "+declining.slice(0,3).map(safe).join(", ")+(declining.length>3?" y otros":"")+". Una sesión aislada no demuestra pérdida de fuerza."));
      const lowFrequency=[...muscleMap.entries()].filter(([,v])=>v.days.size===1);
      if(lowFrequency.length)recommendations.push(card("FRECUENCIA","Grupos registrados en un solo día",lowFrequency.slice(0,4).map(([m])=>safe(m)).join(", ")+". Comprueba que todas las sesiones previstas se estén registrando."));
      const highFrequency=[...muscleMap.entries()].filter(([,v])=>v.days.size>=8).sort((a,b)=>b[1].days.size-a[1].days.size);
      if(highFrequency.length)recommendations.push(card("DISTRIBUCIÓN","Exposiciones frecuentes",safe(highFrequency[0][0])+" aparece en "+highFrequency[0][1].days.size+" días distintos durante 28 días. Valora esta frecuencia junto con volumen y recuperación."));
      if(recommendations.length===0)recommendations.push(card("BUENA BASE","Sigue acumulando datos","No aparecen señales claras que justifiquen un cambio automático. Mantén una programación consistente."));
    }
    $("coachRecommendations").innerHTML=recommendations.join("");
    const sorted=[...muscleMap.entries()].sort((a,b)=>b[1].sets-a[1].sets);
    $("coachMuscleBalance").innerHTML=sorted.length?sorted.map(([name,v])=>'<div class="analytics-list-row"><span>'+safe(name)+' · '+v.days.size+' días</span><strong>'+v.sets+' series</strong></div>').join(""):'<div class="empty-state">Todavía no se pueden identificar grupos musculares en estas sesiones. Prueba con nombres de ejercicios más específicos.</div>';
    const progression=[...exerciseMap.values()].sort((a,b)=>b.entries.length-a.entries.length).slice(0,8);
    $("coachProgressWatch").innerHTML=progression.length?progression.map(ex=>{
      const e=ex.entries,last=e[e.length-1],prev=e.length>1?e[e.length-2]:null;
      const delta=prev&&prev.e1rm>0?((last.e1rm-prev.e1rm)/prev.e1rm)*100:null;
      const label=delta===null?"1 registro":delta>1?"↑ "+fmt(delta)+"%":delta< -1?"↓ "+fmt(Math.abs(delta))+"%":"≈ estable";
      return '<div class="analytics-list-row"><span>'+safe(ex.name)+'</span><strong>'+label+'</strong></div>';
    }).join(""):'<div class="empty-state">No hay ejercicios con series válidas.</div>';
  }
  const button=$("runCoachAnalysis");if(button)button.addEventListener("click",run);
  window.addEventListener("darkmuscle:data-updated",()=>{});
  window.addEventListener("storage",()=>{});
})();
