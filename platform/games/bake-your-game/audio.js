/* Bake Your Game: original music and kitchen sounds, generated with Web Audio. No audio files. */
(function () {
  'use strict';
  var ac = null, master = null, musicGain = null, muted = false, timer = null, step = 0, nextT = 0, tune = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ac.destination); musicGain = ac.createGain(); musicGain.gain.value = .32; musicGain.connect(master); } catch (e) { ac = null; } }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function note(f, t0, d, type, vol, dest) {
    var o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol || .2, t0 + .015); g.gain.exponentialRampToValueAtTime(.0008, t0 + d);
    o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + d + .05); return o;
  }
  function noise(t0, d, vol, freq, q) {
    var len = Math.max(1, Math.floor(ac.sampleRate * d)), b = ac.createBuffer(1, len, ac.sampleRate), ch = b.getChannelData(0);
    for (var i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 2000; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol || .2, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + d); s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  var M = function (n) { return 440 * Math.pow(2, (n - 69) / 12); };
  var SFX = {
    tap: function (t) { note(880, t, .07, 'sine', .12); },
    plop: function (t) { var o = note(300, t, .18, 'sine', .3); o.frequency.exponentialRampToValueAtTime(900, t + .12); },
    whisk: function (t) { for (var i = 0; i < 4; i++) noise(t + i * .09, .08, .12, 3000 + i * 400, 2); },
    pop: function (t) { var o = note(600, t, .12, 'square', .08); o.frequency.exponentialRampToValueAtTime(1400, t + .08); },
    collect: function (t) { note(M(84), t, .12, 'triangle', .18); note(M(88), t + .06, .18, 'triangle', .16); },
    jump: function (t) { var o = note(320, t, .2, 'sine', .14); o.frequency.exponentialRampToValueAtTime(720, t + .16); },
    boing: function (t) { var o = note(180, t, .35, 'sine', .25); o.frequency.exponentialRampToValueAtTime(520, t + .1); o.frequency.exponentialRampToValueAtTime(260, t + .3); },
    bump: function (t) { var o = note(260, t, .25, 'sine', .2); o.frequency.exponentialRampToValueAtTime(140, t + .2); },
    sizzle: function (t) { noise(t, 1.4, .05, 5000, .6); },
    ding: function (t) { note(M(96), t, 1.2, 'sine', .25); note(M(103), t, 1, 'sine', .08); },
    win: function (t) { [72, 76, 79, 84, 88].forEach(function (n, i) { note(M(n), t + i * .1, .4, 'triangle', .18); }); note(M(91), t + .55, .8, 'sine', .15); },
    step: function (t) { note(M(79), t, .1, 'triangle', .12); note(M(84), t + .07, .14, 'triangle', .12); }
  };
  function sfx(n) { if (muted || !ctx()) return; try { SFX[n](ac.currentTime + .01); } catch (e) {} }

  /* four original tunes: [bpm, wave, melody(midi or 0 rest, 16 steps x 2 bars), bass roots] */
  var TUNES = {
    sugar: { name: 'Sugar Hop', em: '🍬', bpm: 118, wave: 'triangle', mel: [72, 0, 76, 79, 81, 0, 79, 76, 77, 0, 74, 0, 72, 74, 76, 0, 72, 0, 76, 79, 84, 0, 81, 79, 77, 76, 74, 0, 72, 0, 0, 0], bass: [48, 48, 53, 55] },
    cocoa: { name: 'Cozy Cocoa', em: '☕', bpm: 84, wave: 'sine', mel: [67, 0, 0, 71, 72, 0, 0, 0, 74, 0, 72, 0, 71, 0, 0, 0, 69, 0, 0, 72, 74, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0], bass: [43, 45, 41, 43] },
    lemon: { name: 'Lemon Fizz', em: '🍋', bpm: 136, wave: 'square', mel: [76, 79, 0, 81, 0, 79, 76, 0, 74, 76, 0, 79, 0, 76, 74, 72, 76, 79, 0, 84, 0, 81, 79, 0, 76, 74, 0, 72, 74, 0, 72, 0], bass: [48, 45, 50, 43] },
    berry: { name: 'Berry Parade', em: '🫐', bpm: 104, wave: 'triangle', mel: [67, 67, 72, 0, 72, 74, 76, 0, 74, 72, 74, 0, 79, 0, 0, 0, 76, 76, 77, 0, 76, 74, 72, 0, 74, 76, 72, 0, 72, 0, 0, 0], bass: [48, 43, 41, 43] }
  };
  function schedule() {
    if (!tune || !ac) return;
    var spb = 60 / tune.bpm / 2;
    while (nextT < ac.currentTime + .25) {
      var i = step % 32, n = tune.mel[i];
      if (n) note(M(n), nextT, spb * 1.6, tune.wave, tune.wave === 'square' ? .05 : .13, musicGain);
      if (i % 8 === 0) note(M(tune.bass[(i / 8) | 0]), nextT, spb * 7, 'sine', .22, musicGain);
      if (i % 4 === 2) note(M(tune.bass[(i / 8) | 0] + 19), nextT, spb * 1.5, 'triangle', .06, musicGain);
      step++; nextT += spb;
    }
  }
  function play(id) {
    stop(); if (!id || id === 'off' || !TUNES[id] || !ctx()) return;
    tune = TUNES[id]; step = 0; nextT = ac.currentTime + .08; schedule(); timer = setInterval(schedule, 90);
  }
  function stop() { if (timer) clearInterval(timer); timer = null; tune = null; if (musicGain && ac) { var g = musicGain; g.gain.setValueAtTime(g.gain.value, ac.currentTime); musicGain = ac.createGain(); musicGain.gain.value = .32; musicGain.connect(master); setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 300); g.gain.linearRampToValueAtTime(0, ac.currentTime + .2); } }
  function setMute(m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 1; }
  window.BK_AUDIO = { sfx: sfx, play: play, stop: stop, setMute: setMute, isMuted: function () { return muted; }, TUNES: TUNES, unlock: ctx };
})();
