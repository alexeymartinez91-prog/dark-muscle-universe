(() => {
  const STORE="darkMuscleUniverse_v1";
  const $=id=>document.getElementById(id);
  const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const exercises=[
    {name:"Press banca con barra",muscle:"Pecho",secondary:"Tríceps, deltoide anterior",equipment:"Barra",type:"Compuesto",technique:"Apoya los pies, retrae y estabiliza las escápulas, baja la barra con control hacia la zona media-baja del pecho y empuja manteniendo muñecas alineadas.",mistakes:"Rebotar la barra, despegar los glúteos o abrir los codos en exceso."},
    {name:"Press inclinado con mancuernas",muscle:"Pecho",secondary:"Deltoide anterior, tríceps",equipment:"Mancuernas",type:"Compuesto",technique:"Banco con inclinación moderada, escápulas estables y recorrido controlado. Baja las mancuernas a ambos lados del pecho sin perder tensión.",mistakes:"Usar demasiada inclinación, chocar las mancuernas o acortar el recorrido."},
    {name:"Aperturas en polea",muscle:"Pecho",secondary:"Deltoide anterior",equipment:"Polea",type:"Aislamiento",technique:"Coloca las poleas a la altura adecuada, mantén una ligera flexión de codos y junta los brazos describiendo un arco sin encoger hombros.",mistakes:"Convertirlo en un press, balancear el tronco o forzar el estiramiento."},
    {name:"Press de pecho en máquina",muscle:"Pecho",secondary:"Tríceps, deltoide anterior",equipment:"Máquina",type:"Compuesto",technique:"Ajusta el asiento para que las empuñaduras queden aproximadamente a media altura del pecho. Empuja sin bloquear bruscamente los codos.",mistakes:"Asiento mal ajustado, hombros adelantados o rebote al final del recorrido."},
    {name:"Jalón al pecho",muscle:"Espalda",secondary:"Bíceps, braquial",equipment:"Polea",type:"Compuesto",technique:"Inicia con hombros controlados, lleva los codos hacia abajo y acerca la barra a la parte alta del pecho sin balancearte.",mistakes:"Tirar tras nuca, usar impulso o convertirlo en un remo reclinado."},
    {name:"Remo con barra",muscle:"Espalda",secondary:"Bíceps, deltoide posterior",equipment:"Barra",type:"Compuesto",technique:"Inclina el torso con columna neutra, fija el tronco y lleva la barra hacia el abdomen manteniendo los codos bajo control.",mistakes:"Redondear la espalda, dar tirones o extender el tronco para mover más peso."},
    {name:"Remo bajo en polea",muscle:"Espalda",secondary:"Bíceps, deltoide posterior",equipment:"Polea",type:"Compuesto",technique:"Siéntate estable, inicia el movimiento con las escápulas y lleva los codos atrás sin balancear el torso.",mistakes:"Encoger hombros, tirar solo con brazos o exagerar la inclinación del tronco."},
    {name:"Remo con mancuerna a una mano",muscle:"Espalda",secondary:"Bíceps, deltoide posterior",equipment:"Mancuernas",type:"Compuesto",technique:"Apoya una mano y rodilla, mantén el tronco estable y dirige el codo hacia la cadera llevando la mancuerna cerca del cuerpo.",mistakes:"Rotar el tronco, encoger el hombro o tirar hacia el pecho sin control."},
    {name:"Press militar",muscle:"Hombros",secondary:"Tríceps, core",equipment:"Barra",type:"Compuesto",technique:"Aprieta glúteos y abdomen, coloca la barra a la altura de clavículas y empuja verticalmente manteniendo el recorrido cerca de la cara.",mistakes:"Arquear excesivamente la zona lumbar o perder la estabilidad del tronco."},
    {name:"Elevación lateral con mancuernas",muscle:"Hombros",secondary:"Trapecio superior",equipment:"Mancuernas",type:"Aislamiento",technique:"Eleva los brazos en el plano escapular con codos ligeramente flexionados y controla la bajada sin balanceo.",mistakes:"Impulsarse con piernas, elevar demasiado alto o usar cargas que obliguen a balancear."},
    {name:"Face pull",muscle:"Hombros",secondary:"Deltoide posterior, rotadores externos",equipment:"Polea",type:"Aislamiento",technique:"Coloca la polea a la altura de la cara, tira hacia frente separando las manos y mantén los codos elevados sin arquear la espalda.",mistakes:"Tirar hacia el pecho, usar demasiado peso o encoger hombros."},
    {name:"Pájaros en máquina",muscle:"Hombros",secondary:"Trapecio medio",equipment:"Máquina",type:"Aislamiento",technique:"Ajusta el asiento, apoya el pecho y abre los brazos con control enfocándote en el deltoide posterior.",mistakes:"Impulsar el tronco o convertir el movimiento en un remo."},
    {name:"Curl de bíceps con barra",muscle:"Bíceps",secondary:"Braquial, braquiorradial",equipment:"Barra",type:"Aislamiento",technique:"Mantén codos cerca del cuerpo, flexiona sin mover hombros y baja lentamente hasta casi extender por completo.",mistakes:"Balancear la espalda, adelantar codos o dejar caer la barra."},
    {name:"Curl inclinado con mancuernas",muscle:"Bíceps",secondary:"Braquial",equipment:"Mancuernas",type:"Aislamiento",technique:"Apoya la espalda en banco inclinado, deja los brazos detrás del torso y flexiona sin adelantar los hombros.",mistakes:"Usar impulso, recortar la extensión o forzar el hombro."},
    {name:"Curl martillo",muscle:"Bíceps",secondary:"Braquial, braquiorradial",equipment:"Mancuernas",type:"Aislamiento",technique:"Mantén agarre neutro, codos estables y sube las mancuernas sin rotar las muñecas.",mistakes:"Balancear el cuerpo o separar excesivamente los codos."},
    {name:"Curl de bíceps en polea",muscle:"Bíceps",secondary:"Braquial",equipment:"Polea",type:"Aislamiento",technique:"Mantén tensión continua, fija los codos y realiza flexión y extensión completas con control.",mistakes:"Mover los hombros o usar el tronco para iniciar cada repetición."},
    {name:"Extensión de tríceps en polea",muscle:"Tríceps",secondary:"Ancóneo",equipment:"Polea",type:"Aislamiento",technique:"Fija los codos junto al torso y extiende el antebrazo hasta contraer el tríceps sin mover los hombros.",mistakes:"Separar los codos, inclinar todo el cuerpo o perder tensión al subir."},
    {name:"Extensión de tríceps por encima de la cabeza",muscle:"Tríceps",secondary:"Deltoide estabilizador",equipment:"Polea",type:"Aislamiento",technique:"Coloca los brazos elevados, flexiona los codos llevando las manos detrás de la cabeza y extiende manteniendo los brazos estables.",mistakes:"Abrir los codos en exceso o arquear la zona lumbar."},
    {name:"Press francés",muscle:"Tríceps",secondary:"Deltoide estabilizador",equipment:"Barra",type:"Aislamiento",technique:"Tumbado, flexiona los codos llevando la barra hacia la zona superior de la cabeza y extiende sin mover los hombros.",mistakes:"Abrir codos sin control o usar una carga que comprometa la articulación."},
    {name:"Sentadilla",muscle:"Piernas",secondary:"Glúteos, core",equipment:"Barra",type:"Compuesto",technique:"Apoya todo el pie, bracea el abdomen y desciende entre las caderas manteniendo una trayectoria estable y profundidad tolerable.",mistakes:"Levantar talones, perder control lumbar o dejar colapsar las rodillas."},
    {name:"Prensa de piernas",muscle:"Piernas",secondary:"Glúteos",equipment:"Máquina",type:"Compuesto",technique:"Coloca los pies estables, baja la plataforma hasta donde mantengas la pelvis apoyada y empuja sin bloquear las rodillas.",mistakes:"Despegar la pelvis, rebotar abajo o bloquear con violencia."},
    {name:"Peso muerto rumano",muscle:"Piernas",secondary:"Glúteos, erectores espinales",equipment:"Barra",type:"Compuesto",technique:"Flexiona ligeramente las rodillas, lleva la cadera atrás y baja la carga pegada a las piernas manteniendo columna neutra.",mistakes:"Convertirlo en sentadilla, alejar la barra o redondear la espalda."},
    {name:"Extensión de cuádriceps",muscle:"Piernas",secondary:"—",equipment:"Máquina",type:"Aislamiento",technique:"Alinea el eje de la máquina con la rodilla y extiende de forma controlada, manteniendo la pelvis estable.",mistakes:"Ajuste incorrecto, rebotes o soltar la bajada."},
    {name:"Hip thrust",muscle:"Glúteos",secondary:"Isquiosurales, core",equipment:"Barra",type:"Compuesto",technique:"Apoya la parte alta de la espalda, coloca los pies estables y extiende la cadera hasta alinear tronco y muslos sin hiperextender la espalda.",mistakes:"Empujar con la zona lumbar o colocar los pies demasiado lejos."},
    {name:"Abducción de cadera",muscle:"Glúteos",secondary:"Glúteo medio y menor",equipment:"Máquina",type:"Aislamiento",technique:"Mantén la pelvis estable y separa las rodillas con control, evitando impulsos y recorridos forzados.",mistakes:"Balancear el tronco o usar rebotes."},
    {name:"Crunch en polea",muscle:"Abdominales",secondary:"—",equipment:"Polea",type:"Aislamiento",technique:"Flexiona el tronco acercando costillas y pelvis, mantén la cadera estable y controla la vuelta.",mistakes:"Tirar solo con brazos o convertirlo en una bisagra de cadera."},
    {name:"Elevación de gemelos de pie",muscle:"Gemelos",secondary:"Sóleo",equipment:"Máquina",type:"Aislamiento",technique:"Desciende hasta un estiramiento cómodo y eleva el talón al máximo controlando ambas fases.",mistakes:"Rebotar, recorrido corto o flexionar las rodillas para impulsarse."},
    {name:"Dominadas",muscle:"Espalda",secondary:"Bíceps, braquial",equipment:"Peso corporal",type:"Compuesto",technique:"Inicia desde una posición activa, lleva los codos hacia abajo y sube sin balanceos hasta superar la barra con control.",mistakes:"Kipping involuntario, medio recorrido o encoger hombros sin control."}
  ];
  const search=$("librarySearch"),muscle=$("libraryMuscle"),equipment=$("libraryEquipment"),grid=$("exerciseLibraryGrid");
  if(!grid)return;
  function videoUrl(ex){return "https://www.youtube.com/results?search_query="+encodeURIComponent(ex.name+" técnica demostración ejercicio");}
  function render(){
    const q=(search.value||"").trim().toLowerCase(),m=muscle.value,e=equipment.value;
    const filtered=exercises.filter(x=>(!q||(x.name+" "+x.muscle+" "+x.secondary+" "+x.equipment).toLowerCase().includes(q))&&(!m||x.muscle===m)&&(!e||x.equipment===e));
    $("libraryResultCount").textContent=filtered.length+" EJERCICIOS";
    grid.innerHTML=filtered.length?filtered.map((x)=>'<article class="library-card"><div class="library-card-top"><div><p class="eyebrow">'+safe(x.muscle)+' · '+safe(x.type)+'</p><h3>'+safe(x.name)+'</h3></div><span class="library-tag">'+safe(x.equipment)+'</span></div><div class="library-meta">Músculos secundarios: '+safe(x.secondary)+'</div><div class="library-detail"><b>TÉCNICA</b><p>'+safe(x.technique)+'</p></div><div class="library-detail"><b>ERRORES FRECUENTES</b><p>'+safe(x.mistakes)+'</p></div><div class="library-actions"><a href="'+safe(videoUrl(x))+'" target="_blank" rel="noopener noreferrer">▶ VER DEMOSTRACIÓN</a><button type="button" data-add-exercise="'+safe(x.name)+'" data-muscle="'+safe(x.muscle)+'">＋ AÑADIR AL PLAN</button></div></article>').join(""):'<div class="library-empty">No hay ejercicios con esos filtros. Prueba otra búsqueda.</div>';
  }
  function read(){try{return JSON.parse(localStorage.getItem(STORE))||{};}catch{return {};}}
  function write(d){localStorage.setItem(STORE,JSON.stringify(d));}
  function refreshPlans(){
    const data=read(),plans=(data.routines||[]).filter(r=>r.userId===data.currentUser&&Array.isArray(r.days));
    const rs=$("libraryRoutineSelect"),ds=$("libraryDaySelect"),previous=rs.value;
    rs.innerHTML='<option value="">Selecciona un programa</option>'+plans.map(r=>'<option value="'+safe(r.id)+'">'+safe(r.name)+'</option>').join("");
    if(plans.some(r=>r.id===previous))rs.value=previous;
    updateDays();
  }
  function updateDays(){
    const data=read(),routine=(data.routines||[]).find(r=>r.id===$("libraryRoutineSelect").value&&r.userId===data.currentUser),ds=$("libraryDaySelect");
    const active=(routine?.days||[]).filter(d=>Array.isArray(d.exercises));
    ds.innerHTML=active.length?active.map(d=>'<option value="'+safe(d.key)+'">'+safe(d.label)+'</option>').join(""):'<option value="">No hay días disponibles</option>';
    ds.disabled=!active.length;
    $("libraryAddHint").textContent=active.length?"Pulsa «Añadir al plan» en cualquier ejercicio para incorporarlo al día seleccionado.":"Guarda primero un programa semanal con al menos un día activo en Rutinas.";
  }
  grid.addEventListener("click",e=>{
    const btn=e.target.closest("[data-add-exercise]");if(!btn)return;
    const data=read(),routine=(data.routines||[]).find(r=>r.id===$("libraryRoutineSelect").value&&r.userId===data.currentUser),day=routine?.days.find(d=>d.key===$("libraryDaySelect").value);
    if(!routine||!day){$("libraryAddHint").textContent="Selecciona un programa y un día antes de añadir ejercicios.";return;}
    day.exercises=Array.isArray(day.exercises)?day.exercises:[];
    day.exercises.push({name:btn.dataset.addExercise,muscle:btn.dataset.muscle,sets:3,reps:"8-12",rir:2,rest:120});
    write(data);
    $("libraryAddHint").textContent="Añadido: "+btn.dataset.addExercise+" → "+routine.name+" / "+day.label+".";
    window.dispatchEvent(new Event("darkmuscle:data-updated"));
  });
  [search,muscle,equipment].forEach(el=>el.addEventListener("input",render));
  $("libraryRoutineSelect").addEventListener("change",updateDays);
  window.addEventListener("darkmuscle:data-updated",refreshPlans);
  window.addEventListener("storage",refreshPlans);
  render();refreshPlans();
})();