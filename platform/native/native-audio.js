/* Kellen Games (iOS app only): one sound switch for every page.
   Loaded first in index.html and in every game page by tools/sync-platform.sh.
   - Every Web Audio context plays through a master gain that follows the
     Sound setting saved on this device (localStorage "puzzleGalaxy.v1").
   - Asks WebKit for the "ambient" audio session, so sound follows the
     iPhone's silent switch and never stops a parent's music.
   - Audio pauses when the app goes to the background.
   - In the app's game frame, each game's own speaker button is hidden.
   No network calls. */
(function () {
  'use strict';
  var KEY = 'puzzleGalaxy.v1';
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
  /* Inside the app's game frame, the game bar's speaker button is the only sound
     switch, so hide each game's own speaker button (bMute / bSnd / qMute). */
  if (window.parent !== window) {
    var hide = document.createElement('style');
    hide.textContent = '#bMute,#bSnd,#qMute{display:none!important}';
    (document.head || document.documentElement).appendChild(hide);
  }
  function isMuted() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); return !!(d && d.settings && d.settings.mute); } catch (e) { return false; }
  }
  var Orig = window.AudioContext || window.webkitAudioContext;
  if (!Orig || Orig.__tdg) return;
  var realDest = Object.getOwnPropertyDescriptor((window.BaseAudioContext || Orig).prototype, 'destination');
  var all = [];
  function Wrapped(opts) {
    var ctx = opts === undefined ? new Orig() : new Orig(opts);
    try {
      var g = ctx.createGain();
      g.gain.value = isMuted() ? 0 : 1;
      g.connect(realDest.get.call(ctx));
      Object.defineProperty(ctx, 'destination', { configurable: true, get: function () { return g; } });
      ctx.__tdgGain = g;
      all.push(ctx);
    } catch (e) {}
    return ctx;
  }
  Wrapped.prototype = Orig.prototype;
  Wrapped.__tdg = true;
  window.AudioContext = Wrapped;
  if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
  function apply() {
    var m = isMuted();
    all.forEach(function (c) { try { c.__tdgGain.gain.value = m ? 0 : 1; } catch (e) {} });
    try { document.querySelectorAll('audio,video').forEach(function (el) { el.muted = m; }); } catch (e) {}
  }
  window.TDG_applyMute = apply;
  window.addEventListener('storage', function (e) { if (!e.key || e.key === KEY) apply(); });
  window.addEventListener('message', function (e) { var d = e.data; if (d && d.pg === 1 && d.type === 'settings') setTimeout(apply, 0); });
  document.addEventListener('visibilitychange', function () {
    all.forEach(function (c) { try { if (document.hidden) c.suspend(); else if (c.state === 'suspended') c.resume(); } catch (e) {} });
  });
})();
