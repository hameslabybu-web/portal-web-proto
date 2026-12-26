/* =====================================================================
   70_loop.js  —  portal views (with recursion), resize, main loop, boot
   ===================================================================== */
var portalCam = new THREE.PerspectiveCamera(78, 1, 0.05, 160);
var clipPlane = new THREE.Plane();
var _pv4 = new THREE.Vector4();
var _pM = new THREE.Matrix4();
var _pView = new THREE.Matrix4();
var _pVMat = [new THREE.Matrix4(), new THREE.Matrix4()];
var _fMat = new THREE.Matrix4();
var _frustum = new THREE.Frustum();
var _sphere = new THREE.Sphere(V3(), PORTAL_R * 1.35);
var lastNow = 0, fpsAccum = 0, fpsFrames = 0, fpsShown = 60, resTimer = 0, aimTimer = 0, lastLockFlash = -10;
var _prevClipPlanes = [];

function resize(){
  var w = window.innerWidth || 1280, h = window.innerHeight || 720;
  renderer.setPixelRatio(baseDPR * resScale);
  renderer.setSize(w, h);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}

/* ---------- portal views ---------- */
function setPortalCam(vMat, idx){
  portalCam.matrixAutoUpdate = false;
  portalCam.matrix.copy(vMat);
  portalCam.matrixWorld.copy(vMat);
  portalCam.matrixWorldInverse.copy(vMat).invert();
  portalCam.projectionMatrix.copy(camera.projectionMatrix);
  portalCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  portalCam.fov = camera.fov;
  portalCam.aspect = camera.aspect;
  portalCam.near = camera.near;
  portalCam.far = camera.far;
}
function portalInFrustum(cam, p){
  _fMat.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_fMat);
  _sphere.center.copy(p.pos);
  return _frustum.intersectsSphere(_sphere);
}
function updatePortalUV(quad, other, camWorld, view){
  /* vertex (x,y) of quad in portal-local space -> world via quad.mat -> main/virtual camera projection */
  _pView.copy(camWorld).invert();
  _pM.multiplyMatrices(portalCam.projectionMatrix, _pView);
  _pM.multiply(quad.mat);
  var uv = quad.uvAttr, xy = quad.localXY, cnt = quad.count;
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
  var visMain = [portalInFrustum(camera, p0), portalInFrustum(camera, p1)];
  if(!visMain[0] && !visMain[1]) return;
  var i, a, b, rec = !!settings.recursion;
  for(i = 0; i < 2; i++){
    a = portals[i]; b = portals[1 - i];
    _pVMat[i].copy(b.mat).multiply(RY_PI).multiply(a.inv).multiply(camera.matrixWorld);
  }
  /* with recursion, a quad also needs its own pass when it is visible inside that pass's virtual view */
  var visInPass = [false, false];
  if(rec){
    for(i = 0; i < 2; i++){
      setPortalCam(_pVMat[i], i);
      visInPass[i] = portalInFrustum(portalCam, portals[i]);
    }
  }
  var grpVis = [p0.group.visible, p1.group.visible];
  var gunVis = gunGroup.visible, gunLightVis = gunLight.visible;
  gunGroup.visible = false;
  gunLight.visible = false;
  p0.group.visible = false;
  p1.group.visible = false;
  _prevClipPlanes = renderer.clippingPlanes;
  for(i = 0; i < 2; i++){
    if(!visMain[i] && !(rec && visInPass[i])) continue;
    a = portals[i]; b = portals[1 - i];
    setPortalCam(_pVMat[i], i);
    clipPlane.setFromNormalAndCoplanarPoint(b.normal, b.pos);
    renderer.clippingPlanes = [clipPlane];
    if(rec && visInPass[i]){
      a.viewMat.map = a.bufs[a.latest].texture;
      updatePortalUV(a, b, _pVMat[i], a.view);
      a.view.visible = true;
      a.group.visible = true;
    }
    var target = 1 - a.latest;
    renderer.setRenderTarget(a.bufs[target]);
    renderer.render(scene, portalCam);
    renderer.setRenderTarget(null);
    a.latest = target;
    if(rec && visInPass[i]) a.group.visible = false;
  }
  renderer.clippingPlanes = _prevClipPlanes;
  if(_prevClipPlanes && _prevClipPlanes.length === 0 && renderer.clippingPlanes !== _prevClipPlanes) renderer.clippingPlanes = _prevClipPlanes;
  p0.group.visible = grpVis[0];
  p1.group.visible = grpVis[1];
  gunGroup.visible = gunVis;
  gunLight.visible = gunLightVis;
  for(i = 0; i < 2; i++){
    if(!visMain[i]) continue;
    a = portals[i]; b = portals[1 - i];
    a.viewMat.map = a.bufs[a.latest].texture;
    updatePortalUV(a, b, camera.matrixWorld, a.view);
  }
}

/* ---------- portal open / close animation ---------- */
function updatePortalAnims(dt){
  for(var i = 0; i < 2; i++){
    var p = portals[i];
    if(!p.active) continue;
    if(p.closing){
      p.open -= dt / 0.13;
      if(p.open <= 0){
        p.open = 0; p.active = false; p.closing = false;
        p.group.visible = false; p.view.visible = false;
        p.light.visible = false; p.light.intensity = 0;
        continue;
      }
    } else if(p.open < 1){
      p.open = Math.min(1, p.open + dt / 0.22);
    }
    var o = p.open;
    var sc = 0.3 + 0.7 * (1 - Math.pow(1 - o, 3));
    p.group.visible = true;
    p.group.scale.setScalar(sc);
    p.light.visible = true;
    p.light.intensity = (0.95 + 0.15 * Math.sin(animT * 3.2 + i * 1.4)) * o;
    p.halo.material.opacity = (0.24 + 0.1 * Math.sin(animT * 3.2 + i * 1.7)) * o;
  }
}

/* ---------- aim highlight + ghost preview ---------- */
function updateAimHighlight(){
  var cls = '';
  var showGhost = false, ghostOk = false, fr = null;
  if(mode === 'playing'){
    if(heldCube){
      cls = 'holding';
    } else {
      var hit = aimInfo();
      var portalable = false, ok = false;
      if(hit){
        portalable = !!hit.object.userData.portalable;
        var fit = portalFitSurface(hit);
        if(fit.ok){
          var clear = !portalSpotBlocked(fit.fr) && !portalOverlapsOther(fit.fr, 0) && !portalOverlapsOther(fit.fr, 1);
          showGhost = true; ghostOk = clear; fr = fit.fr;
          ok = clear;
        }
      }
      if(ok) cls = 'ok';
      else if(nearCube()) cls = 'ok';
      else if(portalable) cls = 'blocked';
    }
  }
  if(showGhost && fr){
    ghostGroup.visible = true;
    ghostGroup.position.copy(fr.pos);
    ghostGroup.quaternion.setFromRotationMatrix(fr.mat);
    ghostRingMat.color.setHex(ghostOk ? 0x9fe6ff : 0xff5d6a);
    ghostCoreMat.color.setHex(ghostOk ? 0x9fe6ff : 0xff5d6a);
  } else {
    ghostGroup.visible = false;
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
  if(TEX.fizz){
    TEX.fizz.offset.y = (t * 0.35) % 1;
    TEX.fizz.offset.x = Math.sin(t * 0.9) * 0.03;
  }
  if(exitObj && exitUnlocked){
    var o = exitObj;
    o.beamMat.opacity = 0.17 + 0.06 * Math.sin(t * 3.0);
    o.sprite.position.y = 2.95 + 0.07 * Math.sin(t * 2.0);
    o.light.intensity = 1.15 + 0.15 * Math.sin(t * 2.6);
  }
  for(i = 0; i < switches.length; i++){
    var sw = switches[i];
    if(sw.pressed) sw.ringMat.emissiveIntensity = 0.85 + 0.2 * Math.sin(t * 5.0);
  }
  var cc = 0.84 + 0.1 * Math.sin(t * 2.0);
  for(i = 0; i < cubes.length; i++){
    var cube = cubes[i];
    cube.coreMat.opacity = cube.held ? 1 : cc;
    cube.coreMat.color.setHex(cube.held ? 0xa8e8ff : 0x8fd4ff);
  }
  if(ghostGroup.visible){
    ghostRingMat.opacity = 0.68 + 0.24 * Math.sin(t * 5.2);
    ghostCoreMat.opacity = 0.14 + 0.06 * Math.sin(t * 5.2);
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
    } else if(switches.length && animT - lastLockFlash > 2.5){
      lastLockFlash = animT;
      flash('EXIT LOCKED — HOLD DOWN EVERY RED BUTTON', 2.0);
    }
  }
}

/* ---------- audio state ---------- */
function updateAudio(){
  if(!audioUnlocked) return;
  try {
    SND.setMusic(mode === 'menu');
    if(mode === 'playing'){
      var hs = [];
      for(var i = 0; i < 2; i++){
        var p = portals[i];
        var on = p.active && !p.closing && p.open > 0.3;
        var d = 99;
        if(on){
          var dx = player.pos.x - p.pos.x, dy = player.pos.y + 1.0 - p.pos.y, dz = player.pos.z - p.pos.z;
          d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        hs.push({ on:on, d:d });
      }
      SND.hums(hs);
    } else {
      SND.hums([{ on:false }, { on:false }]);
    }
  } catch(e){}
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
    if(resTimer >= 1.8){
      resTimer = 0;
      if(settings.adaptive){
        if(fpsShown < 38 && resScale > 0.5){
          resScale = Math.max(0.5, resScale - 0.14);
          resize();
        } else if(fpsShown > 56 && resScale < 1){
          resScale = Math.min(1, resScale + 0.08);
          resize();
        }
      }
    }
  }

  if(mode === 'playing'){
    elapsed += dt;
    updatePlayer(dt);
    updateCubes(dt);
    updateFizzlers(dt);
    updateDoors(dt);
    checkWinAndExit();
    if(elapsed > 22 && el.hintPanel && !el.hintPanel.classList.contains('dim')) el.hintPanel.classList.add('dim');
    if(el.timer) el.timer.textContent = fmtTime(elapsed);
    if(settings.challenge && el.runState){
      var rs = 'PORTALS ' + runStats.portals + ' / STEPS ' + runStats.steps + (runStats.deaths ? ' / DEATHS ' + runStats.deaths : '');
      if(el.runState.textContent !== rs) el.runState.textContent = rs;
    }
  } else if(mode === 'menu'){
    var base = curLevel ? (curLevel.spawnYaw || 0) : 0;
    player.yaw = base + Math.sin(animT * 0.22) * 0.4;
    player.pitch = -0.04 + Math.sin(animT * 0.17) * 0.05;
    updateDoors(dt);
  } else {
    updateDoors(dt);
  }

  camera.position.set(player.pos.x, player.pos.y + (player.eyeH || EYE), player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld(true);

  if(fx.fovPunch > 0.01 || Math.abs(camera.fov - settings.fov) > 0.01){
    fx.fovPunch *= Math.exp(-dt * 5.5);
    if(fx.fovPunch < 0.02) fx.fovPunch = 0;
    var nf = settings.fov + fx.fovPunch;
    if(Math.abs(camera.fov - nf) > 0.01){
      camera.fov = nf;
      camera.updateProjectionMatrix();
    }
  }

  updateGun(dt);
  updateBeamFx(dt);
  updatePortalAnims(dt);
  updateAnims(dt);

  if(tpFlashV > 0.001){
    tpFlashV = Math.max(0, tpFlashV - dt * 1.9);
    if(el.tpFlash){
      el.tpFlash.style.opacity = tpFlashV <= 0.001 ? '0' : tpFlashV.toFixed(3);
    }
  }

  aimTimer -= dt;
  if(aimTimer <= 0){ aimTimer = 0.07; updateAimHighlight(); }

  if(pendingSay && animT >= pendingSay.at){
    var ps = pendingSay; pendingSay = null;
    say(ps.text, ps.dur);
  }
  if(subUntil && animT > subUntil){ if(el.subtitle) el.subtitle.classList.remove('show'); subUntil = 0; }
  if(titleUntil && animT > titleUntil){ if(el.titleCard) el.titleCard.classList.remove('show'); titleUntil = 0; }
  if(flashUntil && now > flashUntil){ if(el.flash) el.flash.style.opacity = '0'; flashUntil = 0; }
  if(toastUntil && now > toastUntil){ if(el.toast) el.toast.classList.remove('show'); toastUntil = 0; }

  if(mode === 'playing') renderPortalViews();
  renderer.setRenderTarget(null);
  if(shadowDirty){ renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
  renderer.render(scene, camera);
  updateAudio();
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
