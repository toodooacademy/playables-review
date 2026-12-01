/* Puzzle Galaxy local store. Everything is saved in this browser's localStorage under one key.
   No accounts, no server, no network. Data shape (v1):
   { v:1, settings:{lang,theme,mute}, active:<profileId|null>, profiles:[{
       id, name, avatar, created, coins, coinsEarned, unlocked:[avatarId],
       games:{ <gameId>:{ best:{<levelIndex>:stars}, plays (opens), fin (finished levels), last } },
       results:[{ game, level, stars, coins, at }],      // newest first, max 30
       days:{ 'YYYY-MM-DD':{ sec, plays } },            // minutes and plays per local day
       ach:{ <badgeId>: timestamp } }] } */
window.PGStore = (function () {
  'use strict';
  var KEY = 'puzzleGalaxy.v1';
  var db = load();
  function fresh() { return { v: 1, settings: { lang: 'en', theme: 'light', mute: false }, active: null, profiles: [] }; }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1 && Array.isArray(d.profiles)) return d; } catch (e) {}
    return fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }
  function today(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function active() { return db.profiles.find(function (p) { return p.id === db.active; }) || null; }
  function day(p) { var k = today(); return p.days[k] || (p.days[k] = { sec: 0, plays: 0 }); }
  return {
    today: today,
    settings: function () { return db.settings; },
    setSetting: function (k, v) { db.settings[k] = v; save(); },
    profiles: function () { return db.profiles; },
    active: active,
    setActive: function (id) { db.active = id; save(); },
    addProfile: function (name, avatar) {
      var p = { id: uid(), name: name, avatar: avatar, created: Date.now(), coins: 0, coinsEarned: 0, unlocked: [], games: {}, results: [], days: {}, ach: {} };
      db.profiles.push(p); db.active = p.id; save(); return p;
    },
    updateProfile: function (id, patch) { var p = db.profiles.find(function (x) { return x.id === id; }); if (p) { Object.assign(p, patch); save(); } return p; },
    removeProfile: function (id) { db.profiles = db.profiles.filter(function (p) { return p.id !== id; }); if (db.active === id) db.active = null; save(); },
    resetProgress: function (id) {
      var p = db.profiles.find(function (x) { return x.id === id; }); if (!p) return;
      Object.assign(p, { coins: 0, coinsEarned: 0, unlocked: [], games: {}, results: [], days: {}, ach: {} });
      if (window.PG_CONTENT) { var a = PG_CONTENT.avatars.find(function (x) { return x.id === p.avatar; }); if (a && a.cost) p.avatar = 'fox'; }
      save();
    },
    gameState: function (p, id) { return (p && p.games[id]) || { best: {}, plays: 0, last: 0 }; },
    noteOpen: function (gameId) {
      var p = active(); if (!p) return;
      var g = p.games[gameId] || (p.games[gameId] = { best: {}, plays: 0, last: 0 });
      g.plays++; g.last = Date.now(); day(p).plays++; save();
    },
    /* Called when a game reports a finished level. Coins: 5 per star, +5 the first time a level is cleared. */
    recordFinish: function (gameId, level, stars) {
      var p = active(); if (!p) return null;
      stars = Math.max(1, Math.min(3, stars | 0));
      var g = p.games[gameId] || (p.games[gameId] = { best: {}, plays: 0, last: 0 });
      var prev = g.best[level] | 0, firstClear = !prev;
      if (stars > prev) g.best[level] = stars;
      g.fin = (g.fin | 0) + 1;                          // finished levels, for the on-device 'Most played' ranking
      g.last = Date.now();
      var coins = stars * 5 + (firstClear ? 5 : 0);
      p.coins += coins; p.coinsEarned += coins;
      p.results.unshift({ game: gameId, level: level, stars: stars, coins: coins, at: Date.now() });
      p.results = p.results.slice(0, 30);
      save();
      return { coins: coins, firstClear: firstClear, improved: stars > prev };
    },
    addSeconds: function (n) { var p = active(); if (!p || n <= 0) return; day(p).sec += n; save(); },
    unlockAvatar: function (avatarId, cost) {
      var p = active(); if (!p || p.unlocked.indexOf(avatarId) >= 0 || p.coins < cost) return false;
      p.coins -= cost; p.unlocked.push(avatarId); p.avatar = avatarId; save(); return true;
    },
    grantBadges: function (ids) { var p = active(); if (!p) return; ids.forEach(function (id) { p.ach[id] = Date.now(); }); save(); },
    _raw: function () { return db; }
  };
})();
