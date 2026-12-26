/* =====================================================================
   60_ui.js  —  DOM refs, overlays, pointer lock, input, touch, progress
   ===================================================================== */
var el = {};
(function collectEls(){
  var ids = ['crosshair','hud','timer','challengeState','runState','exitState','buttonsState','fps','levelTag','levelNum','levelName','objective','hintPanel','hintText','helpMore',
    'subtitle','subText','flash','titleCard','titleSmall','titleBig','fade','tpFlash','overlay','card',
    'menuView','menuMain','primaryBtn','menuLevelsBtn','menuAchBtn','menuOptionsBtn','menuHowBtn','menuProgress','menuAchCount','menuCard','menuCleared','menuGold','menuAch2','menuTotal','menuQuote',
    'menuLevels','levelGrid','levelsCleared','menuLevelsBack','menuOptions','optSens','optSensVal','optFov','optFovVal','optVol','optVolVal','optInvert','optChallenge','optAdaptive','optRecursion','menuResetBtn','menuOptionsBack',
    'menuHow','menuHowBack','menuAch','achList','menuAchBack','pauseView','pauseSub','pauseHint','resumeBtn','restartBtn','pauseMenuBtn',
    'winView','winNum','winMedal','winStats','winSub','nextBtn','replayBtn','winMenuBtn','toast',
    'controls','basics','controlsPause','basicsPause','touch','joy','joyKnob','tBlue','tOrange','tJump','tGrab','tCrouch','tPause'];
  for(var i = 0; i < ids.length; i++) el[ids[i]] = $(ids[i]);
})();

var PROGRESS_KEY = 'portalweb_v4';
var OLD_PROGRESS_KEY = 'portalweb_v3_progress';
var flashUntil = 0, toastUntil = 0;
var pendingSay = null, subUntil = 0, titleUntil = 0;
var audioUnlocked = false;

var IS_TOUCH = (function(){
  try {
    if(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) return true;
  } catch(e){}
  var nt = 0, ua = '';
  try { nt = (typeof navigator !== 'undefined' && navigator.maxTouchPoints) || 0; } catch(e){ nt = 0; }
  try { ua = (typeof navigator !== 'undefined' && navigator.userAgent) || ''; } catch(e){ ua = ''; }
  if(nt > 0 && /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua)) return true;
  if(/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  return false;
})();

var lockAvailable = !IS_TOUCH && !!(canvas.requestPointerLock);

var settings = { sens:1, fov:78, invertY:false, volume:0.7, muted:false, challenge:false, adaptive:true, recursion:true };

var ACH = [
  { id:'first_portal', ico:'P', name:'Walker of Worlds', desc:'Place your first portal' },
  { id:'first_teleport', ico:'T', name:'In One End...', desc:'Travel through a portal' },
  { id:'first_button_cube', ico:'C', name:'Cube Button', desc:'Hold down a red button or plate with a cube' },
  { id:'fizzled', ico:'E', name:'Emancipated', desc:'Let an emancipation grid wipe your portals or dissolve a cube' },
  { id:'long_fling', ico:'F', name:'Fling Thing', desc:'Teleport at 14 m/s or faster' },
  { id:'clean_run', ico:'S', name:'Spotless', desc:'Clear a chamber without dying' },
  { id:'all_complete', ico:'A', name:'Test Subjects Wanted', desc:'Clear all ' + LEVELS.length + ' test chambers' },
  { id:'gold_5', ico:'5', name:'Overachiever', desc:'Earn gold on 5 test chambers' },
  { id:'gold_all', ico:'G', name:'Perfection', desc:'Earn gold on every test chamber' },
  { id:'challenge_gold', ico:'!', name:'Against the Clock', desc:'Earn a gold medal with Challenge Mode on' }
];

/* ---------- touch state ---------- */
var touchMove = { x:0, y:0 };
var touchJoy = { id:null, ox:0, oy:0 };
var touchLook = { id:null, x:0, y:0 };
var JOY_R = 50;

function pad2(n){ return (n < 10 ? '0' : '') + n; }
function fmtTime(t){ if(!(t >= 0)) t = 0; var m = Math.floor(t / 60), s = t - m * 60; return pad2(m) + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
function escapeHtml(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/* ---------- medals ---------- */
function medalFor(idx, time){
  var L = LEVELS[idx];
  if(!L || !L.par || !(time >= 0)) return 'none';
  if(time <= L.par[0]) return 'gold';
  if(time <= L.par[1]) return 'silver';
  if(time <= L.par[2]) return 'bronze';
  return 'none';
}
function medalWord(m){ return m === 'gold' ? 'GOLD' : m === 'silver' ? 'SILVER' : m === 'bronze' ? 'BRONZE' : 'NONE'; }

/* ---------- settings ---------- */
function loadSettingsFrom(o){
  if(!o || typeof o !== 'object') return;
  if(typeof o.sens === 'number' && isFinite(o.sens)) settings.sens = clamp(o.sens, 0.4, 2.5);
  if(typeof o.fov === 'number' && isFinite(o.fov)) settings.fov = clamp(Math.round(o.fov), 65, 105);
  if(typeof o.volume === 'number' && isFinite(o.volume)) settings.volume = clamp(o.volume, 0, 1);
  settings.invertY = !!o.invertY;
  settings.muted = !!o.muted;
  settings.challenge = !!o.challenge;
  settings.adaptive = o.adaptive !== false;
  settings.recursion = o.recursion !== false;
}
function syncOptionsUi(){
  if(el.optSens){ el.optSens.value = String(settings.sens); }
  if(el.optSensVal) el.optSensVal.textContent = settings.sens.toFixed(2) + 'x';
  if(el.optFov){ el.optFov.value = String(settings.fov); }
  if(el.optFovVal) el.optFovVal.textContent = String(settings.fov);
  var v = Math.round(settings.volume * 100);
  if(el.optVol){ el.optVol.value = String(v); }
  if(el.optVolVal) el.optVolVal.textContent = String(v);
  if(el.optInvert) el.optInvert.checked = settings.invertY;
  if(el.optChallenge) el.optChallenge.checked = settings.challenge;
  if(el.optAdaptive) el.optAdaptive.checked = settings.adaptive;
  if(el.optRecursion) el.optRecursion.checked = settings.recursion;
}
function applySettings(){
  try { SND.setVolume(settings.volume); SND.setMuted(settings.muted); } catch(e){}
  if(camera){
    camera.fov = settings.fov;
    camera.updateProjectionMatrix();
  }
  if(!settings.adaptive && resScale !== 1){
    resScale = 1;
    try { resize(); } catch(e){}
  }
  syncOptionsUi();
  updateChallengeHud();
}
function toggleMute(){
  settings.muted = !settings.muted;
  try { SND.setMuted(settings.muted); } catch(e){}
  syncOptionsUi();
  saveProgress();
  flash(settings.muted ? 'SOUND MUTED' : 'SOUND ON', 1.2);
}

/* ---------- progress ---------- */
function loadProgress(){
  var o = null;
  try {
    var raw = window.localStorage.getItem(PROGRESS_KEY);
    if(raw) o = JSON.parse(raw);
  } catch(e){ o = null; }
  if(!o){
    try {
      var raw3 = window.localStorage.getItem(OLD_PROGRESS_KEY);
      if(raw3){
        var v3 = JSON.parse(raw3);
        if(v3 && typeof v3.unlocked === 'number') o = { v:3, unlocked:v3.unlocked, best:v3.best || {} };
      }
    } catch(e){ o = null; }
  }
  progress.unlocked = 0;
  progress.best = {};
  progress.records = {};
  progress.achievements = {};
  if(o && typeof o.unlocked === 'number'){
    progress.unlocked = clamp(o.unlocked | 0, 0, LEVELS.length - 1);
    if(o.best && typeof o.best === 'object'){
      for(var k in o.best){
        var ki = parseInt(k, 10);
        var bt = o.best[k];
        if(isNaN(ki) || ki < 0 || ki >= LEVELS.length || typeof bt !== 'number' || !isFinite(bt)) continue;
        var t = Math.round(bt * 10) / 10;
        progress.best[ki] = t;
        var r = (o.records && o.records[k]) || null;
        if(r && typeof r === 'object'){
          progress.records[ki] = { time:t, portals:r.portals | 0, steps:r.steps | 0, deaths:r.deaths | 0, fling:+r.fling || 0, medal:r.medal || medalFor(ki, t) };
        } else {
          progress.records[ki] = { time:t, portals:0, steps:0, deaths:0, fling:0, medal:medalFor(ki, t) };
        }
      }
    }
    if(o.achievements && typeof o.achievements === 'object'){
      for(var id in o.achievements){ if(o.achievements[id]) progress.achievements[id] = true; }
    }
    if(o.settings) loadSettingsFrom(o.settings);
  }
}
function saveProgress(){
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({
      v:4,
      unlocked:progress.unlocked,
      best:progress.best,
      records:progress.records,
      achievements:progress.achievements,
      settings:settings
    }));
  } catch(e){}
}
function resetProgress(){
  progress.unlocked = 0;
  progress.best = {};
  progress.records = {};
  progress.achievements = {};
  saveProgress();
  curIdx = 0;
  SND.quiet = true;
  loadLevel(0);
  SND.quiet = false;
  renderGrid();
  updateMenuStatus();
  renderAch();
  toast('PROGRESS RESET');
}

/* ---------- feedback ---------- */
function unlockAudio(){
  if(audioUnlocked) return;
  audioUnlocked = true;
  try {
    SND.unlock();
    SND.setVolume(settings.volume);
    SND.setMuted(settings.muted);
  } catch(e){}
}
function flash(msg, dur){
  if(!el.flash) return;
  el.flash.textContent = msg;
  el.flash.style.opacity = '1';
  flashUntil = performance.now() + (dur || 1.6) * 1000;
}
function toast(msg, isAch){
  if(!el.toast) return;
  el.toast.textContent = msg;
  el.toast.classList.toggle('ach', !!isAch);
  el.toast.classList.add('show');
  toastUntil = performance.now() + (isAch ? 3200 : 1700);
}
function say(text, dur){
  if(!el.subtitle || !el.subText) return;
  if(!text){ el.subtitle.classList.remove('show'); subUntil = 0; return; }
  el.subText.textContent = text;
  el.subtitle.classList.add('show');
  subUntil = animT + (dur || 4);
  try { SND.voice(text.length); } catch(e){}
}
function sayAt(text, delay, dur){
  pendingSay = { text:text, at:animT + delay, dur:dur || 4 };
}
function showTitleCard(){
  if(!el.titleCard || !curLevel) return;
  el.titleSmall.textContent = 'TEST CHAMBER ' + pad2(curIdx + 1);
  el.titleBig.textContent = (curLevel.name || '').toUpperCase();
  el.titleCard.classList.add('show');
  titleUntil = animT + 2.4;
}

/* ---------- achievements ---------- */
function unlockAch(id){
  if(!id || progress.achievements[id]) return false;
  var a = null;
  for(var i = 0; i < ACH.length; i++){ if(ACH[i].id === id){ a = ACH[i]; break; } }
  if(!a) return false;
  progress.achievements[id] = true;
  saveProgress();
  toast('ACHIEVEMENT — ' + a.name.toUpperCase(), true);
  try { SND.play('ach'); } catch(e){}
  renderAch();
  updateMenuStatus();
  return true;
}
function renderAch(){
  if(!el.achList) return;
  var html = '';
  for(var i = 0; i < ACH.length; i++){
    var a = ACH[i];
    var on = !!progress.achievements[a.id];
    html += '<div class="ach' + (on ? ' unlocked' : '') + '"><span class="ico">' + escapeHtml(a.ico) + '</span><div><b>' + escapeHtml(a.name) + '</b><span>' + escapeHtml(a.desc) + '</span></div></div>';
  }
  el.achList.innerHTML = html;
}

/* ---------- grid / menu status ---------- */
function statsSummary(){
  var s = { cleared:0, golds:0, total:0, ach:0 };
  for(var i = 0; i < LEVELS.length; i++){
    var b = progress.best[i];
    if(typeof b === 'number'){
      s.cleared++;
      s.total += b;
      if(medalFor(i, b) === 'gold') s.golds++;
    }
  }
  for(var k = 0; k < ACH.length; k++){ if(progress.achievements[ACH[k].id]) s.ach++; }
  return s;
}
function renderGrid(){
  if(!el.levelGrid) return;
  var html = '';
  for(var i = 0; i < LEVELS.length; i++){
    var L = LEVELS[i];
    var locked = i > progress.unlocked;
    var best = progress.best[i];
    var has = typeof best === 'number';
    var medal = has ? medalFor(i, best) : 'none';
    var cls = 'lvl' + (i === curIdx ? ' cur' : '') + (locked ? ' locked' : '') + (has ? ' cleared' : '');
    html += '<button class="' + cls + '" data-i="' + i + '"' + (locked ? ' disabled="disabled"' : '') + '>';
    html += '<span class="n">CHAMBER ' + pad2(i + 1) + '</span>';
    html += '<span class="t">' + escapeHtml((L.name || '').toUpperCase()) + '</span>';
    html += '<span class="b">' + (has ? fmtTime(best) : (locked ? '' : 'UNPLAYED')) + '</span>';
    if(medal !== 'none') html += '<span class="medals"><i class="' + medal.charAt(0) + '"></i></span>';
    if(locked) html += '<span class="lock">LOCKED</span>';
    html += '</button>';
  }
  el.levelGrid.innerHTML = html;
  updateMenuStatus();
}
function updateMenuStatus(){
  if(!el.menuProgress) return;
  var s = statsSummary(), n = LEVELS.length;
  el.menuProgress.textContent = s.cleared + ' / ' + n;
  if(el.menuCleared) el.menuCleared.textContent = s.cleared + ' / ' + n;
  if(el.menuGold) el.menuGold.textContent = String(s.golds);
  if(el.menuAch2) el.menuAch2.textContent = s.ach + ' / ' + ACH.length;
  if(el.menuAchCount) el.menuAchCount.textContent = s.ach + ' / ' + ACH.length;
  if(el.menuTotal) el.menuTotal.textContent = s.cleared === 0 ? '--:--' : (fmtTime(s.total) + (s.cleared < n ? '+' : ''));
  if(el.levelsCleared) el.levelsCleared.textContent = s.cleared + ' / ' + n + ' CLEARED';
  var next = Math.min(progress.unlocked, n - 1);
  if(el.primaryBtn){
    if(s.cleared >= n) el.primaryBtn.textContent = 'REPLAY TEST CHAMBER ' + pad2(next + 1);
    else el.primaryBtn.textContent = 'START TEST CHAMBER ' + pad2(next + 1) + ' — ' + ((LEVELS[next] && LEVELS[next].name) || '').toUpperCase();
  }
}
function showMenuScreen(id){
  var ids = ['menuMain','menuLevels','menuOptions','menuHow','menuAch'];
  for(var i = 0; i < ids.length; i++){
    if(el[ids[i]]) el[ids[i]].classList.toggle('hidden', ids[i] !== id);
  }
  if(id === 'menuLevels') renderGrid();
  else if(id === 'menuAch') renderAch();
  else if(id === 'menuOptions') syncOptionsUi();
  else if(id === 'menuMain') updateMenuStatus();
}

/* ---------- HUD ---------- */
function updateChallengeHud(){
  if(!el.challengeState || !el.runState) return;
  var show = settings.challenge && mode === 'playing';
  el.challengeState.classList.toggle('hidden', !show);
  el.runState.classList.toggle('hidden', !show);
  if(show && curLevel){
    var par = curLevel.par || [0, 0, 0];
    var label = 'GOLD ' + fmtTime(par[0]);
    if(el.challengeState.textContent !== label) el.challengeState.textContent = label;
  }
}
function updateLevelHud(){
  if(!curLevel) return;
  if(el.levelNum) el.levelNum.textContent = 'TEST CHAMBER ' + pad2(curIdx + 1) + ' / ' + pad2(LEVELS.length);
  if(el.levelName) el.levelName.textContent = (curLevel.name || '').toUpperCase();
  if(el.objective) el.objective.textContent = curLevel.objective || '';
  if(el.hintText) el.hintText.textContent = curLevel.hint || '';
  if(el.hintPanel) el.hintPanel.classList.remove('dim');
  if(el.timer) el.timer.textContent = fmtTime(0);
  updateStatusHud();
  updateChallengeHud();
}
function updateStatusHud(){
  if(!el.exitState) return;
  var on = exitUnlocked;
  el.exitState.textContent = on ? 'EXIT OPEN' : 'EXIT LOCKED';
  el.exitState.classList.toggle('on', on);
  if(switches.length){
    var c = 0;
    for(var i = 0; i < switches.length; i++) if(switches[i].pressed) c++;
    el.buttonsState.classList.remove('hidden');
    el.buttonsState.textContent = 'BUTTONS ' + c + '/' + switches.length;
    el.buttonsState.classList.toggle('on', c === switches.length);
  } else if(el.buttonsState){
    el.buttonsState.classList.add('hidden');
  }
}

/* ---------- modes / overlays ---------- */
function setMode(m){
  mode = m;
  if(document.body) document.body.classList.toggle('overlayOpen', m !== 'playing');
  if(el.overlay) el.overlay.classList.toggle('hidden', m === 'playing');
  if(el.menuView) el.menuView.classList.toggle('hidden', m !== 'menu');
  if(el.pauseView) el.pauseView.classList.toggle('hidden', m !== 'paused');
  if(el.winView) el.winView.classList.toggle('hidden', m !== 'won');
  if(el.crosshair) el.crosshair.style.display = m === 'playing' ? 'block' : 'none';
  if(el.helpMore) el.helpMore.classList.remove('show');
  if(el.fade) el.fade.classList.toggle('win', m === 'won');
  if(m !== 'playing'){
    touchReset();
    if(m !== 'playing' && document.pointerLockElement === canvas && document.exitPointerLock){
      try { document.exitPointerLock(); } catch(e){}
    }
  }
  if(m === 'menu'){
    renderGrid();
    showMenuScreen('menuMain');
    updateMenuStatus();
  } else if(m === 'paused' && curLevel){
    if(el.pauseSub) el.pauseSub.textContent = 'Test Chamber ' + pad2(curIdx + 1) + ' — ' + (curLevel.name || '').toUpperCase() + '. Timer paused.' + (IS_TOUCH ? '' : ' Mouse released.');
    if(el.pauseHint) el.pauseHint.innerHTML = '<b>HINT</b><br/>' + escapeHtml(curLevel.hint || '');
    if(document.activeElement && document.activeElement.blur){ try { document.activeElement.blur(); } catch(e){} }
  }
  updateChallengeHud();
}

function lockPointer(){
  if(!lockAvailable) return;
  try {
    var res = canvas.requestPointerLock();
    if(res && res.catch) res.catch(function(){});
  } catch(e){}
}
function onLockChange(){
  var locked = document.pointerLockElement === canvas;
  if(locked){
    if(mode === 'paused') setMode('playing');
  } else if(mode === 'playing'){
    pauseGame();
  }
}
function onLockError(){
  flash('CLICK THE VIEW TO CAPTURE THE MOUSE', 1.8);
  if(mode === 'paused') setMode('playing');
}
function pauseGame(){
  if(mode !== 'playing') return;
  setMode('paused');
  if(document.pointerLockElement === canvas && document.exitPointerLock){
    try { document.exitPointerLock(); } catch(e){}
  }
}

/* ---------- level flow ---------- */
function startLevel(idx, grabLock){
  if(idx < 0 || idx >= LEVELS.length) return;
  if(idx > progress.unlocked) return;
  unlockAudio();
  pendingSay = null;
  SND.quiet = false;
  loadLevel(idx);
  elapsed = 0;
  setMode('playing');
  keys = {};
  touchMove.x = 0; touchMove.y = 0;
  if(el.fade) el.fade.classList.remove('win');
  showTitleCard();
  say('', 0);
  var L = curLevel;
  if(L && L.lines && L.lines.start) sayAt(L.lines.start, 2.2, 5.6);
  try { SND.play('uiBig'); } catch(e){}
  if(grabLock) lockPointer();
  updateChallengeHud();
}
function resumeGame(){
  if(mode !== 'paused') return;
  unlockAudio();
  if(lockAvailable){
    if(document.pointerLockElement !== canvas) lockPointer();
    /* pointerlockchange (or onLockError) will switch back to playing */
    if(document.pointerLockElement === canvas) setMode('playing');
  } else {
    setMode('playing');
  }
}
function doRestart(){
  if(!curLevel) return;
  restartLevel();
  flash('CHAMBER RESTARTED', 1.0);
  if(mode !== 'playing'){
    setMode('playing');
    if(lockAvailable) lockPointer();
  }
}
function enterMenu(){
  pendingSay = null;
  say('', 0);
  if(el.titleCard) el.titleCard.classList.remove('show');
  titleUntil = 0;
  touchReset();
  var idx = Math.min(progress.unlocked, LEVELS.length - 1);
  SND.quiet = true;
  loadLevel(idx);
  SND.quiet = false;
  setMode('menu');
  try { SND.setMusic(true); } catch(e){}
  if(document.pointerLockElement === canvas && document.exitPointerLock){
    try { document.exitPointerLock(); } catch(e){}
  }
}
function nextLevel(){
  if(curIdx + 1 < LEVELS.length) startLevel(curIdx + 1, true);
  else enterMenu();
}
function winLevel(){
  if(mode !== 'playing') return;
  var t = elapsed;
  var L = curLevel;
  var par = (L && L.par) || [999, 999, 999];
  var medal = medalFor(curIdx, t);
  var prevBest = progress.best[curIdx];
  var isBest = (typeof prevBest !== 'number' || t < prevBest);
  var bestTime = isBest ? (Math.round(t * 10) / 10) : prevBest;
  if(isBest) progress.best[curIdx] = bestTime;
  progress.records[curIdx] = {
    time: bestTime,
    portals: runStats.portals,
    steps: runStats.steps,
    deaths: runStats.deaths,
    fling: Math.round(runStats.fling * 10) / 10,
    medal: medal
  };
  if(curIdx + 1 < LEVELS.length && curIdx + 1 > progress.unlocked) progress.unlocked = curIdx + 1;
  saveProgress();

  if(runStats.deaths === 0) unlockAch('clean_run');
  var s = statsSummary();
  if(s.cleared >= LEVELS.length) unlockAch('all_complete');
  if(s.golds >= 5) unlockAch('gold_5');
  if(s.cleared >= LEVELS.length && s.golds >= LEVELS.length) unlockAch('gold_all');
  if(settings.challenge && medal === 'gold') unlockAch('challenge_gold');
  saveProgress();

  var html = '';
  html += '<div class="statBox' + (isBest ? ' good' : '') + '"><div class="k">TIME</div><div class="v">' + fmtTime(t) + '</div></div>';
  html += '<div class="statBox rec"><div class="k">' + (isBest ? 'NEW BEST' : 'BEST') + '</div><div class="v">' + fmtTime(bestTime) + '</div></div>';
  html += '<div class="statBox"><div class="k">PORTALS</div><div class="v">' + runStats.portals + '</div></div>';
  html += '<div class="statBox"><div class="k">STEPS</div><div class="v">' + runStats.steps + '</div></div>';
  html += '<div class="statBox"><div class="k">TOP SPEED</div><div class="v">' + runStats.fling.toFixed(1) + ' m/s</div></div>';
  if(runStats.deaths > 0) html += '<div class="statBox"><div class="k">DEATHS</div><div class="v">' + runStats.deaths + '</div></div>';
  if(el.winStats) el.winStats.innerHTML = html;

  var mIcon = medal === 'gold' ? 'G' : medal === 'silver' ? 'S' : medal === 'bronze' ? 'B' : '–';
  var mWord = medal === 'gold' ? 'GOLD MEDAL' : medal === 'silver' ? 'SILVER MEDAL' : medal === 'bronze' ? 'BRONZE MEDAL' : 'CHAMBER CLEARED';
  var mSub;
  if(medal === 'gold') mSub = 'GOLD TARGET ' + fmtTime(par[0]) + ' — BEATEN';
  else if(medal === 'silver') mSub = 'SILVER ' + fmtTime(par[1]) + ' — BEAT ' + fmtTime(par[0]) + ' FOR GOLD';
  else if(medal === 'bronze') mSub = 'BRONZE ' + fmtTime(par[2]) + ' — BEAT ' + fmtTime(par[1]) + ' FOR SILVER';
  else mSub = 'NO MEDAL — BEAT ' + fmtTime(par[2]) + ' FOR BRONZE';
  if(el.winMedal) el.winMedal.innerHTML = '<i class="medal ' + (medal === 'none' ? '' : medal) + '">' + mIcon + '</i><div class="ml">' + mWord + '<small>' + mSub + '</small></div>';
  if(el.winNum) el.winNum.textContent = pad2(curIdx + 1);
  var last = curIdx >= LEVELS.length - 1;
  var winLine = (L && L.lines && L.lines.win) ? L.lines.win : '';
  if(el.winSub) el.winSub.textContent = winLine || (last ? 'All ' + LEVELS.length + ' test chambers cleared.' : 'Test Chamber ' + pad2(curIdx + 1) + ' cleared.');
  if(el.nextBtn){
    el.nextBtn.textContent = last ? 'BACK TO CHAMBERS' : 'NEXT CHAMBER — ' + ((LEVELS[curIdx + 1] && LEVELS[curIdx + 1].name) || '').toUpperCase();
    el.nextBtn.style.display = last ? 'none' : '';
  }
  pendingSay = null;
  say('', 0);
  if(el.titleCard) el.titleCard.classList.remove('show');
  titleUntil = 0;
  try { SND.play('win'); } catch(e){}
  setMode('won');
}

/* ---------- look / input ---------- */
function applyLook(dx, dy, mult){
  var s = 0.0022 * settings.sens * (mult || 1);
  player.yaw -= dx * s;
  var inv = settings.invertY ? -1 : 1;
  player.pitch = clamp(player.pitch - dy * s * inv, -1.45, 1.45);
  fx.swayX = clamp(fx.swayX + dx * 0.00016, -0.028, 0.028);
  fx.swayY = clamp(fx.swayY - dy * 0.00016, -0.026, 0.026);
  if(player.yaw > PI) player.yaw -= TAU;
  else if(player.yaw < -PI) player.yaw += TAU;
}
function onKeyDown(e){
  unlockAudio();
  var k = e.key ? e.key.toLowerCase() : '';
  if(k === 'escape'){
    if(mode === 'playing'){ if(e.preventDefault) e.preventDefault(); pauseGame(); return; }
    if(mode === 'paused'){ if(e.preventDefault) e.preventDefault(); resumeGame(); return; }
    if(mode === 'menu' || mode === 'won'){ return; }
  }
  if(k === 'm'){ if(!e.repeat) toggleMute(); return; }
  if(mode === 'playing'){
    if(k === 'w' || k === 'a' || k === 's' || k === 'd'){ keys[k] = true; if(e.preventDefault) e.preventDefault(); }
    else if(k === ' ' || k === 'spacebar'){ keys.space = true; if(e.preventDefault) e.preventDefault(); }
    else if(k === 'e'){ if(!e.repeat) grabOrDrop(); }
    else if(k === 'c'){ if(!e.repeat) toggleCrouch(); }
    else if(k === 'r'){ if(!e.repeat) doRestart(); }
    else if(k === 'h'){ if(!e.repeat && el.helpMore) el.helpMore.classList.toggle('show'); }
    else if(k === 'shift'){ keys.shift = true; }
  } else if(mode === 'paused'){
    if(k === 'r'){ doRestart(); }
  } else if(mode === 'menu'){
    if(k === 'enter'){ if(e.preventDefault) e.preventDefault(); startLevel(progress.unlocked, true); }
  } else if(mode === 'won'){
    if(k === 'enter'){ if(e.preventDefault) e.preventDefault(); nextLevel(); }
  }
}
function onKeyUp(e){
  var k = e.key ? e.key.toLowerCase() : '';
  if(k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = false;
  else if(k === ' ' || k === 'spacebar') keys.space = false;
  else if(k === 'shift') keys.shift = false;
}
function onMouseMove(e){
  if(IS_TOUCH) return;
  if(document.pointerLockElement !== canvas || mode !== 'playing') return;
  applyLook(e.movementX || 0, e.movementY || 0, 1);
}
function onMouseDown(e){
  unlockAudio();
  if(IS_TOUCH) return;
  if(mode !== 'playing') return;
  if(document.pointerLockElement !== canvas){ lockPointer(); return; }
  if(e.button === 0){ shootPortal(0); }
  else if(e.button === 2){ shootPortal(1); }
  else if(e.button === 1){ if(e.preventDefault) e.preventDefault(); grabOrDrop(); }
}
function onWheel(e){ if(mode === 'playing' && document.pointerLockElement === canvas && e.preventDefault) e.preventDefault(); }

/* ---------- touch controls ---------- */
function touchReset(){
  keys = {};
  touchMove.x = 0; touchMove.y = 0;
  touchJoy.id = null;
  touchLook.id = null;
  if(el.joyKnob) el.joyKnob.style.transform = '';
  if(el.tJump) el.tJump.classList.remove('down');
}
function updateJoyKnob(){
  var k = el.joyKnob;
  if(!k) return;
  k.style.transform = 'translate(' + (touchMove.x * JOY_R).toFixed(1) + 'px,' + (touchMove.y * JOY_R).toFixed(1) + 'px)';
}
function touchById(list, id){
  if(!list) return null;
  for(var i = 0; i < list.length; i++) if(list[i].identifier === id) return list[i];
  return null;
}
function onTouchStart(ev){
  unlockAudio();
  if(mode !== 'playing') return;
  var ts = ev.changedTouches || [];
  for(var i = 0; i < ts.length; i++){
    var t = ts[i];
    if(touchJoy.id === null && touchLook.id === null){
      var w = window.innerWidth || 1280, h = window.innerHeight || 720;
      if(t.clientX < w * 0.46 && t.clientY > h * 0.4){
        touchJoy.id = t.identifier;
        touchJoy.ox = t.clientX; touchJoy.oy = t.clientY;
        touchMove.x = 0; touchMove.y = 0;
        updateJoyKnob();
      } else {
        touchLook.id = t.identifier;
        touchLook.x = t.clientX; touchLook.y = t.clientY;
      }
    }
  }
  if(ev.preventDefault) ev.preventDefault();
}
function onTouchMove(ev){
  if(mode !== 'playing') return;
  var ts = ev.changedTouches || [];
  for(var i = 0; i < ts.length; i++){
    var t = ts[i];
    if(touchJoy.id !== null && t.identifier === touchJoy.id){
      var dx = t.clientX - touchJoy.ox, dy = t.clientY - touchJoy.oy;
      var d = Math.sqrt(dx * dx + dy * dy);
      if(d > JOY_R){ dx = dx / d * JOY_R; dy = dy / d * JOY_R; }
      touchMove.x = dx / JOY_R;
      touchMove.y = dy / JOY_R;
      if(Math.abs(touchMove.x) < 0.08) touchMove.x = 0;
      if(Math.abs(touchMove.y) < 0.08) touchMove.y = 0;
      updateJoyKnob();
    } else if(touchLook.id !== null && t.identifier === touchLook.id){
      var lx = t.clientX - touchLook.x, ly = t.clientY - touchLook.y;
      touchLook.x = t.clientX; touchLook.y = t.clientY;
      applyLook(lx, ly, 1.7);
    }
  }
  if(ev.preventDefault) ev.preventDefault();
}
function onTouchEnd(ev){
  var ts = ev.changedTouches || [];
  for(var i = 0; i < ts.length; i++){
    var t = ts[i];
    if(touchJoy.id !== null && t.identifier === touchJoy.id){
      touchJoy.id = null;
      touchMove.x = 0; touchMove.y = 0;
      updateJoyKnob();
    } else if(touchLook.id !== null && t.identifier === touchLook.id){
      touchLook.id = null;
    }
  }
  if(mode === 'playing' && ev.preventDefault) ev.preventDefault();
}
function bindTouchPress(id, fn){
  var b = el[id];
  if(!b || !b.addEventListener) return;
  b.addEventListener('touchstart', function(ev){
    if(ev.preventDefault) ev.preventDefault();
    if(ev.stopPropagation) ev.stopPropagation();
    unlockAudio();
    b.classList.add('down');
    fn();
  }, { passive:false });
  var end = function(ev){
    if(ev && ev.preventDefault) ev.preventDefault();
    if(ev && ev.stopPropagation) ev.stopPropagation();
    b.classList.remove('down');
  };
  b.addEventListener('touchend', end, { passive:false });
  b.addEventListener('touchcancel', end, { passive:false });
}
function bindTouchHold(id, down, up){
  var b = el[id];
  if(!b || !b.addEventListener) return;
  b.addEventListener('touchstart', function(ev){
    if(ev.preventDefault) ev.preventDefault();
    if(ev.stopPropagation) ev.stopPropagation();
    unlockAudio();
    b.classList.add('down');
    down();
  }, { passive:false });
  var end = function(ev){
    if(ev && ev.preventDefault) ev.preventDefault();
    if(ev && ev.stopPropagation) ev.stopPropagation();
    b.classList.remove('down');
    if(up) up();
  };
  b.addEventListener('touchend', end, { passive:false });
  b.addEventListener('touchcancel', end, { passive:false });
}

/* ---------- wiring ---------- */
function on(id, type, fn){
  var e = (typeof id === 'string') ? el[id] : id;
  if(e && e.addEventListener) e.addEventListener(type, fn);
}
function initUi(){
  if(IS_TOUCH && document.body) document.body.classList.add('touch');
  loadProgress();
  applySettings();

  if(el.controlsPause && el.controls) el.controlsPause.innerHTML = el.controls.innerHTML;
  if(el.basicsPause && el.basics) el.basicsPause.innerHTML = el.basics.innerHTML;

  /* menu */
  on('primaryBtn', 'click', function(){ sfx('ui'); startLevel(progress.unlocked, true); });
  on('menuLevelsBtn', 'click', function(){ sfx('ui'); showMenuScreen('menuLevels'); });
  on('menuAchBtn', 'click', function(){ sfx('ui'); showMenuScreen('menuAch'); });
  on('menuOptionsBtn', 'click', function(){ sfx('ui'); showMenuScreen('menuOptions'); });
  on('menuHowBtn', 'click', function(){ sfx('ui'); showMenuScreen('menuHow'); });
  on('menuLevelsBack', 'click', function(){ sfx('ui'); showMenuScreen('menuMain'); });
  on('menuOptionsBack', 'click', function(){ sfx('ui'); showMenuScreen('menuMain'); });
  on('menuHowBack', 'click', function(){ sfx('ui'); showMenuScreen('menuMain'); });
  on('menuAchBack', 'click', function(){ sfx('ui'); showMenuScreen('menuMain'); });
  on('menuResetBtn', 'click', function(){ sfx('ui'); resetProgress(); });

  if(el.levelGrid) el.levelGrid.addEventListener('click', function(ev){
    var t = ev && (ev.target || ev.currentTarget);
    while(t && t !== el.levelGrid){
      if(t.getAttribute){
        var ai = t.getAttribute('data-i');
        if(ai !== null && ai !== undefined && ai !== ''){
          var n = parseInt(ai, 10);
          if(!isNaN(n) && n >= 0 && n < LEVELS.length && n <= progress.unlocked && !(t.classList && t.classList.contains('locked'))){
            sfx('ui');
            startLevel(n, true);
          }
          return;
        }
      }
      t = t.parentNode;
    }
  });

  /* options */
  on('optSens', 'input', function(){
    var v = parseFloat(el.optSens.value);
    if(!isFinite(v)) v = 1;
    settings.sens = clamp(v, 0.4, 2.5);
    if(el.optSensVal) el.optSensVal.textContent = settings.sens.toFixed(2) + 'x';
    saveProgress();
  });
  on('optFov', 'input', function(){
    var v = parseInt(el.optFov.value, 10);
    if(isNaN(v)) v = 78;
    settings.fov = clamp(v, 65, 105);
    applySettings();
    saveProgress();
  });
  on('optVol', 'input', function(){
    var v = parseInt(el.optVol.value, 10);
    if(isNaN(v)) v = 70;
    settings.volume = clamp(v, 0, 100) / 100;
    settings.muted = false;
    applySettings();
    saveProgress();
  });
  on('optInvert', 'change', function(){ settings.invertY = !!el.optInvert.checked; saveProgress(); });
  on('optChallenge', 'change', function(){ settings.challenge = !!el.optChallenge.checked; updateChallengeHud(); saveProgress(); });
  on('optAdaptive', 'change', function(){ settings.adaptive = !!el.optAdaptive.checked; if(!settings.adaptive){ resScale = 1; try { resize(); } catch(e){} } saveProgress(); });
  on('optRecursion', 'change', function(){ settings.recursion = !!el.optRecursion.checked; saveProgress(); });

  /* pause / win */
  on('resumeBtn', 'click', function(){ sfx('ui'); resumeGame(); });
  on('restartBtn', 'click', function(){ sfx('ui'); doRestart(); });
  on('pauseMenuBtn', 'click', function(){ sfx('ui'); enterMenu(); });
  on('nextBtn', 'click', function(){ sfx('ui'); nextLevel(); });
  on('replayBtn', 'click', function(){ sfx('ui'); startLevel(curIdx, true); });
  on('winMenuBtn', 'click', function(){ sfx('ui'); enterMenu(); });

  /* global input */
  document.addEventListener('pointerlockchange', onLockChange);
  document.addEventListener('pointerlockerror', onLockError);
  window.addEventListener('keydown', unlockAudio);
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('contextmenu', function(e){ if(e.preventDefault) e.preventDefault(); });
  document.addEventListener('wheel', onWheel, { passive:false });
  window.addEventListener('blur', function(){
    keys = {};
    touchMove.x = 0; touchMove.y = 0;
    touchJoy.id = null; touchLook.id = null;
    if(el.joyKnob) el.joyKnob.style.transform = '';
  });
  window.addEventListener('touchstart', onTouchStart, { passive:false });
  window.addEventListener('touchmove', onTouchMove, { passive:false });
  window.addEventListener('touchend', onTouchEnd, { passive:false });
  window.addEventListener('touchcancel', onTouchEnd, { passive:false });

  /* touch buttons */
  bindTouchPress('tBlue', function(){ shootPortal(0); });
  bindTouchPress('tOrange', function(){ shootPortal(1); });
  bindTouchPress('tGrab', function(){ grabOrDrop(); });
  bindTouchPress('tCrouch', function(){ toggleCrouch(); });
  bindTouchPress('tPause', function(){ pauseGame(); });
  bindTouchHold('tJump', function(){ keys.space = true; }, function(){ keys.space = false; });

  renderAch();
  updateMenuStatus();
}
