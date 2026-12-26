/* =====================================================================
   50_physics.js  —  aiming, portal placement, player + cube simulation
   ===================================================================== */
var raycaster = new THREE.Raycaster();
raycaster.far = 80;
var stepFlip = false;

function camDir(){
  var cp = Math.cos(player.pitch);
  return V3(-Math.sin(player.yaw) * cp, Math.sin(player.pitch), -Math.cos(player.yaw) * cp);
}
function camEye(){
  return V3(player.pos.x, player.pos.y + (player.eyeH || EYE), player.pos.z);
}
function aimInfo(){
  var o = camEye(), d = camDir();
  raycaster.set(o, d);
  var hits = raycaster.intersectObjects(shootables, false);
  if(!hits.length) return null;
  var h = hits[0];
  var n = h.face ? h.face.normal.clone() : V3(0, 1, 0);
  n.transformDirection(h.object.matrixWorld);
  var ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
  if(ax >= ay && ax >= az) n.set(n.x < 0 ? -1 : 1, 0, 0);
  else if(ay >= ax && ay >= az) n.set(0, n.y < 0 ? -1 : 1, 0);
  else n.set(0, 0, n.z < 0 ? -1 : 1);
  return { dist:h.distance, point:h.point.clone(), normal:n, object:h.object };
}

/* ---------- surface validation ---------- */
function portalFitSurface(hit){
  var mesh = hit.object;
  if(!mesh.userData.portalable) return { ok:false, msg:'PORTALS ONLY STICK TO WHITE PANELS' };
  var reg = mesh.userData.region;
  if(!reg) return { ok:false, msg:'PORTALS ONLY STICK TO WHITE PANELS' };
  var n = hit.normal;
  var p = hit.point.clone();
  var axes = ['x', 'y', 'z'];
  var margin = PORTAL_R + PORTAL_MARGIN;
  var i, a;
  for(i = 0; i < 3; i++){
    a = axes[i];
    if(Math.abs(n[a]) > 0.5) continue;
    var lo = reg.min[a] + margin, hi = reg.max[a] - margin;
    if(hi < lo - 0.0001) return { ok:false, msg:'THAT PANEL IS TOO SMALL FOR A PORTAL' };
    if(p[a] < lo) p[a] = lo;
    if(p[a] > hi) p[a] = hi;
  }
  for(i = 0; i < 3; i++){
    a = axes[i];
    if(Math.abs(n[a]) > 0.5) p[a] = n[a] > 0 ? reg.max[a] : reg.min[a];
  }
  var fr = frameFor(n, p);
  /* verify the whole ring lies on the portalable region */
  var ringR = PORTAL_R;
  var S = 8, k;
  for(k = 0; k < S; k++){
    var ang = (k / S) * TAU;
    var q = p.clone().addScaledVector(fr.right, Math.cos(ang) * (ringR + 0.02)).addScaledVector(fr.up, Math.sin(ang) * (ringR + 0.02));
    if(q.x < reg.min.x - 0.02 || q.x > reg.max.x + 0.02 || q.y < reg.min.y - 0.02 || q.y > reg.max.y + 0.02 || q.z < reg.min.z - 0.02 || q.z > reg.max.z + 0.02){
      return { ok:false, msg:'THAT PANEL IS TOO SMALL FOR A PORTAL' };
    }
  }
  return { ok:true, fr:fr };
}
function pointInAnyCollider(p, pad){
  for(var i = 0; i < colliders.length; i++){
    var b = colliders[i];
    if(p.x > b.min.x - pad && p.x < b.max.x + pad && p.y > b.min.y - pad && p.y < b.max.y + pad && p.z > b.min.z - pad && p.z < b.max.z + pad) return true;
  }
  return false;
}
function portalSpotBlocked(fr){
  var n = fr.normal;
  var samples = [[0, 0, 0.07], [0, 0, 0.5], [0, 0, 1.0]];
  var ring = [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]];
  var depths = [0.07, 0.62];
  for(var d = 0; d < 2; d++){
    for(var k = 0; k < 6; k++) samples.push([ring[k][0] * 0.5, ring[k][1] * 0.5, depths[d]]);
  }
  var pt = V3();
  for(var i = 0; i < samples.length; i++){
    var s = samples[i];
    pt.copy(fr.pos).addScaledVector(fr.right, s[0]).addScaledVector(fr.up, s[1]).addScaledVector(n, s[2]);
    if(pointInAnyCollider(pt, 0.03)) return true;
  }
  return false;
}
function portalOverlapsOther(fr, idx){
  var o = portals[1 - idx];
  if(!o.active || o.closing) return false;
  if(o.normal.dot(fr.normal) < 0.99) return false;
  var d = fr.pos.clone().sub(o.pos);
  var dn = d.dot(fr.normal);
  if(Math.abs(dn) > 0.2) return false;
  d.addScaledVector(fr.normal, -dn);
  return d.length() < 2 * PORTAL_R + 0.1;
}

function setPortal(idx, fr){
  var p = portals[idx];
  var wasOpen = p.active && !p.closing;
  p.active = true;
  p.closing = false;
  p.open = wasOpen ? Math.max(p.open, 0.55) : 0.1;
  p.pos.copy(fr.pos);
  p.normal.copy(fr.normal);
  p.up.copy(fr.up);
  p.right.copy(fr.right);
  p.mat.copy(fr.mat);
  p.inv.copy(fr.inv);
  p.group.position.copy(fr.pos);
  p.group.quaternion.setFromRotationMatrix(fr.mat);
  p.group.visible = true;
  p.light.visible = true;
  p.enc = 0;
  shadowDirty = true;
}

function shootPortal(idx){
  if(mode !== 'playing') return false;
  fx.recoil = 1;
  fx.flash = 1;
  fx.flashIdx = idx;
  fx.swayX += 0.02;
  fx.swayY -= 0.012;
  gunSetColor(idx);
  gunGroup.updateMatrixWorld(true);
  var muzzle = gunMuzzle.getWorldPosition(V3());
  var hit = aimInfo();
  var endPt = camEye().addScaledVector(camDir(), 60);
  var ok = false, msg = '';
  if(!hit){ msg = 'NO SURFACE IN RANGE'; }
  else {
    endPt.copy(hit.point);
    var fit = portalFitSurface(hit);
    if(!fit.ok) msg = fit.msg;
    else if(portalOverlapsOther(fit.fr, idx)) msg = 'TOO CLOSE TO THE OTHER PORTAL';
    else if(portalSpotBlocked(fit.fr)) msg = 'NOT ENOUGH ROOM FOR A PORTAL HERE';
    else { setPortal(idx, fit.fr); ok = true; }
  }
  beamFx(muzzle, endPt, idx);
  sfx(idx === 0 ? 'shoot0' : 'shoot1');
  if(ok){
    runStats.portals++;
    sfx(idx === 0 ? 'open0' : 'open1');
    unlockAch('first_portal');
  } else {
    sfx('shootFail');
    if(msg) flash(msg, 1.7);
  }
  return ok;
}

/* ---------- collision helpers ---------- */
function playerHeight(){ return player.crouch ? PLAYER_CROUCH_H : PLAYER_H; }
function playerOverlapsPos(x, y, z, h){
  h = h || playerHeight();
  var x0 = x - PLAYER_HALF, x1 = x + PLAYER_HALF, y0 = y, y1 = y + h, z0 = z - PLAYER_HALF, z1 = z + PLAYER_HALF;
  for(var i = 0; i < colliders.length; i++){
    var b = colliders[i];
    if(x1 > b.min.x + 0.001 && x0 < b.max.x - 0.001 && y1 > b.min.y + 0.001 && y0 < b.max.y - 0.001 && z1 > b.min.z + 0.001 && z0 < b.max.z - 0.001) return true;
  }
  return false;
}
function cubeOverlapsAt(x, y, z, half){
  for(var i = 0; i < colliders.length; i++){
    var b = colliders[i];
    if(x + half > b.min.x + 0.001 && x - half < b.max.x - 0.001 && y + half > b.min.y + 0.001 && y - half < b.max.y - 0.001 && z + half > b.min.z + 0.001 && z - half < b.max.z - 0.001) return true;
  }
  return false;
}

/* ---------- player teleport ---------- */
function teleportPlayer(a, b, u, v){
  var p = player;
  u = clamp(u, -0.42, 0.42);
  v = clamp(v, -0.42, 0.42);
  var out = V3().copy(b.pos).addScaledVector(b.right, -u).addScaledVector(b.up, v).addScaledVector(b.normal, PLAYER_HALF + 0.06);
  var tries = 0;
  while(playerOverlapsPos(out.x, out.y, out.z) && tries < 8){
    out.addScaledVector(b.normal, 0.12);
    tries++;
  }
  if(out.y <= KILL_Y + 0.02 || playerOverlapsPos(out.x, out.y, out.z)) return false;
  var vx = p.vel.x, vy = p.vel.y, vz = p.vel.z;
  var vr = vx * a.right.x + vy * a.right.y + vz * a.right.z;
  var vu = vx * a.up.x + vy * a.up.y + vz * a.up.z;
  var vn = vx * a.normal.x + vy * a.normal.y + vz * a.normal.z;
  p.vel.set(0, 0, 0).addScaledVector(b.right, -vr).addScaledVector(b.up, vu).addScaledVector(b.normal, -vn);
  var speed = p.vel.length();
  var M = b.mat.clone().multiply(RY_PI).multiply(a.inv);
  var fwd = camDir().transformDirection(M).normalize();
  p.yaw = Math.atan2(-fwd.x, -fwd.z);
  p.pitch = clamp(Math.asin(clamp(fwd.y, -1, 1)), -1.45, 1.45);
  p.pos.copy(out);
  p.grounded = false;
  p.blockPortal = b.idx;
  p.teleCooldown = 0.22;
  fx.swayX *= 0.4; fx.swayY *= 0.4;
  fx.fovPunch = Math.min(15, 8.5 + Math.min(5, speed * 0.28));
  tpFlashV = 0.9;
  if(el.tpFlash){
    el.tpFlash.classList.toggle('orange', b.idx === 1);
    el.tpFlash.style.opacity = '0.9';
  }
  runStats.teleports++;
  if(speed > runStats.fling) runStats.fling = speed;
  sfx('teleport');
  unlockAch('first_teleport');
  if(speed >= 14) unlockAch('long_fling');
  return true;
}
function playerPortalCheck(nx, ny, nz){
  var p = player;
  for(var side = 0; side < 2; side++){
    if(side === p.blockPortal) continue;
    var a = portals[side], b = portals[1 - side];
    if(!portalReady(a) || !portalReady(b)) continue;
    var n = a.normal;
    var rx = nx - a.pos.x, ry = ny - a.pos.y, rz = nz - a.pos.z;
    var vn = p.vel.x * n.x + p.vel.y * n.y + p.vel.z * n.z;
    if(n.y > 0.5){
      var fn = rx * n.x + ry * n.y + rz * n.z;
      if(fn > -0.6 && fn < 0.34){
        var hs = Math.sqrt(p.vel.x * p.vel.x + p.vel.z * p.vel.z);
        if(vn < -0.8 || (hs > 0.6 && fn < 0.14)){
          var tx = rx - fn * n.x, ty = ry - fn * n.y, tz = rz - fn * n.z;
          var u = tx * a.right.x + ty * a.right.y + tz * a.right.z;
          var v = tx * a.up.x + ty * a.up.y + tz * a.up.z;
          if(u * u + v * v < 0.5 * 0.5){
            if(teleportPlayer(a, b, u, v)) return true;
          }
        }
      }
    } else {
      /* wall / ceiling portal: anchor on the player's vertical axis at the portal's height */
      var ay = clamp(a.pos.y, ny + 0.2, ny + playerHeight() - 0.2);
      var ry2 = ay - a.pos.y;
      var dm = rx * n.x + ry2 * n.y + rz * n.z;
      if(dm > -0.9 && dm < 0.36 && vn < -0.8){
        var tx2 = rx - dm * n.x, ty2 = ry2 - dm * n.y, tz2 = rz - dm * n.z;
        var u2 = tx2 * a.right.x + ty2 * a.right.y + tz2 * a.right.z;
        var v2 = tx2 * a.up.x + ty2 * a.up.y + tz2 * a.up.z;
        if(u2 * u2 + v2 * v2 < 0.5 * 0.5){
          if(teleportPlayer(a, b, u2, v2)) return true;
        }
      }
    }
  }
  return false;
}
function respawnPlayer(msg){
  var p = player;
  p.pos.copy(p.spawn);
  p.vel.set(0, 0, 0);
  p.yaw = (curLevel && curLevel.spawnYaw) || 0;
  p.pitch = 0;
  p.grounded = true;
  p.teleCooldown = 0.3;
  p.blockPortal = -1;
  p.crouch = false;
  p.eyeH = EYE;
  fx.swayX = 0; fx.swayY = 0;
  runStats.deaths++;
  sfx('respawn');
  flash(msg || 'THE GOO IS NOT A PORTAL SURFACE', 1.8);
  shadowDirty = true;
}

/* ---------- crouch toggle ---------- */
function toggleCrouch(){
  if(mode !== 'playing') return;
  var p = player;
  if(!p.crouch){
    p.crouch = true;
    sfx('crouch');
  } else {
    if(playerOverlapsPos(p.pos.x, p.pos.y, p.pos.z, PLAYER_H)){
      flash('NOT ENOUGH HEADROOM', 1.2);
      return;
    }
    p.crouch = false;
    sfx('stand');
  }
}

/* ---------- player step ---------- */
function updatePlayer(dt){
  var p = player;
  if(p.teleCooldown > 0) p.teleCooldown = Math.max(0, p.teleCooldown - dt);
  if(p.eyeH === undefined) p.eyeH = EYE;
  var targetEye = p.crouch ? EYE_CROUCH : EYE;
  if(Math.abs(p.eyeH - targetEye) > 0.002) p.eyeH += (targetEye - p.eyeH) * Math.min(1, dt * 12);
  if(p.grounded && p.blockPortal >= 0){
    var bp = portals[p.blockPortal];
    if(!bp.active){ p.blockPortal = -1; }
    else {
      var ex = p.pos.x - bp.pos.x, ey = p.pos.y - bp.pos.y, ez = p.pos.z - bp.pos.z;
      var dd = ex * bp.normal.x + ey * bp.normal.y + ez * bp.normal.z;
      var tx0 = ex - dd * bp.normal.x, ty0 = ey - dd * bp.normal.y, tz0 = ez - dd * bp.normal.z;
      if(Math.sqrt(tx0 * tx0 + ty0 * ty0 + tz0 * tz0) > 0.75) p.blockPortal = -1;
    }
  }
  var maxRun = p.crouch ? RUN_CROUCH : RUN;
  var ix = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
  var iz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  if(touchMove.x || touchMove.y){ ix += touchMove.x; iz += touchMove.y; }
  var il = Math.sqrt(ix * ix + iz * iz);
  if(il > 1){ ix /= il; iz /= il; il = 1; }
  var sinY = Math.sin(p.yaw), cosY = Math.cos(p.yaw);
  var wx = ix * cosY + iz * sinY, wz = -ix * sinY + iz * cosY;
  var wasGrounded = p.grounded, prevVy = p.vel.y;
  if(p.grounded){
    p.vel.x = wx * maxRun;
    p.vel.z = wz * maxRun;
    if(keys.space){
      if(p.crouch){
        if(!playerOverlapsPos(p.pos.x, p.pos.y, p.pos.z, PLAYER_H)){ p.crouch = false; sfx('stand'); }
      } else {
        p.vel.y = JUMP;
        p.grounded = false;
        sfx('jump');
      }
    }
  } else if(il > 0.01){
    var cur = p.vel.x * wx + p.vel.z * wz;
    var add = RUN * il - cur;
    if(add > 0){
      var acc = Math.min(AIR_ACCEL * RUN * dt, add);
      p.vel.x += wx * acc;
      p.vel.z += wz * acc;
    }
  }
  p.vel.y = Math.max(p.vel.y - GRAV * dt, -MAX_FALL);
  var maxd = Math.max(Math.abs(p.vel.x), Math.abs(p.vel.y), Math.abs(p.vel.z)) * dt;
  var n = Math.min(14, Math.max(1, Math.ceil(maxd / 0.18)));
  var sdt = dt / n;
  for(var s = 0; s < n; s++){
    if(p.teleCooldown <= 0){
      if(playerPortalCheck(p.pos.x + p.vel.x * sdt, p.pos.y + p.vel.y * sdt, p.pos.z + p.vel.z * sdt)) return;
    }
    if(p.vel.x !== 0){
      var mx = p.pos.x + p.vel.x * sdt;
      if(!playerOverlapsPos(mx, p.pos.y, p.pos.z)) p.pos.x = mx; else p.vel.x = 0;
    }
    if(p.vel.z !== 0){
      var mz = p.pos.z + p.vel.z * sdt;
      if(!playerOverlapsPos(p.pos.x, p.pos.y, mz)) p.pos.z = mz; else p.vel.z = 0;
    }
    if(p.vel.y !== 0){
      var my = p.pos.y + p.vel.y * sdt;
      if(!playerOverlapsPos(p.pos.x, my, p.pos.z)){
        p.pos.y = my;
        if(p.vel.y <= 0) p.grounded = false;
      } else {
        if(p.vel.y < 0) p.grounded = true;
        p.vel.y = 0;
      }
    } else if(p.grounded && !playerOverlapsPos(p.pos.x, p.pos.y - 0.04, p.pos.z)){
      p.grounded = false;
    }
  }
  if(p.grounded && !wasGrounded && prevVy < -4.5) sfx('land');
  if(p.grounded){
    var spd2 = Math.sqrt(p.vel.x * p.vel.x + p.vel.z * p.vel.z);
    if(spd2 > 0.5){
      fx.stepDist += spd2 * dt;
      runStats.distance += spd2 * dt;
      runStats.steps = Math.floor(runStats.distance / 0.78);
      if(fx.stepDist > 1.55){
        fx.stepDist = 0;
        stepFlip = !stepFlip;
        sfx(stepFlip ? 'step' : 'step2');
      }
    }
  }
  if(p.pos.y < KILL_Y){ respawnPlayer(); return; }
  var R = curLevel.room;
  if(p.pos.x < R.x0 - 2 || p.pos.x > R.x1 + 2 || p.pos.z < R.z0 - 2 || p.pos.z > R.z1 + 2 || p.pos.y > R.h + 2) respawnPlayer('OUT OF BOUNDS');
}

/* ---------- cubes ---------- */
function cubePortalCheck(c, nx, ny, nz){
  for(var side = 0; side < 2; side++){
    if(side === c.lastPortal) continue;
    var a = portals[side], b = portals[1 - side];
    if(!portalReady(a) || !portalReady(b)) continue;
    var n = a.normal;
    var rx = nx - a.pos.x, ry = ny - a.pos.y, rz = nz - a.pos.z;
    var d = rx * n.x + ry * n.y + rz * n.z;
    if(d > 0.5 || d < -0.32) continue;
    var tx = rx - d * n.x, ty = ry - d * n.y, tz = rz - d * n.z;
    var u = tx * a.right.x + ty * a.right.y + tz * a.right.z;
    var v = tx * a.up.x + ty * a.up.y + tz * a.up.z;
    var rr = PORTAL_R * 0.8;
    if(u * u + v * v > rr * rr) continue;
    var vn = c.vel.x * n.x + c.vel.y * n.y + c.vel.z * n.z;
    if(vn > -0.9) continue;
    u = clamp(u, -0.3, 0.3); v = clamp(v, -0.3, 0.3);
    var out = V3().copy(b.pos).addScaledVector(b.right, -u).addScaledVector(b.up, v).addScaledVector(b.normal, CUBE_HALF + 0.08);
    var tries = 0;
    while(cubeOverlapsAt(out.x, out.y, out.z, CUBE_HALF + 0.01) && tries < 8){
      out.addScaledVector(b.normal, 0.12);
      tries++;
    }
    if(out.y < KILL_Y + 0.05 || cubeOverlapsAt(out.x, out.y, out.z, CUBE_HALF + 0.01)) continue;
    var vr = c.vel.x * a.right.x + c.vel.y * a.right.y + c.vel.z * a.right.z;
    var vu = c.vel.x * a.up.x + c.vel.y * a.up.y + c.vel.z * a.up.z;
    c.vel.set(0, 0, 0).addScaledVector(b.right, -vr).addScaledVector(b.up, vu).addScaledVector(b.normal, -vn);
    c.group.position.copy(out);
    c.lastPortal = b.idx;
    sfx('teleport');
    shadowDirty = true;
    return true;
  }
  return false;
}

function updateHeldCube(c, dt){
  var eye = camEye(), fwd = camDir();
  var target = eye.clone().addScaledVector(fwd, 1.45);
  target.y -= 0.42;
  var R = curLevel.room;
  target.x = clamp(target.x, R.x0 + CUBE_HALF + 0.05, R.x1 - CUBE_HALF - 0.05);
  target.z = clamp(target.z, R.z0 + CUBE_HALF + 0.05, R.z1 - CUBE_HALF - 0.05);
  target.y = clamp(target.y, CUBE_HALF, R.h - CUBE_HALF - 0.05);
  var chosen = null;
  for(var t = 1; t >= 0.25; t -= 0.05){
    var px = eye.x + (target.x - eye.x) * t, py = eye.y + (target.y - eye.y) * t, pz = eye.z + (target.z - eye.z) * t;
    if(!cubeOverlapsAt(px, py, pz, 0.42)){ chosen = V3(px, py, pz); break; }
  }
  if(chosen){
    var k = 1 - Math.exp(-dt * 22);
    c.group.position.lerp(chosen, k);
  }
  c.vel.set(0, 0, 0);
  var cur = c.group.rotation.y, ty = player.yaw, dY = ty - cur;
  while(dY > PI) dY -= TAU;
  while(dY < -PI) dY += TAU;
  c.group.rotation.set(0, cur + dY * Math.min(1, dt * 12), 0);
  c.onGround = false;
}

function updateCube(c, dt){
  if(c.held){ updateHeldCube(c, dt); return; }
  var p = c.group.position;
  c.vel.y = Math.max(c.vel.y - GRAV * dt, -MAX_FALL);
  var speed = c.vel.length();
  var n = Math.min(10, Math.max(1, Math.ceil(speed * dt / 0.12)));
  var sdt = dt / n;
  c.onGround = false;
  for(var s = 0; s < n; s++){
    var nx = p.x + c.vel.x * sdt, ny = p.y + c.vel.y * sdt, nz = p.z + c.vel.z * sdt;
    if(cubePortalCheck(c, nx, ny, nz)) break;
    if(c.vel.x !== 0){ if(!cubeOverlapsAt(nx, p.y, p.z, CUBE_HALF)) p.x = nx; else c.vel.x = 0; }
    if(c.vel.z !== 0){ if(!cubeOverlapsAt(p.x, p.y, nz, CUBE_HALF)) p.z = nz; else c.vel.z = 0; }
    if(c.vel.y !== 0){
      if(!cubeOverlapsAt(p.x, ny, p.z, CUBE_HALF)) p.y = ny;
      else { if(c.vel.y < 0) c.onGround = true; c.vel.y = 0; }
    }
  }
  if(c.onGround){
    var fr = Math.exp(-8 * dt);
    c.vel.x *= fr; c.vel.z *= fr;
    if(Math.abs(c.vel.x) < 0.05) c.vel.x = 0;
    if(Math.abs(c.vel.z) < 0.05) c.vel.z = 0;
    c.lastPortal = -1;
  }
  if(p.y < GOO_Y + 0.25){
    p.copy(c.spawn);
    c.group.rotation.set(0, 0, 0);
    c.vel.set(0, 0, 0);
    c.lastPortal = -1;
    c.onGround = true;
    shadowDirty = true;
    flash('THE CUBE FELL INTO THE GOO — IT RESPAWNED', 2.4);
  }
}

function grabOrDrop(){
  if(mode !== 'playing') return;
  if(heldCube){
    var c = heldCube;
    heldCube = null;
    c.held = false;
    var d = camDir();
    c.vel.set(d.x * 0.9, -3.4 + d.y * 0.9, d.z * 0.9);
    c.lastPortal = -1;
    c.onGround = false;
    sfx('drop');
    shadowDirty = true;
    return;
  }
  var eye = camEye();
  var best = null, bd = 2.7 * 2.7;
  for(var i = 0; i < cubes.length; i++){
    var c2 = cubes[i];
    var dx = c2.group.position.x - eye.x, dy = c2.group.position.y - eye.y, dz = c2.group.position.z - eye.z;
    var d2 = dx * dx + dy * dy + dz * dz;
    if(d2 < bd){ bd = d2; best = c2; }
  }
  if(best){
    heldCube = best;
    best.held = true;
    best.vel.set(0, 0, 0);
    best.onGround = false;
    best.inGoo = false;
    best.lastPortal = -1;
    sfx('grab');
    shadowDirty = true;
  } else {
    flash('NO CUBE IN REACH', 1.2);
  }
}

function updateCubes(dt){
  var moved = false;
  for(var i = 0; i < cubes.length; i++){
    var c = cubes[i];
    var px = c.group.position.x, py = c.group.position.y, pz = c.group.position.z;
    updateCube(c, dt);
    if(c.held || c.vel.lengthSq() > 0.0004 || c.group.position.x !== px || c.group.position.y !== py || c.group.position.z !== pz) moved = true;
  }
  if(moved) shadowDirty = true;
  refreshSwitches();
}

function nearCube(){
  var eye = camEye();
  for(var i = 0; i < cubes.length; i++){
    var p = cubes[i].group.position;
    var dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
    if(dx * dx + dy * dy + dz * dz < 2.7 * 2.7) return true;
  }
  return false;
}

/* ---------- emancipation grids ---------- */
function updateFizzlers(dt){
  var i, k, f;
  for(i = 0; i < fizzlers.length; i++){
    f = fizzlers[i];
    if(f.cool > 0){ f.cool -= dt; continue; }
    var hitP = false;
    var ph = playerHeight();
    var samples = [0.22, 0.55, 0.92];
    for(var s = 0; s < samples.length; s++){
      var qx = player.pos.x - f.p.x, qy = player.pos.y + ph * samples[s] - f.p.y, qz = player.pos.z - f.p.z;
      var sd = qx * f.n.x + qy * f.n.y + qz * f.n.z;
      if(Math.abs(sd) > 0.34) continue;
      var u = qx * f.right.x + qy * f.right.y + qz * f.right.z;
      var v = qx * f.up.x + qy * f.up.y + qz * f.up.z;
      if(Math.abs(u) < f.w * 0.5 + 0.22 && v > -f.h * 0.5 - 0.25 && v < f.h * 0.5 + 0.25){ hitP = true; break; }
    }
    var dissolved = false;
    for(k = 0; k < cubes.length; k++){
      var c = cubes[k];
      var cx = c.group.position.x - f.p.x, cy = c.group.position.y - f.p.y, cz = c.group.position.z - f.p.z;
      var csd = cx * f.n.x + cy * f.n.y + cz * f.n.z;
      if(Math.abs(csd) > 0.36 + CUBE_HALF) continue;
      var cu = cx * f.right.x + cy * f.right.y + cz * f.right.z;
      var cv = cx * f.up.x + cy * f.up.y + cz * f.up.z;
      if(Math.abs(cu) > f.w * 0.5 + 0.32 || cv < -f.h * 0.5 - 0.4 || cv > f.h * 0.5 + 0.4) continue;
      if(heldCube === c){ heldCube = null; c.held = false; }
      c.vel.set(0, 0, 0); c.held = false; c.lastPortal = -1; c.inGoo = false;
      c.group.position.copy(c.spawn);
      c.group.rotation.set(0, 0, 0);
      dissolved = true;
    }
    if(hitP || dissolved){
      var wiped = fizzlePortals();
      if(dissolved) flash('CUBE DISSOLVED BY THE EMANCIPATION GRID', 2.0);
      else if(wiped) flash('PORTALS EMANCIPATED', 1.8);
      if(wiped || dissolved){
        sfx('fizzle');
        f.cool = 0.5;
        shadowDirty = true;
        unlockAch('fizzled');
      } else {
        f.cool = 0.15;
      }
    }
  }
}
