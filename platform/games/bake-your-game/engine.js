/* Bake Your Game: the five game "pans" (styles), default layouts and the play engine.
   (c) KHM Family Co, LLC. Canvas only, no network. */
(function () {
  'use strict';
  var A = window.BK_ART, AU = window.BK_AUDIO;
  var STYLES = [
    { id: 'run', pan: 'Loaf Pan', name: 'Hop & Run', desc: 'Run, hop and bounce across the land.', W: 3200, H: 600, view: 'side' },
    { id: 'explore', pan: 'Soup Pot', name: 'Explore', desc: 'Wander a big world and find things.', W: 1800, H: 1200, view: 'top' },
    { id: 'catch', pan: 'Mixing Bowl', name: 'Catch', desc: 'Catch the treats as they fall.', W: 1000, H: 700, view: 'fixed' },
    { id: 'maze', pan: 'Waffle Iron', name: 'Maze', desc: 'Find your way through a gentle maze.', W: 1100, H: 760, view: 'top' },
    { id: 'fly', pan: 'Souffl\u00e9 Dish', name: 'Float & Fly', desc: 'Float up and down through the sky.', W: 3600, H: 600, view: 'side' }
  ];
  var SI = {}; STYLES.forEach(function (s, i) { SI[s.id] = s; s.index = i; });
  var GOALS = [
    { id: 'collect', name: 'Collect treats', em: '🧺' }, { id: 'flag', name: 'Reach the flag', em: '🚩' }, { id: 'friend', name: 'Rescue a friend', em: '🐥' }
  ];
  var DIFFS = [{ id: 0, name: 'Warm', em: '🌤️', note: 'Gentle and easy' }, { id: 1, name: 'Cozy', em: '🔥', note: 'A little trickier' }, { id: 2, name: 'Toasty', em: '🌶️', note: 'For brave bakers' }];

  /* ---------- default layouts ---------- */
  function layout(style, seed) {
    var r = A.rnd((seed | 0) % 2147483646 + 1), o = [], i, k, x, y, S = SI[style];
    function free(x, y, m) { return !o.some(function (q) { return q.t === 'p' && x > q.x - m && x < q.x + q.w + m && y > q.y - m && y < q.y + q.h + m; }); }
    function add(t, x, y, w, h) { var q = { t: t, x: Math.round(x), y: Math.round(y) }; if (w) { q.w = Math.round(w); q.h = Math.round(h); } o.push(q); }
    if (style === 'run') {
      add('h', 120, 520); x = 0;
      while (x < S.W) { var len = 420 + r() * 380; if (x + len > S.W - 40) len = S.W - x; add('p', x, 520, len, 80); x += len + (x + len >= S.W ? 0 : 90 + r() * 50); }
      for (i = 0; i < 7; i++) { x = 420 + i * 380 + r() * 80; y = 300 + r() * 120; add('p', x, y, 140 + r() * 60, 36); add('c', x + 40, y - 40); add('c', x + 100, y - 40); }
      for (i = 0; i < 6; i++) add('c', 300 + i * 470 + r() * 60, 470);
      var grounds = o.filter(function (q) { return q.t === 'p' && q.w > 300; });
      for (i = 0; i < 5; i++) { x = 700 + i * 500 + r() * 120; var gp = grounds.filter(function (q) { return x > q.x + 90 && x < q.x + q.w - 90; })[0]; if (gp) add('o', x, 494); }
      add('s', 1500, 520); add('s', 2550, 520);
      add('g', S.W - 160, 520);
    } else if (style === 'fly') {
      add('h', 150, 300);
      for (i = 0; i < 9; i++) { x = 600 + i * 330 + r() * 60; y = 80 + r() * 400; add('p', x, y, 90 + r() * 80, 40); }
      for (i = 0; i < 9; i++) { var bx = 450 + i * 340, by = 140 + r() * 320; for (k = 0; k < 3; k++) if (free(bx + k * 50, by + Math.sin(k) * 30, 30)) add('c', bx + k * 50, by + Math.sin(k) * 30); }
      for (i = 0; i < 7; i++) { x = 800 + i * 380 + r() * 80; y = 100 + r() * 400; if (free(x, y, 40)) add('o', x, y); }
      add('g', S.W - 200, 300);
    } else if (style === 'explore') {
      add('h', 150, 150); add('g', S.W - 160, S.H - 160);
      var keep = [[150, 150], [S.W - 160, S.H - 160]];
      for (i = 0; i < 40 && o.filter(function (q) { return q.t === 'p'; }).length < 14; i++) { var w = 90 + r() * 180, h = 60 + r() * 120, px = 220 + r() * (S.W - 480), py = 220 + r() * (S.H - 460);
        if (keep.some(function (k) { return k[0] > px - 110 && k[0] < px + w + 110 && k[1] > py - 110 && k[1] < py + h + 110; })) continue;
        if (!free(px + w / 2, py + h / 2, Math.max(w, h) / 2 + 40)) continue;
        add('p', px, py, w, h); }
      for (i = 0, k = 0; i < 200 && k < 16; i++) { x = 120 + r() * (S.W - 240); y = 120 + r() * (S.H - 240); if (free(x, y, 50)) { add('c', x, y); k++; } }
      for (i = 0, k = 0; i < 200 && k < 6; i++) { x = 400 + r() * (S.W - 600); y = 300 + r() * (S.H - 500); if (free(x, y, 130)) { add('o', x, y); k++; } }
    } else if (style === 'maze') {
      var C = 8, R = 5, cw = S.W / C, ch = S.H / R, T = 22, vis = [], walls = { h: {}, v: {} }, stack = [[0, 0]];
      for (i = 0; i < C * R; i++) vis[i] = 0; vis[0] = 1;
      for (x = 0; x < C; x++) for (y = 0; y < R; y++) { walls.v[x + ',' + y] = 1; walls.h[x + ',' + y] = 1; }
      while (stack.length) {
        var cur = stack[stack.length - 1], nb = [];
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var nx = cur[0] + d[0], ny = cur[1] + d[1]; if (nx >= 0 && ny >= 0 && nx < C && ny < R && !vis[ny * C + nx]) nb.push([nx, ny, d]); });
        if (!nb.length) { stack.pop(); continue; }
        var n = nb[Math.floor(r() * nb.length)]; vis[n[1] * C + n[0]] = 1;
        if (n[2][0] === 1) walls.v[cur[0] + ',' + cur[1]] = 0; if (n[2][0] === -1) walls.v[n[0] + ',' + n[1]] = 0;
        if (n[2][1] === 1) walls.h[cur[0] + ',' + cur[1]] = 0; if (n[2][1] === -1) walls.h[n[0] + ',' + n[1]] = 0;
        stack.push([n[0], n[1]]);
      }
      /* open a few extra gaps so it stays gentle */
      for (i = 0; i < 6; i++) { var gx = Math.floor(r() * (C - 1)), gy = Math.floor(r() * R); walls.v[gx + ',' + gy] = 0; }
      for (x = 0; x < C; x++) for (y = 0; y < R; y++) {
        if (walls.v[x + ',' + y] && x < C - 1) add('p', (x + 1) * cw - T / 2, y * ch - T / 2, T, ch + T);
        if (walls.h[x + ',' + y] && y < R - 1) add('p', x * cw - T / 2, (y + 1) * ch - T / 2, cw + T, T);
      }
      add('h', cw / 2, ch / 2); add('g', S.W - cw / 2, S.H - ch / 2);
      var cells = []; for (x = 0; x < C; x++) for (y = 0; y < R; y++) if (x + y > 0 && !(x === C - 1 && y === R - 1)) cells.push([x, y]);
      for (i = cells.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp; }
      cells.slice(0, 12).forEach(function (q) { add('c', (q[0] + .5) * cw, (q[1] + .5) * ch); });
      cells.slice(12, 16).forEach(function (q) { add('o', (q[0] + .5) * cw + 20, (q[1] + .5) * ch); });
    } else if (style === 'catch') {
      add('h', 500, 640);
      for (i = 0; i < 18; i++) add('c', 80 + r() * 840, 40 + i * 32);
      for (i = 0; i < 5; i++) add('o', 80 + r() * 840, 120 + i * 100 + r() * 30);
      add('g', 500, 40);
    }
    return o;
  }

  /* palette for the rolling-pin editor */
  function palette(style, goal) {
    var p = [{ t: 'p', name: style === 'fly' ? 'Cloud' : style === 'run' ? 'Platform' : 'Wall', w: style === 'maze' ? 120 : style === 'catch' ? 0 : 160, h: style === 'maze' ? 22 : style === 'explore' ? 90 : 36 },
      { t: 'c', name: 'Treat' }, { t: 'o', name: 'Buddy' }];
    if (style === 'catch') p.shift();
    if (style === 'run') p.push({ t: 's', name: 'Spring' });
    if (goal !== 'collect') p.push({ t: 'g', name: goal === 'friend' ? 'Friend' : 'Flag' });
    p.push({ t: 'h', name: 'Start' });
    return p;
  }

  /* ---------- the play engine ---------- */
  function Game(canvas, rec, hooks) {
    this.cv = canvas; this.c = canvas.getContext('2d'); this.rec = rec; this.hooks = hooks || {};
    this.S = SI[rec.style]; this.world = A.WORLDS.filter(function (w) { return w.id === rec.world; })[0] || A.WORLDS[0];
    this.input = { left: 0, right: 0, up: 0, down: 0, jump: 0, ptr: null };
    this.t = 0; this.parts = []; this.texts = []; this.shake = 0; this.done = false; this.bumps = 0; this.got = 0; this.banner = 2.6;
    this.diff = rec.diff | 0; var self = this;
    var objs = (rec.objs && rec.objs.length ? rec.objs : layout(rec.style, rec.seed)).map(function (q) { var z = {}; for (var k in q) z[k] = q[k]; return z; });
    this.plats = objs.filter(function (q) { return q.t === 'p'; });
    this.items = objs.filter(function (q) { return q.t === 'c'; });
    this.foes = objs.filter(function (q) { return q.t === 'o'; });
    this.springs = objs.filter(function (q) { return q.t === 's'; });
    var g = objs.filter(function (q) { return q.t === 'g'; })[0], h = objs.filter(function (q) { return q.t === 'h'; })[0];
    var S = this.S;
    this.start = h ? { x: h.x, y: h.y } : { x: S.id === 'catch' ? 500 : 140, y: S.id === 'run' ? 520 : S.id === 'catch' ? 640 : 150 };
    this.goalKind = rec.goal || 'collect';
    this.goal = g ? { x: g.x, y: g.y } : { x: S.W - 160, y: S.id === 'run' ? 520 : S.H / 2 };
    var n = this.items.length, ratio = [.6, .75, .9][this.diff];
    this.target = this.goalKind === 'collect' ? (S.id === 'catch' ? [8, 12, 16][this.diff] : Math.max(1, Math.ceil(n * ratio))) : 0;
    if (this.goalKind === 'collect' && S.id !== 'catch' && n === 0) this.goalKind = 'flag';
    this.goalShown = this.goalKind !== 'collect' && S.id !== 'catch';
    this.foes.forEach(function (f, i) { f.ox = f.x; f.oy = f.y; f.ph = i * 1.7; f.dir = 1; });
    this.items.forEach(function (it) { it.ox = it.x; it.oy = it.y; });
    this.hero = { x: this.start.x, y: this.start.y, vx: 0, vy: 0, on: false, sq: 0, dir: 1, inv: 0, ph: 0, safe: { x: this.start.x, y: this.start.y }, coyote: 0, buf: 0 };
    if (S.id === 'catch') this.setupCatch();
    this.cam = { x: 0, y: 0 }; this.resize(); this.snapCam();
    this.blinkT = 2; this.blink = false;
    this.bindPointer();
    this.last = performance.now();
    this.raf = requestAnimationFrame(function loop(now) { if (self.stopped) return; var dt = Math.min(.033, (now - self.last) / 1000); self.last = now; if (!self.paused) self.step(dt); self.draw(); self.raf = requestAnimationFrame(loop); });
  }
  var G = Game.prototype;
  G.stop = function () { this.stopped = true; cancelAnimationFrame(this.raf); this.unbind && this.unbind(); };
  G.resize = function () {
    var cv = this.cv, dpr = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect();
    cv.width = Math.max(10, Math.round(r.width * dpr)); cv.height = Math.max(10, Math.round(r.height * dpr)); this.dpr = dpr;
    var S = this.S, W = cv.width, H = cv.height;
    if (S.id === 'run' || S.id === 'fly') this.sc = Math.min(H / S.H, W / 400);
    else if (S.id === 'explore') this.sc = Math.min(W, H) / 640;
    else if (S.id === 'maze') this.sc = Math.max(Math.min(W / S.W, H / S.H), Math.min(W / 560, H / S.H));
    else this.sc = Math.min(W / 600, H / 700, Math.max(W / S.W, H / 900));
    this.vw = W / this.sc; this.vh = H / this.sc;
    /* catch: squeeze the drop lanes into what fits on screen (phones in portrait) */
    if (S.id === 'catch') { this.catchK = Math.min(1, (this.vw - 100) / 880); }
  };
  G.snapCam = function () { this.camTarget(); this.cam.x = this.ct.x; this.cam.y = this.ct.y; };
  G.camTarget = function () {
    var S = this.S, h = this.hero, x = 0, y = 0;
    if (S.view === 'side') { x = Math.max(0, Math.min(S.W - this.vw, h.x - this.vw * .38)); y = S.H - this.vh; }
    else if (S.view === 'top') { var m = S.id === 'maze' ? 10 : 40; x = Math.max(-m, Math.min(S.W - this.vw + m, h.x - this.vw / 2)); y = Math.max(-m, Math.min(S.H - this.vh + m, h.y - this.vh / 2)); if (this.vw > S.W) x = (S.W - this.vw) / 2; if (this.vh > S.H) y = (S.H - this.vh) / 2; }
    else { x = (S.W - this.vw) / 2; y = 770 - this.vh; }
    this.ct = { x: x, y: y };
  };
  G.bindPointer = function () {
    var self = this, cv = this.cv;
    function pos(e) { var r = cv.getBoundingClientRect(); return { sx: (e.clientX - r.left) * self.dpr, sy: (e.clientY - r.top) * self.dpr }; }
    function down(e) { var p = pos(e); self.input.ptr = { sx: p.sx, sy: p.sy, ox: p.sx, oy: p.sy }; AU.unlock(); }
    function move(e) { if (!self.input.ptr) return; var p = pos(e); self.input.ptr.sx = p.sx; self.input.ptr.sy = p.sy; }
    function up() { self.input.ptr = null; }
    cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    function kd(e) { self.key(e.key, 1, e); } function ku(e) { self.key(e.key, 0, e); }
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    var rs = function () { self.resize(); }; window.addEventListener('resize', rs);
    this.unbind = function () { cv.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('resize', rs); };
  };
  G.key = function (k, v, e) {
    var m = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ' ': 'jump' }[k];
    if (!m) return; if (e && e.preventDefault) e.preventDefault();
    if (m === 'up' && this.S.id === 'run') m = 'jump';
    if (m === 'jump' && v && !this.input.jump) this.hero.buf = .14;
    this.input[m] = v;
  };
  G.pressJump = function (v) { if (v && !this.input.jump) this.hero.buf = .14; this.input.jump = v; };
  G.toWorld = function (sx, sy) { return { x: sx / this.sc + this.cam.x, y: sy / this.sc + this.cam.y }; };

  /* ---------- effects ---------- */
  G.burst = function (x, y, n, cols, sp, kind) { for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, v = (sp || 200) * (.4 + Math.random() * .8); this.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: .6 + Math.random() * .5, max: 1.1, col: cols[i % cols.length], s: 4 + Math.random() * 6, kind: kind || 'dot', rot: Math.random() * 6 }); } };
  G.float = function (x, y, txt, col) { this.texts.push({ x: x, y: y, txt: txt, col: col || '#fff', life: 1 }); };

  /* ---------- update ---------- */
  G.step = function (dt) {
    this.t += dt; if (this.banner > 0) this.banner -= dt;
    var h = this.hero; if (h.inv > 0) h.inv -= dt; h.sq *= Math.pow(.0005, dt);
    this.blinkT -= dt; if (this.blinkT < 0) { this.blink = !this.blink; this.blinkT = this.blink ? .12 : 2 + Math.random() * 2; }
    if (!this.done) this['up_' + this.S.id](dt);
    else { this.doneT += dt; if (this.doneT > .3 && Math.random() < .5) this.burst(h.x + (Math.random() - .5) * 300, h.y - 300, 2, ['#ff7eb6', '#ffd15a', '#7fd3e6', '#8e6fe8', '#6cc66a'], 120, 'conf'); if (this.doneT > 1.8 && !this.reported) { this.reported = true; if (this.hooks.onFinish) this.hooks.onFinish(this.result()); } }
    for (var i = this.parts.length - 1; i >= 0; i--) { var p = this.parts[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.kind === 'conf' ? 160 : 420) * dt; p.vx *= .98; p.rot += dt * 6; if (p.life <= 0) this.parts.splice(i, 1); }
    for (i = this.texts.length - 1; i >= 0; i--) { var q = this.texts[i]; q.life -= dt; q.y -= 50 * dt; if (q.life <= 0) this.texts.splice(i, 1); }
    this.shake *= Math.pow(.002, dt);
    this.camTarget(); var lerp = 1 - Math.pow(.0008, dt); this.cam.x += (this.ct.x - this.cam.x) * lerp; this.cam.y += (this.ct.y - this.cam.y) * lerp;
  };
  G.result = function () { var d = this.diff, b = this.bumps, st = b <= [3, 2, 1][d] ? 3 : b <= [7, 5, 3][d] ? 2 : 1; return { stars: st, bumps: b, got: this.got }; };
  G.collectCheck = function (rad) {
    var h = this.hero, self = this, hy = this.S.id === 'run' ? h.y - 32 : h.y;
    this.items.forEach(function (it) {
      if (it.gone) return; var dx = it.x - h.x, dy = it.y - hy;
      if (dx * dx + dy * dy < rad * rad) { it.gone = true; self.got++; AU.sfx('collect'); self.burst(it.x, it.y, 12, ['#ffd15a', '#fff', '#ff7eb6'], 220, 'star'); self.float(it.x, it.y - 20, '+1', '#ffd15a');
        if (self.goalKind === 'collect' && self.got >= self.target) self.win(); }
    });
  };
  G.bump = function (fx, fy) {
    var h = this.hero; if (h.inv > 0 || this.done) return;
    this.bumps++; h.inv = 1.3; this.shake = 10; AU.sfx('bump');
    var dx = h.x - fx, dy = h.y - fy, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (this.S.id === 'run') { h.vx = (dx >= 0 ? 1 : -1) * 380; h.vy = -520; h.on = false; }
    else { h.kx = dx / d * 420; h.ky = dy / d * 420; }
    this.burst(h.x, h.y - 20, 8, ['#fff', '#cfe3ff'], 160); this.float(h.x, h.y - 70, 'Boing!', '#fff');
  };
  G.win = function () {
    if (this.done) return; this.done = true; this.doneT = 0; AU.sfx('win');
    var h = this.hero; this.burst(h.x, h.y - 30, 40, ['#ff7eb6', '#ffd15a', '#7fd3e6', '#8e6fe8', '#6cc66a'], 420, 'conf');
    this.goalGot = true; this.float(h.x, h.y - 90, this.goalKind === 'friend' ? 'Friend saved!' : 'You did it!', '#fff');
  };
  G.goalCheck = function (rx, ry) {
    if (!this.goalShown || this.done) return; var h = this.hero, g = this.goal;
    var gy = this.S.id === 'run' ? g.y - 40 : g.y, hy = this.S.id === 'run' ? h.y - 32 : h.y;
    if (Math.abs(h.x - g.x) < rx && Math.abs(hy - gy) < ry) { if (this.goalKind === 'friend') AU.sfx('pop'); this.win(); }
  };
  G.foeMove = function (f, dt, i) {
    var sp = [.5, .75, 1][this.diff], id = this.S.id;
    f.ph += dt * sp;
    if (id === 'run') { f.x = f.ox + Math.sin(f.ph) * 70; f.dir = Math.cos(f.ph) >= 0 ? 1 : -1; }
    else if (id === 'fly') { f.y = f.oy + Math.sin(f.ph * 1.4) * 50; }
    else if (id === 'explore') { f.x = f.ox + Math.cos(f.ph) * 80; f.y = f.oy + Math.sin(f.ph * 2) * 40; f.dir = -Math.sin(f.ph) >= 0 ? 1 : -1; }
    else if (id === 'maze') { f.x = f.ox + Math.sin(f.ph * .8) * 8; }
  };
  G.solid = function (x, y, w, h) { /* returns first platform overlapping box (x,y = top-left) */
    for (var i = 0; i < this.plats.length; i++) { var p = this.plats[i]; if (x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y) return p; } return null;
  };
  G.up_run = function (dt) {
    var h = this.hero, I = this.input, self = this, W = 40, H = 62;
    var dir = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    var acc = h.on ? 2600 : 1700; h.vx += dir * acc * dt; if (!dir) h.vx *= Math.pow(h.on ? .0004 : .05, dt);
    h.vx = Math.max(-330, Math.min(330, h.vx)); if (dir) h.dir = dir;
    h.coyote = h.on ? .1 : h.coyote - dt; h.buf -= dt;
    if (h.buf > 0 && h.coyote > 0) { h.vy = -880; h.on = false; h.coyote = 0; h.buf = 0; h.sq = -.5; AU.sfx('jump'); this.burst(h.x, h.y, 6, ['#fff'], 90); }
    if (!I.jump && h.vy < -300) h.vy += 2600 * dt;
    h.vy += 2300 * dt; if (h.vy > 1200) h.vy = 1200;
    /* x */
    h.x += h.vx * dt; var p = this.solid(h.x - W / 2, h.y - H, W, H - 2);
    if (p) { if (h.vx > 0) h.x = p.x - W / 2 - .01; else if (h.vx < 0) h.x = p.x + p.w + W / 2 + .01; h.vx = 0; }
    h.x = Math.max(W / 2, Math.min(this.S.W - W / 2, h.x));
    /* y */
    var wasOn = h.on, vy0 = h.vy; h.y += h.vy * dt; h.on = false; p = this.solid(h.x - W / 2, h.y - H, W, H);
    if (p) { if (h.vy > 0) { h.y = p.y; h.on = true; if (!wasOn && vy0 > 400) { h.sq = Math.min(.6, vy0 / 1600); this.burst(h.x, h.y, 5, ['#fff', '#eee'], 80); } h.vy = 0; h.safe = { x: h.x, y: h.y }; } else { h.y = p.y + p.h + H; h.vy = 0; } }
    this.springs.forEach(function (s) { if (Math.abs(h.x - s.x) < 34 && h.y > s.y - 34 && h.y <= s.y + 4 && vy0 >= 0) { h.vy = -1320; h.on = false; s.comp = 1; h.sq = -.6; AU.sfx('boing'); self.burst(s.x, s.y - 20, 8, ['#ff9ecb', '#fff'], 160); } if (s.comp) s.comp = Math.max(0, s.comp - dt * 4); });
    if (h.on && Math.abs(h.vx) > 40) { h.ph += dt * Math.abs(h.vx) / 22; if (Math.random() < dt * 8) this.parts.push({ x: h.x - h.dir * 14, y: h.y - 4, vx: -h.dir * 40, vy: -40, life: .4, max: .4, col: 'rgba(255,255,255,.8)', s: 6, kind: 'dot', rot: 0 }); }
    if (h.y > this.S.H + 160) { this.bumps++; AU.sfx('boing'); h.x = h.safe.x; h.y = h.safe.y - 4; h.vx = 0; h.vy = -300; h.inv = 1.2; this.float(h.x, h.y - 80, 'Hop back!', '#fff'); }
    this.foes.forEach(function (f, i) { self.foeMove(f, dt, i); if (Math.abs(f.x - h.x) < 42 && Math.abs(f.y - (h.y - 30)) < 50) {
      if (h.vy > 150 && h.y - 30 < f.y - 10) { h.vy = -720; h.sq = -.4; AU.sfx('boing'); self.burst(f.x, f.y - 20, 8, ['#fff', '#ffd15a'], 150); self.float(f.x, f.y - 50, 'Boing!', '#fff'); f.squish = .4; }
      else self.bump(f.x, f.y); } if (f.squish) f.squish = Math.max(0, f.squish - dt); });
    this.collectCheck(46); this.goalCheck(50, 80);
  };
  G.up_fly = function (dt) {
    var h = this.hero, I = this.input, self = this, sp = [120, 150, 185][this.diff];
    h.x += sp * dt; h.dir = 1; h.ph += dt * 10;
    var ty = null;
    if (I.ptr) { ty = this.toWorld(I.ptr.sx, I.ptr.sy).y; }
    if (ty != null) h.vy += (ty - h.y) * 10 * dt - h.vy * 4 * dt;
    else h.vy += ((I.down ? 1 : 0) - (I.up ? 1 : 0)) * 1600 * dt - h.vy * 3 * dt + Math.sin(this.t * 2) * 20 * dt;
    if (h.kx) { h.x += h.kx * dt * .3; h.kx *= Math.pow(.01, dt); if (Math.abs(h.kx) < 5) h.kx = 0; }
    if (h.ky) { h.vy += h.ky * dt * 6; h.ky *= Math.pow(.01, dt); if (Math.abs(h.ky) < 5) h.ky = 0; }
    h.vy = Math.max(-520, Math.min(520, h.vy)); h.y += h.vy * dt; h.y = Math.max(40, Math.min(this.S.H - 40, h.y));
    var p = this.solid(h.x - 22, h.y - 24, 44, 48);
    if (p) { var up = h.y - (p.y - 24), dn = (p.y + p.h + 24) - h.y; if (up < dn) h.y = p.y - 24; else h.y = p.y + p.h + 24; h.vy *= -.3; if (!h.inv) { h.inv = .25; AU.sfx('boing'); this.burst(h.x + 20, h.y, 4, ['#fff'], 80); } }
    if (Math.random() < dt * 20) this.parts.push({ x: h.x - 26, y: h.y + 10, vx: -60, vy: 10, life: .5, max: .5, col: ['#ffd15a', '#ff9ecb', '#fff'][(Math.random() * 3) | 0], s: 5, kind: 'star', rot: 0 });
    this.foes.forEach(function (f, i) { self.foeMove(f, dt, i); var dx = f.x - h.x, dy = f.y - h.y; if (dx * dx + dy * dy < 44 * 44) self.bump(f.x, f.y); });
    this.collectCheck(44);
    if (this.goalShown) { if (h.x > this.goal.x - 30 && !this.done) { if (this.goalKind === 'friend') AU.sfx('pop'); this.win(); } }
    else if (h.x > this.S.W - 120 && !this.done) {
      h.x = this.start.x; this.items.forEach(function (it) { it.gone = false; }); this.snapCam(); this.float(h.x + 120, h.y - 60, 'One more lap!', '#fff'); AU.sfx('step');
    }
  };
  G.topMove = function (dt, sp, R) {
    var h = this.hero, I = this.input, dx = (I.right ? 1 : 0) - (I.left ? 1 : 0), dy = (I.down ? 1 : 0) - (I.up ? 1 : 0);
    if (I.ptr) { var jx = (I.ptr.sx - I.ptr.ox) / this.dpr, jy = (I.ptr.sy - I.ptr.oy) / this.dpr, jl = Math.sqrt(jx * jx + jy * jy); if (jl > 6) { var m = Math.min(1, jl / 50); dx = jx / jl * m; dy = jy / jl * m; } }
    var l = Math.sqrt(dx * dx + dy * dy); if (l > 1) { dx /= l; dy /= l; }
    var tvx = dx * sp, tvy = dy * sp, k = 1 - Math.pow(.0005, dt);
    h.vx += (tvx - h.vx) * k; h.vy += (tvy - h.vy) * k;
    if (h.kx || h.ky) { h.vx += (h.kx || 0); h.vy += (h.ky || 0); h.kx = 0; h.ky = 0; }
    if (Math.abs(h.vx) > 10) h.dir = h.vx > 0 ? 1 : -1;
    var sp2 = Math.sqrt(h.vx * h.vx + h.vy * h.vy); if (sp2 > 30) h.ph += dt * sp2 / 20; else h.ph *= .9;
    h.x += h.vx * dt; var p = this.solid(h.x - R, h.y - R, R * 2, R * 2); if (p) { h.x = h.vx > 0 ? p.x - R - .01 : p.x + p.w + R + .01; h.vx = 0; }
    h.y += h.vy * dt; p = this.solid(h.x - R, h.y - R, R * 2, R * 2); if (p) { h.y = h.vy > 0 ? p.y - R - .01 : p.y + p.h + R + .01; h.vy = 0; }
    h.x = Math.max(R, Math.min(this.S.W - R, h.x)); h.y = Math.max(R, Math.min(this.S.H - R, h.y));
    if (sp2 > 60 && Math.random() < dt * 10) this.parts.push({ x: h.x, y: h.y + R, vx: -h.vx * .1, vy: -20, life: .4, max: .4, col: 'rgba(255,255,255,.7)', s: 5, kind: 'dot', rot: 0 });
  };
  G.up_explore = function (dt) {
    var self = this, h = this.hero; this.topMove(dt, 270, 22);
    this.foes.forEach(function (f, i) { self.foeMove(f, dt, i); var dx = f.x - h.x, dy = f.y - h.y; if (dx * dx + dy * dy < 46 * 46) self.bump(f.x, f.y); });
    this.collectCheck(42); this.goalCheck(46, 46);
  };
  G.up_maze = function (dt) {
    var self = this, h = this.hero; this.topMove(dt, 230, 20);
    this.foes.forEach(function (f, i) { self.foeMove(f, dt, i); var dx = f.x - h.x, dy = f.y - h.y; if (dx * dx + dy * dy < 40 * 40) self.bump(f.x, f.y); });
    this.collectCheck(40); this.goalCheck(44, 44);
  };
  G.setupCatch = function () {
    var seq = this.items.map(function (it) { return { k: 'c', x: it.x, o: it.y }; }).concat(this.foes.map(function (f) { return { k: 'o', x: f.x, o: f.y }; }));
    seq.sort(function (a, b) { return a.o - b.o; });
    if (!seq.length) seq = [{ k: 'c', x: 500, o: 0 }];
    this.seq = seq; this.si = 0; this.fall = []; this.dropT = 1.2; this.hero.y = 640; this.goalDrop = null;
    this.goalAt = Math.ceil([8, 12, 16][this.diff] * .6);
  };
  G.lane = function (x) { return 500 + (x - 500) * (this.catchK || 1); };
  G.up_catch = function (dt) {
    var h = this.hero, I = this.input, self = this, vsp = [170, 215, 260][this.diff];
    var tx = null; if (I.ptr) tx = this.toWorld(I.ptr.sx, I.ptr.sy).x;
    if (tx != null) h.vx = (tx - h.x) * 12; else h.vx = ((I.right ? 1 : 0) - (I.left ? 1 : 0)) * 560;
    h.vx = Math.max(-900, Math.min(900, h.vx)); h.x += h.vx * dt; var lim = 450 * (this.catchK || 1); h.x = Math.max(500 - lim, Math.min(500 + lim, h.x)); if (Math.abs(h.vx) > 20) { h.dir = h.vx > 0 ? 1 : -1; h.ph += dt * 12; }
    this.dropT -= dt;
    if (this.dropT <= 0) { var s = this.seq[this.si % this.seq.length]; this.si++; this.fall.push({ k: s.k, x: this.lane(s.x), y: this.cam.y - 50, r: Math.random() * 6 }); this.dropT = [1.15, .95, .8][this.diff]; }
    if (this.goalKind !== 'collect' && !this.goalDrop && this.got >= this.goalAt) { this.goalDrop = { x: this.lane(this.goal.x), y: this.cam.y - 90 }; this.float(500, 200, this.goalKind === 'friend' ? 'Here comes your friend!' : 'Here comes the flag!', '#fff'); AU.sfx('step'); }
    var by = h.y - 78;
    for (var i = this.fall.length - 1; i >= 0; i--) { var f = this.fall[i]; f.y += vsp * dt; f.r += dt * 2;
      if (Math.abs(f.x - h.x) < 58 && f.y > by - 26 && f.y < by + 20) {
        this.fall.splice(i, 1);
        if (f.k === 'c') { this.got++; AU.sfx('collect'); this.burst(f.x, by, 12, ['#ffd15a', '#fff', '#ff7eb6'], 200, 'star'); this.float(f.x, by - 30, '+1', '#ffd15a'); h.sq = .35; if (this.goalKind === 'collect' && this.got >= this.target) this.win(); }
        else { this.bumps++; this.shake = 8; AU.sfx('bump'); this.burst(f.x, by, 10, ['#fff', '#cfe3ff'], 180); this.float(f.x, by - 30, 'Oops!', '#fff'); }
        continue; }
      if (f.y > 760) { this.fall.splice(i, 1); if (f.k === 'c') this.burst(f.x, 690, 4, ['#fff'], 60); }
    }
    if (this.goalDrop) { var g = this.goalDrop; g.y += vsp * .55 * dt; g.x += Math.sin(this.t * 1.5) * 40 * dt;
      if (Math.abs(g.x - h.x) < 70 && g.y > by - 60 && g.y < by + 30) { if (this.goalKind === 'friend') AU.sfx('pop'); this.win(); }
      else if (g.y > 780) { g.y = this.cam.y - 90; g.x = this.lane(150 + Math.random() * 700); } }
  };

  /* ---------- draw ---------- */
  G.draw = function () {
    var c = this.c, W = this.cv.width, Hh = this.cv.height, S = this.S, w = this.world, sc = this.sc, cam = this.cam, t = this.t, self = this;
    c.setTransform(1, 0, 0, 1, 0, 0);
    var sx = this.shake ? (Math.random() - .5) * this.shake * this.dpr : 0, sy = this.shake ? (Math.random() - .5) * this.shake * this.dpr : 0;
    c.translate(sx, sy);
    if (S.view === 'top') { c.fillStyle = A.shade(w.wall, -.35); c.fillRect(-20, -20, W + 40, Hh + 40); c.save(); c.scale(sc, sc); c.beginPath(); c.rect(-cam.x, -cam.y, S.W, S.H); c.clip(); A.drawFloor(c, w, cam.x, cam.y, this.vw, this.vh, t); c.restore(); }
    else A.drawSky(c, w, W, Hh, cam.x * sc, t, 'side');
    c.save(); c.scale(sc, sc); c.translate(-cam.x, -cam.y);
    if (S.view === 'top') { c.strokeStyle = A.shade(w.wall, -.2); c.lineWidth = 10; c.strokeRect(-5, -5, S.W + 10, S.H + 10); }
    if (S.id === 'catch') { A.RR(c, -200, 690, S.W + 400, 200, 0, w.plat[1]); A.RR(c, -200, 680, S.W + 400, 24, 12, w.plat[0], '#3b2a4d', 3); }
    var x0 = cam.x - 200, x1 = cam.x + this.vw + 200;
    this.plats.forEach(function (p) { if (p.x + p.w < x0 || p.x > x1) return; A.drawBlock(c, w, p.x, p.y, p.w, p.h, S.view === 'top'); });
    this.springs.forEach(function (s) { A.drawSpring(c, s.x, s.y - 26, 56, s.comp); });
    if (this.goalShown) A.drawGoal(c, this.goalKind, this.goal.x, S.id === 'run' ? this.goal.y - 52 : this.goal.y, S.id === 'maze' ? 70 : 100, t, this.goalGot);
    this.items.forEach(function (it) { if (!it.gone && S.id !== 'catch' && it.x > x0 && it.x < x1) A.drawItem(c, self.rec.item, it.x, it.y, S.id === 'maze' ? 34 : 40, t); });
    var foeY = S.id === 'run' ? -2 : 0;
    this.foes.forEach(function (f) { if (S.id !== 'catch' && f.x > x0 && f.x < x1) { c.save(); if (f.squish) { c.translate(f.x, f.y + 20); c.scale(1 + f.squish, 1 - f.squish); c.translate(-f.x, -f.y - 20); } A.drawFoe(c, self.rec.foe, f.x, f.y + foeY, S.id === 'maze' ? 48 : 56, t, f.dir); c.restore(); } });
    if (S.id === 'catch') { this.fall.forEach(function (f) { if (f.k === 'c') A.drawItem(c, self.rec.item, f.x, f.y, 46, t); else A.drawFoe(c, self.rec.foe, f.x, f.y, 54, t); });
      if (this.goalDrop) { var gd = this.goalDrop; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(gd.x, gd.y - 40); c.lineTo(gd.x, gd.y - 110); c.stroke(); A.E(c, gd.x, gd.y - 130, 26, 30, '#ff7eb6', '#3b2a4d', 3); A.drawGoal(c, this.goalKind, gd.x, gd.y + (this.goalKind === 'flag' ? 20 : 0), 70, t, false); } }
    /* hero */
    var h = this.hero, hs = S.id === 'maze' ? 60 : S.id === 'explore' ? 72 : 76, k = hs / 100;
    var flick = h.inv > 0 && !this.done && Math.floor(t * 14) % 2 === 0;
    c.globalAlpha = flick ? .45 : 1;
    var hy = S.id === 'run' || S.id === 'catch' ? h.y - 48 * k : h.y - 10 * k;
    var hop = this.done ? Math.abs(Math.sin(this.doneT * 8)) * 26 : 0;
    var moving = S.id === 'fly' || Math.abs(h.vx) > 30 || Math.abs(h.vy) > 30;
    if (S.id === 'fly') { c.save(); c.translate(h.x, h.y); c.rotate(Math.max(-.35, Math.min(.35, h.vy / 900))); c.translate(-h.x, -h.y);
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(h.x - 6, h.y - 30); c.lineTo(h.x - 10, h.y - 74); c.stroke(); A.E(c, h.x - 10, h.y - 96, 26, 30, ['#ff7eb6', '#ffd15a', '#7fd3e6'][this.rec.diff % 3], '#3b2a4d', 3); A.E(c, h.x - 18, h.y - 106, 6, 9, 'rgba(255,255,255,.6)'); }
    A.drawHero(c, this.rec.hero, h.x, hy - hop, hs, { t: t, ph: S.id === 'run' && !h.on ? 1.2 : h.ph, dir: h.dir, sq: h.sq, blink: this.blink, moving: moving });
    if (S.id === 'fly') c.restore();
    if (S.id === 'catch') { var bx = h.x, byy = h.y - 78 - (h.sq || 0) * 6; A.E(c, bx, byy + 8, 62, 14, 'rgba(0,0,0,.08)'); c.beginPath(); c.moveTo(bx - 64, byy - 10); c.lineTo(bx + 64, byy - 10); c.quadraticCurveTo(bx + 60, byy + 34, bx, byy + 34); c.quadraticCurveTo(bx - 60, byy + 34, bx - 64, byy - 10); c.fillStyle = '#ffd6ea'; c.fill(); c.strokeStyle = '#3b2a4d'; c.lineWidth = 4; c.stroke(); A.RR(c, bx - 68, byy - 16, 136, 12, 6, '#ffb0d5', '#3b2a4d', 3); if (this.got) A.drawItem(c, this.rec.item, bx, byy - 18, 30, 0); }
    c.globalAlpha = 1;
    /* particles */
    this.parts.forEach(function (p) { c.globalAlpha = Math.max(0, Math.min(1, p.life / p.max * 1.4)); if (p.kind === 'star') A.star(c, p.x, p.y, p.s, p.col); else if (p.kind === 'conf') { c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); c.restore(); } else A.E(c, p.x, p.y, p.s, p.s, p.col); });
    c.globalAlpha = 1;
    this.texts.forEach(function (q) { c.globalAlpha = Math.min(1, q.life * 2); c.font = '900 26px Nunito, sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.strokeStyle = 'rgba(59,42,77,.85)'; c.strokeText(q.txt, q.x, q.y); c.fillStyle = q.col; c.fillText(q.txt, q.x, q.y); });
    c.globalAlpha = 1; c.restore();
    /* HUD */
    c.setTransform(1, 0, 0, 1, 0, 0); var d = this.dpr, pad = 10 * d;
    A.RR(c, pad, pad, 150 * d, 44 * d, 22 * d, 'rgba(255,255,255,.88)', 'rgba(59,42,77,.25)', 2 * d);
    A.drawItem(c, this.rec.item, pad + 24 * d, pad + 22 * d, 30 * d, 0);
    c.fillStyle = '#3b2a4d'; c.font = '900 ' + (20 * d) + 'px Nunito, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillText(this.got + (this.target ? ' / ' + this.target : ''), pad + 46 * d, pad + 23 * d);
    if (S.id === 'fly' || S.id === 'run') { var pr = Math.max(0, Math.min(1, (h.x - this.start.x) / Math.max(1, (this.goalShown ? this.goal.x : S.W - 120) - this.start.x))), bw = Math.min(200 * d, W - 340 * d); if (bw > 60 * d) { var bxx = (W - bw) / 2; A.RR(c, bxx, pad + 16 * d, bw, 12 * d, 6 * d, 'rgba(255,255,255,.7)'); A.RR(c, bxx, pad + 16 * d, Math.max(12 * d, bw * pr), 12 * d, 6 * d, '#ff7eb6'); } }
    if (this.banner > 0) { var al = Math.min(1, this.banner * 2), txt = this.goalText(); c.globalAlpha = al; c.font = '900 ' + (24 * d) + 'px Nunito, sans-serif'; c.textAlign = 'center'; var tw = c.measureText(txt).width + 40 * d; var yy = Hh * .32 - (1 - al) * 20 * d;
      A.RR(c, W / 2 - tw / 2, yy - 28 * d, tw, 56 * d, 28 * d, 'rgba(255,255,255,.94)', '#3b2a4d', 3 * d); c.fillStyle = '#3b2a4d'; c.fillText(txt, W / 2, yy + 1 * d); c.globalAlpha = 1; }
    c.textBaseline = 'alphabetic';
    if (this.input.ptr && S.view === 'top') { var P = this.input.ptr; A.E(c, P.ox, P.oy, 48 * d, 48 * d, 'rgba(255,255,255,.25)', 'rgba(255,255,255,.7)', 3 * d); var jx = P.sx - P.ox, jy = P.sy - P.oy, jl = Math.sqrt(jx * jx + jy * jy), mx = 40 * d; if (jl > mx) { jx = jx / jl * mx; jy = jy / jl * mx; } A.E(c, P.ox + jx, P.oy + jy, 22 * d, 22 * d, 'rgba(255,255,255,.85)'); }
  };
  G.goalText = function () {
    var it = (A.ITEMS.filter(function (q) { return q.id === this.rec.item; }, this)[0] || A.ITEMS[0]).name.toLowerCase();
    if (this.goalKind === 'collect') return 'Collect ' + this.target + ' ' + it + '!';
    if (this.S.id === 'catch') return 'Catch ' + this.goalAt + ' ' + it + ', then ' + (this.goalKind === 'friend' ? 'catch your friend!' : 'the flag!');
    return this.goalKind === 'friend' ? 'Find and rescue your friend!' : 'Reach the flag!';
  };
  /* test helper: walk the hero to a spot so the real pickup and goal rules run */
  G.teleport = function (x, y) { var h = this.hero; h.x = x; h.y = y; h.vx = h.vy = 0; if (this.S.id === 'catch') { h.y = 640; } };

  window.BK_ENGINE = { STYLES: STYLES, SI: SI, GOALS: GOALS, DIFFS: DIFFS, layout: layout, palette: palette, Game: Game };
})();
