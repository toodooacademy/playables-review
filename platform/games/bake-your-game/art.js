/* Bake Your Game: original canvas artwork (heroes, treats, buddies, worlds, kitchen tools).
   (c) KHM Family Co, LLC. Everything is drawn with code; no image files, no network. */
(function () {
  'use strict';
  var OUT = '#3b2a4d';
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function f(v) { return Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))); }
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  function E(c, x, y, rx, ry, fill, stroke, lw, rot) {
    c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw || 4; c.strokeStyle = stroke; c.stroke(); }
  }
  function RR(c, x, y, w, h, r, fill, stroke, lw) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw || 4; c.strokeStyle = stroke; c.stroke(); }
  }
  function P(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = lw || 4; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
  }
  function star(c, x, y, r, fill, stroke, lw, rot) {
    c.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5 + (rot || 0), rr = i % 2 ? r * .48 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.lineWidth = lw || 3; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
  }
  function heart(c, x, y, s, fill) {
    c.beginPath(); c.moveTo(x, y + s * .35);
    c.bezierCurveTo(x - s, y - s * .35, x - s * .45, y - s, x, y - s * .45);
    c.bezierCurveTo(x + s * .45, y - s, x + s, y - s * .35, x, y + s * .35);
    c.fillStyle = fill; c.fill();
  }
  function eyes(c, x1, x2, y, r, blink, look) {
    look = look || 0;
    if (blink) { c.lineWidth = 3.5; c.strokeStyle = OUT; c.lineCap = 'round'; [x1, x2].forEach(function (x) { c.beginPath(); c.arc(x, y, r * .8, Math.PI * .15, Math.PI * .85); c.stroke(); }); return; }
    [x1, x2].forEach(function (x) { E(c, x, y, r * .8, r, OUT); E(c, x - r * .25 + look, y - r * .35, r * .32, r * .32, '#fff'); });
  }
  function smile(c, x, y, w, open) {
    c.lineWidth = 3.5; c.strokeStyle = OUT; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + w * (open ? 1.3 : .9), x + w, y);
    if (open) { c.closePath(); c.fillStyle = '#ff7c98'; c.fill(); }
    c.stroke();
  }
  function blush(c, x1, x2, y) { E(c, x1, y, 6, 3.5, 'rgba(255,120,150,.55)'); E(c, x2, y, 6, 3.5, 'rgba(255,120,150,.55)'); }

  /* ---------- heroes ---------- */
  var HEROES = [
    { id: 'fox', name: 'Fox', em: '🦊', def: '#f28a3c' },
    { id: 'bunny', name: 'Bunny', em: '🐰', def: '#f5f0ff' },
    { id: 'kitty', name: 'Kitty', em: '🐱', def: '#9aa4c8' },
    { id: 'bear', name: 'Bear', em: '🐻', def: '#b9835a' },
    { id: 'girl', name: 'Mia', em: '👧', def: '#ff7eb6' },
    { id: 'boy', name: 'Leo', em: '👦', def: '#4c8df0' },
    { id: 'robot', name: 'Robo', em: '🤖', def: '#7fd3e6' },
    { id: 'dino', name: 'Dino', em: '🦖', def: '#6cc66a' },
    { id: 'car', name: 'Zoomy Car', em: '🚗', def: '#ef4f5b' },
    { id: 'truck', name: 'Scoop Truck', em: '🚚', def: '#ffd15a' },
    { id: 'cupcake', name: 'Cuppy', em: '🧁', def: '#8e6fe8' }
  ];
  var COLORS = ['#f28a3c', '#ef4f5b', '#ff7eb6', '#8e6fe8', '#4c8df0', '#3fc1c9', '#6cc66a', '#ffd15a', '#b9835a', '#f5f0ff'];
  var ACCS = [
    { id: 'none', name: 'Nothing', em: '·' }, { id: 'chef', name: 'Chef hat', em: '👨‍🍳' }, { id: 'crown', name: 'Crown', em: '👑' },
    { id: 'bow', name: 'Bow', em: '🎀' }, { id: 'cape', name: 'Cape', em: '🦸' }, { id: 'glasses', name: 'Star glasses', em: '🕶️' },
    { id: 'flower', name: 'Flower', em: '🌼' }, { id: 'phones', name: 'Headphones', em: '🎧' }, { id: 'party', name: 'Party hat', em: '🎉' }
  ];
  function feet(c, k, col, ph, y) {
    var a = Math.sin(ph) * 7;
    E(c, -12 + a, y, 10, 6, col, OUT, 3.5); E(c, 12 - a, y, 10, 6, col, OUT, 3.5);
  }
  /* draw a hero in a 100x100 box (x -50..50, y -50..50, feet at ~48). o: {t, ph(run phase), dir, sq, blink, cape} */
  function drawHero(c, h, x, y, size, o) {
    o = o || {}; var k = size / 100, col = h.c || '#f28a3c', kind = h.k || 'fox', dk = shade(col, -.28), lt = shade(col, .45);
    var ph = o.ph || 0, sq = o.sq || 0, t = o.t || 0, blink = o.blink;
    c.save(); c.translate(x, y + 48 * k); c.scale((o.dir || 1) * k * (1 + sq * .25), k * (1 - sq * .25)); c.translate(0, -48);
    c.lineJoin = 'round'; c.lineCap = 'round';
    E(c, 0, 50, 34, 6, 'rgba(0,0,0,.16)');
    var head = { x: 4, y: -18, r: 30, top: -48 };
    if (h.a === 'cape' && kind !== 'car' && kind !== 'truck') {
      var fl = Math.sin(t * 6) * 5 + (o.moving ? -8 : 0);
      P(c, [-10, -6, 12, -6, 2 + fl * .3, 40, -36 + fl, 34], '#e8434f', OUT, 3.5);
    }
    if (kind === 'car' || kind === 'truck') {
      var wr = t * 8 * (o.moving ? 1 : 0);
      if (kind === 'car') {
        RR(c, -46, -4, 92, 34, 16, col, OUT); P(c, [-26, -4, -14, -30, 22, -30, 34, -4], lt, OUT, 3.5);
        P(c, [-20, -7, -11, -25, 2, -25, 2, -7], '#bfe9ff'); P(c, [8, -7, 8, -25, 19, -25, 28, -7], '#bfe9ff');
        E(c, 40, 6, 5, 4, '#fff3a0'); RR(c, -46, 14, 92, 6, 3, dk);
        head = { x: 2, y: -26, r: 22, top: -30 };
        eyes(c, -9, 15, -14, 5, blink, 1); smile(c, 30, 14, 5);
      } else {
        RR(c, -46, -36, 64, 66, 10, '#fffaf0', OUT); RR(c, 18, -12, 30, 42, 10, col, OUT); P(c, [24, -8, 42, -8, 42, 6, 24, 6], '#bfe9ff');
        RR(c, -40, -26, 52, 22, 6, col, OUT, 3); c.fillStyle = OUT; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText('YUM', -14, -10);
        P(c, [-20, -36, -12, -60, -4, -36], '#f2c27a', OUT, 3); E(c, -12, -60, 10, 9, '#ff9ecb', OUT, 3);
        head = { x: 33, y: -16, r: 16, top: -14 };
        eyes(c, -26, -2, 10, 5, blink, 1); smile(c, -14, 18, 6);
      }
      [-26, 26].forEach(function (wx) { c.save(); c.translate(wx, 30); E(c, 0, 0, 13, 13, '#444'); E(c, 0, 0, 6, 6, '#ddd'); c.rotate(wr); c.strokeStyle = '#999'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.stroke(); c.restore(); });
    } else if (kind === 'cupcake') {
      feet(c, kind, dk, ph, 44);
      P(c, [-30, 0, 30, 0, 22, 42, -22, 42], col, OUT); c.strokeStyle = dk; c.lineWidth = 3;
      for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 11, 2); c.lineTo(i * 8, 40); c.stroke(); }
      E(c, 0, -6, 38, 18, '#ffd6ea', OUT); E(c, 0, -22, 28, 15, '#ffc2df', OUT); E(c, 0, -34, 16, 10, '#ffb0d5', OUT);
      ['#ffd15a', '#6cc66a', '#4c8df0', '#ef4f5b'].forEach(function (s, j) { RR(c, -24 + j * 14, -12 - (j % 2) * 14, 7, 3, 1.5, s); });
      E(c, 4, -48, 7, 7, '#ef4f5b', OUT, 3);
      eyes(c, -10, 10, 18, 5.5, blink); smile(c, 0, 26, 6, true); blush(c, -19, 19, 25);
      head = { x: 0, y: -30, r: 26, top: -52 };
    } else if (kind === 'robot') {
      var bob = Math.abs(Math.sin(ph)) * 2;
      feet(c, kind, '#8f9bb8', ph, 44);
      RR(c, -24, 4 - bob, 48, 36, 10, col, OUT); E(c, 0, 22 - bob, 8, 8, '#ffd15a', OUT, 3);
      RR(c, -32, -46 - bob, 64, 48, 14, shade(col, .2), OUT); RR(c, -24, -38 - bob, 48, 32, 10, '#2f3a5e');
      c.strokeStyle = OUT; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, -46 - bob); c.lineTo(0, -58 - bob); c.stroke(); E(c, 0, -60 - bob, 5, 5, '#ff7eb6', OUT, 3);
      if (blink) { c.strokeStyle = '#7ff7ff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-14, -24 - bob); c.lineTo(-6, -24 - bob); c.moveTo(6, -24 - bob); c.lineTo(14, -24 - bob); c.stroke(); }
      else { E(c, -10, -25 - bob, 5, 6, '#7ff7ff'); E(c, 10, -25 - bob, 5, 6, '#7ff7ff'); }
      c.strokeStyle = '#7ff7ff'; c.lineWidth = 3; c.beginPath(); c.arc(0, -18 - bob, 6, .2, Math.PI - .2); c.stroke();
      head = { x: 0, y: -24, r: 30, top: -52 };
    } else if (kind === 'girl' || kind === 'boy') {
      var skin = kind === 'girl' ? '#ffd7b5' : '#e9b98f', hair = kind === 'girl' ? '#8a4b2a' : '#3b2a1f';
      feet(c, kind, '#5b4a7a', ph, 45);
      if (kind === 'girl') { P(c, [-20, 0, 20, 0, 30, 40, -30, 40], col, OUT); }
      else { RR(c, -20, 0, 40, 28, 10, col, OUT); RR(c, -18, 24, 36, 14, 6, '#4a5a8a', OUT, 3); }
      E(c, -24, 14 + Math.sin(ph) * 3, 7, 7, skin, OUT, 3); E(c, 24, 14 - Math.sin(ph) * 3, 7, 7, skin, OUT, 3);
      if (kind === 'girl') { E(c, -30, -22, 10, 12, hair, OUT, 3); E(c, 30, -22, 10, 12, hair, OUT, 3); }
      E(c, 0, -20, 28, 27, skin, OUT);
      c.beginPath(); c.arc(0, -22, 29, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(10, -36, -4, -30); c.quadraticCurveTo(-18, -26, -28, -24); c.closePath(); c.fillStyle = hair; c.fill(); c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
      eyes(c, -10, 10, -14, 5, blink); smile(c, 0, -2, 6, true); blush(c, -18, 18, -5);
      head = { x: 0, y: -22, r: 28, top: -48 };
    } else {
      /* animals: fox, bunny, kitty, bear, dino */
      var belly = kind === 'bunny' ? '#ffe3ef' : kind === 'dino' ? shade(col, .55) : '#fff6ea';
      feet(c, kind, dk, ph, 44);
      if (kind === 'fox') { c.save(); c.rotate(Math.sin(t * 5) * .15); P(c, [-18, 22, -50, 6, -56, 26, -34, 36], col, OUT); P(c, [-50, 6, -56, 26, -46, 20], '#fff6ea'); c.restore(); }
      if (kind === 'kitty') { c.strokeStyle = OUT; c.lineWidth = 11; c.beginPath(); c.moveTo(-18, 30); c.quadraticCurveTo(-46, 28, -40, 2 + Math.sin(t * 4) * 4); c.stroke(); c.strokeStyle = col; c.lineWidth = 6; c.stroke(); }
      if (kind === 'dino') { P(c, [-16, 18, -54, 34, -18, 40], col, OUT); }
      if (kind === 'bear' || kind === 'bunny') E(c, -22, 32, 7, 7, belly, OUT, 3);
      E(c, 0, 20, 24, 22, col, OUT); E(c, 0, 24, 14, 14, belly);
      E(c, -22, 18 + Math.sin(ph) * 3, 7, 8, col, OUT, 3); E(c, 22, 18 - Math.sin(ph) * 3, 7, 8, col, OUT, 3);
      var hy = -16;
      if (kind === 'bunny') { c.save(); c.translate(-12, hy - 24); c.rotate(-.2 + Math.sin(t * 3) * .06); E(c, 0, -18, 9, 24, col, OUT); E(c, 0, -16, 4.5, 16, '#ffb3cf'); c.restore(); c.save(); c.translate(12, hy - 24); c.rotate(.25); E(c, 0, -18, 9, 24, col, OUT); E(c, 0, -16, 4.5, 16, '#ffb3cf'); c.restore(); }
      if (kind === 'fox' || kind === 'kitty') { P(c, [-26, hy - 12, -22, hy - 44, -4, hy - 24], col, OUT); P(c, [26, hy - 12, 22, hy - 44, 4, hy - 24], col, OUT); P(c, [-21, hy - 18, -20, hy - 36, -10, hy - 24], '#ffc2d1'); P(c, [21, hy - 18, 20, hy - 36, 10, hy - 24], '#ffc2d1'); }
      if (kind === 'bear') { E(c, -22, hy - 22, 10, 10, col, OUT); E(c, 22, hy - 22, 10, 10, col, OUT); E(c, -22, hy - 22, 5, 5, dk); E(c, 22, hy - 22, 5, 5, dk); }
      if (kind === 'dino') { [[-14, -46], [0, -50], [14, -46]].forEach(function (s) { P(c, [s[0] - 7, s[1] + 10, s[0], s[1] - 4, s[0] + 7, s[1] + 10], '#ffd15a', OUT, 3); }); }
      E(c, 0, hy, 30, 27, col, OUT);
      if (kind === 'fox') P(c, [-28, hy + 4, 0, hy + 26, 28, hy + 4, 14, hy - 2, 0, hy + 6, -14, hy - 2], '#fff6ea');
      else E(c, 0, hy + 10, 14, 10, belly);
      eyes(c, -11, 11, hy - 4, 5.5, blink);
      E(c, 0, hy + 6, 4, 3, OUT);
      smile(c, 0, hy + 11, 5);
      if (kind === 'kitty') { c.strokeStyle = OUT; c.lineWidth = 2; [-1, 1].forEach(function (sd) { c.beginPath(); c.moveTo(sd * 12, hy + 8); c.lineTo(sd * 30, hy + 4); c.moveTo(sd * 12, hy + 11); c.lineTo(sd * 30, hy + 13); c.stroke(); }); }
      blush(c, -20, 20, hy + 8);
      head = { x: 0, y: hy, r: 29, top: hy - 27 };
    }
    drawAcc(c, h.a, head, t, kind);
    c.restore();
  }
  function drawAcc(c, a, hd, t, kind) {
    if (!a || a === 'none' || a === 'cape') return;
    var x = hd.x, top = hd.top, y = hd.y;
    if (a === 'chef') { E(c, x - 10, top - 14, 13, 12, '#fff', OUT, 3); E(c, x + 10, top - 14, 13, 12, '#fff', OUT, 3); E(c, x, top - 22, 14, 13, '#fff', OUT, 3); RR(c, x - 17, top - 10, 34, 13, 4, '#fff', OUT, 3); }
    else if (a === 'crown') { P(c, [x - 18, top + 2, x - 20, top - 18, x - 9, top - 8, x, top - 22, x + 9, top - 8, x + 20, top - 18, x + 18, top + 2], '#ffd15a', OUT, 3); E(c, x, top - 6, 3.5, 3.5, '#ef4f5b'); }
    else if (a === 'bow') { c.save(); c.translate(x + 16, top + 6); P(c, [0, 0, -16, -11, -16, 11], '#ff5c9a', OUT, 3); P(c, [0, 0, 16, -11, 16, 11], '#ff5c9a', OUT, 3); E(c, 0, 0, 5, 5, '#ff8fbd', OUT, 3); c.restore(); }
    else if (a === 'glasses') { star(c, x - 11, y - 4, 11, '#ffd15a', OUT, 2.5, Math.sin(t * 2) * .1); star(c, x + 11, y - 4, 11, '#ffd15a', OUT, 2.5, -Math.sin(t * 2) * .1); E(c, x - 11, y - 3, 4, 4, '#4b3d6b'); E(c, x + 11, y - 3, 4, 4, '#4b3d6b'); }
    else if (a === 'flower') { c.save(); c.translate(x - 18, top + 8); c.rotate(t); for (var i = 0; i < 5; i++) { var an = i * Math.PI * 2 / 5; E(c, Math.cos(an) * 7, Math.sin(an) * 7, 6, 6, '#fff', OUT, 2); } c.restore(); E(c, x - 18, top + 8, 4.5, 4.5, '#ffd15a', OUT, 2); }
    else if (a === 'phones') { c.strokeStyle = OUT; c.lineWidth = 9; c.beginPath(); c.arc(x, y, hd.r + 3, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); c.strokeStyle = '#4c8df0'; c.lineWidth = 5; c.stroke(); RR(c, x - hd.r - 8, y - 8, 11, 20, 5, '#4c8df0', OUT, 3); RR(c, x + hd.r - 3, y - 8, 11, 20, 5, '#4c8df0', OUT, 3); }
    else if (a === 'party') { P(c, [x - 12, top + 4, x + 2, top - 30, x + 14, top + 4], '#8e6fe8', OUT, 3); c.fillStyle = '#ffd15a'; E(c, x - 4, top - 6, 3, 3, '#ffd15a'); E(c, x + 5, top - 14, 3, 3, '#6cf'); E(c, x + 2, top - 32, 5, 5, '#ff7eb6', OUT, 2); }
  }

  /* ---------- worlds ---------- */
  var WORLDS = [
    { id: 'forest', name: 'Berry Forest', em: '🌳', sky: ['#bfe8ff', '#e9f9e4'], far: '#8fcf8a', near: '#5fb25e', plat: ['#7bd36a', '#a8754b'], ground: '#9ad88a', wall: '#4f9e52', ink: '#2c5a2e' },
    { id: 'space', name: 'Starry Space', em: '🪐', sky: ['#1d1650', '#4a2b86'], far: '#6b4cc2', near: '#8e6fe8', plat: ['#b6a4ff', '#5b4aa8'], ground: '#2a2066', wall: '#7a63d8', ink: '#fff' },
    { id: 'candy', name: 'Candy Land', em: '🍭', sky: ['#ffd9ec', '#fff3c9'], far: '#ffb6d8', near: '#ff8fc4', plat: ['#fff7fb', '#d99a5c'], ground: '#ffe2f0', wall: '#ff9fcb', ink: '#7a2a52' },
    { id: 'ocean', name: 'Bubble Ocean', em: '🐠', sky: ['#5fd0e8', '#1e7fb8'], far: '#3aa6c8', near: '#2b8fb0', plat: ['#ffe3a8', '#f08a6a'], ground: '#f6dca0', wall: '#ff8a7a', ink: '#fff' },
    { id: 'city', name: 'Sunny City', em: '🏙️', sky: ['#ffd8a8', '#ffeedd'], far: '#c7b4e8', near: '#9d86d6', plat: ['#8fd3ff', '#5b6fa8'], ground: '#e0e3ec', wall: '#8d9bc7', ink: '#3a3f66' },
    { id: 'snow', name: 'Snowy Hills', em: '❄️', sky: ['#cfe6ff', '#f5fbff'], far: '#dbe9fb', near: '#bcd6f5', plat: ['#ffffff', '#8fc3ef'], ground: '#f2f8ff', wall: '#a9cff2', ink: '#3a5a86' },
    { id: 'kitchen', name: 'Giant Kitchen', em: '🍳', sky: ['#fff1d6', '#ffe0b8'], far: '#f6c99a', near: '#e9a873', plat: ['#f6d29b', '#c9874f'], ground: '#f9e6c6', wall: '#d9955c', ink: '#6a3d1c' }
  ];
  function rnd(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function drawSky(c, w, W, H, cam, t, view) {
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, w.sky[0]); g.addColorStop(1, w.sky[1]); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var r = rnd(7), id = w.id, cx = cam || 0, i, x, y;
    if (id === 'space' || id === 'ocean') {
      for (i = 0; i < 60; i++) { x = ((r() * 2400 - cx * .1) % 2400 + 2400) % 2400 * W / 1200; y = r() * H; var tw = .5 + .5 * Math.sin(t * 2 + i);
        if (id === 'space') E(c, x % W, y, 1.5 + r() * 1.5, 1.5 + r() * 1.5, 'rgba(255,255,255,' + (.4 + tw * .6) + ')');
        else E(c, x % W, (y - t * 30 * (1 + i % 3)) % H + (y - t * 30 * (1 + i % 3) < 0 ? H : 0), 3 + i % 5, 3 + i % 5, null, 'rgba(255,255,255,.5)', 2); }
      if (id === 'space') { E(c, W * .78 - cx * .05 % W, H * .22, H * .09, H * .09, '#ff9ecb'); c.save(); c.strokeStyle = '#ffd15a'; c.lineWidth = H * .015; c.beginPath(); c.ellipse(W * .78 - cx * .05 % W, H * .22, H * .15, H * .035, -.3, 0, Math.PI * 2); c.stroke(); c.restore(); }
    } else {
      E(c, W * .85, H * .16, H * .07, H * .07, id === 'snow' ? '#fffbe0' : '#fff3a0');
      for (i = 0; i < 6; i++) { x = ((i * 420 - cx * .15 + t * 8) % 2520 + 2520) % 2520 - 300; y = H * (.1 + (i % 3) * .08);
        E(c, x, y, 50, 20, 'rgba(255,255,255,.85)'); E(c, x + 30, y - 10, 34, 20, 'rgba(255,255,255,.85)'); E(c, x - 26, y + 2, 28, 14, 'rgba(255,255,255,.85)'); }
    }
    if (view === 'top') return;
    /* far + near parallax silhouettes */
    [[.25, w.far, .62], [.5, w.near, .76]].forEach(function (L, li) {
      var off = cx * L[0], base = H * L[2];
      c.fillStyle = L[1]; c.beginPath(); c.moveTo(0, H);
      for (var sx = -40; sx <= W + 40; sx += 20) {
        var wx = sx + off, hgt;
        if (id === 'city') hgt = (Math.floor(wx / 90) * 37 % 5) * 22 + 30;
        else if (id === 'candy') hgt = 40 + Math.sin(wx / 70) * 26;
        else if (id === 'snow') hgt = 60 + Math.abs(((wx / 3) % 120) - 60) * 1.2;
        else if (id === 'kitchen') hgt = 34 + (Math.floor(wx / 160) % 2) * 50;
        else hgt = 50 + Math.sin(wx / 90 + li) * 24 + Math.sin(wx / 37) * 8;
        c.lineTo(sx, base - hgt * (li ? .8 : 1.2));
      }
      c.lineTo(W + 40, H); c.closePath(); c.fill();
      /* decorations */
      for (var k = -1; k < W / 160 + 2; k++) {
        var wx2 = Math.floor((off) / 160) * 160 + k * 160, dx = wx2 - off, hh = (Math.abs(Math.sin(wx2 * 12.9)) * 30) | 0;
        if (li !== 1) continue;
        if (id === 'forest') { RR(c, dx + 70, base - 110 - hh, 10, 50, 3, '#8a5a3a'); E(c, dx + 75, base - 125 - hh, 30, 34, shade(w.near, -.15)); E(c, dx + 66, base - 132 - hh, 6, 6, '#ff5c7a'); }
        if (id === 'candy') { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(dx + 80, base - 60); c.lineTo(dx + 80, base - 120 - hh); c.stroke(); E(c, dx + 80, base - 130 - hh, 22, 22, ['#ff7eb6', '#8ad8ff', '#ffd15a'][(wx2 / 160 % 3 + 3) % 3]); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 4; c.beginPath(); c.arc(dx + 80, base - 130 - hh, 12, 0, 5); c.stroke(); }
        if (id === 'ocean') { c.strokeStyle = '#2fbf8a'; c.lineWidth = 7; c.beginPath(); c.moveTo(dx + 60, base); for (var q = 0; q < 5; q++) c.lineTo(dx + 60 + Math.sin(t * 2 + q + wx2) * 8, base - q * 22 - hh); c.stroke(); }
        if (id === 'city') { for (var wy = 0; wy < 3; wy++) RR(c, dx + 40 + wy * 22, base - 80, 12, 14, 3, 'rgba(255,240,180,.8)'); }
        if (id === 'snow') { P(c, [dx + 70, base - 60, dx + 90, base - 120 - hh, dx + 110, base - 60], '#5fae8a'); }
        if (id === 'space') { E(c, dx + 80, base - 90 - hh, 8, 8, 'rgba(255,220,120,.7)'); }
        if (id === 'kitchen') { RR(c, dx + 50, base - 120 - hh, 50, 64, 10, '#fff4e4', OUT, 3); RR(c, dx + 60, base - 138 - hh, 30, 20, 6, '#ff9e7a', OUT, 3); }
      }
    });
  }
  /* top-down floor */
  function drawFloor(c, w, camX, camY, W, H, t) {
    c.fillStyle = w.ground; c.fillRect(0, 0, W, H);
    var r, s = 120, x0 = Math.floor(camX / s) - 1, y0 = Math.floor(camY / s) - 1;
    for (var gx = x0; gx < x0 + W / s + 3; gx++) for (var gy = y0; gy < y0 + H / s + 3; gy++) {
      r = rnd(Math.abs(gx * 92821 + gy * 68917) % 2147483646 + 1);
      var x = gx * s - camX + r() * s, y = gy * s - camY + r() * s, id = w.id;
      if (id === 'forest') { c.strokeStyle = '#6fbf63'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y - 10); c.moveTo(x + 4, y); c.lineTo(x + 6, y - 11); c.stroke(); if (r() > .7) E(c, x + 20, y + 14, 4, 4, ['#fff', '#ffd15a', '#ff8fb8'][gx & 1 ? 0 : 2]); }
      else if (id === 'space') { E(c, x, y, 1.5 + r() * 2, 1.5 + r() * 2, 'rgba(255,255,255,' + (.3 + .5 * Math.abs(Math.sin(t + gx + gy))) + ')'); }
      else if (id === 'candy') { RR(c, x, y, 12, 4, 2, ['#ff7eb6', '#8ad8ff', '#ffd15a', '#9be38a'][(gx + gy + 40) % 4]); }
      else if (id === 'ocean') { E(c, x, y, 10, 4, 'rgba(230,190,120,.7)'); if (r() > .8) star(c, x + 30, y + 20, 7, '#ff9a7a'); }
      else if (id === 'city') { c.fillStyle = 'rgba(140,150,180,.25)'; c.fillRect(gx * s - camX, gy * s - camY, 2, s); c.fillRect(gx * s - camX, gy * s - camY, s, 2); }
      else if (id === 'snow') { E(c, x, y, 3, 3, '#cfe3fa'); }
      else { RR(c, gx * s - camX + 4, gy * s - camY + 4, s - 8, s - 8, 10, (gx + gy) % 2 ? 'rgba(255,255,255,.35)' : 'rgba(230,180,130,.18)'); }
    }
  }
  function drawBlock(c, w, x, y, bw, bh, top) {
    var col = w.plat[0], dk = w.plat[1];
    if (top) { RR(c, x, y + 6, bw, bh, 14, 'rgba(0,0,0,.15)'); RR(c, x, y, bw, bh, 14, w.wall, OUT, 3); RR(c, x + 6, y + 5, bw - 12, Math.min(14, bh / 3), 7, 'rgba(255,255,255,.35)');
      if (w.id === 'forest') { for (var i = 12; i < bw - 8; i += 26) E(c, x + i, y + bh * .55, 5, 5, '#ff6b8a'); }
      if (w.id === 'kitchen') { c.strokeStyle = 'rgba(106,61,28,.35)'; c.lineWidth = 3; c.beginPath(); for (var j = 14; j < bw - 6; j += 22) { c.moveTo(x + j, y + 8); c.lineTo(x + j, y + bh - 8); } c.stroke(); }
      return; }
    RR(c, x, y, bw, bh, 14, dk, OUT, 3);
    var th = Math.min(18, bh * .5);
    RR(c, x, y, bw, th + 6, 12, col, OUT, 3);
    if (w.id === 'candy') { c.fillStyle = col; for (var k = 10; k < bw - 10; k += 24) { c.beginPath(); c.arc(x + k + 6, y + th + 4, 6, 0, Math.PI); c.fill(); } }
    if (w.id === 'forest') { c.fillStyle = '#5fb25e'; for (var m = 6; m < bw - 6; m += 14) { c.beginPath(); c.moveTo(x + m, y + 2); c.lineTo(x + m + 4, y - 6); c.lineTo(x + m + 8, y + 2); c.fill(); } }
    if (w.id === 'space') { for (var n = 16; n < bw - 10; n += 30) E(c, x + n, y + th + 14, 3.5, 3.5, '#ffd15a'); }
    if (w.id === 'kitchen') { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; for (var p = 10; p < bw - 10; p += 18) { c.beginPath(); c.moveTo(x + p, y + th + 8); c.lineTo(x + p + 8, y + bh - 6); c.stroke(); } }
    RR(c, x + 6, y + 3, bw - 12, 5, 3, 'rgba(255,255,255,.5)');
  }

  /* ---------- treats (collectibles) ---------- */
  var ITEMS = [
    { id: 'strawberry', name: 'Strawberries', em: '🍓' }, { id: 'cookie', name: 'Cookies', em: '🍪' }, { id: 'star', name: 'Stars', em: '⭐' },
    { id: 'donut', name: 'Donuts', em: '🍩' }, { id: 'gem', name: 'Gems', em: '💎' }, { id: 'cherry', name: 'Cherries', em: '🍒' }
  ];
  function drawItem(c, id, x, y, s, t) {
    c.save(); c.translate(x, y + Math.sin(t * 3 + x * .01) * s * .08); var k = s / 40; c.scale(k, k); c.lineJoin = 'round';
    E(c, 0, 0, 26, 26, 'rgba(255,255,255,.28)');
    if (id === 'strawberry') { P(c, [-15, -8, 15, -8, 12, 8, 0, 20, -12, 8], '#ff4f6a', OUT, 3); c.beginPath(); c.moveTo(-15, -8); c.quadraticCurveTo(0, -14, 15, -8); c.fillStyle = '#ff4f6a'; c.fill(); P(c, [-10, -10, 0, -18, 10, -10, 0, -6], '#4fbf5a', OUT, 2.5); [[-6, 0], [5, -1], [0, 8], [-4, 12], [6, 7]].forEach(function (d) { E(c, d[0], d[1], 1.6, 2.2, '#ffe7a0'); }); }
    else if (id === 'cookie') { E(c, 0, 0, 16, 16, '#e0a35e', OUT, 3); [[-6, -5], [6, -3], [-1, 7], [7, 7], [-8, 4]].forEach(function (d) { E(c, d[0], d[1], 2.8, 2.4, '#6b3d1c'); }); }
    else if (id === 'star') { c.rotate(Math.sin(t * 2) * .2); star(c, 0, 0, 18, '#ffd84a', OUT, 3); E(c, -5, -4, 2.5, 2.5, OUT); E(c, 5, -4, 2.5, 2.5, OUT); }
    else if (id === 'donut') { E(c, 0, 0, 17, 15, '#e7a861', OUT, 3); E(c, 0, -2, 14, 11, '#ff8fc4'); E(c, 0, -1, 5, 4, null, OUT, 3); c.fillStyle = OUT; E(c, 0, -1, 5, 4, shade('#ff8fc4', .3)); [[-8, -5, '#fff'], [7, -6, '#ffd15a'], [8, 3, '#6cf'], [-7, 4, '#9be38a']].forEach(function (d) { RR(c, d[0], d[1], 4, 2, 1, d[2]); }); }
    else if (id === 'gem') { c.rotate(Math.sin(t * 2) * .15); P(c, [-14, -6, -7, -14, 7, -14, 14, -6, 0, 16], '#58d3ff', OUT, 3); P(c, [-7, -14, -2, -6, 2, -6, 7, -14], '#b9efff'); }
    else if (id === 'cherry') { c.strokeStyle = '#4f9e52'; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 4); c.quadraticCurveTo(-2, -14, 6, -18); c.moveTo(8, 6); c.quadraticCurveTo(6, -8, 6, -18); c.stroke(); E(c, -7, 6, 9, 9, '#e8384f', OUT, 3); E(c, 9, 8, 9, 9, '#e8384f', OUT, 3); E(c, -10, 3, 2.5, 2.5, '#fff'); E(c, 6, 5, 2.5, 2.5, '#fff'); }
    c.restore();
  }
  /* ---------- friendly buddies (obstacles) ---------- */
  var FOES = [
    { id: 'puff', name: 'Sleepy Puffs', em: '☁️' }, { id: 'jelly', name: 'Wobbly Jellies', em: '🍮' },
    { id: 'snail', name: 'Slow Snails', em: '🐌' }, { id: 'ball', name: 'Bouncy Balls', em: '🟠' }
  ];
  function drawFoe(c, id, x, y, s, t, dir) {
    c.save(); c.translate(x, y); var k = s / 50; c.scale(k * (dir || 1), k); c.lineJoin = 'round';
    if (id === 'puff') { var b = Math.sin(t * 2) * 2; E(c, -12, 4 + b, 16, 14, '#fff', OUT, 3); E(c, 12, 4 + b, 16, 14, '#fff', OUT, 3); E(c, 0, -6 + b, 18, 16, '#fff', OUT, 3); E(c, 0, 6 + b, 22, 12, '#fff');
      c.strokeStyle = OUT; c.lineWidth = 2.5; c.beginPath(); c.arc(-7, 0 + b, 3.5, .2, Math.PI - .2); c.moveTo(10.5, b); c.arc(7, b, 3.5, .2, Math.PI - .2); c.stroke(); blush(c, -13, 13, 7 + b); c.fillStyle = OUT; c.font = 'bold 12px sans-serif'; c.fillText('z', 18, -16 + Math.sin(t * 3) * 3); }
    else if (id === 'jelly') { var w = Math.sin(t * 6) * 3; c.beginPath(); c.moveTo(-20 - w, 18); c.quadraticCurveTo(-22 + w, -24, 0, -22); c.quadraticCurveTo(22 - w, -24, 20 + w, 18); c.closePath(); c.fillStyle = 'rgba(120,230,170,.9)'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3; c.stroke(); E(c, -8, -12, 4, 6, 'rgba(255,255,255,.7)'); eyes(c, -7, 7, -2, 4); smile(c, 0, 6, 4); }
    else if (id === 'snail') { E(c, 2, 14, 22, 7, '#ffd79a', OUT, 3); E(c, 16, 0, 7, 12, '#ffd79a', OUT, 3); c.strokeStyle = OUT; c.lineWidth = 2; c.beginPath(); c.moveTo(14, -10); c.lineTo(12, -20); c.moveTo(19, -10); c.lineTo(22, -19); c.stroke(); E(c, 12, -21, 2.5, 2.5, OUT); E(c, 22, -20, 2.5, 2.5, OUT);
      E(c, -4, 0, 16, 16, '#ff9ecb', OUT, 3); c.beginPath(); c.arc(-4, 0, 9, 0, Math.PI * 3.2); c.stroke(); smile(c, 18, 4, 3); }
    else { var sq = Math.abs(Math.sin(t * 5)) * .15; c.scale(1 + sq, 1 - sq); E(c, 0, 0, 20, 20, '#ff9a4a', OUT, 3); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 20, -1.2, 1.2); c.stroke(); eyes(c, -6, 6, -3, 3.5); smile(c, 0, 5, 4); }
    c.restore();
  }
  function drawSpring(c, x, y, s, comp) {
    c.save(); c.translate(x, y); var k = s / 50; c.scale(k, k);
    var h = 18 - (comp || 0) * 10; c.strokeStyle = '#8f9bb8'; c.lineWidth = 4; c.beginPath();
    for (var i = 0; i <= 4; i++) c.lineTo(i % 2 ? 12 : -12, 20 - i * h / 4 * 1.6);
    c.stroke(); RR(c, -22, 20 - h * 1.6 - 8, 44, 10, 5, '#ff5c9a', OUT, 3); RR(c, -18, 18, 36, 8, 4, '#4b3d6b');
    c.restore();
  }
  function drawGoal(c, kind, x, y, s, t, got) {
    c.save(); c.translate(x, y); var k = s / 100; c.scale(k, k); c.lineJoin = 'round';
    if (kind === 'friend') {
      if (!got) { E(c, 0, -10, 46, 46, 'rgba(180,230,255,.35)', 'rgba(255,255,255,.9)', 4); E(c, -18, -30, 9, 6, 'rgba(255,255,255,.8)', null, 0, -.6); }
      var b = Math.sin(t * 4) * 3;
      E(c, 0, 6 + b, 22, 20, '#ffd84a', OUT, 3.5); E(c, 0, -14 + b, 18, 17, '#ffd84a', OUT, 3.5); P(c, [14, -12 + b, 26, -8 + b, 14, -4 + b], '#ff9a4a', OUT, 2.5);
      eyes(c, -2, 9, -18 + b, 3.5); P(c, [-20, 4 + b, -30, -4 + b + Math.sin(t * 9) * 4, -20, 12 + b], '#ffd84a', OUT, 3);
      if (got) for (var i = 0; i < 3; i++) heart(c, -20 + i * 20, -50 - ((t * 40 + i * 20) % 40), 10, '#ff6b98');
      if (!got) { c.fillStyle = '#fff'; c.font = '900 18px Nunito,sans-serif'; c.textAlign = 'center'; c.fillText('Help!', 0, -62 + Math.sin(t * 3) * 3); }
    } else {
      RR(c, -5, -90, 10, 140, 5, '#c9cde0', OUT, 3); E(c, 0, -92, 9, 9, '#ffd15a', OUT, 3);
      var wv = Math.sin(t * 5) * 6;
      c.beginPath(); c.moveTo(5, -84); c.quadraticCurveTo(30, -84 + wv, 58, -76); c.quadraticCurveTo(32, -62 - wv, 5, -46); c.closePath(); c.fillStyle = got ? '#6cc66a' : '#ff5c9a'; c.fill(); c.strokeStyle = OUT; c.lineWidth = 3.5; c.stroke();
      star(c, 26, -68 + wv * .3, 9, '#fff');
      RR(c, -24, 44, 48, 12, 6, '#8f7ab8', OUT, 3);
    }
    c.restore();
  }

  /* ---------- kitchen tools (SVG strings for the menus) ---------- */
  var SVG = {
    run: '<svg viewBox="0 0 120 90"><rect x="14" y="34" width="92" height="44" rx="10" fill="#c9cde0" stroke="#3b2a4d" stroke-width="4"/><rect x="8" y="30" width="104" height="10" rx="5" fill="#e3e6f2" stroke="#3b2a4d" stroke-width="4"/><path d="M22 34 q38 -36 76 0" fill="#f6c27a" stroke="#3b2a4d" stroke-width="4"/><path d="M40 26 q6 -6 12 0 M62 22 q6 -6 12 0" stroke="#c98a3c" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    explore: '<svg viewBox="0 0 120 90"><path d="M18 36 h84 l-6 40 q-2 8 -10 8 h-52 q-8 0 -10 -8z" fill="#ef6f60" stroke="#3b2a4d" stroke-width="4" stroke-linejoin="round"/><rect x="10" y="30" width="100" height="12" rx="6" fill="#ff8f7a" stroke="#3b2a4d" stroke-width="4"/><rect x="2" y="40" width="14" height="8" rx="4" fill="#3b2a4d"/><rect x="104" y="40" width="14" height="8" rx="4" fill="#3b2a4d"/><path d="M40 22 q4 -10 0 -18 M60 22 q4 -10 0 -18 M80 22 q4 -10 0 -18" stroke="#b9c2d8" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    catch: '<svg viewBox="0 0 120 90"><path d="M8 34 h104 q-4 50 -52 50 q-48 0 -52 -50z" fill="#8ad8ff" stroke="#3b2a4d" stroke-width="4" stroke-linejoin="round"/><path d="M20 44 q40 14 80 0" stroke="#fff" stroke-width="5" fill="none" opacity=".7" stroke-linecap="round"/><circle cx="44" cy="18" r="8" fill="#ff4f6a" stroke="#3b2a4d" stroke-width="3"/><circle cx="74" cy="10" r="7" fill="#ffd84a" stroke="#3b2a4d" stroke-width="3"/></svg>',
    maze: '<svg viewBox="0 0 120 90"><rect x="10" y="20" width="100" height="56" rx="16" fill="#f6c27a" stroke="#3b2a4d" stroke-width="4"/><g stroke="#c98a3c" stroke-width="4"><path d="M30 26 v44 M50 26 v44 M70 26 v44 M90 26 v44 M16 38 h88 M16 52 h88 M16 64 h88"/></g><circle cx="88" cy="16" r="10" fill="#fff" stroke="#3b2a4d" stroke-width="3"/><circle cx="88" cy="16" r="5" fill="#ff6b98"/></svg>',
    fly: '<svg viewBox="0 0 120 90"><path d="M22 46 h76 l-6 34 h-64z" fill="#fff" stroke="#3b2a4d" stroke-width="4" stroke-linejoin="round"/><path d="M28 52 v24 M40 52 v26 M52 52 v26 M64 52 v26 M76 52 v26 M88 52 v24" stroke="#d9dbe8" stroke-width="3"/><path d="M18 48 q-4 -30 22 -30 q10 -16 28 -8 q20 -10 30 8 q22 0 18 30z" fill="#ffe3a8" stroke="#3b2a4d" stroke-width="4" stroke-linejoin="round"/><path d="M40 30 q6 -4 12 0 M64 26 q6 -4 12 0" stroke="#e0a35e" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    whisk: '<svg viewBox="0 0 60 60"><rect x="26" y="34" width="8" height="24" rx="4" fill="#ff8fbd" stroke="#3b2a4d" stroke-width="3"/><path d="M30 36 C10 30 14 2 30 2 C46 2 50 30 30 36z M30 36 C20 28 22 4 30 2 C38 4 40 28 30 36z" fill="none" stroke="#9aa4c8" stroke-width="3"/></svg>',
    pin: '<svg viewBox="0 0 60 60"><g transform="rotate(-30 30 30)"><rect x="12" y="20" width="36" height="20" rx="8" fill="#f2c27a" stroke="#3b2a4d" stroke-width="3"/><rect x="0" y="26" width="13" height="8" rx="4" fill="#c98a3c" stroke="#3b2a4d" stroke-width="3"/><rect x="47" y="26" width="13" height="8" rx="4" fill="#c98a3c" stroke="#3b2a4d" stroke-width="3"/></g></svg>',
    spoon: '<svg viewBox="0 0 60 60"><g transform="rotate(35 30 30)"><ellipse cx="30" cy="14" rx="11" ry="13" fill="#e9a873" stroke="#3b2a4d" stroke-width="3"/><rect x="27" y="24" width="6" height="34" rx="3" fill="#e9a873" stroke="#3b2a4d" stroke-width="3"/></g></svg>',
    oven: '<svg viewBox="0 0 120 120"><rect x="10" y="14" width="100" height="98" rx="16" fill="#fff4e4" stroke="#3b2a4d" stroke-width="5"/><rect x="10" y="14" width="100" height="24" rx="14" fill="#ff9e7a" stroke="#3b2a4d" stroke-width="5"/><circle cx="32" cy="26" r="6" fill="#fff" stroke="#3b2a4d" stroke-width="3"/><circle cx="52" cy="26" r="6" fill="#fff" stroke="#3b2a4d" stroke-width="3"/><rect x="74" y="21" width="26" height="10" rx="5" fill="#3b2a4d"/><rect class="ovwin" x="22" y="48" width="76" height="52" rx="12" fill="#5a3b2e" stroke="#3b2a4d" stroke-width="4"/><rect x="30" y="44" width="60" height="6" rx="3" fill="#c9cde0" stroke="#3b2a4d" stroke-width="3"/></svg>',
    bowl: '<svg viewBox="0 0 120 80"><path d="M6 24 h108 q-4 52 -54 52 q-50 0 -54 -52z" fill="#ffd6ea" stroke="#3b2a4d" stroke-width="4" stroke-linejoin="round"/><path d="M16 34 q44 16 88 0" stroke="#fff" stroke-width="5" fill="none" opacity=".8" stroke-linecap="round"/></svg>',
    shelf: '<svg viewBox="0 0 120 24"><rect x="2" y="4" width="116" height="12" rx="6" fill="#c98a3c" stroke="#3b2a4d" stroke-width="3"/></svg>'
  };

  window.BK_ART = { HEROES: HEROES, COLORS: COLORS, ACCS: ACCS, WORLDS: WORLDS, ITEMS: ITEMS, FOES: FOES, SVG: SVG,
    drawHero: drawHero, drawSky: drawSky, drawFloor: drawFloor, drawBlock: drawBlock, drawItem: drawItem, drawFoe: drawFoe,
    drawSpring: drawSpring, drawGoal: drawGoal, star: star, heart: heart, E: E, RR: RR, shade: shade, rnd: rnd };
})();
