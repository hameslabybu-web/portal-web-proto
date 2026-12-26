(function(){
'use strict';
var $ = function(id){ return document.getElementById(id); };
var THREE = window.THREE;
if(!THREE){ var _pb0 = $('primaryBtn'); if(_pb0) _pb0.textContent = 'THREE.JS FAILED TO LOAD'; return; }
var doc = document;
var V3 = function(x,y,z){ return new THREE.Vector3(x||0,y||0,z||0); };
var clamp = function(v,a,b){ return Math.max(a, Math.min(b, v)); };
var PI = Math.PI, TAU = PI*2, HALF_PI = PI/2;
var RY_PI = new THREE.Matrix4().makeRotationY(PI);

/* ---------- renderer / scene ---------- */
var canvas = $('game');
var renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  var pbErr = $('primaryBtn');
  if(pbErr) pbErr.textContent = 'WEBGL NOT AVAILABLE IN THIS BROWSER';
  return;
}
var DPR_CAP = 1.25;
var baseDPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
var resScale = 1;
renderer.setPixelRatio(baseDPR * resScale);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.outputEncoding = THREE.sRGBEncoding;

var scene = new THREE.Scene();
scene.background = new THREE.Color(0x090c11);
scene.fog = new THREE.Fog(0x090c11, 30, 90);
var camera = new THREE.PerspectiveCamera(78, window.innerWidth/window.innerHeight, 0.05, 160);
scene.add(camera);

var hemi = new THREE.HemisphereLight(0xdfe9ff, 0x39404d, 0.65);
scene.add(hemi);
var sun = new THREE.DirectionalLight(0xffffff, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0007;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
scene.add(sun);
scene.add(sun.target);
var roomLight = new THREE.PointLight(0xfff1dc, 0.6, 34, 1.4);
scene.add(roomLight);

/* ---------- procedural textures ---------- */
function makeCanvas(w,h,draw){
  var c = doc.createElement('canvas'); c.width = w; c.height = h;
  var g = c.getContext('2d');
  if(g && g.fillText) draw(g, w, h);
  return c;
}
function drawPanel(g,w,h,base,line,inner,bolts,accent){
  g.fillStyle = base; g.fillRect(0,0,w,h);
  var grd = g.createLinearGradient(0,0,w,h);
  grd.addColorStop(0, 'rgba(255,255,255,0.18)');
  grd.addColorStop(0.42, 'rgba(255,255,255,0)');
  grd.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = grd; g.fillRect(0,0,w,h);
  g.strokeStyle = line; g.lineWidth = 5; g.strokeRect(3,3,w-6,h-6);
  g.strokeStyle = inner; g.lineWidth = 2; g.strokeRect(19,19,w-38,h-38);
  if(accent){
    g.strokeStyle = accent; g.lineWidth = 4;
    g.beginPath(); g.moveTo(28,h-28); g.lineTo(28,h-28-38); g.stroke();
    g.beginPath(); g.moveTo(w-28,28); g.lineTo(w-28,28+38); g.stroke();
  }
  if(bolts){
    g.fillStyle = line;
    var pts = [[14,14],[w-14,14],[14,h-14],[w-14,h-14]];
    for(var i=0;i<pts.length;i++){ g.beginPath(); g.arc(pts[i][0],pts[i][1],3.4,0,TAU); g.fill(); }
    for(var j=0;j<4;j++){
      var p = [[w/2,11],[w/2,h-11],[11,h/2],[w-11,h/2]][j];
      g.beginPath(); g.arc(p[0],p[1],2.2,0,TAU); g.fill();
    }
  }
}
function drawCubeFace(g,w,h){
  g.fillStyle = '#e6ebf0'; g.fillRect(0,0,w,h);
  var grd = g.createLinearGradient(0,0,w,h);
  grd.addColorStop(0,'rgba(255,255,255,0.35)');
  grd.addColorStop(1,'rgba(0,0,0,0.22)');
  g.fillStyle = grd; g.fillRect(0,0,w,h);
  g.strokeStyle = 'rgba(40,52,68,0.85)'; g.lineWidth = 9; g.strokeRect(6,6,w-12,h-12);
  g.strokeStyle = 'rgba(40,52,68,0.35)'; g.lineWidth = 3; g.strokeRect(22,22,w-44,h-44);
  g.fillStyle = 'rgba(40,52,68,0.55)';
  var d = [[0,0],[w,0],[0,h],[w,h]];
  for(var i=0;i<4;i++){ g.beginPath(); g.arc(d[i][0],d[i][1],7,0,TAU); g.fill(); }
  g.strokeStyle = 'rgba(40,52,68,0.22)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(22,22); g.lineTo(w-22,h-22); g.moveTo(w-22,22); g.lineTo(22,h-22); g.stroke();
}
function drawFrame(g,w,h){
  g.clearRect(0,0,w,h);
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(6,6,w-12,h-12);
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 8; g.strokeRect(10,10,w-20,h-20);
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; g.strokeRect(26,26,w-52,h-52);
  g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 10;
  var L = 34, m = 4;
  var corners = [[m,m,1,1],[w-m,m,-1,1],[m,h-m,1,-1],[w-m,h-m,-1,-1]];
  for(var i=0;i<4;i++){
    var c = corners[i];
    g.beginPath(); g.moveTo(c[0]+c[2]*L, c[1]); g.lineTo(c[0]+c[2]*8, c[1]); g.lineTo(c[0], c[1]+c[3]*8); g.lineTo(c[0], c[1]+c[3]*L); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6;
  var cx = w/2, cy = h/2, r = 26;
  g.beginPath(); g.moveTo(cx, cy-r); g.lineTo(cx+r, cy); g.lineTo(cx, cy+r); g.lineTo(cx-r, cy); g.closePath(); g.stroke();
}
function drawZone(g,w,h){
  g.clearRect(0,0,w,h);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(9,9,w-18,h-18);
  var dark = 'rgba(6,12,22,0.85)';
  g.strokeStyle = dark; g.lineWidth = 8; g.strokeRect(13,13,w-26,h-26);
  g.strokeStyle = dark; g.lineWidth = 16;
  g.beginPath(); g.moveTo(32,11); g.lineTo(11,11); g.lineTo(11,32); g.stroke();
  g.beginPath(); g.moveTo(w-32,11); g.lineTo(w-11,11); g.lineTo(w-11,32); g.stroke();
  g.beginPath(); g.moveTo(32,h-11); g.lineTo(11,h-11); g.lineTo(11,h-32); g.stroke();
  g.beginPath(); g.moveTo(w-32,h-11); g.lineTo(w-11,h-11); g.lineTo(w-11,h-32); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.96)'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(32,11); g.lineTo(11,11); g.lineTo(11,32); g.stroke();
  g.beginPath(); g.moveTo(w-32,11); g.lineTo(w-11,11); g.lineTo(w-11,32); g.stroke();
  g.beginPath(); g.moveTo(32,h-11); g.lineTo(11,h-11); g.lineTo(11,h-32); g.stroke();
  g.beginPath(); g.moveTo(w-32,h-11); g.lineTo(w-11,h-11); g.lineTo(w-11,h-32); g.stroke();
  g.strokeStyle = dark; g.lineWidth = 10;
  g.beginPath(); g.moveTo(w/2, 26); g.lineTo(w/2, h*0.42); g.stroke();
  g.beginPath(); g.moveTo(w/2, h-26); g.lineTo(w/2, h*0.58); g.stroke();
  g.beginPath(); g.arc(w/2, h/2, 20, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(w/2, 26); g.lineTo(w/2, h*0.42); g.stroke();
  g.beginPath(); g.moveTo(w/2, h-26); g.lineTo(w/2, h*0.58); g.stroke();
  g.beginPath(); g.arc(w/2, h/2, 20, 0, TAU); g.stroke();
}
function drawGlow(g,w,h){
  g.clearRect(0,0,w,h);
  var grd = g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
  grd.addColorStop(0,'rgba(255,255,255,1)');
  grd.addColorStop(0.35,'rgba(255,255,255,0.55)');
  grd.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0,0,w,h);
}
function drawGoo(g,w,h){
  g.fillStyle = '#1a1e1a'; g.fillRect(0,0,w,h);
  var seed = 1337;
  function rnd(){ seed = (seed*16807) % 2147483647; return seed / 2147483647; }
  for(var i=0;i<46;i++){
    var x = rnd()*w, y = rnd()*h, r = 14 + rnd()*46;
    var grd = g.createRadialGradient(x,y,0,x,y,r);
    var l = 0.35 + rnd()*0.55;
    grd.addColorStop(0, 'rgba(190,235,170,' + (0.5*l).toFixed(2) + ')');
    grd.addColorStop(0.55, 'rgba(70,120,60,' + (0.3*l).toFixed(2) + ')');
    grd.addColorStop(1, 'rgba(10,14,10,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
  }
  for(var k=0;k<16;k++){
    var bx = rnd()*w, by = rnd()*h, br = 3 + rnd()*6;
    g.strokeStyle = 'rgba(230,250,215,0.55)'; g.lineWidth = 2;
    g.beginPath(); g.arc(bx,by,br,0,TAU); g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3;
  for(var s=0;s<7;s++){
    var yy = rnd()*h, xx = rnd()*w;
    g.beginPath(); g.moveTo(xx,yy);
    g.bezierCurveTo(xx+rnd()*60, yy+rnd()*20-10, xx+rnd()*90, yy+rnd()*30-15, xx+rnd()*120, yy+rnd()*20-10);
    g.stroke();
  }
}
function drawExitText(g,w,h){
  g.clearRect(0,0,w,h);
  g.font = '800 72px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText('EXIT', w/2, h/2 + 5);
}
function drawHazard(g,w,h){
  g.fillStyle = '#151a21'; g.fillRect(0,0,w,h);
  g.fillStyle = '#ff8a1f';
  var s = 32;
  for(var i = -h; i < w + h; i += s * 2){
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + s, 0); g.lineTo(i + s - h, h); g.lineTo(i - h, h); g.closePath(); g.fill();
  }
}
function drawLogo(g,w,h){
  g.clearRect(0,0,w,h);
  var cx = w/2, cy = h/2;
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath(); g.arc(cx, cy, w*0.42, 0, TAU); g.fill();
  g.globalCompositeOperation = 'destination-out';
  var blades = 8, r = w*0.36;
  for(var i = 0; i < blades; i++){
    var a = (i / blades) * TAU;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * w*0.08, cy + Math.sin(a) * w*0.08);
    g.lineTo(cx + Math.cos(a + 0.32) * r, cy + Math.sin(a + 0.32) * r);
    g.lineTo(cx + Math.cos(a + 0.62) * r, cy + Math.sin(a + 0.62) * r);
    g.closePath(); g.fill();
  }
  g.beginPath(); g.arc(cx, cy, w*0.075, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cy, w*0.43, 0, TAU); g.stroke();
}
function drawFizz(g,w,h){
  g.clearRect(0,0,w,h);
  var seed = 4242;
  function rnd(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  for(var x = 0; x < w; x += 6){
    var v = rnd();
    if(v < 0.45) continue;
    var grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,' + (0.25 + v * 0.6).toFixed(2) + ')');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(x, 0, 2 + (v > 0.85 ? 2 : 0), h);
  }
  for(var k = 0; k < 26; k++){
    g.fillStyle = 'rgba(255,255,255,' + (0.35 + rnd() * 0.5).toFixed(2) + ')';
    g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 2, 6 + rnd() * 18);
  }
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3;
  g.strokeRect(2, 2, w - 4, h - 4);
}

var TEX = (function buildTextures(){
  function mk(cnv, repeat){
    var t = new THREE.CanvasTexture(cnv);
    t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.anisotropy = 4;
    return t;
  }
  return {
    wall:  mk(makeCanvas(256,256,function(g,w,h){ drawPanel(g,w,h,'#e3e7ed','rgba(72,86,106,0.6)','rgba(72,86,106,0.22)',true,'rgba(72,86,106,0.3)'); }), true),
    floor: mk(makeCanvas(256,256,function(g,w,h){ drawPanel(g,w,h,'#b7c0cb','rgba(40,50,64,0.65)','rgba(40,50,64,0.26)',true,null); }), true),
    block: mk(makeCanvas(256,256,function(g,w,h){ drawPanel(g,w,h,'#e8ecf1','rgba(72,86,106,0.55)','rgba(72,86,106,0.2)',true,'rgba(72,86,106,0.24)'); }), true),
    ceil:  mk(makeCanvas(256,256,function(g,w,h){ drawPanel(g,w,h,'#3b424d','rgba(16,20,26,0.7)','rgba(255,255,255,0.07)',false,null); }), true),
    dark:  mk(makeCanvas(256,256,function(g,w,h){ drawPanel(g,w,h,'#4a5361','rgba(14,18,24,0.75)','rgba(255,255,255,0.08)',true,'rgba(255,255,255,0.06)'); }), true),
    goo:   mk(makeCanvas(256,256,drawGoo), true),
    cube:  mk(makeCanvas(128,128,drawCubeFace), false),
    frame: mk(makeCanvas(256,256,drawFrame), false),
    zone:  mk(makeCanvas(256,256,drawZone), false),
    glow:  mk(makeCanvas(64,64,drawGlow), false),
    exitText: mk(makeCanvas(256,96,drawExitText), false),
    hazard: mk(makeCanvas(128,128,drawHazard), true),
    logo:  mk(makeCanvas(256,256,drawLogo), false),
    fizz:  mk(makeCanvas(128,256,drawFizz), true)
  };
})();

function makeSignTexture(text, sub, color){
  var cnv = makeCanvas(512, 128, function(g,w,h){
    g.fillStyle = 'rgba(9,13,19,0.96)'; g.fillRect(0,0,w,h);
    g.strokeStyle = 'rgba(143,212,255,0.55)'; g.lineWidth = 6; g.strokeRect(5,5,w-10,h-10);
    g.fillStyle = color || '#eaf3ff';
    g.font = '800 44px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w/2, sub ? h*0.4 : h/2 + 2);
    if(sub){
      g.fillStyle = 'rgba(143,212,255,0.9)';
      g.font = '600 20px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
      g.fillText(sub, w/2, h*0.75);
    }
  });
  var t = new THREE.CanvasTexture(cnv);
  t.encoding = THREE.sRGBEncoding;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* ---------- geometry helpers ---------- */
function tiledBox(w,h,d,tile){
  tile = tile || 2.2;
  var g = new THREE.BoxGeometry(w,h,d);
  var uv = g.attributes.uv, pos = g.attributes.position;
  for(var f=0; f<6; f++){
    for(var i=f*4; i<f*4+4; i++){
      var x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), u, v;
      if(f===0){ u = -z; v = y; }
      else if(f===1){ u = z; v = y; }
      else if(f===2){ u = x; v = z; }
      else if(f===3){ u = x; v = -z; }
      else if(f===4){ u = x; v = y; }
      else { u = -x; v = y; }
      uv.setXY(i, u/tile, v/tile);
    }
  }
  uv.needsUpdate = true;
  return g;
}
function disposeObject(obj){
  if(!obj) return;
  obj.traverse(function(o){
    if(o.geometry) o.geometry.dispose();
    if(o.material){
      if(Array.isArray(o.material)){ for(var i=0;i<o.material.length;i++) if(o.material[i]) o.material[i].dispose(); }
      else o.material.dispose();
    }
  });
}
