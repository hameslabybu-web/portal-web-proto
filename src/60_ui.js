/* =====================================================================
   60_ui.js  —  DOM refs, overlay, pointer lock, input, progress
   ===================================================================== */
var el = {};
(function collectEls(){
  var ids = ['crosshair','timer','exitState','buttonsState','fps','levelNum','levelName','objective','hintText','hintPanel','helpMore','flash','overlay','menuView','pauseView','pauseSub','pauseHint','winView','winSub','winStats','levelGrid','primaryBtn','menuResetBtn','resumeBtn','restartBtn','pauseMenuBtn','nextBtn','replayBtn','winMenuBtn','toast','controls','basics','controlsPause','basicsPause'];
  for(var i = 0; i < ids.length; i++) el[ids[i]] = $(ids[i]);
})();

var PROGRESS_KEY = 'portalweb_v3_progress';
var flashUntil = 0, toastUntil = 0, toastTimer = 0;
var lockAvailable = !!(canvas.requestPointerLock);

function pad2(n){ return (n < 10 ? '0' : '') + n; }
function fmtTime(t){ var m = Math.floor(t / 60), s = t - m * 60; return pad2(m) + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
function escapeHtml(s){ return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function loadProgress(){
  var ok = false;
  try {
    var raw = window.localStorage.getItem(PROGRESS_KEY);
    if(raw){
      var o = JSON.parse(raw);
      if(o && typeof o.unlocked === 'number'){
        progress.unlocked = clamp(o.unlocked | 0, 0, LEVELS.length - 1);
        if(o.best && typeof o.best === 'object'){
          for(var k in o.best){
            var ki = parseInt(k, 10);
            if(!isNaN(ki) && typeof o.best[k] === 'number' && isFinite(o.best[k])) progress.best[ki] = o.best[k];
          }
        }
        ok = true;
      }
    }
  } catch(e){ ok = false; }
  if(!ok){ progress = { unlocked:0, best:{} }; }
}
function saveProgress(){
  try { window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ unlocked:progress.unlocked, best:progress.best })); } catch(e){}
}

function flash(msg, dur){
  if(!el.flash) return;
  el.flash.textContent = msg;
  el.flash.style.opacity = '1';
  flashUntil = performance.now() + (dur || 1.6) * 1000;
}
function toast(msg){
  if(!el.toast) return;
  el.toast.textContent = msg;
  el.toast.classList.add('show');
  toastUntil = performance.now() + 1600;
}

function renderGrid(){
  if(!el.levelGrid) return;
  var html = '';
  for(var i = 0; i < LEVELS.length; i++){
    var L = LEVELS[i];
    var locked = i > progress.unlocked;
    var best = progress.best[i];
    html += '<button class="lvl' + (i === curIdx ? ' cur' : '') + (locked ? ' locked' : '') + '" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>';
    html += '<span class="n">CHAMBER ' + pad2(i + 1) + '</span>';
    html += '<span class="t">' + escapeHtml(L.name.toUpperCase()) + '</span>';
    html += '<span class="b">' + (typeof best === 'number' ? fmtTime(best) : (locked ? '' : 'UNPLAYED')) + '</span>';
    if(locked) html += '<span class="lock">LOCKED</span>';
    html += '</button>';
  }
  el.levelGrid.innerHTML = html;
  var nodes = el.levelGrid.querySelectorAll('.lvl');
  for(var k = 0; k < nodes.length; k++){
    nodes[k].addEventListener('click', function(ev){
      var btn = ev.currentTarget || ev.target;
      var idx = parseInt(btn.getAttribute('data-i'), 10);
      if(isNaN(idx) || idx > progress.unlocked) return;
      startLevel(idx, true);
    });
  }
  var next = Math.min(progress.unlocked, LEVELS.length - 1);
  if(el.primaryBtn) el.primaryBtn.textContent = 'ENTER CHAMBER ' + pad2(next + 1) + ' — ' + LEVELS[next].name.toUpperCase();
}

function updateLevelHud(){
  if(!curLevel) return;
  el.levelNum.textContent = 'CHAMBER ' + pad2(curIdx + 1) + ' / ' + pad2(LEVELS.length);
  el.levelName.textContent = (curLevel.name || '').toUpperCase();
  el.objective.textContent = curLevel.objective || '';
  el.hintText.textContent = curLevel.hint || '';
  if(el.hintPanel) el.hintPanel.classList.remove('dim');
  if(el.timer) el.timer.textContent = fmtTime(0);
  updateStatusHud();
}
function updateStatusHud(){
  if(!el.exitState) return;
  var on = exitUnlocked;
  el.exitState.textContent = on ? 'EXIT OPEN' : 'EXIT LOCKED';
  el.exitState.classList.toggle('on', on);
  if(buttons.length){
    var c = 0;
    for(var i = 0; i < buttons.length; i++) if(buttons[i].pressed) c++;
    el.buttonsState.classList.remove('hidden');
    el.buttonsState.textContent = 'BUTTONS ' + c + '/' + buttons.length;
    el.buttonsState.classList.toggle('on', c === buttons.length);
  } else {
    el.buttonsState.classList.add('hidden');
  }
}

function setMode(m){
  mode = m;
  document.body.classList.toggle('overlayOpen', m !== 'playing');
  el.overlay.classList.toggle('hidden', m === 'playing');
  el.menuView.classList.toggle('hidden', m !== 'menu');
  el.pauseView.classList.toggle('hidden', m !== 'paused');
  el.winView.classList.toggle('hidden', m !== 'won');
  if(el.crosshair) el.crosshair.style.display = m === 'playing' ? 'block' : 'none';
  el.helpMore.classList.remove('show');
  if(m === 'menu') renderGrid();
  if(m === 'paused' && curLevel){
    el.pauseSub.textContent = 'Chamber ' + pad2(curIdx + 1) + ' — ' + curLevel.name.toUpperCase() + '. Timer paused.';
    el.pauseHint.innerHTML = '<b>HINT</b><br/>' + escapeHtml(curLevel.hint || '');
  }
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
    if(mode === 'paused' || mode === 'menu') setMode('playing');
  } else if(mode === 'playing'){
    setMode('paused');
  }
}
function onLockError(){
  flash('CLICK THE VIEW TO CAPTURE THE MOUSE', 1.8);
  if(mode === 'paused') setMode('playing');
}

function startLevel(idx, grabLock){
  if(idx < 0 || idx >= LEVELS.length) return;
  if(idx > progress.unlocked) return;
  loadLevel(idx);
  elapsed = 0;
  setMode('playing');
  keys = {};
  if(grabLock) lockPointer();
}
function resumeGame(){
  if(mode !== 'paused') return;
  if(lockAvailable){ lockPointer(); }
  else { setMode('playing'); }
}
function nextLevel(){
  if(curIdx + 1 < LEVELS.length) startLevel(curIdx + 1, true);
  else setMode('menu');
}
function winLevel(){
  if(mode !== 'playing') return;
  var t = elapsed;
  var prevBest = progress.best[curIdx];
  var isBest = (typeof prevBest !== 'number' || t < prevBest);
  if(isBest) progress.best[curIdx] = Math.round(t * 10) / 10;
  if(curIdx + 1 < LEVELS.length && curIdx + 1 > progress.unlocked) progress.unlocked = curIdx + 1;
  saveProgress();
  var html = '';
  html += '<div class="statBox"><div class="k">TIME</div><div class="v">' + fmtTime(t) + '</div></div>';
  html += '<div class="statBox' + (isBest ? ' good' : '') + '"><div class="k">' + (isBest ? 'NEW BEST' : 'BEST') + '</div><div class="v">' + fmtTime(progress.best[curIdx]) + '</div></div>';
  html += '<div class="statBox"><div class="k">CHAMBER</div><div class="v">' + (curIdx + 1) + ' / ' + LEVELS.length + '</div></div>';
  el.winStats.innerHTML = html;
  var last = curIdx >= LEVELS.length - 1;
  el.winSub.textContent = last ? 'All ten chambers cleared. Momentum is your friend.' : 'Chamber ' + pad2(curIdx + 1) + ' — ' + curLevel.name.toUpperCase() + ' cleared.';
  el.nextBtn.textContent = last ? 'BACK TO CHAMBERS' : 'NEXT CHAMBER — ' + LEVELS[curIdx + 1].name.toUpperCase();
  el.nextBtn.style.display = last ? 'none' : '';
  setMode('won');
  if(document.exitPointerLock){ try { document.exitPointerLock(); } catch(e){} }
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

/* ---------- input ---------- */
function onKeyDown(e){
  var k = e.key ? e.key.toLowerCase() : '';
  if(mode === 'playing'){
    if(k === 'w' || k === 'a' || k === 's' || k === 'd'){ keys[k] = true; e.preventDefault(); }
    else if(k === ' ' || k === 'spacebar'){ keys.space = true; e.preventDefault(); }
    else if(k === 'e'){ if(!e.repeat) grabOrDrop(); }
    else if(k === 'r'){ if(!e.repeat){ restartLevel(); flash('CHAMBER RESTARTED', 1.0); } }
    else if(k === 'h'){ if(!e.repeat) el.helpMore.classList.toggle('show'); }
    else if(k === 'shift'){ keys.shift = true; }
  } else if(mode === 'paused'){
    if(k === 'escape'){ e.preventDefault(); resumeGame(); }
    else if(k === 'r'){ restartLevel(); setMode('playing'); lockPointer(); }
  } else if(mode === 'menu'){
    if(k === 'enter'){ e.preventDefault(); startLevel(progress.unlocked, true); }
  } else if(mode === 'won'){
    if(k === 'enter'){ e.preventDefault(); nextLevel(); }
  }
}
function onKeyUp(e){
  var k = e.key ? e.key.toLowerCase() : '';
  if(k === 'w' || k === 'a' || k === 's' || k === 'd') keys[k] = false;
  else if(k === ' ' || k === 'spacebar') keys.space = false;
  else if(k === 'shift') keys.shift = false;
}
function onMouseMove(e){
  if(document.pointerLockElement !== canvas || mode !== 'playing') return;
  var dx = e.movementX || 0, dy = e.movementY || 0;
  var sens = 0.0022;
  player.yaw -= dx * sens;
  player.pitch = clamp(player.pitch - dy * sens, -1.45, 1.45);
  fx.swayX = clamp(fx.swayX + dx * 0.00016, -0.028, 0.028);
  fx.swayY = clamp(fx.swayY - dy * 0.00016, -0.026, 0.026);
  if(player.yaw > PI) player.yaw -= TAU;
  else if(player.yaw < -PI) player.yaw += TAU;
}
function onMouseDown(e){
  if(mode !== 'playing') return;
  if(document.pointerLockElement !== canvas){ lockPointer(); return; }
  if(e.button === 0){ shootPortal(0); }
  else if(e.button === 2){ shootPortal(1); }
  else if(e.button === 1){ e.preventDefault(); grabOrDrop(); }
}
function onWheel(e){ if(mode === 'playing' && document.pointerLockElement === canvas) e.preventDefault(); }

function initUi(){
  loadProgress();
  if(el.controlsPause && el.controls) el.controlsPause.innerHTML = el.controls.innerHTML;
  if(el.basicsPause && el.basics) el.basicsPause.innerHTML = el.basics.innerHTML;
  el.primaryBtn.addEventListener('click', function(){ startLevel(progress.unlocked, true); });
  el.menuResetBtn.addEventListener('click', function(){
    progress = { unlocked:0, best:{} };
    saveProgress();
    curIdx = 0;
    loadLevel(0);
    renderGrid();
    toast('PROGRESS RESET');
  });
  el.resumeBtn.addEventListener('click', function(){ resumeGame(); });
  el.restartBtn.addEventListener('click', function(){ restartLevel(); setMode('playing'); lockPointer(); });
  el.pauseMenuBtn.addEventListener('click', function(){ setMode('menu'); });
  el.nextBtn.addEventListener('click', function(){ nextLevel(); });
  el.replayBtn.addEventListener('click', function(){ startLevel(curIdx, true); });
  el.winMenuBtn.addEventListener('click', function(){ setMode('menu'); });
  document.addEventListener('pointerlockchange', onLockChange);
  document.addEventListener('pointerlockerror', onLockError);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('contextmenu', function(e){ e.preventDefault(); });
  document.addEventListener('wheel', onWheel, { passive:false });
  window.addEventListener('blur', function(){ keys = {}; });
}
