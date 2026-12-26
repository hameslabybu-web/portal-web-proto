/* =====================================================================
   45_audio.js  —  procedural WebAudio SFX, portal hum, ambience, music
   (no audio assets: everything is synthesised; safely no-ops headless)
   ===================================================================== */
var SND = (function(){
  var ctx = null, master = null, noiseBuf = null;
  var vol = 0.7, muted = false;
  var hums = [null, null];
  var music = null, voiceBus = null;
  var lastPlay = {};

  function AC(){ return (typeof window !== 'undefined') ? (window.AudioContext || window.webkitAudioContext) : null; }
  function T(){ return ctx ? ctx.currentTime : 0; }

  function ensure(){
    if(ctx) return ctx;
    var C = AC();
    if(!C) return null;
    try { ctx = new C(); } catch(e){ ctx = null; return null; }
    try {
      master = ctx.createGain();
      master.gain.value = muted ? 0 : vol;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 0.6), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for(var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = buf;
      var vf = ctx.createBiquadFilter(); vf.type = 'bandpass'; vf.frequency.value = 760; vf.Q.value = 1.6;
      var vg = ctx.createGain(); vg.gain.value = 2.2;
      vf.connect(vg); vg.connect(master);
      voiceBus = vf;
    } catch(e){ ctx = null; master = null; return null; }
    return ctx;
  }

  function tone(type, f0, f1, dur, peak, delay, dest){
    if(!ctx) return;
    var t = T() + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(8, f0), t);
    if(f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(8, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, peak), t + Math.min(0.012, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.04);
  }
  function nz(type, f0, f1, q, dur, peak, delay, dest){
    if(!ctx || !noiseBuf) return;
    var t = T() + (delay || 0);
    var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    var f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q || 0.7;
    f.frequency.setValueAtTime(Math.max(30, f0), t);
    if(f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, peak), t + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  var DEFS = {
    shoot0: function(){ tone('square', 900, 260, 0.1, 0.07); nz('bandpass', 2600, 700, 1.2, 0.07, 0.08); tone('sine', 1500, 900, 0.14, 0.05, 0.015); },
    shoot1: function(){ tone('sawtooth', 520, 150, 0.12, 0.07); nz('bandpass', 1500, 380, 1.2, 0.08, 0.08); tone('sine', 800, 420, 0.15, 0.05, 0.015); },
    open0:  function(){ tone('sine', 240, 640, 0.26, 0.06); nz('bandpass', 1800, 4200, 2, 0.22, 0.04); tone('triangle', 480, 960, 0.2, 0.03, 0.03); },
    open1:  function(){ tone('sine', 190, 500, 0.26, 0.06); nz('bandpass', 1400, 3200, 2, 0.22, 0.04); tone('triangle', 380, 760, 0.2, 0.03, 0.03); },
    close:  function(){ tone('sine', 560, 180, 0.2, 0.05); nz('bandpass', 2200, 600, 1.5, 0.16, 0.035); },
    shootFail: function(){ tone('square', 150, 118, 0.1, 0.05); },
    teleport: function(){ nz('bandpass', 380, 2200, 1.4, 0.3, 0.11); tone('sine', 130, 46, 0.22, 0.11, 0.02); tone('triangle', 440, 900, 0.18, 0.035); },
    fizzle: function(){ tone('sawtooth', 2000, 220, 0.3, 0.05); nz('highpass', 2600, 900, 0.8, 0.32, 0.08); for(var i = 0; i < 5; i++) tone('square', 2400 - i * 320, 600, 0.03, 0.035, i * 0.045); },
    grab:   function(){ tone('triangle', 340, 240, 0.06, 0.07); },
    drop:   function(){ tone('sine', 130, 52, 0.14, 0.13); nz('lowpass', 520, 180, 0.7, 0.08, 0.06); },
    buttonDown: function(){ tone('square', 920, 700, 0.035, 0.055); nz('lowpass', 1400, 500, 0.8, 0.04, 0.05); },
    buttonUp:   function(){ tone('square', 560, 420, 0.04, 0.045); },
    plateDown:  function(){ tone('sine', 230, 130, 0.09, 0.12); nz('lowpass', 900, 300, 0.8, 0.05, 0.06); },
    plateUp:    function(){ tone('sine', 170, 240, 0.07, 0.06); },
    unlock: function(){ tone('sine', 523, 523, 0.22, 0.06); tone('sine', 659, 659, 0.24, 0.06, 0.09); tone('sine', 880, 880, 0.32, 0.07, 0.18); tone('triangle', 1319, 1319, 0.3, 0.028, 0.27); },
    lock:   function(){ tone('sine', 440, 440, 0.16, 0.05); tone('sine', 330, 330, 0.22, 0.05, 0.1); },
    win: function(){
      var n = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      for(var i = 0; i < n.length; i++) tone('sine', n[i], n[i], i === 4 ? 0.65 : 0.24, 0.07, i * 0.1);
      tone('triangle', 261.63, 261.63, 0.95, 0.045, 0.05); tone('triangle', 392, 392, 0.95, 0.035, 0.05);
    },
    death: function(){ nz('lowpass', 700, 120, 0.7, 0.5, 0.15); tone('sine', 220, 45, 0.45, 0.11); },
    doorOpen:  function(){ tone('sawtooth', 70, 120, 0.22, 0.045); tone('sawtooth', 120, 74, 0.24, 0.045, 0.2); nz('bandpass', 700, 480, 2, 0.42, 0.04); for(var i = 0; i < 4; i++) tone('square', 1700, 1300, 0.015, 0.025, 0.07 * i); },
    doorClose: function(){ tone('sawtooth', 110, 64, 0.28, 0.045); nz('bandpass', 520, 360, 2, 0.4, 0.04); tone('sine', 120, 60, 0.1, 0.09, 0.26); },
    step:  function(){ nz('bandpass', 540, 380, 1.2, 0.05, 0.035); },
    step2: function(){ nz('bandpass', 660, 470, 1.2, 0.05, 0.03); },
    jump:  function(){ nz('bandpass', 500, 1300, 1.5, 0.09, 0.025); },
    land:  function(){ nz('lowpass', 320, 140, 0.8, 0.09, 0.08); tone('sine', 110, 62, 0.1, 0.07); },
    ui:    function(){ tone('sine', 990, 990, 0.03, 0.03); },
    uiBig: function(){ tone('sine', 660, 660, 0.06, 0.045); tone('sine', 990, 990, 0.07, 0.045, 0.045); },
    ach:   function(){ tone('triangle', 784, 784, 0.18, 0.06); tone('triangle', 1175, 1175, 0.2, 0.06, 0.09); tone('triangle', 1568, 1568, 0.34, 0.055, 0.18); },
    crouch: function(){ nz('lowpass', 420, 240, 0.8, 0.08, 0.04); },
    stand:  function(){ nz('lowpass', 300, 500, 0.8, 0.07, 0.035); },
    respawn: function(){ tone('sine', 600, 940, 0.12, 0.045); }
  };

  var api = {
    quiet: false,
    unlock: function(){
      var c = ensure();
      if(c && c.state === 'suspended' && c.resume){ try { c.resume(); } catch(e){} }
      return !!c;
    },
    ready: function(){ return !!ctx; },
    setVolume: function(v){ vol = clamp(v, 0, 1); if(master) master.gain.value = muted ? 0 : vol; },
    setMuted: function(m){ muted = !!m; if(master) master.gain.value = muted ? 0 : vol; },
    play: function(name, arg){
      if(muted || api.quiet || !DEFS[name]) return;
      if(!ensure()) return;
      /* cheap rate-limit so stacked identical sounds do not clip */
      var t = T();
      if(lastPlay[name] && t - lastPlay[name] < 0.035) return;
      lastPlay[name] = t;
      try { DEFS[name](arg); } catch(e){}
    },
    voice: function(len){
      if(muted || !ctx || !voiceBus) return;
      var n = clamp(Math.round((len || 20) / 9), 3, 10);
      try {
        for(var i = 0; i < n; i++){
          var f = 168 + Math.random() * 110, d = 0.04 + Math.random() * 0.03;
          tone('sawtooth', f, f * 1.07, d, 0.02, 0.02 + i * 0.07, voiceBus);
        }
      } catch(e){}
    },
    hums: function(states){
      if(!ctx) return;
      for(var i = 0; i < 2; i++){
        var st = states[i] || {}, target = 0;
        if(st.on && !muted) target = clamp(0.055 * (1 - st.d / 13), 0, 0.055);
        if(!hums[i] && target > 0){
          try {
            var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
            o1.type = 'sine'; o1.frequency.value = 54 + i * 11;
            o2.type = 'triangle'; o2.frequency.value = 108 + i * 22;
            lp.type = 'lowpass'; lp.frequency.value = 240;
            g.gain.value = 0;
            o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
            o1.start(); o2.start();
            hums[i] = g;
          } catch(e){ hums[i] = null; }
        }
        if(hums[i] && hums[i].gain && hums[i].gain.setTargetAtTime){
          try { hums[i].gain.setTargetAtTime(target, T(), 0.08); } catch(e){}
        }
      }
    },
    setMusic: function(on){
      if(muted || (on && !ensure())) { if(music && music.gain && ctx) try { music.gain.gain.setTargetAtTime(0, T(), 0.5); } catch(e){} return; }
      if(!ctx) return;
      if(!music){
        try {
          var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 480; lp.Q.value = 0.4;
          var g = ctx.createGain(); g.gain.value = 0;
          lp.connect(g); g.connect(master);
          var freqs = [65.41, 130.81, 155.56, 196.0];
          var nodes = [];
          for(var i = 0; i < freqs.length; i++){
            var o = ctx.createOscillator();
            o.type = i % 2 ? 'sine' : 'triangle';
            o.frequency.value = freqs[i];
            o.connect(lp); o.start();
            nodes.push(o);
          }
          music = { gain: g, nodes: nodes };
        } catch(e){ music = null; return; }
      }
      try { music.gain.gain.setTargetAtTime(on ? 0.035 : 0, T(), 0.6); } catch(e){}
    }
  };
  return api;
})();
