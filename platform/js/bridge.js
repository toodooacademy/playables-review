/* Puzzle Galaxy progress bridge.
   Loaded at the end of every game page (games/*.html) with:
     <script src="../js/bridge.js"></script>
   When the game runs inside the platform (in an iframe), the bridge:
     - tells the platform when a level is finished (stars 1-3),
     - hands the "level complete" moment to the platform's Well Done modal,
     - applies the platform's sound setting.
   When a game page is opened on its own, the bridge does nothing and the game
   behaves exactly as before. No network calls; messages stay on this page. */
(function () {
  'use strict';
  if (window.parent === window) {                     // standalone: no changes
    window.PGBridge = { finish: function () {}, onContinue: null, onAgain: null };
    return;
  }
  var GAME = (location.pathname.split('/').pop() || '').replace(/\.html?$/i, '');
  function post(msg) {
    msg.pg = 1; msg.game = GAME;
    try { window.parent.postMessage(msg, '*'); } catch (e) {}
  }
  function hasShell() { return !!(window.T && T.S && T.G && typeof Celebrate !== 'undefined'); }  // Celebrate is a top-level const, not a window property

  var pending = null;                                   // the game's own reward options
  function setMute(m) {
    if (!window.T || !T.S) return;
    var S = T.S; S.mute = !!m;
    if (S.master) S.master.gain.value = S.mute ? 0 : 1;
    var b = document.getElementById('bMute'); if (b) b.textContent = S.mute ? '\uD83D\uDD07' : '\uD83D\uDD0A';
  }

  if (hasShell()) {
    var origShow = Celebrate.show;
    Celebrate.show = function (o) {
      var S = T.S, G = T.G;
      pending = o;
      post({ type: 'finish', level: S.lv, levels: G.levels, stars: o.stars | 0,
             last: S.lv >= G.levels - 1, best: S.best });
      return null;                                      // platform shows the Well Done modal
    };
    Celebrate._original = origShow;
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.pg !== 1 || e.source !== window.parent) return;
    if (d.type === 'settings') setMute(d.mute);
    if (d.type === 'continue' && pending) {           // same as pressing NEXT in the game
      var o = pending; pending = null;
      if (o.onClaim) o.onClaim((T.S.bank | 0) + (o.reward | 0));
    }
    if (d.type === 'again' && pending) {              // same as "Play this level again"
      var p = pending; pending = null;
      if (p.details && p.details.fn) p.details.fn();
    }
  });

  /* Public API for games that do not use the shared Puzzle Galaxy shell:
       PGBridge.finish({ level: 0, levels: 5, stars: 3 })
     Optional: PGBridge.onContinue = function () { ... }  and  PGBridge.onAgain = function () { ... } */
  window.PGBridge = {
    finish: function (o) { o = o || {}; post({ type: 'finish', level: o.level | 0, levels: o.levels | 0, stars: o.stars | 0, last: !!o.last }); },
    onContinue: null, onAgain: null
  };
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.pg !== 1 || e.source !== window.parent || pending) return;
    if (d.type === 'continue' && PGBridge.onContinue) PGBridge.onContinue();
    if (d.type === 'again' && PGBridge.onAgain) PGBridge.onAgain();
  });

  post({ type: 'ready', levels: hasShell() ? T.G.levels : 0, best: hasShell() ? T.S.best : {} });
})();
