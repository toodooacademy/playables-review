/* Puzzle Galaxy platform app: routing, screens, i18n, progress, Well Done modal.
   Plain JavaScript, no build step, no network. Data: games/registry.js, i18n/*.js, js/content.js, js/store.js. */
(function () {
  'use strict';
  var R = window.PG_REGISTRY, L = window.PG_I18N, C = window.PG_CONTENT, S = window.PGStore;
  var LANGS = Object.keys(L);                                  // order follows <script> tags in index.html
  var COLL = {}; R.collections.forEach(function (c) { COLL[c.id] = c; });
  var GAME = {}; R.games.forEach(function (g) { GAME[g.id] = g; if (g.svg) g.icon = '<img class="gico" src="' + g.svg + '" alt="">'; });
  var TOTAL_LEVELS = R.games.reduce(function (a, g) { return a + (g.levels || 1); }, 0);
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var app = $('#app');
  var ui = { sort: 'default', q: '', coll: 'all', skill: '', status: '', lastRoute: '#/home', playing: null, menu: false };

  /* ---------- i18n ---------- */
  function lang() { var l = S.settings().lang; return L[l] ? l : 'en'; }
  function t(key, vars) {
    var s = (L[lang()] && L[lang()][key]) || (L.en && L.en[key]) || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var tt = function (k, v) { return esc(t(k, v)); };

  /* ---------- small sound effects (Web Audio, respects mute) ---------- */
  var ac = null;
  function tone(f, d, at, type) {
    if (S.settings().mute) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + (at || 0);
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0);
      g.gain.exponentialRampToValueAtTime(.12, t0 + .02); g.gain.exponentialRampToValueAtTime(.0005, t0 + d);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d + .05);
    } catch (e) {}
  }
  function chime() { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, .35, i * .1, 'triangle'); }); }
  function tick() { tone(880, .08); }

  /* ---------- mascot: Orbi, a little planet friend ---------- */
  function mascot(cls, mood) {
    var happy = mood === 'cheer';
    return '<svg class="' + (cls || 'mascot') + '" viewBox="0 0 200 200" aria-hidden="true">' +
      '<defs><radialGradient id="ob' + (cls || '') + '" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#b9f3ff"/><stop offset=".55" stop-color="#6fc8f5"/><stop offset="1" stop-color="#4a8fe0"/></radialGradient></defs>' +
      '<ellipse cx="100" cy="186" rx="52" ry="8" fill="#000" opacity=".1"/>' +
      '<path d="M100 40 Q96 22 108 14" stroke="#7c5cf0" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M110 2 l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffc93c" stroke="#f2a20c" stroke-width="2" stroke-linejoin="round"/>' +
      '<ellipse cx="100" cy="112" rx="92" ry="24" fill="none" stroke="#ffb547" stroke-width="10" transform="rotate(-14 100 112)" opacity=".95"/>' +
      '<circle cx="100" cy="108" r="66" fill="url(#ob' + (cls || '') + ')"/>' +
      '<circle cx="62" cy="80" r="9" fill="#fff" opacity=".55"/><circle cx="140" cy="140" r="7" fill="#3f7fd0" opacity=".35"/><circle cx="72" cy="146" r="5" fill="#3f7fd0" opacity=".3"/>' +
      (happy ? '<path d="M70 100 q10 -12 20 0 M110 100 q10 -12 20 0" stroke="#24305e" stroke-width="6" fill="none" stroke-linecap="round"/>'
             : '<ellipse cx="80" cy="100" rx="8" ry="10" fill="#24305e"/><ellipse cx="120" cy="100" rx="8" ry="10" fill="#24305e"/><circle cx="83" cy="96" r="3" fill="#fff"/><circle cx="123" cy="96" r="3" fill="#fff"/>') +
      '<ellipse cx="66" cy="118" rx="9" ry="6" fill="#ff8fb1" opacity=".7"/><ellipse cx="134" cy="118" rx="9" ry="6" fill="#ff8fb1" opacity=".7"/>' +
      '<path d="M86 122 q14 ' + (happy ? 18 : 12) + ' 28 0" stroke="#24305e" stroke-width="5" fill="' + (happy ? '#ff6f91' : 'none') + '" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M8 112 A92 24 0 0 0 192 112" fill="none" stroke="#ffb547" stroke-width="10" stroke-linecap="round" transform="rotate(-14 100 112)"/>' +
      '</svg>';
  }

  /* ---------- helpers ---------- */
  function prof() { return S.active(); }
  function avatar(id) { return C.avatars.find(function (a) { return a.id === id; }) || C.avatars[0]; }
  function avHtml(id, extra) { var x = window.PGRewards && PGRewards.avatarHtml(id); if (x) return '<span class="av av-look ' + (extra || '') + '">' + x + '</span>'; var a = avatar(id); return '<span class="av c-' + a.color + ' ' + (extra || '') + '">' + a.emoji + '</span>'; }
  function gTitle(g) { return t(g.title); }
  function gp(g) { var st = S.gameState(prof(), g.id); var done = Object.keys(st.best).length; return { done: Math.min(done, g.levels), total: g.levels, plays: st.plays, last: st.last, best: st.best }; }
  function status(g) { var p = gp(g); return p.done >= p.total ? 'done' : (p.done > 0 || p.plays > 0) ? 'progress' : 'new'; }
  /* Most played: ranks games by how often this player came back to them (opens + finished levels).
     Counted only in this browser's localStorage, per player. Nothing leaves the device. */
  function playScore(g) { var st = S.gameState(prof(), g.id); return (st.plays | 0) + (st.fin | 0); }
  function mostPlayed(list) {
    return list.map(function (g, i) { return { g: g, s: playScore(g), i: i, l: gp(g).last || 0 }; })
      .sort(function (a, b) { return (b.s > 0) - (a.s > 0) || b.s - a.s || b.l - a.l || a.i - b.i; })
      .map(function (x) { return x.g; });
  }
  /* Home shelves + See all pages. Counts come from js/ranks.js (on-device only, pluggable). */
  var SHELF = { most: ['home.most', 'home.mostEmpty', 'top.mostSub', '🏆'], popular: ['home.popular', 'home.popularEmpty', 'top.popularSub', '🔥'], picks: ['home.picks', 'home.mostEmpty', 'top.picksSub', '💖'] };
  function shelf(kind) {
    var L = window.PGRanks.list(kind, R.games).slice(0, 8), K = SHELF[kind];
    return '<div class="sec-h" data-shelf="' + kind + '"><h2>' + K[3] + ' ' + tt(K[0]) + '</h2><a class="link" href="#/top/' + kind + '">' + tt('home.seeAll') + ' →</a></div>' +
      (L.length ? '<div class="shelf" data-shelfrow="' + kind + '">' + L.map(function (x, i) { var g = x.g, q = gp(g), c = COLL[g.collection];
        return '<div class="card grow mp c-' + c.color + '">' + (kind !== 'picks' ? '<span class="rk">' + (i + 1) + '</span>' : '') + thumb(g) + '<div class="gm"><div class="gt">' + esc(gTitle(g)) + '</div>' + tag(g) +
          '<div class="gp"><div class="bar"><i style="width:' + Math.round(q.done / q.total * 100) + '%"></i></div>' + (kind !== 'picks' ? playsTxt(x.n) + ' · ' : '') + tt('card.levels', q) + '</div></div>' + actionBtn(g) + '</div>'; }).join('') + '</div>'
        : '<div class="card empty mpempty">' + tt(K[1]) + '</div>');
  }
  function vTop(kind) {
    var L = window.PGRanks.list(kind, R.games), K = SHELF[kind];
    return '<section class="phead c-orange"><span class="pi">' + K[3] + '</span><div><h1>' + tt(K[0]) + '</h1><p>' + tt(K[2]) + '</p></div></section>' +
      (L.length ? '<div class="ggrid">' + L.map(function (x, i) { return gameCard(x.g, i + 1, kind === 'picks' ? '' : ' · ' + playsTxt(x.n)); }).join('') + '</div>' : '<div class="card w empty" style="margin-top:14px">' + tt(K[1]) + '</div>');
  }
  function playsTxt(n) { return n === 1 ? tt('card.play1') : tt('card.plays', { n: n }); }
  function collStats(cid) {
    var gs = R.games.filter(function (g) { return g.collection === cid; });
    var played = 0, lv = 0, tot = 0;
    gs.forEach(function (g) { var p = gp(g); if (p.done > 0) played++; lv += p.done; tot += p.total; });
    return { games: gs.length, played: played, levels: lv, total: tot, pct: tot ? Math.round(lv / tot * 100) : 0 };
  }
  function computeStats() {
    var p = prof(), s = { levels: 0, stars: 0, tried: 0, threeStar: false, mastered: 0, minutes: 0, unlocked: 0, allCollections: false };
    if (!p) return s;
    var collHit = {};
    R.games.forEach(function (g) {
      var st = S.gameState(p, g.id), ks = Object.keys(st.best);
      if (st.plays > 0 || ks.length) s.tried++;
      if (ks.length) collHit[g.collection] = 1;
      if (ks.length >= g.levels) s.mastered++;
      ks.forEach(function (k) { s.levels++; s.stars += st.best[k]; if (st.best[k] >= 3) s.threeStar = true; });
    });
    s.allCollections = R.collections.every(function (c) { return c.trial || collHit[c.id]; });
    s.minutes = Math.floor(Object.keys(p.days).reduce(function (a, k) { return a + p.days[k].sec; }, 0) / 60);
    s.unlocked = p.unlocked.length;
    return s;
  }
  function weekDays() {
    var p = prof(), out = [];
    for (var i = 6; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = S.today(d); var v = (p && p.days[k]) || { sec: 0, plays: 0 }; out.push({ dow: d.getDay(), plays: v.plays, sec: v.sec }); }
    return out;
  }
  function checkBadges() {
    var p = prof(); if (!p) return [];
    var s = computeStats(), fresh = C.achievements.filter(function (a) { return !p.ach[a.id] && a.test(s); }).map(function (a) { return a.id; });
    if (fresh.length) S.grantBadges(fresh);
    return fresh;
  }
  function starStr(n) { var h = ''; for (var i = 0; i < 3; i++) h += i < n ? '★' : '<span class="off">★</span>'; return '<span class="stars">' + h + '</span>'; }
  function hashSeed(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function todaysGames() {
    var inProg = R.games.filter(function (g) { return status(g) === 'progress'; }).sort(function (a, b) { return gp(b).last - gp(a).last; }).slice(0, 3);
    var pool = R.games.filter(function (g) { return inProg.indexOf(g) < 0 && status(g) === 'new' && ageOK(g); });
    if (pool.length < 5) pool = pool.concat(R.games.filter(function (g) { return inProg.indexOf(g) < 0 && pool.indexOf(g) < 0; }));
    var seed = hashSeed(S.today() + (prof() ? prof().id : ''));
    pool.sort(function (a, b) { return (hashSeed(a.id + seed) % 997) - (hashSeed(b.id + seed) % 997); });
    var out = inProg.slice(), used = {}; inProg.forEach(function (g) { used[g.collection] = (used[g.collection] || 0) + 1; });
    for (var pass = 0; pass < 3 && out.length < 5; pass++) pool.forEach(function (g) { if (out.length < 5 && out.indexOf(g) < 0 && (used[g.collection] || 0) <= pass) { out.push(g); used[g.collection] = (used[g.collection] || 0) + 1; } });
    return out;
  }
  function actionBtn(g) {
    var s = status(g);
    var cls = s === 'done' ? 'rev' : s === 'progress' ? 'cont' : 'go', key = s === 'done' ? 'btn.review' : s === 'progress' ? 'btn.continue' : 'btn.start';
    return '<button class="btn ' + cls + '" data-play="' + g.id + '">' + tt(key) + '</button>';
  }
  function thumb(g, cls) {
    var c = COLL[g.collection];
    return '<div class="' + (cls || 'thumb') + ' c-' + c.color + '"><img src="' + g.thumb + '" alt="" loading="lazy" onerror="this.remove()"><span class="em">' + g.icon + '</span></div>';
  }
  function tag(g) { var c = COLL[g.collection]; return '<span class="tag c-' + c.color + '">' + tt('coll.' + c.id + '.name') + '</span>'; }

  /* ---------- top nav ---------- */
  function nav(route) {
    var p = prof();
    var tabs = [['#/home', '🏠', t('nav.home')]].concat(window.PGRewards ? [['#/rewards', '🎁', t('nav.rewards')]] : []).concat(R.collections.map(function (c) { return ['#/c/' + c.id, c.icon, t('coll.' + c.id + '.name')]; }))
      .concat([['#/discover', '🔭', t('nav.discover')], ['#/achievements', '🏅', t('nav.achievements')]]);
    return '<header class="nav">' +
      '<a class="brand" href="#/home">' + mascot('brandmark') + '<span class="bt">' + tt('app.name') + '</span></a>' +
      '<nav class="tabs">' + tabs.map(function (x) { var on = route === x[0]; return '<a class="tab' + (x[0].indexOf('#/c/') === 0 ? ' ctab' : '') + (on ? ' on' : '') + '" href="' + x[0] + '"' + (on ? ' aria-current="page"' : '') + ' title="' + esc(x[2]) + '"><span class="ti">' + x[1] + '</span><span class="tl">' + esc(x[2]) + '</span></a>'; }).join('') + '</nav>' +
      '<div class="right">' +
      (p ? '<button class="chip" data-act="profiles" title="' + tt('menu.switch') + '">' + avHtml(p.avatar) + '<span class="nm">' + esc(p.name) + '</span></button>' +
           '<button class="coins" data-act="coins" title="' + tt('nav.coins') + '"><i class="coin"></i><span id="coinN">' + p.coins + '</span></button>' : '') +
      langPill() +
      '<button class="icon-btn" data-act="theme" title="' + tt('nav.theme') + '" aria-label="' + tt('nav.theme') + '">' + (S.settings().theme === 'dark' ? '☀️' : '🌙') + '</button>' +
      '<button class="icon-btn" data-act="search" title="' + tt('nav.search') + '" aria-label="' + tt('nav.search') + '">🔍</button>' +
      '<button class="icon-btn" data-act="menu" title="' + tt('nav.more') + '" aria-label="' + tt('nav.more') + '">⋯</button>' +
      '</div></header>' +
      (ui.menu ? '<div class="menu" id="menu"><button class="mobile-only" data-act="theme">' + (S.settings().theme === 'dark' ? '☀️ ' + tt('theme.light') : '🌙 ' + tt('theme.dark')) + '</button><button class="mobile-only" data-act="search">🔍 ' + tt('nav.search') + '</button><button data-act="settings">⚙️ ' + tt('menu.settings') + '</button><button data-act="profiles">👥 ' + tt('menu.switch') + '</button><button data-act="about">💡 ' + tt('menu.about') + '</button></div>' : '');
  }
  function langPill() {
    return '<div class="langs" role="group" aria-label="' + tt('settings.language') + '">' + LANGS.map(function (l) {
      return '<button data-lang="' + l + '" class="' + (l === lang() ? 'on' : '') + '" title="' + esc(L[l]._meta.name) + '">' + esc(L[l]._meta.short) + '</button>'; }).join('') + '</div>';
  }

  /* ---------- screens ---------- */
  /* Personalized from the intro: favorite collections first, a 'Picked for you' shelf, age filter (on-device only). */
  function likes() { return window.PGOnboard ? PGOnboard.likes(prof()) : []; }
  function liked(cid) { return likes().indexOf(cid) >= 0; }
  function ageOK(g) { return !window.PGOnboard || PGOnboard.ageOK(g, prof()); }
  function likedFirst(list) { var lk = likes(); return list.map(function (c, i) { return { c: c, k: lk.indexOf(c.id) < 0 ? 99 + i : lk.indexOf(c.id) }; }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.c; }); }
  function forYou() {
    var lk = likes(); if (!lk.length) return '';
    var seed = hashSeed(S.today() + prof().id + 'fy');
    var pool = R.games.filter(function (g) { return lk.indexOf(g.collection) >= 0 && ageOK(g) && status(g) !== 'done'; })
      .sort(function (a, b) { return (hashSeed(a.id + seed) % 997) - (hashSeed(b.id + seed) % 997); });
    var out = [], per = {};                                  // mix the chosen collections evenly
    for (var pass = 0; pass < 8 && out.length < 8; pass++) pool.forEach(function (g) { if (out.length < 8 && out.indexOf(g) < 0 && (per[g.collection] || 0) <= pass) { out.push(g); per[g.collection] = (per[g.collection] || 0) + 1; } });
    if (!out.length) return '';
    return '<div class="sec-h" data-shelf="foryou"><h2>💖 ' + tt('home.forYou') + '</h2><small style="color:var(--muted);font-weight:800">' + tt('home.forYouSub') + '</small></div><div class="shelf" data-shelfrow="foryou">' +
      out.map(function (g) { var q = gp(g), c = COLL[g.collection]; return '<div class="card grow mp c-' + c.color + '">' + thumb(g) + '<div class="gm"><div class="gt">' + esc(gTitle(g)) + '</div>' + tag(g) + '<div class="gp"><div class="bar"><i style="width:' + Math.round(q.done / q.total * 100) + '%"></i></div>' + tt('card.levels', q) + '</div></div>' + actionBtn(g) + '</div>'; }).join('') + '</div>';
  }
  /* Game Bakery (Try it out): a home card that opens the game builder */
  function bakePromo() {
    var g = GAME['bake-your-game']; if (!g || !COLL[g.collection]) return '';
    return '<a class="card bakecard" href="#/play/bake-your-game"><img src="' + g.thumb + '" alt="" onerror="this.remove()"><div class="bk"><span class="trialb">🧪 ' + tt('coll.trial') + '</span><h2>' + tt('home.bakeTitle') + '</h2><p>' + tt('home.bakeText') + '</p><span class="btn go">🧁 ' + tt('home.bakeBtn') + '</span></div></a>';
  }
  function vHome() {
    var p = prof(), st = computeStats(), wk = weekDays();
    var pct = Math.round(st.levels / TOTAL_LEVELS * 100);
    var weekPlays = wk.reduce(function (a, d) { return a + d.plays; }, 0), weekMin = Math.floor(wk.reduce(function (a, d) { return a + d.sec; }, 0) / 60);
    var maxP = Math.max(1, Math.max.apply(null, wk.map(function (d) { return d.plays; })));
    var R2 = 48, CIRC = 2 * Math.PI * R2;
    var h = '<section class="banner"><div><h1>' + tt('home.hello', { name: p.name }) + ' 👋</h1><p>' + tt('home.welcome') + '</p>' + (window.PGRewards ? PGRewards.heroButton() : '') + '</div>' +
      '<div class="dots"><span style="left:46%;top:18%">✦</span><span style="left:58%;top:70%;animation-delay:.8s">✦</span><span style="left:70%;top:24%;animation-delay:1.4s">★</span></div>' + mascot('mascot') + '</section>';
    if (window.PGRewards) h += PGRewards.homeStrip();
    h += '<div class="sec-h"><h2>' + tt('home.collections') + '</h2><a class="link" href="#/discover">' + tt('home.seeAll') + ' →</a></div><div class="colls">' +
      likedFirst(R.collections).map(function (c) { var cs = collStats(c.id), lk = liked(c.id); return '<a class="coll c-' + c.color + (lk ? ' liked' : '') + '" href="#/c/' + c.id + '"><span class="ci">' + c.icon + '</span>' + (c.trial ? '<span class="trialb">' + tt('coll.trial') + '</span>' : '') + (lk ? '<span class="yourpick">💖 ' + tt('home.yourPick') + '</span>' : '') + '<b>' + tt('coll.' + c.id + '.name') + '</b><small>' + tt('coll.played', { done: cs.played, total: cs.games }) + '</small><div class="bar"><i style="width:' + cs.pct + '%"></i></div></a>'; }).join('') + '</div>';
    h += forYou();
    h += bakePromo();
    h += shelf('most', '🏆') + shelf('popular', '🔥') + shelf('picks', '💖');
    h += '<div class="cols"><div><div class="sec-h"><h2>' + tt('home.today') + '</h2></div><div class="glist">' +
      todaysGames().map(function (g) { var q = gp(g), c = COLL[g.collection]; return '<div class="card grow c-' + c.color + '">' + thumb(g) + '<div class="gm"><div class="gt">' + esc(gTitle(g)) + '</div>' + tag(g) + '<div class="gp"><div class="bar"><i style="width:' + Math.round(q.done / q.total * 100) + '%"></i></div>' + tt('card.levels', q) + '</div></div>' + actionBtn(g) + '</div>'; }).join('') + '</div></div>';
    h += '<div><div class="sec-h"><h2>' + tt('home.progress') + '</h2></div><div class="widgets">' +
      '<div class="card w"><div class="ringrow"><svg class="ring" viewBox="0 0 120 120"><circle cx="60" cy="60" r="' + R2 + '" fill="none" stroke="var(--track)" stroke-width="13"/><circle cx="60" cy="60" r="' + R2 + '" fill="none" stroke="var(--accent)" stroke-width="13" stroke-linecap="round" stroke-dasharray="' + (CIRC * pct / 100).toFixed(1) + ' ' + CIRC.toFixed(1) + '" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-size="26">' + pct + '%</text></svg>' +
      '<div><h3 style="margin:0 0 4px">' + tt('stats.overall') + '</h3><div style="font-size:26px;font-weight:900">' + st.levels + ' <span style="font-size:15px;color:var(--muted)">/ ' + TOTAL_LEVELS + '</span></div><div style="margin-top:6px">' + starStr(3) + ' <b>' + st.stars + '</b></div></div></div></div>' +
      '<div class="minis"><div class="mini c-blue"><b>' + weekPlays + '</b><small>' + tt('stats.week') + '</small><div class="wk">' + wk.map(function (d) { return '<i style="height:' + Math.max(8, d.plays / maxP * 100) + '%"></i>'; }).join('') + '</div><div class="wkl">' + wk.map(function (d) { return '<span>' + tt('day.' + d.dow) + '</span>'; }).join('') + '</div></div>' +
      '<div class="mini c-orange"><b>' + weekMin + '</b><small>' + tt('stats.minutes') + '</small><div style="font-size:34px;margin-top:8px">⏱️</div></div></div>' +
      '<div class="card w"><h3>' + tt('stats.byCollection') + '</h3>' + R.collections.map(function (c) { var cs = collStats(c.id); return '<div class="cbar c-' + c.color + '"><span>' + c.icon + '</span><div><div style="margin-bottom:4px">' + tt('coll.' + c.id + '.name') + '</div><div class="bar"><i style="width:' + cs.pct + '%"></i></div></div><small>' + cs.levels + '/' + cs.total + '</small></div>'; }).join('') + '</div>' +
      '<div class="card w"><h3>' + tt('stats.recent') + '</h3>' + (p.results.length ? p.results.slice(0, 5).map(function (r) { var g = GAME[r.game]; if (!g) return ''; return '<div class="rec c-' + COLL[g.collection].color + '"><span class="em2">' + g.icon + '</span><div class="rt">' + esc(gTitle(g)) + '<small>' + tt('stats.level', { n: r.level + 1 }) + '</small></div>' + starStr(r.stars) + '</div>'; }).join('') : '<div class="empty">' + tt('stats.none') + '</div>') + '</div>' +
      '</div></div></div>';
    return h;
  }
  function gameCard(g, rank, lbl) {
    var q = gp(g), c = COLL[g.collection], s = status(g), sc = rank ? playScore(g) : 0;
    return '<article class="card gcard c-' + c.color + '"><button class="gimg" data-play="' + g.id + '" aria-label="' + esc(gTitle(g)) + '"><img src="' + g.thumb + '" alt="" loading="lazy" onerror="this.remove()"><span class="em">' + g.icon + '</span>' + (s === 'new' ? '<span class="newb">' + tt('card.new') + '</span>' : '') + (c.trial ? '<span class="trialb onimg">' + tt('coll.trial') + '</span>' : '') + ((sc || lbl != null) && rank ? '<span class="rankb">#' + rank + (lbl != null ? lbl : ' · ' + playsTxt(sc)) + '</span>' : '') + '</button>' +
      '<div class="gb"><div class="gt">' + esc(gTitle(g)) + '</div><div>' + tag(g) + '</div><div class="gd">' + tt(g.desc) + '</div>' +
      '<div class="skills">' + g.skills.map(function (k) { return '<span>' + tt('skill.' + k) + '</span>'; }).join('') + '<span>' + tt('card.ages', { a: g.ages }) + '</span></div>' +
      '<div class="gfoot"><div class="bar"><i style="width:' + Math.round(q.done / q.total * 100) + '%"></i></div><small>' + tt('card.levels', q) + '</small>' + actionBtn(g) + '</div></div></article>';
  }
  function vCollection(cid) {
    var c = COLL[cid]; if (!c) return vHome();
    var cs = collStats(cid), gs = R.games.filter(function (g) { return g.collection === cid; });
    return '<section class="phead c-' + c.color + '"><span class="pi">' + c.icon + '</span><div><div class="tag c-' + c.color + '" style="background:var(--card)">' + tt('coll.title') + '</div><h1 style="margin-top:6px">' + tt('coll.' + cid + '.name') + (c.trial ? ' <span class="trialb">' + tt('coll.trial') + '</span>' : '') + '</h1><p>' + tt('coll.' + cid + '.desc') + '</p></div>' +
      '<div class="pmeta">' + tt('coll.games', { n: cs.games }) + '<div class="bar" style="margin:8px 0 4px"><i style="width:' + cs.pct + '%"></i></div><small style="color:var(--muted)">' + tt('card.levels', { done: cs.levels, total: cs.total }) + '</small></div></section>' +
      '<div class="sortbar" role="group" aria-label="' + tt('sort.label') + '"><span>' + tt('sort.label') + '</span><button class="pill' + (ui.sort !== 'most' ? ' on' : '') + '" data-sort="default">' + tt('sort.default') + '</button><button class="pill' + (ui.sort === 'most' ? ' on' : '') + '" data-sort="most">🏆 ' + tt('sort.most') + '</button></div>' +
      '<div class="ggrid">' + (ui.sort === 'most' ? mostPlayed(gs) : gs).map(function (g, i) { return gameCard(g, ui.sort === 'most' ? i + 1 : 0); }).join('') + '</div>';
  }
  function discoverList() {
    var q = ui.q.trim().toLowerCase();
    return R.games.filter(function (g) {
      if (ui.coll !== 'all' && g.collection !== ui.coll) return false;
      if (ui.skill && g.skills.indexOf(ui.skill) < 0) return false;
      if (ui.status && status(g) !== ui.status) return false;
      if (q) { var hay = [t(g.title), t(g.desc), L.en[g.title], L.en[g.desc], t('coll.' + g.collection + '.name')].concat(g.skills.map(function (k) { return t('skill.' + k); })).join(' ').toLowerCase(); if (hay.indexOf(q) < 0) return false; }
      return true;
    });
  }
  function discoverResults() {
    var list = discoverList();
    return '<div class="count">' + tt('discover.count', { n: list.length }) + '</div>' + (list.length ? '<div class="ggrid">' + list.map(function (g) { return gameCard(g); }).join('') + '</div>' : '<div class="card w empty" style="margin-top:14px">🔭 ' + tt('discover.empty') + '</div>');
  }
  function vDiscover() {
    return '<section class="phead c-blue"><span class="pi">🔭</span><div><h1>' + tt('discover.title') + '</h1><p>' + tt('discover.sub') + '</p></div></section>' +
      '<div class="filters"><label class="search">🔍<input id="q" type="search" autocomplete="off" placeholder="' + tt('discover.search') + '" value="' + esc(ui.q) + '" aria-label="' + tt('discover.search') + '"></label>' +
      '<select id="fSkill" aria-label="' + tt('filter.skill') + '"><option value="">' + tt('filter.skill') + '</option>' + R.skills.map(function (k) { return '<option value="' + k + '"' + (ui.skill === k ? ' selected' : '') + '>' + tt('skill.' + k) + '</option>'; }).join('') + '</select>' +
      '<select id="fStatus" aria-label="' + tt('filter.status') + '"><option value="">' + tt('filter.status') + '</option>' + ['new', 'progress', 'done'].map(function (k) { return '<option value="' + k + '"' + (ui.status === k ? ' selected' : '') + '>' + tt('status.' + k) + '</option>'; }).join('') + '</select></div>' +
      '<div class="pills" style="margin-top:12px"><button class="pill all' + (ui.coll === 'all' ? ' on' : '') + '" data-coll="all">' + tt('filter.all') + '</button>' + R.collections.map(function (c) { return '<button class="pill c-' + c.color + (ui.coll === c.id ? ' on' : '') + '" data-coll="' + c.id + '">' + c.icon + ' ' + tt('coll.' + c.id + '.name') + '</button>'; }).join('') + '</div>' +
      '<div id="results">' + discoverResults() + '</div>';
  }
  function vAchievements() {
    var p = prof(), n = C.achievements.filter(function (a) { return p.ach[a.id]; }).length;
    return '<section class="phead c-orange"><span class="pi">🏅</span><div><h1>' + tt('ach.title') + '</h1><p>' + tt('ach.sub') + '</p></div><div class="pmeta">' + tt('ach.count', { n: n, t: C.achievements.length }) + '<div class="bar" style="margin-top:8px;--c:var(--orange)"><i style="width:' + Math.round(n / C.achievements.length * 100) + '%"></i></div></div></section>' +
      '<div class="agrid">' + C.achievements.map(function (a) { var on = !!p.ach[a.id]; return '<div class="card badge c-' + a.color + (on ? '' : ' locked') + '"><div class="medal">' + a.icon + '</div><b>' + tt('ach.' + a.id + '.t') + '</b><small>' + tt('ach.' + a.id + '.d') + '</small><span class="st">' + (on ? '✓ ' + tt('ach.earned') : tt('ach.locked')) + '</span></div>'; }).join('') + '</div>';
  }
  function vSettings() {
    var st = S.settings(), p = prof();
    var h = '<section class="phead c-lavender"><span class="pi">⚙️</span><div><h1>' + tt('settings.title') + '</h1><p>' + tt('settings.aboutText') + '</p></div></section><div class="sgrid">';
    h += '<div class="card w"><div class="srow"><div><b>🔊 ' + tt('settings.sound') + '</b><small>' + tt('settings.soundHint') + '</small></div><button class="switch' + (st.mute ? '' : ' on') + '" data-act="mute" role="switch" aria-checked="' + !st.mute + '" aria-label="' + tt('settings.sound') + '"></button></div>' +
      '<div class="srow"><b>🌗 ' + tt('settings.theme') + '</b><div class="seg"><button data-settheme="light" class="' + (st.theme !== 'dark' ? 'on' : '') + '">☀️ ' + tt('theme.light') + '</button><button data-settheme="dark" class="' + (st.theme === 'dark' ? 'on' : '') + '">🌙 ' + tt('theme.dark') + '</button></div></div>' +
      '<div class="srow"><b>🌐 ' + tt('settings.language') + '</b><div class="seg">' + LANGS.map(function (l) { return '<button data-lang="' + l + '" class="' + (l === lang() ? 'on' : '') + '">' + esc(L[l]._meta.name) + '</button>'; }).join('') + '</div></div></div>';
    h += '<div class="card w"><h3>👥 ' + tt('settings.players') + '</h3>' + S.profiles().map(function (x) { return '<div class="prow">' + avHtml(x.avatar) + '<b>' + esc(x.name) + (x.id === p.id ? ' ✓' : '') + '</b><button class="btn soft" data-edit="' + x.id + '">' + tt('profile.edit') + '</button><button class="btn soft" data-remove="' + x.id + '">' + tt('profile.remove') + '</button></div>'; }).join('') +
      '<div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn go" data-act="addprofile">＋ ' + tt('profile.add') + '</button><button class="btn soft" data-act="reset">' + tt('settings.reset') + '</button></div></div>';
    if (window.PGOnboard) h += PGOnboard.settingsCard();
    h += '<div class="card w" id="avatars"><h3>🎭 ' + tt('settings.avatars') + '</h3><p class="empty" style="margin-top:-6px">' + tt('settings.avatarsHint') + ' <b><i class="coin" style="vertical-align:-3px"></i> ' + p.coins + '</b></p><div class="shop">' + C.avatars.map(function (a) {
      var own = !a.cost || p.unlocked.indexOf(a.id) >= 0, wearing = p.avatar === a.id, b;
      if (wearing) b = '<button class="btn" disabled>' + tt('avatar.using') + '</button>';
      else if (own) b = '<button class="btn go" data-wear="' + a.id + '">' + tt('avatar.use') + '</button>';
      else if (p.coins >= a.cost) b = '<button class="btn cont" data-unlock="' + a.id + '">' + tt('avatar.unlock', { n: a.cost }) + '</button>';
      else b = '<button class="btn soft" disabled>🔒 ' + a.cost + '</button><small>' + tt('avatar.need', { n: a.cost - p.coins }) + '</small>';
      return '<div class="shopit">' + avHtml(a.id) + b + '</div>'; }).join('') + '</div></div>';
    h += '<div class="card w" id="about"><h3>💡 ' + tt('settings.about') + '</h3><p style="color:var(--muted);font-weight:700;margin:0">' + tt('settings.aboutText') + '</p><p style="color:var(--muted);font-weight:700;font-size:13px">© KHM Family Co, LLC</p></div></div>';
    return h;
  }
  function vPicker(edit) {
    var ps = S.profiles(), adding = edit === 'new' || !ps.length, editing = edit && edit !== 'new' ? ps.find(function (x) { return x.id === edit; }) : null;
    var h = '<div class="picker view"><div class="ptop"><span class="brand">' + mascot('brandmark') + '<span>' + tt('app.name') + '</span></span><div class="right">' + langPill() +
      '<button class="icon-btn" data-act="theme" aria-label="' + tt('nav.theme') + '">' + (S.settings().theme === 'dark' ? '☀️' : '🌙') + '</button></div></div>' + mascot('mascot') +
      '<h1>' + (editing ? esc(editing.name) : tt(adding ? 'profile.new' : 'profile.who')) + '</h1><div class="note">🔒 ' + tt('profile.privacy') + '</div>';
    if (adding || editing) {
      var cur = editing ? editing.avatar : 'fox', owned = editing ? editing.unlocked : [];
      h += '<form class="card pform" id="pform" autocomplete="off"><label for="pname">' + tt('profile.name') + '</label><input type="text" id="pname" maxlength="16" value="' + (editing ? esc(editing.name) : '') + '" autocomplete="off">' +
        '<label style="margin-top:16px">' + tt('profile.pickAvatar') + '</label><div class="avgrid">' + C.avatars.map(function (a) { var ok = !a.cost || owned.indexOf(a.id) >= 0; return '<button type="button" class="avpick' + (a.id === cur ? ' on' : '') + '" data-av="' + a.id + '"' + (ok ? '' : ' disabled title="🔒 ' + a.cost + '"') + '>' + avHtml(a.id) + '</button>'; }).join('') + '</div>' +
        '<div class="err" id="perr"></div><div class="formacts">' + (ps.length ? '<button type="button" class="btn soft" data-act="cancelform">' + tt('btn.cancel') + '</button>' : '') + '<button class="btn go" type="submit" data-editing="' + (editing ? editing.id : '') + '">' + tt(editing ? 'btn.save' : 'profile.go') + ' ✨</button></div></form>';
    } else {
      h += '<div class="plist">' + ps.map(function (x) { return '<button class="ptile" data-pick="' + x.id + '">' + avHtml(x.avatar) + esc(x.name) + '</button>'; }).join('') + '<button class="ptile add" data-act="addprofile"><span class="av">＋</span>' + tt('profile.add') + '</button></div>';
    }
    return h + '</div>';
  }
  function vPlayer(id) {
    var g = GAME[id]; if (!g) return '';
    var q = gp(g);
    return '<div class="player"><div class="pbar"><button class="btn soft" data-act="back">← ' + tt('btn.back') + '</button><div class="pt"><span>' + g.icon + '</span>' + esc(gTitle(g)) + ' <small>' + tt('card.levels', q) + '</small></div>' +
      '<span class="coins"><i class="coin"></i><span id="coinN2">' + prof().coins + '</span></span></div>' +
      '<div class="pframe"><div class="ploading">' + tt('play.loading') + '</div><iframe id="gameFrame" title="' + esc(gTitle(g)) + '" src="' + g.file + '" allow="autoplay"></iframe></div></div>';
  }

  /* ---------- render + routing ---------- */
  function route() { return location.hash || '#/home'; }
  function render(opts) {
    var r = route(), p = prof();
    document.documentElement.lang = lang();
    document.documentElement.dataset.theme = S.settings().theme === 'dark' ? 'dark' : 'light';
    document.title = t('app.name');
    if (window.PGOnboard && PGOnboard.intercept()) { ui.playing = null; return; }   /* intro scenes + parent account (js/onboard.js) */
    var m;
    if (!p || r.indexOf('#/profiles') === 0) { var e = r.split('/')[2]; app.innerHTML = vPicker(e); bindPicker(); return; }
    if ((m = r.match(/^#\/play\/([\w-]+)/)) && GAME[m[1]]) {
      if (ui.playing !== m[1]) { ui.playing = m[1]; S.noteOpen(m[1]); clearToasts(); app.innerHTML = vPlayer(m[1]); bindFrame(); }
      return;
    }
    ui.playing = null;
    var body, key = r, rw = window.PGRewards && PGRewards.view(r);
    if (rw) { body = rw.body; key = rw.key; }
    else if ((m = r.match(/^#\/c\/([\w-]+)/))) body = vCollection(m[1]);
    else if ((m = r.match(/^#\/top\/(most|popular|picks)$/))) { key = '#/home'; body = vTop(m[1]); }
    else if (r === '#/discover') body = vDiscover();
    else if (r === '#/achievements') body = vAchievements();
    else if (r.indexOf('#/settings') === 0) body = vSettings();
    else { key = '#/home'; body = vHome(); }
    ui.lastRoute = r;
    var html = nav(key) + '<main><div class="view">' + body + '</div></main>';
    if (opts && opts.fade) { app.classList.add('fade-out'); setTimeout(function () { app.innerHTML = html; app.classList.remove('fade-out'); after(r); }, 160); }
    else { app.innerHTML = html; after(r); }
  }
  function after(r) {
    var on = document.querySelector('.tabs .tab.on'), tb = document.querySelector('.tabs');
    if (on && tb && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = Math.max(0, on.offsetLeft - tb.clientWidth / 2 + on.offsetWidth / 2);
    if (r === '#/discover') bindDiscover();
    if (window.PGRewards) PGRewards.after(r);
    var sub = r.split('/')[2]; if (r.indexOf('#/settings') === 0 && sub) { var el = document.getElementById(sub); if (el) el.scrollIntoView({ block: 'start' }); }
  }
  window.addEventListener('hashchange', function () { ui.menu = false; render(); window.scrollTo(0, 0); });

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-sort],[data-act],[data-lang],[data-settheme],[data-play],[data-coll],[data-pick],[data-edit],[data-remove],[data-wear],[data-unlock],[data-av],[data-obset]');
    if (ui.menu && !(el && el.dataset.act === 'menu')) { ui.menu = false; var mm = $('#menu'); if (mm) mm.remove(); }
    if (!el) return;
    var d = el.dataset;
    if (d.sort) { ui.sort = d.sort === 'most' ? 'most' : 'default'; tick(); render(); return; }
    if (d.lang) { S.setSetting('lang', d.lang); tick(); render({ fade: true }); return; }
    if (d.settheme) { S.setSetting("theme", d.settheme); render(); return; }
    if (d.play) { tick(); location.hash = '#/play/' + d.play; return; }
    if (d.coll) { ui.coll = d.coll; document.querySelectorAll('[data-coll]').forEach(function (b) { b.classList.toggle('on', b.dataset.coll === ui.coll); }); $('#results').innerHTML = discoverResults(); return; }
    if (d.pick) { S.setActive(d.pick); tick(); location.hash = '#/home'; render(); return; }
    if (d.obset) { tick(); PGOnboard.settingsClick(d.obset); return; }
    if (d.av) { document.querySelectorAll('.avpick').forEach(function (b) { b.classList.toggle('on', b === el); }); return; }
    if (d.edit) { location.hash = '#/profiles/' + d.edit; return; }
    if (d.remove) { var rp = S.profiles().find(function (x) { return x.id === d.remove; }); ask(t('profile.confirmRemove', { name: rp.name }), function () { S.removeProfile(rp.id); render(); }); return; }
    if (d.wear) { S.updateProfile(prof().id, { avatar: d.wear }); render(); return; }
    if (d.unlock) { var a = avatar(d.unlock); if (S.unlockAvatar(a.id, a.cost)) { chime(); badgeToasts(checkBadges()); render(); } return; }
    switch (d.act) {
      case 'theme': S.setSetting('theme', S.settings().theme === 'dark' ? 'light' : 'dark'); render(); break;
      case 'search': if (route() !== '#/discover') location.hash = '#/discover'; setTimeout(function () { var q = $('#q'); if (q) q.focus(); }, 60); break;
      case 'menu': ui.menu = !ui.menu; render(); break;
      case 'settings': location.hash = '#/settings'; break;
      case 'about': location.hash = '#/settings/about'; if (route() === '#/settings/about') render(); break;
      case 'coins': location.hash = '#/settings/avatars'; break;
      case 'profiles': location.hash = '#/profiles'; break;
      case 'addprofile': location.hash = '#/profiles/new'; break;
      case 'cancelform': location.hash = '#/profiles'; render(); break;
      case 'mute': S.setSetting('mute', !S.settings().mute); sendSettings(); render(); tick(); break;
      case 'reset': ask(t('settings.confirmReset', { name: prof().name }), function () { S.resetProgress(prof().id); render(); }); break;
      case 'back': ui.playing = null; location.hash = ui.lastRoute || '#/home'; badgeToasts(takeHeld()); break;
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ui.menu) { ui.menu = false; render(); } });
  function bindDiscover() {
    var q = $('#q'); q.addEventListener('input', function () { ui.q = q.value; $('#results').innerHTML = discoverResults(); });
    $('#fSkill').addEventListener('change', function (e) { ui.skill = e.target.value; $('#results').innerHTML = discoverResults(); });
    $('#fStatus').addEventListener('change', function (e) { ui.status = e.target.value; $('#results').innerHTML = discoverResults(); });
  }
  function bindPicker() {
    var f = $('#pform'); if (!f) return;
    var inp = $('#pname'); setTimeout(function () { inp.focus(); }, 50);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = inp.value.replace(/\s+/g, ' ').trim().slice(0, 16), av = ($('.avpick.on') || {}).dataset;
      if (!name) { $('#perr').textContent = t('profile.needName'); inp.focus(); return; }
      var editing = f.querySelector('[data-editing]').dataset.editing;
      if (editing) { S.updateProfile(editing, { name: name, avatar: av ? av.av : ((S.profiles().find(function (x) { return x.id === editing; }) || {}).avatar || 'fox') }); location.hash = '#/settings'; }
      else { S.addProfile(name, av ? av.av : 'fox'); location.hash = '#/home'; }
      chime(); setTimeout(render, 0);
    });
  }
  function ask(text, yes) {
    var o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = '<div class="dialog" role="dialog" aria-modal="true"><p style="font-size:18px;font-weight:900;margin:0 0 18px">' + esc(text) + '</p><div class="acts" style="display:flex;gap:10px;justify-content:center"><button class="btn soft" data-x="0">' + tt('btn.cancel') + '</button><button class="btn" data-x="1" style="background:var(--pink);box-shadow:0 4px 0 #b84a6e">' + tt('btn.ok') + '</button></div></div>';
    o.addEventListener('click', function (e) { var b = e.target.closest('[data-x]'); if (!b && e.target !== o) return; o.remove(); if (b && b.dataset.x === '1') yes(); });
    document.body.appendChild(o);
  }

  /* ---------- game frame + progress bridge ---------- */
  function frameWin() { var f = $('#gameFrame'); return f && f.contentWindow; }
  function sendSettings() { var w = frameWin(); if (w) w.postMessage({ pg: 1, type: 'settings', mute: !!S.settings().mute }, '*'); }
  function bindFrame() {
    var f = $('#gameFrame');
    f.addEventListener('load', function () { var l = $('.ploading'); if (l) l.remove(); sendSettings(); });
  }
  window.addEventListener('message', function (e) {
    var d = e.data; if (!d || d.pg !== 1 || e.source !== frameWin() || !ui.playing) return;
    if (d.type === 'ready') sendSettings();
    if (d.type === 'finish' && d.game === ui.playing) onFinish(d);
  });
  function onFinish(d) {
    var g = GAME[ui.playing]; if (!g) return;
    if (d.levels && d.levels !== g.levels) g.levels = d.levels;          // trust the game's own level count
    var res = S.recordFinish(g.id, d.level | 0, d.stars | 0) || { coins: 0 };
    var fresh = checkBadges(), q = gp(g);
    var c1 = $('#coinN2'); if (c1) c1.textContent = prof().coins;
    var pt = $('.pbar .pt small'); if (pt) pt.textContent = t('card.levels', q);
    wellDone(g, d, res, q, fresh);
  }
  function wellDone(g, d, res, q, fresh) {
    var o = document.createElement('div'); o.className = 'overlay'; o.id = 'welldone';
    var burst = ''; for (var i = 0; i < 18; i++) { var ang = i / 18 * Math.PI * 2, dist = 140 + (i % 3) * 40; burst += '<span style="--x:' + Math.round(Math.cos(ang) * dist) + 'px;--y:' + Math.round(Math.sin(ang) * dist) + 'px;--r:' + (i * 40) + 'deg;animation-delay:' + (.15 + (i % 4) * .05) + 's">' + ['⭐', '✨', '🌟'][i % 3] + '</span>'; }
    var st = ''; for (var k = 0; k < 3; k++) st += '<span class="' + (k < d.stars ? '' : 'off') + '" style="animation-delay:' + (.35 + k * .18) + 's">⭐</span>';
    var sparks = [[-6, 18], [104, 10], [-10, 70], [102, 64], [8, 96], [90, 96]].map(function (q, j) { return '<span class="spark" style="left:' + q[0] + '%;top:' + q[1] + '%;animation-delay:' + (j * .3) + 's">' + (j % 2 ? '✨' : '⭐') + '</span>'; }).join('');
    o.innerHTML = '<div class="rays"></div><div class="wd-shell">' + mascot('mascot', 'cheer') +
      '<div class="dialog wd" role="dialog" aria-modal="true" aria-label="' + tt('modal.welldone') + '">' + sparks + '<div class="burst">' + burst + '</div>' +
      '<div class="wd-body"><h2>' + tt('modal.welldone') + '</h2><p class="sub">' + tt('modal.did') + '</p><div class="bigstars">' + st + '</div>' +
      '<div class="gain"><i class="coin"></i>' + tt('modal.coins', { n: res.coins }) + '</div>' +
      '<div class="meta">' + g.icon + ' ' + esc(gTitle(g)) + ' · ' + tt('modal.levelOf', { n: (d.level | 0) + 1, t: g.levels }) + '</div></div>' +
      '<div class="wd-foot">' +
      (q.done >= q.total ? '<div class="alldone">🏆 ' + tt('modal.allDone') + '</div>' : '') +
      '<div class="acts"><button class="btn soft" data-wd="again">↻ ' + tt('modal.again') + '</button><button class="btn go" data-wd="continue">' + tt('modal.continue') + ' ▶</button></div></div></div></div>';
    var shown = uniqueIds((fresh || []).concat(takeHeld()));
    var maxBadges = 4;
    if (shown.length) {
      var extra = shown.length - maxBadges;
      var foot = o.querySelector('.wd-foot');
      var done = foot.querySelector('.alldone');
      var html = '<div class="wd-badges"><b>' + tt('ach.new') + '</b><div class="wd-brow">' +
        shown.slice(0, maxBadges).map(function (id) {
          var a = C.achievements.find(function (x) { return x.id === id; }) || { icon: '🏅' };
          return '<div>' + a.icon + '<span>' + tt('ach.' + id + '.t') + '</span></div>';
        }).join('') + (extra > 0 ? '<div class="wd-more"><span class="wd-more-n">+' + extra + '</span><span>' + tt('ach.more', { n: extra }) + '</span></div>' : '') + '</div></div>';
      if (done) done.insertAdjacentHTML('beforebegin', html);
      else foot.insertAdjacentHTML('afterbegin', html);
    }
    document.body.appendChild(o); chime();
    o.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wd]'); if (!b) return;
      o.remove(); var w = frameWin(); if (w) w.postMessage({ pg: 1, type: b.dataset.wd }, '*');
      /* Badges stay on the Well Done card. Do not start a toast parade over the next level. */
    });
  }
  /* Badge toasts: never more than one on screen, never over an open game (queued until Well Done or leaving play).
     The toast itself uses pointer-events:none (except a small close button) so it cannot swallow taps. */
  var toastQueue = [], toastTimer = null, heldBadges = [];
  function uniqueIds(ids) {
    var s = {}; return (ids || []).filter(function (id) { if (!id || s[id]) return false; s[id] = 1; return true; });
  }
  function takeHeld() { var h = heldBadges; heldBadges = []; return h; }
  function gameBlocksToast() { return !!ui.playing && !document.getElementById('welldone'); }
  function clearToasts() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    document.querySelectorAll('.toast').forEach(function (t) { t.remove(); });
  }
  function badgeToasts(ids, opts) {
    ids = uniqueIds(ids); if (!ids.length) return;
    if (!(opts && opts.force) && gameBlocksToast()) {
      ids.forEach(function (id) { if (heldBadges.indexOf(id) < 0) heldBadges.push(id); });
      return;
    }
    ids.forEach(function (id) { if (toastQueue.indexOf(id) < 0) toastQueue.push(id); });
    kickToast(!!(opts && opts.force));
  }
  function kickToast(forceOne) {
    if (document.querySelector('.toast')) return;
    if (!forceOne && gameBlocksToast()) return;
    var id = toastQueue.shift(); if (!id) return;
    var a = C.achievements.find(function (x) { return x.id === id; }) || { icon: '🏅' };
    var tdiv = document.createElement('div');
    tdiv.className = 'toast'; tdiv.setAttribute('role', 'status');
    tdiv.innerHTML = '<span style="font-size:26px;flex:none;line-height:1">' + a.icon + '</span><div style="min-width:0"><small style="color:var(--muted)">' + tt('ach.new') + '</small><div>' + tt('ach.' + id + '.t') + '</div></div>' +
      '<button type="button" class="toast-close" data-toast-close aria-label="' + tt('btn.close') + '">×</button>';
    document.body.appendChild(tdiv);
    var done = function () {
      if (tdiv.parentNode) tdiv.remove();
      if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
      kickToast(false); /* later toasts in the queue respect the in-game hold */
    };
    tdiv.querySelector('[data-toast-close]').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); done(); });
    toastTimer = setTimeout(done, 2600);
  }
  window.PG_APP = { render: render, badgeToasts: badgeToasts };
  window.PG_TEST = { finish: function (stars, level) { if (ui.playing) onFinish({ level: level || 0, stars: stars || 3, levels: GAME[ui.playing].levels }); }, badgeToasts: badgeToasts, heldBadges: function () { return heldBadges.slice(); }, toastCount: function () { return document.querySelectorAll('.toast').length; }, clearToasts: clearToasts,
    showWellDone: function (badgeIds, opts) {
      opts = opts || {};
      var g = (ui.playing && GAME[ui.playing]) || R.games.filter(function (x) { return x.svg; })[0] || R.games[0];
      if (!g) return false;
      var existing = document.getElementById('welldone'); if (existing) existing.remove();
      var savedHeld = heldBadges; heldBadges = [];
      var q = gp(g);
      if (opts.allDone) q = { done: g.levels, total: g.levels, plays: q.plays, last: q.last, best: q.best };
      wellDone(g, { level: 0, stars: 3, levels: g.levels }, { coins: 12 }, q, badgeIds || []);
      heldBadges = savedHeld;
      return true;
    } };

  /* minutes played: count seconds while a game is open and the page is visible */
  var pendingSec = 0;
  setInterval(function () {
    if (ui.playing && !document.hidden) pendingSec++;
    if (pendingSec >= 15) { S.addSeconds(pendingSec); pendingSec = 0; var f = checkBadges(); if (f.length) badgeToasts(f); /* held while a game is open */ }
  }, 1000);
  window.addEventListener('pagehide', function () { if (pendingSec) { S.addSeconds(pendingSec); pendingSec = 0; } });

  if (window.PGOnboard) PGOnboard.init({ t: t, esc: esc, mascot: mascot, chime: chime, tick: tick, render: render, app: app, langPill: langPill });
  render();
})();
