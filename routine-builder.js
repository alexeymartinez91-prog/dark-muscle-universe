(() => {
  const STORE="darkMuscleUniverse_v1";
  const $=id=>document.getElementById(id);
  const days=[
    {key:"mon",label:"LUNES"},{key:"tue",label:"MARTES"},{key:"wed",label:"MIÉRCOLES"},
    {key:"thu",label:"JUEVES"},{key:"fri",label:"VIERNES"},{key:"sat",label:"SÁBADO"},{key:"sun",label:"DOMINGO"}
  ];
  const muscles=["Pecho","Espalda","Hombros","Bíceps","Tríceps","Piernas","Glúteos","Abdominales","Gemelos","Cardio","Otro"];
  const safe=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const read=()=>{try{return JSON.parse(localStorage.getItem(STORE))||{};}catch{return {};}};
  const write=data=>localStorage.setItem(STORE,JSON.stringify(data));
  const builder=$("weeklyBuilder"),form=$("advancedRoutineForm");
  if(!builder||!form)return;
  function exerciseRow(){
    const row=document.createElement("div");
    row.className="day-exercise-row";
    row.innerHTML='<label>Ejercicio<input class="routine-exercise-name" placeholder="Press banca" required></label><label>Grupo<select class="routine-exercise-muscle">'+muscles.map(m=>'<option>'+m+'</option>').join("")+'</select></label><label>Series<input class="routine-exercise-sets" type="number" min="1" max="20" value="3" required></label><label>Reps<input class="routine-exercise-reps" placeholder="8-12" value="8-12" required></label><label>RIR<input class="routine-exercise-rir" type="number" min="0" max="10" value="2"></label><label>Descanso s<input class="routine-exercise-rest" type="number" min="0" max="900" step="15" value="120"></label><button type="button" class="remove-exercise-row" aria-label="Eliminar ejercicio">×</button>';
    return row;
  }
  function renderDays(){
    builder.innerHTML=days.map(day=>'<section class="day-builder-card" data-day="'+day.key+'"><div class="day-builder-head"><label class="day-toggle"><input type="checkbox" class="day-enabled"> '+day.label+'</label><span class="count-pill day-count">DESCANSO</span></div><div class="day-exercise-list" hidden></div><button type="button" class="add-day-exercise" hidden>＋ AÑADIR EJERCICIO</button><p class="day-rest-note">Activa este día si tienes entrenamiento programado.</p></section>').join("");
  }
  renderDays();
  builder.addEventListener("change",e=>{
    if(!e.target.matches(".day-enabled"))return;
    const card=e.target.closest(".day-builder-card"),active=e.target.checked;
    card.classList.toggle("is-active",active);
    card.querySelector(".day-exercise-list").hidden=!active;
    card.querySelector(".add-day-exercise").hidden=!active;
    card.querySelector(".day-rest-note").hidden=active;
    card.querySelector(".day-count").textContent=active?"DÍA ACTIVO":"DESCANSO";
    if(active&&!card.querySelector(".day-exercise-row"))card.querySelector(".day-exercise-list").appendChild(exerciseRow());
  });
  builder.addEventListener("click",e=>{
    const card=e.target.closest(".day-builder-card");
    if(e.target.closest(".add-day-exercise"))card.querySelector(".day-exercise-list").appendChild(exerciseRow());
    if(e.target.closest(".remove-exercise-row"))e.target.closest(".day-exercise-row").remove();
  });
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    const plannedDays=[...builder.querySelectorAll(".day-builder-card")].map(card=>{
      const active=card.querySelector(".day-enabled").checked;
      const day=days.find(d=>d.key===card.dataset.day);
      const exercises=active?[...card.querySelectorAll(".day-exercise-row")].map(row=>({
        name:row.querySelector(".routine-exercise-name").value.trim(),
        muscle:row.querySelector(".routine-exercise-muscle").value,
        sets:Number(row.querySelector(".routine-exercise-sets").value),
        reps:row.querySelector(".routine-exercise-reps").value.trim(),
        rir:Number(row.querySelector(".routine-exercise-rir").value),
        rest:Number(row.querySelector(".routine-exercise-rest").value)
      })).filter(x=>x.name):[];
      return {key:day.key,label:day.label,exercises};
    });
    const active=plannedDays.filter(d=>d.exercises.length);
    if(!active.length){alert("Activa al menos un día y añade un ejercicio.");return;}
    const data=read();data.routines=Array.isArray(data.routines)?data.routines:[];
    const routine={id:uid(),userId:data.currentUser,name:$("advancedRoutineName").value.trim(),goal:$("advancedRoutineGoal").value,createdAt:new Date().toISOString(),days:plannedDays};
    data.routines.push(routine);
    write(data);
    let cloudMessage=" Guardado localmente; pendiente de sincronización.";
    try {
      if (!window.dmSyncRoutine) throw new Error("El módulo de sincronización no está disponible.");
      await window.dmSyncRoutine(routine);
      routine.cloudSynced=true;
      const latest=read();const saved=latest.routines?.find(x=>x.id===routine.id);
      if(saved){saved.cloudSynced=true;write(latest);}
      cloudMessage=" Sincronizado con Supabase.";
    } catch(error) {
      console.error("[DARK MUSCLE] Routine sync error:",error);
      try { window.dmQueueRoutine?.(routine); cloudMessage=" Guardado localmente; añadido a la cola de sincronización."; }
      catch(queueError) { cloudMessage=" Guardado localmente; no se pudo registrar en la cola."; }
    }
    form.reset();renderDays();
    window.dispatchEvent(new Event("darkmuscle:data-updated"));
    const toast=$("toast");if(toast){toast.textContent="Plan semanal guardado."+cloudMessage;toast.classList.add("show");setTimeout(()=>toast.classList.remove("show"),3200);}
  });
})();
