/* Bake Your Game: the kitchen (builder UI), My Bakery shelf, rolling-pin editor, oven, tasting and sharing.
   (c) KHM Family Co, LLC. All data stays in this browser (localStorage). No network, no free text. */
(function () {
  'use strict';
  var A = window.BK_ART, AU = window.BK_AUDIO, EN = window.BK_ENGINE, STY = EN.STYLES;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var view = $('#view'), INFRAME = window.parent !== window;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return list[0]; }
  function rint(n) { return Math.floor(Math.random() * n); }

  /* ---------- word-picker titles (no free text anywhere) ---------- */
  var W1 = ['Sweet', 'Sparkly', 'Cozy', 'Brave', 'Super', 'Giggly', 'Fluffy', 'Bouncy', 'Magic', 'Sunny', 'Moonlit', 'Jolly', 'Tiny', 'Giant', 'Happy', 'Frosty', 'Rainbow', 'Secret'];
  var W2 = ['Fox', 'Bunny', 'Kitty', 'Bear', 'Mia', 'Leo', 'Robo', 'Dino', 'Car', 'Truck', 'Cupcake', 'Cookie', 'Waffle', 'Donut', 'Pancake', 'Muffin', 'Rocket', 'Comet', 'Dragon', 'Unicorn', 'Panda'];
  var W3 = ['Adventure', 'Quest', 'Party', 'Journey', 'Picnic', 'Parade', 'Treasure Hunt', 'Kitchen', 'Island', 'Garden', 'Galaxy', 'Bakery', 'Mystery', 'Festival'];
  var WL = [W1, W2, W3];
  function title(r) { return W1[r.t[0]] + ' ' + W2[r.t[1]] + ' ' + W3[r.t[2]]; }
  function heroNoun(k) { var i = ['fox', 'bunny', 'kitty', 'bear', 'girl', 'boy', 'robot', 'dino', 'car', 'truck', 'cupcake'].indexOf(k); return i < 0 ? 0 : i; }

  /* ---------- save data, per player ---------- */
  var KEY = 'pgBakery.v1', MAXREC = 40, MAXOBJ = 150;
  function who() {
    try { var p = window.parent.PGStore && window.parent.PGStore.active(); if (p) return { id: p.id, name: p.name }; } catch (e) {}
    try { var d = JSON.parse(localStorage.getItem('puzzleGalaxy.v1')); var a = d && d.profiles && d.profiles.filter(function (x) { return x.id === d.active; })[0]; if (a) return { id: a.id, name: a.name }; } catch (e) {}
    return { id: 'guest', name: '' };
  }
  function loadDb() { try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1 && d.p) return d; } catch (e) {} return { v: 1, p: {}, mute: false }; }
  var db = loadDb();
  function saveDb() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('This device is out of room. Remove an old game first.'); } }
  function shelf() { var id = who().id; db.p[id] = (db.p[id] || []).map(clean).filter(Boolean); return db.p[id]; }
  function putRec(r) { var s = shelf(), i = s.findIndex(function (x) { return x.id === r.id; }); if (i >= 0) s[i] = r; else { s.unshift(r); if (s.length > MAXREC) s.length = MAXREC; } saveDb(); }
  function uid() { return 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  /* validate everything (loaded or imported): ids from fixed lists, numbers clamped, no text */
  function num(v, lo, hi, d) { v = Number(v); if (!isFinite(v)) return d; return Math.max(lo, Math.min(hi, Math.round(v))); }
  function pickId(list, v, d) { for (var i = 0; i < list.length; i++) if (list[i].id === v) return v; return d; }
  function clean(r) {
    if (!r || typeof r !== 'object') return null;
    var st = EN.SI[r.style] ? r.style : 'run', S = EN.SI[st], h = r.hero || {};
    var out = { id: typeof r.id === 'string' && /^[\w-]{1,40}$/.test(r.id) ? r.id : uid(), style: st,
      hero: { k: pickId(A.HEROES, h.k, 'fox'), c: A.COLORS.indexOf(h.c) >= 0 ? h.c : byId(A.HEROES, h.k).def, a: pickId(A.ACCS, h.a, 'none') },
      world: pickId(A.WORLDS, r.world, 'forest'), item: pickId(A.ITEMS, r.item, 'strawberry'), foe: pickId(A.FOES, r.foe, 'puff'),
      music: r.music === 'off' ? 'off' : (AU.TUNES[r.music] ? r.music : 'sugar'), goal: pickId(EN.GOALS, r.goal, 'collect'), diff: num(r.diff, 0, 2, 0),
      t: [0, 1, 2].map(function (i) { return num(r.t && r.t[i], 0, WL[i].length - 1, 0); }), seed: num(r.seed, 1, 2147483000, 12345),
      objs: null, made: num(r.made, 0, 9e15, Date.now()), plays: num(r.plays, 0, 1e7, 0), best: num(r.best, 0, 3, 0) };
    if (Array.isArray(r.objs) && r.objs.length) {
      var hs = 0, gs = 0;
      out.objs = r.objs.slice(0, MAXOBJ).map(function (q) {
        if (Array.isArray(q)) q = { t: q[0], x: q[1], y: q[2], w: q[3], h: q[4] };
        if (!q || 'pcoshg'.indexOf(q.t) < 0 || typeof q.t !== 'string' || q.t.length !== 1) return null;
        if (q.t === 'h' && hs++) return null; if (q.t === 'g' && gs++) return null; if (q.t === 's' && st !== 'run') return null; if (q.t === 'p' && st === 'catch') return null;
        var z = { t: q.t, x: num(q.x, -40, S.W + 40, 100), y: num(q.y, -40, S.H + 40, 100) };
        if (q.t === 'p') { z.w = num(q.w, 16, 900, 120); z.h = num(q.h, 16, 600, 36); }
        return z;
      }).filter(Boolean);
      if (!out.objs.length) out.objs = null;
    }
    return out;
  }
  function fresh() {
    var k = A.HEROES[rint(4)];
    return { id: uid(), style: 'run', hero: { k: k.id, c: k.def, a: 'chef' }, world: 'forest', item: 'strawberry', foe: 'puff', music: 'sugar', goal: 'collect', diff: 0,
      t: [rint(W1.length), heroNoun(k.id), rint(W3.length)], seed: 1 + rint(2e9), objs: null, made: Date.now(), plays: 0, best: 0, isNew: true };
  }
  /* share codes: BAKE1-<base64url of a small JSON>; files hold the same code */
  function exportCode(r) {
    var o = { v: 1, s: r.style, h: [r.hero.k, r.hero.c, r.hero.a], w: r.world, i: r.item, f: r.foe, m: r.music, g: r.goal, d: r.diff, t: r.t, sd: r.seed,
      o: r.objs ? r.objs.map(function (q) { return q.t === 'p' ? [q.t, q.x, q.y, q.w, q.h] : [q.t, q.x, q.y]; }) : 0 };
    return 'BAKE1-' + btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function importCode(txt) {
    var m = String(txt || '').replace(/\s+/g, '').match(/BAKE1-([A-Za-z0-9_-]+)/); if (!m) return null;
    try {
      var b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '=';
      if (b.length > 60000) return null;
      var o = JSON.parse(atob(b)); if (!o || o.v !== 1) return null;
      return clean({ id: uid(), style: o.s, hero: { k: o.h && o.h[0], c: o.h && o.h[1], a: o.h && o.h[2] }, world: o.w, item: o.i, foe: o.f, music: o.m, goal: o.g, diff: o.d, t: o.t, seed: o.sd, objs: o.o || null, made: Date.now() });
    } catch (e) { return null; }
  }

  /* ---------- small UI helpers ---------- */
  function toast(msg) { var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; view.appendChild(t); setTimeout(function () { t.remove(); }, 2400); }
  function stars(n) { var h = ''; for (var i = 0; i < 3; i++) h += i < n ? '★' : '<span class="off">★</span>'; return '<span class="stars">' + h + '</span>'; }
  function setTitle(main, sub) { $('#ttlMain').textContent = main; $('#ttlSub').textContent = sub || 'Try it out'; }
  function heroCanvas(cv, hero, size, t) {
    var d = Math.min(2, window.devicePixelRatio || 1), r = cv.getBoundingClientRect(), w = r.width || size, hh = r.height || size;
    cv.width = w * d; cv.height = hh * d; var c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, hh);
    var s = Math.min(w, hh) * .78; A.drawHero(c, hero, w / 2, hh / 2 - s * .06, s, { t: t || 0, ph: (t || 0) * 6, moving: !!t, blink: false });
  }
  function drawThumb(cv, r, t) {
    var d = Math.min(2, window.devicePixelRatio || 1), W = 240 * d, H = 180 * d, c = cv.getContext('2d'); cv.width = W; cv.height = H; t = t || 0;
    var w = byId(A.WORLDS, r.world), S = EN.SI[r.style], k = H / 300;
    if (S.view === 'top') { c.save(); c.scale(k, k); A.drawFloor(c, w, 0, 0, W / k, 300, t); A.drawBlock(c, w, 20, 30, 120, 50, true); A.drawBlock(c, w, W / k - 120, 200, 100, 60, true); c.restore(); }
    else { A.drawSky(c, w, W, H, 0, t, 'side'); c.save(); c.scale(k, k); A.drawBlock(c, w, -20, 250, W / k + 40, 80); if (r.style === 'run') A.drawBlock(c, w, W / k * .55, 150, 110, 30); c.restore(); }
    c.save(); c.scale(k, k); var vw = W / k;
    [0, 1, 2].forEach(function (i) { A.drawItem(c, r.item, vw * .5 + i * 34, 120 - Math.sin(i * 1.2) * 20, 34, t); });
    A.drawFoe(c, r.foe, vw * .78, S.view === 'top' ? 190 : 228, 50, t, -1);
    if (r.goal !== 'collect') A.drawGoal(c, r.goal, vw * .9, S.view === 'top' ? 90 : 200, 80, t);
    A.drawHero(c, r.hero, vw * .25, S.view === 'top' ? 170 : 202, 110, { t: t, ph: t * 6, moving: !!t });
    c.restore();
    c.save(); c.globalAlpha = .95; A.RR(c, 8 * d, 8 * d, 34 * d, 34 * d, 17 * d, '#fff'); c.restore();
    c.font = (20 * d) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(byId(A.WORLDS, r.world).em, 25 * d, 26 * d);
  }
  function miniIcon(cv, type, r) {
    var d = Math.min(2, window.devicePixelRatio || 1), W = 48 * d, H = 42 * d, c = cv.getContext('2d'); cv.width = W; cv.height = H; c.scale(d, d);
    var w = byId(A.WORLDS, r.world);
    if (type === 'p') A.drawBlock(c, w, 4, 14, 40, 18, EN.SI[r.style].view === 'top');
    else if (type === 'c') A.drawItem(c, r.item, 24, 21, 34, 0);
    else if (type === 'o') A.drawFoe(c, r.foe, 24, 22, 40, 0);
    else if (type === 's') A.drawSpring(c, 24, 14, 40, 0);
    else if (type === 'g') A.drawGoal(c, r.goal, 22, 26, 34, 0);
    else if (type === 'h') A.drawHero(c, r.hero, 24, 18, 40, {});
  }

  /* ---------- app state ---------- */
  var st = { screen: 'shelf', rec: null, step: 0, game: null, from: 'shelf', anim: null, ed: null };
  function stopAll() { if (st.game) { st.game.stop(); st.game = null; } if (st.anim) { cancelAnimationFrame(st.anim); st.anim = null; } AU.stop(); if (st.edUnbind) { st.edUnbind(); st.edUnbind = null; } }
  function go(screen) { stopAll(); st.screen = screen; render(); }
  function render() {
    if (st.screen === 'shelf') vShelf();
    else if (st.screen === 'wiz') vWizard();
    else if (st.screen === 'editor') vEditor();
    else if (st.screen === 'play') vPlay();
  }
  function loopAnim(fn) { var t0 = performance.now(); function f(now) { fn((now - t0) / 1000); st.anim = requestAnimationFrame(f); } st.anim = requestAnimationFrame(f); }

  /* ---------- My Bakery shelf ---------- */
  function vShelf() {
    var s = shelf(), me = who();
    setTitle('Game Bakery', 'Try it out');
    view.innerHTML = '<div class="scroll"><div class="wrap">' +
      '<section class="hero-banner"><div class="ov">' + A.SVG.oven + '</div><div><span class="trialtag">🧪 Try it out</span><h1>Bake your own game!</h1>' +
      '<p>Pick a pan, mix in a hero, a world and yummy treats, then bake it and taste your very own game.</p>' +
      '<div class="acts"><button class="btn pink" data-a="new">🧁 Bake a new game</button><button class="btn soft" data-a="import">📥 Open a shared recipe</button></div></div></section>' +
      '<h2>🍰 My Bakery</h2><p class="sub">' + (s.length ? s.length + (s.length === 1 ? ' game' : ' games') + ' on ' + (me.name ? esc(me.name) + '\u2019s' : 'your') + ' shelf. Tap one to taste it!' : 'Your shelf is ready for your first game.') + '</p>' +
      '<div class="shelfwrap">' + (s.length ? '<div class="shelfrow">' + s.map(function (r, i) {
        var S = EN.SI[r.style];
        return '<div class="treat" style="animation-delay:' + Math.min(i, 8) * .05 + 's"><canvas data-th="' + i + '"></canvas><div class="tt">' + esc(title(r)) + '</div>' +
          '<div class="tm"><span>' + esc(S.name) + '</span>' + stars(r.best) + '</div>' +
          '<div class="ta"><button class="btn sm" data-a="taste" data-i="' + i + '">▶ Taste</button><button class="btn sm butter" data-a="edit" data-i="' + i + '">✏️ Change</button>' +
          '<button class="btn sm soft" data-a="name" data-i="' + i + '">🏷️ Name</button><button class="btn sm lav" data-a="share" data-i="' + i + '">📤 Share</button></div>' +
          '<button class="btn sm soft" style="min-height:32px" data-a="del" data-i="' + i + '">🧽 Take off shelf</button></div>';
      }).join('') + '</div>' : '<div class="empty"><span class="big">🥣</span>Nothing baked yet. Tap <b>Bake a new game</b> to start mixing!</div>') + '</div>' +
      '</div></div>';
    $$('canvas[data-th]').forEach(function (cv) { drawThumb(cv, s[+cv.dataset.th], 0); });
    view.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; AU.unlock(); AU.sfx('tap'); var r = s[+b.dataset.i];
      switch (b.dataset.a) {
        case 'new': st.rec = fresh(); st.step = 0; go('wiz'); break;
        case 'import': importDialog(); break;
        case 'taste': st.rec = r; st.from = 'shelf'; go('play'); break;
        case 'edit': st.rec = JSON.parse(JSON.stringify(r)); st.step = 0; go('wiz'); break;
        case 'name': nameDialog(r, function () { putRec(r); vShelf(); }); break;
        case 'share': shareDialog(r); break;
        case 'del': confirmDialog('Take “' + title(r) + '” off your shelf?', 'Take it off', function () { var sh = shelf(); sh.splice(sh.indexOf(r), 1); saveDb(); vShelf(); }); break;
      }
    };
  }

  /* ---------- the kitchen: step by step ---------- */
  var STEPS = [
    { key: 'pan', title: 'Pick a pan', sub: 'Your pan decides what kind of game you bake.', icon: 'run' },
    { key: 'hero', title: 'Main ingredient', sub: 'Choose your hero, then add sprinkles and a topping.', icon: 'spoon' },
    { key: 'flavor', title: 'Add flavors', sub: 'Pick a world, the treats to find and the friendly buddies.', icon: 'bowl' },
    { key: 'recipe', title: 'Spice & recipe', sub: 'Choose the music, the goal and how hot the oven is.', icon: 'whisk' },
    { key: 'roll', title: 'Roll it out', sub: 'Place things yourself with the rolling pin, or bake it now.', icon: 'pin' }
  ];
  function bowlBar(r) {
    var S = EN.SI[r.style], h = byId(A.HEROES, r.hero.k), w = byId(A.WORLDS, r.world), it = byId(A.ITEMS, r.item), f = byId(A.FOES, r.foe), g = byId(EN.GOALS, r.goal);
    return '<div class="bowlbar"><span><i>🍳</i>' + esc(S.name) + '</span><span><i>' + h.em + '</i>' + esc(h.name) + '</span><span><i>' + w.em + '</i>' + esc(w.name) + '</span><span><i>' + it.em + '</i></span><span><i>' + f.em + '</i></span><span><i>' + g.em + '</i></span></div>';
  }
  function vWizard() {
    var r = st.rec, k = st.step, S = STEPS[k];
    setTitle(r.isNew ? 'New game' : title(r), 'Step ' + (k + 1) + ' of 5');
    var h = '<div class="scroll"><div class="wrap"><div class="steps">' + STEPS.map(function (x, i) { return '<i class="' + (i < k ? 'done' : i === k ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="stephead"><span class="ic">' + A.SVG[S.icon] + '</span><div><h1>' + S.title + '</h1></div></div><p class="sub">' + S.sub + '</p>' + (k ? bowlBar(r) : '');
    if (k === 0) h += '<div class="grid g-pans">' + STY.map(function (s) { return '<button class="pick' + (r.style === s.id ? ' on' : '') + '" data-style="' + s.id + '">' + A.SVG[s.id] + '<b>' + s.name + '</b><small>' + s.pan + ' · ' + s.desc + '</small></button>'; }).join('') + '</div>';
    if (k === 1) {
      h += '<div class="herostage"><canvas id="heroBig"></canvas><div><div class="hn">' + esc(byId(A.HEROES, r.hero.k).name) + '</div><div class="sub" style="margin:2px 0 0">Looking yummy!</div></div></div>' +
        '<div class="section"><h3>🧑‍🍳 Hero</h3><div class="grid g-heroes">' + A.HEROES.map(function (x) { return '<button class="pick hc' + (r.hero.k === x.id ? ' on' : '') + '" data-hero="' + x.id + '"><canvas data-hc="' + x.id + '"></canvas><b>' + esc(x.name) + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="section"><h3>🌈 Sprinkles (color)</h3><div class="swatches">' + A.COLORS.map(function (c) { return '<button class="sw' + (r.hero.c === c ? ' on' : '') + '" style="background:' + c + '" data-color="' + c + '" aria-label="Color"></button>'; }).join('') + '</div></div>' +
        '<div class="section"><h3>🍒 Topping</h3><div class="accs">' + A.ACCS.map(function (a) { return '<button class="acc' + (r.hero.a === a.id ? ' on' : '') + '" data-acc="' + a.id + '">' + (a.id === 'none' ? '' : a.em + ' ') + esc(a.name) + '</button>'; }).join('') + '</div></div>';
    }
    if (k === 2) {
      h += '<div class="section"><h3>🌍 World flavor</h3><div class="grid g-chips">' + A.WORLDS.map(function (w) { return '<button class="pick' + (r.world === w.id ? ' on' : '') + '" data-world="' + w.id + '"><canvas data-wc="' + w.id + '" style="width:100%;height:56px;border-radius:12px"></canvas><b>' + esc(w.name) + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="section"><h3>🍓 Treats to collect</h3><div class="grid g-chips">' + A.ITEMS.map(function (x) { return '<button class="pick' + (r.item === x.id ? ' on' : '') + '" data-item="' + x.id + '"><canvas data-ic="' + x.id + '"></canvas><b>' + esc(x.name) + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="section"><h3>☁️ Friendly buddies</h3><p class="note" style="margin-top:-4px">They get in the way and give a gentle boing. Nobody gets hurt!</p><div class="grid g-chips">' + A.FOES.map(function (x) { return '<button class="pick' + (r.foe === x.id ? ' on' : '') + '" data-foe="' + x.id + '"><canvas data-fc="' + x.id + '"></canvas><b>' + esc(x.name) + '</b></button>'; }).join('') + '</div></div>';
    }
    if (k === 3) {
      h += '<div class="section"><h3>🎵 Music spice</h3><div class="grid g-chips">' + Object.keys(AU.TUNES).map(function (id) { var x = AU.TUNES[id]; return '<button class="pick' + (r.music === id ? ' on' : '') + '" data-music="' + id + '"><span class="em">' + x.em + '</span><b>' + x.name + '</b></button>'; }).join('') +
        '<button class="pick' + (r.music === 'off' ? ' on' : '') + '" data-music="off"><span class="em">🤫</span><b>Quiet</b></button></div></div>' +
        '<div class="section"><h3>📜 Recipe goal</h3><div class="grid g-chips">' + EN.GOALS.map(function (g) { return '<button class="pick' + (r.goal === g.id ? ' on' : '') + '" data-goal="' + g.id + '"><span class="em">' + g.em + '</span><b>' + g.name + '</b></button>'; }).join('') + '</div></div>' +
        '<div class="section"><h3>🌡️ Oven heat</h3><div class="grid g-chips">' + EN.DIFFS.map(function (d) { return '<button class="pick' + (r.diff === d.id ? ' on' : '') + '" data-diff="' + d.id + '"><span class="em">' + d.em + '</span><b>' + d.name + '</b><small>' + d.note + '</small></button>'; }).join('') + '</div></div>';
    }
    if (k === 4) {
      h += '<div class="section" style="text-align:center;padding:18px"><div style="width:110px;margin:0 auto">' + A.SVG.pin + '</div><h2 style="margin:6px 0">Roll out your own level?</h2>' +
        '<p class="sub">Drag platforms, treats, buddies and the goal anywhere you like. Or let the chef set it up and bake it right away.</p>' +
        '<div class="acts" style="justify-content:center"><button class="btn butter" data-a="roll">' + A.SVG.pin + ' Roll it out</button><button class="btn pink" data-a="bake">🔥 Bake it!</button></div>' +
        (r.objs ? '<p class="note">✓ You rolled out your own level. <button class="btn sm soft" data-a="chef">Use the chef\u2019s layout</button></p>' : '') + '</div>';
    }
    h += '</div></div><div class="wizfoot"><button class="btn soft" data-a="back">◀ ' + (k ? 'Back' : 'Bakery') + '</button><div class="mid"><button class="btn lav whisk" data-a="mix">' + A.SVG.whisk + ' Mix</button></div>' +
      (k < 4 ? '<button class="btn pink" data-a="next">Next ▶</button>' : '<button class="btn pink" data-a="bake">🔥 Bake!</button>') + '</div>';
    view.innerHTML = h;
    paintWizard();
    view.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; AU.unlock(); var d = b.dataset;
      if (d.style) { r.style = d.style; if (r.objs) r.objs = null; AU.sfx('plop'); }
      else if (d.hero) { r.hero.k = d.hero; r.hero.c = byId(A.HEROES, d.hero).def; AU.sfx('plop'); }
      else if (d.color) { r.hero.c = d.color; AU.sfx('pop'); }
      else if (d.acc) { r.hero.a = d.acc; AU.sfx('pop'); }
      else if (d.world) { r.world = d.world; AU.sfx('plop'); }
      else if (d.item) { r.item = d.item; AU.sfx('plop'); }
      else if (d.foe) { r.foe = d.foe; AU.sfx('plop'); }
      else if (d.music) { r.music = d.music; AU.sfx('tap'); AU.play(d.music); }
      else if (d.goal) { r.goal = d.goal; AU.sfx('plop'); }
      else if (d.diff) { r.diff = +d.diff; AU.sfx(['plop', 'sizzle', 'sizzle'][r.diff]); }
      else if (d.a === 'next') { AU.sfx('step'); AU.stop(); st.step++; vWizard(); $('.scroll').scrollTop = 0; return; }
      else if (d.a === 'back') { AU.sfx('tap'); AU.stop(); if (k) { st.step--; vWizard(); } else go('shelf'); return; }
      else if (d.a === 'mix') { mixStep(r, k); AU.sfx('whisk'); var sc = $('.scroll').scrollTop; vWizard(); $('.scroll').scrollTop = sc; var w = $('.whisk'); w.classList.add('spin'); return; }
      else if (d.a === 'roll') { AU.sfx('step'); go('editor'); return; }
      else if (d.a === 'chef') { r.objs = null; vWizard(); return; }
      else if (d.a === 'bake') { bake(); return; }
      else return;
      var top = $('.scroll').scrollTop; vWizard(); $('.scroll').scrollTop = top;
    };
  }
  function mixStep(r, k) {
    if (k === 0) { r.style = STY[rint(STY.length)].id; r.objs = null; }
    if (k === 1) { var x = A.HEROES[rint(A.HEROES.length)]; r.hero = { k: x.id, c: A.COLORS[rint(A.COLORS.length)], a: A.ACCS[rint(A.ACCS.length)].id }; }
    if (k === 2) { r.world = A.WORLDS[rint(A.WORLDS.length)].id; r.item = A.ITEMS[rint(A.ITEMS.length)].id; r.foe = A.FOES[rint(A.FOES.length)].id; }
    if (k === 3) { var m = Object.keys(AU.TUNES); r.music = m[rint(m.length)]; r.goal = EN.GOALS[rint(3)].id; r.diff = rint(3); }
    if (k === 4) { r.seed = 1 + rint(2e9); r.objs = null; toast('New chef\u2019s layout mixed!'); }
  }
  function paintWizard() {
    var r = st.rec;
    $$('canvas[data-hc]').forEach(function (cv) { var hh = byId(A.HEROES, cv.dataset.hc); heroCanvas(cv, { k: hh.id, c: r.hero.k === hh.id ? r.hero.c : hh.def, a: r.hero.k === hh.id ? r.hero.a : 'none' }, 64, 0); });
    $$('canvas[data-wc]').forEach(function (cv) { var w = byId(A.WORLDS, cv.dataset.wc), rr = cv.getBoundingClientRect(), d = 2; cv.width = rr.width * d; cv.height = rr.height * d; var c = cv.getContext('2d'); A.drawSky(c, w, cv.width, cv.height, 0, 0, 'side'); c.font = (26 * d) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(w.em, cv.width / 2, cv.height / 2); });
    $$('canvas[data-ic]').forEach(function (cv) { var d = 2; cv.width = 64 * d; cv.height = 64 * d; var c = cv.getContext('2d'); c.scale(d, d); A.drawItem(c, cv.dataset.ic, 32, 32, 46, 0); });
    $$('canvas[data-fc]').forEach(function (cv) { var d = 2; cv.width = 64 * d; cv.height = 64 * d; var c = cv.getContext('2d'); c.scale(d, d); A.drawFoe(c, cv.dataset.fc, 32, 34, 56, 0); });
    var big = $('#heroBig'); if (big) loopAnim(function (t) { heroCanvas(big, r.hero, 140, t); });
  }

  /* ---------- the rolling pin: free-placement level editor ---------- */
  function vEditor() {
    var r = st.rec, S = EN.SI[r.style], pal = EN.palette(r.style, r.goal);
    setTitle('Roll it out', title(r));
    var ed = st.ed = { objs: JSON.parse(JSON.stringify(r.objs || EN.layout(r.style, r.seed))), undo: [], sel: -1, cam: { x: 0, y: 0 }, t: 0 };
    ensureUnique(ed.objs, r);
    view.innerHTML = '<div class="ed"><div class="edbar"><button class="btn sm soft" data-e="done">◀ Recipe</button>' +
      '<button class="btn sm soft" data-e="undo" id="bUndo">↶ Undo</button><button class="btn sm lav whisk" data-e="mix">' + A.SVG.whisk + ' Mix</button><button class="btn sm soft" data-e="clear">🧽 Clear</button>' +
      '<button class="btn sm" data-e="test">▶ Taste</button><button class="btn sm pink" data-e="bake">🔥 Bake</button>' +
      '<div class="hint">' + (r.style === 'catch' ? 'Treats near the top fall first. Drag things from the tray below.' : 'Drag things from the tray onto the stage. Drag the stage to look around.') + '</div></div>' +
      '<div class="edstage" id="stage"><canvas id="edc"></canvas><div class="minimap"><i id="mm"></i></div></div>' +
      '<div class="tray">' + pal.map(function (p) { return '<div class="tool" data-tool="' + p.t + '"><canvas data-ti="' + p.t + '"></canvas>' + p.name + '</div>'; }).join('') + '</div></div>';
    $$('canvas[data-ti]').forEach(function (cv) { miniIcon(cv, cv.dataset.ti, r); });
    var cv = $('#edc'), stage = $('#stage'), c = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    function size() { var b = stage.getBoundingClientRect(); cv.width = b.width * dpr; cv.height = b.height * dpr; ed.sc = cv.height / S.H; ed.vw = cv.width / ed.sc; clampCam(); }
    function clampCam() { if (ed.vw >= S.W) ed.cam.x = (S.W - ed.vw) / 2; else ed.cam.x = Math.max(-60, Math.min(S.W - ed.vw + 60, ed.cam.x)); }
    size(); var h0 = ed.objs.filter(function (q) { return q.t === 'h'; })[0]; if (h0 && ed.vw < S.W) { ed.cam.x = h0.x - ed.vw * .3; clampCam(); }
    function toW(e) { var b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * dpr / ed.sc + ed.cam.x, y: (e.clientY - b.top) * dpr / ed.sc }; }
    function anchor(q) { return { x: q.x, y: (q.t === 'h' || q.t === 'g' || q.t === 's') && S.id === 'run' ? q.y - 34 : q.y }; }
    function hit(p) {
      for (var i = ed.objs.length - 1; i >= 0; i--) { var q = ed.objs[i];
        if (q.t === 'p') { if (p.x >= q.x - 6 && p.x <= q.x + q.w + 6 && p.y >= q.y - 6 && p.y <= q.y + q.h + 6) return i; }
        else { var a = anchor(q), dx = p.x - a.x, dy = p.y - a.y; if (dx * dx + dy * dy < 40 * 40) return i; } }
      return -1;
    }
    function keep() { ed.undo.push(JSON.stringify(ed.objs)); if (ed.undo.length > 40) ed.undo.shift(); }
    function draw() {
      var W = cv.width, H = cv.height, w = byId(A.WORLDS, r.world), t = ed.t;
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (S.view === 'top') { c.fillStyle = A.shade(w.wall, -.35); c.fillRect(0, 0, W, H); c.save(); c.scale(ed.sc, ed.sc); c.beginPath(); c.rect(-ed.cam.x, 0, S.W, S.H); c.clip(); A.drawFloor(c, w, ed.cam.x, 0, ed.vw, S.H, t); c.restore(); }
      else A.drawSky(c, w, W, H, ed.cam.x * ed.sc, t, 'side');
      c.save(); c.scale(ed.sc, ed.sc); c.translate(-ed.cam.x, 0);
      c.setLineDash([14, 10]); c.strokeStyle = 'rgba(59,42,77,.35)'; c.lineWidth = 4; c.strokeRect(0, 0, S.W, S.H); c.setLineDash([]);
      if (S.id === 'catch') { A.RR(c, 0, 680, S.W, 24, 12, w.plat[0], '#3b2a4d', 3); c.fillStyle = 'rgba(59,42,77,.5)'; c.font = '900 22px Nunito,sans-serif'; c.textAlign = 'left'; c.fillText('⬇ falls first', 14, 30); }
      ed.objs.forEach(function (q, i) {
        if (q.t === 'p') A.drawBlock(c, w, q.x, q.y, q.w, q.h, S.view === 'top');
        else if (q.t === 'c') A.drawItem(c, r.item, q.x, q.y, 40, t);
        else if (q.t === 'o') A.drawFoe(c, r.foe, q.x, q.y, 56, t);
        else if (q.t === 's') A.drawSpring(c, q.x, q.y - 26, 56, 0);
        else if (q.t === 'g') { if (r.goal !== 'collect') A.drawGoal(c, r.goal, q.x, S.id === 'run' ? q.y - 52 : q.y, S.id === 'maze' ? 70 : 100, t); }
        else if (q.t === 'h') { A.drawHero(c, r.hero, q.x, S.id === 'run' || S.id === 'catch' ? q.y - 36 : q.y - 8, 76, { t: t }); c.fillStyle = '#3b2a4d'; c.font = '900 18px Nunito,sans-serif'; c.textAlign = 'center'; c.fillText('START', q.x, (S.id === 'run' || S.id === 'catch' ? q.y - 84 : q.y - 52)); }
        if (i === ed.sel) { c.setLineDash([10, 8]); c.strokeStyle = '#ff4f9a'; c.lineWidth = 5;
          if (q.t === 'p') c.strokeRect(q.x - 6, q.y - 6, q.w + 12, q.h + 12); else { var a = anchor(q); c.beginPath(); c.arc(a.x, a.y, 44, 0, Math.PI * 2); c.stroke(); } c.setLineDash([]); }
      });
      c.restore();
      var mm = $('#mm'); if (mm) { var f = Math.min(1, ed.vw / S.W), l = Math.max(0, Math.min(1 - f, ed.cam.x / S.W)); mm.style.left = (l * 100) + '%'; mm.style.width = (f * 100) + '%'; }
      $('#bUndo').disabled = !ed.undo.length;
    }
    loopAnim(function (t) { ed.t = t; draw(); });
    function selbar() {
      var old = $('.selbar'); if (old) old.remove(); if (ed.sel < 0) return; var q = ed.objs[ed.sel];
      var h = '';
      if (q.t === 'p') h += '<button class="btn sm butter" data-s="wide">↔ Wider</button><button class="btn sm butter" data-s="thin">→← Smaller</button>' + (S.view === 'top' ? '<button class="btn sm lav" data-s="turn">⤾ Turn</button>' : '');
      if (q.t === 'h' || q.t === 'g') h += '<span style="padding:8px;font-size:13px">Drag to move it</span>';
      else h += '<button class="btn sm pink" data-s="del">🧽 Remove</button>';
      var d = document.createElement('div'); d.className = 'selbar'; d.innerHTML = h; stage.appendChild(d);
      d.onclick = function (e) { var b = e.target.closest('[data-s]'); if (!b) return; keep(); AU.sfx('tap');
        if (b.dataset.s === 'wide') { q.w = Math.min(900, q.w + 40); }
        if (b.dataset.s === 'thin') { q.w = Math.max(24, q.w - 40); if (S.view === 'top') q.h = Math.max(22, q.h - 10); }
        if (b.dataset.s === 'turn') { var tmp = q.w; q.w = q.h; q.h = tmp; }
        if (b.dataset.s === 'del') { ed.objs.splice(ed.sel, 1); ed.sel = -1; AU.sfx('pop'); }
        selbar(); };
    }
    var drag = null;
    function down(e) { e.preventDefault(); AU.unlock(); var p = toW(e), i = hit(p);
      if (i >= 0) { ed.sel = i; var q = ed.objs[i]; drag = { mode: 'move', q: q, ox: q.x - p.x, oy: q.y - p.y, moved: false }; AU.sfx('tap'); }
      else drag = { mode: 'pan', sx: e.clientX, cx: ed.cam.x, moved: false };
      selbar(); }
    function move(e) { if (!drag) return; var p = toW(e);
      if (drag.mode === 'move') { if (!drag.moved) { keep(); drag.moved = true; } drag.q.x = Math.round(Math.max(-20, Math.min(S.W + 20 - (drag.q.w || 0), p.x + drag.ox))); drag.q.y = Math.round(Math.max(0, Math.min(S.H - (drag.q.h || 0), p.y + drag.oy))); }
      else { var dx = e.clientX - drag.sx; if (Math.abs(dx) > 4) drag.moved = true; ed.cam.x = drag.cx - dx * dpr / ed.sc; clampCam(); } }
    function up() { if (drag && drag.mode === 'pan' && !drag.moved) { ed.sel = -1; selbar(); } if (drag && drag.mode === 'move' && drag.moved) AU.sfx('plop'); drag = null; }
    cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    /* drag from the tray */
    var tg = null;
    function tdown(e) { var el = e.target.closest('[data-tool]'); if (!el) return; e.preventDefault(); AU.unlock();
      var g = document.createElement('canvas'); g.className = 'ghost'; miniIcon(g, el.dataset.tool, r); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; document.body.appendChild(g);
      tg = { t: el.dataset.tool, g: g, sx: e.clientX, sy: e.clientY, moved: false }; }
    function tmove(e) { if (!tg) return; tg.g.style.left = e.clientX + 'px'; tg.g.style.top = e.clientY + 'px'; if (Math.abs(e.clientX - tg.sx) + Math.abs(e.clientY - tg.sy) > 8) tg.moved = true; }
    function tup(e) { if (!tg) return; var x = tg; tg = null; x.g.remove(); var b = cv.getBoundingClientRect(), p;
      if (x.moved) { if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) return; p = toW(e); }
      else p = { x: ed.cam.x + ed.vw / 2 + (Math.random() - .5) * 80, y: S.H * .45 + (Math.random() - .5) * 80 };
      place(x.t, p); }
    $('.tray').addEventListener('pointerdown', tdown); window.addEventListener('pointermove', tmove); window.addEventListener('pointerup', tup);
    function place(t, p) {
      if (ed.objs.length >= MAXOBJ) { toast('Your pan is full! Remove something first.'); return; }
      keep(); var q;
      if (t === 'h' || t === 'g') { q = ed.objs.filter(function (z) { return z.t === t; })[0]; if (!q) { q = { t: t }; ed.objs.push(q); } q.x = Math.round(p.x); q.y = Math.round(p.y); }
      else { q = { t: t, x: Math.round(p.x), y: Math.round(p.y) }; if (t === 'p') { var pe = pal[0]; q.w = pe.w; q.h = pe.h; q.x -= q.w / 2; q.y -= q.h / 2; } ed.objs.push(q); }
      q.x = Math.max(-20, Math.min(S.W + 20 - (q.w || 0), q.x)); q.y = Math.max(0, Math.min(S.H - (q.h || 0), q.y));
      ed.sel = ed.objs.indexOf(q); AU.sfx('plop'); selbar();
    }
    function onResize() { size(); }
    window.addEventListener('resize', onResize);
    st.edUnbind = function () { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', tmove); window.removeEventListener('pointerup', tup); window.removeEventListener('resize', onResize); };
    function commit() { r.objs = ed.objs.map(function (q) { var z = { t: q.t, x: q.x, y: q.y }; if (q.t === 'p') { z.w = q.w; z.h = q.h; } return z; }); }
    view.onclick = function (e) {
      var b = e.target.closest('[data-e]'); if (!b) return; AU.unlock();
      switch (b.dataset.e) {
        case 'done': commit(); AU.sfx('tap'); st.step = 4; go('wiz'); break;
        case 'undo': if (ed.undo.length) { ed.objs = JSON.parse(ed.undo.pop()); ed.sel = -1; selbar(); AU.sfx('pop'); } break;
        case 'mix': keep(); r.seed = 1 + rint(2e9); ed.objs = EN.layout(r.style, r.seed); ensureUnique(ed.objs, r); ed.sel = -1; selbar(); AU.sfx('whisk'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); break;
        case 'clear': keep(); ed.objs = ed.objs.filter(function (q) { return q.t === 'h' || q.t === 'g'; }); if (S.id === 'run') ed.objs.unshift({ t: 'p', x: 0, y: 520, w: S.W, h: 80 }); ed.sel = -1; selbar(); AU.sfx('whisk'); break;
        case 'test': commit(); AU.sfx('step'); st.from = 'editor'; go('play'); break;
        case 'bake': commit(); bake(); break;
      }
    };
  }
  function ensureUnique(objs, r) {
    var S = EN.SI[r.style];
    if (!objs.some(function (q) { return q.t === 'h'; })) objs.push({ t: 'h', x: S.id === 'catch' ? 500 : 140, y: S.id === 'run' ? 520 : S.id === 'catch' ? 640 : 150 });
    if (r.goal !== 'collect' && !objs.some(function (q) { return q.t === 'g'; })) objs.push({ t: 'g', x: S.W - 160, y: S.id === 'run' ? 520 : S.id === 'catch' ? 40 : S.H / 2 });
  }
  function safeRec(r) {
    /* a run level always gets a little ledge under the start so nobody falls forever */
    if (r.style !== 'run' || !r.objs) return;
    var h = r.objs.filter(function (q) { return q.t === 'h'; })[0]; if (!h) return;
    var under = r.objs.some(function (q) { return q.t === 'p' && h.x >= q.x - 10 && h.x <= q.x + q.w + 10 && q.y >= h.y - 10; });
    if (!under) r.objs.unshift({ t: 'p', x: h.x - 80, y: Math.min(560, h.y), w: 160, h: 36 });
  }

  /* ---------- the oven ---------- */
  function bake() {
    stopAll(); view.onclick = null; var r = st.rec; safeRec(r); var first = !!r.isNew; delete r.isNew;
    putRec(clean(r)); r = st.rec = shelf().filter(function (x) { return x.id === r.id; })[0];
    setTitle('Baking…', title(r));
    var ings = [A.SVG[r.style], '<canvas data-ih></canvas>', byId(A.WORLDS, r.world).em, byId(A.ITEMS, r.item).em, byId(A.FOES, r.foe).em, r.music === 'off' ? '🤫' : AU.TUNES[r.music].em];
    var o = document.createElement('div'); o.className = 'ovenwrap';
    o.innerHTML = '<div class="stage"><div class="steam">♨️</div><div class="oven">' + A.SVG.oven + '</div><div class="wh">' + A.SVG.whisk + '</div><div class="bowl">' + A.SVG.bowl + '</div>' +
      ings.map(function (x) { return '<div class="ing">' + x + '</div>'; }).join('') + '<div class="cake"><canvas id="cakeCv"></canvas><h2 id="cakeT" style="margin:8px 0 2px">' + esc(title(r)) + '</h2><div class="note" style="margin:0">' + esc(EN.SI[r.style].name) + ' · ' + esc(byId(A.WORLDS, r.world).name) + '</div></div></div>' +
      '<div class="msg" id="omsg">Adding ingredients…</div><div class="bar"><i id="obar"></i></div><button class="btn sm soft skip" data-o="skip">Skip ▶▶</button>';
    view.innerHTML = ''; view.appendChild(o);
    var ih = $('[data-ih]', o); if (ih) { ih.style.width = '44px'; ih.style.height = '44px'; heroCanvas(ih, r.hero, 44, 0); }
    var steps = [], timers = [];
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    var items = $$('.ing', o);
    items.forEach(function (el, i) { el.style.transform = 'translate(' + ((i - 2.5) * 46) + 'px,0) scale(.2)'; el.style.opacity = '0';
      at(150 + i * 260, function () { el.style.opacity = '1'; el.style.transform = 'translate(' + ((i - 2.5) * 46) + 'px,40px) scale(1)'; AU.sfx('plop'); });
      at(420 + i * 260, function () { el.style.transform = 'translate(' + ((i - 2.5) * 10) + 'px,230px) scale(.4)'; el.style.opacity = '0'; }); });
    at(300, function () { $('#obar').style.width = '20%'; });
    at(1800, function () { $('#omsg').textContent = 'Whisk, whisk, whisk!'; $('.wh', o).classList.add('on'); AU.sfx('whisk'); $('#obar').style.width = '45%'; });
    at(2200, function () { AU.sfx('whisk'); });
    at(2700, function () { $('.wh', o).classList.remove('on'); o.classList.add('inoven'); $('#omsg').textContent = 'Into the oven it goes…'; AU.sfx('sizzle'); $('#obar').style.width = '70%'; });
    at(3500, function () { $('#omsg').textContent = 'Smells yummy!'; $('#obar').style.width = '92%'; });
    at(4300, finish);
    var done = false;
    function finish() {
      if (done) return; done = true; timers.forEach(clearTimeout);
      $('#obar').style.width = '100%'; AU.sfx('ding'); o.classList.add('inoven'); $('.oven', o).style.opacity = '.25'; items.forEach(function (el) { el.style.display = 'none'; }); $('.bowl', o).style.display = 'none';
      $('#omsg').textContent = 'Ding! Your game is ready!'; setTitle(title(r), 'Fresh from the oven');
      var cake = $('.cake', o); cake.classList.add('on'); var cc = $('#cakeCv'); loopAnim(function (t) { drawThumb(cc, r, t); });
      for (var i = 0; i < 16; i++) { var s = document.createElement('span'); s.className = 'sparkle'; s.textContent = ['✨', '⭐', '💖', '🌟'][i % 4]; var a = i / 16 * Math.PI * 2; s.style.left = '50%'; s.style.top = '45%'; s.style.setProperty('--x', Math.cos(a) * 170 + 'px'); s.style.setProperty('--y', Math.sin(a) * 150 + 'px'); s.style.animationDelay = (i % 4) * .06 + 's'; o.appendChild(s); }
      var sk = $('.skip', o); sk.remove();
      var acts = document.createElement('div'); acts.className = 'acts'; acts.style.cssText = 'justify-content:center;margin-top:12px';
      acts.innerHTML = '<button class="btn pink" data-o="taste">😋 Taste it!</button><button class="btn soft" data-o="name">🏷️ Name it</button><button class="btn butter" data-o="shelf">🍰 My Bakery</button>';
      o.appendChild(acts);
      if (first) setTimeout(function () { if (st.screen === 'oven') nameDialog(r, function () { putRec(r); $('#cakeT').textContent = title(r); }); }, 900);
    }
    st.screen = 'oven';
    o.onclick = function (e) { var b = e.target.closest('[data-o]'); if (!b) return; AU.unlock();
      if (b.dataset.o === 'skip') finish();
      if (b.dataset.o === 'taste') { AU.sfx('step'); st.from = 'shelf'; go('play'); }
      if (b.dataset.o === 'name') nameDialog(r, function () { putRec(r); $('#cakeT').textContent = title(r); });
      if (b.dataset.o === 'shelf') { AU.sfx('tap'); go('shelf'); } };
  }

  /* ---------- tasting (play) ---------- */
  function vPlay() {
    var r = st.rec, S = EN.SI[r.style];
    setTitle(title(r), S.name);
    var hint = { run: 'Use ◀ ▶ to move and HOP to jump', explore: 'Touch and drag anywhere to walk', maze: 'Touch and drag anywhere to walk', catch: 'Slide your finger to move the bowl', fly: 'Touch and hold where you want to float' }[r.style];
    view.innerHTML = '<div class="play"><canvas id="pc"></canvas>' + (st.from === 'editor' ? '<button class="btn sm butter" data-p="edit" style="position:absolute;right:10px;top:62px;z-index:4">✏️ Back to rolling</button>' : '') +
      (r.style === 'run' ? '<div class="pad l"><button data-k="left" aria-label="Left">◀</button><button data-k="right" aria-label="Right">▶</button></div><div class="pad r"><button class="jump" data-k="jump" aria-label="Hop">HOP</button></div>' : '') +
      '<div class="phint' + (r.style === 'run' ? ' up' : '') + '">' + hint + '</div></div>';
    var g = st.game = new EN.Game($('#pc'), r, { onFinish: function (res) { finished(r, res); } });
    AU.play(r.music);
    $$('[data-k]').forEach(function (b) {
      var k = b.dataset.k;
      function on(e) { e.preventDefault(); AU.unlock(); b.classList.add('on'); if (k === 'jump') g.pressJump(1); else g.input[k] = 1; }
      function off(e) { b.classList.remove('on'); if (k === 'jump') g.pressJump(0); else g.input[k] = 0; }
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    });
    view.onclick = function (e) { var b = e.target.closest('[data-p]'); if (b && b.dataset.p === 'edit') { AU.sfx('tap'); go('editor'); } };
  }
  function finished(r, res) {
    var saved = shelf().filter(function (x) { return x.id === r.id; })[0];
    if (saved) { saved.plays++; saved.best = Math.max(saved.best, res.stars); saveDb(); r.best = saved.best; }
    st.lastRes = res;
    if (INFRAME && window.PGBridge) {
      PGBridge.onContinue = function () { showResult(r, res); };
      PGBridge.onAgain = function () { replay(); };
      PGBridge.finish({ level: EN.SI[r.style].index, levels: STY.length, stars: res.stars });
    } else showResult(r, res);
  }
  function replay() { if (st.screen === 'play') { var from = st.from; go('play'); st.from = from; } }
  function showResult(r, res) {
    if (st.screen !== 'play') return;
    var old = $('.result'); if (old) old.remove();
    var d = document.createElement('div'); d.className = 'result';
    var s = ''; for (var i = 0; i < 3; i++) s += '<span class="' + (i < res.stars ? '' : 'off') + '" style="animation-delay:' + (.2 + i * .15) + 's">⭐</span>';
    d.innerHTML = '<div class="dialog"><div style="font-size:46px">😋</div><h2>Yummy! You did it!</h2><div class="bigstars">' + s + '</div>' +
      '<p class="note">' + (res.bumps ? 'Boings: ' + res.bumps + '. Fewer boings bake more stars.' : 'Not a single boing. Perfect bake!') + '</p>' +
      '<div class="acts"><button class="btn" data-r="again">↻ Taste again</button>' + (st.from === 'editor' ? '<button class="btn butter" data-r="edit">✏️ Keep rolling</button>' : '<button class="btn butter" data-r="change">✏️ Change recipe</button><button class="btn lav" data-r="share">📤 Share</button>') +
      '<button class="btn soft" data-r="shelf">🍰 My Bakery</button></div></div>';
    view.appendChild(d); AU.sfx('ding');
    d.onclick = function (e) { var b = e.target.closest('[data-r]'); if (!b) return; AU.sfx('tap');
      if (b.dataset.r === 'again') replay();
      if (b.dataset.r === 'edit') go('editor');
      if (b.dataset.r === 'change') { st.rec = JSON.parse(JSON.stringify(r)); st.step = 0; go('wiz'); }
      if (b.dataset.r === 'share') shareDialog(r);
      if (b.dataset.r === 'shelf') go('shelf'); };
  }

  /* ---------- dialogs ---------- */
  function dialog(html, onclick) { var o = document.createElement('div'); o.className = 'overlay'; o.innerHTML = '<div class="dialog" role="dialog" aria-modal="true">' + html + '</div>'; view.appendChild(o); o.onclick = function (e) { if (e.target === o) { o.remove(); return; } onclick(e, o); }; return o; }
  function nameDialog(r, done) {
    var t = r.t.slice();
    function paint(o) { $$('.wheel b', o).forEach(function (b, i) { b.textContent = WL[i][t[i]]; }); $('.titleprev', o).textContent = W1[t[0]] + ' ' + W2[t[1]] + ' ' + W3[t[2]]; }
    var o = dialog('<div style="width:70px;margin:0 auto">' + A.SVG.spoon + '</div><h2>Name your game</h2><p class="note">Spin the words to make a title.</p><div class="wheels">' +
      [0, 1, 2].map(function (i) { return '<div class="wheel"><button data-w="' + i + '" data-d="-1" aria-label="Previous word">◀</button><b></b><button data-w="' + i + '" data-d="1" aria-label="Next word">▶</button></div>'; }).join('') +
      '</div><div class="titleprev"></div><div class="acts"><button class="btn lav whisk" data-n="mix">' + A.SVG.whisk + ' Mix</button><button class="btn pink" data-n="ok">✓ Save name</button></div>', function (e, o) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.w) { var i = +b.dataset.w; t[i] = (t[i] + (+b.dataset.d) + WL[i].length) % WL[i].length; AU.sfx('pop'); var wb = $$('.wheel b', o)[i]; wb.classList.add('bump'); setTimeout(function () { wb.classList.remove('bump'); }, 150); paint(o); }
      if (b.dataset.n === 'mix') { t = [rint(W1.length), rint(W2.length), rint(W3.length)]; AU.sfx('whisk'); paint(o); }
      if (b.dataset.n === 'ok') { r.t = t; AU.sfx('ding'); o.remove(); done && done(); }
    });
    paint(o);
  }
  function confirmDialog(msg, yes, fn) {
    dialog('<h2 style="font-size:19px">' + esc(msg) + '</h2><div class="acts"><button class="btn soft" data-c="0">Keep it</button><button class="btn pink" data-c="1">' + esc(yes) + '</button></div>', function (e, o) {
      var b = e.target.closest('[data-c]'); if (!b) return; o.remove(); if (b.dataset.c === '1') { AU.sfx('pop'); fn(); } });
  }
  function shareDialog(r) {
    var code = exportCode(r);
    dialog('<div style="font-size:40px">📤</div><h2>Share your recipe</h2><p class="note">Give this code or file to a friend or grown-up. They can open it in their own Game Bakery. Nothing is sent over the internet.</p>' +
      '<textarea class="code" readonly id="codeBox">' + code + '</textarea><div class="acts"><button class="btn" data-s="copy">📋 Copy code</button><button class="btn lav" data-s="file">💾 Save as file</button><button class="btn soft" data-s="close">Done</button></div>', function (e, o) {
      var b = e.target.closest('[data-s]'); if (!b) return;
      if (b.dataset.s === 'copy') { var ta = $('#codeBox'); ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) {}
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(function () { toast('Code copied!'); }, function () { if (!ok) toast('Press and hold the code to copy it.'); }); else toast(ok ? 'Code copied!' : 'Press and hold the code to copy it.'); }
      if (b.dataset.s === 'file') { var blob = new Blob([code + '\n'], { type: 'text/plain' }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = title(r).toLowerCase().replace(/[^a-z]+/g, '-') + '.bakery.txt'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 2000); toast('Recipe file saved!'); }
      if (b.dataset.s === 'close') o.remove();
    });
  }
  function importDialog() {
    var o = dialog('<div style="font-size:40px">📥</div><h2>Open a shared recipe</h2><p class="note">Paste a recipe code, or open a recipe file.</p>' +
      '<textarea class="code" id="impBox" placeholder="BAKE1-…" autocomplete="off" autocorrect="off" spellcheck="false"></textarea><div class="err" id="impErr"></div>' +
      '<div class="acts"><button class="btn" data-m="go">🧁 Add to my shelf</button><label class="btn lav" style="cursor:pointer">📂 Open file<input type="file" id="impFile" accept=".txt,text/plain" hidden></label><button class="btn soft" data-m="close">Cancel</button></div>', function (e, o) {
      var b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'close') o.remove();
      if (b.dataset.m === 'go') tryAdd($('#impBox').value, o);
    });
    $('#impFile').addEventListener('change', function (e) { var f = e.target.files && e.target.files[0]; if (!f) return; if (f.size > 100000) { $('#impErr').textContent = 'That file is too big to be a recipe.'; return; } var fr = new FileReader(); fr.onload = function () { tryAdd(String(fr.result), o); }; fr.readAsText(f); });
  }
  function tryAdd(txt, o) {
    var r = importCode(txt); if (!r) { $('#impErr').textContent = 'Hmm, that recipe code doesn\u2019t look right. Try copying it again.'; AU.sfx('bump'); return; }
    putRec(r); o.remove(); AU.sfx('ding'); vShelf(); toast('“' + title(r) + '” is on your shelf!');
  }

  /* ---------- top bar + platform settings ---------- */
  function paintMute() { $('#bMute').textContent = AU.isMuted() ? '🔇' : '🔊'; }
  AU.setMute(!!db.mute); paintMute();
  $('#bMute').onclick = function () { AU.unlock(); db.mute = !AU.isMuted(); AU.setMute(db.mute); saveDb(); paintMute(); if (!db.mute) AU.sfx('tap'); };
  $('#bHome').onclick = function () { AU.unlock(); AU.sfx('tap'); var o = $('.overlay'); if (o) o.remove(); go('shelf'); };
  window.addEventListener('message', function (e) { var d = e.data; if (!d || d.pg !== 1 || e.source !== window.parent) return; if (d.type === 'settings') { AU.setMute(!!d.mute); paintMute(); } });
  document.addEventListener('visibilitychange', function () { if (st.game) st.game.paused = document.hidden; });

  /* hooks for automated checks (no effect on play) */
  window.BK_TEST = { st: st, shelf: shelf, exportCode: exportCode, importCode: importCode, clean: clean, title: title, go: go, fresh: fresh, bake: bake, db: function () { return db; } };
  render();
})();
