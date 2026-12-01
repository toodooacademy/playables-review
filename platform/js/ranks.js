/* Puzzle Galaxy rankings for the home shelves "Most played", "Popular" and "Kids' Top Picks".
   Everything is counted on this device only, from js/store.js data. Nothing is sent anywhere.
   A "play" = opening a game + each finished level (store fields plays + fin).

   Pluggable data layer: each source returns { <gameId>: count }. To use a future online count
   (only with parent consent, no personal data), replace a source, for example:
     PGRanks.sources.popular = function () { return window.MY_CACHED_COUNTS || {}; };
   The shelves and the "See all" pages call PGRanks.list(kind, games) and need no other change. */
window.PGRanks = (function () {
  'use strict';
  function score(st) { return st ? (st.plays | 0) + (st.fin | 0) : 0; }
  var sources = {
    /* this player's own replays */
    most: function (S) { var p = S.active(), out = {}; if (!p) return out; Object.keys(p.games || {}).forEach(function (id) { out[id] = score(p.games[id]); }); return out; },
    /* every player profile on this device added together */
    popular: function (S) { var out = {}; S.profiles().forEach(function (p) { Object.keys(p.games || {}).forEach(function (id) { out[id] = (out[id] || 0) + score(p.games[id]); }); }); return out; }
  };
  function list(kind, games) {
    if (kind === 'picks') { var by = {}; games.forEach(function (g) { by[g.id] = g; }); return (window.PG_PICKS || []).filter(function (id, i, a) { return by[id] && a.indexOf(id) === i; }).map(function (id) { return { g: by[id], n: 0 }; }); }
    var c = (sources[kind] || sources.most)(window.PGStore) || {};
    return games.map(function (g, i) { return { g: g, n: c[g.id] | 0, i: i }; }).filter(function (x) { return x.n > 0; })
      .sort(function (a, b) { return b.n - a.n || a.i - b.i; });
  }
  return { sources: sources, list: list, score: score };
})();
