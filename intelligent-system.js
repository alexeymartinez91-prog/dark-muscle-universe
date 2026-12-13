(() => {
  const STORE="darkMuscleUniverse_v1";
  const $=id=>document.getElementById(id);
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const norm=v=>String(v||"").trim().toLocaleLowerCase("es").replace(/\s+/g," ");
  const read=()=>{try{return JSON.parse(localStorage.getItem(STORE))||{};}catch{return {};}};
  const parseDate=s=>{const [y,m,d]=String(s||"").split("-").map(Number);return y&&m&&d?new Date(y,m-1,d,12):null;};
  const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  const monday=d=>{const x=new Date(d);x.setHours(12,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
  const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
  const fmt=d=>d.toLocaleDateString("es-ES",{day:"2-digit",month:"short"});
  const dayIndex={mon:0,tue:1,wed:2,thu:3,fri:4,sat:5,sun:6};
  const dayNames={mon:"LUNES",tue:"MARTES",wed:"MIÉRCOLES",thu:"JUEVES",fri:"VIERNES",sat:"SÁBADO",sun:"DOMINGO"};
  const validDays=r=>(r.days||[]).filter(d=>Array.isArray(d.exercises)&&d.exercises.length);
  const validSets=ex=>(ex.sets||[]).filter(s=>Number(s.reps)>0).length;
  function render(){
    const select=$("intelligentRoutineSelect");if(!select)return;
    const data=read(),user=data.currentUser;
    const routines=(data.routines||[]).filter(r=>r.userId===user&&Array.isArray(r.days));
    const previous=select.value;
    select.innerHTML='<option value="">Selecciona un programa</option>'+routines.map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join("");
    if(routines.some(r=>r.id===previous))select.value=previous;
    else if(routines.length===1)select.value=routines[0].id;
    const routine=routines.find(r=>r.id===select.value);
    const empty='<div class="empty-state">Guarda una rutina semanal para activar el análisis inteligente.</div>';
    if(!routine){
      $("intelligentSummary").innerHTML=empty;
      $("intelligentSchedule").innerHTML=empty;
      $("intelligentVolume").innerHTML=empty;
      $("intelligentInsights").innerHTML="Selecciona un programa para comparar el plan con tus sesiones registradas.";
      return;
    }
    const today=new Date();today.setHours(12,0,0,0);
    const weekStart=monday(today),weekEnd=addDays(weekStart,6),todayKey=key(today);
    const days=validDays(routine);
    const workouts=(data.workouts||[]).filter(w=>w.userId===user&&w.routineId===routine.id&&parseDate(w.date)&&parseDate(w.date)>=weekStart&&parseDate(w.date)<=weekEnd);
    const unlinked=(data.workouts||[]).filter(w=>w.userId===user&&!w.routineId&&parseDate(w.date)&&parseDate(w.date)>=weekStart&&parseDate(w.date)<=weekEnd);
    const completed=new Set(workouts.filter(w=>w.plannedDayKey).map(w=>w.plannedDayKey));
    const elapsed=days.filter(d=>dayIndex[d.key]!==undefined&&key(addDays(weekStart,dayIndex[d.key]))<=todayKey);
    const done=elapsed.filter(d=>completed.has(d.key)).length;
    const pct=elapsed.length?Math.round(done/elapsed.length*100):0;
    const overdue=elapsed.filter(d=>key(addDays(weekStart,dayIndex[d.key]))<todayKey&&!completed.has(d.key));
    const upcoming=days.filter(d=>key(addDays(weekStart,dayIndex[d.key]))>todayKey);
    const linkedToday=workouts.filter(w=>w.date===todayKey).length;
    $("intelligentSummary").innerHTML=
      '<div class="intelligent-kpis">'+
      '<div><span>CUMPLIMIENTO HASTA HOY</span><strong>'+done+' / '+elapsed.length+'</strong></div>'+
      '<div><span>PROGRESO</span><strong class="intelligent-percent">'+pct+'%</strong></div>'+
      '<div><span>SESIONES VINCULADAS</span><strong>'+workouts.length+'</strong></div>'+
      '<div><span>POR REVISAR</span><strong>'+overdue.length+'</strong></div></div>'+
      '<div class="compliance-track"><i style="width:'+pct+'%"></i></div>'+
      '<p class="form-hint">Semana '+fmt(weekStart)+' – '+fmt(weekEnd)+'. El porcentaje solo cuenta los días planificados que ya han llegado (incluido hoy); los próximos no penalizan.</p>';
    $("intelligentSchedule").innerHTML=days.map(d=>{
      const date=addDays(weekStart,dayIndex[d.key]??0),isDone=completed.has(d.key),isPast=key(date)<todayKey;
      const status=isDone?"COMPLETADO":isPast?"PENDIENTE":key(date)===todayKey?"HOY":"PRÓXIMO";
      const cls=isDone?"is-done":isPast?"is-pending":"";
      const session=workouts.find(w=>w.plannedDayKey===d.key);
      const actualCount=session?(session.exercises||[]).reduce((n,e)=>n+validSets(e),0):0;
      return '<div class="intelligent-day '+cls+'"><div><b>'+safe(d.label)+'</b><small>'+fmt(date)+' · '+d.exercises.length+' ejercicios · '+d.exercises.reduce((n,e)=>n+(Number(e.sets)||0),0)+' series previstas</small></div><span>'+status+'</span><small class="intelligent-day-detail">'+(isDone?actualCount+' series registradas'+(workouts.filter(w=>w.plannedDayKey===d.key).length>1?' · '+workouts.filter(w=>w.plannedDayKey===d.key).length+' sesiones':''):isPast?'No hay sesión vinculada a este día':key(date)===todayKey?'Registra la sesión de hoy si la completas':'Día todavía no llegado')+'</small></div>';
    }).join("");
    const plannedByMuscle=new Map(),actualByMuscle=new Map();
    days.forEach(d=>{
      if(key(addDays(weekStart,dayIndex[d.key]??0))>todayKey)return;
      d.exercises.forEach(ex=>{
        const muscle=ex.muscle||"";
        if(!muscle||["Otro","Cardio"].includes(muscle))return;
        plannedByMuscle.set(muscle,(plannedByMuscle.get(muscle)||0)+(Number(ex.sets)||0));
      });
    });
    workouts.forEach(w=>{
      const day=days.find(d=>d.key===w.plannedDayKey);
      (w.exercises||[]).forEach(ex=>{
        const plannedMuscle=ex.planned?.muscle||day?.exercises?.find(x=>norm(x.name)===norm(ex.name))?.muscle||"";
        if(!plannedMuscle||["Otro","Cardio"].includes(plannedMuscle))return;
        actualByMuscle.set(plannedMuscle,(actualByMuscle.get(plannedMuscle)||0)+validSets(ex));
      });
    });
    const muscles=[...new Set([...plannedByMuscle.keys(),...actualByMuscle.keys()])];
    $("intelligentVolume").innerHTML=muscles.length?muscles.sort((a,b)=>(plannedByMuscle.get(b)||0)-(plannedByMuscle.get(a)||0)).map(m=>{
      const p=plannedByMuscle.get(m)||0,a=actualByMuscle.get(m)||0,delta=a-p;
      const status=delta===0?"EN LÍNEA":delta<0?"POR REGISTRAR":"POR ENCIMA";
      return '<div class="intelligent-volume-row"><div><b>'+safe(m)+'</b><small>Plan hasta hoy: '+p+' series · Real: '+a+'</small></div><strong>'+status+'</strong></div>';
    }).join(""):'<div class="empty-state">No hay grupos musculares identificados en el plan hasta hoy.</div>';
    const notes=[];
    if(overdue.length)notes.push('<b>'+overdue.length+' día(s) planificado(s) han quedado atrás sin una sesión vinculada:</b> '+overdue.map(d=>safe(d.label)).join(", ")+'. Si entrenaste, comprueba que cargaste el día desde el plan antes de guardar.');
    else notes.push('<b>Calendario:</b> no hay días anteriores pendientes de registrar.');
    if(upcoming.length)notes.push('<b>Próximos entrenamientos:</b> '+upcoming.map(d=>safe(d.label)).join(", ")+'.');
    if(unlinked.length)notes.push('<b>'+unlinked.length+' sesión(es) de esta semana no están vinculadas a este programa.</b> Se muestran aparte y no se atribuyen automáticamente para evitar comparaciones incorrectas.');
    if(linkedToday)notes.push('<b>Hoy:</b> hay '+linkedToday+' sesión(es) vinculada(s) al programa.');
    if(muscles.some(m=>(actualByMuscle.get(m)||0)>(plannedByMuscle.get(m)||0)))notes.push('Hay grupos con más series registradas que las previstas hasta hoy. Revisa si añadiste trabajo extra o si el día se registró más de una vez.');
    $("intelligentInsights").innerHTML=notes.map(n=>'<p>'+n+'</p>').join("");
  }
  const select=$("intelligentRoutineSelect");
  if(select)select.addEventListener("change",render);
  window.addEventListener("darkmuscle:data-updated",render);
  window.addEventListener("storage",render);
  render();
})();