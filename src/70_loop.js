/* =====================================================================
   70_loop.js  —  portal views, resize, main loop, boot
   ===================================================================== */
var portalCam = new THREE.PerspectiveCamera(78, 1, 0.05, 160);
var clipPlane = new THREE.Plane();
var _pv4 = new THREE.Vector4();
var _pM = new THREE.Matrix4();
var _pM2 = new THREE.Matrix4();
var _pView = new THREE.Matrix4();
var resScale = 1;
var lastNow = 0, fpsAccum = 0, fpsFrames = 0, fpsShown = 60, resTimer = 0, aimTimer = 0, lastLockFlash = -10;

function resize(){
  var w = window.innerWidth || 1280, h = window.innerHeight || 720;
  renderer.setPixelRatio(baseDPR * resScale);
  renderer.setSize(w, h);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}

/* ---------- portal views ---------- */
function updatePortalUV(a, b, vMat, view){
  /* vertex q (portal a local) maps through the pair to world w = b.mat*RY_PI*q,
     then projects through the virtual camera (view = inverse(vMat), vMat = b.mat*RY_PI*a.inv*camera.matrixWorld) */
  /* vMat is the virtual camera's matrixWorld, so the view matrix is its inverse */
  _pView.copy(vMat).invert();
  _pM.multiplyMatrices(_pView, _pM2.multiplyMatrices(b.mat, RY_PI));
  _pM.premultiply(portalCam.projectionMatrix);
  var uv = a.uvAttr, xy = a.localXY, cnt = a.count;
  var ok = true, i;
  for(i = 0; i < cnt; i++){
    _pv4.set(xy[i * 2], xy[i * 2 + 1], 0.008, 1);
    _pv4.applyMatrix4(_pM);
    if(_pv4.w < 0.04){ ok = false; break; }
    uv.setXY(i, clamp(_pv4.x / _pv4.w * 0.5 + 0.5, -2, 2), clamp(_pv4.y / _pv4.w * 0.5 + 0.5, -2, 2));
  }
  if(ok){
    uv.needsUpdate = true;
    view.visible = true;
  } else {
    view.visible = false;
  }
}
function renderPortalViews(){
  var p0 = portals[0], p1 = portals[1];
  if(!p0.active || !p1.active) return;
  var i, a, b, vMat;
  portals[0].group.visible = false;
  portals[1].group.visible = false;
  gunGroup.visible = false;
  gunLight.visible = false;
  var prevAuto = renderer.shadowMap.autoUpdate;
  for(i = 0; i < 2; i++){
    a = portals[i];
    b = portals[1 - i];
    vMat = _pVMat;
    vMat.copy(b.mat).multiply(RY_PI).multiply(a.inv).multiply(camera.matrixWorld);
    portalCam.matrixAutoUpdate = false;
    portalCam.matrix.copy(vMat);
    portalCam.matrixWorld.copy(vMat);
    portalCam.matrixWorldInverse.copy(vMat).invert();
    portalCam.projectionMatrix.copy(camera.projectionMatrix);
    portalCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    portalCam.fov = camera.fov; portalCam.aspect = camera.aspect;
    portalCam.near = camera.near; portalCam.far = camera.far;
    clipPlane.setFromNormalAndCoplanarPoint(b.normal, b.pos);
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(a.rt);
    renderer.render(scene, portalCam);
    renderer.setRenderTarget(null);
    updatePortalUV(a, b, vMat, a.view);
  }
  renderer.clippingPlanes = [];
  portals[0].group.visible = true;
  portals[1].group.visible = true;
  gunGroup.visible = true;
  gunLight.visible = true;
}
var _pVMat = new THREE.Matrix4();

/* ---------- aim highlight ---------- */
function updateAimHighlight(){
  var cls = '';
  if(mode === 'playing'){
    if(heldCube){
      cls = 'cube';
    } else {
      var hit = aimInfo();
      var portalable = false, ok = false;
      if(hit){
        portalable = !!hit.object.userData.portalable;
        var fit = portalFitSurface(hit);
        if(fit.ok) ok = !portalSpotBlocked(fit.fr) && !portalOverlapsOther(fit.fr, 0);
      }
      if(ok) cls = 'aim';
      else if(nearCube()) cls = 'cube';
      else if(portalable) cls = 'blocked';
    }
  }
  if(el.crosshair) el.crosshair.className = cls;
}

/* ---------- ambient animation ---------- */
function updateAnims(dt){
  var t = animT, i;
  for(i = 0; i < decos.length; i++){
    var d = decos[i];
    d.mat.opacity = d.base + d.pulse * Math.sin(t * 2.4 + d.phase);
  }
  if(exitObj && exitUnlocked){
    var o = exitObj;
    o.beamMat.opacity = 0.17 + 0.06 * Math.sin(t * 3.0);
    o.sprite.position.y = 2.95 + 0.07 * Math.sin(t * 2.0);
    o.light.intensity = 1.15 + 0.15 * Math.sin(t * 2.6);
  }
  for(i = 0; i < buttons.length; i++){
    var btn = buttons[i];
    if(btn.pressed) btn.ringMat.emissiveIntensity = 0.85 + 0.2 * Math.sin(t * 5.0);
  }
  var cc = 0.84 + 0.1 * Math.sin(t * 2.0);
  for(i = 0; i < cubes.length; i++){
    var cube = cubes[i];
    cube.coreMat.opacity = cube.held ? 1 : cc;
    cube.coreMat.color.setHex(cube.held ? 0xa8e8ff : 0x8fd4ff);
  }
  for(i = 0; i < 2; i++){
    var po = portals[i];
    if(po.active) po.halo.material.opacity = 0.26 + 0.1 * Math.sin(t * 3.2 + i * 1.7);
  }
}

/* ---------- win / exit ---------- */
function checkWinAndExit(){
  if(!exitObj) return;
  var dx = player.pos.x - exitPos.x, dz = player.pos.z - exitPos.z;
  var d2 = dx * dx + dz * dz;
  if(Math.abs(player.pos.y - exitPos.y) < 0.34 && d2 < 1.0){
    if(exitUnlocked){
      if(d2 < EXIT_RADIUS * EXIT_RADIUS) winLevel();
    } else if(buttons.length && animT - lastLockFlash > 2.5){
      lastLockFlash = animT;
      flash('EXIT LOCKED — HOLD DOWN EVERY RED BUTTON', 2.0);
    }
  }
}

/* ---------- main loop ---------- */
function frame(now){
  requestAnimationFrame(frame);
  var dt = (now - lastNow) / 1000;
  lastNow = now;
  if(!(dt > 0)) dt = 0.016;
  if(dt > 0.05) dt = 0.05;
  animT += dt;
  fpsAccum += dt;
  fpsFrames++;
  if(fpsAccum >= 0.5){
    fpsShown = Math.round(fpsFrames / fpsAccum);
    fpsAccum = 0; fpsFrames = 0;
    if(el.fps) el.fps.textContent = fpsShown + ' FPS';
    resTimer += 0.5;
    if(resTimer >= 2.5){
      resTimer = 0;
      if(fpsShown < 38 && resScale > 0.55){
        resScale = Math.max(0.55, resScale - 0.12);
        resize();
      }
    }
  }
  if(mode === 'playing'){
    elapsed += dt;
    updatePlayer(dt);
    updateCubes(dt);
    checkWinAndExit();
    if(elapsed > 22 && el.hintPanel && !el.hintPanel.classList.contains('dim')) el.hintPanel.classList.add('dim');
    if(el.timer) el.timer.textContent = fmtTime(elapsed);
  } else if(mode === 'menu'){
    var base = curLevel ? (curLevel.spawnYaw || 0) : 0;
    player.yaw = base + Math.sin(animT * 0.22) * 0.4;
    player.pitch = -0.04 + Math.sin(animT * 0.17) * 0.05;
    if(exitObj && exitUnlocked){
      exitObj.beamMat.opacity = 0.17 + 0.06 * Math.sin(animT * 3.0);
    }
  }
  camera.position.set(player.pos.x, player.pos.y + EYE, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld(true);
  updateGun(dt);
  updateBeamFx(dt);
  updateAnims(dt);
  aimTimer -= dt;
  if(aimTimer <= 0){ aimTimer = 0.08; updateAimHighlight(); }
  if(flashUntil && now > flashUntil){ if(el.flash) el.flash.style.opacity = '0'; flashUntil = 0; }
  if(toastUntil && now > toastUntil){ if(el.toast) el.toast.classList.remove('show'); toastUntil = 0; }
  renderPortalViews();
  renderer.setRenderTarget(null);
  if(shadowDirty){ renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  renderer.render(scene, camera);
}

/* ---------- boot ---------- */
function init(){
  camera.rotation.order = 'YXZ';
  renderer.setClearColor(0x090c11, 1);
  window.addEventListener('resize', resize);
  resize();
  initUi();
  loadLevel(0);
  setMode('menu');
  lastNow = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  requestAnimationFrame(frame);
}
init();
})();
