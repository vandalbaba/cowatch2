// === Cowatch – sağlam: fallback görseller, SFX, celebrate, finish, robust start ===

// Levels
const ROUNDS = [
  { total: 4,  cols: 2 },  // 2x2
  { total: 8,  cols: 4 },  // 4x2
  { total: 12, cols: 4 },  // 4x3
  { total: 18, cols: 6 },  // 6x3
  { total: 24, cols: 8 }   // 8x3
];

// Boyut + küçülme
const BASE_W = 220, BASE_H = 330, BASE_GAP = 30;
const SCALE_AFTER_FIRST = 1 / 1.3; // 2. turda 1.3 küçül
const SCALE_LATER       = 1 / 1.1; // 3.+ turlarda her tur 1.1 küçül

// ---- Gömülü SVG fallbacks ----
const svgURI = s => "data:image/svg+xml;utf8," + encodeURIComponent(s);
function cardSvg(bg1, bg2, emoji) {
  return svgURI(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 330">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect x="6" y="6" width="208" height="318" rx="18" fill="url(#g)" stroke="#5a3e1b" stroke-width="6"/>
  <text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle"
        font-size="120" font-family="system-ui,Segoe UI Emoji,Apple Color Emoji,Arial"> ${emoji} </text>
</svg>`);
}
const FALLBACK_FACE = cardSvg("#ffe0b3", "#e0a86a", "★");
const PALETTE = [
  ["#ffd6a5","#f7a872"], ["#c2fbd7","#8cd5b0"], ["#b8e1ff","#7bb8e8"],
  ["#fbe7a1","#f0c961"], ["#ffd3e0","#f0a7bf"], ["#e8d4ff","#c7a7ff"],
  ["#e3ffd9","#b5f3b0"], ["#ffe5c4","#f2b98a"], ["#c9e6ff","#9fd2ff"],
  ["#fff2b2","#ffd36a"]
];
const FALLBACK_SPRITES = PALETTE.map(c => cardSvg(c[0], c[1], "🐄"));
const FALLBACK_START = svgURI(`
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9b892"/>
      <stop offset="1" stop-color="#b08963"/>
    </linearGradient>
  </defs>
  <rect width="640" height="360" rx="24" fill="url(#bg)"/>
  <text x="50%" y="44%" text-anchor="middle" font-size="120"
        font-family="system-ui,Segoe UI Emoji,Apple Color Emoji">🐄</text>
  <text x="50%" y="78%" text-anchor="middle" font-size="24"
        font-family="system-ui" fill="#fff">Tap anywhere to start</text>
</svg>`);

// (Varsa) gerçek dosya yolların
const FACE_TEXTURE = "./images/card-front.png";
const SPRITES = [
  "./images/cow1.png","./images/cow2.png","./images/cow3.png","./images/cow4.png","./images/cow5.png",
  "./images/cow6.png","./images/cow7.png","./images/cow8.png","./images/cow9.png","./images/cow10.png",
  "./images/cow11.png","./images/cow12.png"
];

// Kısayol
const $ = s => document.querySelector(s);

// DOM
const app = $("#app"), banner = $("#banner");
const boardEl = $("#board"), roundEl = $("#round"), movesEl = $("#moves");
const restartBtn = $("#restart");
const startScreen = $("#start-screen"), startImg = $("#start-image");
const celebrate = $("#celebrate"), confettiWrap = $("#confetti");
const muteBtn = $("#mute-btn");
const finishEl = $("#finish"), finishConfetti = $("#confetti-finish");
const finishMovesSpan = $("#stat-moves"), finishTimeSpan = $("#stat-time");
const finishRestart = $("#finish-restart");

// State
let roundIndex = 0, lock = false, firstCard = null, matches = 0, moves = 0;
let totalMoves = 0, gameStartMs = 0;

// ===== Ses (tatlı SFX) =====
let audioCtx = null, sfxBus = null, SFX_ENABLED = true;
function ensureAudio(){
  if (!audioCtx){
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    sfxBus = audioCtx.createGain(); sfxBus.gain.value = 0.08; sfxBus.connect(audioCtx.destination);
  }
}
function tone(freq, dur=0.07, type='sine', vol=1, glideTo=null){
  if (!SFX_ENABLED) return;
  ensureAudio();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq; o.connect(g); g.connect(sfxBus);
  const t = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t+0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  if(glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t+dur);
  o.start(t); o.stop(t+dur);
}
function sfx(kind){
  if (!SFX_ENABLED) return;
  switch(kind){
    case 'flip':  tone(520,0.05,'triangle',0.7); break;
    case 'miss':  tone(320,0.08,'sine',0.7,260); break;
    case 'match': tone(640,0.10,'triangle',0.9,860); break;
    case 'start': tone(480,0.08,'sine',0.8); setTimeout(()=>tone(720,0.08,'sine',0.6),70); break;
    case 'win':   tone(660,0.09,'triangle',0.9); setTimeout(()=>tone(990,0.09,'triangle',0.8),90); setTimeout(()=>tone(1320,0.12,'triangle',0.7),180); break;
  }
}
function updateMuteUI(){ if (muteBtn) muteBtn.textContent = SFX_ENABLED ? '🔊' : '🔇'; }
muteBtn?.addEventListener('click', ()=>{ SFX_ENABLED=!SFX_ENABLED; audioCtx?.resume?.(); updateMuteUI(); });
window.addEventListener('keydown', e=>{ if (e.key.toLowerCase()==='m'){ SFX_ENABLED=!SFX_ENABLED; updateMuteUI(); } });

// ===== Utils =====
const shuffle = a => { for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]] } return a; };
const setHud = () => { roundEl.textContent = `Round: ${roundIndex+1}/${ROUNDS.length}`; movesEl.textContent = `Moves: ${moves}`; };
const mmss = ms => { const t=Math.max(0,Math.floor(ms/1000)); const m=Math.floor(t/60), s=t%60; return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`; };
const scaleForRound = r => (r<=0) ? 1 : (SCALE_AFTER_FIRST * Math.pow(SCALE_LATER, r-1));

// ===== Layout =====
function applyRoundSizing(){
  const cfg = ROUNDS[roundIndex], s = scaleForRound(roundIndex);
  let w = Math.round(BASE_W*s), h = Math.round(BASE_H*s), gap = Math.max(6, Math.round(BASE_GAP*s));
  boardEl.style.setProperty('--cols', cfg.cols);
  boardEl.style.setProperty('--card-w', `${w}px`);
  boardEl.style.setProperty('--card-h', `${h}px`);
  boardEl.style.setProperty('--gap', `${gap}px`);

  // Nazik sığdırma
  const rows = Math.ceil(cfg.total / cfg.cols);
  const boardW = boardEl.clientWidth || 800, maxH = Math.max(360, window.innerHeight - 160);
  const needW = cfg.cols*w + (cfg.cols-1)*gap, needH = rows*h + (rows-1)*gap;
  let k=1; if(needW>boardW) k=Math.min(k, boardW/needW); if(needH>maxH) k=Math.min(k, maxH/needH);
  if(k<1){ w=Math.floor(w*k); h=Math.floor(h*k); gap=Math.max(6, Math.floor(gap*k));
    boardEl.style.setProperty('--card-w', `${w}px`);
    boardEl.style.setProperty('--card-h', `${h}px`);
    boardEl.style.setProperty('--gap', `${gap}px`);
  }
}
function setGridAttrs({ total, cols }){ boardEl.dataset.size=total; boardEl.dataset.cols=cols; applyRoundSizing(); }

// ===== Deck / Cards (fallback'lı) =====
function buildDeck(totalPairs){
  const files = SPRITES.length ? SPRITES.slice() : [];
  const imgSrcForIndex = i => files.length ? files[i % files.length] : null;
  const pairs = [];
  for(let i=0;i<totalPairs;i++){
    const pairId = `pair_${i}_${Math.random().toString(36).slice(2,7)}`;
    pairs.push({
      pairId,
      primary: imgSrcForIndex(i),
      fallback: FALLBACK_SPRITES[i % FALLBACK_SPRITES.length]
    });
  }
  return shuffle(pairs.flatMap(p => [{...p}, {...p}]));
}
function makeCard(pairId, imgSrc, fallbackSrc){
  const card = document.createElement("div"); card.className = "card";
  const btn  = document.createElement("button");

  const face = document.createElement("div"); face.className = "face";
  const faceImg = document.createElement("img");
  faceImg.src = FACE_TEXTURE; faceImg.alt = "card front"; faceImg.draggable = false;
  faceImg.onerror = () => { faceImg.onerror=null; faceImg.src = FALLBACK_FACE; };
  face.appendChild(faceImg);

  const back = document.createElement("img");
  back.className="back"; back.alt="card"; back.draggable=false;
  back.src = imgSrc || fallbackSrc;
  back.onerror = () => { back.onerror=null; back.src = fallbackSrc; };

  btn.append(face, back); card.append(btn);
  btn.addEventListener("click", () => onFlip(card, pairId));
  return card;
}

// ===== Flip =====
function onFlip(card, key){
  if (lock || card.classList.contains("flipped")) return;
  sfx('flip'); audioCtx?.resume?.();
  card.classList.add("flipped");
  if (!firstCard){ firstCard = { card, key }; return; }

  moves++; totalMoves++; setHud();
  const second = { card, key };
  if (firstCard.key === second.key){
    sfx('match');
    firstCard.card.classList.add("matched"); second.card.classList.add("matched");
    firstCard = null; matches += 2;

    const done = (matches === ROUNDS[roundIndex].total);
    if (done){
      const last = (roundIndex === ROUNDS.length - 1);
      setTimeout(() => { sfx('win'); last ? showFinish() : showWinUI(); }, 450);
    }
  } else {
    sfx('miss'); lock = true;
    setTimeout(() => {
      firstCard.card.classList.remove("flipped");
      second.card.classList.remove("flipped");
      firstCard = null; lock = false;
    }, 650);
  }
}

// ===== Round flow =====
function startRound(){
  const cfg = ROUNDS[roundIndex];
  matches=0; moves=0; firstCard=null; lock=false;
  hideWinUI(); hideFinish();
  setHud(); setGridAttrs(cfg);
  boardEl.innerHTML = "";

  const deck = buildDeck(cfg.total/2);
  deck.forEach(d => { if (d.primary){ const i = new Image(); i.src = d.primary; } }); // preload
  deck.forEach(({pairId, primary, fallback}) => boardEl.appendChild(makeCard(pairId, primary, fallback)));

  applyRoundSizing();
}
function restartGame(){ roundIndex=0; totalMoves=0; gameStartMs=Date.now(); startRound(); }
function nextRound(){ roundIndex = (roundIndex < ROUNDS.length-1) ? roundIndex+1 : 0; startRound(); }

// ===== Celebrate =====
const EMOJIS=["🎉","✨","🐄","🎊","⭐","🥳","🌟","💫"];
function launchConfetti(el, n=64){
  if (!el) return; el.innerHTML="";
  const w = window.innerWidth;
  for(let i=0;i<n;i++){
    const s=document.createElement("span");
    s.className="confetti";
    s.textContent=EMOJIS[Math.floor(Math.random()*EMOJIS.length)];
    s.style.left=`${Math.random()*w}px`;
    s.style.animationDuration=`${2.6+Math.random()*1.2}s`;
    s.style.animationDelay=`${Math.random()*0.6}s`;
    el.appendChild(s);
  }
}
function showWinUI(){
  if (!celebrate) return;
  celebrate.hidden=false; launchConfetti(confettiWrap,64);
  const btn=document.getElementById("next");
  if (btn){
    const clone=btn.cloneNode(true); btn.replaceWith(clone);
    clone.addEventListener("click", nextRound, { once:true }); clone.focus();
  }
}
function hideWinUI(){ if(!celebrate)return; celebrate.hidden=true; confettiWrap&&(confettiWrap.innerHTML=""); }

// ===== Finish =====
function showFinish(){
  const ms = Date.now()-gameStartMs;
  finishMovesSpan && (finishMovesSpan.textContent=String(totalMoves));
  finishTimeSpan  && (finishTimeSpan.textContent = mmss(ms));
  if (finishEl){ finishEl.hidden=false; launchConfetti(finishConfetti,80); }
  else alert(`Game Complete!\nMoves: ${totalMoves}\nTime: ${mmss(ms)}`);
}
function hideFinish(){ if(!finishEl)return; finishEl.hidden=true; finishConfetti&&(finishConfetti.innerHTML=""); }
finishRestart?.addEventListener("click", ()=>{ hideFinish(); restartGame(); });

// ===== Start (görseli sağlamlaştır) =====
function ensureStartArtwork(){
  if (!startImg) return;
  const fallback = () => {
    startImg.style.display = "block";
    startImg.src = FALLBACK_START;           // gömülü SVG
    const fb = document.getElementById("start-fallback");
    if (fb) fb.hidden = true;
  };
  // Sayfa yüklenene kadar hata oluştuysa:
  if (startImg.complete && startImg.naturalWidth === 0){ fallback(); }
  // Sonradan hata olursa:
  startImg.addEventListener("error", fallback, { once:true });
  // Başarılı yüklenirse metni gizle
  startImg.addEventListener("load", () => {
    const fb = document.getElementById("start-fallback");
    if (fb) fb.hidden = true;
  }, { once:true });
}
function bindStart(){
  ensureStartArtwork();
  const boot = () => {
    startScreen && (startScreen.style.display="none");
    app.hidden=false; banner.hidden=false;
    gameStartMs=Date.now(); sfx('start'); restartGame();
  };
  startScreen?.addEventListener("click", boot, { once:true });
  const hit = document.getElementById("start-hitarea");
  hit?.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " "){ e.preventDefault(); boot(); }
  });
  startImg?.addEventListener("click", boot, { once:true });
}

// ===== Resize =====
const ro = new ResizeObserver(() => applyRoundSizing());
window.addEventListener("resize", applyRoundSizing);

// ===== Bind UI =====
function bindUI(){
  restartBtn?.addEventListener("click", restartGame);
  document.getElementById("next")?.addEventListener("click", nextRound);
  bindStart();
  ro.observe(boardEl);
  document.addEventListener("dragstart", e => { if (e.target instanceof HTMLImageElement) e.preventDefault(); });
  updateMuteUI();
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", bindUI) : bindUI();
