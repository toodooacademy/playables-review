/* Puzzle Galaxy cosmetic and badge content. Edit freely; text lives in i18n/*.js.
   Avatars with cost 0 are free. Coins are earned only by playing and only unlock avatars. */
window.PG_CONTENT = {
  avatars: [
    { id: 'fox',     emoji: '🦊', color: 'orange',   cost: 0 },
    { id: 'panda',   emoji: '🐼', color: 'mint',     cost: 0 },
    { id: 'frog',    emoji: '🐸', color: 'mint',     cost: 0 },
    { id: 'tiger',   emoji: '🐯', color: 'orange',   cost: 0 },
    { id: 'bunny',   emoji: '🐰', color: 'pink',     cost: 0 },
    { id: 'koala',   emoji: '🐨', color: 'blue',     cost: 0 },
    { id: 'lion',    emoji: '🦁', color: 'orange',   cost: 0 },
    { id: 'octopus', emoji: '🐙', color: 'lavender', cost: 0 },
    { id: 'penguin', emoji: '🐧', color: 'blue',     cost: 0 },
    { id: 'chick',   emoji: '🐥', color: 'orange',   cost: 0 },
    { id: 'unicorn', emoji: '🦄', color: 'lavender', cost: 60 },
    { id: 'dragon',  emoji: '🐲', color: 'mint',     cost: 90 },
    { id: 'dino',    emoji: '🦖', color: 'mint',     cost: 120 },
    { id: 'whale',   emoji: '🐳', color: 'blue',     cost: 150 },
    { id: 'owl',     emoji: '🦉', color: 'lavender', cost: 180 },
    { id: 'rocket',  emoji: '🚀', color: 'pink',     cost: 240 },
    { id: 'planet',  emoji: '🪐', color: 'lavender', cost: 300 },
    { id: 'rainbow', emoji: '🌈', color: 'pink',     cost: 400 }
  ],
  /* Badge ids map to i18n keys ach.<id>.t (title) and ach.<id>.d (how to earn).
     "test" receives the stats object built in app.js (see computeStats). */
  achievements: [
    { id: 'first-win',  icon: '⭐', color: 'orange',   test: function (s) { return s.levels >= 1; } },
    { id: 'three-star', icon: '🌟', color: 'pink',     test: function (s) { return s.threeStar; } },
    { id: 'levels-10',  icon: '🧗', color: 'blue',     test: function (s) { return s.levels >= 10; } },
    { id: 'levels-50',  icon: '🏔️', color: 'lavender', test: function (s) { return s.levels >= 50; } },
    { id: 'stars-25',   icon: '✨', color: 'orange',   test: function (s) { return s.stars >= 25; } },
    { id: 'stars-100',  icon: '🏆', color: 'orange',   test: function (s) { return s.stars >= 100; } },
    { id: 'try-5',      icon: '🔍', color: 'mint',     test: function (s) { return s.tried >= 5; } },
    { id: 'try-20',     icon: '🧭', color: 'mint',     test: function (s) { return s.tried >= 20; } },
    { id: 'all-coll',   icon: '🪐', color: 'lavender', test: function (s) { return s.allCollections; } },
    { id: 'master',     icon: '👑', color: 'pink',     test: function (s) { return s.mastered >= 1; } },
    { id: 'minutes-30', icon: '😊', color: 'blue',     test: function (s) { return s.minutes >= 30; } },
    { id: 'new-look',   icon: '🎭', color: 'pink',     test: function (s) { return s.unlocked >= 1; } }
  ]
};
