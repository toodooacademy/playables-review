/* Puzzle Galaxy rewards: points, player levels, badges (bronze/silver/gold), sticker album and packs,
   leaderboard (top 10 + "you are #N") and sticker trading between players on this device.
   Plain JavaScript, no build step, NO NETWORK. Everything is saved in this browser's localStorage under
   "puzzleGalaxy.rewards.v1" (per profile id), next to the platform's own "puzzleGalaxy.v1".
   Load order (index.html): i18n, i18n/rewards/*, registry, content, store, rewards-data, rewards, app.

   How it hooks in (no game changes needed):
   - Wraps PGStore.recordFinish, so ANY game that calls PGBridge.finish earns points automatically.
   - Wraps PGStore.grantBadges, so each new badge gives sticker packs.
   - Replaces PG_CONTENT.achievements with the tiered badges (old badge ids are kept, earned ones stay earned).
   - app.js calls PGRewards.view(route), .after(route), .avatarHtml(id), .homeStrip(), .heroButton().

   Online later: everything that would need a server goes through PGRewards.backend (see LocalBackend).
   An online backend must implement the same methods and may only be switched on after verified
   parental consent (COPPA). It should send nicknames (word combos) and numbers only, never names. */
(function () {
  'use strict';
  var S = window.PGStore, R = window.PG_REGISTRY, L = window.PG_I18N, C = window.PG_CONTENT, D = window.PG_REWARDS_DATA;
  if (!S || !R || !D || !C) return;
  var KEY = 'puzzleGalaxy.rewards.v1';
  var PACK_POINTS = 300, PACK_SIZE = 3;
  var RULES = [['star', 10], ['firstClear', 20], ['better', 15], ['replay', 5], ['newGame', 30], ['newColl', 50], ['hello', 25]];
  var RULE = {}; RULES.forEach(function (r) { RULE[r[0]] = r[1]; });
  var SWAP_COST = { common: 3, rare: 5, shiny: 8 };
  var TITLES = [[1, 'sprout'], [3, 'moon'], [5, 'comet'], [8, 'captain'], [12, 'planet'], [16, 'hero'], [20, 'legend'], [25, 'nova']];
  var PALS = [['hazel', 150], ['pip', 400], ['biscuit', 800], ['sunny', 1300], ['shield', 2000], ['spark', 3000], ['zoom', 4200], ['comet', 6000], ['luna', 8500], ['jumbo', 12000]];
  var STK = {}, SER = {}, ACH = {};
  D.stickers.forEach(function (s) { STK[s.id] = s; });
  D.series.forEach(function (s) { SER[s.id] = s; s.list = D.stickers.filter(function (x) { return x.series === s.id; }); });
  var GAME = {}; R.games.forEach(function (g) { GAME[g.id] = g; });

  /* ---------- i18n ---------- */
  function lang() { var l = S.settings().lang; return L[l] ? l : 'en'; }
  function t(k, v) {
    var s = (L[lang()] && L[lang()][k]) || (L.en && L.en[k]);
    if (s == null) s = k;
    if (v) s = s.replace(/\{(\w+)\}/g, function (m, x) { return v[x] != null ? v[x] : m; });
    return s;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tt(k, v) { return esc(t(k, v)); }
  function num(n) { return (n | 0).toLocaleString(lang() === 'zh' ? 'zh-CN' : lang() === 'vi' ? 'vi-VN' : 'en-US'); }
  function loc(k, d) { return (L[lang()] && L[lang()][k]) || d; }
  function sName(s) { return loc('stk.' + s.id + '.name', s.name); }
  function sBlurb(s) { return loc('stk.' + s.id + '.blurb', s.blurb); }
  function seName(s) { return loc('series.' + s.id + '.name', s.name); }
  function seStory(s) { return loc('series.' + s.id + '.story', s.story); }

  /* ---------- local save data ---------- */
  var cache = null;
  var db = load();
  function fresh() { return { v: 1, players: {}, classes: [], settings: { pals: true } }; }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.v === 1) { d.players = d.players || {}; d.classes = d.classes || []; d.settings = d.settings || { pals: true }; return d; }
    } catch (e) {}
    return fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} cache = null; }
  function blank() { return { pts: 0, bank: 0, packs: [], opened: 0, stickers: {}, trades: 0, replays: 0, nick: null, look: null, fin: {}, lvl: 1, newIds: [], flags: {}, seasons: {}, views: {}, lookSaves: 0, gifts: 0, classMade: 0, guide: 0, rankViews: 0, shopUses: 0, last: null }; }
  function rp(pid) { var r = db.players[pid]; if (!r) { r = db.players[pid] = blank(); } else if (!r.flags) { var b = blank(); Object.keys(b).forEach(function (k) { if (r[k] === undefined) r[k] = b[k]; }); } return r; }
  function prof(pid) { return S.profiles().find(function (p) { return p.id === pid; }) || null; }

  /* ---------- levels ---------- */
  function need(lv) { return 50 * lv * (lv - 1); }               // total points needed to reach level lv
  function levelOf(pts) { var lv = 1; while (pts >= need(lv + 1)) lv++; return lv; }
  function titleKey(lv) { var k = TITLES[0][1]; TITLES.forEach(function (x) { if (lv >= x[0]) k = x[1]; }); return 'rw.title.' + k; }

  /* ---------- stats ---------- */
  function dayKeys(p, r) {
    var set = {};
    Object.keys(p.days || {}).forEach(function (k) { var d = p.days[k]; if (d && (d.plays > 0 || d.sec > 0)) set[k] = 1; });
    Object.keys(r.fin || {}).forEach(function (k) { set[k] = 1; });
    return Object.keys(set).sort();
  }
  function dayNum(k) { var a = k.split('-'); return Math.round(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 864e5); }
  function streaks(keys) {
    var best = 0, run = 0, prev = null;
    keys.forEach(function (k) { var n = dayNum(k); run = (prev !== null && n === prev + 1) ? run + 1 : 1; prev = n; if (run > best) best = run; });
    var today = dayNum(S.today()), cur = 0;
    if (prev !== null && (prev === today || prev === today - 1)) cur = run;
    return { cur: cur, best: best, today: prev === today };
  }
  function stats(pid) {
    if (cache && cache.pid === pid && Date.now() - cache.at < 40) return cache.s;
    var p = prof(pid), r = rp(pid), f = r.flags || {};
    var s = { levels: 0, stars: 0, perfect: 0, tried: 0, colls: 0, mastered: 0, minutes: 0, replays: r.replays | 0, days: 0, streak: 0, bestStreak: 0,
      pts: r.pts | 0, unique: 0, opened: r.opened | 0, trades: r.trades | 0, seriesDone: 0, looks: 0, nick: r.nick ? 1 : 0, classes: 0, dupes: 0, total: 0, badges: 0, packs: r.packs.length,
      shinies: 0, shopUses: r.shopUses | 0, lookSaves: r.lookSaves | 0, unlocked: 0, maxPlays: 0, classMade: r.classMade | 0, gifts: r.gifts | 0, views: Object.keys(r.views || {}).length,
      guide: r.guide ? 1 : 0, rankViews: r.rankViews | 0, maxCopies: 0, palsPassed: 0 };
    R.collections.forEach(function (c) { ['levels', 'tried', 'perfect', 'mastered'].forEach(function (k) { s['c.' + k + '.' + c.id] = 0; }); });
    if (p) {
      var ch = {};
      R.games.forEach(function (g) {
        var st = p.games[g.id]; if (!st) return;
        var ks = Object.keys(st.best || {}), cid = g.collection;
        if (st.plays > 0 || ks.length) { s.tried++; s['c.tried.' + cid]++; }
        if (ks.length) ch[cid] = 1;
        if (ks.length >= g.levels) { s.mastered++; s['c.mastered.' + cid]++; }
        ks.forEach(function (k) { s.levels++; s['c.levels.' + cid]++; s.stars += st.best[k]; if (st.best[k] >= 3) { s.perfect++; s['c.perfect.' + cid]++; } });
        s.maxPlays = Math.max(s.maxPlays, st.plays | 0, st.fin | 0);
      });
      s.colls = Object.keys(ch).length;
      s.minutes = Math.floor(Object.keys(p.days || {}).reduce(function (a, k) { return a + (p.days[k].sec | 0); }, 0) / 60);
      var dk = dayKeys(p, r), sk = streaks(dk);
      s.days = dk.length; s.streak = sk.cur; s.bestStreak = sk.best; s.playedToday = sk.today;
      s.unlocked = (p.unlocked || []).length;
      s.looks = (r.look ? 1 : 0) + s.unlocked;
      var tiers = {};
      BADGES.forEach(function (a) { if (p.ach && p.ach[a.id]) { s.badges++; tiers[a.tier] = 1; } });
      if (Object.keys(tiers).length >= 3) f = Object.assign({ all3: 1 }, f);
    }
    D.stickers.forEach(function (x) { var c = r.stickers[x.id] | 0; if (c > 0) { s.unique++; if (x.rarity === 'shiny') s.shinies++; } s.total += c; s.dupes += Math.max(0, c - 1); s.maxCopies = Math.max(s.maxCopies, c); });
    D.series.forEach(function (se) { var done = se.list.every(function (x) { return r.stickers[x.id] > 0; }); s['ser.' + se.id] = done ? 1 : 0; if (done) s.seriesDone++; });
    s.classes = db.classes.filter(function (c) { return c.members.indexOf(pid) >= 0; }).length;
    s.level = levelOf(s.pts);
    s.palsPassed = PALS.filter(function (x) { return s.pts > x[1]; }).length;
    Object.keys(f).forEach(function (k) { s['f.' + k] = f[k] ? 1 : 0; });
    Object.keys(r.seasons || {}).forEach(function (k) { s['season.' + k] = 1; });
    cache = { pid: pid, at: Date.now(), s: s };
    return s;
  }
  function target(a) { return a.n === 'all' ? R.collections.length : a.n; }
  function achieved(a, s) { return (s[a.stat] | 0) >= target(a); }

  /* ---------- badge table (data-driven) ----------
     D.achievements rows: {id, set, tier, stat, n, hidden?, coll?, alias?, label?}. A badge is earned when stats[stat] >= n.
     Per-collection rows bind to the registry collection with the same id (or one of its aliases); rows for collections that
     are not in the registry are left out. Any registry collection without rows gets automatic badges (autoBadges), so new
     games and collections count with no extra work. */
  var COLLMAP = {}; R.collections.forEach(function (c) { COLLMAP[c.id] = c; });
  var BADGES = [], SETS = D.sets.slice();
  (function () {
    var covered = {};
    D.achievements.forEach(function (a) {
      if (!a.coll) { BADGES.push(a); return; }
      var rid = COLLMAP[a.coll] ? a.coll : (a.alias || []).find(function (x) { return COLLMAP[x]; });
      if (!rid) return;
      covered[rid] = a.set;
      BADGES.push(Object.assign({}, a, { coll: rid, stat: a.stat.replace(/\.[\w-]+$/, '.' + rid) }));
    });
    var tiers = ['bronze', 'silver', 'gold', 'rainbow'];
    R.collections.forEach(function (c) {
      if (covered[c.id]) return;
      var set = 'coll-' + c.id;
      SETS.splice(SETS.findIndex(function (x) { return x.id === 'days'; }), 0, { id: set, name: null, icon: c.icon, coll: c.id });
      D.collStats.forEach(function (cs) { cs.n.forEach(function (n, i) {
        BADGES.push({ id: 'auto-' + c.id + '-' + cs.key + '-' + n, set: set, tier: tiers[i], stat: 'c.' + cs.key + '.' + c.id, n: n, coll: c.id, label: String(n), auto: true, word: cs.words[i], dt: cs.d });
      }); });
    });
    SETS = SETS.filter(function (st) { return BADGES.some(function (a) { return a.set === st.id; }); });
  })();
  BADGES.forEach(function (a) { ACH[a.id] = a; });
  function bTitle(a) { if (a.auto) return t('coll.' + a.coll + '.name') + ' ' + a.word; return t('ach.' + a.id + '.t'); }
  function bDesc(a) { if (a.auto) return a.dt.replace('{n}', a.n).replace('{c}', t('coll.' + a.coll + '.name')); return t('ach.' + a.id + '.d'); }
  function bImg(a, locked) { return 'assets/badges/' + (a.hidden && locked ? '_secret' : a.auto ? '_auto-' + a.tier : a.id) + '.svg'; }
  function setName(st) { return st.name === null ? t('coll.' + st.coll + '.name') : loc('set.' + st.id, st.name); }

  /* Badges: replace the platform list. app.js's checkBadges() calls test() and shows the toast. */
  C.achievements = BADGES.map(function (a) {
    return { id: a.id, color: 'orange', icon: '<img src="' + bImg(a) + '" alt="" style="width:42px;height:42px;vertical-align:middle">',
      test: function () { var p = S.active(); return p ? achieved(a, stats(p.id)) : false; } };
  });
  BADGES.forEach(function (a) { if (a.auto) { (L.en || {})['ach.' + a.id + '.t'] = bTitle(a); } });

  /* ---------- earning ---------- */
  var lastGain = null;
  function addPack(pid, kind, from) { rp(pid).packs.push({ k: kind, from: from, at: Date.now() }); }
  function addPoints(pid, n) {
    var r = rp(pid), before = levelOf(r.pts), got = 0;
    r.pts += n; r.bank += n;
    while (r.bank >= PACK_POINTS) { r.bank -= PACK_POINTS; addPack(pid, 'std', 'points'); got++; }
    var after = levelOf(r.pts);
    r.lvl = after;
    return { packs: got, levelUp: after > before ? after : 0 };
  }
  var origFinish = S.recordFinish;
  S.recordFinish = function (gameId, level, stars) {
    var p = S.active(); if (!p) return origFinish.apply(S, arguments);
    var g = GAME[gameId], st = p.games[gameId], prevBest = st && st.best ? (st.best[level] | 0) : 0;
    var hadGame = !!(st && st.best && Object.keys(st.best).length);
    var hadColl = g ? R.games.some(function (x) { var s2 = p.games[x.id]; return x.collection === g.collection && s2 && s2.best && Object.keys(s2.best).length; }) : true;
    var r = rp(p.id), today = S.today(), hello = !r.fin[today];
    var res = origFinish.apply(S, arguments);
    if (!res) return res;
    var sClamp = Math.max(1, Math.min(3, stars | 0)), parts = [['star', sClamp * RULE.star]];
    if (res.firstClear) parts.push(['firstClear', RULE.firstClear]);
    else if (sClamp > prevBest) parts.push(['better', RULE.better]);
    else { parts.push(['replay', RULE.replay]); r.replays = (r.replays | 0) + 1; }
    if (!hadGame) parts.push(['newGame', RULE.newGame]);
    if (!hadColl) parts.push(['newColl', RULE.newColl]);
    if (hello) parts.push(['hello', RULE.hello]);
    var prevDays = Object.keys(r.fin).filter(function (k) { return k !== today; }).sort(), lastDay = prevDays[prevDays.length - 1];
    r.fin[today] = (r.fin[today] | 0) + 1;
    var now = new Date(), hr = now.getHours(), fl = r.flags;
    if (hr >= 18 && hr < 22) fl.owl = 1;
    if (hr >= 5 && hr < 8) fl.bird = 1;
    if (res.firstClear && sClamp === 3) fl.firsttry = 1;
    if (r.fin[today] >= 7) fl.lucky7 = 1;
    if (lastDay && dayNum(today) - dayNum(lastDay) >= 5) fl.welcome = 1;
    var lk = gameId + ':' + level; r.last = r.last && r.last.k === lk ? { k: lk, c: r.last.c + 1 } : { k: lk, c: 1 }; if (r.last.c >= 3) fl.again3 = 1;
    seasonsNow(now).forEach(function (id) { r.seasons[id] = r.seasons[id] || Date.now(); });
    var pts = parts.reduce(function (a, x) { return a + x[1]; }, 0);
    var e = addPoints(p.id, pts);
    save();
    lastGain = { at: Date.now(), pts: pts, parts: parts, packs: e.packs, levelUp: e.levelUp };
    res.points = pts; res.packs = e.packs;
    return res;
  };
  function badgePacks(pid, ids) {
    var n = 0;
    ids.forEach(function (id) {
      var a = ACH[id]; if (!a) return;
      if (a.tier === 'rainbow') { addPack(pid, 'shiny', 'badge'); addPack(pid, 'std', 'badge'); n += 2; }
      else if (a.tier === 'gold') { addPack(pid, 'shiny', 'badge'); n++; }
      else if (a.tier === 'silver') { addPack(pid, 'std', 'badge'); n++; }
    });
    save(); return n;
  }
  function seasonsNow(d) {
    var md = (d.getMonth() + 1) * 100 + d.getDate(), out = [];
    Object.keys(D.seasons).forEach(function (id) {
      var w = D.seasons[id];
      if (w === 'weekend') { if (d.getDay() === 0 || d.getDay() === 6) out.push(id); return; }
      if (w[0] <= w[1] ? (md >= w[0] && md <= w[1]) : (md >= w[0] || md <= w[1])) out.push(id);
    });
    return out;
  }
  var origGrant = S.grantBadges;
  S.grantBadges = function (ids) { origGrant.apply(S, arguments); var p = S.active(); if (p && ids && ids.length) badgePacks(p.id, ids); };
  /* check badges for any player (also the trade partner, who is not the active player) */
  function checkFor(pid) {
    var p = prof(pid); if (!p) return [];
    cache = null;
    var s = stats(pid), got = BADGES.filter(function (a) { return !(p.ach && p.ach[a.id]) && achieved(a, s); }).map(function (a) { return a.id; });
    if (!got.length) return got;
    if (S.active() && S.active().id === pid) S.grantBadges(got);
    else { var ach = Object.assign({}, p.ach || {}); got.forEach(function (id) { ach[id] = Date.now(); }); S.updateProfile(pid, { ach: ach }); badgePacks(pid, got); }
    cache = null;
    return got;
  }
  var origReset = S.resetProgress, origRemove = S.removeProfile;
  S.resetProgress = function (id) { origReset.apply(S, arguments); delete db.players[id]; save(); };
  S.removeProfile = function (id) {
    origRemove.apply(S, arguments); delete db.players[id];
    db.classes.forEach(function (c) { c.members = c.members.filter(function (m) { return m !== id; }); });
    db.classes = db.classes.filter(function (c) { return c.members.length; }); save();
  };

  /* ---------- sticker packs ---------- */
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rollOne(series, minRare, owned) {
    var pool = series === 'mix' ? D.stickers : SER[series].list, x = Math.random(), rar;
    if (minRare) rar = x < 0.25 ? 'shiny' : 'rare'; else rar = x < 0.05 ? 'shiny' : x < 0.28 ? 'rare' : 'common';
    var cands = pool.filter(function (s) { return s.rarity === rar; });
    if (!cands.length) cands = pool;
    var s = pick(cands);
    if (owned[s.id] > 0 && Math.random() < 0.5) {            // gentle help: a second try leans toward stickers you don't have yet
      var miss = cands.filter(function (c) { return !(owned[c.id] > 0); }); if (miss.length) s = pick(miss);
    }
    return s;
  }
  function openPack(pid, series) {
    var r = rp(pid); if (!r.packs.length) return null;
    if (series !== 'mix' && !SER[series]) series = 'mix';
    var i = r.packs.findIndex(function (k) { return k.k === 'shiny'; }); if (i < 0) i = 0;
    var pack = r.packs.splice(i, 1)[0], cards = [];
    for (var k = 0; k < PACK_SIZE; k++) {
      var s = rollOne(series, pack.k === 'shiny' && k === 0, r.stickers), isNew = !(r.stickers[s.id] > 0);
      r.stickers[s.id] = (r.stickers[s.id] | 0) + 1;
      if (isNew) r.newIds.push(s.id);
      if (s.rarity === 'shiny' && pack.k === 'std') r.flags.shinyluck = 1;
      cards.push({ id: s.id, isNew: isNew, count: r.stickers[s.id] });
    }
    r.opened = (r.opened | 0) + 1; save();
    return { pack: pack, cards: cards, badges: checkFor(pid) };
  }
  function swapShop(pid, sid) {
    var r = rp(pid), s = STK[sid]; if (!s) return false;
    var cost = SWAP_COST[s.rarity], st = stats(pid);
    if (r.stickers[sid] > 0 || st.dupes < cost) return false;
    var left = cost;
    while (left > 0) {
      var dup = D.stickers.filter(function (x) { return r.stickers[x.id] > 1; })
        .sort(function (a, b) { return (r.stickers[b.id] - r.stickers[a.id]) || ((a.rarity === 'common' ? 0 : 1) - (b.rarity === 'common' ? 0 : 1)); });
      if (!dup.length) break; r.stickers[dup[0].id]--; left--;
    }
    r.stickers[sid] = 1; r.newIds.push(sid); r.shopUses = (r.shopUses | 0) + 1; save(); checkFor(pid); return true;
  }

  /* ---------- nicknames (word combos only, never free text) ---------- */
  var ADJ = ['Sparkly', 'Brave', 'Zippy', 'Cosmic', 'Giggly', 'Cozy', 'Mighty', 'Lucky', 'Sunny', 'Bouncy', 'Clever', 'Jolly', 'Starry', 'Swift', 'Happy', 'Fuzzy', 'Rainbow', 'Super', 'Dreamy', 'Bubbly', 'Gentle', 'Daring', 'Witty', 'Shiny'];
  var NOUN = ['Comet', 'Otter', 'Rocket', 'Panda', 'Cupcake', 'Dragon', 'Unicorn', 'Tiger', 'Penguin', 'Pixel', 'Koala', 'Meteor', 'Muffin', 'Falcon', 'Bunny', 'Turtle', 'Robot', 'Narwhal', 'Fox', 'Planet', 'Racer', 'Wizard', 'Kitten', 'Captain'];
  function nickText(n) { return n ? ADJ[n.a % ADJ.length] + ' ' + NOUN[n.b % NOUN.length] + ' ' + n.n : ''; }
  function randNick() { return { a: Math.floor(Math.random() * ADJ.length), b: Math.floor(Math.random() * NOUN.length), n: 1 + Math.floor(Math.random() * 99) }; }
  function display(pid) { var r = rp(pid), p = prof(pid); return r.nick ? nickText(r.nick) : (p ? p.name : '?'); }

  /* ---------- avatar builder art (drawn parts, no photos) ---------- */
  var LOOK = {
    skin: ['#ffe0c7', '#f6c9a0', '#e0a878', '#b9784f', '#8a5434', '#5e3a24', '#b9f0d6', '#cbd5ff', '#ffd1ec'],
    hair: ['none', 'short', 'long', 'curly', 'bun', 'pigtails', 'spiky', 'bob', 'puffs', 'swoop'],
    hairc: ['#2b2233', '#5a3b2a', '#8a5a34', '#e0b060', '#e8604a', '#ff8fc0', '#7a5bd6', '#5cc8ff'],
    eyes: ['dot', 'happy', 'sparkle', 'wink', 'big', 'sleepy'],
    mouth: ['smile', 'grin', 'tongue', 'o', 'cat', 'smirk'],
    top: ['none', 'cap', 'beanie', 'crown', 'bow', 'flower', 'headphones', 'bunny', 'cat', 'star'],
    extra: ['none', 'blush', 'freckles', 'glasses', 'sunnies', 'starcheek'],
    shirt: ['#7c5cf0', '#ef6f98', '#4c8df0', '#3fb98a', '#f2913a', '#ffc93c', '#36c2c9', '#3b3550'],
    bg: ['#e9e2ff', '#ffe0e8', '#dceaff', '#d8f3e7', '#ffe6cc', '#fff3b8', '#d4f6ff', '#f0f0f5']
  };
  var PARTS = ['skin', 'hair', 'hairc', 'eyes', 'mouth', 'top', 'extra', 'shirt', 'bg'];
  function defLook() { return { skin: 1, hair: 1, hairc: 1, eyes: 2, mouth: 0, top: 0, extra: 1, shirt: 0, bg: 0 }; }
  function randLook() { var l = {}; PARTS.forEach(function (k) { l[k] = Math.floor(Math.random() * LOOK[k].length); }); return l; }
  function shade(c, f) {
    var n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(x) { return Math.max(0, Math.min(255, Math.round(f < 0 ? x * (1 + f) : x + (255 - x) * f))); }
    return '#' + ((1 << 24) + (m(r) << 16) + (m(g) << 8) + m(b)).toString(16).slice(1);
  }
  var lookN = 0;
  function lookSvg(l, cls) {
    l = l || defLook();
    var sk = LOOK.skin[l.skin] || LOOK.skin[0], hc = LOOK.hairc[l.hairc] || LOOK.hairc[0], hair = LOOK.hair[l.hair], top = LOOK.top[l.top], ex = LOOK.extra[l.extra];
    var sh = LOOK.shirt[l.shirt] || LOOK.shirt[0], bg = LOOK.bg[l.bg] || LOOK.bg[0], ink = '#3b2352', ol = shade(sk, -.35), hol = shade(hc, -.35), id = 'lk' + (++lookN);
    var hs = '" fill="' + hc + '" stroke="' + hol + '" stroke-width="2" stroke-linejoin="round"/>';
    var o = '<svg class="' + (cls || 'rw-look') + '" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="' + id + '" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="' + shade(sk, .35) + '"/><stop offset=".6" stop-color="' + sk + '"/><stop offset="1" stop-color="' + shade(sk, -.12) + '"/></radialGradient></defs>';
    o += '<circle cx="50" cy="50" r="50" fill="' + bg + '"/><circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round" opacity=".8"/>';
    if (top === 'bunny') o += '<ellipse cx="38" cy="16" rx="7" ry="17" fill="#fff" stroke="#c9b3d9" stroke-width="2" transform="rotate(-10 38 30)"/><ellipse cx="62" cy="16" rx="7" ry="17" fill="#fff" stroke="#c9b3d9" stroke-width="2" transform="rotate(10 62 30)"/><ellipse cx="38" cy="17" rx="3.4" ry="11" fill="#ffb3c9" transform="rotate(-10 38 30)"/><ellipse cx="62" cy="17" rx="3.4" ry="11" fill="#ffb3c9" transform="rotate(10 62 30)"/>';
    if (top === 'cat') o += '<path d="M28 34 L30 12 L46 24Z M72 34 L70 12 L54 24Z' + hs + '<path d="M32 28 L33 18 L41 24Z M68 28 L67 18 L59 24Z" fill="#ffb3c9"/>';
    if (hair === 'long') o += '<path d="M24 50 Q20 18 50 17 Q80 18 76 50 L80 80 Q68 76 66 62 L34 62 Q32 76 20 80Z' + hs;
    if (hair === 'puffs') o += '<circle cx="26" cy="28" r="12' + hs + '<circle cx="74" cy="28" r="12' + hs;
    if (hair === 'bob') o += '<path d="M24 52 Q20 18 50 18 Q80 18 76 52 L78 66 Q70 68 68 60 L32 60 Q30 68 22 66Z' + hs;
    if (hair === 'pigtails') o += '<circle cx="22" cy="54" r="9' + hs + '<circle cx="78" cy="54" r="9' + hs + '<circle cx="27" cy="47" r="3" fill="#ff6fa5"/><circle cx="73" cy="47" r="3" fill="#ff6fa5"/>';
    o += '<path d="M20 100 Q22 76 50 75 Q78 76 80 100Z" fill="' + sh + '" stroke="' + shade(sh, -.35) + '" stroke-width="2"/><path d="M42 76 Q50 84 58 76" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>';
    o += '<circle cx="27" cy="50" r="5.5" fill="' + sk + '" stroke="' + ol + '" stroke-width="2"/><circle cx="73" cy="50" r="5.5" fill="' + sk + '" stroke="' + ol + '" stroke-width="2"/>';
    o += '<ellipse cx="50" cy="48" rx="23" ry="24" fill="url(#' + id + ')" stroke="' + ol + '" stroke-width="2.2"/>';
    var H = { short: 'M27 46 Q26 22 50 22 Q74 22 73 46 Q68 32 50 33 Q32 32 27 46Z', long: 'M27 44 Q28 22 50 22 Q72 22 73 44 Q62 30 50 34 Q38 30 27 44Z',
      curly: 'M27 44 Q20 36 28 30 Q26 20 38 21 Q42 14 50 18 Q58 14 62 21 Q74 20 72 30 Q80 36 73 44 Q66 34 50 32 Q34 34 27 44Z', bun: 'M27 46 Q26 22 50 22 Q74 22 73 46 Q68 32 50 33 Q32 32 27 46Z',
      pigtails: 'M27 46 Q26 22 50 22 Q74 22 73 46 Q66 30 50 34 Q34 30 27 46Z', spiky: 'M27 44 L24 30 L33 32 L32 18 L42 26 L48 14 L54 25 L64 16 L64 30 L76 28 L73 44 Q64 32 50 33 Q36 32 27 44Z',
      bob: 'M27 46 Q26 22 50 22 Q74 22 73 46 Q70 34 58 30 Q46 38 27 46Z', puffs: 'M27 44 Q28 24 50 24 Q72 24 73 44 Q62 34 50 34 Q38 34 27 44Z', swoop: 'M26 46 Q24 20 52 20 Q76 22 74 40 Q60 26 36 38 Q30 42 26 46Z' };
    if (hair === 'bun') o += '<circle cx="50" cy="18" r="9' + hs;
    if (H[hair]) o += '<path d="' + H[hair] + hs + '<path d="M36 28 Q42 25 48 26" stroke="#fff" stroke-width="2.4" fill="none" opacity=".45" stroke-linecap="round"/>';
    var ey = LOOK.eyes[l.eyes];
    function eye(x, st) {
      if (st === 'happy') return '<path d="M' + (x - 4.5) + ' 51 q4.5 -6 9 0" stroke="' + ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      if (st === 'sleepy') return '<path d="M' + (x - 4.5) + ' 49 q4.5 4.5 9 0" stroke="' + ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      var r = st === 'big' ? 5.4 : st === 'dot' ? 3.4 : 4.4;
      var e = '<ellipse cx="' + x + '" cy="49" rx="' + r + '" ry="' + (r * 1.15).toFixed(2) + '" fill="' + ink + '"/><circle cx="' + (x - 1.4) + '" cy="' + (49 - r * .45).toFixed(2) + '" r="' + (r * .38).toFixed(2) + '" fill="#fff"/>';
      if (st === 'sparkle' || st === 'big') e += '<circle cx="' + (x + 1.6) + '" cy="' + (49 + r * .4).toFixed(2) + '" r="' + (r * .2).toFixed(2) + '" fill="#fff"/>';
      return e;
    }
    o += eye(40, ey === 'wink' ? 'sparkle' : ey) + eye(60, ey === 'wink' ? 'happy' : ey);
    if (ex === 'blush' || ex === 'freckles' || ex === 'starcheek') o += '<ellipse cx="33" cy="58" rx="4.5" ry="3" fill="#ff7fa8" opacity=".5"/><ellipse cx="67" cy="58" rx="4.5" ry="3" fill="#ff7fa8" opacity=".5"/>';
    if (ex === 'freckles') o += '<g fill="' + shade(sk, -.45) + '" opacity=".6"><circle cx="35" cy="55" r="1"/><circle cx="38" cy="57" r="1"/><circle cx="33" cy="58" r="1"/><circle cx="65" cy="55" r="1"/><circle cx="62" cy="57" r="1"/><circle cx="67" cy="58" r="1"/></g>';
    if (ex === 'starcheek') o += '<path d="M68 55 l1.6 3.2 3.5.5-2.5 2.4.6 3.5-3.2-1.7-3.1 1.7.6-3.5-2.5-2.4 3.5-.5z" fill="#ffd23f" stroke="#d99a00" stroke-width=".8"/>';
    if (ex === 'glasses') o += '<g fill="none" stroke="#5b4a7a" stroke-width="2.2"><circle cx="40" cy="49" r="8"/><circle cx="60" cy="49" r="8"/><path d="M48 48 h4 M32 47 l-5 -2 M68 47 l5 -2"/></g>';
    if (ex === 'sunnies') o += '<path d="M30 45 h18 q0 10 -9 10 q-9 0 -9 -10z M52 45 h18 q0 10 -9 10 q-9 0 -9 -10z" fill="#3b3550"/><path d="M48 46 h4" stroke="#3b3550" stroke-width="2"/><path d="M33 47 l4 0" stroke="#fff" stroke-width="1.6" opacity=".7"/>';
    var mo = LOOK.mouth[l.mouth];
    if (mo === 'smile') o += '<path d="M44 60 q6 6 12 0" stroke="' + ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    if (mo === 'grin' || mo === 'tongue') o += '<path d="M42 59 q8 11 16 0z" fill="#8a2a4a" stroke="' + ink + '" stroke-width="2" stroke-linejoin="round"/><ellipse cx="50" cy="63" rx="3.5" ry="2" fill="#ff8fb0"/>' + (mo === 'tongue' ? '<path d="M47 62 q0 6 3 6 q3 0 3 -6" fill="#ff8fb0" stroke="' + ink + '" stroke-width="1.5"/>' : '');
    if (mo === 'o') o += '<ellipse cx="50" cy="61" rx="3.2" ry="4" fill="#8a2a4a" stroke="' + ink + '" stroke-width="1.8"/>';
    if (mo === 'cat') o += '<path d="M44 59 q3 4 6 0 q3 4 6 0" stroke="' + ink + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    if (mo === 'smirk') o += '<path d="M43 61 q7 4 14 -3" stroke="' + ink + '" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    if (top === 'cap') o += '<path d="M26 40 Q26 18 50 18 Q74 18 74 40Z" fill="#ff6f61" stroke="#b8443a" stroke-width="2"/><path d="M50 40 Q74 38 86 44 Q72 48 52 44Z" fill="#ff6f61" stroke="#b8443a" stroke-width="2"/><circle cx="50" cy="19" r="3" fill="#fff"/>';
    if (top === 'beanie') o += '<path d="M25 42 Q24 16 50 16 Q76 16 75 42Z" fill="#5cc8ff" stroke="#2f7ab0" stroke-width="2"/><rect x="23" y="37" width="54" height="8" rx="4" fill="#3b9ad9" stroke="#2f7ab0" stroke-width="2"/><circle cx="50" cy="14" r="5" fill="#fff" stroke="#c9d8ea" stroke-width="1.5"/>';
    if (top === 'crown') o += '<path d="M34 28 L32 12 L42 20 L50 8 L58 20 L68 12 L66 28Z" fill="#ffcf3a" stroke="#c98a00" stroke-width="2" stroke-linejoin="round"/><circle cx="50" cy="22" r="2.6" fill="#ff5c8a"/>';
    if (top === 'bow') o += '<path d="M64 24 l-12 -8 q-4 8 0 16z M64 24 l12 -8 q4 8 0 16z" fill="#ff6fa5" stroke="#c0407a" stroke-width="2" stroke-linejoin="round"/><circle cx="64" cy="24" r="4" fill="#ff6fa5" stroke="#c0407a" stroke-width="2"/>';
    if (top === 'flower') o += '<g transform="translate(66 26)">' + [0, 72, 144, 216, 288].map(function (a) { return '<circle cx="' + (5 * Math.cos(a * Math.PI / 180)).toFixed(1) + '" cy="' + (5 * Math.sin(a * Math.PI / 180)).toFixed(1) + '" r="4.2" fill="#ffb3d9" stroke="#d0569a" stroke-width="1.2"/>'; }).join('') + '<circle r="3" fill="#ffd23f"/></g>';
    if (top === 'headphones') o += '<path d="M24 50 Q22 18 50 18 Q78 18 76 50" fill="none" stroke="#3b3550" stroke-width="4"/><rect x="18" y="44" width="10" height="16" rx="5" fill="#ff6fa5" stroke="#3b3550" stroke-width="2"/><rect x="72" y="44" width="10" height="16" rx="5" fill="#ff6fa5" stroke="#3b3550" stroke-width="2"/>';
    if (top === 'star') o += '<path d="M50 8 l4 8.5 9.3 1.2-6.8 6.4 1.7 9.2-8.2-4.5-8.2 4.5 1.7-9.2-6.8-6.4 9.3-1.2z" fill="#ffd23f" stroke="#d99a00" stroke-width="2" stroke-linejoin="round"/>';
    o += '<ellipse cx="38" cy="36" rx="6" ry="3" fill="#fff" opacity=".35" transform="rotate(-25 38 36)"/></svg>';
    return o;
  }
  function avatarFor(pid, cls) {
    var r = rp(pid), p = prof(pid);
    if (r.look && p && p.avatar === 'look:' + pid) return '<span class="rw-av ' + (cls || '') + '">' + lookSvg(r.look) + '</span>';
    var a = (p && C.avatars.find(function (x) { return x.id === p.avatar; })) || C.avatars[0];
    return '<span class="rw-av rw-emo c-' + a.color + ' ' + (cls || '') + '">' + a.emoji + '</span>';
  }

  /* ---------- backend interface (local only today) ----------
     Methods return Promises so an online version can be dropped in later without changing the screens.
     players(scope) -> [{id, name, avatar, pts, stars, unique, level, you}]   scope: {type:'device'} | {type:'class', code}
     classes(pid) / createClass(pid) / joinClass(pid, code) / leaveClass(pid, code)
     commitTrade(session) -> {ok}     session: {a, b, give:{a:{stickerId:count}, b:{...}}, ok:{a,b}}
     A future OnlineBackend must: be enabled only after verified parental consent, send nicknames (never names),
     never send free text, and keep working offline by falling back to LocalBackend. */
  var CODE_WORDS = ['STAR', 'MOON', 'COMET', 'ORBIT', 'NOVA', 'ROCKET', 'PLANET', 'SUN'];
  var LocalBackend = {
    kind: 'device',
    players: function (scope) {
      var ids = scope && scope.type === 'class' ? ((db.classes.find(function (c) { return c.code === scope.code; }) || { members: [] }).members) : S.profiles().map(function (p) { return p.id; });
      var me = S.active() && S.active().id;
      return Promise.resolve(ids.filter(prof).map(function (id) { var s = stats(id); return { id: id, name: display(id), avatar: avatarFor(id), pts: s.pts, stars: s.stars, unique: s.unique, level: s.level, you: id === me }; }));
    },
    classes: function (pid) { return Promise.resolve(db.classes.filter(function (c) { return c.members.indexOf(pid) >= 0; })); },
    createClass: function (pid) {
      var code; do { code = pick(CODE_WORDS) + '-' + (1000 + Math.floor(Math.random() * 9000)); } while (db.classes.some(function (c) { return c.code === code; }));
      var c = { code: code, name: { a: Math.floor(Math.random() * ADJ.length), b: Math.floor(Math.random() * NOUN.length) }, members: [pid], created: Date.now() };
      db.classes.push(c); var r0 = rp(pid); r0.classMade = (r0.classMade | 0) + 1; save(); return Promise.resolve(c);
    },
    joinClass: function (pid, code) {
      code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z]+)(\d+)$/, '$1-$2');
      var c = db.classes.find(function (x) { return x.code === code; });
      if (!c) return Promise.resolve({ ok: false, err: 'nocode' });
      if (c.members.indexOf(pid) >= 0) return Promise.resolve({ ok: false, err: 'already' });
      c.members.push(pid); save(); return Promise.resolve({ ok: true, cls: c });
    },
    leaveClass: function (pid, code) {
      var c = db.classes.find(function (x) { return x.code === code; }); if (c) c.members = c.members.filter(function (m) { return m !== pid; });
      db.classes = db.classes.filter(function (x) { return x.members.length; }); save(); return Promise.resolve({ ok: true });
    },
    commitTrade: function (ss) {
      var A = rp(ss.a), B = rp(ss.b);
      function okSide(r, give) { return Object.keys(give).every(function (id) { return (r.stickers[id] | 0) - give[id] >= 1; }); }
      if (!ss.ok.a || !ss.ok.b || !okSide(A, ss.give.a) || !okSide(B, ss.give.b)) return Promise.resolve({ ok: false });
      function move(from, to, give) { Object.keys(give).forEach(function (id) { from.stickers[id] -= give[id]; if (!(to.stickers[id] > 0)) to.newIds.push(id); to.stickers[id] = (to.stickers[id] | 0) + give[id]; }); }
      move(A, B, ss.give.a); move(B, A, ss.give.b);
      A.trades = (A.trades | 0) + 1; B.trades = (B.trades | 0) + 1;
      var ga = Object.keys(ss.give.a).length, gb = Object.keys(ss.give.b).length;
      if (ga && !gb) A.gifts = (A.gifts | 0) + 1;
      if (gb && !ga) B.gifts = (B.gifts | 0) + 1;
      save();
      return Promise.resolve({ ok: true, badgesA: checkFor(ss.a), badgesB: checkFor(ss.b) });
    }
  };
  function className(c) { return ADJ[c.name.a % ADJ.length] + ' ' + NOUN[c.name.b % NOUN.length] + 's'; }

  /* ---------- sounds + toasts ---------- */
  var ac = null;
  function tone(f, d, at, type) {
    if (S.settings().mute) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), t0 = ac.currentTime + (at || 0);
      o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t0);
      g.gain.exponentialRampToValueAtTime(.1, t0 + .02); g.gain.exponentialRampToValueAtTime(.0005, t0 + d);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + d + .05);
    } catch (e) {}
  }
  function sparkleSound() { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, .3, i * .07, 'triangle'); }); }
  function popSound() { tone(520, .12, 0, 'square'); tone(780, .2, .06, 'triangle'); }
  function tick() { tone(880, .07); }
  var toastQ = [], toasting = false;
  function gameBlocksToast() { return /^#\/play\//.test(location.hash) && !document.getElementById('welldone'); }
  function toast(html) { toastQ.push(html); if (!toasting) nextToast(); }
  function nextToast() {
    if (gameBlocksToast()) { toasting = false; return; } /* hold until Well Done or leaving the game */
    if (document.querySelector('.toast')) { toasting = true; setTimeout(function () { toasting = false; nextToast(); }, 400); return; }
    var h = toastQ.shift(); if (!h) { toasting = false; return; }
    toasting = true;
    var d = document.createElement('div'); d.className = 'toast rw-toast'; d.setAttribute('role', 'status');
    d.innerHTML = h + '<button type="button" class="toast-close" data-toast-close aria-label="' + tt('btn.close') + '">×</button>';
    document.body.appendChild(d);
    var tmr = null, closed = false;
    var done = function () { if (closed) return; closed = true; if (tmr) clearTimeout(tmr); if (d.parentNode) d.remove(); toasting = false; nextToast(); };
    d.querySelector('[data-toast-close]').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); done(); });
    tmr = setTimeout(done, 2600);
  }
  window.addEventListener('hashchange', function () { if (!gameBlocksToast() && toastQ.length && !toasting) nextToast(); });
  function badgeToast(ids, who) {
    (ids || []).forEach(function (id) { var a = ACH[id]; if (!a) return; toast('<img src="' + bImg(a) + '" alt="" width="40" height="40"><div><small style="color:var(--muted)">' + (who ? esc(who) + ' · ' : '') + tt('ach.new') + '</small><div>' + esc(bTitle(a)) + '</div></div>'); });
  }

  /* ---------- shared bits ---------- */
  function img(s, cls) { return '<img class="' + (cls || 'rw-stk') + '" src="assets/stickers/' + s.id + '.svg" alt="' + esc(sName(s)) + '" loading="lazy">'; }
  function rar(r) { return '<span class="rw-rar r-' + r + '">' + (r === 'shiny' ? '✨ ' : r === 'rare' ? '💎 ' : '') + tt('rw.rar.' + r) + '</span>'; }
  function sub(cur) {
    var items = [['#/rewards', '✨', 'rw.nav.overview'], ['#/me', '🙂', 'rw.nav.me'], ['#/stickers', '📒', 'rw.nav.album'], ['#/ranks', '🏆', 'rw.nav.ranks'], ['#/trade', '🔄', 'rw.nav.trade'], ['#/achievements', '🏅', 'rw.nav.badges']];
    return '<nav class="rw-sub" aria-label="' + tt('nav.rewards') + '">' + items.map(function (x) { var on = cur === x[0]; return '<a href="' + x[0] + '" class="' + (on ? 'on' : '') + '"' + (on ? ' aria-current="page"' : '') + '><span>' + x[1] + '</span>' + tt(x[2]) + '</a>'; }).join('') + '</nav>';
  }
  function xpBar(s) {
    var lo = need(s.level), hi = need(s.level + 1), pct = Math.round((s.pts - lo) / (hi - lo) * 100);
    return '<div class="rw-xp"><div class="rw-lv"><b>' + tt('rw.level', { n: s.level }) + '</b><span>' + tt(titleKey(s.level)) + '</span></div><div class="bar"><i style="width:' + pct + '%"></i></div><small>' + tt('rw.toNext', { n: num(hi - s.pts), l: s.level + 1 }) + '</small></div>';
  }
  function packBar(r) { return '<div class="rw-packbar"><div class="bar"><i style="width:' + Math.round(r.bank / PACK_POINTS * 100) + '%"></i></div><small>' + tt('rw.nextPack', { n: r.bank, t: PACK_POINTS }) + '</small></div>'; }
  var PACKCOL = { pink: ['#ffb3d9', '#ff6fa5'], blue: ['#9fd0ff', '#4c8df0'], lavender: ['#d6c4ff', '#8e6fe8'], orange: ['#ffd08a', '#f2913a'] };
  var packN = 0;
  function packArt(series, kind, cls) {
    var se = SER[series], col = se ? PACKCOL[se.color] : ['#ffe27a', '#ff8fc0'];
    if (kind === 'shiny') col = ['#bff3ff', '#ff9ccf'];
    var face = series === 'mix' ? 'luna' : se.list[0].id, gid = 'pk' + (++packN);
    return '<svg class="rw-pack ' + (cls || '') + '" viewBox="0 0 160 220" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + col[0] + '"/><stop offset="1" stop-color="' + col[1] + '"/></linearGradient></defs>' +
      '<path d="M14 20 L146 20 L150 34 L146 48 L146 196 Q146 206 136 206 L24 206 Q14 206 14 196 L14 48 L10 34Z" fill="url(#' + gid + ')" stroke="#3b2352" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M14 48 L146 48" stroke="#fff" stroke-width="3" stroke-dasharray="6 6" opacity=".8"/><path d="M26 60 L60 200" stroke="#fff" stroke-width="12" opacity=".18"/><path d="M76 60 L92 200" stroke="#fff" stroke-width="5" opacity=".18"/>' +
      '<image href="assets/stickers/' + face + '.svg" x="22" y="58" width="116" height="116"/>' +
      '<rect x="26" y="176" width="108" height="22" rx="11" fill="#fff" opacity=".92"/><text x="80" y="192" text-anchor="middle" font-family="Nunito,Arial" font-weight="900" font-size="12" fill="#3b2352">' + esc(t(kind === 'shiny' ? 'rw.pack.shiny' : 'rw.pack.std')) + '</text>' +
      '<path d="M128 70 l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#fff"/><path d="M30 150 l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/></svg>';
  }

  /* ---------- screens ---------- */
  function vLanding(p) {
    var s = stats(p.id), r = rp(p.id);
    var collage = ['luna', 'comet', 'zippy', 'prank', 'coco', 'jumbo', 'fern', 'tickle'].map(function (id, i) { return '<img src="assets/stickers/' + id + '.svg" alt="" class="rw-fl f' + i + '">'; }).join('');
    var h = '<section class="rw-hero"><div class="rw-hero-t"><span class="rw-kicker">🎁 ' + tt('rw.land.kicker') + '</span><h1>' + tt('rw.land.title') + '</h1><p>' + tt('rw.land.sub') + '</p>' +
      '<div class="rw-cta"><a class="btn go" href="#/stickers">📒 ' + tt('rw.land.ctaAlbum') + '</a><a class="btn soft" href="#/me">🙂 ' + tt('rw.land.ctaMe') + '</a></div></div><div class="rw-collage">' + collage + '</div></section>';
    h += '<div class="rw-quick">' + [['✨', num(s.pts), 'rw.q.points'], ['🚀', s.level, 'rw.q.level'], ['📒', s.unique + '/' + D.stickers.length, 'rw.q.stickers'], ['🏅', s.badges + '/' + BADGES.length, 'rw.q.badges']].map(function (q) { return '<div class="card rw-qc"><span>' + q[0] + '</span><b>' + q[1] + '</b><small>' + tt(q[2]) + '</small></div>'; }).join('') + '</div>';
    if (r.packs.length) h += '<a class="card rw-packs-wait" href="#/stickers/open">' + packArt('mix', r.packs[0].k) + '<div><b>' + tt(r.packs.length === 1 ? 'rw.packsWait1' : 'rw.packsWait', { n: r.packs.length }) + '</b><span>' + tt('rw.tapOpen') + '</span></div></a>';
    h += '<section class="rw-sec"><h2>✨ ' + tt('rw.land.pointsH') + '</h2><p class="rw-lead">' + tt('rw.land.pointsP') + '</p><div class="rw-rules">' +
      RULES.map(function (x) { return '<div class="card rw-rule"><b>+' + x[1] + '</b><span>' + tt('rw.rule.' + x[0]) + '</span><small>' + tt('rw.ruleD.' + x[0]) + '</small></div>'; }).join('') + '</div>' +
      '<p class="rw-note">🎁 ' + tt('rw.land.packEvery', { n: PACK_POINTS }) + '</p></section>';
    h += '<section class="rw-sec"><h2>🚀 ' + tt('rw.land.levelsH') + '</h2><p class="rw-lead">' + tt('rw.land.levelsP') + '</p><div class="rw-titles">' +
      TITLES.map(function (x) { var on = s.level >= x[0]; return '<div class="rw-tl' + (on ? ' on' : '') + '"><b>' + tt('rw.level', { n: x[0] }) + '</b><span>' + tt('rw.title.' + x[1]) + '</span><small>' + tt('rw.ptsN', { n: num(need(x[0])) }) + '</small></div>'; }).join('') + '</div></section>';
    h += '<section class="rw-sec"><h2>🏅 ' + tt('rw.land.badgesH') + '</h2><p class="rw-lead">' + tt('rw.land.badgesP', { n: BADGES.length }) + '</p><div class="rw-tiers">' +
      [['levels-10', 'bronze'], ['levels-50', 'silver'], ['levels-150', 'gold'], ['levels-600', 'rainbow']].map(function (x) { return '<div class="card rw-tier"><img src="assets/badges/' + x[0] + '.svg" alt=""><b>' + tt('rw.tier.' + x[1]) + '</b><small>' + tt('rw.tierGift.' + x[1]) + '</small></div>'; }).join('') + '</div><div class="pills rw-setpills">' + SETS.map(function (st) { return '<a class="pill" href="#/achievements/' + st.id + '">' + st.icon + ' ' + esc(setName(st)) + '</a>'; }).join('') + '</div><a class="link rw-more" href="#/achievements">' + tt('rw.land.seeBadges') + ' →</a></section>';
    h += '<section class="rw-sec"><h2>🎁 ' + tt('rw.land.packsH') + '</h2><div class="rw-two"><div class="card w rw-packex">' + packArt('cute', 'std') + packArt('heroes', 'shiny') + '</div><div class="card w"><ul class="rw-ul">' +
      ['rw.land.packs1', 'rw.land.packs2', 'rw.land.packs3', 'rw.land.packs4', 'rw.land.packs5'].map(function (k) { return '<li>' + tt(k, { n: PACK_SIZE, c: SWAP_COST.common, r: SWAP_COST.rare, s: SWAP_COST.shiny }) + '</li>'; }).join('') + '</ul>' +
      '<div class="rw-rarity">' + rar('common') + rar('rare') + rar('shiny') + '</div></div></div></section>';
    h += '<section class="rw-sec"><h2>🏆 ' + tt('rw.land.ranksH') + '</h2><div class="rw-two"><div class="card w"><p class="rw-p">' + tt('rw.land.ranksP') + '</p><a class="btn rev" href="#/ranks">🏆 ' + tt('rw.land.ranksBtn') + '</a></div>' +
      '<div class="card w"><h3>🔄 ' + tt('rw.land.tradeH') + '</h3><p class="rw-p">' + tt('rw.land.tradeP') + '</p><a class="btn cont" href="#/trade">🔄 ' + tt('rw.land.tradeBtn') + '</a></div></div></section>';
    h += '<section class="rw-sec"><h2>📚 ' + tt('rw.land.seriesH') + '</h2><p class="rw-lead">' + tt('rw.land.seriesP') + '</p><div class="pills rw-jump">' + D.series.map(function (se) { return '<a class="pill c-' + se.color + ' on" href="#/rewards" data-rw="jump" data-k="' + se.id + '">' + se.icon + ' ' + esc(seName(se)) + '</a>'; }).join('') + '</div>';
    D.series.forEach(function (se) {
      h += '<div class="rw-series c-' + se.color + '" id="series-' + se.id + '"><div class="rw-shead"><span class="rw-sicon">' + se.icon + '</span><div><h3>' + esc(seName(se)) + '</h3><small>' + tt('rw.stickersN', { n: se.list.length }) + '</small></div></div>' +
        '<p class="rw-story">' + esc(seStory(se)) + '</p><div class="rw-cast">' + se.list.map(function (x) {
          return '<article class="card rw-char r-' + x.rarity + '">' + img(x) + '<div><b>' + esc(sName(x)) + '</b>' + rar(x.rarity) + '<p>' + esc(sBlurb(x)) + '</p></div></article>'; }).join('') + '</div></div>';
    });
    h += '</section><section class="card w rw-grown"><h3>🔒 ' + tt('rw.land.safeH') + '</h3><p>' + tt('rw.land.safeP') + '</p></section>';
    return h;
  }

  function vMe(p, sub2) {
    if (sub2 === 'look') return vLook(p);
    if (sub2 === 'name') return vNick(p);
    var s = stats(p.id), r = rp(p.id);
    var h = '<section class="card rw-me"><div class="rw-me-av">' + avatarFor(p.id, 'big') + '<a class="rw-edit" href="#/me/look" aria-label="' + tt('rw.me.editLook') + '">✏️</a></div><div class="rw-me-t">' +
      '<h1>' + esc(p.name) + '</h1>' + (r.nick ? '<div class="rw-nick">🏷️ ' + esc(nickText(r.nick)) + ' <a href="#/me/name">' + tt('rw.me.change') + '</a></div>' : '<a class="rw-nick add" href="#/me/name">🏷️ ' + tt('rw.me.pickNick') + '</a>') +
      xpBar(s) + '<div class="rw-me-btns"><a class="btn go" href="#/me/look">🎨 ' + tt('rw.me.editLook') + '</a><a class="btn soft" href="#/me/name">🏷️ ' + tt('rw.me.nickBtn') + '</a></div></div></section>';
    h += '<div class="rw-quick">' + [['✨', num(s.pts), 'rw.q.points'], ['⭐', s.stars, 'rw.st.stars'], ['📒', s.unique + '/' + D.stickers.length, 'rw.q.stickers'], ['🏅', s.badges + '/' + BADGES.length, 'rw.q.badges']].map(function (q) { return '<div class="card rw-qc"><span>' + q[0] + '</span><b>' + q[1] + '</b><small>' + tt(q[2]) + '</small></div>'; }).join('') + '</div>';
    var wk = [];
    for (var i = 6; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = S.today(d); var on = (p.days[k] && (p.days[k].plays > 0 || p.days[k].sec > 0)) || r.fin[k]; wk.push('<span class="rw-sun' + (on ? ' on' : '') + '">' + (on ? '🌞' : '☁️') + '<small>' + tt('day.' + d.getDay()) + '</small></span>'); }
    h += '<section class="rw-two"><div class="card w rw-streak"><h3>🌞 ' + tt('rw.me.daysH') + '</h3><div class="rw-suns">' + wk.join('') + '</div><p>' +
      (s.streak >= 2 ? tt('rw.me.streak', { n: s.streak }) : s.playedToday ? tt('rw.me.today') : tt('rw.me.welcome')) + '</p><small>' + tt('rw.me.best', { n: s.bestStreak, d: s.days }) + '</small></div>';
    h += '<div class="card w"><h3>📊 ' + tt('rw.me.statsH') + '</h3><div class="rw-stats">' + [['🏁', s.levels, 'rw.st.levels'], ['🌟', s.perfect, 'rw.st.perfect'], ['🎮', s.tried, 'rw.st.tried'], ['👑', s.mastered, 'rw.st.mastered'], ['🔁', s.replays, 'rw.st.replays'],
      ['⏱️', s.minutes, 'rw.st.minutes'], ['🗓️', s.days, 'rw.st.days'], ['🎁', s.opened, 'rw.st.opened'], ['🔄', s.trades, 'rw.st.trades']]
      .map(function (x) { return '<div class="rw-stat"><span>' + x[0] + '</span><b>' + x[1] + '</b><small>' + tt(x[2]) + '</small></div>'; }).join('') + '</div></div></section>';
    var fav = R.games.map(function (g) { var st = p.games[g.id] || {}; return { g: g, n: (st.plays | 0) + (st.fin | 0) }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 3);
    h += '<section class="rw-two"><div class="card w"><h3>💛 ' + tt('rw.me.favH') + '</h3>' + (fav.length ? fav.map(function (x, i) { return '<button class="rw-fav" data-play="' + x.g.id + '"><span class="rw-rk m' + i + '">' + (i + 1) + '</span><img src="' + x.g.thumb + '" alt="" onerror="this.remove()"><b>' + tt(x.g.title) + '</b><small>' + tt('rw.me.plays', { n: x.n }) + '</small></button>'; }).join('') : '<p class="empty">' + tt('rw.me.favNone') + '</p>') + '</div>';
    var recent = Object.keys(p.ach || {}).filter(function (id) { return ACH[id]; }).sort(function (a, b) { return p.ach[b] - p.ach[a]; }).slice(0, 6);
    h += '<div class="card w"><h3>🏅 ' + tt('rw.me.badgesH') + '</h3>' + (recent.length ? '<div class="rw-mini-badges">' + recent.map(function (id) { var a = ACH[id]; return '<div><img src="' + bImg(a) + '" alt=""><small>' + esc(bTitle(a)) + '</small></div>'; }).join('') + '</div>' : '<p class="empty">' + tt('rw.me.badgesNone') + '</p>') + '<a class="link rw-more" href="#/achievements">' + tt('rw.land.seeBadges') + ' →</a></div></section>';
    return h;
  }

  var draft = null, draftPid = null, nickDraft = null, lookTab = 'skin';
  function vLook(p) {
    if (!draft || draftPid !== p.id) { draft = Object.assign(defLook(), rp(p.id).look || {}); draftPid = p.id; }
    return '<section class="card w rw-builder"><h1>🎨 ' + tt('rw.look.title') + '</h1><p class="rw-lead">' + tt('rw.look.sub') + '</p><div id="rw-builder">' + builderHtml() + '</div></section>';
  }
  function builderHtml() {
    var opts = LOOK[lookTab].map(function (_, i) { var l = Object.assign({}, draft); l[lookTab] = i; return '<button class="rw-opt' + (draft[lookTab] === i ? ' on' : '') + '" data-rw="lookopt" data-i="' + i + '" aria-label="' + tt('rw.part.' + lookTab) + ' ' + (i + 1) + '">' + lookSvg(l) + '</button>'; }).join('');
    return '<div class="rw-bwrap"><div class="rw-prev">' + lookSvg(draft, 'rw-look big') + '<button class="btn soft" data-rw="lookrand">🎲 ' + tt('rw.look.random') + '</button></div><div class="rw-bparts">' +
      '<div class="rw-ptabs">' + PARTS.map(function (k) { return '<button class="pill' + (k === lookTab ? ' on' : '') + '" data-rw="looktab" data-k="' + k + '">' + tt('rw.part.' + k) + '</button>'; }).join('') + '</div>' +
      '<div class="rw-opts">' + opts + '</div></div></div><div class="rw-bacts"><a class="btn soft" href="#/me">' + tt('btn.cancel') + '</a><button class="btn go" data-rw="looksave">' + tt('rw.look.save') + ' ✨</button></div>';
  }
  function vNick(p) {
    if (!nickDraft || nickDraft.pid !== p.id) nickDraft = Object.assign({ pid: p.id }, rp(p.id).nick || randNick());
    return '<section class="card w rw-nickp"><h1>🏷️ ' + tt('rw.nick.title') + '</h1><p class="rw-lead">' + tt('rw.nick.sub') + '</p><div id="rw-nick">' + nickHtml() + '</div></section>';
  }
  function nickHtml() {
    var n = nickDraft;
    return '<div class="rw-nickshow">' + esc(nickText(n)) + '</div><div class="rw-bacts" style="justify-content:center"><button class="btn soft" data-rw="nickrand">🎲 ' + tt('rw.nick.random') + '</button></div>' +
      '<h3>' + tt('rw.nick.word1') + '</h3><div class="rw-words">' + ADJ.map(function (w, i) { return '<button class="pill' + (n.a === i ? ' on' : '') + '" data-rw="nicka" data-i="' + i + '">' + w + '</button>'; }).join('') + '</div>' +
      '<h3>' + tt('rw.nick.word2') + '</h3><div class="rw-words">' + NOUN.map(function (w, i) { return '<button class="pill' + (n.b === i ? ' on' : '') + '" data-rw="nickb" data-i="' + i + '">' + w + '</button>'; }).join('') + '</div>' +
      '<h3>' + tt('rw.nick.num') + '</h3><div class="rw-numrow"><button class="icon-btn" data-rw="nickn" data-d="-1" aria-label="-1">－</button><b>' + n.n + '</b><button class="icon-btn" data-rw="nickn" data-d="1" aria-label="+1">＋</button></div>' +
      '<div class="rw-bacts"><a class="btn soft" href="#/me">' + tt('btn.cancel') + '</a><button class="btn go" data-rw="nicksave">' + tt('rw.nick.save') + ' ✨</button></div>';
  }

  var albumTab = 'all';
  function vAlbum(p, sub2) {
    var s = stats(p.id), r = rp(p.id);
    var h = '<section class="phead c-pink rw-ahead"><span class="pi">📒</span><div><h1>' + tt('rw.album.title') + '</h1><p>' + tt('rw.album.sub') + '</p></div><div class="pmeta">' + tt('rw.album.count', { n: s.unique, t: D.stickers.length }) +
      '<div class="bar" style="margin:8px 0 4px;--c:var(--pink)"><i style="width:' + Math.round(s.unique / D.stickers.length * 100) + '%"></i></div><small style="color:var(--muted)">' + tt('rw.album.dupes', { n: s.dupes }) + '</small></div></section>';
    h += '<div class="rw-packrow card"><div class="rw-packstack">' + packArt('mix', r.packs.length ? r.packs[0].k : 'std', r.packs.length ? '' : 'dim') + (r.packs.length > 1 ? '<span class="rw-pcount">×' + r.packs.length + '</span>' : '') + '</div><div class="rw-packinfo">' +
      (r.packs.length ? '<b>' + tt(r.packs.length === 1 ? 'rw.packsWait1' : 'rw.packsWait', { n: r.packs.length }) + '</b><button class="btn go" data-rw="openpack">🎁 ' + tt('rw.album.open') + '</button>' : '<b>' + tt('rw.album.noPacks') + '</b>') + packBar(r) + '</div></div>';
    h += '<div class="pills rw-stabs"><button class="pill all' + (albumTab === 'all' ? ' on' : '') + '" data-rw="atab" data-k="all">' + tt('filter.all') + '</button>' + D.series.map(function (se) { var n = se.list.filter(function (x) { return r.stickers[x.id] > 0; }).length; return '<button class="pill c-' + se.color + (albumTab === se.id ? ' on' : '') + '" data-rw="atab" data-k="' + se.id + '">' + se.icon + ' ' + esc(seName(se)) + ' <small>' + n + '/' + se.list.length + '</small></button>'; }).join('') + '</div>';
    h += '<div id="rw-album">' + albumHtml(p) + '</div>';
    h += '<section class="card w rw-shop"><h3>🔁 ' + tt('rw.shop.title') + '</h3><p class="rw-p">' + tt('rw.shop.sub', { c: SWAP_COST.common, r: SWAP_COST.rare, s: SWAP_COST.shiny }) + '</p><div class="rw-shopbar"><b>' + tt('rw.album.dupes', { n: s.dupes }) + '</b><button class="btn cont" data-rw="shop"' + (s.dupes >= SWAP_COST.common && s.unique < D.stickers.length ? '' : ' disabled') + '>' + tt('rw.shop.open') + '</button></div></section>';
    if (sub2 === 'open' && r.packs.length) setTimeout(function () { if (!document.querySelector('.rw-packdlg')) packModal(p.id); }, 150);
    return h;
  }
  function albumHtml(p) {
    var r = rp(p.id), newSet = {}; (r.newIds || []).forEach(function (id) { newSet[id] = 1; });
    return D.series.filter(function (se) { return albumTab === 'all' || albumTab === se.id; }).map(function (se) {
      var n = se.list.filter(function (x) { return r.stickers[x.id] > 0; }).length;
      return '<section class="rw-page c-' + se.color + '"><div class="rw-ph"><h2>' + se.icon + ' ' + esc(seName(se)) + '</h2><span>' + n + '/' + se.list.length + (n === se.list.length ? ' 🏆' : '') + '</span></div><div class="rw-slots">' + se.list.map(function (x) {
        var c = r.stickers[x.id] | 0;
        if (!c) return '<div class="rw-slot miss">' + img(x, 'rw-stk sil') + '<span class="q">?</span><small>' + rar(x.rarity) + '</small></div>';
        return '<button class="rw-slot have r-' + x.rarity + '" data-rw="stk" data-id="' + x.id + '">' + img(x) + (c > 1 ? '<span class="rw-dup">×' + c + '</span>' : '') + (newSet[x.id] ? '<span class="rw-new">' + tt('card.new') + '</span>' : '') + '<small>' + esc(sName(x)) + '</small></button>';
      }).join('') + '</div></section>';
    }).join('');
  }

  var rankScope = 'device', rankMetric = 'pts';
  function vRanks(p) {
    var h = '<section class="phead c-blue"><span class="pi">🏆</span><div><h1>' + tt('rw.ranks.title') + '</h1><p>' + tt('rw.ranks.sub') + '</p></div></section>';
    var cls = db.classes.filter(function (c) { return c.members.indexOf(p.id) >= 0; });
    if (rankScope !== 'device' && !cls.some(function (c) { return c.code === rankScope; })) rankScope = 'device';
    h += '<div class="pills rw-scopes"><button class="pill all' + (rankScope === 'device' ? ' on' : '') + '" data-rw="scope" data-k="device">🏠 ' + tt('rw.ranks.device') + '</button>' + cls.map(function (c) { return '<button class="pill all' + (rankScope === c.code ? ' on' : '') + '" data-rw="scope" data-k="' + c.code + '">🏫 ' + esc(className(c)) + '</button>'; }).join('') + '</div>';
    h += '<div class="rw-metrics"><span>' + tt('rw.ranks.by') + '</span>' + [['pts', '✨'], ['stars', '⭐'], ['unique', '📒']].map(function (m) { return '<button class="pill' + (rankMetric === m[0] ? ' on' : '') + '" data-rw="metric" data-k="' + m[0] + '">' + m[1] + ' ' + tt('rw.ranks.m.' + m[0]) + '</button>'; }).join('') +
      '<label class="rw-pals"><input type="checkbox" data-rw="pals"' + (db.settings.pals ? ' checked' : '') + '> ' + tt('rw.ranks.pals') + '</label></div>';
    h += '<div id="rw-board" class="rw-board"><div class="card w empty">…</div></div>';
    h += '<section class="card w rw-classes"><h3>🏫 ' + tt('rw.class.title') + '</h3><p class="rw-p">' + tt('rw.class.sub') + '</p>' +
      cls.map(function (c) { return '<div class="rw-crow"><div><b>' + esc(className(c)) + '</b><small>' + tt('rw.class.members', { n: c.members.length }) + '</small></div><span class="rw-code" title="' + tt('rw.class.code') + '">' + c.code + '</span><button class="btn soft" data-rw="leave" data-k="' + c.code + '">' + tt('rw.class.leave') + '</button></div>'; }).join('') +
      '<div class="rw-cjoin"><button class="btn go" data-rw="mkclass">＋ ' + tt('rw.class.make') + '</button><div class="rw-joinbox"><input id="rw-code" type="text" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="STAR-1234" aria-label="' + tt('rw.class.code') + '"><button class="btn rev" data-rw="join">' + tt('rw.class.join') + '</button></div></div><div class="err" id="rw-cerr"></div></section>';
    return h;
  }
  function fillBoard(p) {
    var el = document.getElementById('rw-board'); if (!el) return;
    var scope = rankScope === 'device' ? { type: 'device' } : { type: 'class', code: rankScope };
    PGRewards.backend.players(scope).then(function (list) {
      el = document.getElementById('rw-board'); if (!el) return;
      if (db.settings.pals) PALS.forEach(function (x) { var s = STK[x[0]]; list.push({ id: 'pal-' + x[0], name: sName(s), avatar: '<span class="rw-av pal"><img src="assets/stickers/' + s.id + '.svg" alt=""></span>', pts: x[1], stars: Math.round(x[1] / 22), unique: Math.min(48, Math.round(x[1] / 260) + 3), level: levelOf(x[1]), pal: true }); });
      var m = rankMetric;
      list.sort(function (a, b) { return (b[m] - a[m]) || (a.you ? -1 : b.you ? 1 : 0) || ((a.pal ? 1 : 0) - (b.pal ? 1 : 0)); });
      var meI = list.findIndex(function (x) { return x.you; }), me = list[meI];
      function row(x, i) { return '<div class="rw-row' + (x.you ? ' you' : '') + (x.pal ? ' pal' : '') + '"><span class="rw-rk m' + Math.min(i, 3) + '">' + (i + 1) + '</span>' + x.avatar + '<div class="rw-rn"><b>' + esc(x.name) + (x.you ? ' <em>' + tt('rw.ranks.you') + '</em>' : '') + (x.pal ? ' <em class="p">' + tt('rw.ranks.pal') + '</em>' : '') + '</b><small>' + tt('rw.level', { n: x.level }) + '</small></div><b class="rw-score">' + num(x[m]) + '</b></div>'; }
      var top = list.slice(0, 10), h = '';
      if (me) {
        var above = meI > 0 ? list[meI - 1] : null, gap = above ? above[m] - me[m] + 1 : 0;
        h += '<div class="card rw-you"><div class="rw-youn"><small>' + tt('rw.ranks.youAre') + '</small><b>#' + (meI + 1) + '</b><small>' + tt('rw.ranks.of', { n: list.length }) + '</small></div><div class="rw-yout">' + avatarFor(me.id, 'mid') + '<p>' +
          (above ? tt('rw.ranks.gap.' + m, { n: num(gap), name: above.name }) : tt('rw.ranks.top')) + '</p></div></div>';
      }
      var pod = top.slice(0, 3);
      if (pod.length >= 2) h += '<div class="rw-podium">' + [1, 0, 2].filter(function (i) { return pod[i]; }).map(function (i) { var x = pod[i]; return '<div class="rw-pod p' + i + (x.you ? ' you' : '') + '">' + x.avatar + '<b>' + esc(x.name) + '</b><span>' + num(x[m]) + '</span><div class="rw-step">' + (i + 1) + '</div></div>'; }).join('') + '</div>';
      h += '<div class="card rw-list"><div class="rw-lh">' + tt('rw.ranks.top10') + '</div>' + top.map(row).join('') + (meI >= 10 ? '<div class="rw-gapdots">⋯</div>' + row(me, meI) : '') + '</div>';
      if (db.settings.pals) h += '<p class="rw-note">🤝 ' + tt('rw.ranks.palsNote') + '</p>';
      if (list.filter(function (x) { return !x.pal; }).length < 2) h += '<p class="rw-note">👥 ' + tt('rw.ranks.addMore') + ' <a href="#/profiles/new">' + tt('profile.add') + '</a></p>';
      el.innerHTML = h;
    });
  }

  var trade = null;
  function vTrade(p) {
    var others = S.profiles().filter(function (x) { return x.id !== p.id; });
    var h = '<section class="phead c-orange"><span class="pi">🔄</span><div><h1>' + tt('rw.trade.title') + '</h1><p>' + tt('rw.trade.sub') + '</p></div></section>';
    if (!others.length) return h + '<div class="card w rw-center"><p class="rw-p">' + tt('rw.trade.needTwo') + '</p><a class="btn go" href="#/profiles/new">＋ ' + tt('profile.add') + '</a></div>';
    if (trade && (trade.a !== p.id || !prof(trade.b))) trade = null;
    if (!trade) return h + '<div class="card w"><h3>' + tt('rw.trade.pick') + '</h3><div class="rw-partners">' + others.map(function (x) { var s = stats(x.id); return '<button class="rw-partner" data-rw="partner" data-id="' + x.id + '">' + avatarFor(x.id, 'mid') + '<b>' + esc(x.name) + '</b><small>' + tt('rw.trade.theyHave', { n: s.dupes }) + '</small></button>'; }).join('') + '</div><p class="rw-note">💡 ' + tt('rw.trade.how') + '</p></div>';
    return h + '<div id="rw-trade">' + tradeHtml() + '</div>';
  }
  function tradeSide(side) {
    var pid = trade[side], r = rp(pid), give = trade.give[side], p = prof(pid);
    var dupes = D.stickers.filter(function (x) { return (r.stickers[x.id] | 0) - (give[x.id] | 0) > 1; });
    var tray = Object.keys(give).map(function (id) { return '<button class="rw-tchip in" data-rw="untake" data-side="' + side + '" data-id="' + id + '" title="' + esc(sName(STK[id])) + '">' + img(STK[id]) + (give[id] > 1 ? '<span class="rw-dup">×' + give[id] + '</span>' : '') + '</button>'; }).join('');
    return '<div class="rw-tside s-' + side + (trade.ok[side] ? ' agreed' : '') + '"><div class="rw-tw">' + avatarFor(pid, 'mid') + '<div><b>' + esc(p.name) + '</b><small>' + tt('rw.trade.gives') + '</small></div></div>' +
      '<div class="rw-tray">' + (tray || '<span class="rw-empty">' + tt('rw.trade.empty') + '</span>') + '</div>' +
      '<div class="rw-dlist"><small>' + tt('rw.trade.tapDupes') + '</small><div class="rw-chips">' + (dupes.length ? dupes.map(function (x) { return '<button class="rw-tchip" data-rw="take" data-side="' + side + '" data-id="' + x.id + '" title="' + esc(sName(x)) + '">' + img(x) + '<span class="rw-dup">×' + ((r.stickers[x.id] | 0) - 1 - (give[x.id] | 0)) + '</span></button>'; }).join('') : '<span class="rw-empty">' + tt('rw.trade.noDupes') + '</span>') + '</div></div>' +
      '<button class="btn ' + (trade.ok[side] ? 'go' : 'soft') + ' rw-agree" data-rw="agree" data-side="' + side + '">' + (trade.ok[side] ? '✓ ' + tt('rw.trade.agreed', { name: p.name }) : tt('rw.trade.agree', { name: p.name })) + '</button></div>';
  }
  function tradeHtml() {
    if (trade.done) {
      return '<div class="card w rw-tdone"><div class="rw-swapburst">🎉</div><h2>' + tt('rw.trade.doneH') + '</h2><p>' + tt('rw.trade.doneP') + '</p><div class="rw-tdl">' +
        ['a', 'b'].map(function (sd) { return '<div>' + avatarFor(trade[sd === 'a' ? 'b' : 'a'], 'mid') + '<div class="rw-chips">' + Object.keys(trade.give[sd]).map(function (id) { return img(STK[id]); }).join('') + '</div></div>'; }).join('') + '</div><div class="rw-bacts" style="justify-content:center"><button class="btn go" data-rw="tradeagain">🔄 ' + tt('rw.trade.again') + '</button><a class="btn soft" href="#/stickers">📒 ' + tt('rw.nav.album') + '</a></div></div>';
    }
    var any = Object.keys(trade.give.a).length + Object.keys(trade.give.b).length > 0;
    return '<div class="rw-tboard">' + tradeSide('a') + '<div class="rw-tmid"><div class="rw-swap' + (trade.ok.a && trade.ok.b ? ' go' : '') + '">⇄</div></div>' + tradeSide('b') + '</div>' +
      '<div class="rw-bacts" style="justify-content:center"><button class="btn soft" data-rw="tradecancel">' + tt('btn.cancel') + '</button><button class="btn cont" data-rw="swap"' + (trade.ok.a && trade.ok.b && any ? '' : ' disabled') + '>🔄 ' + tt('rw.trade.swap') + '</button></div><p class="rw-note">🤝 ' + tt('rw.trade.fair') + '</p>';
  }

  /* ---------- badges page: sets, filters, progress ---------- */
  var bFilter = 'all', bSet = 'all';
  function vBadges(p, sub2) {
    if (sub2 && SETS.some(function (x) { return x.id === sub2; })) bSet = sub2;
    var s = stats(p.id);
    var h = '<section class="phead c-orange"><span class="pi">🏅</span><div><h1>' + tt('ach.title') + '</h1><p>' + tt('rw.badges.sub') + '</p></div><div class="pmeta">' + tt('rw.badges.count', { n: s.badges, t: BADGES.length }) + '<div class="bar" style="margin-top:8px;--c:var(--orange)"><i style="width:' + Math.round(s.badges / BADGES.length * 100) + '%"></i></div></div></section>';
    h += '<div class="rw-bfilters"><div class="seg rw-seg">' + ['all', 'earned', 'locked'].map(function (k) { return '<button class="' + (bFilter === k ? 'on' : '') + '" data-rw="bfilter" data-k="' + k + '">' + tt('rw.badges.f.' + k) + '</button>'; }).join('') + '</div>' +
      '<div class="pills rw-setpills" id="rw-bsets">' + setPills(p) + '</div></div><div id="rw-badges">' + badgesHtml(p) + '</div>';
    return h;
  }
  function setPills(p) {
    return '<button class="pill all' + (bSet === 'all' ? ' on' : '') + '" data-rw="bset" data-k="all">' + tt('filter.all') + '</button>' + SETS.map(function (st) {
      var list = BADGES.filter(function (a) { return a.set === st.id; }), got = list.filter(function (a) { return p.ach && p.ach[a.id]; }).length;
      return '<button class="pill all' + (bSet === st.id ? ' on' : '') + '" data-rw="bset" data-k="' + st.id + '">' + st.icon + ' ' + esc(setName(st)) + ' <small>' + got + '/' + list.length + '</small></button>'; }).join('');
  }
  function badgesHtml(p) {
    var s = stats(p.id), out = '';
    SETS.forEach(function (st) {
      if (bSet !== 'all' && bSet !== st.id) return;
      var list = BADGES.filter(function (a) { return a.set === st.id; }), got = list.filter(function (a) { return p.ach && p.ach[a.id]; }).length;
      var show = list.filter(function (a) { var on = !!(p.ach && p.ach[a.id]); return bFilter === 'all' || (bFilter === 'earned' ? on : !on); });
      if (!show.length) return;
      out += '<section class="card w rw-bgroup"><div class="rw-bgh"><h3>' + st.icon + ' ' + esc(setName(st)) + '</h3><span>' + got + ' / ' + list.length + '</span></div><div class="bar rw-bgbar"><i style="width:' + Math.round(got / list.length * 100) + '%"></i></div><div class="rw-btiers">' + show.map(function (a) {
        var on = !!(p.ach && p.ach[a.id]), secret = a.hidden && !on, v = Math.min(s[a.stat] | 0, target(a)), pct = Math.round(v / target(a) * 100);
        return '<div class="rw-badge t-' + a.tier + (on ? ' on' : '') + (secret ? ' secret' : '') + '"><div class="rw-bimg"><img src="' + bImg(a, !on) + '" alt="" loading="lazy">' + (a.auto ? '<span class="rw-bemo">' + (COLLMAP[a.coll] || {}).icon + '</span>' : '') + '</div>' +
          '<b>' + (secret ? tt('rw.badges.secretT') : esc(bTitle(a))) + '</b><small>' + (secret ? tt('rw.badges.secretD') : esc(bDesc(a))) + '</small>' +
          (on ? '<span class="rw-got">✓ ' + tt('ach.earned') + '</span>' : secret ? '' : '<div class="bar"><i style="width:' + pct + '%"></i></div><span class="rw-prog">' + num(v) + ' / ' + num(target(a)) + '</span>') +
          '<span class="rw-tiert t-' + a.tier + '">' + tt('rw.tier.' + a.tier) + '</span></div>';
      }).join('') + '</div></section>';
    });
    return out || '<div class="card w empty">' + tt('rw.badges.none') + '</div>';
  }

  /* ---------- modals ---------- */
  function overlay(inner, cls) {
    var o = document.createElement('div'); o.className = 'overlay rw-ov'; o.innerHTML = '<div class="dialog rw-dlg ' + (cls || '') + '" role="dialog" aria-modal="true">' + inner + '</div>';
    document.body.appendChild(o);
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-close]')) { o.remove(); refresh(); } });
    return o;
  }
  function packModal(pid) {
    var r = rp(pid); if (!r.packs.length) return;
    var k = r.packs.some(function (x) { return x.k === 'shiny'; }) ? 'shiny' : 'std';
    var o = overlay('<h2>' + tt('rw.open.pick') + '</h2><p class="sub">' + tt(k === 'shiny' ? 'rw.open.shinyNote' : 'rw.open.pickSub') + '</p><div class="rw-pickser">' +
      D.series.concat([{ id: 'mix' }]).map(function (se) { return '<button class="rw-pser" data-ser="' + se.id + '">' + packArt(se.id, k) + '<b>' + (se.id === 'mix' ? tt('rw.open.mix') : esc(seName(se))) + '</b></button>'; }).join('') + '</div><button class="btn soft" data-close>' + tt('rw.open.later') + '</button>', 'rw-packdlg');
    o.querySelectorAll('[data-ser]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); revealPack(o, pid, b.dataset.ser, k); }); });
  }
  function revealPack(o, pid, series, k) {
    var d = o.querySelector('.dialog');
    d.innerHTML = '<h2>' + tt('rw.open.tap') + '</h2><button class="rw-bigpack shake" data-tear aria-label="' + tt('rw.open.tap') + '">' + packArt(series, k) + '</button>';
    tick();
    d.querySelector('[data-tear]').addEventListener('click', function (e) {
      e.stopPropagation();
      var res = openPack(pid, series); if (!res) return;
      popSound(); setTimeout(sparkleSound, 300);
      var left = rp(pid).packs.length;
      d.innerHTML = '<h2>' + tt('rw.open.got') + '</h2><div class="rw-cards">' + res.cards.map(function (c, i) { var s = STK[c.id]; return '<div class="rw-card r-' + s.rarity + '" style="animation-delay:' + (i * .35) + 's"><div class="rw-cin">' + img(s) + '<b>' + esc(sName(s)) + '</b>' + rar(s.rarity) + (c.isNew ? '<span class="rw-new">' + tt('card.new') + '</span>' : '<span class="rw-dup">×' + c.count + '</span>') + '</div></div>'; }).join('') + '</div>' +
        '<div class="rw-bacts" style="justify-content:center">' + (left ? '<button class="btn cont" data-next>🎁 ' + tt('rw.open.next', { n: left }) + '</button>' : '') + '<button class="btn go" data-close>' + tt('rw.open.done') + '</button></div>';
      var nx = d.querySelector('[data-next]'); if (nx) nx.addEventListener('click', function (ev) { ev.stopPropagation(); o.remove(); packModal(pid); });
      if (res.badges.length) setTimeout(function () { badgeToast(res.badges); }, 1200);
    });
  }
  function stickerModal(pid, id) {
    var s = STK[id], se = SER[s.series], r = rp(pid), c = r.stickers[id] | 0;
    r.newIds = (r.newIds || []).filter(function (x) { return x !== id; }); r.views[id] = 1; save();
    overlay('<div class="rw-detail r-' + s.rarity + '">' + img(s, 'rw-stk xl') + '</div><h2>' + esc(sName(s)) + '</h2><div class="rw-dmeta">' + rar(s.rarity) + '<span class="rw-sertag c-' + se.color + '">' + se.icon + ' ' + esc(seName(se)) + '</span></div><p class="rw-blurb">' + esc(sBlurb(s)) + '</p><p class="rw-have">' + tt('rw.album.have', { n: c }) + (c > 1 ? ' · ' + tt('rw.album.canTrade', { n: c - 1 }) : '') + '</p><button class="btn go" data-close>' + tt('btn.ok') + '</button>', 'rw-sdlg');
    tick(); badgeToast(checkFor(pid));
  }
  function shopModal(pid) {
    var r = rp(pid), st = stats(pid), miss = D.stickers.filter(function (x) { return !(r.stickers[x.id] > 0); });
    var o = overlay('<h2>🔁 ' + tt('rw.shop.title') + '</h2><p class="sub">' + tt('rw.album.dupes', { n: st.dupes }) + '</p><div class="rw-shopgrid">' + miss.map(function (x) { var cost = SWAP_COST[x.rarity], ok = st.dupes >= cost; return '<button class="rw-shopit' + (ok ? '' : ' no') + '" data-buy="' + x.id + '"' + (ok ? '' : ' disabled') + '>' + img(x, 'rw-stk sil2') + '<b>' + esc(sName(x)) + '</b>' + rar(x.rarity) + '<small>' + tt('rw.shop.cost', { n: cost }) + '</small></button>'; }).join('') + '</div><button class="btn soft" data-close>' + tt('btn.cancel') + '</button>', 'rw-shopdlg');
    o.querySelectorAll('[data-buy]').forEach(function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); if (swapShop(pid, b.dataset.buy)) { sparkleSound(); o.remove(); refresh(); stickerModal(pid, b.dataset.buy); } }); });
  }

  /* ---------- events ---------- */
  function refresh() { if (window.PG_APP) window.PG_APP.render(); }
  function $id(x) { return document.getElementById(x); }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-rw]'); if (!el) return;
    var d = el.dataset, p = S.active(); if (!p) return;
    switch (d.rw) {
      case 'openpack': packModal(p.id); break;
      case 'stk': stickerModal(p.id, d.id); break;
      case 'shop': shopModal(p.id); break;
      case 'atab': albumTab = d.k; tick(); $id('rw-album').innerHTML = albumHtml(p); document.querySelectorAll('[data-rw="atab"]').forEach(function (b) { b.classList.toggle('on', b.dataset.k === albumTab); }); break;
      case 'jump': e.preventDefault(); var tg = $id('series-' + d.k); if (tg) tg.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'bfilter': bFilter = d.k; tick(); $id('rw-badges').innerHTML = badgesHtml(p); document.querySelectorAll('[data-rw="bfilter"]').forEach(function (b) { b.classList.toggle('on', b.dataset.k === bFilter); }); break;
      case 'bset': bSet = d.k; tick(); $id('rw-badges').innerHTML = badgesHtml(p); $id('rw-bsets').innerHTML = setPills(p); break;
      case 'looktab': lookTab = d.k; tick(); $id('rw-builder').innerHTML = builderHtml(); break;
      case 'lookopt': draft[lookTab] = +d.i; tick(); $id('rw-builder').innerHTML = builderHtml(); break;
      case 'lookrand': draft = randLook(); popSound(); $id('rw-builder').innerHTML = builderHtml(); break;
      case 'looksave': var rr0 = rp(p.id); rr0.look = Object.assign({}, draft); rr0.lookSaves = (rr0.lookSaves | 0) + 1; save(); S.updateProfile(p.id, { avatar: 'look:' + p.id }); sparkleSound(); badgeToast(checkFor(p.id)); draft = null; location.hash = '#/me'; break;
      case 'nicka': nickDraft.a = +d.i; tick(); $id('rw-nick').innerHTML = nickHtml(); break;
      case 'nickb': nickDraft.b = +d.i; tick(); $id('rw-nick').innerHTML = nickHtml(); break;
      case 'nickn': nickDraft.n = ((nickDraft.n - 1 + (+d.d) + 99) % 99) + 1; tick(); $id('rw-nick').innerHTML = nickHtml(); break;
      case 'nickrand': var nn = randNick(); nickDraft.a = nn.a; nickDraft.b = nn.b; nickDraft.n = nn.n; popSound(); $id('rw-nick').innerHTML = nickHtml(); break;
      case 'nicksave': rp(p.id).nick = { a: nickDraft.a, b: nickDraft.b, n: nickDraft.n }; save(); sparkleSound(); badgeToast(checkFor(p.id)); nickDraft = null; location.hash = '#/me'; break;
      case 'scope': rankScope = d.k; tick(); refresh(); break;
      case 'metric': rankMetric = d.k; tick(); refresh(); break;
      case 'pals': db.settings.pals = el.checked; save(); fillBoard(p); break;
      case 'mkclass': PGRewards.backend.createClass(p.id).then(function (c) { rankScope = c.code; sparkleSound(); badgeToast(checkFor(p.id)); refresh(); }); break;
      case 'join':
        var inp = $id('rw-code');
        PGRewards.backend.joinClass(p.id, inp ? inp.value : '').then(function (res) {
          if (!res.ok) { var er = $id('rw-cerr'); if (er) er.textContent = t('rw.class.err.' + res.err); return; }
          rankScope = res.cls.code; sparkleSound(); badgeToast(checkFor(p.id)); refresh();
        }); break;
      case 'leave': PGRewards.backend.leaveClass(p.id, d.k).then(function () { rankScope = 'device'; refresh(); }); break;
      case 'partner': trade = { a: p.id, b: d.id, give: { a: {}, b: {} }, ok: { a: false, b: false } }; tick(); refresh(); break;
      case 'take': case 'untake':
        var g = trade.give[d.side], rr = rp(trade[d.side]);
        if (d.rw === 'take') { if ((rr.stickers[d.id] | 0) - (g[d.id] | 0) > 1) g[d.id] = (g[d.id] | 0) + 1; }
        else { g[d.id]--; if (g[d.id] <= 0) delete g[d.id]; }
        trade.ok.a = trade.ok.b = false; tick(); $id('rw-trade').innerHTML = tradeHtml(); break;
      case 'agree': trade.ok[d.side] = !trade.ok[d.side]; tone(trade.ok[d.side] ? 660 : 440, .15, 0, 'triangle'); $id('rw-trade').innerHTML = tradeHtml(); break;
      case 'swap':
        if (!(trade.ok.a && trade.ok.b)) break;
        PGRewards.backend.commitTrade(trade).then(function (res) {
          if (!res.ok) { trade.ok.a = trade.ok.b = false; $id('rw-trade').innerHTML = tradeHtml(); return; }
          trade.done = true; sparkleSound(); $id('rw-trade').innerHTML = tradeHtml();
          badgeToast(res.badgesA); badgeToast(res.badgesB, prof(trade.b) && prof(trade.b).name);
        }); break;
      case 'tradecancel': trade = null; refresh(); break;
      case 'tradeagain': trade = { a: trade.a, b: trade.b, give: { a: {}, b: {} }, ok: { a: false, b: false } }; refresh(); break;
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'rw-code') { var b = document.querySelector('[data-rw="join"]'); if (b) b.click(); } });

  /* Well Done modal: add the points line (the platform modal is created by app.js) */
  new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.id !== 'welldone' || !lastGain || Date.now() - lastGain.at > 4000) return;
        var g = n.querySelector('.gain'); if (!g) return;
        var x = document.createElement('div'); x.className = 'rw-wd';
        x.innerHTML = '<div class="rw-wdp">✨ ' + tt('rw.wd.points', { n: lastGain.pts }) + '</div><div class="rw-wdparts">' + lastGain.parts.map(function (q) { return '<span>' + tt('rw.rule.' + q[0]) + ' +' + q[1] + '</span>'; }).join('') + '</div>' +
          (lastGain.levelUp ? '<div class="rw-wdl">🚀 ' + tt('rw.wd.level', { n: lastGain.levelUp }) + '</div>' : '') +
          (lastGain.packs ? '<div class="rw-wdk">🎁 ' + tt(lastGain.packs === 1 ? 'rw.wd.pack1' : 'rw.wd.packs', { n: lastGain.packs }) + '</div>' : '');
        g.parentNode.insertBefore(x, g.nextSibling);
        lastGain = null;
      });
    });
  }).observe(document.body, { childList: true });

  /* ---------- public API used by app.js ---------- */
  var lastAfter = '';
  window.PGRewards = {
    backend: LocalBackend,
    view: function (route) {
      var m = route.match(/^#\/(rewards|me|stickers|ranks|trade|achievements)(?:\/([\w-]+))?/); if (!m) return null;
      var p = S.active(); if (!p) return null;
      var f = { rewards: vLanding, me: vMe, stickers: vAlbum, ranks: vRanks, trade: vTrade, achievements: vBadges }[m[1]];
      return { key: m[1] === 'achievements' ? '#/achievements' : '#/rewards', body: '<div class="rw">' + sub('#/' + m[1]) + f(p, m[2]) + '</div>' };
    },
    after: function (route) {
      var p = S.active(); if (!p) return;
      var sn = document.querySelector('.rw-sub'), so = sn && sn.querySelector('a.on'); if (so && sn.scrollWidth > sn.clientWidth) sn.scrollLeft = Math.max(0, so.offsetLeft - sn.clientWidth / 2 + so.offsetWidth / 2);
      var r = rp(p.id), ch = false;
      if (route !== lastAfter) {
        if (/^#\/rewards/.test(route) && !r.guide) { r.guide = 1; ch = true; }
        if (/^#\/ranks/.test(route)) { r.rankViews = (r.rankViews | 0) + 1; ch = true; }
      }
      lastAfter = route;
      if (S.settings().theme === 'dark' && !r.flags.dark) { r.flags.dark = 1; ch = true; }
      if (S.settings().lang !== 'en' && !r.flags.lang) { r.flags.lang = 1; ch = true; }
      if (ch) save();
      var got = checkFor(p.id); if (got.length) badgeToast(got);
      if (/^#\/ranks/.test(route)) fillBoard(p);
    },
    avatarHtml: function (id) { if (typeof id !== 'string' || id.indexOf('look:') !== 0) return null; var r = db.players[id.slice(5)]; return r && r.look ? lookSvg(r.look) : null; },
    heroButton: function () { return '<a class="rw-herobtn" href="#/rewards">🎁 ' + tt('rw.hero.btn') + '</a>'; },
    homeStrip: function () {
      var p = S.active(); if (!p) return '';
      var s = stats(p.id), r = rp(p.id), show = ['coco', 'comet', 'tickle', 'zippy'];
      return '<a class="card rw-strip" href="' + (r.packs.length ? '#/stickers/open' : '#/rewards') + '"><div class="rw-stk4">' + show.map(function (id) { return '<img src="assets/stickers/' + id + '.svg" alt="">'; }).join('') + '</div><div class="rw-stt"><b>' + tt('rw.strip.title') + '</b>' +
        '<span>' + tt('rw.level', { n: s.level }) + ' · ' + tt(titleKey(s.level)) + ' · ✨ ' + num(s.pts) + ' · 📒 ' + s.unique + '/' + D.stickers.length + ' · 🏅 ' + s.badges + '/' + BADGES.length + '</span></div>' +
        (r.packs.length ? '<span class="rw-sbadge">🎁 ' + tt(r.packs.length === 1 ? 'rw.packsWait1' : 'rw.packsWait', { n: r.packs.length }) + '</span>' : '<span class="rw-sgo">' + tt('rw.strip.go') + ' →</span>') + '</a>';
    },
    badges: function () { return BADGES; },
    /* for tests and a future parent corner */
    _stats: stats, _data: function () { return db; }, _openPack: openPack, _checkFor: checkFor, _lookSvg: lookSvg
  };
})();
