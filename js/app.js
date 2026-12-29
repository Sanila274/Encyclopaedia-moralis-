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
  // Welcome tour: three short screens shown once, on the first visit to the home page.
  function showTour() {
    if ($('.tour-back')) return;
    var steps = [
      { icon: '⚖️', h: 'tour1Title', p: 'tour1Text', links: [['#/quiz', 'navQuiz'], ['#/dictionary', 'navDictionary']] },
      { icon: '🧭', h: 'tour2Title', p: 'tour2Text', links: [['#/which', 'whichTitle'], ['#/debates', 'debatesTitle'], ['#/paths', 'pathsTitle'], ['#/reads', 'readsTitle']] },
      { icon: '✒️', h: 'tour3Title', p: 'tour3Text', links: [['#/mine', 'navMine'], ['#/settings', 'navSettings']] }
    ];
    var i = 0, back = document.createElement('div');
    back.className = 'modal-back tour-back';
    function close() { back.remove(); document.removeEventListener('keydown', key); Store.setSetting('tourDone', true); }
    function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && i < 2) { i++; draw(); } else if (e.key === 'ArrowLeft' && i > 0) { i--; draw(); } }
    function draw() {
      var st = steps[i];
      back.innerHTML = '<div class="card modal tour" role="dialog" aria-modal="true" aria-labelledby="tour-h">' +
        '<div class="tour-icon" aria-hidden="true">' + st.icon + '</div>' +
        '<div class="eyebrow">' + esc(t('tourStep', { i: i + 1, n: steps.length })) + '</div>' +
        '<h2 id="tour-h">' + esc(t(st.h)) + '</h2><p>' + esc(t(st.p)) + '</p>' +
        '<div class="chips tour-links">' + st.links.map(function (l) { return '<a class="chip" href="' + l[0] + '" data-a="go">' + esc(t(l[1])) + '</a>'; }).join('') + '</div>' +
        '<div class="tour-dots" aria-hidden="true">' + steps.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
        '<div class="btn-row tour-btns"><button class="btn btn-ghost" data-a="skip">' + esc(t('tourSkip')) + '</button>' +
        (i ? '<button class="btn btn-ghost" data-a="prev">← ' + esc(t('tourBack')) + '</button>' : '') +
        '<button class="btn btn-primary" data-a="next">' + esc(t(i < steps.length - 1 ? 'tourNext' : 'tourDone')) + '</button></div></div>';
      $('[data-a="next"]', back).focus();
    }
    back.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-a]') : null, a = el && el.dataset.a;
      if (e.target === back || a === 'skip' || a === 'go') close();
      else if (a === 'prev') { i--; draw(); }
      else if (a === 'next') { if (i < steps.length - 1) { i++; draw(); } else close(); }
    });
    document.addEventListener('keydown', key);
    document.body.appendChild(back);
    draw();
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
    philosopher: viewPhilosopher, timeline: viewTimeline, tree: viewTree, today: viewToday, reads: viewReads, mine: viewMine, progress: viewProgress, bookmarks: viewBookmarks,
    settings: viewSettings, about: viewAbout,
    explore: viewExplore, which: viewWhich, debates: viewDebates, debate: viewDebate, paths: viewPaths, path: viewPath, search: viewSearch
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
    stopSpeaking();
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
    ['home', 'navHome'], ['quiz', 'navQuiz'], ['dictionary', 'navDictionary'], ['explore', 'navExplore'], ['philosophers', 'navPhilosophers'],
    ['timeline', 'navTimeline'], ['reads', 'navReads'], ['mine', 'navMine'], ['progress', 'navProgress'], ['about', 'navAbout']
  ];
  function applyChrome(name) {
    applyTheme();
    var user = Store.current();
    document.body.classList.toggle('logged-out', !user);
    $('#btn-back').style.visibility = (name === 'home' || name === 'login') ? 'hidden' : 'visible';
    $('#btn-back span').textContent = t('back');
    var activeMap = { play: 'quiz', summary: 'quiz', concept: 'dictionary', bookmarks: 'dictionary', philosopher: 'philosophers', tree: 'timeline', history: 'progress', today: 'home', which: 'explore', debates: 'explore', debate: 'explore', paths: 'explore', path: 'explore', search: 'explore' };
    var active = activeMap[name] || name;
    $('#mainnav').innerHTML = user ? NAV.map(function (n) {
      return '<a href="#/' + n[0] + '" class="' + (active === n[0] ? 'active' : '') + '">' + esc(t(n[1])) + '</a>';
    }).join('') : '';
    var themeLabel = isManuscript() ? t('themeToModern') : t('themeToManuscript');
    var sp = themeLabel.indexOf(' ');
    $('#btn-theme').innerHTML = '<span class="tb-icon">' + esc(themeLabel.slice(0, sp)) + '</span> <span class="tb-text">' + esc(themeLabel.slice(sp + 1)) + '</span>';
    $('#btn-theme').title = t('switchTheme');
    $('#btn-theme').classList.toggle('tb-new', !Store.settings().triedBoth);
    $('#btn-lang').textContent = lang() === 'zh' ? 'English' : '中文';
    $('#btn-search').title = t('searchTitle'); $('#btn-search').setAttribute('aria-label', t('searchTitle'));
    $('#btn-search').classList.toggle('active', name === 'search');
    $('#btn-lang').title = t('switchLanguage');
    var chip = $('#user-chip');
    chip.style.display = user ? '' : 'none';
    if (user) chip.innerHTML = '<span class="avatar">' + esc(Array.from(user.name)[0].toUpperCase()) + '</span><span>' + esc(user.name) + '</span>';
    $('#footer').innerHTML = '<span>Encyclopaedia Moralis</span> · <span>' +
      esc(t('footerCount', { c: EM.concepts.length, p: Object.keys(EM.philosophers).length, s: EM.scenarios.length })) +
      '</span> · <a href="#/about">' + esc(t('navAbout')) + '</a> · <a href="#/settings">' + esc(t('navSettings')) + '</a>' +
      '<div class="footer-credit">© ' + new Date().getFullYear() + ' Encyclopaedia Moralis · ' + esc(t('madeBy', { n: 'Sanila.N.K' })) + '</div>';
  }
  function setTheme(th) {
    Store.setSetting('theme', th);
    Store.setSetting('triedBoth', true);
    rerender();
  }
  $('#btn-theme').addEventListener('click', function () { setTheme(isManuscript() ? 'modern' : 'manuscript'); });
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
      b.addEventListener('click', function () { setTheme(b.dataset.themePick); });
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
      lookBanner() +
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
      '<a class="card cta cta-wide cta-which" href="#/which"><span class="cta-icon">🪞</span><h2>' + esc(t('whichTitle')) + '</h2><p>' + esc(t('whichBlurb')) + (p.which && phil(p.which.id) ? ' ' + esc(t('whichYours', { name: L(phil(p.which.id).n) })) : '') + '</p></a>' +
      '<a class="card cta" href="#/debates"><span class="cta-icon">⚔</span><h2>' + esc(t('debatesTitle')) + '</h2><p>' + esc(t('debatesBlurb', { n: EM.debates.length })) + '</p></a>' +
      '<a class="card cta" href="#/paths"><span class="cta-icon">🧭</span><h2>' + esc(t('pathsTitle')) + '</h2><p>' + esc(t('pathsBlurb', { n: EM.paths.length })) + '</p></a>' +
      '<a class="card cta cta-wide" href="#/mine"><span class="cta-icon">✒</span><h2>' + esc(t('navMine')) + '</h2><p>' + esc(t('mineBlurb')) + (Store.ideas().length ? ' ' + esc(t('mineCount', { n: Store.ideas().length })) + '.' : '') + '</p></a>' +
      '<a class="card cta cta-wide" href="#/reads"><span class="cta-icon">📜</span><h2>' + esc(t('readsTitle')) + '</h2><p>' + esc(t('readsBlurb', { n: EM.reads.length })) + '</p></a>' +
      '</div></section>';
    bindThemeLang();
    if (!Store.settings().tourDone) setTimeout(showTour, 400);
    var ld = $('#look-dismiss');
    if (ld) ld.addEventListener('click', function () { Store.setSetting('triedBoth', true); $('.look-banner').remove(); applyChrome('home'); });
  }
  // Until someone has tried both looks, the home page shows the other one off.
  function lookBanner() {
    if (Store.settings().triedBoth) return '';
    var other = isManuscript() ? 'modern' : 'manuscript';
    return '<div class="card look-banner look-to-' + other + '">' +
      '<div class="look-art" aria-hidden="true">' + (other === 'manuscript' ? '<span class="lb-initial">M</span><span class="lb-quill">✒</span>' : '<span class="lb-aa">Aa</span>') + '</div>' +
      '<div class="look-text"><div class="eyebrow">' + esc(t('lookEyebrow')) + '</div>' +
      '<h2>' + esc(t(other === 'manuscript' ? 'lookTryManuscript' : 'lookTryModern')) + '</h2>' +
      '<p>' + esc(t(other === 'manuscript' ? 'lookManuscriptPitch' : 'lookModernPitch')) + '</p>' +
      '<div class="btn-row"><button class="btn btn-primary" data-theme-pick="' + other + '">' + esc(t(other === 'manuscript' ? 'lookSwitchManuscript' : 'lookSwitchModern')) + '</button>' +
      '<button class="btn btn-ghost" id="look-dismiss">' + esc(t('lookLater')) + '</button></div></div></div>';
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

  /* ---------- listen, share and sources (dictionary entries, thinkers, debates) ---------- */
  var canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function toolButtons() {
    return (canSpeak ? '<button class="btn btn-ghost" id="listen" aria-pressed="false">🔊 ' + esc(t('listen')) + '</button>' : '') +
      '<button class="btn btn-ghost" id="share-link">' + esc(t('shareLink')) + '</button>';
  }
  function plain(s) { return String(s || '').replace(/\*\*?|_/g, '').replace(/\s+/g, ' ').trim(); }
  function stopSpeaking() { if (canSpeak) window.speechSynthesis.cancel(); }
  function speak(parts, btn) {
    var synth = window.speechSynthesis, zh = lang() === 'zh';
    if (synth.speaking) { synth.cancel(); return; }
    var voices = synth.getVoices(), want = zh ? /^zh(-|_)?(CN|Hans)?/i : /^en(-|_)?(GB)?/i;
    var voice = voices.filter(function (v) { return want.test(v.lang); }).sort(function (a, b) { return (b.lang.indexOf(zh ? 'CN' : 'GB') >= 0) - (a.lang.indexOf(zh ? 'CN' : 'GB') >= 0); })[0];
    var left = parts.filter(Boolean).length;
    function setOn(on) { if (!btn) return; btn.setAttribute('aria-pressed', on); btn.innerHTML = (on ? '■ ' + esc(t('stopListening')) : '🔊 ' + esc(t('listen'))); }
    parts.filter(Boolean).forEach(function (txt) {
      var u = new SpeechSynthesisUtterance(plain(txt));
      u.lang = zh ? 'zh-CN' : 'en-GB'; if (voice) u.voice = voice; u.rate = zh ? 0.95 : 1;
      u.onend = u.onerror = function () { if (--left <= 0) setOn(false); };
      synth.speak(u);
    });
    setOn(true);
  }
  function bindTools(title, parts) {
    var lb = $('#listen');
    if (lb) lb.addEventListener('click', function () { speak(parts(), lb); });
    $('#share-link').addEventListener('click', function () {
      var url = location.href;
      if (navigator.share) { navigator.share({ title: title + ' · Encyclopaedia Moralis', url: url }).catch(function () {}); return; }
      var done = function () { toast(t('linkCopied')); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt(t('copyThisLink'), url); });
      else window.prompt(t('copyThisLink'), url);
    });
  }
  // "Where this comes from": free original texts by the thinkers behind an idea, and trusted references to check it in.
  function sourcesCard(nameEn, nameZh, thinkers, withReads, cat) {
    var q = encodeURIComponent(nameEn.replace(/\s*\(.*?\)\s*/g, ' ').trim());
    var texts = withReads ? EM.reads.filter(function (r) { return r.k !== 'guide' && readAuthors(r).some(function (a) { return thinkers.indexOf(a) >= 0; }); })
      .map(function (r, i) { return [r, (r.c === cat ? 0 : 1), i]; }).sort(function (x, y) { return (x[1] - y[1]) || (x[2] - y[2]); }).map(function (x) { return x[0]; }).slice(0, 3) : [];
    var refs = [
      ['https://plato.stanford.edu/search/searcher.py?query=' + q, t('srcSep')],
      ['https://iep.utm.edu/?s=' + q, t('srcIep')],
      lang() === 'zh' && nameZh ? ['https://zh.wikipedia.org/w/index.php?search=' + encodeURIComponent(nameZh.replace(/（.*?）/g, '').trim()), t('srcWikiZh')] : ['https://en.wikipedia.org/w/index.php?search=' + q, t('srcWiki')]
    ];
    return '<section class="card sources"><h2>' + esc(t('whereFrom')) + '</h2>' +
      (texts.length ? '<p class="small muted">' + esc(t('srcOriginals')) + '</p><ul class="plain">' + texts.map(function (r) {
        return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(L(r.t)) + '</a> <span class="muted small">' + esc(readAuthors(r).map(function (a) { return phil(a) ? L(phil(a).n) : ''; }).filter(Boolean).join(', ')) + '</span></li>';
      }).join('') + '</ul>' : '') +
      '<p class="small muted">' + esc(t('srcCheck')) + '</p><div class="chips">' + refs.map(function (r) { return '<a class="chip" href="' + r[0] + '" target="_blank" rel="noopener">' + esc(r[1]) + ' ↗</a>'; }).join('') + '</div></section>';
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
      toolButtons() +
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
      sourcesCard(c.n[0], c.n[1], c.p || [], true, c.c) +
      '</div>' + pagerFor(id) + '</article>';
    $('#bm').addEventListener('click', function () {
      var on = Store.toggleBookmark(id);
      this.innerHTML = on ? '★ ' + esc(t('bookmarked')) : '☆ ' + esc(t('bookmark'));
      toast(t(on ? 'bookmarkAdded' : 'bookmarkRemoved'));
    });
    bindTools(L(c.n), function () { return [L(c.n), L(c.d), c.ex ? t('example') + '. ' + L(c.ex) : '']; });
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

  /* --- Your Philosophy: the person's own notes, mind maps and quote cards, kept on this device --- */
  var mineQ = '', mineBook = '';
  function linkName(v) {
    if (!v) return '';
    if (v.indexOf('p:') === 0) { var p = phil(v.slice(2)); return p ? L(p.n) : ''; }
    if (v.indexOf('n:') === 0) { var n = Store.item('ideas', v.slice(2)); return n ? (n.title || snippet(n.text, 40)) : ''; }
    var c = concept(v); return c ? L(c.n) : '';
  }
  function linkHref(v) {
    if (v.indexOf('p:') === 0) return '#/philosopher/' + v.slice(2);
    if (v.indexOf('n:') === 0) return '#/mine/' + v.slice(2);
    return '#/concept/' + v;
  }
  function linkChip(v) {
    var n = linkName(v);
    if (!n) return '';
    var cls = v.indexOf('p:') === 0 ? 'chip chip-phil' : v.indexOf('n:') === 0 ? 'chip chip-note' : 'chip';
    return '<a class="' + cls + '" href="' + linkHref(v) + '">' + esc(n) + '</a>';
  }
  // Search box that suggests thinkers, dictionary ideas and (optionally) the person's own notes.
  function linkSearch(input, box, exclude, onPick, withNotes) {
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      if (q.length < 2) { box.innerHTML = ''; return; }
      var cands = [];
      if (withNotes) Store.items('ideas').forEach(function (n) { cands.push(['n:' + n.id, [n.title || snippet(n.text, 40), '']]); });
      Object.keys(EM.philosophers).forEach(function (id) { cands.push(['p:' + id, EM.philosophers[id].n]); });
      EM.concepts.forEach(function (c) { cands.push([c.id, c.n]); });
      var found = cands.map(function (x, i) {
        var name = (x[1][0] + ' ' + x[1][1]).toLowerCase(), at = name.indexOf(q);
        if (at < 0 || exclude().indexOf(x[0]) >= 0) return null;
        return { v: x[0], score: (at === 0 || name[at - 1] === ' ' ? 0 : 100000) + i };
      }).filter(Boolean).sort(function (a, b) { return a.score - b.score; }).slice(0, 10).map(function (x) { return x.v; });
      box.innerHTML = found.map(function (v) {
        var kind = v.indexOf('n:') === 0 ? '✒ ' : v.indexOf('p:') === 0 ? '👤 ' : '';
        return '<button type="button" class="chip" data-add="' + esc(v) + '">+ ' + kind + esc(linkName(v)) + '</button>';
      }).join('');
      $all('[data-add]', box).forEach(function (b) {
        b.addEventListener('click', function () { input.value = ''; box.innerHTML = ''; onPick(b.dataset.add); });
      });
    });
  }
  function mineTabs(active) {
    var tabs = [['notes', '#/mine', 'mineNotes', Store.items('ideas').length], ['maps', '#/mine/maps', 'mineMaps', Store.items('maps').length],
      ['quotes', '#/mine/quotes', 'mineQuotes', Store.items('quotes').length]];
    return '<h1>' + esc(t('navMine')) + '</h1><p class="muted">' + esc(t('mineIntro')) + '</p>' +
      '<nav class="seg mine-tabs">' + tabs.map(function (x) {
        return '<a href="' + x[1] + '" class="seg-btn' + (x[0] === active ? ' on' : '') + '">' + esc(t(x[2])) + (x[3] ? ' <span class="count">' + x[3] + '</span>' : '') + '</a>';
      }).join('') + '</nav>';
  }
  function download(name, blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function viewMine(arg) {
    arg = arg || '';
    if (arg === 'maps') return mapList();
    if (arg.indexOf('map/') === 0) return mapEditor(arg.slice(4));
    if (arg === 'quotes') return quoteList();
    if (arg.indexOf('quote/') === 0) return quoteMaker(arg.slice(6));
    if (arg === 'new' || /\/edit$/.test(arg)) return noteEditor(arg === 'new' ? null : Store.item('ideas', arg.replace(/\/edit$/, '')));
    if (arg) return noteRead(Store.item('ideas', arg));
    noteList();
  }

  /* notes */
  function noteList() {
    setTitle(t('navMine'));
    var list = Store.items('ideas').slice().sort(function (a, b) { return b.updated - a.updated; });
    var books = [];
    list.forEach(function (x) { if (x.book && books.indexOf(x.book) < 0) books.push(x.book); });
    books.sort();
    if (mineBook && books.indexOf(mineBook) < 0) mineBook = '';
    view.innerHTML = '<section class="mine">' + mineTabs('notes') +
      '<div class="btn-row"><a class="btn btn-primary" href="#/mine/new">✒ ' + esc(t('mineNew')) + '</a>' +
      (list.length ? '<button class="btn btn-ghost" id="mine-dl">⇩ ' + esc(t('mineDownload')) + '</button>' : '') + '</div>' +
      (list.length ? '<input type="search" id="mq" class="wide-search" placeholder="' + esc(t('mineSearch')) + '" value="' + esc(mineQ) + '">' : '') +
      (books.length ? '<div class="seg book-filter"><button data-book="" class="seg-btn' + (!mineBook ? ' on' : '') + '">' + esc(t('mineAllBooks')) + '</button>' +
        books.map(function (b) { return '<button data-book="' + esc(b) + '" class="seg-btn' + (mineBook === b ? ' on' : '') + '">📁 ' + esc(b) + '</button>'; }).join('') + '</div>' : '') +
      '<div id="mlist"></div></section>';
    function draw() {
      var q = mineQ.trim().toLowerCase();
      var shown = list.filter(function (x) {
        if (mineBook && x.book !== mineBook) return false;
        return !q || (x.title + ' ' + x.text + ' ' + (x.book || '') + ' ' + (x.links || []).map(linkName).join(' ')).toLowerCase().indexOf(q) >= 0;
      });
      $('#mlist').innerHTML = !list.length ? '<p class="empty">' + esc(t('mineEmpty')) + '</p>' :
        '<p class="small muted">' + esc(t('mineCount', { n: shown.length })) + '</p><div class="grid mine-grid">' + shown.map(function (x) {
          return '<a class="card idea-card" href="#/mine/' + x.id + '">' + (x.book ? '<div class="eyebrow">📁 ' + esc(x.book) + '</div>' : '') +
            '<h3>' + esc(x.title || snippet(x.text, 60)) + '</h3>' +
            '<div class="small muted">' + esc(fmtDate(x.updated)) + '</div>' +
            (x.title && x.text ? '<p>' + esc(snippet(x.text, 180)) + '</p>' : '') +
            ((x.links || []).length ? '<div class="small idea-links">' + x.links.map(linkName).filter(Boolean).map(esc).join(' · ') + '</div>' : '') + '</a>';
        }).join('') + '</div>';
    }
    draw();
    var mq = $('#mq');
    if (mq) mq.addEventListener('input', function () { mineQ = mq.value; draw(); });
    $all('[data-book]').forEach(function (b) { b.addEventListener('click', function () { mineBook = b.dataset.book; noteList(); }); });
    var dl = $('#mine-dl');
    if (dl) dl.addEventListener('click', function () {
      var txt = t('navMine') + ' · ' + Store.current().name + '\n' + new Date().toISOString().slice(0, 10) + '\n\n' +
        list.map(function (x) {
          return '==== ' + (x.title || '') + ' ====\n' + (x.book ? t('mineBook') + ': ' + x.book + '\n' : '') +
            t('mineWritten') + ': ' + fmtDate(x.created) + ' · ' + t('mineUpdated') + ': ' + fmtDate(x.updated) + '\n' +
            ((x.links || []).length ? t('mineLinks') + ': ' + x.links.map(linkName).filter(Boolean).join(', ') + '\n' : '') + '\n' + x.text + '\n';
        }).join('\n');
      download('my-philosophy-' + new Date().toISOString().slice(0, 10) + '.txt', new Blob([txt], { type: 'text/plain;charset=utf-8' }));
    });
  }
  function noteRead(x) {
    if (!x) { location.replace('#/mine'); return; }
    setTitle(x.title || t('navMine'));
    // other notes and maps that point at this note
    var backlinks = Store.items('ideas').filter(function (o) { return o.id !== x.id && (o.links || []).indexOf('n:' + x.id) >= 0; });
    var inMaps = Store.items('maps').filter(function (m) { return m.nodes.some(function (n) { return n.link === 'n:' + x.id; }); });
    view.innerHTML = '<article class="card idea-page">' +
      '<div class="eyebrow"><a href="#/mine">' + esc(t('navMine')) + '</a>' + (x.book ? ' · 📁 ' + esc(x.book) : '') + '</div>' +
      '<h1>' + esc(x.title || '…') + '</h1>' +
      '<p class="small muted">' + esc(t('mineWritten')) + ' ' + esc(fmtDate(x.created)) + (x.updated - x.created > 60000 ? ' · ' + esc(t('mineUpdated')) + ' ' + esc(fmtDate(x.updated)) : '') + '</p>' +
      ornament() +
      '<div class="idea-text dropcap">' + x.text.split(/\n\s*\n/).map(function (para) { return '<p>' + esc(para).replace(/\n/g, '<br>') + '</p>'; }).join('') + '</div>' +
      ((x.links || []).length ? '<div class="eyebrow">' + esc(t('mineLinks')) + '</div><div class="idea-related">' + x.links.map(linkChip).join('') + '</div>' : '') +
      (backlinks.length || inMaps.length ? '<div class="eyebrow">' + esc(t('mineLinkedFrom')) + '</div><div class="idea-related">' +
        backlinks.map(function (o) { return linkChip('n:' + o.id); }).join('') +
        inMaps.map(function (m) { return '<a class="chip chip-note" href="#/mine/map/' + m.id + '">🌳 ' + esc(m.title) + '</a>'; }).join('') + '</div>' : '') +
      '<div class="btn-row"><a class="btn btn-primary" href="#/mine/' + x.id + '/edit">✒ ' + esc(t('mineEdit')) + '</a>' +
      '<a class="btn btn-ghost" href="#/mine/quote/new?n=' + x.id + '">❝ ' + esc(t('mineMakeQuote')) + '</a>' +
      '<button class="btn btn-bad" id="idea-del">' + esc(t('mineDelete')) + '</button></div></article>';
    $('#idea-del').addEventListener('click', function () {
      askConfirm(t('mineDeleteQ'), function () { Store.deleteItem('ideas', x.id); location.replace('#/mine'); });
    });
  }
  function noteEditor(x) {
    var draft = x ? JSON.parse(JSON.stringify(x)) : { title: '', text: '', book: mineBook, links: [] };
    draft.links = draft.links || [];
    var books = [];
    Store.items('ideas').forEach(function (n) { if (n.book && books.indexOf(n.book) < 0) books.push(n.book); });
    setTitle(x ? t('mineEdit') : t('mineNew'));
    view.innerHTML = '<section class="card idea-editor">' +
      '<div class="eyebrow"><a href="#/mine">' + esc(t('navMine')) + '</a></div>' +
      '<h1>' + esc(x ? t('mineEdit') : t('mineNew')) + '</h1>' +
      '<label for="it">' + esc(t('mineTitle')) + '</label>' +
      '<input id="it" type="text" maxlength="200" placeholder="' + esc(t('mineTitlePh')) + '" value="' + esc(draft.title) + '">' +
      '<label for="ib">' + esc(t('mineBook')) + '</label>' +
      '<input id="ib" type="text" maxlength="60" list="ibooks" placeholder="' + esc(t('mineBookPh')) + '" value="' + esc(draft.book || '') + '">' +
      '<datalist id="ibooks">' + books.map(function (b) { return '<option value="' + esc(b) + '">'; }).join('') + '</datalist>' +
      '<label for="ix">' + esc(t('mineText')) + '</label>' +
      '<textarea id="ix" rows="12" placeholder="' + esc(t('mineTextPh')) + '">' + esc(draft.text) + '</textarea>' +
      '<label for="il">' + esc(t('mineLinks')) + '</label>' +
      '<div id="ichips" class="idea-related"></div>' +
      '<input id="il" type="search" autocomplete="off" placeholder="' + esc(t('mineLinksPh')) + '">' +
      '<div id="isugg" class="idea-sugg"></div>' +
      '<div class="btn-row"><button class="btn btn-primary" id="isave">' + esc(t('mineSave')) + '</button>' +
      '<a class="btn btn-ghost" href="' + (x ? '#/mine/' + x.id : '#/mine') + '">' + esc(t('cancel')) + '</a></div></section>';
    function chips() {
      $('#ichips').innerHTML = draft.links.map(function (v, i) {
        return '<span class="chip idea-chip">' + esc(linkName(v)) + ' <button type="button" aria-label="×" data-rm="' + i + '">×</button></span>';
      }).join('');
      $all('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { draft.links.splice(+b.dataset.rm, 1); chips(); }); });
    }
    chips();
    linkSearch($('#il'), $('#isugg'), function () { return draft.links.concat(x ? ['n:' + x.id] : []); },
      function (v) { draft.links.push(v); chips(); $('#il').focus(); }, true);
    $('#isave').addEventListener('click', function () {
      draft.title = $('#it').value.trim().slice(0, 200); draft.text = $('#ix').value.slice(0, 50000);
      draft.book = $('#ib').value.trim().slice(0, 60);
      if (!draft.title && !draft.text.trim()) { toast(t('mineNeedText')); return; }
      var saved = Store.saveItem('ideas', draft);
      toast(t('mineSaved'));
      location.replace('#/mine/' + saved.id);
    });
    if (!x) $('#it').focus();
  }

  /* mind maps: a tree of short ideas, growing from one central question */
  function mapList() {
    setTitle(t('mineMaps'));
    var list = Store.items('maps').slice().sort(function (a, b) { return b.updated - a.updated; });
    view.innerHTML = '<section class="mine">' + mineTabs('maps') +
      '<div class="btn-row"><button class="btn btn-primary" id="map-new">🌳 ' + esc(t('mapNew')) + '</button></div>' +
      (list.length ? '<div class="grid mine-grid">' + list.map(function (m) {
        return '<a class="card idea-card" href="#/mine/map/' + m.id + '"><h3>🌳 ' + esc(m.title) + '</h3>' +
          '<div class="small muted">' + esc(t('mapCount', { n: m.nodes.length })) + ' · ' + esc(fmtDate(m.updated)) + '</div>' +
          '<p>' + esc(snippet(m.nodes.filter(function (n) { return n.parent === m.nodes[0].id; }).map(function (n) { return n.text; }).join(' · '), 160)) + '</p></a>';
      }).join('') + '</div>' : '<p class="empty">' + esc(t('mapEmpty')) + '</p>') + '</section>';
    $('#map-new').addEventListener('click', function () {
      var title = t('mapUntitled');
      var m = Store.saveItem('maps', { title: title, nodes: [{ id: 'r', text: title, parent: null, link: null }] });
      location.hash = '#/mine/map/' + m.id;
    });
  }
  // branch colours: bright for the modern look, inks and earth pigments for the manuscript
  function mapColors() {
    return isManuscript() ? ['#8b2a14', '#2f4f7a', '#4f6b2a', '#9a6b1f', '#5b2a5e', '#2a6b5e', '#7a4a1e', '#3a3a3a']
      : ['#e5534b', '#4aa3df', '#3fb950', '#d4a72c', '#a371f7', '#2bb3a3', '#f0883e', '#8b949e'];
  }
  function mapLayout(m) {
    var MAP_COLORS = mapColors();
    var kids = {};
    m.nodes.forEach(function (n) { if (n.parent) (kids[n.parent] = kids[n.parent] || []).push(n); });
    var pos = {}, row = 0, maxDepth = 0;
    (function place(n, depth, branch) {
      var ch = kids[n.id] || [];
      var b = depth === 1 ? MAP_COLORS[(m.nodes.filter(function (x) { return x.parent === n.parent; }).indexOf(n)) % MAP_COLORS.length] : branch;
      if (!ch.length) { pos[n.id] = { x: depth, y: row++, color: b }; }
      else {
        ch.forEach(function (c) { place(c, depth + 1, b); });
        pos[n.id] = { x: depth, y: (pos[ch[0].id].y + pos[ch[ch.length - 1].id].y) / 2, color: b };
      }
      if (depth > maxDepth) maxDepth = depth;
    })(m.nodes[0], 0, null);
    return { pos: pos, rows: Math.max(row, 1), cols: maxDepth + 1, kids: kids };
  }
  function mapEditor(id) {
    var m = Store.item('maps', id);
    if (!m) { location.replace('#/mine/maps'); return; }
    var sel = m.nodes[0].id;
    var NW = 172, NH = 66, CX = 220, RY = 84, PAD = 24;
    setTitle(m.title);
    view.innerHTML = '<section class="mine map-page">' +
      '<div class="eyebrow"><a href="#/mine/maps">' + esc(t('navMine')) + ' · ' + esc(t('mineMaps')) + '</a></div>' +
      '<input id="map-title" class="map-title" type="text" maxlength="120" value="' + esc(m.title) + '" aria-label="' + esc(t('mapTitle')) + '">' +
      '<p class="small muted">' + esc(t('mapHelp')) + '</p>' +
      '<div class="map-tools card" id="map-tools"></div>' +
      '<div class="map-scroll card"><div class="map-canvas" id="map-canvas"></div></div>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="map-png">⇩ ' + esc(t('mapDownload')) + '</button>' +
      '<button class="btn btn-bad" id="map-del">' + esc(t('mapDelete')) + '</button></div></section>';
    function node(nid) { return m.nodes.filter(function (n) { return n.id === nid; })[0]; }
    function persist() { Store.saveItem('maps', m); }
    function draw() {
      var lay = mapLayout(m), pos = lay.pos;
      var W = lay.cols * CX + NW - CX + PAD * 2 + 10, H = lay.rows * RY + PAD * 2;
      function px(p) { return PAD + p.x * CX; }
      function py(p) { return PAD + p.y * RY + (RY - NH) / 2; }
      var svg = '<svg class="map-edges" width="' + W + '" height="' + H + '" aria-hidden="true">' + m.nodes.map(function (n) {
        if (!n.parent) return '';
        var a = pos[n.parent], b = pos[n.id];
        var x1 = px(a) + NW, y1 = py(a) + NH / 2, x2 = px(b), y2 = py(b) + NH / 2, mx = (x1 + x2) / 2;
        return '<path d="M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke="' + b.color + '"/>';
      }).join('') + '</svg>';
      $('#map-canvas').style.width = W + 'px';
      $('#map-canvas').style.height = H + 'px';
      $('#map-canvas').innerHTML = svg + m.nodes.map(function (n) {
        var p = pos[n.id];
        return '<button type="button" class="map-node' + (n.parent ? '' : ' root') + (n.id === sel ? ' sel' : '') + '" data-node="' + n.id + '" style="left:' + px(p) + 'px;top:' + py(p) + 'px;width:' + NW + 'px;height:' + NH + 'px;--branch:' + (p.color || 'var(--accent)') + '">' +
          '<span>' + esc(n.text || '…') + '</span>' + (n.link && linkName(n.link) ? '<i class="map-link-mark">' + (n.link.indexOf('p:') === 0 ? '👤' : n.link.indexOf('n:') === 0 ? '✒' : '📖') + '</i>' : '') + '</button>';
      }).join('');
      $all('[data-node]').forEach(function (b) {
        b.addEventListener('click', function () { sel = b.dataset.node; draw(); tools(); });
        b.addEventListener('dblclick', function () { sel = b.dataset.node; tools(); $('#mt-text').focus(); });
      });
    }
    function tools() {
      var n = node(sel);
      var isRoot = !n.parent;
      $('#map-tools').innerHTML =
        '<label for="mt-text" class="small">' + esc(t('mapSelected')) + '</label>' +
        '<input id="mt-text" type="text" maxlength="140" value="' + esc(n.text) + '">' +
        '<div class="btn-row">' +
        '<button class="btn btn-primary" id="mt-child">＋ ' + esc(t('mapAddBranch')) + '</button>' +
        (isRoot ? '' : '<button class="btn btn-ghost" id="mt-sib">＋ ' + esc(t('mapAddSibling')) + '</button>') +
        (isRoot ? '' : '<button class="btn btn-ghost" id="mt-del">✕ ' + esc(t('mapDeleteNode')) + '</button>') + '</div>' +
        '<div class="map-linkrow">' + (n.link && linkName(n.link) ? '<span class="small">' + esc(t('mapLinkedTo')) + '</span> ' + linkChip(n.link) +
          ' <button class="btn btn-ghost btn-sm" id="mt-unlink">' + esc(t('mapUnlink')) + '</button>' :
          '<input id="mt-link" type="search" autocomplete="off" placeholder="' + esc(t('mapLinkPh')) + '"><div id="mt-sugg" class="idea-sugg"></div>') + '</div>';
      $('#mt-text').addEventListener('input', function (e) {
        n.text = e.target.value.slice(0, 140);
        if (isRoot && !$('#map-title').dataset.touched) { m.title = n.text || t('mapUntitled'); $('#map-title').value = m.title; }
        persist(); var el = $('[data-node="' + n.id + '"] span'); if (el) el.textContent = n.text || '…';
      });
      function add(parent) {
        var nn = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: '', parent: parent, link: null };
        m.nodes.push(nn); sel = nn.id; persist(); draw(); tools();
        $('#mt-text').focus();
        var el = $('[data-node="' + nn.id + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      $('#mt-child').addEventListener('click', function () { add(n.id); });
      if (!isRoot) {
        $('#mt-sib').addEventListener('click', function () { add(n.parent); });
        $('#mt-del').addEventListener('click', function () {
          var gone = [n.id], grew = true;
          while (grew) { grew = false; m.nodes.forEach(function (x) { if (gone.indexOf(x.parent) >= 0 && gone.indexOf(x.id) < 0) { gone.push(x.id); grew = true; } }); }
          function doIt() { m.nodes = m.nodes.filter(function (x) { return gone.indexOf(x.id) < 0; }); sel = n.parent; persist(); draw(); tools(); }
          if (gone.length > 1) askConfirm(t('mapDeleteQ', { n: gone.length }), doIt); else doIt();
        });
      }
      if ($('#mt-unlink')) $('#mt-unlink').addEventListener('click', function () { n.link = null; persist(); draw(); tools(); });
      if ($('#mt-link')) linkSearch($('#mt-link'), $('#mt-sugg'), function () { return []; }, function (v) {
        n.link = v; if (!n.text) n.text = linkName(v).slice(0, 140); persist(); draw(); tools();
      }, true);
    }
    $('#map-title').addEventListener('input', function (e) { e.target.dataset.touched = '1'; m.title = e.target.value.slice(0, 120) || t('mapUntitled'); persist(); });
    $('#map-del').addEventListener('click', function () { askConfirm(t('mapDeleteMapQ'), function () { Store.deleteItem('maps', m.id); location.replace('#/mine/maps'); }); });
    $('#map-png').addEventListener('click', function () { mapPNG(m); });
    draw(); tools();
  }
  // Draw the whole map onto a canvas and save it as a picture.
  function mapPNG(m) {
    var lay = mapLayout(m), pos = lay.pos, NW = 172, NH = 66, CX = 220, RY = 84, PAD = 30, S = 2;
    var W = lay.cols * CX + NW - CX + PAD * 2, H = lay.rows * RY + PAD * 2 + 50;
    var cs = getComputedStyle(document.body);
    var cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    var g = cv.getContext('2d'); g.scale(S, S);
    g.fillStyle = cs.getPropertyValue('--bg').trim() || '#fff'; g.fillRect(0, 0, W, H);
    var font = cs.getPropertyValue('--font-body').trim() || 'serif';
    g.fillStyle = cs.getPropertyValue('--heading').trim() || '#000'; g.font = '600 20px ' + font; g.fillText(m.title, PAD, PAD + 8);
    g.translate(0, 40);
    function px(p) { return PAD + p.x * CX; }
    function py(p) { return PAD + p.y * RY + (RY - NH) / 2; }
    g.lineWidth = 2.5;
    m.nodes.forEach(function (n) {
      if (!n.parent) return;
      var a = pos[n.parent], b = pos[n.id], x1 = px(a) + NW, y1 = py(a) + NH / 2, x2 = px(b), y2 = py(b) + NH / 2, mx = (x1 + x2) / 2;
      g.strokeStyle = b.color; g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(mx, y1, mx, y2, x2, y2); g.stroke();
    });
    m.nodes.forEach(function (n) {
      var p = pos[n.id], x = px(p), y = py(p);
      g.fillStyle = cs.getPropertyValue('--surface').trim() || '#fff';
      g.strokeStyle = p.color || cs.getPropertyValue('--accent').trim();
      g.lineWidth = n.parent ? 2 : 3;
      g.beginPath(); if (g.roundRect) g.roundRect(x, y, NW, NH, 10); else g.rect(x, y, NW, NH); g.fill(); g.stroke();
      g.fillStyle = cs.getPropertyValue('--text').trim() || '#000';
      g.font = (n.parent ? '' : '600 ') + '14px ' + font; g.textAlign = 'center';
      var lines = wrapText(g, n.text || '…', NW - 16).slice(0, 3);
      lines.forEach(function (ln, i) { g.fillText(ln, x + NW / 2, y + NH / 2 + (i - (lines.length - 1) / 2) * 17 + 5); });
      g.textAlign = 'left';
    });
    cv.toBlob(function (b) { download((m.title || 'mind-map').replace(/[^\w\u4e00-\u9fff -]+/g, '').slice(0, 40) + '.png', b); });
  }
  function wrapText(g, text, maxW) {
    var out = [], cjk = /[\u3000-\u9fff\uff00-\uffef]/.test(text);
    var tokens = cjk ? Array.from(text) : text.split(/(\s+)/);
    var line = '';
    tokens.forEach(function (tk) {
      if (tk === '\n') { out.push(line); line = ''; return; }
      var test = line + tk;
      if (g.measureText(test).width > maxW && line.trim()) { out.push(line.trim()); line = tk.trim() ? tk : ''; }
      else line = test;
    });
    if (line.trim()) out.push(line.trim());
    // a single word wider than the box is broken by letters
    return out.reduce(function (acc, l) {
      if (g.measureText(l).width <= maxW) { acc.push(l); return acc; }
      var cur = '';
      Array.from(l).forEach(function (ch) { if (g.measureText(cur + ch).width > maxW && cur) { acc.push(cur); cur = ch; } else cur += ch; });
      if (cur) acc.push(cur);
      return acc;
    }, []);
  }

  /* quote cards: the person's own words or a philosopher's, framed with an old-style border */
  var QUOTE_BORDERS = ['illuminated', 'vine', 'gothic', 'laurel', 'knot', 'simple'];
  var QUOTE_PAPERS = ['parchment', 'ivory', 'night'];
  var QUOTE_FONTS = ['print', 'hand', 'black', 'modern'];
  function allQuotes() {
    var out = [];
    EM.concepts.forEach(function (c) {
      if (c.q && c.q.en) out.push({ text: lang() === 'zh' ? c.q.zh || c.q.en : c.q.en, who: c.q.by && phil(c.q.by) ? L(phil(c.q.by).n) : (c.q.who ? L(c.q.who) : ''), work: c.q.w ? L(c.q.w) : '' });
    });
    return out;
  }
  function quoteList() {
    setTitle(t('mineQuotes'));
    var list = Store.items('quotes').slice().sort(function (a, b) { return b.updated - a.updated; });
    view.innerHTML = '<section class="mine">' + mineTabs('quotes') +
      '<div class="btn-row"><a class="btn btn-primary" href="#/mine/quote/new">❝ ' + esc(t('quoteNew')) + '</a></div>' +
      (list.length ? '<div class="grid quote-grid">' + list.map(function (q) {
        return '<a class="quote-thumb" href="#/mine/quote/' + q.id + '"><canvas data-q="' + q.id + '" width="324" height="405"></canvas></a>';
      }).join('') + '</div>' : '<p class="empty">' + esc(t('quoteEmpty')) + '</p>') + '</section>';
    quoteFontsReady().then(function () {
      $all('[data-q]').forEach(function (cv) { var q = Store.item('quotes', cv.dataset.q); if (q) drawQuote(cv, q); });
    });
  }
  function quoteFontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all(['IM Fell English', 'IM Fell English SC', 'UnifrakturMaguntia', 'Homemade Apple', 'Inter', 'Noto Serif SC', 'Ma Shan Zheng'].map(function (f) {
      return document.fonts.load('40px "' + f + '"').catch(function () {});
    })).catch(function () {});
  }
  function quoteMaker(arg) {
    var id = arg, qs = location.hash.split('?')[1] || '';   // the router drops the query, so read it here
    var existing = id !== 'new' ? Store.item('quotes', id) : null;
    if (id !== 'new' && !existing) { location.replace('#/mine/quotes'); return; }
    var fromNote = /(?:^|&)n=([\w]+)/.exec(qs);
    var note = fromNote && Store.item('ideas', fromNote[1]);
    var q = existing ? JSON.parse(JSON.stringify(existing)) : {
      text: note ? snippet(note.text || note.title, 400) : '', who: note ? Store.current().name : Store.current().name, work: '',
      border: isManuscript() ? 'illuminated' : 'laurel', paper: isManuscript() ? 'parchment' : 'night', font: isManuscript() ? 'print' : 'modern'
    };
    var famous = allQuotes();
    setTitle(t('quoteNew'));
    function opts(list, cur, prefix) {
      return list.map(function (v) { return '<button type="button" data-' + prefix + '="' + v + '" class="seg-btn' + (cur === v ? ' on' : '') + '">' + esc(t(prefix + '_' + v)) + '</button>'; }).join('');
    }
    view.innerHTML = '<section class="mine quote-maker">' +
      '<div class="eyebrow"><a href="#/mine/quotes">' + esc(t('navMine')) + ' · ' + esc(t('mineQuotes')) + '</a></div>' +
      '<h1>' + esc(t('quoteNew')) + '</h1>' +
      '<div class="quote-layout"><div class="quote-preview card"><canvas id="qcv" width="1080" height="1350"></canvas></div>' +
      '<div class="quote-form card">' +
      '<label for="qpick">' + esc(t('quotePick')) + '</label>' +
      '<input id="qpick" type="search" autocomplete="off" placeholder="' + esc(t('quotePickPh')) + '"><div id="qsugg" class="quote-sugg"></div>' +
      '<label for="qtext">' + esc(t('quoteText')) + '</label>' +
      '<textarea id="qtext" rows="5" maxlength="600">' + esc(q.text) + '</textarea>' +
      '<label for="qwho">' + esc(t('quoteWho')) + '</label><input id="qwho" type="text" maxlength="80" value="' + esc(q.who) + '">' +
      '<label for="qwork">' + esc(t('quoteWork')) + '</label><input id="qwork" type="text" maxlength="120" value="' + esc(q.work || '') + '">' +
      '<label>' + esc(t('quoteBorder')) + '</label><div class="seg wrap">' + opts(QUOTE_BORDERS, q.border, 'border') + '</div>' +
      '<label>' + esc(t('quotePaper')) + '</label><div class="seg wrap">' + opts(QUOTE_PAPERS, q.paper, 'paper') + '</div>' +
      '<label>' + esc(t('quoteFont')) + '</label><div class="seg wrap">' + opts(QUOTE_FONTS, q.font, 'font') + '</div>' +
      '<div class="btn-row"><button class="btn btn-primary" id="qsave">' + esc(t('quoteSave')) + '</button>' +
      '<button class="btn btn-ghost" id="qdl">⇩ ' + esc(t('quoteDownload')) + '</button>' +
      (existing ? '<button class="btn btn-bad" id="qdel">' + esc(t('mineDelete')) + '</button>' : '') + '</div>' +
      '</div></div></section>';
    var cv = $('#qcv');
    function redraw() { drawQuote(cv, q); }
    quoteFontsReady().then(redraw);
    redraw();
    ['qtext', 'qwho', 'qwork'].forEach(function (fid) {
      $('#' + fid).addEventListener('input', function (e) { q[{ qtext: 'text', qwho: 'who', qwork: 'work' }[fid]] = e.target.value; redraw(); });
    });
    ['border', 'paper', 'font'].forEach(function (k) {
      $all('[data-' + k + ']').forEach(function (b) {
        b.addEventListener('click', function () {
          q[k] = b.dataset[k];
          $all('[data-' + k + ']').forEach(function (x) { x.classList.toggle('on', x === b); });
          redraw();
        });
      });
    });
    var pick = $('#qpick');
    pick.addEventListener('input', function () {
      var s = pick.value.trim().toLowerCase();
      var found = s.length < 2 ? [] : famous.filter(function (f) { return (f.text + ' ' + f.who + ' ' + f.work).toLowerCase().indexOf(s) >= 0; }).slice(0, 6);
      $('#qsugg').innerHTML = found.map(function (f, i) { return '<button type="button" data-fq="' + i + '"><span>“' + esc(snippet(f.text, 110)) + '”</span><em>' + esc(f.who) + '</em></button>'; }).join('');
      $all('[data-fq]').forEach(function (b) {
        b.addEventListener('click', function () {
          var f = found[+b.dataset.fq];
          q.text = f.text; q.who = f.who; q.work = f.work;
          $('#qtext').value = q.text; $('#qwho').value = q.who; $('#qwork').value = q.work;
          pick.value = ''; $('#qsugg').innerHTML = ''; redraw();
        });
      });
    });
    $('#qsave').addEventListener('click', function () {
      if (!q.text.trim()) { toast(t('mineNeedText')); return; }
      var saved = Store.saveItem('quotes', q);
      toast(t('mineSaved'));
      if (!existing) location.replace('#/mine/quote/' + saved.id);
    });
    $('#qdl').addEventListener('click', function () {
      cv.toBlob(function (b) { download('quote-' + new Date().toISOString().slice(0, 10) + '.png', b); });
    });
    if (existing) $('#qdel').addEventListener('click', function () {
      askConfirm(t('mineDeleteQ'), function () { Store.deleteItem('quotes', existing.id); location.replace('#/mine/quotes'); });
    });
  }
  // Everything is drawn in a 1080 × 1350 frame and scaled to the canvas, so thumbnails match the full picture.
  function drawQuote(cv, q) {
    var g = cv.getContext('2d'), W = 1080, H = 1350;
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    var P = {
      parchment: { bg1: '#f7e9c6', bg2: '#dfc48c', ink: '#3b2413', accent: '#8b2a14', gold: '#a8812c', speck: 'rgba(120,80,30,.07)' },
      ivory: { bg1: '#fdfaf2', bg2: '#efe6d2', ink: '#25211c', accent: '#6f1d1b', gold: '#9a7b2f', speck: 'rgba(0,0,0,.035)' },
      night: { bg1: '#1d2030', bg2: '#0c0d14', ink: '#efe8d8', accent: '#c9a45a', gold: '#e0c27a', speck: 'rgba(255,255,255,.03)' }
    }[q.paper] || {};
    var grd = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 900);
    grd.addColorStop(0, P.bg1); grd.addColorStop(1, P.bg2);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // paper fibres: a fixed pseudo-random speckle so the picture is the same every time
    var seed = 7; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    g.fillStyle = P.speck;
    for (var i = 0; i < 900; i++) g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 2);
    drawBorder(g, q.border, W, H, P);
    var zh = /[\u3000-\u9fff]/.test(q.text);
    var fam = zh ? (q.font === 'hand' ? '"Ma Shan Zheng"' : '"Noto Serif SC"') :
      { print: '"IM Fell English"', hand: '"Homemade Apple"', black: '"IM Fell English"', modern: 'Inter' }[q.font] || 'serif';
    var top = q.border === 'gothic' ? 380 : 250, bottom = q.border === 'laurel' ? 1000 : 1060, maxW = 760;
    var text = String(q.text || '').trim() || '…';
    var size = 80, lines, lh, extra = 110 + (q.who ? 80 : 0) + (q.work ? 60 : 0);
    for (; size >= 24; size -= 2) {
      g.font = (q.font === 'modern' ? '500 ' : '') + size + 'px ' + fam;
      lines = wrapText(g, text, maxW);
      lh = size * (q.font === 'hand' && !zh ? 1.75 : 1.4);
      if (lines.length * lh <= bottom - top - extra) break;
    }
    var blockH = lines.length * lh, y0 = top + (bottom - top - extra - blockH) / 2 + 110;
    // opening mark
    g.fillStyle = P.accent; g.textAlign = 'center';
    g.font = (q.font === 'black' ? '150px "UnifrakturMaguntia"' : '150px ' + (zh ? '"Noto Serif SC"' : '"IM Fell English"'));
    g.fillText(zh ? '「' : '“', W / 2, y0 - 10);
    g.fillStyle = P.ink;
    g.font = (q.font === 'modern' ? '500 ' : '') + size + 'px ' + fam;
    lines.forEach(function (ln, i) { g.fillText(ln, W / 2, y0 + 40 + i * lh + size * .35); });
    var yA = y0 + 40 + blockH + 60;
    if (q.who) {
      g.fillStyle = P.accent;
      g.font = q.font === 'black' && !/[\u3000-\u9fff]/.test(q.who) ? '46px "UnifrakturMaguntia"' : (q.font === 'modern' ? '600 34px Inter' : (zh ? '36px "Noto Serif SC"' : 'italic 40px "IM Fell English"'));
      g.fillText('— ' + q.who, W / 2, yA);
    }
    if (q.work) {
      g.fillStyle = P.ink; g.globalAlpha = .75;
      g.font = (q.font === 'modern' ? '26px Inter' : (/[\u3000-\u9fff]/.test(q.work) ? '26px "Noto Serif SC"' : 'italic 28px "IM Fell English"'));
      wrapText(g, q.work, 700).slice(0, 2).forEach(function (ln, i) { g.fillText(ln, W / 2, yA + 48 + i * 34); });
      g.globalAlpha = 1;
    }
    g.textAlign = 'left';
  }
  function drawBorder(g, kind, W, H, P) {
    var m = 54;
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    function rect(o, lw, col) { g.lineWidth = lw; g.strokeStyle = col; g.strokeRect(m + o, m + o, W - 2 * (m + o), H - 2 * (m + o)); }
    function glyph(ch, x, y, size, col, rot) {
      g.save(); g.translate(x, y); g.rotate(rot || 0); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = size + 'px "IM Fell English", serif'; g.fillText(ch, 0, 0); g.restore();
    }
    function leaf(x, y, ang, len, col) {
      g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = col;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len / 2, -len / 3, len, 0); g.quadraticCurveTo(len / 2, len / 3, 0, 0); g.fill(); g.restore();
    }
    if (kind === 'illuminated') {
      rect(0, 7, P.accent); rect(16, 2, P.gold); rect(26, 1, P.accent);
      [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(function (c) {
        g.fillStyle = P.accent; g.fillRect(c[0] - 34, c[1] - 34, 68, 68);
        g.strokeStyle = P.gold; g.lineWidth = 3; g.strokeRect(c[0] - 28, c[1] - 28, 56, 56);
        glyph('❦', c[0], c[1] + 2, 40, P.gold);
      });
      glyph('❧', W / 2, m + 70, 54, P.accent); glyph('☙', W / 2, H - m - 70, 54, P.accent);
    } else if (kind === 'vine') {
      rect(0, 3, P.accent); rect(44, 1.5, P.accent);
      g.strokeStyle = P.gold; g.lineWidth = 3;
      var edges = [[m + 22, m + 22, W - m - 22, m + 22], [W - m - 22, m + 22, W - m - 22, H - m - 22], [W - m - 22, H - m - 22, m + 22, H - m - 22], [m + 22, H - m - 22, m + 22, m + 22]];
      edges.forEach(function (e) {
        var len = Math.hypot(e[2] - e[0], e[3] - e[1]), ux = (e[2] - e[0]) / len, uy = (e[3] - e[1]) / len, nx = -uy, ny = ux, steps = Math.round(len / 60);
        g.beginPath();
        for (var s = 0; s <= steps * 8; s++) {
          var d = s / (steps * 8) * len, off = Math.sin(d / 60 * Math.PI) * 9;
          var x = e[0] + ux * d + nx * off, y = e[1] + uy * d + ny * off;
          if (s === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
        for (var k = 1; k < steps; k++) {
          var dd = k * 60 + 30, side = k % 2 ? 1 : -1, bx = e[0] + ux * dd, by = e[1] + uy * dd;
          leaf(bx, by, Math.atan2(uy, ux) + side * 0.9, 22, k % 3 ? P.accent : P.gold);
        }
      });
      [[m + 22, m + 22], [W - m - 22, m + 22], [m + 22, H - m - 22], [W - m - 22, H - m - 22]].forEach(function (c) {
        g.fillStyle = P.accent; g.beginPath(); g.arc(c[0], c[1], 12, 0, 7); g.fill();
        g.fillStyle = P.gold; g.beginPath(); g.arc(c[0], c[1], 5, 0, 7); g.fill();
      });
    } else if (kind === 'gothic') {
      [[0, 6, P.accent], [18, 2, P.gold]].forEach(function (r) {
        var o = m + r[0], apexY = o, springY = o + 250, mid = W / 2;
        g.lineWidth = r[1]; g.strokeStyle = r[2];
        g.beginPath(); g.moveTo(o, H - o); g.lineTo(o, springY);
        g.quadraticCurveTo(o, apexY + 40, mid, apexY); g.quadraticCurveTo(W - o, apexY + 40, W - o, springY);
        g.lineTo(W - o, H - o); g.closePath(); g.stroke();
      });
      // trefoil at the top and small rosettes in the lower corners
      [[W / 2, m + 120]].forEach(function (c) {
        g.strokeStyle = P.accent; g.lineWidth = 3;
        for (var a = 0; a < 3; a++) { g.beginPath(); g.arc(c[0] + Math.cos(a * 2.094 - 1.571) * 22, c[1] + Math.sin(a * 2.094 - 1.571) * 22, 20, 0, 7); g.stroke(); }
      });
      [[m + 60, H - m - 60], [W - m - 60, H - m - 60]].forEach(function (c) { glyph('✠', c[0], c[1], 44, P.accent); });
      g.strokeStyle = P.gold; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(m + 90, H - m - 110); g.lineTo(W - m - 90, H - m - 110); g.stroke();
    } else if (kind === 'laurel') {
      rect(0, 2, P.gold); rect(12, 1, P.gold);
      glyph('✦', W / 2, m + 60, 40, P.accent);
      [-1, 1].forEach(function (side) {
        var cx = W / 2, cy = H - m - 200, r = 150;
        g.strokeStyle = P.accent; g.lineWidth = 4;
        g.beginPath();
        var a0 = Math.PI / 2 + side * 0.15, a1 = Math.PI / 2 + side * 1.75;
        g.arc(cx, cy, r, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
        for (var k = 0; k <= 9; k++) {
          var a = a0 + (a1 - a0) * k / 9, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          var tang = a + side * Math.PI / 2;
          leaf(x, y, tang - side * 0.55 + Math.PI, 34, P.accent);
          leaf(x, y, tang + side * 0.55 + Math.PI, 30, P.gold);
        }
      });
      g.fillStyle = P.accent; g.beginPath(); g.arc(W / 2, H - m - 48, 8, 0, 7); g.fill();
    } else if (kind === 'knot') {
      // a band of interlaced rings around the page
      var band = 40, o = m + band / 2, step = 40;
      rect(0, 2, P.accent); rect(band, 2, P.accent);
      g.lineWidth = 3;
      function rings(x1, y1, x2, y2) {
        var len = Math.hypot(x2 - x1, y2 - y1), n = Math.round(len / step), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        for (var k = 0; k <= n; k++) {
          g.strokeStyle = k % 2 ? P.gold : P.accent;
          g.beginPath(); g.arc(x1 + ux * k * len / n, y1 + uy * k * len / n, band * .42, 0, 7); g.stroke();
        }
      }
      rings(o, o, W - o, o); rings(W - o, o, W - o, H - o); rings(W - o, H - o, o, H - o); rings(o, H - o, o, o);
      glyph('✥', W / 2, m + band + 60, 44, P.accent);
    } else {
      rect(0, 1.5, P.ink);
      g.strokeStyle = P.accent; g.lineWidth = 2;
      g.beginPath(); g.moveTo(W / 2 - 80, H - m - 120); g.lineTo(W / 2 + 80, H - m - 120); g.stroke();
    }
    g.restore();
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
      '<div class="muted">' + esc(lifespan(p)) + ' · ' + esc(L(p.s)) + '</div><div class="btn-row">' + toolButtons() + '</div></div>' +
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
      sourcesCard(p.n[0], p.n[1], [id], false) +
      '</div></article>';
    bindTools(L(p.n), function () { return [L(p.n), lifespan(p), L(p.b)]; });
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
      '<a class="btn btn-primary btn-sm" href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(t('readFree')) + ' ↗</a></div>' +
      readDownloads(r) + '</article>';
  }
  // Project Gutenberg serves every book as a full text in standard formats at fixed addresses.
  function readDownloads(r) {
    var m = /^https:\/\/www\.gutenberg\.org\/ebooks\/(\d+)$/.exec(r.url);
    if (!m) return '';
    var base = 'https://www.gutenberg.org/ebooks/' + m[1];
    return '<div class="read-dl small"><span class="muted">⇩ ' + esc(t('downloadFull')) + ':</span> ' +
      [['.epub3.images', 'EPUB'], ['.kf8.images', 'Kindle'], ['.txt.utf-8', t('plainText')], ['.html.images', t('webPage')]].map(function (f) {
        return '<a href="' + base + f[0] + '" target="_blank" rel="noopener noreferrer">' + esc(f[1]) + '</a>';
      }).join(' · ') + '</div>';
  }
  function viewReads() {
    setTitle(t('readsTitle'));
    var mq = /[?&]q=([^&]*)/.exec(location.hash);
    if (mq) { readsF.q = decodeURIComponent(mq[1]); readsF.kind = 'all'; readsF.cat = 'all'; }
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
      '<h3>' + esc(t('animations')) + '</h3><label class="check"><input type="checkbox" id="anim"' + (animOn() ? ' checked' : '') + '> ' + esc(t('animationsDesc')) + '</label><div class="btn-row"><button class="btn btn-ghost" id="tour-again">' + esc(t('tourAgain')) + '</button></div></div>' +
      '<div class="card"><h3>' + esc(t('profile')) + '</h3>' +
      '<form id="rename" class="row"><input id="newname" maxlength="40" value="' + esc(p.name) + '"><button class="btn btn-ghost" type="submit">' + esc(t('rename')) + '</button></form>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="logout">' + esc(t('switchUser')) + '</button></div>' +
      '<p class="small muted">' + esc(t('storageNote')) + '</p>' +
      '<div class="danger"><button class="btn btn-bad" id="reset">' + esc(t('resetProgress')) + '</button>' +
      '<button class="btn btn-bad" id="delete">' + esc(t('deleteProfile')) + '</button></div></div>' +
      backupCard() + '</section>';
    bindThemeLang();
    $('#tour-again').addEventListener('click', showTour);
    $('#anim').addEventListener('change', function (e) { Store.setSetting('animations', e.target.checked); applyTheme(); });
    $('#rename').addEventListener('submit', function (e) {
      e.preventDefault();
      if (Store.rename($('#newname').value)) { toast(t('saved')); rerender(); } else toast(t('nameTaken'));
    });
    $('#logout').addEventListener('click', function () { Store.logout(); go('#/login'); });
    bindBackup();
    $('#reset').addEventListener('click', function () {
      askConfirm(t('confirmReset'), function () { Store.resetProgress(); toast(t('saved')); rerender(); });
    });
    $('#delete').addEventListener('click', function () {
      askConfirm(t('confirmDelete'), function () { Store.deleteProfile(p.name); go('#/login'); });
    });
  }

  /* ---------- Explore: the philosopher quiz, debates and learning paths ---------- */
  function viewExplore() {
    setTitle(t('navExplore'));
    var p = Store.current();
    var done = EM.paths.filter(function (pa) { return pathDone(pa.id).length; }).length;
    view.innerHTML = '<section class="explore"><h1>' + esc(t('navExplore')) + '</h1>' +
      '<form class="card search-box" id="ex-search"><input type="search" id="ex-q" placeholder="' + esc(t('searchPh')) + '" aria-label="' + esc(t('searchTitle')) + '"><button class="btn btn-primary" type="submit">' + esc(t('searchGo')) + '</button></form>' +
      '<div class="grid home-grid">' +
      '<a class="card cta cta-wide" href="#/which"><span class="cta-icon">🪞</span><h2>' + esc(t('whichTitle')) + '</h2><p>' + esc(t('whichBlurb')) + (p.which && phil(p.which.id) ? ' ' + esc(t('whichYours', { name: L(phil(p.which.id).n) })) : '') + '</p></a>' +
      '<a class="card cta" href="#/debates"><span class="cta-icon">⚔</span><h2>' + esc(t('debatesTitle')) + '</h2><p>' + esc(t('debatesBlurb', { n: EM.debates.length })) + '</p></a>' +
      '<a class="card cta" href="#/paths"><span class="cta-icon">🧭</span><h2>' + esc(t('pathsTitle')) + '</h2><p>' + esc(t('pathsBlurb', { n: EM.paths.length })) + (done ? ' ' + esc(t('pathsStarted', { n: done })) : '') + '</p></a>' +
      '</div></section>';
    $('#ex-search').addEventListener('submit', function (e) { e.preventDefault(); go('#/search?q=' + encodeURIComponent($('#ex-q').value.trim())); });
  }

  /* ---------- Which philosopher are you? (the philosophical compass) ---------- */
  var whichState = null;   // { answers: [{q, o}], cur: question index, sel: chosen option or null }
  function whichPortrait(id) { return (EM.whichQuiz.results || {})[id] || EM.compass.blurbs[id]; }
  function whichTop5(answers) { return EM.compassEngine.rank(answers).slice(0, 5).map(function (x) { return [x.id, x.pct]; }); }
  // Results saved before the matching was improved (v 2) are worked out again from the saved answers.
  function whichRefresh() {
    var p = Store.current(), w = p && p.which;
    if (!w || w.v >= 3 || !w.answers || !EM.compassEngine.count(w.answers)) return;
    var top = whichTop5(w.answers);
    Store.setField('which', { v: 3, id: top[0][0], top: top, answers: w.answers, ts: w.ts });
  }
  whichRefresh();
  function whichBegin(answers) { whichState = { answers: answers, cur: -1, sel: null }; }
  function viewWhich(arg) {
    whichRefresh();
    var C = EM.compass, E = EM.compassEngine, p = Store.current();
    var saved = p.which && p.which.answers && phil(p.which.id) && E.count(p.which.answers) ? p.which : null;
    if (arg === 'result') return saved ? whichResult(saved) : location.replace('#/which');
    if (arg === 'go') {
      if (!whichState) {
        var last = p.whichRun && p.whichRun.answers ? p.whichRun : null;
        if (!last) return location.replace('#/which');
        whichBegin(last.answers.slice());
      }
      return drawWhichQ();
    }
    setTitle(t('whichTitle'));
    var ids = Object.keys(C.thinkers).sort(function (a, b) { return (phil(a).y[0] || 0) - (phil(b).y[0] || 0); });
    var run = p.whichRun && p.whichRun.answers && p.whichRun.answers.length ? p.whichRun : null;
    view.innerHTML = '<section class="which"><div class="card which-intro"><div class="eyebrow"><a href="#/explore">' + esc(t('navExplore')) + '</a></div>' +
      '<h1>' + esc(t('whichTitle')) + '</h1><p>' + esc(t('whichIntro2', { q: C.questions.length, a: Object.keys(C.axes).length, p: ids.length })) + '</p>' +
      '<ul class="which-how"><li>' + esc(t('whichHow1')) + '</li><li>' + esc(t('whichHow2', { n: E.MIN, q: C.questions.length })) + '</li><li>' + esc(t('whichHow3')) + '</li></ul>' +
      '<div class="btn-row">' + (run ? '<button class="btn btn-primary" id="which-resume">' + esc(t('whichResume', { n: run.answers.length })) + '</button>' : '') +
      '<button class="btn ' + (run ? 'btn-ghost' : 'btn-primary') + '" id="which-start">' + esc(t(run ? 'whichRestart' : 'whichStart')) + '</button>' +
      (saved ? '<a class="btn btn-ghost" href="#/which/result">' + esc(t('whichLast', { name: L(phil(saved.id).n) })) + '</a>' : '') + '</div>' +
      '<details class="which-all"><summary>' + esc(t('whichAll', { n: ids.length })) + '</summary><div class="which-all-list">' +
      ids.map(function (id) { return '<a class="chip" href="#/philosopher/' + id + '">' + esc(L(phil(id).n)) + '</a>'; }).join('') + '</div>' +
      '<p class="small muted">' + esc(t('whichAllNote')) + '</p></details>' +
      '<p class="small muted">' + esc(t('whichNote2')) + '</p></div></section>';
    $('#which-start').addEventListener('click', function () { whichBegin([]); Store.setField('whichRun', { answers: [] }); go('#/which/go'); });
    if ($('#which-resume')) $('#which-resume').addEventListener('click', function () { whichBegin(run.answers.slice()); go('#/which/go'); });
  }
  function whichSave() { Store.setField('whichRun', { answers: whichState.answers.slice(), ts: Date.now() }); }
  function whichFinish() {
    var st = whichState, top = whichTop5(st.answers);
    Store.setField('which', { v: 3, id: top[0][0], top: top, answers: st.answers.slice(), ts: Date.now() });
    whichSave();
    location.replace('#/which/result');
  }
  // Every question has been shown, but too many were left open for a fair match.
  function drawWhichThin(real) {
    var C = EM.compass, E = EM.compassEngine, st = whichState;
    setTitle(t('whichTitle'));
    view.innerHTML = '<section class="which"><div class="card which-q"><h2>' + esc(t('whichThinTitle')) + '</h2>' +
      '<p>' + esc(t('whichThin', { n: E.MIN, m: real })) + '</p>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary" id="which-back">' + esc(t('whichSkipped', { n: C.questions.length - real })) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="which-again">' + esc(t('whichRestart')) + '</button></div></div></section>';
    $('#which-back').addEventListener('click', function () { whichBegin(whichReal(st.answers)); whichSave(); drawWhichQ(); window.scrollTo(0, 0); });
    $('#which-again').addEventListener('click', function () { whichBegin([]); whichSave(); drawWhichQ(); window.scrollTo(0, 0); });
  }
  function whichReal(answers) { return answers.filter(function (a) { return a.o !== null && a.o !== undefined; }); }
  function drawWhichQ() {
    var C = EM.compass, E = EM.compassEngine, st = whichState, real = E.count(st.answers), ready = real >= E.MIN;
    if (st.cur < 0) st.cur = E.next(st.answers);
    if (st.cur < 0) return ready ? whichFinish() : drawWhichThin(real);
    var q = C.questions[st.cur], n = st.answers.length, total = C.questions.length;
    setTitle(t('whichTitle'));
    // answers are shuffled, but always in the same order for the same question
    var order = shuffle(q.o.map(function (_, i) { return i; }), seeded('compass' + st.cur));
    view.innerHTML = '<section class="which"><div class="card which-q">' +
      '<div class="which-top"><span class="small muted">' + esc(t('whichCount', { i: n + 1, n: total })) + '</span>' +
      (n ? '<button type="button" class="btn btn-ghost btn-sm" id="which-prev">← ' + esc(t('whichPrev')) + '</button>' : '') + '</div>' +
      '<div class="which-bar"><i style="width:' + Math.round(100 * n / total) + '%"></i></div>' +
      '<div class="small muted which-topic">' + esc(L(C.axes[q.a].n)) + '</div>' +
      '<h2>' + esc(L(q.q)) + '</h2><div class="which-opts" role="radiogroup">' + order.map(function (i) {
        return '<button type="button" role="radio" aria-checked="false" class="which-opt" data-i="' + i + '">' + esc(L(q.o[i].t)) + '</button>';
      }).join('') + '</div>' +
      '<div class="btn-row which-actions"><button type="button" class="btn btn-primary" id="which-ok" disabled>' + esc(t('whichConfirm')) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="which-skip">' + esc(t('whichNotSure')) + '</button></div>' +
      '<p class="small muted which-status">' + esc(ready ? t('whichReady') : t('whichUntil', { n: E.MIN - real })) + '</p>' +
      (ready ? '<div class="btn-row"><button type="button" class="btn btn-ghost" id="which-done">' + esc(t('whichSeeNow')) + '</button></div>' : '') +
      '</div></section>';
    // a fresh screen: nothing is chosen, and nothing keeps focus from the last tap
    st.sel = null;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    var ok = $('#which-ok');
    $all('.which-opt').forEach(function (b) {
      b.addEventListener('click', function () {
        st.sel = +b.dataset.i;
        $all('.which-opt').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
        ok.disabled = false;
      });
    });
    function answer(o) {
      st.answers.push({ q: st.cur, o: o });
      whichSave();
      st.cur = -1;
      drawWhichQ(); window.scrollTo(0, 0);
    }
    ok.addEventListener('click', function () { if (st.sel !== null) answer(st.sel); });
    $('#which-skip').addEventListener('click', function () { answer(null); });
    if ($('#which-prev')) $('#which-prev').addEventListener('click', function () {
      var last = st.answers.pop(); whichSave();
      st.cur = last.q; drawWhichQ(); window.scrollTo(0, 0);
    });
    if ($('#which-done')) $('#which-done').addEventListener('click', whichFinish);
  }
  function whichResult(res) {
    var C = EM.compass, E = EM.compassEngine;
    var ranked = E.rank(res.answers), top = ranked.slice(0, 5), ph = phil(top[0].id);
    var me = E.where(res.answers), cmp = E.compare(top[0].id, res.answers), ideas = E.ideas(res.answers);
    var answered = E.count(res.answers), unseen = C.questions.length - res.answers.length, open = C.questions.length - answered;
    var nameOf = function (id) { return L(phil(id).n); };
    // One question, with your answer and the thinker's.
    var ask = function (x) { return '<span class="wq">' + esc(L(C.questions[x.q].q)) + '</span>'; };
    var say = function (who, x, o) { return '<span class="wa"><b>' + esc(who) + '</b> ' + esc(L(C.questions[x.q].o[o].t)) + '</span>'; };
    var both = function (x) { return '<li>' + ask(x) + say(t('whichBoth'), x, x.me) + '</li>'; };
    var apart = function (x, name) { return '<li>' + ask(x) + say(t('whichYouSay'), x, x.me) + say(t('whichTheySay', { name: name }), x, x.they) + '</li>'; };
    var axisRow = function (a) {
      var u = me[a].v, tv = E.pos[top[0].id][a];
      var pos = function (v) { return (50 + v * 25).toFixed(1) + '%'; };
      return '<div class="cx-row"><div class="cx-name">' + esc(L(C.axes[a].n)) + '</div>' +
        '<div class="cx-line"><span class="cx-lo">' + esc(L(C.axes[a].lo)) + '</span><span class="cx-hi">' + esc(L(C.axes[a].hi)) + '</span>' +
        '<span class="cx-track">' + (tv !== undefined ? '<i class="cx-them" style="left:' + pos(tv) + '" title="' + esc(L(ph.n)) + '"></i>' : '') +
        '<i class="cx-me" style="left:' + pos(u) + '"></i></span></div></div>';
    };
    // your clearest positions first; the rest folds away
    var axesShown = E.axes.filter(function (a) { return me[a]; }).sort(function (a, b) { return Math.abs(me[b].v) - Math.abs(me[a].v); });
    var chip = function (id, strong) { var c = concept(id); return c ? '<a class="chip' + (strong ? ' chip-strong' : '') + '" href="#/concept/' + id + '">' + esc(L(c.n)) + '</a>' : ''; };
    var maxW = ideas.like.length ? ideas.like[0].w : 1;
    var readsBy = (EM.reads || []).filter(function (r) { return top.slice(0, 3).some(function (x) { return x.id === r.by; }); }).slice(0, 6);
    var debates = EM.debates.filter(function (d) { return top.slice(0, 3).some(function (x) { return d.a.p === x.id || d.b.p === x.id; }); });
    // Two linked groups: thinkers close to you (after the top match) and thinkers far from you.
    var kin = ranked.slice(1, 5);
    var opp = E.opposites(res.answers, 4, 4).filter(function (x) { return !kin.some(function (k) { return k.id === x.id; }) && x.id !== top[0].id; });
    var readOf = function (id) {
      var rs = (EM.reads || []).filter(function (r) { return readAuthors(r).length === 1 && readAuthors(r)[0] === id; });
      return rs.filter(function (r) { return r.k !== 'guide'; })[0] || rs[0] || null;
    };
    var thinkerTile = function (x, near) {
      var id = x.id, c = E.compare(id, res.answers), p = phil(id), r = readOf(id);
      var lines = near ? c.same.slice(0, 2).map(both) : c.differ.slice(0, 2).map(function (d) { return apart(d, L(p.n)); });
      return '<div class="which-tile"><a class="which-tile-name" href="#/philosopher/' + id + '">' + esc(L(p.n)) + '</a> <span class="small muted">' + esc(lifespan(p) + (near ? ' · ' + x.pct + '%' : '')) + '</span>' +
        (lines.length ? '<ul class="which-why">' + lines.join('') + '</ul>' : '') +
        '<div class="small">' + (r ? esc(t(r.k === 'guide' ? 'whichGuideRead' : (near ? 'whichKinRead' : 'whichOppRead'))) + ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(r.k === 'guide' ? (r.src || L(r.t)) : L(r.t)) + '</a> · ' : '') +
        '<a href="#/philosopher/' + id + '">' + esc(t('whichSeeThinker')) + '</a></div></div>';
    };
    var moreBtn = open ? '<button class="btn btn-primary which-more">' + esc(unseen ? t('whichMore', { n: unseen }) : t('whichSkipped', { n: open })) + '</button>' : '';
    setTitle(t('whichTitle'));
    view.innerHTML = '<section class="which"><div class="which-result">' +
      '<div class="card which-card-wrap"><canvas id="which-cv" width="1080" height="1350"></canvas>' +
      '<div class="btn-row"><button class="btn btn-primary" id="which-dl">⇩ ' + esc(t('whichDownload')) + '</button>' +
      '<button class="btn btn-ghost" id="which-share" hidden>' + esc(t('whichShare')) + '</button></div></div>' +
      '<div class="which-text">' +
      '<div class="card"><div class="eyebrow">' + esc(t('whichYouAre')) + '</div>' +
      '<h1><a href="#/philosopher/' + top[0].id + '">' + esc(L(ph.n)) + '</a> <span class="which-pct">' + top[0].pct + '%</span></h1>' +
      '<div class="sub">' + esc([other(ph.n), lifespan(ph)].filter(Boolean).join(' · ')) + '</div>' +
      prose(L(whichPortrait(top[0].id))) +
      (top[0].pct - top[1].pct <= 1 ? '<p class="which-close">' + esc(t('whichClose', { name: nameOf(top[1].id) })) + '</p>' : '') +
      '<p class="small muted">' + esc(t('whichBasis', { n: answered, a: axesShown.length })) + (answered < 20 && moreBtn ? ' ' + esc(t('whichEarly')) : '') + '</p>' +
      (answered < 20 && moreBtn ? '<div class="btn-row">' + moreBtn + '</div>' : '') + '</div>' +
      '<div class="card"><h3>' + esc(t('whichTop5')) + '</h3><div class="which-bars">' + top.map(function (x, i) {
        return '<div class="which-row"><a href="#/philosopher/' + x.id + '">' + (i + 1) + '. ' + esc(nameOf(x.id)) + '</a><span class="which-bar"><i style="width:' + x.pct + '%"></i></span><b>' + x.pct + '%</b></div>';
      }).join('') + '</div><p class="small muted">' + esc(t('whichPctNote')) + '</p></div>' +
      '<div class="card"><h3>' + esc(t('whichWhy', { name: L(ph.n) })) + '</h3>' +
      '<p>' + esc(t('whichSame', { name: L(ph.n), s: top[0].same, n: top[0].shared })) + '</p>' +
      (cmp.same.length ? '<p class="small muted">' + esc(t('whichTelling')) + '</p><ul class="which-why">' + cmp.same.slice(0, 6).map(both).join('') + '</ul>' : '') +
      (cmp.differ.length ? '<h4>' + esc(t('whichDiffer', { name: L(ph.n) })) + '</h4><ul class="which-why">' + cmp.differ.slice(0, 4).map(function (x) { return apart(x, L(ph.n)); }).join('') + '</ul>' : '') +
      (cmp.all.length ? '<details class="which-all"><summary>' + esc(t('whichCompare', { n: cmp.all.length, name: L(ph.n) })) + '</summary><ul class="which-why">' +
        cmp.all.map(function (x) { return x.me === x.they ? both(x) : apart(x, L(ph.n)); }).join('') + '</ul></details>' : '') + '</div>' +
      '<div class="card"><h3>' + esc(t('whichStand')) + '</h3><p class="small muted"><i class="cx-me cx-key"></i> ' + esc(t('whichYou')) + ' &nbsp; <i class="cx-them cx-key"></i> ' + esc(L(ph.n)) + '</p>' +
      '<div class="cx">' + axesShown.slice(0, 8).map(axisRow).join('') + '</div>' +
      (axesShown.length > 8 ? '<details class="which-all"><summary>' + esc(t('whichStandAll', { n: axesShown.length - 8 })) + '</summary><div class="cx">' + axesShown.slice(8).map(axisRow).join('') + '</div></details>' : '') + '</div>' +
      '<div class="card"><h3>' + esc(t('whichIdeas')) + '</h3><p class="small muted">' + esc(t('whichIdeasNote')) + '</p><div class="chips">' +
      ideas.like.map(function (x) { return chip(x.id, x.w >= maxW * 0.6); }).join('') + '</div>' +
      (ideas.challenge.length ? '<h4>' + esc(t('whichChallenge')) + '</h4><div class="chips">' + ideas.challenge.map(function (id) { return chip(id); }).join('') + '</div>' : '') + '</div>' +
      '<div class="card which-kin"><h3>' + esc(t('whichKin')) + '</h3><p class="small muted">' + esc(t('whichKinNote')) + '</p>' +
        kin.map(function (x) { return thinkerTile(x, true); }).join('') + '</div>' +
      (opp.length ? '<div class="card which-opp"><h3>' + esc(t('whichOpp')) + '</h3><p class="small muted">' + esc(t('whichOppNote')) + '</p>' +
        opp.map(function (x) { return thinkerTile(x, false); }).join('') + '</div>' : '') +
      (readsBy.length || debates.length ? '<div class="card">' +
        (readsBy.length ? '<h3>' + esc(t('whichRead')) + '</h3><ul class="plain">' + readsBy.map(function (r) { return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(L(r.t)) + '</a> <span class="muted small">' + esc(nameOf(r.by)) + '</span></li>'; }).join('') + '</ul>' : '') +
        (debates.length ? '<h3>' + esc(t('whichDebates')) + '</h3><ul class="plain">' + debates.map(function (d) { return '<li><a href="#/debate/' + d.id + '">' + esc(L(d.q)) + '</a></li>'; }).join('') + '</ul>' : '') + '</div>' : '') +
      '<div class="btn-row">' + moreBtn + '<button class="btn btn-ghost" id="which-again">' + esc(t('whichAgain')) + '</button></div>' +
      '<p class="small muted">' + esc(t('whichNote2')) + '</p></div></div></section>';
    var cv = $('#which-cv');
    var top5 = top.map(function (x) { return [x.id, x.pct]; });
    function draw() { drawWhichCard(cv, top5); }
    draw(); quoteFontsReady().then(draw);
    var fname = 'my-philosopher-' + top[0].id + '.png';
    $('#which-dl').addEventListener('click', function () { cv.toBlob(function (b) { download(fname, b); }); });
    var sh = $('#which-share');
    try {
      var probe = new File([new Blob(['x'])], fname, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [probe] })) sh.hidden = false;
    } catch (e) { /* no File constructor */ }
    sh.addEventListener('click', function () {
      cv.toBlob(function (b) {
        navigator.share({ files: [new File([b], fname, { type: 'image/png' })], title: t('whichTitle'), text: t('whichShareText', { name: L(ph.n) }) }).catch(function () {});
      });
    });
    // more questions: the ones not seen yet, or else the ones left at "Not sure"
    $all('.which-more').forEach(function (b) { b.addEventListener('click', function () { whichBegin(unseen ? res.answers.slice() : whichReal(res.answers)); go('#/which/go'); }); });
    $('#which-again').addEventListener('click', function () { whichBegin([]); Store.setField('whichRun', { answers: [] }); go('#/which/go'); });
  }
  function drawWhichCard(cv, top5) {
    var g = cv.getContext('2d'), W = 1080, H = 1350, ms = isManuscript(), zh = lang() === 'zh', ph = phil(top5[0][0]);
    var P = ms ? { bg1: '#f7e9c6', bg2: '#dfc48c', ink: '#3b2413', accent: '#8b2a14', gold: '#a8812c', speck: 'rgba(120,80,30,.07)', bar: 'rgba(59,36,19,.12)' }
      : { bg1: '#1d2030', bg2: '#0c0d14', ink: '#efe8d8', accent: '#c9a45a', gold: '#e0c27a', speck: 'rgba(255,255,255,.03)', bar: 'rgba(255,255,255,.1)' };
    g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
    var grd = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, 900);
    grd.addColorStop(0, P.bg1); grd.addColorStop(1, P.bg2);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    var seed = 11; function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    g.fillStyle = P.speck;
    for (var i = 0; i < 900; i++) g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 2);
    drawBorder(g, ms ? 'illuminated' : 'vine', W, H, P);
    var serif = zh ? '"Noto Serif SC"' : (ms ? '"IM Fell English"' : 'Inter');
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    var name = L(ph.n), size = 104, nameFont;
    for (; size > 50; size -= 4) { nameFont = (ms ? (zh ? '700 ' : '') : '700 ') + size + 'px ' + (ms && !zh ? '"UnifrakturMaguntia"' : serif); g.font = nameFont; if (g.measureText(name).width <= 780) break; }
    var y = 250;
    g.fillStyle = P.accent; g.font = (ms || zh ? '' : '600 ') + '40px ' + serif;
    g.fillText(t('whichYouAre'), W / 2, y);
    y += 30 + size;
    g.fillStyle = P.ink; g.font = nameFont; g.fillText(name, W / 2, y);
    g.globalAlpha = .75; g.font = (ms && !zh ? 'italic ' : '') + '34px ' + serif; g.fillText(lifespan(ph) + ' · ' + top5[0][1] + '%', W / 2, y + 58); g.globalAlpha = 1;
    y += 110;
    g.strokeStyle = P.gold; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 120, y); g.lineTo(W / 2 + 120, y); g.stroke();
    y += 70;
    g.fillStyle = P.accent; g.font = (ms && !zh ? 'italic ' : '') + '34px ' + serif; g.fillText(t('whichTop5'), W / 2, y);
    y += 40;
    // five rows: name on the left, bar, percentage on the right
    top5.forEach(function (x, k) {
      var ry = y + k * 92, nm = (k + 1) + '. ' + L(phil(x[0]).n);
      g.textAlign = 'left'; g.fillStyle = P.ink; g.font = (k === 0 && !ms ? '600 ' : '') + '36px ' + serif;
      var fs = 36; while (g.measureText(nm).width > 760 && fs > 24) { fs -= 2; g.font = fs + 'px ' + serif; }
      g.fillText(nm, 160, ry + 40);
      g.textAlign = 'right'; g.font = '34px ' + serif; g.fillText(x[1] + '%', 920, ry + 40);
      g.fillStyle = P.bar; g.fillRect(160, ry + 56, 760, 10);
      g.fillStyle = k === 0 ? P.accent : P.gold; g.fillRect(160, ry + 56, 760 * x[1] / 100, 10);
    });
    g.textAlign = 'center';
    g.fillStyle = P.ink; g.globalAlpha = .7; g.font = (ms ? '' : '500 ') + '28px ' + (zh ? '"Noto Serif SC"' : (ms ? '"IM Fell English SC", "IM Fell English"' : 'Inter'));
    g.fillText('Encyclopaedia Moralis · ' + t('whichTitle'), W / 2, 1140); g.globalAlpha = 1;
    g.textAlign = 'left';
  }

  /* ---------- Great debates ---------- */
  function initials(n) { return n.split(/[\s·]+/).filter(Boolean).slice(-1)[0].slice(0, lang() === 'zh' ? 1 : 2); }
  function viewDebates() {
    setTitle(t('debatesTitle'));
    var votes = Store.current().votes || {};
    view.innerHTML = '<section class="debates"><div class="eyebrow"><a href="#/explore">' + esc(t('navExplore')) + '</a></div><h1>' + esc(t('debatesTitle')) + '</h1>' +
      '<p class="muted">' + esc(t('debatesIntro')) + '</p><div class="debate-grid">' + EM.debates.map(function (d) {
        var a = phil(d.a.p), b = phil(d.b.p), v = votes[d.id];
        return '<a class="card debate-card" href="#/debate/' + d.id + '"><div class="vs"><span class="vs-a">' + esc(L(a.n)) + '</span><em>' + esc(t('versus')) + '</em><span class="vs-b">' + esc(L(b.n)) + '</span></div>' +
          '<h2>' + esc(L(d.q)) + '</h2>' + catTag(d.c) +
          (v ? '<div class="small muted debate-voted">✓ ' + esc(v === 'n' ? t('debateUnsure') : t('debateYouSided', { name: L(phil(d[v].p).n) })) + '</div>' : '') + '</a>';
      }).join('') + '</div></section>';
  }
  function viewDebate(id) {
    var i = EM.debates.findIndex(function (d) { return d.id === id; });
    if (i < 0) { location.replace('#/debates'); return; }
    var d = EM.debates[i], next = EM.debates[(i + 1) % EM.debates.length];
    setTitle(L(d.q));
    var votes = Store.current().votes || {}, v = votes[d.id];
    function side(s, key) {
      var ph = phil(s.p);
      return '<div class="card debate-side side-' + key + (v === key ? ' chosen' : '') + '">' +
        '<div class="debate-who"><span class="avatar big">' + esc(initials(L(ph.n))) + '</span><div><h2><a href="#/philosopher/' + s.p + '">' + esc(L(ph.n)) + '</a></h2><div class="small muted">' + esc(lifespan(ph)) + '</div></div></div>' +
        '<p class="debate-stance">' + inline(L(s.stance)) + '</p><ol class="debate-points">' + s.points.map(function (pt) { return '<li>' + inline(L(pt)) + '</li>'; }).join('') + '</ol>' +
        (s.quote ? '<blockquote class="quote"><p>“' + esc(L(s.quote.t)) + '”</p><cite>' + esc(L(s.quote.w)) + '</cite></blockquote>' : '') + '</div>';
    }
    view.innerHTML = '<article class="debate"><div class="eyebrow"><a href="#/debates">' + esc(t('debatesTitle')) + '</a> · ' + catTag(d.c) + '</div>' +
      '<h1>' + esc(L(d.q)) + '</h1><div class="btn-row">' + toolButtons() + '</div>' + prose(L(d.intro)) +
      '<div class="debate-sides">' + side(d.a, 'a') + '<div class="debate-vs" aria-hidden="true">' + esc(t('versus')) + '</div>' + side(d.b, 'b') + '</div>' +
      '<div class="card debate-vote"><h3>' + esc(t('debateWho')) + '</h3><div class="seg wrap">' +
      [['a', L(phil(d.a.p).n)], ['b', L(phil(d.b.p).n)], ['n', t('debateUnsure')]].map(function (o) {
        return '<button class="seg-btn' + (v === o[0] ? ' on' : '') + '" data-vote="' + o[0] + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div><p class="small muted">' + esc(t('debateVoteNote')) + '</p></div>' +
      '<div class="card"><h3>' + esc(t('relatedIdeas')) + '</h3><div class="chips">' + d.k.map(function (k) { return conceptLink(k); }).join('') + '</div></div>' +
      '<p><a class="btn btn-ghost" href="#/debate/' + next.id + '">' + esc(t('debateNext')) + ': ' + esc(L(next.q)) + ' →</a></p></article>';
    $all('[data-vote]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = Store.current().votes || {};
        all[d.id] = b.dataset.vote;
        Store.setField('votes', all);
        $all('[data-vote]').forEach(function (x) { x.classList.toggle('on', x === b); });
        $('.side-a').classList.toggle('chosen', b.dataset.vote === 'a');
        $('.side-b').classList.toggle('chosen', b.dataset.vote === 'b');
      });
    });
    bindTools(L(d.q), function () {
      var sideText = function (x) { return L(phil(x.p).n) + '. ' + L(x.stance) + ' ' + x.points.map(function (pt) { return L(pt); }).join(' '); };
      return [L(d.q), L(d.intro), sideText(d.a), sideText(d.b)];
    });
  }

  /* ---------- Learning paths ---------- */
  function pathDone(id) { var all = Store.current().paths || {}; return all[id] || []; }
  function viewPaths() {
    setTitle(t('pathsTitle'));
    view.innerHTML = '<section class="paths"><div class="eyebrow"><a href="#/explore">' + esc(t('navExplore')) + '</a></div><h1>' + esc(t('pathsTitle')) + '</h1>' +
      '<p class="muted">' + esc(t('pathsIntro')) + '</p><div class="path-grid">' + EM.paths.map(function (pa) {
        var done = pathDone(pa.id).length, n = pa.days.length;
        return '<a class="card path-card" href="#/path/' + pa.id + '"><span class="cta-icon">' + pa.icon + '</span><h2>' + esc(L(pa.n)) + '</h2><p>' + esc(L(pa.d)) + '</p>' +
          '<div class="path-meter"><span class="which-bar"><i style="width:' + Math.round(100 * done / n) + '%"></i></span><span class="small muted">' +
          esc(done === n ? t('pathComplete') : t('pathDaysDone', { d: done, n: n })) + '</span></div></a>';
      }).join('') + '</div></section>';
  }
  function viewPath(id) {
    var pa = EM.paths.filter(function (x) { return x.id === id; })[0];
    if (!pa) { location.replace('#/paths'); return; }
    setTitle(L(pa.n));
    var done = pathDone(pa.id);
    var open = pa.days.findIndex(function (_, i) { return done.indexOf(i) < 0; });
    function read(rid) {
      var r = EM.reads.filter(function (x) { return x.id === rid; })[0];
      return r ? '<p class="path-read">📜 ' + esc(t('pathRead')) + ' <a href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(L(r.t)) + '</a></p>' : '';
    }
    view.innerHTML = '<article class="path"><div class="eyebrow"><a href="#/paths">' + esc(t('pathsTitle')) + '</a></div>' +
      '<h1>' + pa.icon + ' ' + esc(L(pa.n)) + '</h1><p class="muted">' + esc(L(pa.d)) + '</p>' +
      '<div class="path-meter"><span class="which-bar"><i style="width:' + Math.round(100 * done.length / pa.days.length) + '%"></i></span><span class="small muted" id="path-count">' +
      esc(done.length === pa.days.length ? t('pathComplete') : t('pathDaysDone', { d: done.length, n: pa.days.length })) + '</span></div>' +
      pa.days.map(function (d, i) {
        var isDone = done.indexOf(i) >= 0;
        return '<details class="card path-day' + (isDone ? ' done' : '') + '"' + (i === open ? ' open' : '') + '><summary><span class="day-n">' + esc(t('pathDay', { n: i + 1 })) + '</span> ' +
          '<span class="day-t">' + esc(L(d.t)) + '</span><span class="day-check" aria-hidden="true">' + (isDone ? '✓' : '') + '</span></summary>' +
          prose(L(d.txt)) +
          ((d.k || []).length ? '<div class="chips">' + d.k.map(function (k) { return conceptLink(k); }).join('') + '</div>' : '') +
          ((d.p || []).length ? '<div class="chips">' + d.p.map(philLink).join('') + '</div>' : '') +
          (d.r ? read(d.r) : '') +
          '<div class="path-try"><strong>' + esc(t('pathTry')) + '</strong> ' + inline(L(d.try)) + '</div>' +
          '<div class="btn-row"><button class="btn ' + (isDone ? 'btn-ghost' : 'btn-primary') + '" data-day="' + i + '">' + esc(isDone ? t('pathUndo') : t('pathMark')) + '</button>' +
          '<a class="btn btn-ghost" href="#/mine/new">' + esc(t('pathNote')) + '</a></div></details>';
      }).join('') + '</article>';
    $all('[data-day]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = Store.current().paths || {}, list = (all[pa.id] || []).slice(), n = +b.dataset.day, k = list.indexOf(n);
        if (k >= 0) list.splice(k, 1); else list.push(n);
        all[pa.id] = list; Store.setField('paths', all);
        if (k < 0 && list.length === pa.days.length) toast(t('pathCongrats'));
        var y = window.scrollY; viewPath(id); window.scrollTo(0, y);
      });
    });
  }

  /* ---------- Search everything ---------- */
  var searchIndex = null;
  function buildSearchIndex() {
    var out = [];
    EM.concepts.forEach(function (c) {
      out.push({ k: 'concept', id: c.id, href: '#/concept/' + c.id, title: c.n, sub: cat(c.c).n, names: norm(c.n.join(' ') + ' ' + (c.aka || []).join(' ')), body: norm(c.d.join(' ')) });
    });
    Object.keys(EM.philosophers).forEach(function (id) {
      var p = EM.philosophers[id];
      out.push({ k: 'thinker', id: id, href: '#/philosopher/' + id, title: p.n, sub: null, names: norm(p.n.join(' ')), body: norm(p.s.join(' ') + ' ' + p.b.join(' ') + ' ' + (p.w || []).map(function (w) { return w[0] + ' ' + w[1]; }).join(' ')) });
    });
    EM.reads.forEach(function (r) {
      var by = readAuthors(r).map(function (id) { var p = phil(id); return p ? p.n : null; }).filter(Boolean);
      out.push({ k: 'read', id: r.id, href: '#/reads?q=' + encodeURIComponent(r.t[0]), title: r.t, sub: by[0] || ['', ''], names: norm(r.t.join(' ')), body: norm(r.d.join(' ') + ' ' + by.map(function (n) { return n.join(' '); }).join(' ')) });
    });
    EM.debates.forEach(function (d) {
      out.push({ k: 'debate', id: d.id, href: '#/debate/' + d.id, title: d.q, sub: [phil(d.a.p).n[0] + ' vs ' + phil(d.b.p).n[0], phil(d.a.p).n[1] + ' 对 ' + phil(d.b.p).n[1]], names: norm(d.q.join(' ')),
        body: norm(d.intro.join(' ') + ' ' + phil(d.a.p).n.join(' ') + ' ' + phil(d.b.p).n.join(' ') + ' ' + [d.a, d.b].map(function (s) { return s.stance.join(' ') + ' ' + s.points.map(function (x) { return x.join(' '); }).join(' '); }).join(' ')) });
    });
    EM.paths.forEach(function (pa) {
      out.push({ k: 'path', id: pa.id, href: '#/path/' + pa.id, title: pa.n, sub: pa.d, names: norm(pa.n.join(' ')), body: norm(pa.d.join(' ') + ' ' + pa.days.map(function (d) { return d.t.join(' ') + ' ' + d.txt.join(' '); }).join(' ')) });
    });
    return out;
  }
  // The person's own writing is read fresh each time, since it changes.
  function mineSearchItems() {
    var out = [];
    Store.items('ideas').forEach(function (x) { out.push({ k: 'note', href: '#/mine/' + x.id, title: x.title || snippet(x.text, 60) || '…', sub: x.book || '', names: norm(x.title || ''), body: norm((x.text || '') + ' ' + (x.book || '')) }); });
    Store.items('maps').forEach(function (m) { out.push({ k: 'map', href: '#/mine/map/' + m.id, title: m.title || '…', sub: '', names: norm(m.title || ''), body: norm((m.nodes || []).map(function (n) { return n.text; }).join(' ')) }); });
    Store.items('quotes').forEach(function (q) { out.push({ k: 'quote', href: '#/mine/quote/' + q.id, title: snippet(q.text, 80), sub: q.who || '', names: norm(q.who || ''), body: norm(q.text + ' ' + (q.work || '')) }); });
    return out;
  }
  var SEARCH_KINDS = ['concept', 'thinker', 'debate', 'path', 'read', 'note', 'map', 'quote'];
  function viewSearch() {
    setTitle(t('searchTitle'));
    var m = /[?&]q=([^&]*)/.exec(location.hash), q0 = m ? decodeURIComponent(m[1]) : '';
    var kindF = 'all';
    view.innerHTML = '<section class="search"><h1>' + esc(t('searchTitle')) + '</h1>' +
      '<div class="card search-box"><input type="search" id="sq" value="' + esc(q0) + '" placeholder="' + esc(t('searchPh')) + '" aria-label="' + esc(t('searchTitle')) + '" autocomplete="off"></div>' +
      '<div class="seg wrap" id="sk"></div><p class="small muted" id="scount"></p><div id="sres"></div></section>';
    if (!searchIndex) searchIndex = buildSearchIndex();
    function run() {
      var raw = $('#sq').value.trim(), words = norm(raw).split(/\s+/).filter(Boolean);
      history.replaceState(null, '', '#/search' + (raw ? '?q=' + encodeURIComponent(raw) : ''));
      if (!words.length) { $('#sk').innerHTML = ''; $('#scount').textContent = ''; $('#sres').innerHTML = '<p class="muted">' + esc(t('searchHint')) + '</p>'; return; }
      var hits = searchIndex.concat(mineSearchItems()).map(function (it) {
        var score = 0;
        for (var i = 0; i < words.length; i++) {
          var w = words[i], inName = it.names.indexOf(w), inBody = it.body.indexOf(w);
          if (inName < 0 && inBody < 0) return null;
          score += inName === 0 ? 6 : inName > 0 ? 4 : 1;
        }
        if (it.names === norm(raw)) score += 10;
        return { it: it, s: score };
      }).filter(Boolean).sort(function (a, b) { return b.s - a.s; });
      var counts = {};
      hits.forEach(function (h) { counts[h.it.k] = (counts[h.it.k] || 0) + 1; });
      if (kindF !== 'all' && !counts[kindF]) kindF = 'all';
      $('#sk').innerHTML = ['all'].concat(SEARCH_KINDS.filter(function (k) { return counts[k]; })).map(function (k) {
        return '<button class="seg-btn' + (kindF === k ? ' on' : '') + '" data-k="' + k + '">' + esc(t('sk_' + k)) + ' <span class="muted">' + (k === 'all' ? hits.length : counts[k]) + '</span></button>';
      }).join('');
      $all('#sk .seg-btn').forEach(function (b) { b.addEventListener('click', function () { kindF = b.dataset.k; run(); }); });
      var shown = hits.filter(function (h) { return kindF === 'all' || h.it.k === kindF; }).slice(0, 80);
      $('#scount').textContent = t('searchCount', { n: hits.length });
      $('#sres').innerHTML = shown.length ? '<ul class="search-list">' + shown.map(function (h) {
        var it = h.it;
        if (it.k === 'thinker') it.sub = lifespan(phil(it.id));
        return '<li><a class="card search-hit" href="' + it.href + '"><span class="sk-tag sk-' + it.k + '">' + esc(t('sk1_' + it.k)) + '</span>' +
          '<span class="sh-title">' + esc(L(it.title)) + '</span>' + (L(it.sub) ? '<span class="sh-sub small muted">' + esc(snippet(L(it.sub), 120)) + '</span>' : '') + '</a></li>';
      }).join('') + '</ul>' : '<p class="empty">' + esc(t('noMatches')) + '</p>';
    }
    var timer;
    $('#sq').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 120); });
    run();
    if (!q0) $('#sq').focus();
  }

  /* --- backup and restore --- */
  function backupCard() {
    var p = Store.current();
    var n = { notes: Store.items('ideas').length, maps: Store.items('maps').length, quotes: Store.items('quotes').length, answers: p.history.length };
    return '<div class="card backup" id="backup"><h3>' + esc(t('backupTitle')) + '</h3>' +
      '<p>' + esc(t('backupIntro')) + '</p>' +
      '<p class="small muted">' + esc(t('backupContains', n)) + '</p>' +
      '<h4>' + esc(t('backupStep1')) + '</h4>' +
      '<div class="btn-row"><button class="btn btn-primary" id="bk-file">⇩ ' + esc(t('backupDownload')) + '</button>' +
      '<button class="btn btn-ghost" id="bk-copy">' + esc(t('backupCopy')) + '</button></div>' +
      '<h4>' + esc(t('backupStep2')) + '</h4>' +
      '<div class="btn-row"><label class="btn btn-ghost">' + esc(t('backupOpenFile')) + '<input type="file" id="bk-open" accept="application/json,.json,text/plain" hidden></label></div>' +
      '<details class="bk-paste"><summary>' + esc(t('backupPasteToggle')) + '</summary>' +
      '<textarea id="bk-text" rows="4" placeholder="' + esc(t('backupPastePh')) + '"></textarea>' +
      '<button class="btn btn-ghost" id="bk-paste">' + esc(t('backupRestoreText')) + '</button></details>' +
      '<div id="bk-choose" class="bk-choose" hidden></div>' +
      '<p class="small muted">' + esc(t('backupTip')) + '</p></div>';
  }
  function bindBackup() {
    var p = Store.current();
    function fileName() { return 'encyclopaedia-moralis-backup-' + p.name.replace(/[^\w\u4e00-\u9fff-]+/g, '_') + '-' + Store.today() + '.json'; }
    $('#bk-file').addEventListener('click', function () { download(fileName(), new Blob([Store.exportJSON()], { type: 'application/json' })); });
    $('#bk-copy').addEventListener('click', function () {
      var txt = Store.exportJSON();
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast(t('backupCopied')); }, function () {
        $('.bk-paste').open = true; $('#bk-text').value = txt; $('#bk-text').select(); toast(t('backupCopyManual'));
      });
    });
    // After a backup is chosen, ask how to restore it.
    function offer(txt) {
      var b;
      try { b = Store.parseBackup(txt); } catch (e) { toast(t('importFailed')); return; }
      var box = $('#bk-choose');
      box.hidden = false;
      box.innerHTML = '<p><strong>' + esc(t('backupFound', { name: b.name, notes: (b.ideas || []).length, answers: (b.history || []).length })) + '</strong></p>' +
        '<div class="btn-row"><button class="btn btn-primary" id="bk-merge">' + esc(t('backupMerge')) + '</button>' +
        '<button class="btn btn-ghost" id="bk-replace">' + esc(t('backupReplace')) + '</button>' +
        '<button class="btn btn-ghost" id="bk-cancel">' + esc(t('cancel')) + '</button></div>' +
        '<p class="small muted">' + esc(t('backupMergeNote', { here: p.name })) + '</p>';
      box.scrollIntoView({ block: 'nearest' });
      $('#bk-merge').addEventListener('click', function () { Store.mergeJSON(txt); searchIndex = null; toast(t('backupMerged')); rerender(); });
      $('#bk-replace').addEventListener('click', function () {
        askConfirm(t('backupReplaceQ', { name: b.name }), function () { Store.importJSON(txt); toast(t('imported')); go('#/home'); });
      });
      $('#bk-cancel').addEventListener('click', function () { box.hidden = true; box.innerHTML = ''; });
    }
    $('#bk-open').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (f) f.text().then(offer);
      e.target.value = '';
    });
    $('#bk-paste').addEventListener('click', function () { offer($('#bk-text').value); });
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
