/* Kellen Games intro scenes + parent account (update 1.1).
   Kid cards: Welcome, name, age, favorite game types, Enjoy!  Then (optional) a grown-up gate,
   parent sign up / sign in / forgot password (Supabase Auth over plain fetch, no SDK) and a plan card.
   The kid's name, age and favorite types stay in this device's localStorage (puzzleGalaxy.v1 profile).
   Only the parent email + auth record (with plan in its user metadata) live in Supabase.
   Shown on first launch only; replay with ?onboarding=1 or Settings > Intro and grown-ups.
   Loaded before js/app.js; app.js calls PGOnboard.init(helpers) and PGOnboard.intercept() in render(). */
window.PGOnboard = (function () {
  'use strict';
  var S = window.PGStore, R = window.PG_REGISTRY, CFG = window.PG_PARENT_CONFIG || {};
  var H = null;                       // helpers from app.js: t, esc, mascot, chime, tick, render, app, langPill
  var PKEY = 'kellen.parent.v1';      // parent session on this device: { email, plan, access_token, refresh_token, expires_at }
  var KID = ['welcome', 'name', 'age', 'likes', 'enjoy'];
  var ob = { on: false, step: 'welcome', mode: 'first', back: '#/home', draft: null, msg: '', err: '', busy: false, authTab: 'up', gate: null, after: 'plan' };


  /* Kellen, a girl, is the mascot on the intro Welcome and Enjoy cards only.
     The Puzzle Galaxy header still uses the platform brandmark (unchanged). */
  function kellen() {
    return '<svg viewBox="0 0 200 240" aria-hidden="true">' +
      '<defs><linearGradient id="klHair" x1="20%" y1="0%" x2="80%" y2="100%"><stop offset="0" stop-color="#ffb3c7"/><stop offset="1" stop-color="#ef6f98"/></linearGradient>' +
      '<linearGradient id="klHairDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef6f98"/><stop offset="1" stop-color="#d94a7a"/></linearGradient>' +
      '<linearGradient id="klSkin" x1="30%" y1="10%" x2="70%" y2="100%"><stop offset="0" stop-color="#ffe7d8"/><stop offset="1" stop-color="#ffcbb0"/></linearGradient>' +
      '<linearGradient id="klDress" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9b8ff"/><stop offset="1" stop-color="#8e6fe8"/></linearGradient></defs>' +
      '<ellipse cx="100" cy="228" rx="46" ry="7" fill="#2e3250" opacity=".12"/>' +
      '<ellipse cx="40" cy="108" rx="18" ry="34" fill="url(#klHairDark)" transform="rotate(22 40 108)"/>' +
      '<circle cx="48" cy="74" r="13" fill="#8e6fe8"/><circle cx="48" cy="74" r="7" fill="#ffc93c"/>' +
      '<ellipse cx="160" cy="108" rx="18" ry="34" fill="url(#klHairDark)" transform="rotate(-22 160 108)"/>' +
      '<circle cx="152" cy="74" r="13" fill="#8e6fe8"/><circle cx="152" cy="74" r="7" fill="#ffc93c"/>' +
      '<ellipse cx="100" cy="102" rx="56" ry="60" fill="url(#klHair)"/>' +
      '<path d="M74 164 Q52 176 50 202" stroke="#ffcbb0" stroke-width="13" fill="none" stroke-linecap="round"/>' +
      '<path d="M126 164 Q154 148 164 118" stroke="#ffcbb0" stroke-width="13" fill="none" stroke-linecap="round"/>' +
      '<circle cx="164" cy="110" r="9" fill="#ffcbb0"/><circle cx="170" cy="104" r="3.2" fill="#ffcbb0"/>' +
      '<path d="M78 156 C92 148 108 148 122 156 L140 208 C118 220 82 220 60 208 Z" fill="url(#klDress)"/>' +
      '<ellipse cx="76" cy="162" rx="12" ry="8" fill="#9b82ff"/><ellipse cx="124" cy="162" rx="12" ry="8" fill="#9b82ff"/>' +
      '<path d="M86 206 L82 222" stroke="#ffcbb0" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<path d="M114 206 L118 222" stroke="#ffcbb0" stroke-width="11" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="78" cy="226" rx="13" ry="6.5" fill="#7c5cf0"/><ellipse cx="122" cy="226" rx="13" ry="6.5" fill="#7c5cf0"/>' +
      '<path d="M90 140 L110 140 L108 158 Q100 164 92 158 Z" fill="#ffcbb0"/>' +
      '<circle cx="100" cy="96" r="46" fill="url(#klSkin)"/>' +
      '<path d="M55 88 Q58 50 100 48 Q142 50 145 88 Q132 64 112 62 Q100 78 88 62 Q68 64 55 88 Z" fill="url(#klHair)"/>' +
      '<path d="M56 62 l3.5 8.5 9 1-7 6.5 2 9-7.5-4.5-7.5 4.5 2-9-7-6.5 9-1z" fill="#ffc93c" stroke="#f2a20c" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="M78 96 q9 -11 18 0" stroke="#24305e" stroke-width="4.8" fill="none" stroke-linecap="round"/>' +
      '<path d="M104 96 q9 -11 18 0" stroke="#24305e" stroke-width="4.8" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="70" cy="112" rx="9" ry="5.5" fill="#ff8fb1" opacity=".75"/><ellipse cx="130" cy="112" rx="9" ry="5.5" fill="#ff8fb1" opacity=".75"/>' +
      '<path d="M86 114 q14 16 28 0" stroke="#24305e" stroke-width="4.2" fill="#ff6f91" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M100 180 l3 7 7.5 1-5.5 5 1.5 7.5-6.5-4-6.5 4 1.5-7.5-5.5-5 7.5-1z" fill="#ffc93c" stroke="#f2a20c" stroke-width="1" stroke-linejoin="round"/>' +
      '</svg>';
  }
  function kellenFig(extra) {
    return '<div class="ob-mascot ob-kellen' + (extra ? ' ' + extra : '') + '">' + kellen() + '<span class="ob-orbit" aria-hidden="true">✦</span></div>';
  }

  /* ---------- helpers ---------- */
  function t(k, v) { return H.t(k, v); }
  function T(k, v) { return H.esc(H.t(k, v)); }
  function esc(s) { return H.esc(s); }
  function prof() { return S.active(); }
  function configured() { return !!(CFG.provider === 'supabase' && /^https:\/\/[\w.-]+$/.test(CFG.url || '') && (CFG.anonKey || '').length > 20); }
  function parent() { try { return JSON.parse(localStorage.getItem(PKEY)) || null; } catch (e) { return null; } }
  function setParent(p) { try { if (p) localStorage.setItem(PKEY, JSON.stringify(p)); else localStorage.removeItem(PKEY); } catch (e) {} }
  function kidColls() { return R.collections.filter(function (c) { return !c.trial; }); }
  function likesOf(p) { return (p && Array.isArray(p.likes)) ? p.likes.filter(function (id) { return kidColls().some(function (c) { return c.id === id; }); }) : []; }

  /* ---------- Supabase Auth (REST). Errors map to friendly, localized messages. ---------- */
  function api(path, opts) {
    opts = opts || {};
    var ctl = window.AbortController ? new AbortController() : null, timer = ctl && setTimeout(function () { ctl.abort(); }, 15000);
    var headers = { 'apikey': CFG.anonKey, 'Content-Type': 'application/json' };
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    return fetch(CFG.url.replace(/\/$/, '') + '/auth/v1/' + path, { method: opts.method || 'POST', headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined, signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); return r.text().then(function (x) { var j = {}; try { j = x ? JSON.parse(x) : {}; } catch (e) {} if (!r.ok) { var er = new Error(j.msg || j.error_description || j.message || ('HTTP ' + r.status)); er.status = r.status; er.code = j.error_code || j.error || ''; throw er; } return j; }); },
            function (e) { if (timer) clearTimeout(timer); var er = new Error('network'); er.net = true; throw er; });
  }
  function errKey(e) {
    var m = ((e && (e.code + ' ' + e.message)) || '').toLowerCase();
    if (e && e.net) return 'par.err.net';
    if (/already|exists|registered/.test(m)) return 'par.err.exists';
    if (/not confirmed|email_not_confirmed/.test(m)) return 'par.check';
    if (/invalid login|invalid_grant|invalid_credentials/.test(m)) return 'par.err.creds';
    if (/password/.test(m) && /(short|weak|least|characters)/.test(m)) return 'par.err.pw';
    if (/rate|too many|429/.test(m) || (e && e.status === 429)) return 'par.err.rate';
    return 'par.err.gen';
  }
  function saveSession(j, email) {
    var u = j.user || {}, md = u.user_metadata || {};
    setParent({ email: u.email || email, plan: md.plan || 'free', access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 });
  }
  function freshToken() {
    var p = parent(); if (!p || !p.refresh_token) return Promise.reject(new Error('no session'));
    if (p.expires_at - Date.now() > 60000) return Promise.resolve(p.access_token);
    return api('token?grant_type=refresh_token', { body: { refresh_token: p.refresh_token } }).then(function (j) { saveSession(j, p.email); return j.access_token; });
  }
  var Auth = {
    signUp: function (email, pw) { return api('signup', { body: { email: email, password: pw, data: { plan: 'free' } } }); },
    signIn: function (email, pw) { return api('token?grant_type=password', { body: { email: email, password: pw } }); },
    recover: function (email) { return api('recover' + (CFG.resetRedirect ? '?redirect_to=' + encodeURIComponent(CFG.resetRedirect) : ''), { body: { email: email } }); },
    setPassword: function (token, pw) { return api('user', { method: 'PUT', token: token, body: { password: pw } }); },
    setPlan: function (plan) { return freshToken().then(function (tok) { return api('user', { method: 'PUT', token: tok, body: { data: { plan: plan } } }); }); },
    /* Account deletion (App Store rule 5.1.1(v)): calls the SQL function public.delete_user() (see RELEASE_STATUS.md). */
    deleteAccount: function () { return freshToken().then(function (tok) { return fetch(CFG.url.replace(/\/$/, '') + '/rest/v1/rpc/delete_user', { method: 'POST', headers: { 'apikey': CFG.anonKey, 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) { if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } }, function () { var e = new Error('network'); e.net = true; throw e; }); }); },
    signOut: function () { var p = parent(); setParent(null); if (p && p.access_token && configured()) api('logout', { token: p.access_token }).catch(function () {}); }
  };

  /* Payment hook. A real paid plan on iOS MUST use Apple In-App Purchase (StoreKit), e.g. a Capacitor IAP
     plugin that sets window.PG_IAP = { purchase(planId) -> Promise<{ok:boolean}> }. Until then this stub
     never charges anything and keeps the family on Free. */
  function purchase(planId) {
    if (window.PG_IAP && typeof window.PG_IAP.purchase === 'function') return Promise.resolve(window.PG_IAP.purchase(planId));
    return Promise.resolve({ ok: false, stub: true });
  }

  /* ---------- flow control ---------- */
  function start(mode, step) {
    var p = prof();
    ob.on = true; ob.mode = mode || 'first'; ob.msg = ''; ob.err = ''; ob.busy = false; ob.gate = null;
    ob.back = (location.hash && location.hash.indexOf('#/play') !== 0) ? location.hash : '#/home';
    ob.draft = { name: p ? p.name : '', age: p && p.age ? p.age : 0, likes: likesOf(p).slice() };
    ob.step = step || (mode === 'edit' ? 'name' : 'welcome');
    if (ob.step === 'gate') newGate();
  }
  function go(step) { ob.step = step; ob.err = ''; ob.msg = ''; if (step === 'gate') newGate(); if (H.tick) H.tick(); paint(); }
  function finish() {
    ob.on = false; S.setSetting('onboarded', 1);
    var to = ob.mode === 'first' ? '#/home' : ob.back;
    if (location.hash === to) H.render(); else location.hash = to;
  }
  function saveKid() {
    var d = ob.draft, p = prof(), patch = { name: d.name, age: d.age || null, likes: d.likes.slice() };
    if (!p || ob.mode === 'new') p = S.addProfile(d.name, 'fox');
    S.updateProfile(p.id, patch); S.setActive(p.id); S.setSetting('onboarded', 1);
  }
  function needsIntro() {
    var st = S.settings();
    if (st.onboarded) return false;
    var p = prof();
    return !p || !S.profiles().length || !p.likes;   // first launch, or a 1.0 player who has not seen the intro yet
  }

  /* ---------- views ---------- */
  function dots() {
    var i = KID.indexOf(ob.step); if (i < 0) return '';
    var list = ob.mode === 'edit' ? KID.slice(1) : KID; i = list.indexOf(ob.step);
    return '<div class="ob-dots" aria-label="' + T('ob.step', { n: i + 1, t: list.length }) + '">' + list.map(function (_, j) { return '<i class="' + (j === i ? 'on' : j < i ? 'done' : '') + '"></i>'; }).join('') + '</div>';
  }
  function backBtn(to) { return '<button type="button" class="btn soft ob-back" data-ob="go" data-to="' + to + '">← ' + T('ob.back') + '</button>'; }
  function sky() {
    var s = ''; for (var i = 0; i < 14; i++) s += '<span style="left:' + ((i * 37) % 97) + '%;top:' + ((i * 53) % 91) + '%;animation-delay:' + (i * .37 % 3).toFixed(2) + 's;font-size:' + (12 + (i % 4) * 6) + 'px">' + ['✦', '★', '✧', '•'][i % 4] + '</span>';
    return '<div class="ob-sky" aria-hidden="true">' + s + '<b class="pl p1"></b><b class="pl p2"></b><b class="pl p3"></b></div>';
  }
  function frame(inner, cls) {
    return '<div class="ob view" data-step="' + ob.step + '">' + sky() + '<div class="ob-top"><span class="brand">' + H.mascot('brandmark') + '<span>' + T('app.name') + '</span></span>' + H.langPill() + '</div>' +
      dots() + '<div class="ob-card card ' + (cls || '') + '" role="dialog" aria-modal="true">' + inner + '</div></div>';
  }
  function msgs() { return (ob.err ? '<div class="ob-err" role="alert">' + T(ob.err) + '</div>' : '') + (ob.msg ? '<div class="ob-msg" role="status">' + T(ob.msg) + '</div>' : ''); }

  function vWelcome() {
    return frame(kellenFig() + '<h1 class="ob-hello">' + T('ob.welcome.t') + '</h1><p class="ob-sub ob-hello-s">' + T('ob.welcome.s') + '</p>' +
      '<button class="btn go ob-big" data-ob="go" data-to="name">' + T('ob.welcome.go') + ' ▶</button>', 'c-lavender ob-hero');
  }
  function vName() {
    return frame('<div class="ob-ico">✏️</div><h1>' + T('ob.name.t') + '</h1><p class="ob-sub">' + T('ob.name.s') + '</p>' +
      '<form id="obName" autocomplete="off"><input id="obNameIn" class="ob-input" type="text" maxlength="16" placeholder="' + T('ob.name.ph') + '" value="' + esc(ob.draft.name) + '" autocomplete="off" autocapitalize="words" spellcheck="false" aria-label="' + T('ob.name.t') + '">' +
      '<div class="ob-note">🔒 ' + T('ob.name.note') + '</div>' + msgs() +
      '<div class="ob-acts">' + (ob.mode === 'edit' ? '' : backBtn('welcome')) + '<button class="btn go ob-big" type="submit">' + T('ob.next') + ' ▶</button></div></form>', 'c-pink');
  }
  function vAge() {
    var b = ''; for (var a = 6; a <= 12; a++) b += '<button type="button" class="ob-age' + (ob.draft.age === a ? ' on' : '') + '" data-ob="age" data-age="' + a + '" aria-pressed="' + (ob.draft.age === a) + '">' + a + '</button>';
    return frame('<div class="ob-ico">🎂</div><h1>' + T('ob.age.t', { name: ob.draft.name }) + '</h1><p class="ob-sub">' + T('ob.age.s') + '</p><div class="ob-ages">' + b + '</div>' + msgs() +
      '<div class="ob-acts">' + backBtn('name') + '<button class="btn go ob-big" data-ob="go" data-to="likes"' + (ob.draft.age ? '' : ' disabled') + '>' + T('ob.next') + ' ▶</button></div>', 'c-blue');
  }
  function vLikes() {
    var chips = kidColls().map(function (c) {
      var on = ob.draft.likes.indexOf(c.id) >= 0;
      return '<button type="button" class="ob-chip c-' + c.color + (on ? ' on' : '') + '" data-ob="like" data-id="' + c.id + '" aria-pressed="' + on + '"><span class="ci">' + c.icon + '</span><span>' + T('coll.' + c.id + '.name') + '</span><i class="ck">✓</i></button>';
    }).join('');
    return frame('<div class="ob-ico">💖</div><h1>' + T('ob.likes.t') + '</h1><p class="ob-sub">' + T('ob.likes.s') + '</p><div class="ob-chips">' + chips + '</div>' + msgs() +
      '<div class="ob-acts">' + backBtn('age') + '<button class="btn go ob-big" data-ob="kiddone">' + T(ob.draft.likes.length ? 'ob.next' : 'ob.likes.all') + ' ▶</button></div>', 'c-mint');
  }
  function vEnjoy() {
    var conf = ''; for (var i = 0; i < 28; i++) conf += '<i style="left:' + ((i * 41) % 100) + '%;background:' + ['#ef6f98', '#4c8df0', '#3fb98a', '#f2913a', '#8e6fe8', '#f6b81a'][i % 6] + ';animation-delay:' + (i % 7 * .18).toFixed(2) + 's;--dx:' + ((i % 5) - 2) * 18 + 'px"></i>';
    var picks = ob.draft.likes.map(function (id) { var c = R.collections.find(function (x) { return x.id === id; }); return c ? '<span class="tag c-' + c.color + '">' + c.icon + ' ' + T('coll.' + id + '.name') + '</span>' : ''; }).join('');
    return frame('<div class="ob-confetti" aria-hidden="true">' + conf + '</div>' + kellenFig('ob-jump') + '<h1 class="ob-yay">' + T('ob.enjoy.t', { name: ob.draft.name }) + '</h1><p class="ob-sub">' + T('ob.enjoy.s') + '</p>' +
      (picks ? '<div class="ob-picks">' + picks + '</div>' : '') +
      '<div class="ob-acts"><button class="btn go ob-big" data-ob="enjoyed">' + T('ob.enjoy.go') + ' 🎉</button></div>', 'c-orange ob-hero');
  }
  function vGrown() {
    return frame('<div class="ob-ico">👨‍👩‍👧</div><h1>' + T('ob.grown.t') + '</h1><p class="ob-sub">' + T('ob.grown.s') + '</p>' +
      '<div class="ob-acts ob-col"><button class="btn ob-big" data-ob="go" data-to="gate">🔒 ' + T('ob.grown.yes') + '</button><button class="btn go ob-big" data-ob="finish">▶ ' + T('ob.playnow') + '</button></div>', 'c-lavender');
  }
  function newGate() { var a = 6 + Math.floor(Math.random() * 4), b = 4 + Math.floor(Math.random() * 6); ob.gate = { a: a, b: b, ans: a * b, typed: '' }; }
  function vGate() {
    var g = ob.gate, keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, 'c', 0, 'ok'];
    return frame('<div class="ob-ico">🔒</div><h1>' + T('gate.t') + '</h1><p class="ob-sub">' + T('gate.s') + '</p>' +
      '<div class="ob-q">' + T('gate.q', { a: g.a, b: g.b }) + '</div><div class="ob-typed" aria-live="polite">' + (esc(g.typed) || '&nbsp;') + '</div>' + msgs() +
      '<div class="ob-pad">' + keys.map(function (k) { return k === 'c' ? '<button type="button" class="btn soft" data-ob="key" data-k="c" aria-label="' + T('gate.clear') + '">⌫</button>' : k === 'ok' ? '<button type="button" class="btn go" data-ob="key" data-k="ok">' + T('gate.ok') + '</button>' : '<button type="button" class="btn soft" data-ob="key" data-k="' + k + '">' + k + '</button>'; }).join('') + '</div>' +
      '<div class="ob-acts"><button class="btn soft ob-link" data-ob="finish">' + T(ob.mode === 'first' ? 'ob.playnow' : 'btn.cancel') + '</button></div>', 'c-blue ob-gate');
  }
  function offNote() { return configured() ? '' : '<div class="ob-msg">ℹ️ ' + T('par.off') + '</div>'; }
  function vAuth() {
    var up = ob.authTab === 'up';
    return frame('<div class="ob-ico">' + (up ? '✉️' : '🔑') + '</div><h1>' + T(up ? 'par.t.up' : 'par.t.in') + '</h1><p class="ob-sub">' + T('par.s') + '</p>' +
      '<div class="seg ob-seg"><button type="button" data-ob="tab" data-tab="up" class="' + (up ? 'on' : '') + '">' + T('par.signup') + '</button><button type="button" data-ob="tab" data-tab="in" class="' + (up ? '' : 'on') + '">' + T('par.signin') + '</button></div>' +
      '<form id="obAuth" class="ob-form" novalidate><label for="obEmail">' + T('par.email') + '</label><input id="obEmail" class="ob-input sm" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="name@example.com">' +
      '<label for="obPw">' + T('par.pw') + '</label><input id="obPw" class="ob-input sm" type="password" autocomplete="' + (up ? 'new-password' : 'current-password') + '" minlength="8" placeholder="' + T('par.pwHint') + '">' +
      offNote() + msgs() +
      '<button class="btn go ob-big ob-wide" type="submit"' + (ob.busy ? ' disabled' : '') + '>' + T(ob.busy ? 'par.busy' : (up ? 'par.signup' : 'par.signin')) + '</button></form>' +
      '<div class="ob-links">' + (up ? '' : '<button type="button" class="ob-a" data-ob="go" data-to="forgot">' + T('par.forgot') + '</button>') + '<button type="button" class="ob-a" data-ob="finish">' + T(ob.mode === 'first' ? 'ob.playnow' : 'btn.cancel') + '</button></div>', 'c-pink ob-auth');
  }
  function vForgot() {
    return frame('<div class="ob-ico">🔁</div><h1>' + T('par.forgot.t') + '</h1><p class="ob-sub">' + T('par.forgot.s') + '</p>' +
      '<form id="obForgot" class="ob-form" novalidate><label for="obEmail">' + T('par.email') + '</label><input id="obEmail" class="ob-input sm" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="name@example.com">' +
      offNote() + msgs() + '<button class="btn go ob-big ob-wide" type="submit"' + (ob.busy ? ' disabled' : '') + '>' + T(ob.busy ? 'par.busy' : 'par.forgot.send') + '</button></form>' +
      '<div class="ob-links"><button type="button" class="ob-a" data-ob="go" data-to="auth">← ' + T('par.signin') + '</button></div>', 'c-blue ob-auth');
  }
  function vReset() {
    return frame('<div class="ob-ico">🔑</div><h1>' + T('par.reset.t') + '</h1>' +
      '<form id="obReset" class="ob-form" novalidate><label for="obPw">' + T('par.pw') + '</label><input id="obPw" class="ob-input sm" type="password" autocomplete="new-password" minlength="8" placeholder="' + T('par.pwHint') + '">' + msgs() +
      '<button class="btn go ob-big ob-wide" type="submit"' + (ob.busy ? ' disabled' : '') + '>' + T(ob.busy ? 'par.busy' : 'par.reset.save') + '</button></form>' +
      '<div class="ob-links"><button type="button" class="ob-a" data-ob="finish">' + T('btn.close') + '</button></div>', 'c-blue ob-auth');
  }
  function vPlan() {
    var cur = (parent() || {}).plan || 'free';
    function feat(k) { return '<li>✓ ' + T(k) + '</li>'; }
    return frame('<div class="ob-ico">🌟</div><h1>' + T('plan.t') + '</h1><p class="ob-sub">' + T('plan.s') + '</p><div class="ob-plans">' +
      '<div class="ob-plan c-mint' + (cur === 'free' ? ' on' : '') + '"><div class="pn">' + T('plan.free') + '</div><div class="pp">' + T('plan.freePrice') + '</div><ul>' + feat('plan.free.d1') + feat('plan.free.d2') + feat('plan.free.d3') + '</ul>' +
        '<button class="btn go ob-wide" data-ob="plan" data-plan="free"' + (ob.busy ? ' disabled' : '') + '>' + T(cur === 'free' ? 'plan.keep' : 'plan.pickF') + '</button></div>' +
      '<div class="ob-plan c-lavender prem"><span class="ob-ribbon">' + T('plan.soon') + '</span><div class="pn">✨ ' + T('plan.prem') + '</div><div class="pp">' + T('plan.price') + '</div><ul>' + feat('plan.prem.d1') + feat('plan.prem.d2') + feat('plan.prem.d3') + '</ul>' +
        '<button class="btn ob-wide" data-ob="plan" data-plan="premium"' + (ob.busy ? ' disabled' : '') + '>' + T('plan.pickP') + '</button></div></div>' +
      '<p class="ob-fine">' + T('plan.tbd') + '</p>' + msgs(), 'c-orange ob-planc');
  }
  function vDelete() {
    var p = parent() || {};
    return frame('<div class="ob-ico">🗑️</div><h1>' + T('del.t') + '</h1><p class="ob-sub">' + T('del.s', { email: p.email || '' }) + '</p>' + msgs() +
      '<div class="ob-acts ob-col"><button class="btn ob-big ob-danger" data-ob="delete"' + (ob.busy ? ' disabled' : '') + '>' + T(ob.busy ? 'par.busy' : 'del.yes') + '</button><button class="btn soft ob-big" data-ob="finish">' + T('btn.cancel') + '</button></div>', 'c-pink');
  }
  var VIEWS = { welcome: vWelcome, name: vName, age: vAge, likes: vLikes, enjoy: vEnjoy, grown: vGrown, gate: vGate, auth: vAuth, forgot: vForgot, reset: vReset, plan: vPlan, del: vDelete };
  function paint() {
    H.app.innerHTML = (VIEWS[ob.step] || vWelcome)();
    document.title = t('app.name');
    var n = document.getElementById('obNameIn'); if (n && !('ontouchstart' in window)) setTimeout(function () { n.focus(); }, 60);
    if (n) n.addEventListener('input', function () { var er = document.querySelector('.ob-err'); if (er) er.remove(); ob.err = ''; });
    bindForms();
  }

  /* ---------- events ---------- */
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }
  function bindForms() {
    var f = document.getElementById('obName');
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault(); var v = document.getElementById('obNameIn').value.replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!v) { ob.draft.name = ''; ob.err = 'ob.name.need'; paint(); return; }
      ob.draft.name = v; go('age');
    });
    var a = document.getElementById('obAuth');
    if (a) a.addEventListener('submit', function (e) {
      e.preventDefault(); if (ob.busy) return;
      var em = document.getElementById('obEmail').value.trim().toLowerCase(), pw = document.getElementById('obPw').value;
      if (!validEmail(em)) { ob.err = 'par.err.email'; ob.msg = ''; paint(); return; }
      if (pw.length < 8) { ob.err = 'par.err.pw'; ob.msg = ''; paint(); keep(em); return; }
      if (!configured()) { ob.err = ''; ob.msg = 'par.off'; paint(); keep(em); return; }
      ob.busy = true; ob.err = ''; ob.msg = ''; paint(); keep(em);
      var up = ob.authTab === 'up';
      (up ? Auth.signUp(em, pw) : Auth.signIn(em, pw)).then(function (j) {
        ob.busy = false;
        if (up && j && j.user === undefined && j.id && Array.isArray(j.identities) && !j.identities.length) { ob.err = 'par.err.exists'; paint(); keep(em); return; }
        if (j && j.access_token) { saveSession(j, em); go('plan'); return; }
        ob.authTab = 'in'; ob.msg = 'par.check'; paint(); keep(em);     // email confirmation is on: sign in after confirming
      }, function (er) { ob.busy = false; ob.err = errKey(er); paint(); keep(em); });
    });
    var fg = document.getElementById('obForgot');
    if (fg) fg.addEventListener('submit', function (e) {
      e.preventDefault(); if (ob.busy) return;
      var em = document.getElementById('obEmail').value.trim().toLowerCase();
      if (!validEmail(em)) { ob.err = 'par.err.email'; paint(); return; }
      if (!configured()) { ob.msg = 'par.off'; paint(); keep(em); return; }
      ob.busy = true; paint(); keep(em);
      Auth.recover(em).then(function () { ob.busy = false; ob.msg = 'par.forgot.sent'; ob.err = ''; paint(); keep(em); },
        function (er) { ob.busy = false; ob.err = er.net ? 'par.err.net' : (er.status === 429 ? 'par.err.rate' : ''); ob.msg = ob.err ? '' : 'par.forgot.sent'; paint(); keep(em); });
    });
    var rs = document.getElementById('obReset');
    if (rs) rs.addEventListener('submit', function (e) {
      e.preventDefault(); if (ob.busy) return;
      var pw = document.getElementById('obPw').value;
      if (pw.length < 8) { ob.err = 'par.err.pw'; paint(); return; }
      ob.busy = true; paint();
      Auth.setPassword(ob.recoveryToken, pw).then(function () { ob.busy = false; ob.recoveryToken = null; ob.msg = 'par.reset.done'; ob.err = ''; paint(); },
        function (er) { ob.busy = false; ob.err = errKey(er); paint(); });
    });
  }
  function keep(em) { var i = document.getElementById('obEmail'); if (i) i.value = em; }   /* the email is never stored until an account exists */

  document.addEventListener('click', function (e) {
    if (!ob.on) return;
    var el = e.target.closest && e.target.closest('[data-ob]'); if (!el) return;
    var d = el.dataset;
    switch (d.ob) {
      case 'go': go(d.to); break;
      case 'age': ob.draft.age = +d.age; if (H.tick) H.tick(); paint(); break;
      case 'like': var i = ob.draft.likes.indexOf(d.id); if (i >= 0) ob.draft.likes.splice(i, 1); else ob.draft.likes.push(d.id); if (H.tick) H.tick(); paint(); break;
      case 'kiddone': saveKid(); go('enjoy'); if (H.chime) H.chime(); break;
      case 'enjoyed': if (ob.mode !== 'first' || parent()) finish(); else go('grown'); break;
      case 'tab': ob.authTab = d.tab === 'in' ? 'in' : 'up'; ob.err = ''; ob.msg = ''; paint(); break;
      case 'key':
        var g = ob.gate;
        if (d.k === 'c') g.typed = g.typed.slice(0, -1);
        else if (d.k === 'ok') { if (+g.typed === g.ans && g.typed !== '') { ob.gate = null; go(ob.after === 'del' && parent() ? 'del' : ob.after === 'plan' && parent() ? 'plan' : 'auth'); return; } ob.err = 'gate.wrong'; newGate(); }
        else if (g.typed.length < 3) { g.typed += d.k; ob.err = ''; }
        paint(); break;
      case 'plan':
        var plan = d.plan === 'premium' ? 'premium' : 'free';
        ob.busy = true; paint();
        (plan === 'premium' ? purchase('premium') : Promise.resolve({ ok: true })).then(function (res) {
          var final = plan === 'premium' && res && res.ok ? 'premium' : 'free';
          var p = parent(); if (p) { p.plan = final; setParent(p); }
          var done = function () { ob.busy = false; if (plan === 'premium' && final !== 'premium') { ob.msg = 'plan.premSoon'; paint(); } else { if (H.chime) H.chime(); finish(); } };
          if (p && configured()) Auth.setPlan(final).then(done, done); else done();
        });
        break;
      case 'delete':
        if (ob.busy) return;
        ob.busy = true; ob.err = ''; paint();
        Auth.deleteAccount().then(function () { ob.busy = false; Auth.signOut(); ob.step = 'auth'; ob.authTab = 'up'; ob.msg = 'del.done'; paint(); },
          function (er) { ob.busy = false; ob.err = er.net ? 'par.err.net' : 'del.err'; paint(); });
        break;
      case 'finish': finish(); break;
    }
  });

  /* ---------- public ---------- */
  return {
    init: function (helpers) {
      H = helpers;
      var q = new URLSearchParams(location.search);
      var rec = /[#&]access_token=([^&]+)/.exec(location.hash), recType = /[#&]type=recovery/.test(location.hash);
      if (rec && recType) { start('edit', 'reset'); ob.recoveryToken = decodeURIComponent(rec[1]); history.replaceState(null, '', location.pathname + location.search + '#/home'); ob.back = '#/home'; }
      else if (q.get('onboarding') === '1') {
        start('first');
        q.delete('onboarding'); var qs = q.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
      } else if (needsIntro()) start('first');
    },
    intercept: function () { if (!ob.on) return false; paint(); return true; },
    start: function (mode, step) { start(mode, step); paint(); },
    parent: parent,
    configured: configured,
    signOut: function () { Auth.signOut(); },
    likes: function (p) { return likesOf(p || prof()); },
    ageOK: function (g, p) {
      p = p || prof(); var age = p && p.age; if (!age || !g.ages) return true;
      var m = /^(\d+)\s*-\s*(\d+)$/.exec(g.ages); return !m || (age >= +m[1] && age <= +m[2]);
    },
    settingsCard: function () {
      var p = prof(), par = parent(), likes = likesOf(p);
      var info = (p && p.age ? T('set.ageLine', { age: p.age }) : '') + (likes.length ? (p && p.age ? ' · ' : '') + likes.map(function (id) { return T('coll.' + id + '.name'); }).join(', ') : '');
      return '<div class="card w" id="intro"><h3>👋 ' + T('set.t') + '</h3>' +
        (info ? '<p class="empty" style="margin-top:-6px">' + info + '</p>' : '') +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn go" data-obset="edit">✏️ ' + T('set.edit') + '</button><button class="btn soft" data-obset="replay">🔁 ' + T('set.replay') + '</button></div>' +
        '<div class="srow" style="margin-top:14px"><div><b>🔒 ' + T('set.parent') + '</b><small>' + (par ? T('set.signedAs', { email: par.email }) + ' · ' + T('set.plan', { plan: t(par.plan === 'premium' ? 'plan.prem' : 'plan.free') }) : T('set.notSigned')) + '</small></div>' +
        (par ? '<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn soft" data-obset="plan">' + T('set.changePlan') + '</button><button class="btn soft" data-obset="signout">' + T('set.signout') + '</button><button class="btn soft" data-obset="delete">' + T('set.delete') + '</button></div>'
             : '<button class="btn" data-obset="signin">' + T('set.signin') + '</button>') + '</div></div>';
    },
    settingsClick: function (act) {
      if (act === 'edit') { start('edit', 'name'); paint(); }
      else if (act === 'replay') { start('replay', 'welcome'); paint(); }
      else if (act === 'signin') { ob.after = 'auth'; ob.authTab = 'in'; start('edit', 'gate'); paint(); }
      else if (act === 'plan') { ob.after = 'plan'; start('edit', 'gate'); paint(); }
      else if (act === 'delete') { ob.after = 'del'; start('edit', 'gate'); paint(); }
      else if (act === 'signout') { Auth.signOut(); H.render(); }
    },
    _test: { show: function (step, extra) { if (!ob.draft) start('first'); ob.on = true; Object.assign(ob, extra || {}); ob.step = step; if (step === 'gate' && !ob.gate) newGate(); paint(); }, state: function () { return ob; } }
  };
})();
