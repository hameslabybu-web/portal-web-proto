/* =====================================================================
   40_world.js  —  constants, state, portal gun, portals, level objects
   ===================================================================== */
var PLAYER_HALF = 0.3, PLAYER_H = 1.72, PLAYER_CROUCH_H = 1.08, EYE = 1.58, EYE_CROUCH = 0.82;
var GRAV = 19, RUN = 4.6, RUN_CROUCH = 2.7, JUMP = 6.0, AIR_ACCEL = 3.4, MAX_FALL = 22;
var CUBE_HALF = 0.4, PORTAL_R = 0.55, PORTAL_MARGIN = 0.06, BASE_Y = -1.4, KILL_Y = -0.30, GOO_Y = -0.5;
var PORTAL_COLORS = [0x39a8ff, 0xff8a2a];
var PORTAL_GLOW = [0x8fd4ff, 0xffc07a];
var EXIT_RADIUS = 0.85;
var GUN_TIP = V3(0, 0, 0);
var PORTAL_RT_W = 480, PORTAL_RT_H = 270;

var player = { pos:V3(), vel:V3(), spawn:V3(0, 0, 7.5), yaw:0, pitch:0, grounded:false, teleCooldown:0, blockPortal:-1, crouch:false, eyeH:EYE };
var keys = {};
var mode = 'menu';
var curIdx = 0, curLevel = null, elapsed = 0, exitUnlocked = true;
var progress = { unlocked: 0, best: {} };
var heldCube = null;
var cubes = [], switches = [], doors = [], fizzlers = [];
var colliders = [], shootables = [], decos = [];
var mats = null, levelGroup = null, levelTextures = [];
var exitPos = V3(), exitObj = null;
var shadowDirty = true;
var fx = { recoil:0, flash:0, flashIdx:0, swayX:0, swayY:0, beamT:0, beamDur:0.16, walkT:0, fovPunch:0, stepDist:0 };
var raycaster = null;
var animT = 0;
var tpFlashV = 0;
var worldQuiet = false;
var runStats = { portals:0, teleports:0, steps:0, deaths:0, fling:0, distance:0 };
function sfx(name, arg){ if(worldQuiet) return; SND.play(name, arg); }

/* ---------- portal frame helper ---------- */
function frameFor(normal, point){
  var n = normal.clone().normalize();
  var refUp = Math.abs(n.y) > 0.5 ? V3(0,0,-1) : V3(0,1,0);
  var up = refUp.clone().sub(n.clone().multiplyScalar(refUp.dot(n))).normalize();
  var right = new THREE.Vector3().crossVectors(up, n).normalize();
  var mat = new THREE.Matrix4().makeBasis(right, up, n);
  mat.setPosition(point);
  return { normal:n, up:up, right:right, mat:mat, inv:mat.clone().invert(), pos:point.clone() };
}

/* ---------- portals (ping-pong render targets give free recursion) ---------- */
function newPortalRT(tint){
  var rt = new THREE.WebGLRenderTarget(PORTAL_RT_W, PORTAL_RT_H, { minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, format:THREE.RGBAFormat, stencilBuffer:false });
  rt.texture.wrapS = rt.texture.wrapT = THREE.ClampToEdgeWrapping;
  rt.texture.encoding = THREE.sRGBEncoding;
  rt.texture.generateMipmaps = false;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(tint, 1);
  renderer.clear();
  renderer.setRenderTarget(null);
  renderer.setClearColor(0x090c11, 1);
  return rt;
}
function makePortal(idx){
  var group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  var tint = idx === 0 ? 0x07131f : 0x1c0d04;
  var bufs = [newPortalRT(tint), newPortalRT(tint)];

  var geo = new THREE.CircleGeometry(PORTAL_R, 40);
  var viewMat = new THREE.MeshBasicMaterial({ map: bufs[0].texture, side: THREE.FrontSide });
  var view = new THREE.Mesh(geo, viewMat);
  view.position.z = 0.008;
  group.add(view);

  var pa = geo.attributes.position, localXY = new Float32Array(pa.count * 2);
  for(var i = 0; i < pa.count; i++){ localXY[i*2] = pa.getX(i); localXY[i*2+1] = pa.getY(i); }

  var backing = new THREE.Mesh(new THREE.CircleGeometry(PORTAL_R * 1.34, 40), new THREE.MeshBasicMaterial({ color:0x080c12, side:THREE.DoubleSide }));
  backing.position.z = 0.002;
  group.add(backing);

  var rim = new THREE.Mesh(new THREE.RingGeometry(PORTAL_R, PORTAL_R * 1.1, 48, 1), new THREE.MeshBasicMaterial({ color:PORTAL_COLORS[idx], side:THREE.DoubleSide }));
  rim.position.z = 0.012;
  group.add(rim);

  var rim2 = new THREE.Mesh(new THREE.RingGeometry(PORTAL_R * 1.1, PORTAL_R * 1.15, 48, 1), new THREE.MeshBasicMaterial({ color:0x080c12, side:THREE.DoubleSide }));
  rim2.position.z = 0.011;
  group.add(rim2);

  var halo = new THREE.Mesh(new THREE.RingGeometry(PORTAL_R * 1.02, PORTAL_R * 1.46, 48, 1), new THREE.MeshBasicMaterial({ color:PORTAL_GLOW[idx], transparent:true, opacity:0.3, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false }));
  halo.position.z = 0.014;
  group.add(halo);

  var light = new THREE.PointLight(PORTAL_COLORS[idx], 0, 6.5, 1.5);
  light.position.z = 0.65;
  light.visible = false;
  group.add(light);

  return { idx:idx, active:false, closing:false, open:0, group:group, bufs:bufs, latest:0, view:view, viewMat:viewMat, uvAttr:geo.attributes.uv, localXY:localXY, count:pa.count,
    rim:rim, halo:halo, light:light, pos:V3(), normal:V3(0,0,1), up:V3(0,1,0), right:V3(1,0,0), mat:new THREE.Matrix4(), inv:new THREE.Matrix4() };
}
var portals = [makePortal(0), makePortal(1)];

function clearPortals(){
  for(var i = 0; i < 2; i++){
    var p = portals[i];
    p.active = false; p.closing = false; p.open = 0;
    p.group.visible = false; p.group.scale.setScalar(1);
    p.light.intensity = 0; p.light.visible = false;
    p.view.visible = false;
  }
  player.blockPortal = -1;
}
function portalReady(p){ return p.active && !p.closing && p.open > 0.55; }
function fizzlePortals(){
  var any = false;
  for(var i = 0; i < 2; i++){
    var p = portals[i];
    if(p.active && !p.closing){ p.closing = true; any = true; }
  }
  if(any) player.blockPortal = -1;
  return any;
}

/* ---------- portal placement ghost preview ---------- */
var ghostRingMat = new THREE.MeshBasicMaterial({ color:0x9fe6ff, transparent:true, opacity:0.9, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending });
var ghostCoreMat = new THREE.MeshBasicMaterial({ color:0x9fe6ff, transparent:true, opacity:0.15, side:THREE.DoubleSide, depthWrite:false });
var ghostGroup = new THREE.Group();
ghostGroup.add(new THREE.Mesh(new THREE.RingGeometry(PORTAL_R * 0.9, PORTAL_R * 1.02, 40), ghostRingMat));
ghostGroup.add(new THREE.Mesh(new THREE.CircleGeometry(PORTAL_R * 0.88, 32), ghostCoreMat));
ghostGroup.visible = false;
scene.add(ghostGroup);

/* ---------- portal gun viewmodel ---------- */
var gunGroup = new THREE.Group();
var GUN_BASE = V3(0.335, -0.325, -0.50);
gunGroup.position.copy(GUN_BASE);
camera.add(gunGroup);
var gunMuzzle = new THREE.Object3D();
var gunFlash = null;
var GM = (function(){
  function std(c, r, m){ return new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m, depthTest:false, depthWrite:false }); }
  function basic(c){ return new THREE.MeshBasicMaterial({ color:c, depthTest:false, depthWrite:false }); }
  return {
    white: std(0xf4f6f9, 0.32, 0.5),
    dark:  std(0x2a313c, 0.45, 0.65),
    grip:  std(0x343b47, 0.7, 0.25),
    suit:  std(0xe9edf2, 0.78, 0.06),
    glove: std(0x38404c, 0.62, 0.2),
    orange: std(0xff7a1f, 0.35, 0.3),
    blue: basic(0x8fd4ff),
    orangeL: basic(0xffc07a),
    core: basic(0x8fd4ff),
    flash: new THREE.MeshBasicMaterial({ color:0x8fd4ff, transparent:true, opacity:0, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending })
  };
})();

(function buildGun(){
  var g = gunGroup, AX = -0.025, AY = 0.02;
  function part(geo, mat, x, y, z, rx, ry, rz, parent){
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.frustumCulled = false; m.renderOrder = 1000;
    (parent || g).add(m);
    return m;
  }
  var lathePts = [[0.012,0],[0.045,0.012],[0.06,0.045],[0.058,0.09],[0.072,0.12],[0.083,0.165],[0.086,0.22],[0.08,0.27],[0.073,0.31],[0.081,0.345],[0.076,0.40],[0.068,0.405]];
  var pts = [];
  for(var i = 0; i < lathePts.length; i++) pts.push(new THREE.Vector2(lathePts[i][0], lathePts[i][1]));
  part(new THREE.LatheGeometry(pts, 22), GM.white, AX, AY, 0.075, -HALF_PI);
  part(new THREE.CylinderGeometry(0.052, 0.062, 0.06, 18), GM.dark, AX, AY, 0.085, HALF_PI);
  part(new THREE.TorusGeometry(0.082, 0.014, 8, 26), GM.dark, AX, AY, -0.335);
  part(new THREE.CylinderGeometry(0.046, 0.054, 0.2, 18), GM.dark, AX, AY, -0.34, HALF_PI);
  part(new THREE.CylinderGeometry(0.036, 0.05, 0.07, 18), GM.dark, AX, AY, -0.455, HALF_PI);
  part(new THREE.TorusGeometry(0.086, 0.015, 8, 26), GM.dark, AX, AY, -0.455);
  part(new THREE.SphereGeometry(0.034, 14, 10), GM.core, AX, AY, -0.405);
  part(new THREE.BoxGeometry(0.05, 0.022, 0.2), GM.dark, AX, AY + 0.092, -0.14);
  part(new THREE.BoxGeometry(0.024, 0.012, 0.15), GM.blue, AX, AY + 0.106, -0.14);
  part(new THREE.BoxGeometry(0.016, 0.03, 0.16), GM.blue, AX - 0.081, AY + 0.01, -0.13);
  part(new THREE.BoxGeometry(0.016, 0.03, 0.16), GM.orangeL, AX + 0.081, AY + 0.01, -0.13);
  part(new THREE.SphereGeometry(0.019, 10, 8), GM.core, AX, AY + 0.058, 0.085);
  part(new THREE.BoxGeometry(0.045, 0.03, 0.22), GM.dark, AX, AY - 0.086, -0.12);
  part(new THREE.BoxGeometry(0.06, 0.2, 0.08), GM.grip, AX + 0.01, AY - 0.16, 0.04, 0.28);
  part(new THREE.BoxGeometry(0.068, 0.095, 0.056), GM.white, AX + 0.01, AY - 0.145, 0.004, 0.28);
  part(new THREE.TorusGeometry(0.04, 0.008, 6, 14, PI), GM.dark, AX + 0.01, AY - 0.088, -0.028, 0, 0, PI);
  var angs = [HALF_PI, 210 * PI / 180, 330 * PI / 180];
  for(var c = 0; c < 3; c++){
    var piv = new THREE.Object3D();
    piv.position.set(AX, AY, 0);
    piv.rotation.z = angs[c] - HALF_PI;
    g.add(piv);
    part(new THREE.BoxGeometry(0.024, 0.032, 0.13), GM.dark, 0, 0.093, -0.5, 0, 0, 0, piv);
    part(new THREE.BoxGeometry(0.026, 0.062, 0.044), GM.white, 0, 0.079, -0.585, 0.35, 0, 0, piv);
    part(new THREE.BoxGeometry(0.034, 0.02, 0.024), GM.dark, 0, 0.068, -0.6, 0.35, 0, 0, piv);
  }
  gunMuzzle.position.set(AX, AY, -0.62);
  g.add(gunMuzzle);
  gunFlash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), GM.flash);
  gunFlash.position.set(AX, AY, -0.61);
  gunFlash.frustumCulled = false; gunFlash.renderOrder = 1001; gunFlash.visible = false;
  g.add(gunFlash);
  /* glove + sleeve + arm */
  part(new THREE.BoxGeometry(0.078, 0.1, 0.096), GM.glove, AX + 0.012, AY - 0.17, 0.04, 0.28);
  for(var k = 0; k < 3; k++){
    part(new THREE.BoxGeometry(0.072, 0.026, 0.034), GM.glove, AX + 0.012, AY - 0.108 - k * 0.035, -0.016 + k * 0.012, 0.28);
  }
  var W = V3(0.2, -0.39, 0.27), G = V3(0.0, -0.205, 0.055);
  var dir = G.clone().sub(W), len = dir.length();
  dir.multiplyScalar(1 / len);
  var mid = W.clone().add(G).multiplyScalar(0.5);
  var sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.086, len, 16), GM.suit);
  sleeve.position.copy(mid);
  sleeve.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
  sleeve.frustumCulled = false; sleeve.renderOrder = 1000;
  g.add(sleeve);
  var cuff = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.017, 8, 20), GM.orange);
  cuff.position.copy(W.clone().addScaledVector(dir, 0.045));
  cuff.quaternion.setFromUnitVectors(V3(0, 0, 1), dir);
  cuff.frustumCulled = false; cuff.renderOrder = 1000;
  g.add(cuff);
  var cuff2 = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 20), GM.dark);
  cuff2.position.copy(W.clone().addScaledVector(dir, 0.17));
  cuff2.quaternion.copy(cuff.quaternion);
  cuff2.frustumCulled = false; cuff2.renderOrder = 1000;
  g.add(cuff2);
  g.traverse(function(o){ if(o.isMesh){ o.frustumCulled = false; o.renderOrder = 1000; } });
})();
var gunLight = new THREE.PointLight(0xffffff, 1.1, 2.4, 2);
gunLight.position.set(0.22, -0.02, 0.26);
camera.add(gunLight);

function gunSetColor(idx){
  GM.core.color.setHex(PORTAL_GLOW[idx]);
  GM.flash.color.setHex(PORTAL_GLOW[idx]);
}
function updateGun(dt){
  fx.recoil = Math.max(0, fx.recoil - dt * 6.5);
  fx.flash = Math.max(0, fx.flash - dt * 9);
  var swayDecay = Math.exp(-dt * 10);
  fx.swayX *= swayDecay; fx.swayY *= swayDecay;
  var vx = player.vel.x, vz = player.vel.z;
  var spd = Math.sqrt(vx * vx + vz * vz);
  var moving = player.grounded ? Math.min(1, spd / RUN) : 0;
  if(moving > 0.05) fx.walkT += dt * (5 + 8 * moving);
  var bobX = Math.cos(fx.walkT) * 0.009 * moving;
  var bobY = Math.abs(Math.sin(fx.walkT)) * 0.011 * moving;
  var rc = fx.recoil * fx.recoil;
  var crouchDrop = player.crouch ? -0.035 : 0;
  gunGroup.position.set(GUN_BASE.x + bobX + fx.swayX, GUN_BASE.y - bobY + fx.swayY + crouchDrop - (player.grounded ? 0 : 0.014) - rc * 0.02, GUN_BASE.z + fx.recoil * 0.07);
  gunGroup.rotation.set(fx.recoil * 0.16 + fx.swayY * 1.4, fx.swayX * 1.8, fx.swayX * 0.9);
  GM.flash.opacity = fx.flash * 0.85;
  gunFlash.visible = fx.flash > 0.02;
  gunFlash.scale.setScalar(0.7 + fx.flash * 1.3);
  GM.core.color.setHex(PORTAL_GLOW[fx.flashIdx || 0]);
}

/* ---------- shot beam fx ---------- */
var shotBeamMat = new THREE.MeshBasicMaterial({ color:0x8fd4ff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
var shotBeam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), shotBeamMat);
shotBeam.visible = false; shotBeam.frustumCulled = false;
scene.add(shotBeam);
var shotGlowMat = new THREE.SpriteMaterial({ map:TEX.glow, color:0x8fd4ff, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false });
var shotGlow = new THREE.Sprite(shotGlowMat);
shotGlow.visible = false;
scene.add(shotGlow);
function beamFx(from, to, idx){
  var dir = to.clone().sub(from), len = dir.length();
  if(len < 0.001) return;
  dir.multiplyScalar(1 / len);
  shotBeam.position.copy(from).addScaledVector(dir, len * 0.5);
  shotBeam.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
  shotBeam.scale.set(0.016, len, 0.016);
  shotBeam.visible = true;
  shotBeamMat.color.setHex(PORTAL_GLOW[idx]);
  shotGlow.position.copy(to);
  shotGlow.scale.setScalar(0.8);
  shotGlow.visible = true;
  shotGlowMat.color.setHex(PORTAL_GLOW[idx]);
  fx.beamT = fx.beamDur;
}
function updateBeamFx(dt){
  if(fx.beamT <= 0) return;
  fx.beamT = Math.max(0, fx.beamT - dt);
  var k = fx.beamT / fx.beamDur;
  shotBeamMat.opacity = k * 0.9;
  shotGlowMat.opacity = k * 0.95;
  shotGlow.scale.setScalar(0.5 + k * 0.9);
  if(fx.beamT <= 0){ shotBeam.visible = false; shotGlow.visible = false; }
}

/* ---------- level materials (Lambert = cheap per-pixel) ---------- */
function makeLevelMats(th){
  var m = {};
  function lam(key, color){ return new THREE.MeshLambertMaterial({ map:TEX[key], color:color }); }
  m.wall = lam('wall', th.wall);
  m.floor = lam('floor', th.floor);
  m.block = lam('block', th.block);
  m.ceil = lam('ceil', th.ceil);
  m.dark = lam('dark', th.dark);
  m.goo = new THREE.MeshLambertMaterial({ map:TEX.goo, color:th.goo, emissive:th.goo, emissiveMap:TEX.goo, emissiveIntensity:0.62 });
  return m;
}
var SHARED_TEX = null;
function isSharedTex(t){
  if(!SHARED_TEX){
    SHARED_TEX = [TEX.wall, TEX.floor, TEX.block, TEX.ceil, TEX.dark, TEX.goo, TEX.cube, TEX.frame, TEX.zone, TEX.glow, TEX.exitText, TEX.hazard, TEX.logo, TEX.fizz];
  }
  return SHARED_TEX.indexOf(t) >= 0;
}

/* ---------- level building ---------- */
function addLevelBox(b){
  var w = b.x[1] - b.x[0], h = b.y[1] - b.y[0], d = b.z[1] - b.z[0];
  var s = b.s || 'block';
  var geo = tiledBox(w, h, d, 2.2);
  var mat;
  if(s === 'slab') mat = [mats.dark, mats.dark, (b.dark ? mats.dark : mats.floor), mats.dark, mats.dark, mats.dark];
  else if(s === 'wall') mat = mats.wall;
  else if(s === 'ceil') mat = mats.ceil;
  else if(s === 'dark') mat = mats.dark;
  else mat = [mats.block, mats.block, mats.block, mats.dark, mats.block, mats.block];
  var mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((b.x[0] + b.x[1]) * 0.5, (b.y[0] + b.y[1]) * 0.5, (b.z[0] + b.z[1]) * 0.5);
  mesh.castShadow = b.shadow !== false && s !== 'slab' && s !== 'ceil';
  mesh.receiveShadow = true;
  levelGroup.add(mesh);
  if(b.col !== false) colliders.push(new THREE.Box3(V3(b.x[0], b.y[0], b.z[0]), V3(b.x[1], b.y[1], b.z[1])));
  if(s !== 'ceil' && b.col !== false){
    mesh.userData.portalable = !!b.p;
    if(b.p){
      var reg;
      if(b.pad){ reg = new THREE.Box3(V3(b.pad[0], b.y[1], b.pad[2]), V3(b.pad[1], b.y[1], b.pad[3])); drawPadDecal(b.pad, b.y[1]); }
      else if(b.reg){ reg = new THREE.Box3(V3(b.reg[0][0], b.reg[0][1], b.reg[0][2]), V3(b.reg[1][0], b.reg[1][1], b.reg[1][2])); }
      else if(s === 'slab'){ reg = new THREE.Box3(V3(b.x[0], b.y[1], b.z[0]), V3(b.x[1], b.y[1], b.z[1])); }
      else { reg = new THREE.Box3(V3(b.x[0], b.y[0], b.z[0]), V3(b.x[1], b.y[1], b.z[1])); }
      mesh.userData.region = reg;
    }
    shootables.push(mesh);
  } else if(s === 'ceil' && b.p){
    mesh.userData.portalable = true;
    mesh.userData.region = b.reg ? new THREE.Box3(V3(b.reg[0][0], b.reg[0][1], b.reg[0][2]), V3(b.reg[1][0], b.reg[1][1], b.reg[1][2])) : new THREE.Box3(V3(b.x[0], b.y[0], b.z[0]), V3(b.x[1], b.y[1], b.z[1]));
    shootables.push(mesh);
  }
  return mesh;
}
function drawPadDecal(pad, y){
  var w = pad[1] - pad[0], d = pad[3] - pad[2];
  var mat = new THREE.MeshBasicMaterial({ map:TEX.frame, color:0x7fd4ff, transparent:true, opacity:0.8, depthWrite:false });
  var m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -HALF_PI;
  m.position.set((pad[0] + pad[1]) / 2, y + 0.007, (pad[2] + pad[3]) / 2);
  levelGroup.add(m);
  decos.push({ mat:mat, base:0.8, pulse:0.18, phase:Math.random() * 6 });
}
function addZone(z){
  var n = V3(z.n[0], z.n[1], z.n[2]).normalize();
  var fr = frameFor(n, V3(z.p[0], z.p[1], z.p[2]));
  var mat = new THREE.MeshBasicMaterial({ map:TEX.zone, color:z.c || 0x3f9bff, transparent:true, opacity:1, depthWrite:false, side:THREE.DoubleSide });
  var m = new THREE.Mesh(new THREE.PlaneGeometry(z.w, z.h), mat);
  m.position.copy(fr.pos);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.right, fr.up, fr.normal));
  levelGroup.add(m);
  decos.push({ mat:mat, base:0.88, pulse:0.16, phase:Math.random() * 6 });
}
function addSign(s){
  var w = s.w || 2.6, h = s.h || 0.65;
  var tex = makeSignTexture(s.t, s.s, s.c);
  levelTextures.push(tex);
  var mat = new THREE.MeshBasicMaterial({ map:tex, transparent:true });
  var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(s.p[0], s.p[1], s.p[2]);
  var ry = s.ry || 0;
  if(s.n) ry = Math.atan2(s.n[0], s.n[2]);
  m.rotation.y = ry;
  levelGroup.add(m);
}
function addLamp(l){
  var col = l.c || 0xf4f8ff;
  var m = new THREE.Mesh(new THREE.PlaneGeometry(l.s[0], l.s[1]), new THREE.MeshBasicMaterial({ color:col, side:THREE.DoubleSide }));
  m.rotation.x = HALF_PI;
  m.position.set(l.p[0], l.p[1], l.p[2]);
  levelGroup.add(m);
  var gMat = new THREE.MeshBasicMaterial({ map:TEX.glow, color:col, transparent:true, opacity:0.2, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  var g = new THREE.Mesh(new THREE.PlaneGeometry(l.s[0] * 1.6, l.s[1] * 1.6), gMat);
  g.rotation.x = HALF_PI; g.position.set(l.p[0], l.p[1] - 0.025, l.p[2]);
  levelGroup.add(g);
  decos.push({ mat:gMat, base:0.2, pulse:0.04, phase:Math.random() * 6 });
}
function buildRoom(room){
  var x0 = room.x0, x1 = room.x1, z0 = room.z0, z1 = room.z1, h = room.h, yb = BASE_Y, th = 0.6;
  var walls = room.walls || {};
  addLevelBox({ x:[x0 - th, x1 + th], y:[yb - th, yb], z:[z0 - th, z1 + th], s:'dark', shadow:false });
  var defs = [
    ['left',  [x0 - th, x0, yb, h, z0 - th, z1 + th], [[x0, 0, z0], [x0, h, z1]]],
    ['right', [x1, x1 + th, yb, h, z0 - th, z1 + th], [[x1, 0, z0], [x1, h, z1]]],
    ['back',  [x0 - th, x1 + th, yb, h, z0 - th, z0], [[x0, 0, z0], [x1, h, z0]]],
    ['front', [x0 - th, x1 + th, yb, h, z1, z1 + th], [[x0, 0, z1], [x1, h, z1]]],
    ['ceil',  [x0 - th, x1 + th, h, h + th, z0 - th, z1 + th], [[x0, h, z0], [x1, h, z1]]]
  ];
  for(var i = 0; i < defs.length; i++){
    var key = defs[i][0], d = defs[i][1], reg = defs[i][2];
    var ov = walls[key] || {};
    if(ov.skip) continue;
    addLevelBox({ x:[d[0], d[1]], y:[d[2], d[3]], z:[d[4], d[5]], s:ov.s || (key === 'ceil' ? 'ceil' : 'wall'), p:ov.p !== false, reg:ov.reg || reg, shadow:key !== 'ceil' });
  }
  /* ceiling light bars */
  var spanX = x1 - x0, spanZ = z1 - z0;
  var cols = Math.max(1, Math.round(spanX / 6.5)), rows = Math.max(1, Math.round(spanZ / 6.5));
  var lightMat = new THREE.MeshBasicMaterial({ color:0xdff0ff });
  var glowMat = new THREE.MeshBasicMaterial({ map:TEX.glow, color:0xbfe0ff, transparent:true, opacity:0.32, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  for(var r = 0; r < rows; r++){
    for(var c = 0; c < cols; c++){
      var lx = x0 + spanX * (c + 0.5) / cols, lz = z0 + spanZ * (r + 0.5) / rows;
      var bw = Math.min(3.4, spanX / cols * 0.55);
      var bar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.06, 0.42), lightMat);
      bar.position.set(lx, h - 0.035, lz);
      levelGroup.add(bar);
      var glow = new THREE.Mesh(new THREE.PlaneGeometry(bw * 1.35, 0.9), glowMat);
      glow.rotation.x = HALF_PI;
      glow.position.set(lx, h - 0.075, lz);
      levelGroup.add(glow);
    }
  }
  /* aperture logo decals on the side walls */
  var logoMat = new THREE.MeshBasicMaterial({ map:TEX.logo, color:0xdff1ff, transparent:true, opacity:0.26, depthWrite:false });
  if(spanZ > 9){
    var la = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), logoMat);
    la.position.set(x0 + 0.012, h - 1.55, z0 + 2.6); la.rotation.y = HALF_PI; levelGroup.add(la);
    var lb = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), logoMat);
    lb.position.set(x1 - 0.012, h - 1.55, z1 - 2.6); lb.rotation.y = -HALF_PI; levelGroup.add(lb);
  }
}

/* ---------- cubes ---------- */
var cubeBodyMat = null, cubeBarMat = null;
function makeCube(x, y, z){
  if(!cubeBodyMat){
    cubeBodyMat = new THREE.MeshStandardMaterial({ map:TEX.cube, roughness:0.55, metalness:0.25 });
    cubeBarMat = new THREE.MeshStandardMaterial({ color:0x2c333e, roughness:0.5, metalness:0.5 });
  }
  var grp = new THREE.Group();
  var body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), cubeBodyMat);
  body.castShadow = true; body.receiveShadow = true;
  grp.add(body);
  var edges = [[1,1,0],[1,-1,0],[-1,1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1],[0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1]];
  for(var i = 0; i < edges.length; i++){
    var e = edges[i];
    var bar = new THREE.Mesh(new THREE.BoxGeometry(e[0] ? 0.07 : 0.835, e[1] ? 0.07 : 0.835, e[2] ? 0.07 : 0.835), cubeBarMat);
    bar.position.set(e[0] * 0.4, e[1] * 0.4, e[2] * 0.4);
    grp.add(bar);
  }
  var coreMat = new THREE.MeshBasicMaterial({ map:TEX.frame, color:0x8fd4ff, transparent:true, opacity:0.95, depthWrite:false });
  var faces = [
    [0.408, 0, 0, 0, HALF_PI, 0], [-0.408, 0, 0, 0, -HALF_PI, 0],
    [0, 0.408, 0, -HALF_PI, 0, 0], [0, -0.408, 0, HALF_PI, 0, 0],
    [0, 0, 0.408, 0, 0, 0], [0, 0, -0.408, 0, PI, 0]
  ];
  for(var f = 0; f < faces.length; f++){
    var fd = faces[f];
    var q = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), coreMat);
    q.position.set(fd[0], fd[1], fd[2]);
    q.rotation.set(fd[3], fd[4], fd[5]);
    grp.add(q);
  }
  grp.position.set(x, y, z);
  levelGroup.add(grp);
  var c = { group:grp, coreMat:coreMat, vel:V3(), held:false, onGround:false, spawn:V3(x, y, z), lastPortal:-1, inGoo:false, restTimer:0 };
  cubes.push(c);
  return c;
}

/* ---------- switches: pedestal buttons + floor pressure plates ---------- */
var btnMetalMat = null, plateBaseMat = null;
function makeSwitch(def){
  if(Array.isArray(def)) return makeButton(def[0], def[1], def[2]);
  if(def.t === 'plate') return makePlate(def.p[0], def.p[1], def.p[2], def.r || 0.95);
  return makeButton(def.p[0], def.p[1], def.p[2]);
}
function makeButton(x, y, z){
  if(!btnMetalMat) btnMetalMat = new THREE.MeshLambertMaterial({ color:0x3a4250 });
  var grp = new THREE.Group();
  grp.position.set(x, y, z);
  var base = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.74, 0.09, 30), btnMetalMat);
  base.position.y = 0.045; base.receiveShadow = true; grp.add(base);
  var ringMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.5, roughness:0.35, metalness:0.4 });
  var ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.045, 12, 40), ringMat);
  ring.rotation.x = HALF_PI; ring.position.y = 0.1; grp.add(ring);
  var padMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.45, roughness:0.4, metalness:0.3 });
  var pad = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.09, 30), padMat);
  pad.position.y = 0.075; pad.castShadow = true; grp.add(pad);
  var glyphMat = new THREE.MeshBasicMaterial({ map:TEX.frame, color:0xffd0d6, transparent:true, depthWrite:false });
  var glyph = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), glyphMat);
  glyph.rotation.x = -HALF_PI; glyph.position.y = 0.127; grp.add(glyph);
  levelGroup.add(grp);
  var sw = { kind:'button', x:x, y:y, z:z, r:0.92, pos:V3(x, y, z), group:grp, pad:pad, glyph:glyph, padMat:padMat, ringMat:ringMat, glyphMat:glyphMat, pressed:false };
  switches.push(sw);
  return sw;
}
function makePlate(x, y, z, r){
  if(!plateBaseMat) plateBaseMat = new THREE.MeshLambertMaterial({ color:0x262e39 });
  var grp = new THREE.Group();
  grp.position.set(x, y, z);
  var base = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.16, r + 0.2, 0.036, 40), plateBaseMat);
  base.position.y = 0.018; base.receiveShadow = true; grp.add(base);
  var ringMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.5, roughness:0.35, metalness:0.4 });
  var ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.055, 0.036, 10, 44), ringMat);
  ring.rotation.x = HALF_PI; ring.position.y = 0.05; grp.add(ring);
  var padMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.45, roughness:0.42, metalness:0.28 });
  var pad = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.02, 0.034, 44), padMat);
  pad.position.y = 0.03; pad.castShadow = true; pad.receiveShadow = true; grp.add(pad);
  var glyphMat = new THREE.MeshBasicMaterial({ map:TEX.frame, color:0xffd0d6, transparent:true, depthWrite:false });
  var glyph = new THREE.Mesh(new THREE.PlaneGeometry(r * 1.15, r * 1.15), glyphMat);
  glyph.rotation.x = -HALF_PI; glyph.position.y = 0.05; grp.add(glyph);
  levelGroup.add(grp);
  var sw = { kind:'plate', x:x, y:y, z:z, r:r, pos:V3(x, y, z), group:grp, pad:pad, glyph:glyph, padMat:padMat, ringMat:ringMat, glyphMat:glyphMat, pressed:false };
  switches.push(sw);
  return sw;
}
function updateSwitchVisual(s){
  var p = s.pressed;
  s.padMat.color.setHex(p ? 0x39ff9a : 0xff4a5a);
  s.padMat.emissive.setHex(p ? 0x1cff7a : 0x8a1820);
  s.padMat.emissiveIntensity = p ? 0.9 : 0.45;
  s.ringMat.color.setHex(p ? 0x39ff9a : 0xff4a5a);
  s.ringMat.emissive.setHex(p ? 0x1cff7a : 0x8a1820);
  s.ringMat.emissiveIntensity = p ? 1.0 : 0.5;
  s.glyphMat.color.setHex(p ? 0xc8ffe2 : 0xffd0d6);
  if(s.kind === 'button'){
    s.pad.position.y = p ? 0.04 : 0.075;
    s.glyph.position.y = p ? 0.092 : 0.127;
  } else {
    s.pad.position.y = p ? 0.014 : 0.03;
    s.glyph.position.y = p ? 0.035 : 0.05;
  }
}
function switchPressed(s){
  var k, c;
  if(s.kind === 'button'){
    for(k = 0; k < cubes.length; k++){
      c = cubes[k];
      if(c.held) continue;
      var dx = c.group.position.x - s.x, dz = c.group.position.z - s.z;
      var bottom = c.group.position.y - CUBE_HALF;
      if(dx * dx + dz * dz < 0.92 * 0.92 && bottom > s.y - 0.09 && bottom < s.y + 0.22 && Math.abs(c.vel.y) < 3.0 && !c.inGoo) return true;
    }
    return false;
  }
  for(k = 0; k < cubes.length; k++){
    c = cubes[k];
    if(c.held) continue;
    var cdx = c.group.position.x - s.x, cdz = c.group.position.z - s.z;
    var cbottom = c.group.position.y - CUBE_HALF;
    if(cdx * cdx + cdz * cdz < s.r * s.r && Math.abs(cbottom - s.y) < 0.18 && Math.abs(c.vel.y) < 4.0 && !c.inGoo) return true;
  }
  if(player.grounded){
    var pdx = player.pos.x - s.x, pdz = player.pos.z - s.z;
    if(pdx * pdx + pdz * pdz < s.r * s.r * 0.86 && Math.abs(player.pos.y - s.y) < 0.16) return true;
  }
  return false;
}
function refreshSwitches(){
  var i, j, s, hit;
  for(i = 0; i < switches.length; i++){
    s = switches[i];
    hit = switchPressed(s);
    if(hit !== s.pressed){
      s.pressed = hit;
      updateSwitchVisual(s);
      sfx(s.kind === 'button' ? (hit ? 'buttonDown' : 'buttonUp') : (hit ? 'plateDown' : 'plateUp'));
      if(hit) unlockAch('first_button_cube');
      shadowDirty = true;
    }
  }
  var all = true;
  for(i = 0; i < switches.length; i++){ if(!switches[i].pressed){ all = false; break; } }
  if(all !== exitUnlocked){
    exitUnlocked = all;
    updateExitVisuals();
    shadowDirty = true;
    if(switches.length){
      flash(all ? 'EXIT UNLOCKED' : 'EXIT LOCKED', 2.2);
      sfx(all ? 'unlock' : 'lock');
    }
  }
  for(i = 0; i < doors.length; i++){
    var d = doors[i], want = true;
    for(j = 0; j < d.need.length; j++){
      var idx = d.need[j];
      if(!switches[idx] || !switches[idx].pressed){ want = false; break; }
    }
    d.target = want;
  }
  updateStatusHud();
}

/* ---------- sliding doors ---------- */
function makeDoorTexture(){
  var cnv = makeCanvas(256, 256, function(g, w, h){
    drawPanel(g, w, h, '#5b6676', 'rgba(14,18,24,0.85)', 'rgba(255,255,255,0.08)', true, 'rgba(255,255,255,0.07)');
    g.save(); g.beginPath(); g.rect(0, 0, w, 46); g.clip(); drawHazard(g, w, h); g.restore();
    g.save(); g.beginPath(); g.rect(0, h - 46, w, 46); g.clip(); g.translate(0, h - 46); drawHazard(g, w, h); g.restore();
    g.fillStyle = '#10151c'; g.fillRect(0, 46, w, 6); g.fillRect(0, h - 52, w, 6);
    g.fillStyle = 'rgba(8,11,15,0.55)';
    g.beginPath(); g.moveTo(w * 0.5 - 20, h * 0.36); g.lineTo(w * 0.5 + 20, h * 0.36); g.lineTo(w * 0.5 + 20, h * 0.5); g.lineTo(w * 0.5 + 42, h * 0.5); g.lineTo(w * 0.5, h * 0.66); g.lineTo(w * 0.5 - 42, h * 0.5); g.lineTo(w * 0.5 - 20, h * 0.5); g.closePath(); g.fill();
  });
  var t = new THREE.CanvasTexture(cnv);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function makeDoor(def){
  var b = def.b;
  var w = b[1] - b[0], h = b[3] - b[2], d = b[5] - b[4];
  var tex = makeDoorTexture();
  levelTextures.push(tex);
  var dm = new THREE.MeshStandardMaterial({ map:tex, roughness:0.55, metalness:0.35 });
  var side = new THREE.MeshLambertMaterial({ color:0x3b4452 });
  var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [dm, dm, side, side, dm, dm]);
  mesh.position.set((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, (b[4] + b[5]) / 2);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.userData.portalable = false;
  levelGroup.add(mesh);
  shootables.push(mesh);
  var box = new THREE.Box3(V3(b[0], b[2], b[4]), V3(b[1], b[3], b[5]));
  colliders.push(box);
  var ledMat = new THREE.MeshBasicMaterial({ color:0xff4a5a });
  var led = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.42, Math.min(w, 1.2)), 0.05, 0.06), ledMat);
  led.position.set((b[0] + b[1]) / 2, b[3] + 0.06, (b[4] + b[5]) / 2);
  levelGroup.add(led);
  var door = { b:b, baseMin:V3(b[0], b[2], b[4]), baseMax:V3(b[1], b[3], b[5]), slide:V3(def.slide[0], def.slide[1], def.slide[2]),
    need:def.need || [], mesh:mesh, box:box, ledMat:ledMat, open:0, target:false, want:false };
  doors.push(door);
  return door;
}
function doorOccupied(d){
  var mn = d.box.min, mx = d.box.max;
  var ph = player.crouch ? PLAYER_CROUCH_H : PLAYER_H;
  if(player.pos.x > mn.x - 0.26 && player.pos.x < mx.x + 0.26 && player.pos.z > mn.z - 0.26 && player.pos.z < mx.z + 0.26 &&
     player.pos.y < mx.y && player.pos.y + ph > mn.y) return true;
  for(var k = 0; k < cubes.length; k++){
    var p = cubes[k].group.position;
    if(p.x > mn.x - 0.44 && p.x < mx.x + 0.44 && p.z > mn.z - 0.44 && p.z < mx.z + 0.44 && p.y > mn.y - 0.44 && p.y < mx.y + 0.44) return true;
  }
  return false;
}
function setDoorOpen(d, open){
  d.open = open;
  var e = open * open * (3 - 2 * open);
  d.mesh.position.set((d.b[0] + d.b[1]) * 0.5 + d.slide.x * e, (d.b[2] + d.b[3]) * 0.5 + d.slide.y * e, (d.b[4] + d.b[5]) * 0.5 + d.slide.z * e);
  d.box.min.set(d.baseMin.x + d.slide.x * e, d.baseMin.y + d.slide.y * e, d.baseMin.z + d.slide.z * e);
  d.box.max.set(d.baseMax.x + d.slide.x * e, d.baseMax.y + d.slide.y * e, d.baseMax.z + d.slide.z * e);
  d.ledMat.color.setHex(d.open > 0.5 ? 0x39ff9a : 0xff4a5a);
}
function updateDoors(dt){
  for(var i = 0; i < doors.length; i++){
    var d = doors[i];
    var want = d.target || (d.open > 0.0001 && doorOccupied(d));
    if(want !== d.want){ d.want = want; sfx(want ? 'doorOpen' : 'doorClose'); }
    var prev = d.open, next = prev;
    if(want) next = Math.min(1, prev + dt / 0.42);
    else next = Math.max(0, prev - dt / 0.42);
    if(next !== prev){
      setDoorOpen(d, next);
      shadowDirty = true;
    }
  }
}

/* ---------- emancipation grids (fizzlers) ---------- */
var fizzFrameMat = null, fizzGlowMat = null;
function makeFizzler(def){
  if(!fizzFrameMat){ fizzFrameMat = new THREE.MeshLambertMaterial({ color:0x2a3340 }); fizzGlowMat = new THREE.MeshBasicMaterial({ color:0x9fe8ff }); }
  var n = V3(def.n[0], def.n[1], def.n[2]).normalize();
  var fr = frameFor(n, V3(def.p[0], def.p[1], def.p[2]));
  var grp = new THREE.Group();
  grp.position.copy(fr.pos);
  grp.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.right, fr.up, fr.normal));
  var w = def.w, h = def.h;
  var mat = new THREE.MeshBasicMaterial({ map:TEX.fizz, transparent:true, opacity:0.6, color:0x9fe8ff, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  grp.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
  function bar(sx, sy, sz, x, y, z, m){
    var b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
    b.position.set(x, y, z);
    grp.add(b);
    return b;
  }
  bar(0.1, h + 0.12, 0.1, -w / 2 - 0.03, 0, 0, fizzFrameMat);
  bar(0.1, h + 0.12, 0.1, w / 2 + 0.03, 0, 0, fizzFrameMat);
  bar(w + 0.16, 0.1, 0.1, 0, h / 2 + 0.03, 0, fizzFrameMat);
  bar(w + 0.16, 0.07, 0.09, 0, -h / 2 - 0.025, 0, fizzFrameMat);
  bar(0.035, h, 0.11, -w / 2 - 0.03, 0, 0, fizzGlowMat);
  bar(0.035, h, 0.11, w / 2 + 0.03, 0, 0, fizzGlowMat);
  bar(w, 0.035, 0.11, 0, h / 2 + 0.03, 0, fizzGlowMat);
  levelGroup.add(grp);
  var f = { p:fr.pos.clone(), n:fr.normal.clone(), right:fr.right.clone(), up:fr.up.clone(), w:w, h:h, grp:grp, mat:mat, cool:0 };
  fizzlers.push(f);
  return f;
}

/* ---------- exit pad ---------- */
function makeExit(ex){
  exitPos.set(ex[0], ex[1], ex[2]);
  var grp = new THREE.Group();
  grp.position.copy(exitPos);
  if(!btnMetalMat) btnMetalMat = new THREE.MeshLambertMaterial({ color:0x3a4250 });
  var base = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.62, 0.07, 44), btnMetalMat);
  base.position.y = 0.035; base.receiveShadow = true; grp.add(base);
  var ringMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.4, roughness:0.35, metalness:0.3 });
  var ring = new THREE.Mesh(new THREE.TorusGeometry(1.34, 0.055, 12, 56), ringMat);
  ring.rotation.x = HALF_PI; ring.position.y = 0.075; grp.add(ring);
  var padMat = new THREE.MeshStandardMaterial({ color:0xff4a5a, emissive:0x8a1820, emissiveIntensity:0.35, roughness:0.5, metalness:0.15 });
  var pad = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.26, 0.045, 44), padMat);
  pad.position.y = 0.06; pad.receiveShadow = true; grp.add(pad);
  var tickMat = new THREE.MeshBasicMaterial({ map:TEX.frame, color:0xbaffdd, transparent:true, opacity:0.9, depthWrite:false });
  var ticks = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), tickMat);
  ticks.rotation.x = -HALF_PI; ticks.position.y = 0.088; grp.add(ticks);
  var beamMat = new THREE.MeshBasicMaterial({ color:0x4dffa1, transparent:true, opacity:0.2, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide });
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.32, 2.6, 44, 1, true), beamMat);
  beam.position.y = 1.38; grp.add(beam);
  var spriteMat = new THREE.SpriteMaterial({ map:TEX.exitText, color:0x8dffbe, transparent:true, opacity:1, depthWrite:false });
  var sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(1.7, 0.64, 1); sprite.position.y = 2.95; grp.add(sprite);
  var light = new THREE.PointLight(0x4dffa1, 1.2, 7, 1.6);
  light.position.set(0, 1.0, 0); grp.add(light);
  light.visible = false;
  levelGroup.add(grp);
  exitObj = { group:grp, padMat:padMat, ringMat:ringMat, tickMat:tickMat, beamMat:beamMat, beam:beam, spriteMat:spriteMat, sprite:sprite, light:light };
}
function updateExitVisuals(){
  if(!exitObj) return;
  var o = exitObj, on = exitUnlocked;
  o.padMat.color.setHex(on ? 0x39ff9a : 0xff4a5a);
  o.padMat.emissive.setHex(on ? 0x1cff7a : 0x8a1820);
  o.padMat.emissiveIntensity = on ? 0.9 : 0.35;
  o.ringMat.color.setHex(on ? 0x39ff9a : 0xff4a5a);
  o.ringMat.emissive.setHex(on ? 0x1cff7a : 0x8a1820);
  o.ringMat.emissiveIntensity = on ? 1.0 : 0.4;
  o.tickMat.color.setHex(on ? 0xbaffdd : 0xff8a94);
  o.beamMat.color.setHex(on ? 0x4dffa1 : 0xff4a5a);
  o.beam.visible = on;
  o.beamMat.opacity = on ? 0.2 : 0;
  o.light.color.setHex(on ? 0x4dffa1 : 0xff4a5a);
  o.light.intensity = on ? 1.2 : 0.0;
  o.light.visible = on;
  o.spriteMat.color.setHex(on ? 0x8dffbe : 0xff7a86);
  o.spriteMat.opacity = on ? 1 : 0.8;
}

/* ---------- clear / load / restart ---------- */
var levelStaticMats = null;
function clearLevel(){
  cubes = []; switches = []; doors = []; fizzlers = []; heldCube = null; exitObj = null;
  colliders = []; shootables = []; decos = [];
  if(levelGroup){
    scene.remove(levelGroup);
    levelGroup.traverse(function(o){
      if(o.geometry) o.geometry.dispose();
      if(o.material){
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        for(var i = 0; i < ms.length; i++){
          var m = ms[i];
          if(!m || m === cubeBodyMat || m === cubeBarMat || m === btnMetalMat || m === plateBaseMat || m === fizzFrameMat || m === fizzGlowMat || !m.dispose) continue;
          if(m.map && !isSharedTex(m.map)) m.map.dispose();
          m.dispose();
        }
      }
    });
  }
  for(var t = 0; t < levelTextures.length; t++){ if(levelTextures[t] && levelTextures[t].dispose) levelTextures[t].dispose(); }
  levelTextures = [];
  if(mats){ for(var k in mats){ if(mats[k] && mats[k].dispose) mats[k].dispose(); } mats = null; }
  levelGroup = new THREE.Group();
  scene.add(levelGroup);
  clearPortals();
  shotBeam.visible = false; shotGlow.visible = false; fx.beamT = 0;
  ghostGroup.visible = false;
}
function resetPlayer(yaw){
  player.pos.copy(player.spawn);
  player.vel.set(0, 0, 0);
  player.yaw = yaw || 0;
  player.pitch = 0;
  player.grounded = true;
  player.teleCooldown = 0;
  player.blockPortal = -1;
  player.crouch = false;
  player.eyeH = EYE;
  heldCube = null;
  for(var i = 0; i < cubes.length; i++) cubes[i].held = false;
  keys = {};
  touchReset();
}
function loadLevel(idx){
  idx = clamp(idx, 0, LEVELS.length - 1);
  curIdx = idx;
  var L = LEVELS[idx];
  curLevel = L;
  clearLevel();
  var th = THEMES[L.theme] || THEMES.lab;
  mats = makeLevelMats(th);
  scene.background.setHex(th.bg);
  scene.fog.color.setHex(th.fog);
  scene.fog.near = th.fogNear; scene.fog.far = th.fogFar;
  renderer.setClearColor(th.bg, 1);
  hemi.color.setHex(th.hemiSky); hemi.groundColor.setHex(th.hemiGround); hemi.intensity = th.hemiI;
  sun.color.setHex(th.sun); sun.intensity = th.sunI;
  var cx = (L.room.x0 + L.room.x1) / 2, cz = (L.room.z0 + L.room.z1) / 2;
  sun.position.set(cx + th.sunDir[0], th.sunDir[1], cz + th.sunDir[2]);
  sun.target.position.set(cx, 0, cz);
  sun.target.updateMatrixWorld();
  var half = Math.max((L.room.x1 - L.room.x0) / 2, (L.room.z1 - L.room.z0) / 2, (L.room.h / 2)) + 7;
  half = clamp(half, 12, 30);
  sun.shadow.camera.left = -half; sun.shadow.camera.right = half;
  sun.shadow.camera.top = half; sun.shadow.camera.bottom = -half;
  sun.shadow.camera.far = 70 + half;
  sun.shadow.camera.updateProjectionMatrix();
  roomLight.color.setHex(th.point);
  roomLight.intensity = th.pointI;
  roomLight.position.set(cx, Math.min(L.room.h - 1.8, 5.5), cz);
  buildRoom(L.room);
  var i;
  for(i = 0; i < (L.boxes || []).length; i++) addLevelBox(L.boxes[i]);
  for(i = 0; i < (L.zones || []).length; i++) addZone(L.zones[i]);
  for(i = 0; i < (L.signs || []).length; i++) addSign(L.signs[i]);
  for(i = 0; i < (L.lamps || []).length; i++) addLamp(L.lamps[i]);
  /* goo surface */
  var goo = new THREE.Mesh(new THREE.PlaneGeometry(L.room.x1 - L.room.x0, L.room.z1 - L.room.z0), mats.goo);
  goo.rotation.x = -HALF_PI;
  goo.position.set(cx, GOO_Y, cz);
  goo.receiveShadow = true;
  levelGroup.add(goo);
  for(i = 0; i < (L.cubes || []).length; i++) makeCube(L.cubes[i][0], L.cubes[i][1], L.cubes[i][2]);
  for(i = 0; i < (L.buttons || []).length; i++) makeSwitch(L.buttons[i]);
  for(i = 0; i < (L.fizzlers || []).length; i++) makeFizzler(L.fizzlers[i]);
  for(i = 0; i < (L.doors || []).length; i++) makeDoor(L.doors[i]);
  makeExit(L.exit);
  player.spawn.set(L.spawn[0], L.spawn[1], L.spawn[2]);
  resetPlayer(L.spawnYaw || 0);
  elapsed = 0;
  runStats = { portals:0, teleports:0, steps:0, deaths:0, fling:0, distance:0 };
  exitUnlocked = false;
  refreshSwitches();
  for(i = 0; i < doors.length; i++){ setDoorOpen(doors[i], 0); doors[i].want = false; }
  updateExitVisuals();
  fx.recoil = 0; fx.flash = 0; fx.swayX = 0; fx.swayY = 0; fx.walkT = 0; fx.fovPunch = 0; fx.stepDist = 0;
  tpFlashV = 0; camera.fov = settings.fov; camera.updateProjectionMatrix();
  updateLevelHud();
  shadowDirty = true;
}
function restartLevel(){
  var L = curLevel;
  if(!L) return;
  resetPlayer(L.spawnYaw || 0);
  for(var i = 0; i < cubes.length; i++){
    var c = cubes[i];
    c.vel.set(0, 0, 0); c.held = false; c.lastPortal = -1; c.inGoo = false; c.onGround = false;
    c.group.position.copy(c.spawn);
    c.group.rotation.set(0, 0, 0);
  }
  heldCube = null;
  clearPortals();
  for(i = 0; i < fizzlers.length; i++) fizzlers[i].cool = 0;
  elapsed = 0;
  runStats.portals = 0; runStats.teleports = 0; runStats.steps = 0; runStats.distance = 0; runStats.fling = 0;
  exitUnlocked = false;
  refreshSwitches();
  for(i = 0; i < doors.length; i++){ setDoorOpen(doors[i], 0); doors[i].want = false; }
  updateExitVisuals();
  fx.fovPunch = 0; tpFlashV = 0;
  updateLevelHud();
  shadowDirty = true;
}
