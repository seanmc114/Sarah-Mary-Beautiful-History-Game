// History for Sarah Mary Beautiful — Levels + TTS + Speech Input
(()=>{
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));

  // ----- CONFIG -----
  const CONFIG = {
    title: "History for Sarah Mary Beautiful",
    QUESTIONS_PER_RUN: 10,
    PENALTY_SECONDS: 30,
    UNLOCKS: { L2: 90, L3: 85 } // thresholds in seconds for unlocks
  };

  // ----- LEVEL DATA (one word / short phrase answers) -----
  const LEVELS = {
    L1: {
      label: "Level 1 — The Historian & Archaeologist",
      items: [
        {en:"Person who studies the past using artefacts", ans:["archaeologist","archeologist"]},
        {en:"Scientist who studies written sources", ans:["historian"]},
        {en:"Evidence from the time", ans:["primary source","primary"]},
        {en:"Evidence made later", ans:["secondary source","secondary"]},
        {en:"Being unfair or one-sided", ans:["bias","biased"]},
        {en:"Putting events in order", ans:["chronology","chronological order"]},
        {en:"Method: dating with tree rings", ans:["dendrochronology","tree rings"]},
        {en:"Method: dating with carbon-14", ans:["radiocarbon","carbon-14","c14","carbon dating"]},
        {en:"Layers of soil over time", ans:["stratigraphy","strata"]},
        {en:"Place where archaeologists dig", ans:["excavation","dig"]},
        {en:"Object made by humans", ans:["artefact","artifact"]},
        {en:"Time before writing", ans:["prehistory"]},
        {en:"Photograph taken from above", ans:["aerial photograph","aerial photo"]}
      ]
    },
    L2: {
      label: "Level 2 — Early Christian Ireland & Middle Ages",
      items: [
        {en:"Person who copies manuscripts", ans:["scribe","monk"]},
        {en:"Religious community where monks lived", ans:["monastery","abbey"]},
        {en:"Tall stone building for refuge", ans:["round tower","bell tower"]},
        {en:"Decorated writing with gold", ans:["illumination","illuminated"]},
        {en:"Famous Irish medieval book", ans:["book of kells","the book of kells"]},
        {en:"Leader of a monastery", ans:["abbot"]},
        {en:"System of land and loyalty", ans:["feudalism","feudal system"]},
        {en:"Peasant farmer in Middle Ages", ans:["serf","peasant"]},
        {en:"Deadly 14th-century disease", ans:["black death","plague","the plague"]},
        {en:"Fortified stone building", ans:["castle","keep"]}
      ]
    },
    L3: {
      label: "Level 3 — Renaissance & Age of Exploration",
      items: [
        {en:"Inventor of the printing press in Europe", ans:["johannes gutenberg","gutenberg"]},
        {en:"Renaissance city in Italy", ans:["florence"]},
        {en:"Artist of the Mona Lisa", ans:["leonardo da vinci","da vinci","leonardo"]},
        {en:"Sculptor of David", ans:["michelangelo"]},
        {en:"Art technique for depth", ans:["perspective"]},
        {en:"Religious movement begun by Luther", ans:["reformation","the reformation"]},
        {en:"Church pardon sold for money", ans:["indulgence","indulgences"]},
        {en:"Luther's list of complaints", ans:["95 theses","ninety five theses","ninety-five theses"]},
        {en:"Light, fast sailing ship", ans:["caravel","caravela"]},
        {en:"Instrument used to find latitude", ans:["astrolabe"]},
        {en:"Explorer who reached the Americas", ans:["christopher columbus","columbus"]},
        {en:"Led first circumnavigation (expedition)", ans:["ferdinand magellan","magellan"]},
        {en:"Treaty dividing the New World", ans:["treaty of tordesillas","tordesillas"]}
      ]
    }
  };

  // ----- VOICE (TTS) -----
  const VOICE = {
    enabled: 'speechSynthesis' in window,
    english: null,
    init(){
      if(!this.enabled) return;
      const pick = () => {
        const voices = speechSynthesis.getVoices();
        this.english = voices.find(v=>/^(en-IE|en-GB|en-US)/i.test(v.lang)) || voices.find(v=>/^en/i.test(v.lang)) || voices[0] || null;
      };
      pick(); window.speechSynthesis.onvoiceschanged = pick;
    },
    speak(text){
      if(!this.enabled || !text) return;
      const u = new SpeechSynthesisUtterance(text);
      if (this.english) { u.voice = this.english; u.lang = this.english.lang; }
      try { speechSynthesis.cancel(); } catch(e){}
      speechSynthesis.speak(u);
    }
  };
  VOICE.init();

  // ----- Speech Recognition (SR) -----
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  const srSupported = !!SR;
  async function ensureMicPermission(){
    try{ if (navigator.mediaDevices?.getUserMedia){ const s = await navigator.mediaDevices.getUserMedia({audio:true}); (s.getTracks()||[]).forEach(t=>t.stop()); } }catch(e){}
    return true;
  }

  // ----- Best scores & unlocks -----
  function bestKey(level){ return `history_smb_best_${level}`; }
  function getBest(level){ const v = localStorage.getItem(bestKey(level)); return v ? parseFloat(v) : null; }
  function saveBest(level, score){
    const cur = getBest(level); const best = (cur == null || score < cur) ? score : cur;
    try { localStorage.setItem(bestKey(level), best.toString()); } catch(e){}
  }
  function isUnlocked(level){
    if (level === "L1") return true;
    if (level === "L2") { const b1 = getBest("L1"); return (b1!=null && b1 <= CONFIG.UNLOCKS.L2); }
    if (level === "L3") { const b2 = getBest("L2"); return (b2!=null && b2 <= CONFIG.UNLOCKS.L3); }
    return false;
  }

  // ----- UI: Levels -----
  function renderLevels(){
    const host = $("#levels"); host.innerHTML = "";
    host.appendChild(makeLevelBtn("L1", LEVELS.L1.label));
    host.appendChild(makeLevelBtn("L2", `${LEVELS.L2.label} (Target ≤ ${CONFIG.UNLOCKS.L2}s)`));
    host.appendChild(makeLevelBtn("L3", `${LEVELS.L3.label} (Target ≤ ${CONFIG.UNLOCKS.L3}s)`));
  }
  function makeLevelBtn(levelKey, label){
    const btn = document.createElement("button");
    btn.className = "mode-btn";
    const locked = !isUnlocked(levelKey);
    btn.disabled = locked;
    const icon = locked ? "🔒" : "🔓";
    const best = getBest(levelKey);
    btn.textContent = `${icon} ${label}${best!=null ? " — Best: "+best.toFixed(1)+"s" : ""}`;
    btn.onclick = () => { if (!locked) startLevel(levelKey); };
    return btn;
  }

  // ----- Game Flow -----
  let currentLevel = null, startTime = 0, timerId = null;

  document.title = CONFIG.title;
  const h1 = document.querySelector("h1");
  if (h1) h1.innerHTML = `<span class="turbo">TURBO</span>: ${CONFIG.title}`;
  renderLevels();

  function startLevel(levelKey){
    currentLevel = levelKey;
    $("#menu").style.display = "none";
    $("#game").style.display = "block";
    $("#results").innerHTML = "";
    $("#back-button").style.display = "none";
    setMsg("");

    const pool = (LEVELS[levelKey]?.items || []).map(x => ({ prompt: x.en, answers: x.ans }));
    shuffle(pool);
    const quiz = pool.slice(0, CONFIG.QUESTIONS_PER_RUN);

    const qwrap = $("#questions"); qwrap.innerHTML = "";

    const vbar = $("#voice-bar");
    if (VOICE.enabled) {
      vbar.style.display = "flex";
      $("#read-all").onclick = () => {
        let i = 0; const items = quiz.map(q => q.prompt);
        const next = () => { if (i >= items.length) return; VOICE.speak(items[i]); i++; setTimeout(next, 1600); };
        next();
      };
    } else vbar.style.display = "none";

    quiz.forEach((q,i) => {
      const row = document.createElement("div");
      row.className = "q";

      const promptRow = document.createElement("div"); promptRow.className = "prompt-row";
      const p = document.createElement("div"); p.className = "prompt"; p.textContent = `${i+1}. ${q.prompt}`;

      const spk = document.createElement("button"); spk.className = "icon-btn"; spk.textContent = "🔊"; spk.title = "Read this question";
      spk.onclick = ()=> VOICE.speak(q.prompt);

      const mic = document.createElement("button"); mic.className = "icon-btn"; mic.textContent = "🎤"; mic.title = srSupported ? "Dictate answer (English)" : "Speech recognition not supported";
      const input = document.createElement("input"); input.type = "text"; input.placeholder = "Type or dictate answer (one word/short phrase)";

      if (srSupported) {
        mic.onclick = async ()=>{
          try { speechSynthesis.cancel(); } catch(e){}
          await ensureMicPermission();
          const rec = new SR(); rec.lang = "en-IE"; rec.interimResults = false; rec.maxAlternatives = 1;
          mic.disabled = true; mic.textContent = "⏺️…";
          rec.onresult = e => { const said = e.results?.[0]?.[0]?.transcript || ""; input.value = said; };
          rec.onerror = ()=>{}; rec.onend = ()=>{ mic.disabled=false; mic.textContent="🎤"; };
          try { rec.start(); } catch(e) { mic.disabled=false; mic.textContent="🎤"; }
        };
      } else mic.disabled = true;

      promptRow.appendChild(p); promptRow.appendChild(spk); promptRow.appendChild(mic);
      row.appendChild(promptRow); row.appendChild(input); qwrap.appendChild(row);

      input.addEventListener('focus', ()=>{ const a = $("#auto-read"); if(a && a.checked) VOICE.speak(q.prompt); });
    });

    $("#submit").onclick = () => checkAnswers(quiz);
    $("#back-button").onclick = ()=>{ $("#game").style.display = "none"; $("#menu").style.display = "block"; renderLevels(); };
    startTimer();
  }

  function startTimer(){
    startTime = performance.now();
    $("#timer").textContent = "Time: 0s";
    clearInterval(timerId);
    timerId = setInterval(()=>{
      const e = (performance.now() - startTime)/1000;
      $("#timer").textContent = `Time: ${e.toFixed(1)}s`;
    }, 100);
  }
  function stopTimer(){ clearInterval(timerId); }
  function setMsg(t){ const m = $("#msg"); if (m) m.textContent = t || ""; }

  function checkAnswers(quiz){
    stopTimer();
    const inputs = $$("#questions .q input");
    let correct = 0; const items = [];
    inputs.forEach((inp,i)=>{
      const ok = matchesAny(norm(inp.value), quiz[i].answers);
      inp.classList.remove("good","bad"); inp.classList.add(ok ? "good" : "bad");
      if (ok) correct++;
      const li = document.createElement("li");
      li.className = ok ? "correct" : "incorrect";
      const show = Array.isArray(quiz[i].answers) ? quiz[i].answers[0] : quiz[i].answers;
      li.textContent = `${i+1}. ${quiz[i].prompt} → ${show}`;
      items.push(li);
    });
    const elapsed = (performance.now() - startTime)/1000;
    const penalty = (quiz.length - correct) * CONFIG.PENALTY_SECONDS;
    const finalTime = elapsed + penalty;

    const results = $("#results");
    const summary = document.createElement("div");
    summary.className = "result-summary";
    summary.innerHTML = [
      `<div class="final-time">🏁 Final Time: ${finalTime.toFixed(1)}s</div>`,
      `<div class="line">✅ Correct: ${correct}/${quiz.length}</div>`,
      penalty>0 ? `<div class="line">⏱️ Penalty: +${penalty}s (${CONFIG.PENALTY_SECONDS}s per incorrect)</div>` : ``
    ].join("");

    const ul = document.createElement("ul"); items.forEach(li => ul.appendChild(li));
    results.innerHTML = ""; results.appendChild(summary); results.appendChild(ul);

    if (VOICE.enabled) VOICE.speak(`You got ${correct} out of ${quiz.length}. Final time ${finalTime.toFixed(1)} seconds.`);

    $("#back-button").style.display = "inline-block";

    const level = currentLevel;
    if (level) saveBest(level, finalTime);
    renderLevels();
  }

  // ----- Helpers -----
  function norm(s){
    return (s||"").toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[“”"'()]/g,"")
      .replace(/\s+/g," ").trim();
  }
  function matchesAny(user, answers){
    const list = Array.isArray(answers) ? answers : [answers];
    return list.some(ans => norm(ans) === user);
  }
  function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } }

})();