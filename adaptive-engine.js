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
  function plannedReps(exercise, workout, routines) {
    let target = exercise.planned?.reps;
    if (!target && workout.routineId) {
      const routine = routines.find(item => item.id === workout.routineId);
      const day = routine?.days?.find(item => item.key === workout.plannedDayKey);
      target = day?.exercises?.find(item => norm(item.name) === norm(exercise.name))?.reps;
    }
    const nums = String(target ?? "").match(/\d+(?:[.,]\d+)?/g)?.map(v=>Number(v.replace(",","."))) || [];
    if (!nums.length) return null;
    return {low:Math.min(...nums),high:Math.max(...nums),label:String(target)};
  }
  function collect() {
    const data = read(), user = data.currentUser;
    if (!user) return null;
    const routines = (data.routines || []).filter(item => item.userId === user);
    const workouts = (data.workouts || []).filter(item => item.userId === user && Array.isArray(item.exercises) && item.date).sort((a,b) => a.date.localeCompare(b.date));
    const map = new Map();
    workouts.forEach(workout => (workout.exercises || []).forEach(exercise => {
      const sets = validSets(exercise);
      if (!sets.length || !norm(exercise.name)) return;
      const best = sets.reduce((a,b) => e1rm(b) > e1rm(a) ? b : a);
      const record = {date:workout.date,workout:workout.name,sets,best,e1rm:e1rm(best),target:plannedReps(exercise,workout,routines)};
      const key = norm(exercise.name);
      if (!map.has(key)) map.set(key,{name:exercise.name,entries:[]});
      map.get(key).entries.push(record);
    }));
    return {workouts,map};
  }
  function recommendation(group) {
    const entries=group.entries,last=entries[entries.length-1],previous=entries[entries.length-2];
    const delta=previous&&previous.e1rm>0?(last.e1rm-previous.e1rm)/previous.e1rm*100:null;
    const lastThree=entries.slice(-3);
    const spread=lastThree.length===3&&Math.max(...lastThree.map(x=>x.e1rm))>0?(Math.max(...lastThree.map(x=>x.e1rm))-Math.min(...lastThree.map(x=>x.e1rm)))/Math.max(...lastThree.map(x=>x.e1rm))*100:null;
    const rirKnown=last.sets.every(set=>set.rir!==null&&set.rir!==undefined&&set.rir!=="");
    const lowRir=last.sets.filter(set=>set.rir!==null&&set.rir!==undefined&&set.rir!==""&&Number(set.rir)<=1);
    const allAtTop=!!last.target&&last.sets.every(set=>Number(set.reps)>=last.target.high);
    const enoughRir=rirKnown&&last.sets.every(set=>Number(set.rir)>=2);
    let advice;
    if(lastThree.length===3&&spread<=1.5) advice={state:"POSIBLE ESTANCAMIENTO",title:"Revisa la progresión sin forzar",body:"Las tres últimas exposiciones tienen una fuerza estimada muy similar. Mantén la técnica y revisa recuperación, descanso y volumen con tu entrenador."};
    else if(delta!==null&&delta<=-5) advice={state:"REVISAR RENDIMIENTO",title:"No cambies la carga por una sola sesión",body:"La fuerza estimada ha bajado "+fmt(Math.abs(delta))+"% frente a la exposición anterior. Comprueba sueño, fatiga, técnica y condiciones; observa si se repite."};
    else if(lowRir.length) advice={state:"CONSOLIDAR",title:"Mantén la carga y consolida",body:"Hay series a RIR 0–1. Repite la carga con ejecución sólida; no hace falta llevar todas las series al límite."};
    else if(allAtTop&&enoughRir&&last.best.weight>0) advice={state:"PROGRESIÓN POSIBLE",title:"Prueba un pequeño aumento",body:"Todas las series alcanzaron el extremo superior del rango ("+last.target.high+" reps) con al menos 2 RIR. Puedes probar un incremento pequeño del 2–2,5%."};
    else if(allAtTop&&!rirKnown) advice={state:"FALTA DATO DE ESFUERZO",title:"Registra el RIR antes de subir",body:"Has alcanzado el extremo superior del rango, pero faltan datos de RIR. Repite la carga y registra el esfuerzo antes de aumentar."};
    else if(delta!==null&&delta>1) advice={state:"PROGRESO",title:"Consolida la mejora",body:"La fuerza estimada ha subido "+fmt(delta)+"%. Mantén el esquema y busca una ejecución más sólida antes de subir carga."};
    else advice={state:entries.length<2?"PRIMER REGISTRO":"MANTENER Y MEDIR",title:"Construye una referencia consistente",body:"Repite el ejercicio en condiciones comparables y registra peso, repeticiones y RIR."};

    const load=Number(last.best.weight)||0, step=Math.max(0.5,Math.round(load*0.025*2)/2);
    let next;
    if(lowRir.length) next={load,loadLabel:"Mantén "+fmt(load)+" kg",reps:last.target?"Repite el rango "+last.target.label:"Repite las repeticiones actuales",detail:"Prioriza técnica y margen; evita buscar el fallo en todas las series."};
    else if(allAtTop&&enoughRir&&load>0) next={load:load+step,loadLabel:"Prueba "+fmt(load+step)+" kg",reps:last.target?"Vuelve al extremo bajo: "+last.target.low+" reps":"Vuelve a un rango cómodo",detail:"Incremento calculado sobre la mejor serie; redondeado a 0,5 kg. Ajusta al salto real del material."};
    else next={load,loadLabel:"Mantén "+fmt(load)+" kg",reps:last.target?"Progresa gradualmente hacia "+last.target.high+" reps":"Intenta sumar 1 repetición total sin perder técnica",detail:"Aumenta repeticiones antes que carga y registra el RIR de cada serie."};
    return {advice,last,lowRir,next,delta};
  }
  function rirLabel(value) {
    if(value===null||value===undefined||value==="") return '<span class="adaptive-rir unknown">SIN RIR</span>';
    const n=Number(value);
    if(n===0) return '<span class="adaptive-rir low">RIR 0 · SIN RESERVA</span>';
    if(n===1) return '<span class="adaptive-rir low">RIR 1 · MUY CERCA</span>';
    if(n===2) return '<span class="adaptive-rir mid">RIR 2 · MARGEN BAJO</span>';
    return '<span class="adaptive-rir good">RIR '+esc(n)+' · EN RESERVA</span>';
  }
  function render() {
    const root=$("adaptiveExerciseList"); if(!root)return;
    const result=collect(); if(!result)return;
    const {workouts,map}=result, exercises=[...map.values()].sort((a,b)=>a.name.localeCompare(b.name,"es"));
    const now=new Date(),start=new Date(now);start.setDate(start.getDate()-27);start.setHours(0,0,0,0);
    const sessions28=workouts.filter(item=>{const d=new Date(item.date+"T12:00:00");return d>=start&&d<=now;}).length;
    const totalSets=exercises.reduce((sum,g)=>sum+g.entries.reduce((n,e)=>n+e.sets.length,0),0);
    $("adaptiveSessions").textContent=sessions28;$("adaptiveExercises").textContent=exercises.length;$("adaptiveSets").textContent=totalSets;
    $("adaptiveUpdated").textContent="ANÁLISIS · "+new Date().toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    if(!exercises.length){root.innerHTML='<div class="empty-state">Registra sesiones con ejercicios, peso y repeticiones para activar las recomendaciones adaptativas.</div>';$("adaptiveSummary").textContent="Todavía no hay datos suficientes.";return;}
    const cards=exercises.map(group=>{
      const result=recommendation(group),last=result.last,best=last.best;
      const rows=last.sets.map((set,index)=>{
        const flag=set.rir!==null&&set.rir!==undefined&&set.rir!==""&&Number(set.rir)<=1;
        const reason=flag?(Number(set.rir)===0?"Activa consolidación: RIR 0.":"Activa consolidación: RIR 1."):(set.rir===null||set.rir===undefined||set.rir===""?"Falta registrar RIR.":"Sin alerta por RIR.");
        return '<tr class="'+(flag?'adaptive-set-alert':'')+'"><td>'+(index+1)+'</td><td>'+esc(set.reps)+'</td><td>'+fmt(set.weight)+' kg</td><td>'+rirLabel(set.rir)+'</td><td>'+reason+'</td></tr>';
      }).join("");
      const lowText=result.lowRir.length?result.lowRir.map(set=>"serie "+(last.sets.indexOf(set)+1)+" (RIR "+set.rir+")").join(", "):"Ninguna serie registrada a RIR 0–1.";
      const targetText=(last.target?"Rango planificado: "+esc(last.target.label)+" reps.":"No hay rango planificado vinculado a esta sesión.")+" RIR 0 significa que no quedaban repeticiones en reserva; el registro no confirma por sí solo fallo muscular.";
      return '<article class="adaptive-card"><div class="adaptive-card-head"><div><p class="eyebrow">'+esc(result.advice.state)+'</p><h3>'+esc(group.name)+'</h3></div><strong>'+fmt(last.e1rm)+' kg<small>1RM ESTIMADO</small></strong></div><p class="adaptive-meta">Última exposición: '+dateLabel(last.date)+' · '+esc(last.workout)+' · Mejor serie: '+best.reps+' × '+fmt(best.weight)+' kg · '+(best.rir===null||best.rir===undefined||best.rir===""?"RIR no registrado":"RIR "+esc(best.rir))+'</p><div class="adaptive-advice"><b>'+esc(result.advice.title)+'</b><p>'+esc(result.advice.body)+'</p></div><div class="adaptive-set-audit"><div class="adaptive-audit-heading"><b>ANÁLISIS SERIE POR SERIE</b><span>'+last.sets.length+' SERIES</span></div><div class="adaptive-table-wrap"><table class="adaptive-set-table"><thead><tr><th>Serie</th><th>Reps</th><th>Carga</th><th>Esfuerzo</th><th>Lectura</th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="adaptive-audit-note">'+esc(lowText)+' '+targetText+'</p></div><div class="adaptive-next-step"><p class="eyebrow">OBJETIVO PARA LA PRÓXIMA SESIÓN</p><strong>'+esc(result.next.loadLabel)+'</strong><p>'+esc(result.next.reps)+'. '+esc(result.next.detail)+'</p></div></article>';
    });
    root.innerHTML=cards.join("");
    const suggestions=exercises.map(group=>recommendation(group).advice.state),progress=suggestions.filter(v=>v==="PROGRESIÓN POSIBLE").length,review=suggestions.filter(v=>v==="POSIBLE ESTANCAMIENTO"||v==="REVISAR RENDIMIENTO").length;
    $("adaptiveSummary").innerHTML='<b>'+progress+'</b> ejercicios con posible progresión de carga · <b>'+review+'</b> para revisar · <b>'+exercises.length+'</b> ejercicios analizados. Cada tarjeta identifica las series que activan la recomendación y propone un objetivo orientativo.';
  }
  const button=$("runAdaptiveAnalysis");if(button)button.addEventListener("click",render);
  window.addEventListener("darkmuscle:data-updated",render);window.addEventListener("storage",render);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render);else render();
})();