/* Encyclopaedia Moralis: the application (router, views, quiz engine).
   Plain JavaScript, no build step. Data lives in /data and is loaded before this file. */
(function () {
  'use strict';
  var EM = window.EM, Store = EM.Store, Quill = EM.Quill;
  var view = document.getElementById('view');

  /* ---------- helpers ---------- */
  function lang() { return Store.settings().lang; }
  function t(key, vars) {
    var s = (EM.strings[lang()] && EM.strings[lang()][key]) || EM.strings.en[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  // pick the current-language half of an [en, zh] pair
  function L(pair) {
    if (pair == null) return '';
    if (typeof pair === 'string') return pair;
    return (lang() === 'zh' ? pair[1] : pair[0]) || pair[0] || '';
  }
  // In Chinese mode the English original is shown as a small subtitle (useful for looking terms up).
  // In English mode no Chinese is shown at all.
  function other(pair) {
    if (!pair || typeof pair === 'string') return '';
    return lang() === 'zh' ? pair[0] : '';
  }
  var CJK = /[\u3400-\u9fff]/;
  function akaFor(list) { // alternative names in the current language only
    var zh = lang() === 'zh';
    return (list || []).filter(function (x) { return CJK.test(x) === zh; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Paragraphs separated by blank lines; *italic* for titles of works.
  function prose(s) {
    return esc(s).split(/\n\s*\n/).map(function (p) {
      return '<p>' + emph(p) + '</p>';
    }).join('');
  }
  function emph(s) { return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>'); }
  function inline(s) { return emph(esc(s)); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function shuffle(a, rnd) {
    rnd = rnd || Math.random;
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function seeded(seed) {
    var s = hash(String(seed)) || 1;
    return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
  }
  function animOn() { return Store.settings().animations !== false; }
  function isManuscript() { return Store.settings().theme === 'manuscript'; }
  function fmtYear(y) {
    if (y == null) return '?';
    if (y < 0) return lang() === 'zh' ? '公元前' + (-y) : (-y) + ' BCE';
    return String(y);
  }
  function lifespan(p) {
    if (p.dt) return L(p.dt);
    var a = p.y[0], b = p.y[1];
    var circa = p.c ? (lang() === 'zh' ? '约' : 'c. ') : '';
    if (b == null) return circa + fmtYear(a) + (lang() === 'zh' ? '年生' : '–');
    if (a < 0 && b < 0) return lang() === 'zh' ? circa + '公元前' + (-a) + '–' + (-b) : circa + (-a) + '–' + (-b) + ' BCE';
    return circa + fmtYear(a) + '–' + fmtYear(b);
  }
  function cat(id) { return EM.catById[id] || { n: [id, id] }; }
  function concept(id) { return EM.byId[id]; }
  function phil(id) { return EM.philosophers[id]; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString(lang() === 'zh' ? 'zh-CN' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) +
      ' ' + d.toLocaleTimeString(lang() === 'zh' ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function levelName(l) { return t('level' + (l || 1)); }
  function levelDots(l) {
    l = l || 1;
    return '<span class="lvl lvl-' + l + '" title="' + esc(levelName(l)) + '">' +
      [1, 2, 3].map(function (i) { return '<i class="' + (i <= l ? 'on' : '') + '"></i>'; }).join('') + '</span>';
  }
  function conceptLink(id, cls) {
    var c = concept(id);
    if (!c) return '';
    return '<a class="chip ' + (cls || '') + '" href="#/concept/' + id + '">' + esc(L(c.n)) + '</a>';
  }
  function optionLink(o) {
    var c = o.cid && concept(o.cid), p = o.pid && phil(o.pid);
    if (c) return '<a class="opt-def" href="#/concept/' + o.cid + '">' + esc(t('optDefinition')) + ': ' + esc(L(c.n)) + ' →</a>';
    if (p) return '<a class="opt-def" href="#/philosopher/' + o.pid + '">' + esc(t('optThinker')) + ': ' + esc(L(p.n)) + ' →</a>';
    return '';
  }
  function philLink(id) {
    var p = phil(id);
    if (!p) return '';
    return '<a class="chip chip-phil" href="#/philosopher/' + id + '">' + esc(L(p.n)) + '</a>';
  }
  function catTag(id) {
    var c = cat(id);
    return '<span class="cat-tag" style="--cat:' + (c.color || 'var(--accent)') + '">' + esc(L(c.n)) + '</span>';
  }
  // a yes/no question in the app's own look, instead of the browser's confirm() box
  function askConfirm(msg, onYes) {
    var back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="card modal" role="alertdialog" aria-modal="true"><p>' + esc(msg) + '</p>' +
      '<div class="btn-row"><button class="btn btn-ghost" data-a="no">' + esc(t('cancel')) + '</button>' +
      '<button class="btn btn-bad" data-a="yes">' + esc(t('confirmYes')) + '</button></div></div>';
    function close() { back.remove(); document.removeEventListener('keydown', key); }
    function key(e) { if (e.key === 'Escape') close(); }
    back.addEventListener('click', function (e) {
      var a = e.target.dataset && e.target.dataset.a;
      if (e.target === back || a === 'no') close();
      else if (a === 'yes') { close(); onYes(); }
    });
    document.addEventListener('keydown', key);
    document.body.appendChild(back);
    $('[data-a="no"]', back).focus();
  }
  function ornament() { return '<div class="ornament" aria-hidden="true"><span>❦</span></div>'; }
  function toast(msg) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('show'); }, 10);
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, 2200);
  }

  /* ---------- derived data ---------- */
  // concepts each philosopher is linked to
  EM.conceptsByPhil = {};
  EM.concepts.forEach(function (c) {
    (c.p || []).forEach(function (pid) { (EM.conceptsByPhil[pid] = EM.conceptsByPhil[pid] || []).push(c.id); });
  });
  // era from year of birth
  Object.keys(EM.philosophers).forEach(function (id) { var p = EM.philosophers[id]; p.id = id; p.era = EM.eraFor(p); });
  // who each philosopher influenced (reverse of p.inf)
  EM.influenced = {};
  Object.keys(EM.philosophers).forEach(function (id) {
    (EM.philosophers[id].inf || []).forEach(function (src) { (EM.influenced[src] = EM.influenced[src] || []).push(id); });
  });
  // scenario questions per concept
  EM.scenariosByConcept = {};
  EM.scenarios.forEach(function (s) {
    (s.k || []).forEach(function (cid) { (EM.scenariosByConcept[cid] = EM.scenariosByConcept[cid] || []).push(s.id); });
  });
  EM.scenarioById = {};
  EM.scenarios.forEach(function (s) { EM.scenarioById[s.id] = s; });

  /* ---------- quiz engine ---------- */
  // Concepts that should never be offered as wrong answers for each other (near-synonyms, related ideas).
  function blocked(a, b) {
    var ca = concept(a), cb = concept(b);
    return (ca.r || []).indexOf(b) >= 0 || (cb.r || []).indexOf(a) >= 0 ||
      (ca.x || []).indexOf(b) >= 0 || (cb.x || []).indexOf(a) >= 0;
  }

  function hintFor(conceptIds, philIds, catId, answerName, noLetter) {
    var parts = [];
    var c = cat(catId);
    parts.push([t('hintCategory', { x: c.n[0] }), EM.strings.zh.hintCategory.replace('{x}', c.n[1])]);
    var ps = (philIds || []).map(phil).filter(Boolean);
    var nameEn = (answerName && answerName[0] || '').toLowerCase();
    var shown = ps.filter(function (p) {
      var last = p.n[0].split(' ').pop().toLowerCase().replace(/[’']s$/, '');
      return !nameEn || nameEn.indexOf(last) < 0;
    });
    if (shown.length) {
      parts.push([EM.strings.en.hintThinker.replace('{x}', shown.slice(0, 2).map(function (p) { return p.n[0]; }).join(', ')),
        EM.strings.zh.hintThinker.replace('{x}', shown.slice(0, 2).map(function (p) { return p.n[1]; }).join('、'))]);
    } else if (ps.length) {
      var era = EM.eraById[ps[0].era];
      if (era) parts.push([EM.strings.en.hintEra.replace('{x}', era.n[0]), EM.strings.zh.hintEra.replace('{x}', era.n[1])]);
      if (answerName && !noLetter) parts.push([EM.strings.en.hintLetter.replace('{x}', answerName[0].charAt(0)),
        EM.strings.zh.hintLetter.replace('{x}', answerName[1].charAt(0))]);
    }
    return parts;
  }

  // Build an "identify the concept" question from a dictionary entry with an example.
  function buildIdentify(cid, rnd) {
    var c = concept(cid);
    if (!c || !c.ex) return null;
    rnd = rnd || Math.random;
    var pool = EM.concepts.filter(function (o) { return o.id !== cid && o.c === c.c && !blocked(cid, o.id); });
    if (pool.length < 3) pool = pool.concat(EM.concepts.filter(function (o) { return o.id !== cid && o.c !== c.c && !blocked(cid, o.id); }));
    var picks = shuffle(pool, rnd).slice(0, 3);
    var options = shuffle([c].concat(picks), rnd).map(function (o) { return { label: o.n, cid: o.id }; });
    return {
      qid: 'id:' + cid, kind: 'identify', cat: c.c, level: c.l || 1,
      scenario: c.ex, question: c.qq || [t('identifyQ'), EM.strings.zh.identifyQ],
      options: options,
      answer: options.findIndex(function (o) { return o.cid === cid; }),
      explain: null, concepts: [cid],
      hint: hintFor([cid], c.p, c.c, c.n)
    };
  }

  function buildScenario(sid, rnd) {
    var s = EM.scenarioById[sid];
    if (!s) return null;
    rnd = rnd || Math.random;
    var order = shuffle(s.o.map(function (_, i) { return i; }), rnd);
    var mainConcept = concept(s.k[0]);
    return {
      qid: 'sc:' + sid, kind: 'scenario', cat: s.c || (mainConcept && mainConcept.c), level: s.l || 2,
      scenario: s.s, question: s.q,
      options: order.map(function (i) {
        var link = (EM.optionLinks && EM.optionLinks[sid] || [])[i] || null;
        return link && link.indexOf('p:') === 0 ? { label: s.o[i], pid: link.slice(2) } : { label: s.o[i], cid: link };
      }),
      answer: order.indexOf(s.a),
      explain: s.x, concepts: s.k, phils: s.p || [],
      // Thinkers named in the right option are left out of the hint, so it never gives the answer away.
      hint: s.h ? [s.h] : hintFor(s.k, (s.p && s.p.length) ? s.p : (mainConcept && mainConcept.p), s.c || (mainConcept && mainConcept.c), s.o[s.a], true)
    };
  }

  function buildQuestion(qid, rnd) {
    if (qid.indexOf('id:') === 0) return buildIdentify(qid.slice(3), rnd);
    if (qid.indexOf('sc:') === 0) return buildScenario(qid.slice(3), rnd);
    return null;
  }

  function candidateIds(opts) {
    var ids = [];
    var catOk = function (c) { return !opts.cats || !opts.cats.length || opts.cats.indexOf(c) >= 0; };
    var lvlOk = function (l) { return !opts.level || opts.level === 'all' || String(l || 1) === String(opts.level); };
    if (opts.type !== 'identify') EM.scenarios.forEach(function (s) {
      var c = s.c || (concept(s.k[0]) || {}).c;
      if (catOk(c) && lvlOk(s.l || 2)) ids.push('sc:' + s.id);
    });
    if (opts.type !== 'scenario') EM.concepts.forEach(function (c) {
      if (c.ex && catOk(c.c) && lvlOk(c.l)) ids.push('id:' + c.id);
    });
    return ids;
  }

  function startSession(opts, fixedIds) {
    var ids = fixedIds ? fixedIds.slice() : candidateIds(opts);
    if (!ids.length) { toast(t('noQuestions')); return; }
    var p = Store.current();
    var seen = {};
    p.history.forEach(function (h) { seen[h.qid] = (seen[h.qid] || 0) + (h.correct === true ? 2 : 1); });
    if (!fixedIds) {
      // unseen first, then those answered wrongly, then the rest; shuffled inside each group
      ids = shuffle(ids);
      ids.sort(function (a, b) { return (seen[a] || 0) - (seen[b] || 0); });
      var n = opts.count === 'all' ? ids.length : Math.min(ids.length, Number(opts.count) || 10);
      ids = shuffle(ids.slice(0, n));
    }
    EM.session = { ids: ids, i: 0, results: [], opts: opts, current: null };
    go('#/play');
  }

  /* ---------- router & back button ---------- */
  var stackKey = 'em.navstack';
  function getStack() { try { return JSON.parse(sessionStorage.getItem(stackKey)) || []; } catch (e) { return []; } }
  function setStack(s) { sessionStorage.setItem(stackKey, JSON.stringify(s.slice(-60))); }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }

  document.getElementById('btn-back').addEventListener('click', function () {
    var s = getStack();
    if (s.length > 1) history.back();
    else go(Store.current() ? '#/home' : '#/login');
  });

  var routes = {
    login: viewLogin, home: viewHome, quiz: viewQuizSetup, play: viewPlay, summary: viewSummary,
    history: viewHistory, dictionary: viewDictionary, concept: viewConcept, philosophers: viewPhilosophers,
    philosopher: viewPhilosopher, timeline: viewTimeline, tree: viewTree, today: viewToday, reads: viewReads, progress: viewProgress, bookmarks: viewBookmarks,
    settings: viewSettings, about: viewAbout
  };
  var scrollMemory = {};
  var lastHash = null;

  function route() {
    var h = location.hash || '#/home';
    var path = h.replace(/^#\/?/, '').split('?')[0];
    var parts = path.split('/');
    var name = parts[0] || 'home';
    var arg = parts.slice(1).join('/');
    if (!routes[name]) { name = 'home'; arg = ''; }
    if (!Store.current() && name !== 'login' && name !== 'about') { location.replace('#/login'); return; }
    if (Store.current() && name === 'login') { location.replace('#/home'); return; }

    // keep our own stack so the in-app Back button mirrors the browser history
    var s = getStack();
    var goingBack = s.length > 1 && s[s.length - 2] === h;
    if (lastHash) scrollMemory[lastHash] = window.scrollY;
    if (goingBack) s.pop(); else if (s[s.length - 1] !== h) s.push(h);
    setStack(s);
    lastHash = h;

    applyChrome(name);
    view.className = 'view view-' + name;
    routes[name](arg);
    document.title = (view.dataset.title ? view.dataset.title + ' · ' : '') + 'Encyclopaedia Moralis';
    if (goingBack && scrollMemory[h] != null) window.scrollTo(0, scrollMemory[h]);
    else window.scrollTo(0, 0);
    if (isManuscript() && animOn() && route.ready) Quill.turnPage();
    route.ready = true;
  }
  window.addEventListener('hashchange', route);

  /* ---------- page chrome ---------- */
  function applyTheme() {
    var st = Store.settings();
    document.documentElement.setAttribute('data-theme', st.theme);
    document.documentElement.setAttribute('lang', st.lang === 'zh' ? 'zh-CN' : 'en');
    document.documentElement.classList.toggle('no-anim', !animOn());
  }
  var NAV = [
    ['home', 'navHome'], ['quiz', 'navQuiz'], ['dictionary', 'navDictionary'], ['philosophers', 'navPhilosophers'],
    ['timeline', 'navTimeline'], ['reads', 'navReads'], ['progress', 'navProgress'], ['about', 'navAbout']
  ];
  function applyChrome(name) {
    applyTheme();
    var user = Store.current();
    document.body.classList.toggle('logged-out', !user);
    $('#btn-back').style.visibility = (name === 'home' || name === 'login') ? 'hidden' : 'visible';
    $('#btn-back span').textContent = t('back');
    var activeMap = { play: 'quiz', summary: 'quiz', concept: 'dictionary', bookmarks: 'dictionary', philosopher: 'philosophers', tree: 'timeline', history: 'progress', today: 'home' };
    var active = activeMap[name] || name;
    $('#mainnav').innerHTML = user ? NAV.map(function (n) {
      return '<a href="#/' + n[0] + '" class="' + (active === n[0] ? 'active' : '') + '">' + esc(t(n[1])) + '</a>';
    }).join('') : '';
    var themeLabel = isManuscript() ? t('themeToModern') : t('themeToManuscript');
    var sp = themeLabel.indexOf(' ');
    $('#btn-theme').innerHTML = '<span class="tb-icon">' + esc(themeLabel.slice(0, sp)) + '</span> <span class="tb-text">' + esc(themeLabel.slice(sp + 1)) + '</span>';
    $('#btn-theme').title = t('switchTheme');
    $('#btn-lang').textContent = lang() === 'zh' ? 'English' : '中文';
    $('#btn-lang').title = t('switchLanguage');
    var chip = $('#user-chip');
    chip.style.display = user ? '' : 'none';
    if (user) chip.innerHTML = '<span class="avatar">' + esc(Array.from(user.name)[0].toUpperCase()) + '</span><span>' + esc(user.name) + '</span>';
    $('#footer').innerHTML = '<span>Encyclopaedia Moralis</span> · <span>' +
      esc(t('footerCount', { c: EM.concepts.length, p: Object.keys(EM.philosophers).length, s: EM.scenarios.length })) +
      '</span> · <a href="#/about">' + esc(t('navAbout')) + '</a> · <a href="#/settings">' + esc(t('navSettings')) + '</a>' +
      '<div class="footer-credit">© ' + new Date().getFullYear() + ' Encyclopaedia Moralis · ' + esc(t('madeBy', { n: 'Sanila.N.K' })) + '</div>';
  }
  $('#btn-theme').addEventListener('click', function () {
    Store.setSetting('theme', isManuscript() ? 'modern' : 'manuscript');
    rerender();
  });
  $('#btn-lang').addEventListener('click', function () {
    Store.setSetting('lang', lang() === 'zh' ? 'en' : 'zh');
    rerender();
  });
  function rerender() {
    // redraw the current view without pushing history
    var y = window.scrollY;
    var h = location.hash;
    var s = getStack(); s.pop(); setStack(s);
    lastHash = null;
    route();
    window.scrollTo(0, y);
    if (h !== location.hash) return;
  }

  /* ---------- views ---------- */
  function setTitle(s) { view.dataset.title = s || ''; }

  function viewLogin() {
    setTitle(t('loginTitle'));
    var names = Store.profileNames();
    view.innerHTML =
      '<section class="login">' +
      '<div class="login-hero">' +
      '<img src="assets/logo.svg" alt="" class="login-logo">' +
      '<h1 class="title-display">Encyclopaedia Moralis</h1>' +
      '<p class="tagline">' + esc(t('tagline')) + '</p>' +
      '</div>' +
      '<div class="card login-card">' +
      '<form id="login-form" autocomplete="off">' +
      '<label for="login-name">' + esc(t('yourName')) + '</label>' +
      '<div class="row"><input id="login-name" maxlength="40" placeholder="' + esc(t('namePlaceholder')) + '" required>' +
      '<button class="btn btn-primary" type="submit">' + esc(t('enter')) + '</button></div>' +
      '<p class="muted small">' + esc(t('loginNote')) + '</p>' +
      '</form>' +
      (names.length ? '<div class="login-profiles"><h3>' + esc(t('continueAs')) + '</h3>' +
        names.map(function (n) { return '<button class="btn btn-ghost profile-btn" data-name="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>' : '') +
      '</div>' +
      '<div class="card login-prefs">' +
      '<h3>' + esc(t('chooseLook')) + '</h3>' +
      '<div class="theme-pick">' +
      themeCard('modern') + themeCard('manuscript') +
      '</div>' +
      '<h3>' + esc(t('language')) + '</h3>' +
      '<div class="seg">' +
      '<button class="seg-btn ' + (lang() === 'en' ? 'on' : '') + '" data-lang="en">English</button>' +
      '<button class="seg-btn ' + (lang() === 'zh' ? 'on' : '') + '" data-lang="zh">中文</button>' +
      '</div>' +
      '<p class="small"><a href="#/about">' + esc(t('whatIsThis')) + '</a></p>' +
      '</div>' +
      '</section>';
    $('#login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var n = $('#login-name').value.trim();
      if (!n) return;
      Store.login(n);
      go('#/home');
    });
    $all('.profile-btn').forEach(function (b) {
      b.addEventListener('click', function () { Store.login(b.dataset.name); go('#/home'); });
    });
    bindThemeLang();
    $('#login-name').focus();
  }
  function themeCard(id) {
    var on = Store.settings().theme === id;
    return '<button class="theme-card theme-card-' + id + (on ? ' on' : '') + '" data-theme-pick="' + id + '">' +
      '<span class="theme-preview"><span class="tp-title">' + (id === 'modern' ? 'Aa' : 'Ꝥ') + '</span><span class="tp-line"></span><span class="tp-line short"></span></span>' +
      '<strong>' + esc(t(id === 'modern' ? 'themeModern' : 'themeManuscript')) + '</strong>' +
      '<span class="small muted">' + esc(t(id === 'modern' ? 'themeModernDesc' : 'themeManuscriptDesc')) + '</span>' +
      '</button>';
  }
  function bindThemeLang() {
    $all('[data-theme-pick]').forEach(function (b) {
      b.addEventListener('click', function () { Store.setSetting('theme', b.dataset.themePick); rerender(); });
    });
    $all('[data-lang]').forEach(function (b) {
      b.addEventListener('click', function () { Store.setSetting('lang', b.dataset.lang); rerender(); });
    });
  }

  function dayKey(offset) { // 'YYYY-MM-DD' for today (0), yesterday (-1), ...
    var d = new Date(); d.setDate(d.getDate() + (offset || 0));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function conceptOfTheDay(offset) {
    var withEx = EM.concepts;
    return withEx[hash('cotd' + (offset ? dayKey(offset) : Store.today())) % withEx.length];
  }

  /* --- idea of the day: the page the home-screen app opens on --- */
  function viewToday() {
    var c = conceptOfTheDay();
    setTitle(t('ideaOfDay'));
    var date = new Date().toLocaleDateString(lang() === 'zh' ? 'zh-CN' : 'en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    var ps = (c.p || []).map(philLink).filter(Boolean);
    var scen = EM.scenariosByConcept[c.id] || [];
    var past = [-1, -2, -3, -4, -5, -6].map(function (o) { return { o: o, c: conceptOfTheDay(o) }; });
    view.innerHTML = '<article class="today">' +
      '<div class="card today-card dropcap"><div class="eyebrow">' + esc(t('ideaOfDay')) + ' · ' + esc(date) + '</div>' +
      '<h1 class="today-title">' + esc(L(c.n)) + '</h1><div class="sub big">' + esc(other(c.n)) + '</div>' +
      '<div class="today-meta">' + catTag(c.c) + levelDots(c.l) + '</div>' +
      prose(L(c.d)) +
      (c.ex ? '<div class="today-ex"><h3>' + esc(t('example')) + '</h3>' + prose(L(c.ex)) + '</div>' : '') +
      (c.q ? quoteBlock(c.q) : '') +
      (ps.length ? '<div class="chips">' + ps.join('') + '</div>' : '') +
      '<div class="btn-row today-actions">' +
      '<a class="btn btn-primary" href="#/concept/' + c.id + '">' + esc(t('readMore')) + '</a>' +
      (c.ex || scen.length ? '<button class="btn btn-ghost" id="today-practice">' + esc(t('practiceThis')) + '</button>' : '') +
      '<a class="btn btn-ghost" href="#/home">' + esc(t('continueHome')) + ' →</a></div></div>' +
      '<section class="card today-past"><h2>' + esc(t('earlierIdeas')) + '</h2><ul>' + past.map(function (x) {
        var d = new Date(); d.setDate(d.getDate() + x.o);
        var label = x.o === -1 ? t('yesterday') : d.toLocaleDateString(lang() === 'zh' ? 'zh-CN' : 'en-GB', { weekday: 'short', month: 'short', day: 'numeric' });
        return '<li><span class="muted small">' + esc(label) + '</span> <a href="#/concept/' + x.c.id + '">' + esc(L(x.c.n)) + '</a></li>';
      }).join('') + '</ul>' +
      (isStandalone() ? '' : '<p class="small muted">' + esc(t('installTip')) + '</p>') + '</section></article>';
    var pr = $('#today-practice');
    if (pr) pr.addEventListener('click', function () {
      var ids = scen.map(function (s) { return 'sc:' + s; });
      if (c.ex) ids.unshift('id:' + c.id);
      startSession(lastOpts, ids);
    });
  }
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }

  function stats() {
    var p = Store.current();
    var answered = p.history.length;
    var right = p.history.filter(function (h) { return h.correct === true; }).length;
    var wrong = p.history.filter(function (h) { return h.correct === false; }).length;
    var mastered = EM.concepts.filter(function (c) { return Store.isMastered(c.id); }).length;
    return { answered: answered, right: right, wrong: wrong, mastered: mastered,
      typed: p.history.filter(function (h) { return h.typed; }).length,
      streak: Store.liveStreak(), best: p.streak.best, viewed: p.viewed.length, bookmarks: p.bookmarks.length };
  }

  function viewHome() {
    var p = Store.current();
    var st = stats();
    var c = conceptOfTheDay();
    setTitle(t('navHome'));
    var recent = p.history.slice(-3).reverse();
    view.innerHTML =
      '<section class="home">' +
      '<div class="home-head"><h1>' + esc(t('greeting', { name: p.name })) + '</h1>' +
      '<p class="muted">' + esc(t('homeSub')) + '</p></div>' +
      '<div class="grid home-grid">' +
      '<a class="card cta cta-quiz" href="#/quiz"><span class="cta-icon">⚖</span><h2>' + esc(t('navQuiz')) + '</h2><p>' + esc(t('quizBlurb')) + '</p></a>' +
      '<a class="card cta cta-dict" href="#/dictionary"><span class="cta-icon">📖</span><h2>' + esc(t('navDictionary')) + '</h2><p>' + esc(t('dictBlurb', { n: EM.concepts.length })) + '</p></a>' +
      '<div class="card cotd"><div class="eyebrow"><a href="#/today">' + esc(t('conceptOfDay')) + ' →</a></div>' +
      '<h2><a href="#/concept/' + c.id + '">' + esc(L(c.n)) + '</a></h2><div class="sub">' + esc(other(c.n)) + '</div>' +
      catTag(c.c) + prose(L(c.d)) +
      (c.q ? quoteBlock(c.q) : '') +
      '<a class="btn btn-ghost" href="#/concept/' + c.id + '">' + esc(t('readMore')) + '</a></div>' +
      '<div class="card stats-card"><div class="eyebrow">' + esc(t('yourProgress')) + '</div>' +
      '<div class="stat-row">' +
      statBox(st.streak, t('dayStreak')) + statBox(st.answered, t('answered')) +
      statBox(st.answered ? Math.round(100 * st.right / Math.max(1, st.right + st.wrong)) + '%' : '–', t('accuracy')) +
      statBox(st.mastered, t('mastered')) +
      '</div>' +
      '<div class="btn-row"><a class="btn btn-ghost" href="#/progress">' + esc(t('navProgress')) + '</a>' +
      '<a class="btn btn-ghost" href="#/history">' + esc(t('navHistory')) + '</a>' +
      '<a class="btn btn-ghost" href="#/bookmarks">' + esc(t('bookmarks')) + ' (' + st.bookmarks + ')</a></div>' +
      (recent.length ? '<div class="recent"><h3>' + esc(t('recent')) + '</h3>' + recent.map(historyLine).join('') + '</div>' : '') +
      '</div>' +
      '<a class="card cta" href="#/philosophers"><span class="cta-icon">🏛</span><h2>' + esc(t('navPhilosophers')) + '</h2><p>' + esc(t('philBlurb', { n: Object.keys(EM.philosophers).length })) + '</p></a>' +
      '<a class="card cta" href="#/timeline"><span class="cta-icon">⏳</span><h2>' + esc(t('navTimeline')) + '</h2><p>' + esc(t('timelineBlurb')) + '</p></a>' +
      '<a class="card cta cta-wide" href="#/reads"><span class="cta-icon">📜</span><h2>' + esc(t('readsTitle')) + '</h2><p>' + esc(t('readsBlurb', { n: EM.reads.length })) + '</p></a>' +
      '</div></section>';
  }
  function statBox(v, label) { return '<div class="stat"><strong>' + esc(v) + '</strong><span>' + esc(label) + '</span></div>'; }
  function quoteBlock(q) {
    var who = q.by && phil(q.by) ? L(phil(q.by).n) : (q.who ? L(q.who) : '');
    return '<blockquote class="quote"><p>“' + esc(L([q.en, q.zh])) + '”</p>' +
      '<footer>— ' + esc(who) + (q.w ? ', <cite>' + esc(L(q.w)) + '</cite>' : '') + '</footer></blockquote>';
  }
  function historyLine(h) {
    var q = buildQuestion(h.qid, seeded(h.qid));
    if (!q) return '';
    var mark = h.correct === true ? '<span class="ok">✓</span>' : h.correct === false ? '<span class="bad">✗</span>' : '<span class="pending">?</span>';
    var first = q.concepts[0] && concept(q.concepts[0]);
    return '<a class="hist-line" href="#/history">' + mark + '<span class="hist-text">' + esc(snippet(L(q.scenario), 90)) + '</span>' +
      (first ? '<span class="muted small">' + esc(L(first.n)) + '</span>' : '') + '</a>';
  }
  function snippet(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* --- quiz setup --- */
  var lastOpts = { type: 'mixed', cats: [], level: 'all', count: '10' };
  function viewQuizSetup() {
    setTitle(t('navQuiz'));
    var o = lastOpts;
    var catBtns = EM.cats.map(function (c) {
      var n = EM.concepts.filter(function (x) { return x.c === c.id; }).length;
      return '<button type="button" class="pill ' + (o.cats.indexOf(c.id) >= 0 ? 'on' : '') + '" data-cat="' + c.id + '" style="--cat:' + c.color + '">' +
        esc(L(c.n)) + ' <span class="muted">' + n + '</span></button>';
    }).join('');
    view.innerHTML =
      '<section class="quiz-setup"><h1>' + esc(t('quizTitle')) + '</h1><p class="muted">' + esc(t('quizIntro')) + '</p>' +
      '<div class="card">' +
      '<h3>' + esc(t('questionType')) + '</h3><div class="seg" id="q-type">' +
      ['mixed', 'scenario', 'identify'].map(function (k) { return '<button type="button" class="seg-btn ' + (o.type === k ? 'on' : '') + '" data-v="' + k + '">' + esc(t('type_' + k)) + '</button>'; }).join('') +
      '</div><p class="small muted" id="type-desc">' + esc(t('typeDesc_' + o.type)) + '</p>' +
      '<h3>' + esc(t('categories')) + ' <span class="muted small">' + esc(t('categoriesNote')) + '</span></h3><div class="pills" id="q-cats">' + catBtns + '</div>' +
      '<h3>' + esc(t('difficulty')) + '</h3><div class="seg" id="q-level">' +
      ['all', '1', '2', '3'].map(function (k) { return '<button type="button" class="seg-btn ' + (String(o.level) === k ? 'on' : '') + '" data-v="' + k + '">' + esc(k === 'all' ? t('allLevels') : levelName(+k)) + '</button>'; }).join('') +
      '</div>' +
      '<h3>' + esc(t('howMany')) + '</h3><div class="seg" id="q-count">' +
      ['5', '10', '20', 'all'].map(function (k) { return '<button type="button" class="seg-btn ' + (String(o.count) === k ? 'on' : '') + '" data-v="' + k + '">' + esc(k === 'all' ? t('allQuestions') : k) + '</button>'; }).join('') +
      '</div>' +
      '<p class="available muted" id="available"></p>' +
      '<div class="btn-row"><button class="btn btn-primary btn-lg" id="start">' + esc(t('begin')) + '</button>' +
      '<a class="btn btn-ghost" href="#/history">' + esc(t('reviewPast')) + '</a></div>' +
      '</div></section>';
    function seg(id, key) {
      $all('#' + id + ' .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          o[key] = b.dataset.v;
          $all('#' + id + ' .seg-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
          if (key === 'type') $('#type-desc').textContent = t('typeDesc_' + o.type);
          refresh();
        });
      });
    }
    seg('q-type', 'type'); seg('q-level', 'level'); seg('q-count', 'count');
    $all('#q-cats .pill').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = o.cats.indexOf(b.dataset.cat);
        if (i >= 0) o.cats.splice(i, 1); else o.cats.push(b.dataset.cat);
        b.classList.toggle('on', i < 0);
        refresh();
      });
    });
    function refresh() { $('#available').textContent = t('availableN', { n: candidateIds(o).length }); }
    refresh();
    $('#start').addEventListener('click', function () { startSession(JSON.parse(JSON.stringify(o))); });
  }

  /* --- quiz play --- */
  function viewPlay() {
    var S = EM.session;
    if (!S || !S.ids.length) { go('#/quiz'); return; }
    if (S.i >= S.ids.length) { go('#/summary'); return; }
    var qid = S.ids[S.i];
    var q = S.current && S.current.qid === qid ? S.current : buildQuestion(qid);
    if (!q) { S.i++; viewPlay(); return; }
    S.current = q;
    setTitle(t('navQuiz'));
    var letters = 'ABCDEFGH';
    view.innerHTML =
      '<section class="play">' +
      '<div class="play-head"><span class="counter">' + esc(t('questionNofM', { n: S.i + 1, m: S.ids.length })) + '</span>' +
      '<div class="progress-bar"><i style="width:' + (100 * S.i / S.ids.length) + '%"></i></div>' +
      catTag(q.cat) + levelDots(q.level) + '</div>' +
      '<article class="card qcard">' +
      '<div class="eyebrow">' + esc(t(q.kind === 'scenario' ? 'scenario' : 'situation')) + '</div>' +
      '<div class="scenario dropcap">' + prose(L(q.scenario)) + '</div>' +
      ornament() +
      '<h2 class="question">' + inline(L(q.question)) + '</h2>' +
      '<div class="options" role="radiogroup">' +
      q.options.map(function (o, i) {
        return '<button type="button" class="option" role="radio" aria-checked="false" data-i="' + i + '"><span class="opt-letter">' + letters[i] + '</span><span class="opt-text">' + inline(L(o.label)) + '</span></button>';
      }).join('') +
      '</div>' +
      '<label class="own-label" for="own">' + esc(t('ownAnswer')) + '</label>' +
      '<textarea id="own" rows="3" maxlength="2000" placeholder="' + esc(t('ownPlaceholder')) + '"></textarea>' +
      '<div class="hint-box" id="hint-box" hidden></div>' +
      '<div class="btn-row play-actions">' +
      '<button type="button" class="btn btn-ghost" id="btn-hint">💡 ' + esc(t('hint')) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="btn-skip">' + esc(t('skip')) + '</button>' +
      '<button type="button" class="btn btn-primary" id="btn-submit">' + esc(t('submit')) + '</button>' +
      '</div>' +
      '<p class="small muted kbd-help">' + esc(t('kbdHelp')) + '</p>' +
      '<div id="result"></div>' +
      '</article></section>';

    var chosen = null, done = false;
    $all('.option').forEach(function (b) {
      b.addEventListener('click', function () {
        if (done) return;
        chosen = +b.dataset.i;
        $all('.option').forEach(function (x) { var on = x === b; x.classList.toggle('chosen', on); x.setAttribute('aria-checked', on); });
      });
    });
    $('#btn-hint').addEventListener('click', function () {
      var box = $('#hint-box');
      box.hidden = false;
      box.innerHTML = '<strong>' + esc(t('hint')) + ':</strong> ' + q.hint.map(function (h) { return esc(L(h)); }).join(' · ');
      S.usedHint = S.usedHint || {};
      S.usedHint[qid] = true;
    });
    $('#btn-skip').addEventListener('click', function () { S.i++; S.current = null; route(); });
    $('#btn-submit').addEventListener('click', submit);

    function submit() {
      if (done) return;
      var typed = $('#own').value.trim();
      if (chosen === null && !typed) { toast(t('pickOrType')); return; }
      done = true;
      var correct = chosen === null ? null : chosen === q.answer;
      var entry = {
        qid: qid, kind: q.kind, chosen: chosen,
        chosenLabel: chosen === null ? null : q.options[chosen].label,
        typed: typed, correct: correct, hint: !!(S.usedHint && S.usedHint[qid])
      };
      var idx = Store.record(entry, q.concepts);
      S.results.push({ qid: qid, idx: idx });
      $all('.option').forEach(function (b, i) {
        b.disabled = true;
        if (i === q.answer) b.classList.add('correct');
        if (i === chosen && i !== q.answer) b.classList.add('wrong');
        // Once answered, each option links to what it names: its dictionary entry or its thinker.
        var a = optionLink(q.options[i]);
        if (a) b.insertAdjacentHTML('afterend', a);
      });
      $('#own').disabled = true;
      $('.play-actions').hidden = true;
      $('.kbd-help').hidden = true;
      renderResult($('#result'), q, entry, idx, true);
    }

    keyHandler = function (e) {
      if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !done) submit();
        return;
      }
      var n = parseInt(e.key, 10);
      if (!done && n >= 1 && n <= q.options.length) $all('.option')[n - 1].click();
      else if (!done && e.key === 'Enter') submit();
      else if (done && (e.key === 'Enter' || e.key.toLowerCase() === 'n')) { var nx = $('#btn-next'); if (nx) nx.click(); }
      else if (!done && e.key.toLowerCase() === 'h') $('#btn-hint').click();
    };
  }
  var keyHandler = null;
  document.addEventListener('keydown', function (e) {
    if (keyHandler && view.classList.contains('view-play')) keyHandler(e);
  });

  // The answer panel, shared by the quiz and the history review.
  function renderResult(box, q, entry, histIdx, live) {
    var verdict;
    if (entry.correct === true) verdict = '<div class="verdict ok">✓ ' + esc(t('correct')) + '</div>';
    else if (entry.correct === false) verdict = '<div class="verdict bad">✗ ' + esc(t('incorrect')) + '</div>';
    else verdict = '<div class="verdict pending">' + esc(t('judgeYourself')) + '</div>';
    var correctOpt = q.options[q.answer];
    var html = verdict;
    // Always say which branch of philosophy and which thinkers the question is about.
    var thinkers = [];
    var allP = (q.phils || []).slice();
    q.concepts.forEach(function (cid) { allP = allP.concat((concept(cid) || {}).p || []); });
    allP.forEach(function (pid) { if (thinkers.indexOf(pid) < 0 && phil(pid)) thinkers.push(pid); });
    html += '<div class="reveal-meta"><div><span class="eyebrow">' + esc(t('branch')) + '</span> ' + catTag(q.cat) + '</div>' +
      (thinkers.length ? '<div><span class="eyebrow">' + esc(t('philosophersLabel')) + '</span> ' + thinkers.slice(0, 6).map(philLink).join('') + '</div>' : '') + '</div>';
    if (entry.chosenLabel || entry.typed) {
      html += '<div class="your-answer"><div class="eyebrow">' + esc(t('yourAnswer')) + '</div>';
      if (entry.chosenLabel) html += '<div class="ink" id="ink-choice"></div>';
      if (entry.typed) html += '<div class="ink ink-typed" id="ink-typed"></div>';
      html += '</div>';
    }
    html += '<div class="right-answer"><div class="eyebrow">' + esc(t('theAnswer')) + '</div><p class="answer-text">' + inline(L(correctOpt.label)) + '</p></div>';
    if (entry.correct === null && entry.typed && histIdx != null) {
      html += '<div class="self-mark" id="self-mark"><span>' + esc(t('selfMarkQ')) + '</span>' +
        '<button class="btn btn-ok" data-self="1">' + esc(t('iWasRight')) + '</button>' +
        '<button class="btn btn-bad" data-self="0">' + esc(t('iWasWrong')) + '</button></div>';
    }
    if (q.explain) html += '<div class="explain"><div class="eyebrow">' + esc(t('whyHeading')) + '</div>' + prose(L(q.explain)) + '</div>';
    html += '<div class="concept-cards"><div class="eyebrow">' + esc(t('whatIsItCalled')) + '</div>' +
      q.concepts.map(conceptMini).join('') + '</div>';
    if (live) {
      var S = EM.session;
      var last = S.i + 1 >= S.ids.length;
      html += '<div class="btn-row"><button class="btn btn-primary btn-lg" id="btn-next">' + esc(t(last ? 'finish' : 'next')) + ' →</button></div>';
    }
    box.innerHTML = '<div class="result">' + html + '</div>';
    var animate = isManuscript() && animOn() && live;
    var p = Promise.resolve();
    var ch = $('#ink-choice', box), ty = $('#ink-typed', box);
    if (ch) p = p.then(function () { return Quill.write(ch, L(entry.chosenLabel).replace(/\*/g, ''), { animate: animate }); });
    if (ty) p = p.then(function () { return Quill.write(ty, entry.typed, { animate: animate }); });
    $all('[data-self]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var ok = b.dataset.self === '1';
        Store.selfMark(histIdx, ok, q.concepts);
        entry.correct = ok;
        var sm = $('#self-mark', box);
        sm.innerHTML = '<span class="' + (ok ? 'ok' : 'bad') + '">' + esc(t(ok ? 'markedRight' : 'markedWrong')) + '</span>';
      });
    });
    var nx = $('#btn-next', box);
    if (nx) nx.addEventListener('click', function () { EM.session.i++; EM.session.current = null; EM.session.usedHint = {}; route(); });
    if (live) setTimeout(function () { box.scrollIntoView({ behavior: animOn() ? 'smooth' : 'auto', block: 'start' }); }, 60);
  }

  function conceptMini(id) {
    var c = concept(id);
    if (!c) return '';
    return '<div class="concept-mini">' +
      '<div class="cm-head"><h3><a href="#/concept/' + id + '">' + esc(L(c.n)) + '</a></h3><span class="sub">' + esc(other(c.n)) + '</span>' + catTag(c.c) + '</div>' +
      prose(L(c.d)) +
      ((c.p || []).length ? '<div class="cm-thinkers"><span class="muted small">' + esc(t('keyThinkers')) + ':</span> ' + c.p.map(philLink).join('') + '</div>' : '') +
      (c.q ? quoteBlock(c.q) : '') +
      '<a class="small" href="#/concept/' + id + '">' + esc(t('openInDictionary')) + ' →</a></div>';
  }

  function viewSummary() {
    var S = EM.session;
    if (!S) { go('#/quiz'); return; }
    setTitle(t('summary'));
    var p = Store.current();
    var rows = S.results.map(function (r) { return p.history[r.idx]; }).filter(Boolean);
    var right = rows.filter(function (h) { return h.correct === true; }).length;
    var wrong = rows.filter(function (h) { return h.correct === false; }).length;
    var pend = rows.length - right - wrong;
    view.innerHTML = '<section class="summary"><h1>' + esc(t('summary')) + '</h1>' +
      '<div class="card"><div class="stat-row">' + statBox(right, t('correct')) + statBox(wrong, t('incorrect')) + statBox(pend, t('selfJudged')) + '</div>' +
      '<div class="hist-list">' + rows.map(historyLine).join('') + '</div>' +
      '<div class="btn-row"><button class="btn btn-primary" id="again">' + esc(t('playAgain')) + '</button>' +
      (wrong ? '<button class="btn btn-ghost" id="retry">' + esc(t('retryWrong')) + '</button>' : '') +
      '<a class="btn btn-ghost" href="#/history">' + esc(t('navHistory')) + '</a></div></div></section>';
    $('#again').addEventListener('click', function () { startSession(S.opts); });
    var rt = $('#retry');
    if (rt) rt.addEventListener('click', function () {
      startSession(S.opts, rows.filter(function (h) { return h.correct === false; }).map(function (h) { return h.qid; }));
    });
  }

  /* --- history of past questions --- */
  var histFilter = 'all';
  function viewHistory() {
    setTitle(t('navHistory'));
    var p = Store.current();
    var all = p.history.map(function (h, i) { return { h: h, i: i }; }).reverse();
    var list = all.filter(function (x) {
      if (histFilter === 'right') return x.h.correct === true;
      if (histFilter === 'wrong') return x.h.correct === false;
      if (histFilter === 'unmarked') return x.h.correct !== true && x.h.correct !== false;
      return true;
    });
    view.innerHTML = '<section class="history"><h1>' + esc(t('navHistory')) + '</h1><p class="muted">' + esc(t('historyIntro')) + '</p>' +
      '<div class="toolbar"><div class="seg" id="hf">' +
      ['all', 'right', 'wrong', 'unmarked'].map(function (k) { return '<button class="seg-btn ' + (histFilter === k ? 'on' : '') + '" data-v="' + k + '">' + esc(t('hf_' + k)) + '</button>'; }).join('') +
      '</div>' + (all.some(function (x) { return x.h.correct === false; }) ? '<button class="btn btn-ghost" id="retry-wrong">' + esc(t('retryWrong')) + '</button>' : '') + '</div>' +
      (list.length ? '<div class="hist-cards">' + list.slice(0, 300).map(function (x) {
        var q = buildQuestion(x.h.qid, seeded(x.h.qid));
        if (!q) return '';
        var mark = x.h.correct === true ? '<span class="ok">✓</span>' : x.h.correct === false ? '<span class="bad">✗</span>' : '<span class="pending">?</span>';
        return '<details class="card hist-card" data-i="' + x.i + '"><summary>' + mark +
          '<span class="hist-text">' + esc(snippet(L(q.scenario), 140)) + '</span><span class="muted small">' + esc(fmtDate(x.h.ts)) + '</span></summary>' +
          '<div class="hist-body"></div></details>';
      }).join('') + '</div>' : '<p class="empty">' + esc(t('noHistory')) + '</p>') + '</section>';
    $all('#hf .seg-btn').forEach(function (b) { b.addEventListener('click', function () { histFilter = b.dataset.v; rerender(); }); });
    var rw = $('#retry-wrong');
    if (rw) rw.addEventListener('click', function () {
      var seen = {}, ids = [];
      all.forEach(function (x) { if (x.h.correct === false && !seen[x.h.qid]) { seen[x.h.qid] = 1; ids.push(x.h.qid); } });
      startSession({ type: 'mixed', cats: [], level: 'all', count: 'all' }, ids.slice(0, 30));
    });
    $all('.hist-card').forEach(function (d) {
      d.addEventListener('toggle', function () {
        if (!d.open || d.dataset.filled) return;
        d.dataset.filled = '1';
        var i = +d.dataset.i, h = p.history[i];
        var q = buildQuestion(h.qid, seeded(h.qid));
        var body = $('.hist-body', d);
        body.innerHTML = '<div class="scenario">' + prose(L(q.scenario)) + '</div><h3 class="question">' + inline(L(q.question)) + '</h3><div class="res"></div>' +
          '<button class="btn btn-ghost" data-again="' + esc(h.qid) + '">' + esc(t('tryAgain')) + '</button>';
        renderResult($('.res', body), q, h, i, false);
        $('[data-again]', body).addEventListener('click', function () { startSession(lastOpts, [h.qid]); });
      });
    });
  }

  /* --- dictionary --- */
  var dict = { q: '', cat: 'all', level: 'all', sort: 'az', marked: false };
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function searchText(c) {
    if (!c._s) {
      var ps = (c.p || []).map(function (id) { var p = phil(id); return p ? p.n.join(' ') : ''; }).join(' ');
      c._s = norm([c.n.join(' '), (c.aka || []).join(' '), c.d.join(' '), ps].join(' '));
    }
    return c._s;
  }
  function viewDictionary() {
    setTitle(t('navDictionary'));
    view.innerHTML = '<section class="dictionary"><div class="dict-head"><h1>' + esc(t('navDictionary')) + '</h1>' +
      '<p class="muted">' + esc(t('dictIntro', { n: EM.concepts.length })) + '</p></div>' +
      '<div class="dict-layout"><aside class="dict-side card">' +
      '<input type="search" id="dq" placeholder="' + esc(t('searchPlaceholder')) + '" value="' + esc(dict.q) + '">' +
      '<h4>' + esc(t('categories')) + '</h4><div class="cat-list">' +
      '<button class="cat-item ' + (dict.cat === 'all' ? 'on' : '') + '" data-c="all">' + esc(t('allCategories')) + ' <span>' + EM.concepts.length + '</span></button>' +
      EM.cats.map(function (c) {
        var n = EM.concepts.filter(function (x) { return x.c === c.id; }).length;
        return '<button class="cat-item ' + (dict.cat === c.id ? 'on' : '') + '" data-c="' + c.id + '" style="--cat:' + c.color + '"><i></i>' + esc(L(c.n)) + ' <span>' + n + '</span></button>';
      }).join('') + '</div>' +
      '<h4>' + esc(t('difficulty')) + '</h4><select id="dl"><option value="all">' + esc(t('allLevels')) + '</option>' +
      [1, 2, 3].map(function (l) { return '<option value="' + l + '"' + (String(dict.level) === String(l) ? ' selected' : '') + '>' + esc(levelName(l)) + '</option>'; }).join('') + '</select>' +
      '<h4>' + esc(t('sortBy')) + '</h4><select id="ds">' +
      ['az', 'cat', 'level'].map(function (k) { return '<option value="' + k + '"' + (dict.sort === k ? ' selected' : '') + '>' + esc(t('sort_' + k)) + '</option>'; }).join('') + '</select>' +
      '<label class="check"><input type="checkbox" id="dm"' + (dict.marked ? ' checked' : '') + '> ' + esc(t('onlyBookmarks')) + '</label>' +
      '</aside><div class="dict-main"><p class="muted small" id="dcount"></p><div class="concept-grid" id="dgrid"></div></div></div></section>';
    function draw() {
      var q = norm(dict.q.trim());
      var list = EM.concepts.filter(function (c) {
        if (dict.cat !== 'all' && c.c !== dict.cat) return false;
        if (dict.level !== 'all' && String(c.l || 1) !== String(dict.level)) return false;
        if (dict.marked && !Store.isBookmarked(c.id)) return false;
        if (q && searchText(c).indexOf(q) < 0) return false;
        return true;
      });
      var coll = lang() === 'zh' ? 'zh-CN' : 'en';
      list.sort(function (a, b) {
        if (dict.sort === 'cat' && a.c !== b.c) return EM.cats.indexOf(cat(a.c)) - EM.cats.indexOf(cat(b.c));
        if (dict.sort === 'level' && (a.l || 1) !== (b.l || 1)) return (a.l || 1) - (b.l || 1);
        var key = function (c) { return L(c.n).replace(/^[\s"'“”‘’«»(（《「]+/, ''); };
        return key(a).localeCompare(key(b), coll);
      });
      // if the query matches a name exactly, show that first
      if (q) list.sort(function (a, b) { return (norm(a.n.join(' ')).indexOf(q) < 0) - (norm(b.n.join(' ')).indexOf(q) < 0); });
      $('#dcount').textContent = t('showingN', { n: list.length });
      $('#dgrid').innerHTML = list.length ? list.map(function (c) {
        return '<a class="concept-card" href="#/concept/' + c.id + '" style="--cat:' + (cat(c.c).color || '') + '">' +
          '<div class="cc-top">' + catTag(c.c) + levelDots(c.l) + (Store.isBookmarked(c.id) ? '<span class="bm">★</span>' : '') + (Store.isMastered(c.id) ? '<span class="mastered-dot" title="' + esc(t('mastered')) + '">✓</span>' : '') + '</div>' +
          '<h3>' + esc(L(c.n)) + '</h3><div class="sub">' + esc(other(c.n)) + '</div>' +
          '<p>' + esc(snippet(L(c.d).replace(/\*/g, ''), 150)) + '</p></a>';
      }).join('') : '<p class="empty">' + esc(t('noMatches')) + '</p>';
    }
    var timer;
    $('#dq').addEventListener('input', function (e) { dict.q = e.target.value; clearTimeout(timer); timer = setTimeout(draw, 80); });
    $all('.cat-item').forEach(function (b) {
      b.addEventListener('click', function () {
        dict.cat = b.dataset.c;
        $all('.cat-item').forEach(function (x) { x.classList.toggle('on', x === b); });
        draw();
      });
    });
    $('#dl').addEventListener('change', function (e) { dict.level = e.target.value; draw(); });
    $('#ds').addEventListener('change', function (e) { dict.sort = e.target.value; draw(); });
    $('#dm').addEventListener('change', function (e) { dict.marked = e.target.checked; draw(); });
    draw();
  }

  function viewConcept(id) {
    var c = concept(id);
    if (!c) { view.innerHTML = '<p class="empty">' + esc(t('notFound')) + '</p>'; return; }
    Store.markViewed(id);
    setTitle(L(c.n));
    var bm = Store.isBookmarked(id);
    var m = Store.current().mastery[id];
    var scen = EM.scenariosByConcept[id] || [];
    var usedBy = EM.concepts.filter(function (o) { return o.id !== id && ((o.r || []).indexOf(id) >= 0); }).map(function (o) { return o.id; });
    var related = (c.r || []).concat(usedBy.filter(function (x) { return (c.r || []).indexOf(x) < 0; }));
    var opposed = (c.o || []).concat(EM.concepts.filter(function (o) { return (o.o || []).indexOf(id) >= 0 && (c.o || []).indexOf(o.id) < 0; }).map(function (o) { return o.id; }));
    view.innerHTML = '<article class="entry">' +
      '<div class="entry-head card">' +
      '<div class="entry-meta">' + catTag(c.c) + levelDots(c.l) + '<span class="muted small">' + esc(levelName(c.l)) + '</span></div>' +
      '<h1 class="entry-title">' + esc(L(c.n)) + '</h1><div class="sub big">' + esc(other(c.n)) + '</div>' +
      (akaFor(c.aka).length ? '<div class="aka muted small">' + esc(t('alsoKnownAs')) + ': ' + esc(akaFor(c.aka).join(' · ')) + '</div>' : '') +
      '<div class="btn-row">' +
      '<button class="btn btn-ghost" id="bm">' + (bm ? '★ ' + esc(t('bookmarked')) : '☆ ' + esc(t('bookmark'))) + '</button>' +
      (c.ex || scen.length ? '<button class="btn btn-primary" id="practice">' + esc(t('practiceThis')) + '</button>' : '') +
      (m ? '<span class="muted small">' + esc(t('masteryLine', { r: m.r, w: m.w })) + (Store.isMastered(id) ? ' · ✓ ' + esc(t('mastered')) : '') + '</span>' : '') +
      '</div></div>' +
      '<div class="entry-body">' +
      '<section class="card entry-def dropcap"><h2>' + esc(t('definition')) + '</h2>' + prose(L(c.d)) + '</section>' +
      (c.ex ? '<section class="card"><h2>' + esc(t('example')) + '</h2>' + prose(L(c.ex)) + '</section>' : '') +
      (c.q ? '<section class="card"><h2>' + esc(t('inTheirWords')) + '</h2>' + quoteBlock(c.q) + '</section>' : '') +
      ((c.p || []).length ? '<section class="card"><h2>' + esc(t('keyThinkers')) + '</h2><div class="phil-mini-list">' +
        c.p.map(function (pid) {
          var p = phil(pid);
          if (!p) return '';
          return '<a class="phil-mini" href="#/philosopher/' + pid + '"><strong>' + esc(L(p.n)) + '</strong><span class="muted small">' + esc(lifespan(p)) + ' · ' + esc(L(p.s)) + '</span></a>';
        }).join('') + '</div></section>' : '') +
      (related.length ? '<section class="card"><h2>' + esc(t('relatedIdeas')) + '</h2><div class="chips">' + related.map(function (x) { return conceptLink(x); }).join('') + '</div></section>' : '') +
      (opposed.length ? '<section class="card"><h2>' + esc(t('opposingIdeas')) + '</h2><div class="chips">' + opposed.map(function (x) { return conceptLink(x, 'chip-opp'); }).join('') + '</div></section>' : '') +
      (c.src ? '<section class="card"><h2>' + esc(t('furtherReading')) + '</h2><ul class="reading">' + c.src.map(function (s) { return '<li>' + inline(L(s)) + '</li>'; }).join('') + '</ul></section>' : '') +
      '</div>' + pagerFor(id) + '</article>';
    $('#bm').addEventListener('click', function () {
      var on = Store.toggleBookmark(id);
      this.innerHTML = on ? '★ ' + esc(t('bookmarked')) : '☆ ' + esc(t('bookmark'));
      toast(t(on ? 'bookmarkAdded' : 'bookmarkRemoved'));
    });
    var pr = $('#practice');
    if (pr) pr.addEventListener('click', function () {
      var ids = scen.map(function (s) { return 'sc:' + s; });
      if (c.ex) ids.unshift('id:' + id);
      startSession(lastOpts, ids);
    });
  }
  function pagerFor(id) {
    var list = EM.concepts.filter(function (c) { return c.c === concept(id).c; });
    var i = list.findIndex(function (c) { return c.id === id; });
    var prev = list[i - 1], next = list[i + 1];
    return '<nav class="pager">' +
      (prev ? '<a href="#/concept/' + prev.id + '">← ' + esc(L(prev.n)) + '</a>' : '<span></span>') +
      (next ? '<a href="#/concept/' + next.id + '">' + esc(L(next.n)) + ' →</a>' : '<span></span>') + '</nav>';
  }

  function viewBookmarks() {
    setTitle(t('bookmarks'));
    var p = Store.current();
    view.innerHTML = '<section><h1>' + esc(t('bookmarks')) + '</h1>' +
      (p.bookmarks.length ? '<div class="concept-grid">' + p.bookmarks.map(concept).filter(Boolean).map(function (c) {
        return '<a class="concept-card" href="#/concept/' + c.id + '">' + catTag(c.c) + '<h3>' + esc(L(c.n)) + '</h3><div class="sub">' + esc(other(c.n)) + '</div><p>' + esc(snippet(L(c.d), 140)) + '</p></a>';
      }).join('') + '</div>' : '<p class="empty">' + esc(t('noBookmarks')) + '</p>') + '</section>';
  }

  /* --- philosophers --- */
  var philQ = '';
  function sortedPhils() {
    return Object.keys(EM.philosophers).map(function (id) { var p = EM.philosophers[id]; p.id = id; return p; })
      .sort(function (a, b) { return a.y[0] - b.y[0]; });
  }
  function viewPhilosophers() {
    setTitle(t('navPhilosophers'));
    view.innerHTML = '<section class="philosophers"><h1>' + esc(t('navPhilosophers')) + '</h1>' +
      '<p class="muted">' + esc(t('philIntro')) + '</p>' +
      '<input type="search" id="pq" class="wide-search" placeholder="' + esc(t('searchPhil')) + '" value="' + esc(philQ) + '">' +
      '<div id="plist"></div></section>';
    function draw() {
      var q = norm(philQ);
      var all = sortedPhils().filter(function (p) { return !q || norm(p.n.join(' ') + ' ' + p.s.join(' ')).indexOf(q) >= 0; });
      $('#plist').innerHTML = EM.eras.map(function (era) {
        var ps = all.filter(function (p) { return p.era === era.id; });
        if (!ps.length) return '';
        return '<h2 class="era-head">' + esc(L(era.n)) + '</h2><div class="phil-grid">' + ps.map(function (p) {
          var n = (EM.conceptsByPhil[p.id] || []).length;
          return '<a class="card phil-card" href="#/philosopher/' + p.id + '"><h3>' + esc(L(p.n)) + '</h3><div class="sub">' + esc(other(p.n)) + '</div>' +
            '<div class="muted small">' + esc(lifespan(p)) + '</div><div class="small">' + esc(L(p.s)) + '</div>' +
            '<div class="muted small">' + esc(t('nConcepts', { n: n })) + '</div></a>';
        }).join('') + '</div>';
      }).join('') || '<p class="empty">' + esc(t('noMatches')) + '</p>';
    }
    $('#pq').addEventListener('input', function (e) { philQ = e.target.value; draw(); });
    draw();
  }

  function viewPhilosopher(id) {
    var p = phil(id);
    if (!p) { view.innerHTML = '<p class="empty">' + esc(t('notFound')) + '</p>'; return; }
    setTitle(L(p.n));
    var cs = EM.conceptsByPhil[id] || [];
    var infBy = p.inf || [], infTo = EM.influenced[id] || [];
    var mine = EM.reads.filter(function (r) { return readAuthors(r).indexOf(id) >= 0; }).sort(function (a, b) { return (a.y || 0) - (b.y || 0); });
    var works = mine.filter(function (r) { return r.k !== 'guide'; }), guides = mine.filter(function (r) { return r.k === 'guide'; });
    view.innerHTML = '<article class="entry phil-page">' +
      '<div class="card entry-head"><div class="entry-meta"><span class="cat-tag">' + esc(L((EM.eraById[p.era] || {}).n)) + '</span></div>' +
      '<h1 class="entry-title">' + esc(L(p.n)) + '</h1><div class="sub big">' + esc(other(p.n)) + '</div>' +
      '<div class="muted">' + esc(lifespan(p)) + ' · ' + esc(L(p.s)) + '</div></div>' +
      '<div class="entry-body">' +
      '<section class="card dropcap"><h2>' + esc(t('aboutThinker')) + '</h2>' + prose(L(p.b)) + '</section>' +
      (p.w && p.w.length ? '<section class="card"><h2>' + esc(t('keyWorks')) + '</h2><ul class="works">' + p.w.map(function (w) {
        return '<li><em>' + esc(L([w[0], w[1]])) + '</em>' + (lang() === 'zh' && w[1] !== w[0] ? ' <span class="muted small">(' + esc(w[0]) + ')</span>' : '') + (w[2] ? ' <span class="muted">· ' + esc(fmtYear(w[2])) + '</span>' : '') + '</li>';
      }).join('') + '</ul></section>' : '') +
      (cs.length ? '<section class="card"><h2>' + esc(t('conceptsLinked')) + '</h2><div class="chips">' + cs.map(function (x) { return conceptLink(x); }).join('') + '</div></section>' : '') +
      (works.length ? '<section class="card"><h2>' + esc(t('readsByThinker')) + '</h2><div class="read-grid">' + works.map(function (r) { return readCard(r, true); }).join('') + '</div></section>' : '') +
      (guides.length ? '<section class="card"><h2>' + esc(t('readsAbout')) + '</h2><div class="read-grid">' + guides.map(function (r) { return readCard(r, true); }).join('') + '</div></section>' : '') +
      (infBy.length ? '<section class="card"><h2>' + esc(t('influencedBy')) + '</h2><div class="chips">' + infBy.map(philLink).join('') + '</div></section>' : '') +
      (infTo.length ? '<section class="card"><h2>' + esc(t('influenced')) + '</h2><div class="chips">' + infTo.map(philLink).join('') + '</div></section>' : '') +
      '</div></article>';
  }

  /* --- timeline --- */
  function viewTimeline() {
    setTitle(t('navTimeline'));
    var ps = sortedPhils();
    var html = '<section class="timeline-page"><div class="page-head-row"><h1>' + esc(t('navTimeline')) + '</h1>' + timelineTabs('list') + '</div><p class="muted">' + esc(t('timelineIntro')) + '</p><div class="timeline">';
    var lastEra = null;
    ps.forEach(function (p, i) {
      if (p.era !== lastEra) {
        lastEra = p.era;
        html += '<div class="tl-era">' + esc(L((EM.eraById[p.era] || {}).n)) + '</div>';
      }
      html += '<div class="tl-item ' + (i % 2 ? 'right' : 'left') + '" data-id="' + p.id + '"><span class="tl-dot"></span>' +
        '<a class="card tl-card" href="#/philosopher/' + p.id + '"><span class="tl-year">' + esc(lifespan(p)) + '</span>' +
        '<strong>' + esc(L(p.n)) + '</strong><span class="small muted">' + esc(L(p.s)) + '</span>' +
        ((p.inf || []).length ? '<span class="tl-inf small">' + esc(t('influencedBy')) + ': ' + p.inf.map(function (x) { var q = phil(x); return q ? esc(L(q.n)) : ''; }).filter(Boolean).join(', ') + '</span>' : '') +
        '</a></div>';
    });
    html += '</div></section>';
    view.innerHTML = html;
    // hovering a thinker highlights who influenced them and whom they influenced
    $all('.tl-item').forEach(function (el) {
      el.addEventListener('mouseenter', function () {
        var id = el.dataset.id, p = phil(id);
        var up = p.inf || [], down = EM.influenced[id] || [];
        $all('.tl-item').forEach(function (o) {
          o.classList.toggle('tl-up', up.indexOf(o.dataset.id) >= 0);
          o.classList.toggle('tl-down', down.indexOf(o.dataset.id) >= 0);
        });
        $('.timeline').classList.add('tl-focus');
        el.classList.add('tl-self');
      });
      el.addEventListener('mouseleave', function () {
        $('.timeline').classList.remove('tl-focus');
        $all('.tl-item').forEach(function (o) { o.classList.remove('tl-up', 'tl-down', 'tl-self'); });
      });
    });
  }

  function timelineTabs(active) {
    return '<div class="seg tabs" role="tablist">' +
      '<a class="seg-btn ' + (active === 'list' ? 'on' : '') + '" href="#/timeline">' + esc(t('tabList')) + '</a>' +
      '<a class="seg-btn ' + (active === 'tree' ? 'on' : '') + '" href="#/tree">' + esc(t('tabTree')) + '</a></div>';
  }

  /* --- branching tree --- */
  // Piecewise time scale: more room where more thinkers were born.
  var TREE_SCALE = [[-650, 0], [-250, 820], [0, 1060], [500, 1360], [1000, 1620], [1300, 1880], [1450, 2040],
    [1550, 2200], [1650, 2500], [1750, 2850], [1800, 3100], [1850, 3460], [1900, 3920], [1930, 4380], [1950, 4780], [1980, 5180]];
  function treeX(y) {
    var s = TREE_SCALE;
    for (var i = 1; i < s.length; i++) {
      if (y <= s[i][0] || i === s.length - 1) {
        var a = s[i - 1], b = s[i];
        return a[1] + (y - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
      }
    }
    return 0;
  }
  // a thinker's best-known idea: the first concept that lists them as its main thinker
  function keyIdeas(id) {
    var all = EM.conceptsByPhil[id] || [];
    var main = all.filter(function (cid) { return (concept(cid).p || [])[0] === id; });
    var list = (main.length ? main : all).slice();
    // a thinker's own theories first; fallacies they named and cases about them after
    var rank = function (cid) { var c = concept(cid).c; return c === 'fallacy' || c === 'applied' ? 1 : 0; };
    list.sort(function (a, b) { return rank(a) - rank(b); });
    var key = (EM.treeKey || {})[id];
    if (key && concept(key)) list = [key].concat(list.filter(function (x) { return x !== key; }));
    return list;
  }
  var treeOpts = { ideas: false, lineage: true, sel: null };
  var measureCtx = null;
  function textWidth(s, font) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = font;
    return measureCtx.measureText(s).width;
  }
  function viewTree() {
    setTitle(t('tabTree'));
    var PAD = 24, ROW = treeOpts.ideas ? 44 : 30, BOXH = treeOpts.ideas ? 36 : 24, GAP = 10, LANE_PAD = 10, TOP = 34;
    var bodyFont = getComputedStyle(document.body).fontFamily;
    var nameFont = '600 12.5px ' + bodyFont, ideaFont = '11px ' + bodyFont;
    var nodes = {}, lanes = [], y = TOP;
    EM.treeLanes.forEach(function (lane) {
      var members = lane.m.map(phil).filter(Boolean).sort(function (a, b) { return a.y[0] - b.y[0]; });
      var rowEnds = [];
      members.forEach(function (p) {
        var name = L(p.n);
        var idea = treeOpts.ideas ? (keyIdeas(p.id)[0] ? L(concept(keyIdeas(p.id)[0]).n) : '') : '';
        if (idea.length > 26) idea = idea.slice(0, 25) + '…';
        var w = Math.ceil(Math.max(textWidth(name, nameFont), idea ? textWidth(idea, ideaFont) : 0)) + 18;
        var x = PAD + treeX(p.y[0]);
        var r = 0;
        while (rowEnds[r] != null && rowEnds[r] + GAP > x) r++;
        rowEnds[r] = x + w;
        nodes[p.id] = { p: p, lane: lane, x: x, w: w, row: r, name: name, idea: idea };
      });
      var rows = Math.max(1, rowEnds.length);
      members.forEach(function (p) { nodes[p.id].y = y + LANE_PAD + nodes[p.id].row * ROW; });
      lanes.push({ lane: lane, y: y, h: rows * ROW + LANE_PAD * 2 - (ROW - BOXH) });
      y += rows * ROW + LANE_PAD * 2 - (ROW - BOXH);
    });
    var W = PAD * 2 + treeX(2000) + 140, H = y + 10;
    var edges = [];
    Object.keys(nodes).forEach(function (id) {
      (nodes[id].p.inf || []).forEach(function (src) { if (nodes[src]) edges.push([src, id]); });
    });
    function edgePath(a, b) {
      var A = nodes[a], B = nodes[b];
      var x1 = A.x + A.w, y1 = A.y + BOXH / 2, x2 = B.x, y2 = B.y + BOXH / 2;
      if (x2 < x1 + 20) { x1 = A.x + A.w / 2; x2 = B.x + B.w / 2; y1 = A.y + (y2 > y1 ? BOXH : 0); y2 = B.y + (y2 > A.y ? 0 : BOXH); }
      var dx = Math.max(30, Math.abs(x2 - x1) / 2);
      return 'M' + x1.toFixed(1) + ',' + y1.toFixed(1) + ' C' + (x1 + dx).toFixed(1) + ',' + y1.toFixed(1) + ' ' + (x2 - dx).toFixed(1) + ',' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ',' + y2.toFixed(1);
    }
    // axis ticks
    var ticks = [-600, -500, -400, -300, -200, -100, 0, 250, 500, 750, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1650, 1700, 1750, 1800, 1825, 1850, 1875, 1900, 1910, 1920, 1930, 1940, 1950, 1960, 1970];
    var svg = '<svg class="tree-svg" width="' + Math.ceil(W) + '" height="' + Math.ceil(H) + '" viewBox="0 0 ' + Math.ceil(W) + ' ' + Math.ceil(H) + '">';
    lanes.forEach(function (l, i) {
      svg += '<rect class="tree-lane' + (i % 2 ? ' alt' : '') + '" x="0" y="' + l.y + '" width="' + Math.ceil(W) + '" height="' + l.h + '"></rect>';
    });
    ticks.forEach(function (yr) {
      var x = PAD + treeX(yr);
      svg += '<line class="tree-tick" x1="' + x + '" y1="' + (TOP - 6) + '" x2="' + x + '" y2="' + H + '"></line>' +
        '<text class="tree-year" x="' + x + '" y="' + (TOP - 12) + '">' + esc(yr === 0 ? (lang() === 'zh' ? '公元元年' : '1 CE') : fmtYear(yr)) + '</text>';
    });
    svg += '<g class="tree-edges">' + edges.map(function (e) {
      return '<path class="tree-edge" data-a="' + e[0] + '" data-b="' + e[1] + '" d="' + edgePath(e[0], e[1]) + '" style="--lane:' + nodes[e[0]].lane.color + '"></path>';
    }).join('') + '</g><g class="tree-nodes">';
    Object.keys(nodes).forEach(function (id) {
      var n = nodes[id];
      svg += '<g class="tree-node" data-id="' + id + '" tabindex="0" role="button" aria-label="' + esc(n.name + ', ' + lifespan(n.p)) + '" transform="translate(' + n.x.toFixed(1) + ',' + n.y + ')" style="--lane:' + n.lane.color + '">' +
        '<title>' + esc(n.name + ' (' + lifespan(n.p) + ') · ' + L(n.p.s)) + '</title>' +
        '<rect width="' + n.w + '" height="' + BOXH + '" rx="6"></rect>' +
        '<text class="tn-name" x="9" y="' + (treeOpts.ideas ? 15 : 16) + '">' + esc(n.name) + '</text>' +
        (n.idea ? '<text class="tn-idea" x="9" y="29">' + esc(n.idea) + '</text>' : '') + '</g>';
    });
    svg += '</g></svg>';
    var labels = '<div class="tree-labels" style="height:' + Math.ceil(H) + 'px">' + lanes.map(function (l) {
      return '<div class="tree-label" style="top:' + l.y + 'px;height:' + l.h + 'px;--lane:' + l.lane.color + '"><span>' + esc(L(l.lane.n)) + '</span></div>';
    }).join('') + '</div>';
    var jumps = [[-600, L(EM.eraById.ancient.n)], [450, L(EM.eraById.medieval.n)], [1500, L(EM.eraById['early-modern'].n)], [1690, L(EM.eraById.enlightenment.n)], [1800, L(EM.eraById.c19.n)], [1880, L(EM.eraById.c20.n)], [1930, L(EM.eraById.contemporary.n)]];
    view.innerHTML = '<section class="tree-page"><div class="page-head-row"><h1>' + esc(t('navTimeline')) + '</h1>' + timelineTabs('tree') + '</div>' +
      '<p class="muted">' + esc(t('treeIntro')) + '</p>' +
      '<div class="tree-tools"><span class="small muted">' + esc(t('treeJump')) + ':</span> ' + jumps.map(function (j) {
        return '<button class="btn btn-ghost btn-sm" data-jump="' + j[0] + '">' + esc(j[1]) + '</button>';
      }).join('') +
      '<label class="check"><input type="checkbox" id="tr-ideas"' + (treeOpts.ideas ? ' checked' : '') + '> ' + esc(t('treeIdeas')) + '</label>' +
      '<label class="check"><input type="checkbox" id="tr-lineage"' + (treeOpts.lineage ? ' checked' : '') + '> ' + esc(t('treeLineage')) + '</label></div>' +
      '<div class="tree-wrap card">' + labels + '<div class="tree-scroll" id="tree-scroll">' + svg + '</div></div>' +
      '<p class="small muted">' + esc(t('treeHint')) + '</p>' +
      '<aside class="tree-panel card" id="tree-panel" hidden></aside></section>';

    var scroller = $('#tree-scroll'), svgEl = $('.tree-svg'), panel = $('#tree-panel');
    function linked(id, dir) { // dir 'up' = influences, 'down' = influenced
      var next = dir === 'up' ? function (x) { return (phil(x).inf || []).filter(function (y) { return nodes[y]; }); } : function (x) { return (EM.influenced[x] || []).filter(function (y) { return nodes[y]; }); };
      if (!treeOpts.lineage) return next(id);
      var seen = {}, out = [], stack = next(id).slice();
      while (stack.length) { var x = stack.pop(); if (seen[x] || x === id) continue; seen[x] = 1; out.push(x); stack = stack.concat(next(x)); }
      return out;
    }
    function highlight(id) {
      if (!id) {
        svgEl.classList.remove('focus');
        $all('.tree-node, .tree-edge', svgEl).forEach(function (el) { el.classList.remove('on', 'up', 'down', 'self'); });
        return;
      }
      var up = linked(id, 'up'), down = linked(id, 'down');
      var set = {}; set[id] = 'self'; up.forEach(function (x) { set[x] = 'up'; }); down.forEach(function (x) { set[x] = 'down'; });
      svgEl.classList.add('focus');
      $all('.tree-node', svgEl).forEach(function (el) {
        var k = set[el.dataset.id];
        el.classList.toggle('on', !!k); el.classList.toggle('up', k === 'up'); el.classList.toggle('down', k === 'down'); el.classList.toggle('self', k === 'self');
      });
      $all('.tree-edge', svgEl).forEach(function (el) {
        var a = el.dataset.a, b = el.dataset.b;
        var isUp = (set[b] === 'up' || b === id) && set[a] === 'up';
        var isDown = (set[a] === 'down' || a === id) && set[b] === 'down';
        if (!treeOpts.lineage) { isUp = b === id; isDown = a === id; }
        el.classList.toggle('on', isUp || isDown); el.classList.toggle('up', isUp); el.classList.toggle('down', isDown);
      });
    }
    function showPanel(id) {
      treeOpts.sel = id;
      if (!id) { panel.hidden = true; highlight(null); return; }
      var p = phil(id), ideas = keyIdeas(id).slice(0, 8);
      panel.innerHTML = '<button class="tree-close" aria-label="' + esc(t('close')) + '">×</button>' +
        '<div class="eyebrow" style="color:' + nodes[id].lane.color + '">' + esc(L(nodes[id].lane.n)) + '</div>' +
        '<h2>' + esc(L(p.n)) + '</h2><div class="sub">' + esc(other(p.n)) + '</div>' +
        '<div class="muted small">' + esc(lifespan(p)) + ' · ' + esc(L(p.s)) + '</div>' +
        (ideas.length ? '<h4>' + esc(t('keyIdeas')) + '</h4><div class="chips">' + ideas.map(function (x) { return conceptLink(x); }).join('') + '</div>' : '') +
        ((p.inf || []).length ? '<h4><span class="key-up"></span>' + esc(t('influencedBy')) + '</h4><div class="chips">' + p.inf.map(philLink).join('') + '</div>' : '') +
        ((EM.influenced[id] || []).length ? '<h4><span class="key-down"></span>' + esc(t('influenced')) + '</h4><div class="chips">' + EM.influenced[id].map(philLink).join('') + '</div>' : '') +
        '<p><a class="btn btn-ghost btn-sm" href="#/philosopher/' + id + '">' + esc(t('openPage')) + ' →</a></p>';
      panel.hidden = false;
      $('.tree-close', panel).addEventListener('click', function () { showPanel(null); });
      highlight(id);
    }
    $all('.tree-node', svgEl).forEach(function (el) {
      el.addEventListener('mouseenter', function () { if (!treeOpts.sel) highlight(el.dataset.id); });
      el.addEventListener('mouseleave', function () { if (!treeOpts.sel) highlight(null); });
      el.addEventListener('click', function (e) { if (dragged) return; e.stopPropagation(); showPanel(treeOpts.sel === el.dataset.id ? null : el.dataset.id); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showPanel(el.dataset.id); } });
    });
    svgEl.addEventListener('click', function () { if (!dragged && treeOpts.sel) showPanel(null); });
    // drag to scroll sideways
    var dragged = false;
    scroller.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      e.preventDefault();
      dragged = false;
      var startX = e.clientX, startLeft = scroller.scrollLeft;
      function move(ev) {
        if (Math.abs(ev.clientX - startX) > 4) { dragged = true; scroller.classList.add('dragging'); }
        scroller.scrollLeft = startLeft - (ev.clientX - startX);
      }
      function up() {
        window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
        scroller.classList.remove('dragging');
        setTimeout(function () { dragged = false; }, 0);
      }
      window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    });
    $all('[data-jump]').forEach(function (b) {
      b.addEventListener('click', function () {
        var left = Math.max(0, PAD + treeX(+b.dataset.jump) - 40), right = left + scroller.clientWidth;
        scroller.scrollTo({ left: left, behavior: animOn() ? 'smooth' : 'auto' });
        // bring the first branch that has thinkers in this period into view
        var top = Infinity;
        Object.keys(nodes).forEach(function (id) { var n = nodes[id]; if (n.x >= left && n.x < right) top = Math.min(top, n.y); });
        if (top < Infinity) {
          var bar = document.querySelector('.topbar');
          var y = scroller.getBoundingClientRect().top + window.scrollY + top - (bar ? bar.offsetHeight : 0) - 60;
          if (y > window.scrollY + 20 || y < window.scrollY) window.scrollTo({ top: Math.max(0, y), behavior: animOn() ? 'smooth' : 'auto' });
        }
      });
    });
    $('#tr-ideas').addEventListener('change', function (e) { treeOpts.ideas = e.target.checked; var l = scroller.scrollLeft; rerender(); $('#tree-scroll').scrollLeft = l; });
    $('#tr-lineage').addEventListener('change', function (e) { treeOpts.lineage = e.target.checked; if (treeOpts.sel) highlight(treeOpts.sel); });
    if (treeOpts.sel && nodes[treeOpts.sel]) {
      showPanel(treeOpts.sel);
      scroller.scrollLeft = Math.max(0, nodes[treeOpts.sel].x - 200);
    } else treeOpts.sel = null;
  }

  /* --- philosophy reads --- */
  var readsF = { q: '', kind: 'all', cat: 'all' };
  var READ_KINDS = ['dialogue', 'book', 'essay', 'guide'];
  function readAuthors(r) { return r.by == null ? [] : [].concat(r.by); }
  function readYear(r) {
    if (r.y == null) return '';
    return (r.y < 0 ? (lang() === 'zh' ? '约' : 'c. ') : '') + fmtYear(r.y);
  }
  function readCard(r, hideAuthor) {
    var authors = readAuthors(r);
    var who = r.k === 'guide' ? '' : (authors.length ? authors.map(philLink).join(' ') : '<span class="muted">' + esc(t('anonymous')) + '</span>');
    return '<article class="card read-card" style="--cat:' + (cat(r.c).color || 'var(--accent)') + '">' +
      '<div class="read-top"><span class="read-kind">' + esc(t('kindOne_' + r.k)) + '</span>' + catTag(r.c) + (r.y != null ? '<span class="read-year">' + esc(readYear(r)) + '</span>' : '') + '</div>' +
      '<h3><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(L(r.t)) + '</a></h3>' +
      (lang() === 'zh' && r.t[0] !== r.t[1] ? '<div class="sub">' + esc(r.t[0]) + '</div>' : '') +
      (who && !hideAuthor ? '<div class="read-by">' + who + '</div>' : '') +
      '<p>' + esc(L(r.d)) + '</p>' +
      '<div class="read-foot"><span class="small muted">' + esc(r.src) + (r.tr ? ' · ' + esc(t('translatedBy', { n: r.tr })) : '') + '</span>' +
      '<a class="btn btn-primary btn-sm" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('readFree')) + ' ↗</a></div></article>';
  }
  function viewReads() {
    setTitle(t('readsTitle'));
    var cats = EM.cats.filter(function (c) { return EM.reads.some(function (r) { return r.c === c.id; }); });
    view.innerHTML = '<section class="reads"><h1>' + esc(t('readsTitle')) + '</h1>' +
      '<p class="muted">' + esc(t('readsIntro')) + '</p>' +
      '<div class="reads-filters card"><input type="search" id="rq" placeholder="' + esc(t('searchReads')) + '" value="' + esc(readsF.q) + '">' +
      '<div class="seg" id="rk">' + ['all'].concat(READ_KINDS).map(function (k) {
        return '<button class="seg-btn ' + (readsF.kind === k ? 'on' : '') + '" data-v="' + k + '">' + esc(k === 'all' ? t('kindAll') : t('kind_' + k)) + '</button>';
      }).join('') + '</div>' +
      '<select id="rc"><option value="all">' + esc(t('allCategories')) + '</option>' + cats.map(function (c) {
        return '<option value="' + c.id + '"' + (readsF.cat === c.id ? ' selected' : '') + '>' + esc(L(c.n)) + '</option>';
      }).join('') + '</select></div>' +
      '<p class="small muted" id="rcount"></p><div id="rlist"></div>' +
      '<p class="small muted reads-note">' + esc(t('readsNote')) + '</p></section>';
    function text(r) {
      if (!r._s) r._s = norm([r.t.join(' '), r.d.join(' '), r.tr || '', readAuthors(r).map(function (id) { var p = phil(id); return p ? p.n.join(' ') : ''; }).join(' '), cat(r.c).n.join(' ')].join(' '));
      return r._s;
    }
    function draw() {
      var q = norm(readsF.q.trim());
      var list = EM.reads.filter(function (r) {
        return (readsF.kind === 'all' || r.k === readsF.kind) && (readsF.cat === 'all' || r.c === readsF.cat) && (!q || text(r).indexOf(q) >= 0);
      });
      $('#rcount').textContent = t('nReads', { n: list.length });
      $('#rlist').innerHTML = READ_KINDS.map(function (k) {
        var rs = list.filter(function (r) { return r.k === k; });
        if (!rs.length) return '';
        rs.sort(function (a, b) { return k === 'guide' ? L(a.t).localeCompare(L(b.t), lang() === 'zh' ? 'zh-CN' : 'en') : a.y - b.y; });
        return '<h2 class="era-head">' + esc(t('kind_' + k)) + ' <span class="muted small">(' + rs.length + ')</span></h2><div class="read-grid">' + rs.map(function (r) { return readCard(r); }).join('') + '</div>';
      }).join('') || '<p class="empty">' + esc(t('noMatches')) + '</p>';
    }
    $('#rq').addEventListener('input', function (e) { readsF.q = e.target.value; draw(); });
    $all('#rk .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () { readsF.kind = b.dataset.v; $all('#rk .seg-btn').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); });
    });
    $('#rc').addEventListener('change', function (e) { readsF.cat = e.target.value; draw(); });
    draw();
  }

  /* --- progress & badges --- */
  function badges() {
    var st = stats();
    var list = [
      { id: 'first', icon: '🕯', n: 'b_first', ok: st.answered >= 1 },
      { id: 'ten', icon: '📜', n: 'b_ten', ok: st.right >= 10 },
      { id: 'fifty', icon: '🏺', n: 'b_fifty', ok: st.right >= 50 },
      { id: 'hundred', icon: '🏛', n: 'b_hundred', ok: st.right >= 100 },
      { id: 'streak3', icon: '🔥', n: 'b_streak3', ok: st.best >= 3 },
      { id: 'streak7', icon: '☀', n: 'b_streak7', ok: st.best >= 7 },
      { id: 'streak30', icon: '🌕', n: 'b_streak30', ok: st.best >= 30 },
      { id: 'reader', icon: '📖', n: 'b_reader', ok: st.viewed >= 25 },
      { id: 'scholar', icon: '🎓', n: 'b_scholar', ok: st.viewed >= 100 },
      { id: 'own', icon: '🪶', n: 'b_own', ok: st.typed >= 10 },
      { id: 'collector', icon: '★', n: 'b_collector', ok: st.bookmarks >= 10 }
    ];
    EM.cats.forEach(function (c) {
      var ids = EM.concepts.filter(function (x) { return x.c === c.id; }).map(function (x) { return x.id; });
      var m = ids.filter(function (id) { return Store.isMastered(id); }).length;
      var need = Math.max(1, Math.ceil(ids.length * 0.6));
      list.push({ id: 'cat-' + c.id, icon: c.icon || '◆', title: c.badge, desc: [EM.strings.en.b_cat.replace('{n}', need).replace('{c}', c.n[0]), EM.strings.zh.b_cat.replace('{n}', need).replace('{c}', c.n[1])], ok: m >= need, prog: m + '/' + need });
    });
    return list;
  }
  function viewProgress() {
    setTitle(t('navProgress'));
    var st = stats();
    var bs = badges();
    view.innerHTML = '<section class="progress-page"><h1>' + esc(t('navProgress')) + '</h1>' +
      '<div class="card"><div class="stat-row">' + statBox(st.streak, t('dayStreak')) + statBox(st.best, t('bestStreak')) +
      statBox(st.answered, t('answered')) + statBox(st.right, t('correct')) + statBox(st.mastered + '/' + EM.concepts.length, t('mastered')) + statBox(st.viewed, t('entriesRead')) + '</div>' +
      '<p class="small muted">' + esc(t('masteryRule')) + '</p></div>' +
      '<h2>' + esc(t('byCategory')) + '</h2><div class="card cat-bars">' + EM.cats.map(function (c) {
        var ids = EM.concepts.filter(function (x) { return x.c === c.id; });
        var m = ids.filter(function (x) { return Store.isMastered(x.id); }).length;
        var pct = ids.length ? Math.round(100 * m / ids.length) : 0;
        return '<div class="cat-bar" style="--cat:' + c.color + '"><span class="cb-name">' + esc(L(c.n)) + '</span><span class="cb-track"><i style="width:' + pct + '%"></i></span><span class="cb-num">' + m + '/' + ids.length + '</span></div>';
      }).join('') + '</div>' +
      '<h2>' + esc(t('badges')) + '</h2><div class="badge-grid">' + bs.map(function (b) {
        var title = b.title ? L(b.title) : t(b.n);
        var desc = b.desc ? L(b.desc) : t(b.n + '_d');
        return '<div class="badge ' + (b.ok ? 'earned' : 'locked') + '"><span class="badge-icon">' + b.icon + '</span><strong>' + esc(title) + '</strong><span class="small muted">' + esc(desc) + '</span>' + (b.prog && !b.ok ? '<span class="small">' + esc(b.prog) + '</span>' : '') + '</div>';
      }).join('') + '</div></section>';
  }

  /* --- settings --- */
  function viewSettings() {
    setTitle(t('navSettings'));
    var p = Store.current();
    view.innerHTML = '<section class="settings"><h1>' + esc(t('navSettings')) + '</h1>' +
      '<div class="card"><h3>' + esc(t('chooseLook')) + '</h3><div class="theme-pick">' + themeCard('modern') + themeCard('manuscript') + '</div>' +
      '<h3>' + esc(t('language')) + '</h3><div class="seg"><button class="seg-btn ' + (lang() === 'en' ? 'on' : '') + '" data-lang="en">English</button><button class="seg-btn ' + (lang() === 'zh' ? 'on' : '') + '" data-lang="zh">中文</button></div>' +
      '<h3>' + esc(t('animations')) + '</h3><label class="check"><input type="checkbox" id="anim"' + (animOn() ? ' checked' : '') + '> ' + esc(t('animationsDesc')) + '</label></div>' +
      '<div class="card"><h3>' + esc(t('profile')) + '</h3>' +
      '<form id="rename" class="row"><input id="newname" maxlength="40" value="' + esc(p.name) + '"><button class="btn btn-ghost" type="submit">' + esc(t('rename')) + '</button></form>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="logout">' + esc(t('switchUser')) + '</button>' +
      '<button class="btn btn-ghost" id="export">' + esc(t('exportProgress')) + '</button>' +
      '<label class="btn btn-ghost">' + esc(t('importProgress')) + '<input type="file" id="import" accept="application/json" hidden></label></div>' +
      '<p class="small muted">' + esc(t('storageNote')) + '</p>' +
      '<div class="danger"><button class="btn btn-bad" id="reset">' + esc(t('resetProgress')) + '</button>' +
      '<button class="btn btn-bad" id="delete">' + esc(t('deleteProfile')) + '</button></div></div></section>';
    bindThemeLang();
    $('#anim').addEventListener('change', function (e) { Store.setSetting('animations', e.target.checked); applyTheme(); });
    $('#rename').addEventListener('submit', function (e) {
      e.preventDefault();
      if (Store.rename($('#newname').value)) { toast(t('saved')); rerender(); } else toast(t('nameTaken'));
    });
    $('#logout').addEventListener('click', function () { Store.logout(); go('#/login'); });
    $('#export').addEventListener('click', function () {
      var blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'encyclopaedia-moralis-' + p.name.replace(/[^\w-]+/g, '_') + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    });
    $('#import').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f) return;
      f.text().then(function (txt) {
        try { Store.importJSON(txt); toast(t('imported')); go('#/home'); } catch (err) { toast(t('importFailed')); }
      });
    });
    $('#reset').addEventListener('click', function () {
      askConfirm(t('confirmReset'), function () { Store.resetProgress(); toast(t('saved')); rerender(); });
    });
    $('#delete').addEventListener('click', function () {
      askConfirm(t('confirmDelete'), function () { Store.deleteProfile(p.name); go('#/login'); });
    });
  }

  /* --- about --- */
  function viewAbout() {
    setTitle(t('navAbout'));
    var catsList = EM.cats.map(function (c) {
      return '<li><strong>' + esc(L(c.n)) + '</strong>: ' + esc(L(c.d)) + ' <span class="muted">(' + EM.concepts.filter(function (x) { return x.c === c.id; }).length + ')</span></li>';
    }).join('');
    view.innerHTML = '<article class="about">' +
      '<div class="card about-hero"><img src="assets/logo.svg" alt="" class="about-logo"><div><h1 class="title-display">Encyclopaedia Moralis</h1>' +
      '<p class="muted">' + esc(t('nameMeaning')) + '</p></div></div>' +
      '<section class="card dropcap"><h2>' + esc(t('aboutHeading')) + '</h2>' + prose(t('aboutText')) + '</section>' +
      '<section class="card"><h2>' + esc(t('howHeading')) + '</h2><ol class="how">' +
      ['how1', 'how2', 'how3', 'how4', 'how5', 'how6', 'how7', 'how8'].map(function (k) { return '<li>' + inline(t(k)) + '</li>'; }).join('') + '</ol></section>' +
      '<section class="card"><h2>' + esc(t('whatsInside')) + '</h2><p>' + esc(t('footerCount', { c: EM.concepts.length, p: Object.keys(EM.philosophers).length, s: EM.scenarios.length })) + '</p><ul class="cat-about">' + catsList + '</ul></section>' +
      '<section class="card"><h2>' + esc(t('accuracyHeading')) + '</h2>' + prose(t('accuracyText')) + '</section>' +
      '<section class="card"><h2>' + esc(t('privacyHeading')) + '</h2>' + prose(t('privacyText')) + '</section>' +
      '<section class="card"><h2>' + esc(t('shortcutsHeading')) + '</h2>' + prose(t('shortcutsText')) + '</section>' +
      (Store.current() ? '' : '<p><a class="btn btn-primary" href="#/login">' + esc(t('enter')) + '</a></p>') +
      '</article>';
  }

  /* ---------- start ---------- */
  EM.debug = { buildQuestion: buildQuestion, candidateIds: candidateIds };
  // offline support and "Add to Home Screen" (needs http/https, so not when opened as a file)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  route();
})();
