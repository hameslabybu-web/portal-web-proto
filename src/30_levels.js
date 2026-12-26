/* ---------- themes ---------- */
var THEMES = {
  lab:   { bg:0x0a0f16, fog:0x0a0f16, fogNear:30, fogFar:95, hemiSky:0xe6efff, hemiGround:0x3c4554, hemiI:0.68, sun:0xffffff, sunI:0.85, sunDir:[8,16,6], point:0xdce9ff, pointI:0.55,
           wall:0xffffff, floor:0xd9dfe9, block:0xf2f5f9, dark:0x93a0b2, ceil:0xa7b2c2, goo:0x3dff86, gooEm:0x0b3a20, accent:0x4db8ff },
  amber: { bg:0x110d08, fog:0x110d08, fogNear:30, fogFar:95, hemiSky:0xffe9c8, hemiGround:0x40332a, hemiI:0.62, sun:0xffe1b0, sunI:0.9, sunDir:[-9,15,7], point:0xffdcae, pointI:0.6,
           wall:0xf5e8d6, floor:0xdfcfba, block:0xf8eede, dark:0xa6927c, ceil:0xa8957f, goo:0xc4ff4d, gooEm:0x2c3a0c, accent:0xffb347 },
  ember: { bg:0x120909, fog:0x120909, fogNear:31, fogFar:98, hemiSky:0xffd8c8, hemiGround:0x40292a, hemiI:0.6, sun:0xffcbaa, sunI:0.9, sunDir:[9,15,8], point:0xffc6a6, pointI:0.55,
           wall:0xf2dfd6, floor:0xdcc6bc, block:0xf7e8e1, dark:0x937c76, ceil:0x947d75, goo:0x5cffa0, gooEm:0x0d3a26, accent:0xff8a5c },
  frost: { bg:0x070d14, fog:0x070d14, fogNear:30, fogFar:95, hemiSky:0xd9ecff, hemiGround:0x2c3a4c, hemiI:0.68, sun:0xd8eeff, sunI:0.85, sunDir:[-8,16,6], point:0xcfe6ff, pointI:0.62,
           wall:0xe6f0fa, floor:0xcbdaE8, block:0xeff6fd, dark:0x8298ae, ceil:0x8ea4ba, goo:0x3fe3ff, gooEm:0x0a2e3b, accent:0x7fd4ff },
  toxic: { bg:0x070e0c, fog:0x070e0c, fogNear:32, fogFar:100, hemiSky:0xd6ffe8, hemiGround:0x24362e, hemiI:0.62, sun:0xd4ffe0, sunI:0.85, sunDir:[8,15,-7], point:0xcfffe0, pointI:0.55,
           wall:0xdceee5, floor:0xbfd3c8, block:0xe8f4ec, dark:0x7c978b, ceil:0x7f9a8d, goo:0x9dff3c, gooEm:0x1d3a0c, accent:0xa2ff62 }
};

/* ---------- level building helpers (data-time) ---------- */
function S(x0,x1,z0,z1,opt){
  var b = { x:[x0,x1], y:[-1.2,0], z:[z0,z1], s:'slab', p:true };
  if(opt) for(var k in opt) b[k] = opt[k];
  return b;
}
function B(x0,x1,y0,y1,z0,z1,opt){
  var b = { x:[x0,x1], y:[y0,y1], z:[z0,z1] };
  if(opt) for(var k in opt) b[k] = opt[k];
  return b;
}

var LEVELS = [
  {
    name:'Doorway', theme:'lab', room:{x0:-8,x1:8,z0:-14,z1:10,h:7.5},
    spawn:[0,0,7.5], exit:[0.5,0,-10.5],
    boxes:[ S(-8,8,3.5,10), S(-8,8,-14,-6.5) ],
    objective:'Cross the goo and step on the green EXIT pad.',
    hint:'LMB places a blue portal, RMB places an orange one. Put one portal on a wall beside you, and the other on the far white wall across the goo. Then walk into the first one. Portals only stick to white panels.',
    signs:[{t:'PORTALS 101', s:'TWO COLOURS // ONE LINK', p:[-5.6,5.3,-13.96], ry:0, w:3.6, h:0.9}]
  },
  {
    name:'Weighted', theme:'amber', room:{x0:-8,x1:8,z0:-13,z1:10,h:7.5},
    spawn:[0,0,7.8], exit:[0,0,-8.5],
    boxes:[ S(-8,8,3.0,10), S(-8,8,-13,-4.0) ],
    cubes:[[3.2,0.4,6.0]],
    buttons:[[-3.4,0,5.2]],
    objective:'Hold down the red button, then reach the EXIT pad across the goo.',
    hint:'Walk up to the cube and press E to pick it up. Stand next to the red button, look at it and press E again to drop the cube onto it. The EXIT pad unlocks. Now portal across the goo.',
    signs:[{t:'CUBES HOLD BUTTONS', s:'E TO PICK UP // E TO DROP', p:[0,5.6,-12.96], ry:0, w:4.6, h:1.0}]
  },
  {
    name:'High Ground', theme:'ember', room:{x0:-7,x1:7,z0:-23,z1:9,h:7.5,
        walls:{ back:{ reg:[[-1.5,3.2,-23],[1.5,5.2,-23]] } } },
    spawn:[0,4.2,6.3], exit:[0.9,0.5,-12.3],
    boxes:[
      B(-1.5,1.5,-1.2,4.2,4.0,8.5,{s:'dark'}),
      S(-1.9,1.9,-0.8,3.0,{ pad:[-1.25,1.25,0.17,1.75] }),
      B(-2.6,2.6,-1.2,0.5,-14.8,-9.6,{s:'block', p:true})
    ],
    zones:[{p:[0,4.2,-22.95], n:[0,0,1], w:3.0, h:2.0, c:0x7fd4ff}],
    objective:'Fling yourself across the goo and land on the far island.',
    hint:'From the tower: put one portal in the lit TARGET zone high on the far wall, and the other on the floor PAD below you. Then run off the edge into the floor portal — falling builds speed, and the wall portal throws you across. Missed and landed on the pad? Press R.',
    signs:[{t:'FALL FAST // FLY FAR', s:'FLOOR PORTAL TO WALL PORTAL', p:[-4.9,5.6,-22.96], ry:0, w:3.4, h:0.85}]
  },
  {
    name:'Twin Pads', theme:'frost', room:{x0:-9,x1:9,z0:-15,z1:11,h:8},
    spawn:[0,0,8.6], exit:[0,0,-7.8],
    boxes:[ S(-9,9,2.5,11), S(-9,9,-15,-5.5) ],
    cubes:[[4.5,0.4,7.0],[-4.5,0.4,-10.5]],
    buttons:[[-4.5,0,6.0],[4.5,0,-9.5]],
    objective:'Hold down both red buttons — one on each side of the goo — then step on the EXIT pad.',
    hint:'Two cubes and two buttons: one of each on this side, one beyond the goo. You can carry only one cube at a time. Drop the first cube on the button here, then portal across and fetch the second cube.',
    signs:[{t:'TWO BUTTONS // TWO CUBES', s:'BOTH MUST STAY PRESSED', p:[0,6.0,-14.96], ry:0, w:5.0, h:1.0}]
  },
  {
    name:'The Long Shot', theme:'toxic', room:{x0:-8,x1:8,z0:-32,z1:10,h:9.5,
        walls:{ back:{ reg:[[-1.5,4.3,-32],[1.5,6.3,-32]] } } },
    spawn:[0,6.4,6.8], exit:[0.9,0.6,-18.5],
    boxes:[
      B(-1.5,1.5,-1.2,6.4,4.0,9.5,{s:'dark'}),
      S(-1.9,1.9,-1.4,3.0,{ pad:[-1.25,1.25,-1.17,1.1] }),
      B(-2.6,2.6,-1.2,0.6,-22.8,-15.4,{s:'block', p:true})
    ],
    zones:[{p:[0,5.3,-31.95], n:[0,0,1], w:3.0, h:2.0, c:0x7fd4ff}],
    objective:'Make the longest jump: drop into the floor portal and land on the distant platform beyond the goo.',
    hint:'Falling further means flying further. Put one portal in the lit TARGET zone on the far wall and the other on the floor PAD below you. Run off the edge into the floor portal — with this much height you will clear the whole lake. Landing on the pad instead means pressing R.',
    signs:[{t:'DIVE // LAUNCH // LAND', s:'THE LONG SHOT', p:[-5.0,6.9,-31.96], ry:0, w:4.2, h:0.95}]
  },
  {
    name:'Through the Window', theme:'lab', room:{x0:-7,x1:7,z0:-14,z1:10,h:7.5},
    spawn:[0,0,6.6], exit:[0,0,-7.5],
    boxes:[
      S(-7,7,0.6,10), S(-7,7,-14,0.0),
      B(-7,7,-1.2,1.25,0.0,0.6,{s:'block', p:true}),
      B(-7,7,3.6,7.5,0.0,0.6,{s:'block', p:true})
    ],
    signs:[{t:'NO DOOR', s:'AIM THROUGH THE WINDOW', p:[0,4.9,0.62], ry:0, w:3.6, h:1.0}],
    objective:'Get to the other side of the divider and reach the EXIT pad.',
    hint:'The divider runs floor to ceiling, but there is a slit. Stand close to it, look down through the slit and shoot a portal onto the floor beyond. Put the second portal on the floor at your feet, then walk into it — you will pop out on the far side.',
    zones:[{p:[0,2.4,0.61], n:[0,0,1], w:12.6, h:1.9, c:0xffe08a}]
  },
  {
    name:'Remote Delivery', theme:'amber', room:{x0:-9,x1:9,z0:-12,z1:11,h:8,
        walls:{ right:{p:false, s:'dark'}, back:{p:false, s:'dark'} } },
    spawn:[0,0,8.8], exit:[-2.6,0,-8.2],
    boxes:[
      S(-9,3,4,11),
      S(-4.5,9,-12,-4,{p:false, dark:true}),
      B(8.72,9.0,0.35,2.35,-8.15,-6.25,{s:'block', p:true, reg:[[8.72,0.35,-8.15],[9.0,2.35,-6.25]]})
    ],
    cubes:[[1.0,0.4,6.5]],
    buttons:[[6.3,0,-7.3]],
    zones:[{p:[8.69,1.35,-7.2], n:[-1,0,0], w:1.9, h:2.0, c:0xffc06a}],
    objective:'Deliver the cube to the red button on the far platform, then follow it and reach the EXIT pad.',
    hint:'The cube is too heavy to carry across the goo — portal it. Put one portal on the near floor and the other on the LAUNCH panel on the right wall. Stand so the floor portal is in front of you, grab the cube (E), look down at the portal and drop it (E) to send it flying onto the far platform. Then walk into the floor portal yourself.',
    signs:[{t:'LAUNCH', s:'PORTAL THE CUBE', p:[8.69,2.78,-7.2], n:[-1,0,0], w:2.0, h:0.55}]
  },
  {
    name:'Springboard', theme:'frost', room:{x0:-7,x1:7,z0:-16,z1:9,h:8},
    spawn:[0,4.2,6.3], exit:[2.0,2.6,-6.4],
    boxes:[
      B(-1.5,1.5,-1.2,4.2,4.0,8.5,{s:'dark'}),
      S(-1.9,1.9,-0.8,3.0,{ pad:[-1.25,1.25,0.17,1.87] }),
      B(-3.2,3.2,-1.2,2.6,-16.0,-5.0,{s:'block', p:true, pad:[-1.4,1.4,-9.6,-6.8]})
    ],
    zones:[{p:[0,2.62,-8.2], n:[0,1,0], w:2.8, h:2.8, c:0x7fd4ff}],
    objective:'Reach the EXIT pad on top of the far tower — the only way is up.',
    hint:'Put one portal on the TARGET pad on top of the far tower, and the other on the floor PAD below you. Then run off the edge into the floor portal: you will shoot straight up out of the tower-top portal and land on its roof. Landed on the pad instead? Press R.',
    signs:[{t:'DOWN GOES FAST', s:'UP GOES HIGH', p:[-5.2,6.2,-15.96], ry:0, w:3.2, h:0.85}]
  },
  {
    name:'The High Shelf', theme:'toxic', room:{x0:-7,x1:7,z0:-14,z1:10,h:9,
        walls:{ back:{ reg:[[-1.6,4.6,-14],[1.6,5.9,-14]] } } },
    spawn:[0,0,8.7], exit:[0,4.0,-12.3],
    boxes:[
      S(-7,7,2.5,10),
      B(-5.5,5.5,2.6,4.0,-14,-11,{s:'block', p:true})
    ],
    cubes:[[-3.5,0.4,6.5]],
    buttons:[[3.4,0,6.2]],
    zones:[{p:[0,5.25,-13.96], n:[0,0,1], w:2.4, h:1.5, c:0x7fd4ff}],
    objective:'Press the red button, then reach the EXIT pad on the high shelf.',
    hint:'Drop the cube on the red button first. A portal placed high on the back wall comes out high: put one portal on the floor at your feet, the other in the lit TARGET zone on the back wall above the shelf, then step into the floor portal. You will appear above the shelf and drop onto it.',
    signs:[{t:'HIGH IN // HIGH OUT', s:'PORTAL TO THE SHELF', p:[-5.2,6.9,-13.96], ry:0, w:3.2, h:0.85}]
  },
  {
    name:'The Leap', theme:'ember', room:{x0:-8,x1:8,z0:-26,z1:10,h:9,
        walls:{ back:{ reg:[[-1.4,2.3,-26],[1.4,4.0,-26]] } } },
    spawn:[0,4.6,6.6], exit:[1.8,0.5,-16.5],
    boxes:[
      B(-1.5,1.5,-1.2,4.6,4.5,9.0,{s:'dark'}),
      S(-1.9,1.9,-0.4,3.5,{ pad:[-1.25,1.25,0.51,1.9] }),
      B(-3.4,3.4,-1.2,0.5,-21.8,-13.2,{s:'block', p:true})
    ],
    cubes:[[0.9,5.0,6.0]],
    buttons:[[-1.8,0.5,-16.5]],
    zones:[{p:[0,3.15,-25.95], n:[0,0,1], w:2.4, h:1.5, c:0x7fd4ff}],
    objective:'Carry the cube across the goo, press the button on the far platform, and reach the EXIT pad.',
    hint:'Pick up the cube first (E)! Then put one portal in the lit TARGET zone on the far wall and the other on the floor PAD below. Run off the edge into the floor portal with the cube in your hands — you will fly across together. Drop the cube on the red button, then step on the EXIT pad.',
    signs:[{t:'THE LEAP', s:'BRING THE CUBE', p:[4.9,5.9,-25.96], ry:0, w:3.0, h:0.85}]
  }
];
