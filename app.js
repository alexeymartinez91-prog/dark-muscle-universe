(() => {
  const $ = (id) => document.getElementById(id);
  const STORE = "darkMuscleUniverse_v1";
  let data = loadData();
  let authMode = "login";
  let toastTimer;

  function loadData() {
    try { return JSON.parse(localStorage.getItem(STORE)) || { users: [], currentUser: null, metrics: [], workouts: [], routines: [] }; }
    catch { return { users: [], currentUser: null, metrics: [], workouts: [], routines: [] }; }
  }
  function save() { localStorage.setItem(STORE, JSON.stringify(data)); }
  function currentUser() { return data.users.find(u => u.id === data.currentUser); }
  function userData() {
    const id = data.currentUser;
    return {
      metrics: data.metrics.filter(x => x.userId === id).sort((a,b) => a.date.localeCompare(b.date)),
      workouts: data.workouts.filter(x => x.userId === id).sort((a,b) => b.date.localeCompare(a.date)),
      routines: data.routines.filter(x => x.userId === id)
    };
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  function dateToday() { return new Date().toISOString().slice(0,10); }
  function fmtDate(date) { return new Date(date + "T12:00:00").toLocaleDateString("es-ES",{day:"2-digit",month:"short",year:"numeric"}); }
  function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function notify(message) {
    $("toast").textContent = message; $("toast").classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(()=>$("toast").classList.remove("show"),2600);
  }
  function setAuthMode(mode) {
    authMode = mode;
    $("authEyebrow").textContent = mode === "login" ? "WELCOME BACK" : "JOIN THE UNIVERSE";
    $("authTitle").innerHTML = mode === "login" ? "ENTRA EN<br>EL UNIVERSO." : "EMPIEZA TU<br>EVOLUCIÓN.";
    $("authSubtitle").textContent = mode === "login" ? "Accede a tu centro de control." : "Crea tu perfil de atleta.";
    $("nameField").classList.toggle("hidden", mode === "login");
    $("authSubmit").innerHTML = mode === "login" ? "INICIAR SESIÓN <span>↗</span>" : "CREAR CUENTA <span>↗</span>";
    $("authSwitch").innerHTML = mode === "login" ? '¿Aún no tienes cuenta? <button type="button" id="toggleAuth">Crear cuenta</button>' : '¿Ya tienes cuenta? <button type="button" id="toggleAuth">Iniciar sesión</button>';
    $("toggleAuth").addEventListener("click",()=>setAuthMode(authMode === "login" ? "register" : "login"));
    $("authError").textContent = "";
  }
  $("toggleAuth").addEventListener("click",()=>setAuthMode("register"));
  $("authForm").addEventListener("submit",e=>{
    e.preventDefault();
    const email = $("emailInput").value.trim().toLowerCase();
    const password = $("passwordInput").value;
    const name = $("nameInput").value.trim();
    if (authMode === "register") {
      if (!name) return $("authError").textContent = "Escribe tu nombre.";
      if (data.users.some(u=>u.email===email)) return $("authError").textContent = "Ya existe una cuenta con ese correo.";
      const user = {id:uid(),name,email,password};
      data.users.push(user); data.currentUser=user.id; save(); enterApp();
    } else {
      const user = data.users.find(u=>u.email===email && u.password===password);
      if (!user) return $("authError").textContent = "Correo o contraseña incorrectos.";
      data.currentUser=user.id; save(); enterApp();
    }
  });
  function enterApp() {
    $("authView").classList.add("hidden"); $("appView").classList.remove("hidden");
    const user=currentUser(); if (!user) return;
    $("topName").textContent=user.name.toUpperCase(); $("welcomeName").textContent=user.name.split(" ")[0].toUpperCase();
    $("avatar").textContent=user.name.trim().charAt(0).toUpperCase();
    $("todayDate").textContent=new Date().toLocaleDateString("es-ES",{weekday:"long",day:"2-digit",month:"long",year:"numeric"}).toUpperCase();
    if ($("workoutDate")) $("workoutDate").value=dateToday(); $("metricDate").value=dateToday();
    renderAll(); showPage("overview");
  }
  $("logoutBtn").addEventListener("click",()=>{data.currentUser=null;save();$("appView").classList.add("hidden");$("authView").classList.remove("hidden");$("passwordInput").value="";});
  function showPage(page) {
    document.querySelectorAll(".page").forEach(el=>el.classList.toggle("active",el.id==="page-"+page));
    document.querySelectorAll(".nav-link[data-page]").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
    $("crumb").textContent=({overview:"RESUMEN",training:"ENTRENAMIENTOS",progress:"MI PROGRESO",routines:"RUTINAS"})[page];
    $("sidebar").classList.remove("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  document.querySelectorAll("[data-page]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
  document.querySelectorAll("[data-go]").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.go)));
  $("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

  $("metricsForm").addEventListener("submit",e=>{
    e.preventDefault();
    const metric={id:uid(),userId:data.currentUser,date:$("metricDate").value,weight:num("metricWeight"),waist:num("metricWaist"),chest:num("metricChest"),arm:num("metricArm")};
    if (![metric.weight,metric.waist,metric.chest,metric.arm].some(v=>v!==null)) return notify("Introduce al menos una medida.");
    data.metrics.push(metric); save(); e.target.reset(); $("metricDate").value=dateToday(); renderAll(); notify("Registro corporal guardado.");
  });
  if ($("workoutForm")) $("workoutForm").addEventListener("submit",e=>{
    e.preventDefault();
    const workout={id:uid(),userId:data.currentUser,name:$("workoutName").value.trim(),date:$("workoutDate").value,duration:num("workoutDuration"),notes:$("workoutNotes").value.trim()};
    data.workouts.push(workout); save(); e.target.reset(); $("workoutDate").value=dateToday(); renderAll(); notify("Entrenamiento registrado.");
  });
  $("routineForm").addEventListener("submit",e=>{
    e.preventDefault();
    data.routines.push({id:uid(),userId:data.currentUser,name:$("routineName").value.trim(),muscles:$("routineMuscles").value.trim(),exercises:$("routineExercises").value.trim()});
    save(); e.target.reset(); renderAll(); notify("Rutina creada correctamente.");
  });
  function num(id) { const v=$(id).value.trim(); return v===""?null:Number(v); }
  function removeItem(type,id) {
    data=loadData();
    data[type]=data[type].filter(x=>x.id!==id); save(); renderAll(); notify("Elemento eliminado.");
  }
  window.addEventListener("darkmuscle:data-updated",()=>{data=loadData();renderAll();});
  function renderAll() { renderOverview(); renderWorkouts(); renderMetrics(); renderRoutines(); }
  function renderOverview() {
    const d=userData(), latest=d.metrics[d.metrics.length-1], previous=d.metrics[d.metrics.length-2];
    $("statWeight").innerHTML=latest?.weight!==null && latest?.weight!==undefined ? latest.weight.toFixed(1)+' <small>kg</small>' : '— <small>kg</small>';
    $("statWaist").innerHTML=latest?.waist!==null && latest?.waist!==undefined ? latest.waist.toFixed(1)+' <small>cm</small>' : '— <small>cm</small>';
    $("statWorkouts").textContent=d.workouts.length;
    $("weightChange").textContent=latest?.weight!=null && previous?.weight!=null ? (latest.weight-previous.weight>0?"+":"")+(latest.weight-previous.weight).toFixed(1)+" kg desde el registro anterior" : "Último registro corporal";
    const days=new Set(d.workouts.map(w=>w.date)); let streak=0, cursor=new Date(); cursor.setHours(0,0,0,0);
    while(days.has(cursor.toISOString().slice(0,10))){streak++;cursor.setDate(cursor.getDate()-1);}
    $("statStreak").innerHTML=streak+' <small>días</small>';
    drawChart("weightChart",d.metrics);
  }
  function drawChart(target,metrics) {
    const el=$(target), points=metrics.filter(m=>m.weight!==null);
    if(points.length<2){el.innerHTML='<div class="empty-state">Añade al menos dos registros de peso<br>para visualizar tu evolución.</div>';return;}
    const vals=points.map(p=>p.weight), min=Math.min(...vals)-1, max=Math.max(...vals)+1, w=600,h=165,pad=28;
    const coords=vals.map((v,i)=>({x:pad+i*(w-2*pad)/(vals.length-1),y:h-pad-(v-min)/(max-min)*(h-2*pad)}));
    const path=coords.map((p,i)=>(i?"L":"M")+p.x+" "+p.y).join(" ");
    const area=path+" L "+coords[coords.length-1].x+" "+(h-pad)+" L "+coords[0].x+" "+(h-pad)+" Z";
    el.innerHTML='<svg class="chart-svg" viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none"><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e32636" stop-opacity=".28"/><stop offset="1" stop-color="#e32636" stop-opacity="0"/></linearGradient></defs><path d="'+area+'" fill="url(#chartFill)"/><path d="'+path+'" fill="none" stroke="#e32636" stroke-width="3" vector-effect="non-scaling-stroke"/>'+coords.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="4" fill="#e32636" stroke="#111" stroke-width="2"/>').join("")+'<text x="'+pad+'" y="'+(h-5)+'" class="chart-label">'+escapeHtml(fmtDate(points[0].date))+'</text><text x="'+(w-pad)+'" y="'+(h-5)+'" text-anchor="end" class="chart-label">'+escapeHtml(fmtDate(points[points.length-1].date))+'</text></svg>';
  }
  function renderWorkouts() {
    const d=userData(); $("workoutCount").textContent=d.workouts.length+" SESIONES";
    $("workoutList").innerHTML=d.workouts.length?d.workouts.map(w=>'<div class="history-item"><div class="history-date">'+new Date(w.date+"T12:00:00").getDate()+'<small>'+new Date(w.date+"T12:00:00").toLocaleDateString("es-ES",{month:"short"}).toUpperCase()+'</small></div><div class="history-detail"><b>'+escapeHtml(w.name)+'</b><div class="history-meta">'+fmtDate(w.date)+(w.duration?' · '+w.duration+' MIN':'')+'</div>'+(w.notes?'<p>'+escapeHtml(w.notes)+'</p>':'')+'</div><button class="delete-btn" data-remove="workouts" data-id="'+w.id+'" aria-label="Eliminar sesión">×</button></div>').join(""):'<div class="empty-state">Tus sesiones aparecerán aquí.</div>';
  }
  function renderMetrics() {
    const d=userData(); drawChart("progressChart",d.metrics);
    $("metricsTable").innerHTML=d.metrics.length?[...d.metrics].reverse().map(m=>'<tr><td>'+fmtDate(m.date)+'</td><td>'+(m.weight??"—")+'</td><td>'+(m.waist??"—")+'</td><td>'+(m.chest??"—")+'</td><td>'+(m.arm??"—")+'</td><td><button class="delete-btn" data-remove="metrics" data-id="'+m.id+'" aria-label="Eliminar registro">×</button></td></tr>').join(""):'<tr><td colspan="6" class="empty-cell">Todavía no hay registros.</td></tr>';
  }
  function renderRoutines() {
    const d=userData(), list=$("routineList");
    if (!list) return;
    list.innerHTML=d.routines.length?d.routines.map(r=>{
      if (Array.isArray(r.days)) {
        const trainingDays=r.days.filter(day=>day.exercises&&day.exercises.length);
        const summary=trainingDays.map(day=>'<div class="saved-day"><b>'+escapeHtml(day.label)+'</b><span>'+day.exercises.length+' ejercicios</span><ul>'+day.exercises.map(ex=>'<li>'+escapeHtml(ex.name)+' · '+ex.sets+'×'+escapeHtml(ex.reps)+' · RIR '+escapeHtml(ex.rir)+' · '+ex.rest+'s descanso</li>').join("")+'</ul></div>').join("");
        return '<article class="routine-card advanced-routine-card"><div class="panel-heading"><div><p class="eyebrow">'+escapeHtml(r.goal||"TRAINING PLAN")+'</p><h3>'+escapeHtml(r.name)+'</h3></div><button class="delete-btn" data-remove="routines" data-id="'+r.id+'" aria-label="Eliminar rutina">×</button></div><p class="muscles">'+trainingDays.length+' días de entrenamiento · '+r.days.length+' días planificados</p><div class="saved-week">'+summary+'</div></article>';
      }
      return '<article class="routine-card"><div class="panel-heading"><div><p class="eyebrow">TRAINING SPLIT</p><h3>'+escapeHtml(r.name)+'</h3></div><button class="delete-btn" data-remove="routines" data-id="'+r.id+'" aria-label="Eliminar rutina">×</button></div><p class="muscles">'+escapeHtml(r.muscles)+'</p><pre>'+escapeHtml(r.exercises||"Sin ejercicios añadidos todavía.")+'</pre></article>';
    }).join(""):'<div class="empty-state panel">Todavía no has creado ningún plan semanal.</div>';
    const total=$("routineTotal"); if(total) total.textContent=d.routines.length+" PROGRAMAS";
  }
  document.addEventListener("click",e=>{const btn=e.target.closest("[data-remove]");if(btn)removeItem(btn.dataset.remove,btn.dataset.id);});
  if(data.currentUser && currentUser()) enterApp();
})();