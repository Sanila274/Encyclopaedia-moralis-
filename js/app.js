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
  function decode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }   // a cut-off address must not break the page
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
  function catLink(id) { return '<a class="cat-link" href="#/dictionary?cat=' + id + '" title="' + esc(t('catAll')) + '">' + catTag(id) + '</a>'; }
  // a star that keeps an idea (c:), a thinker (p:) or a read (r:) among the bookmarks
  function isStarred(v) { return v.charAt(0) === 'c' ? Store.isBookmarked(v.slice(2)) : Store.isSaved(v.charAt(0), v.slice(2)); }
  function starButton(v, small) {
    var on = isStarred(v);
    return '<button type="button" class="' + (small ? 'star' : 'btn btn-ghost') + '" data-star="' + esc(v) + '"' + (small ? ' data-small="1" title="' + esc(t(on ? 'bookmarked' : 'bookmark')) + '"' : '') + ' aria-pressed="' + on + '">' + starLabel(on, small) + '</button>';
  }
  function starLabel(on, small) { return (on ? '★' : '☆') + (small ? '<span class="sr">' + esc(t(on ? 'bookmarked' : 'bookmark')) + '</span>' : ' ' + esc(t(on ? 'bookmarked' : 'bookmark'))); }
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-star]');
    if (!b) return;
    var v = b.dataset.star, on = v.charAt(0) === 'c' ? Store.toggleBookmark(v.slice(2)) : Store.toggleSaved(v.charAt(0), v.slice(2));
    b.innerHTML = starLabel(on, b.dataset.small);
    b.setAttribute('aria-pressed', on);
    if (b.dataset.small) b.title = t(on ? 'bookmarked' : 'bookmark');
    toast(t(on ? 'bookmarkAdded' : 'bookmarkRemoved'));
  });
  // a row of buttons that jump to a heading further down a long page
  function jumpBar(items) {
    return '<nav class="jump" aria-label="' + esc(t('treeJump')) + '">' + items.map(function (x) { return '<button type="button" class="chip" data-to="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('') + '</nav>';
  }
  view.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-to]'), to = b && document.getElementById(b.dataset.to);
    if (to) to.scrollIntoView({ block: 'start', behavior: 'auto' });
  });
  // An open dialog is closed when the page behind it changes (someone pressed Back, for example).
  var closeDialog = null;
  // a yes/no question in the app's own look, instead of the browser's confirm() box
  function askConfirm(msg, onYes, yesText, noText) {
    if (closeDialog) closeDialog();
    var before = document.activeElement, back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="card modal" role="alertdialog" aria-modal="true" aria-describedby="ask-text"><p id="ask-text">' + esc(msg) + '</p>' +
      '<div class="btn-row"><button class="btn btn-ghost" data-a="no">' + esc(noText || t('cancel')) + '</button>' +
      '<button class="btn btn-bad" data-a="yes">' + esc(yesText || t('confirmYes')) + '</button></div></div>';
    function close() {
      back.remove(); document.removeEventListener('keydown', key); closeDialog = null;
      if (before && before.isConnected && before.focus) before.focus({ preventScroll: true });
    }
    function key(e) { if (e.key === 'Escape') close(); }
    closeDialog = close;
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
    if (closeDialog) closeDialog();
    var i = 0, back = document.createElement('div');
    back.className = 'modal-back tour-back';
    function close() { back.remove(); document.removeEventListener('keydown', key); closeDialog = null; Store.setSetting('tourDone', true); }
    closeDialog = close;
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
  function toast(msg, ms) {
    $all('.toast').forEach(function (x) { x.remove(); });
    var el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('show'); }, 10);
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 300); }, ms || 2200);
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
    var ps = (philIds || []).map(phil).filter(Boolean);
    // The category can be named after the answer itself (Existentialism, for example). Then only the thinkers are shown.
    var tells = answerName && ps.length && [0, 1].some(function (i) { return c.n[i].toLowerCase().indexOf(answerName[i].toLowerCase()) >= 0; });
    if (!tells) parts.push([t('hintCategory', { x: c.n[0] }), EM.strings.zh.hintCategory.replace('{x}', c.n[1])]);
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
    var old = p.round, fields = { round: { v: 1, ids: ids, i: 0, seed: Math.random().toString(36).slice(2, 10), opts: opts, results: [], hint: false, cur: null, ts: Date.now() } };
    // a quiz half done is set aside, not lost (when there are two of them, the longer one is kept)
    if (begun(old) && !(roundLeft(p.roundOld) && p.roundOld.ids.length > old.ids.length)) fields.roundOld = old;
    Store.setFields(fields);
    go('#/play');
  }
  // How many questions of a quiz are still to be answered.
  function roundLeft(r) { return r && r.ids ? Math.max(0, r.ids.length - r.i - (r.cur && r.cur.ts ? 1 : 0)) : 0; }
  // Is there a quiz to come back to? One that was opened without answering or typing anything does not count.
  function begun(r) { return !!(roundLeft(r) && (r.results.length || r.i || (r.cur && (r.cur.typed || r.cur.chosen != null)))); }

  /* ---------- router & back button ---------- */
  // sessionStorage can be blocked; the site then only forgets your place when it is reloaded
  function sget(k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* blocked or full */ } }
  try { history.scrollRestoration = 'manual'; } catch (e) { /* old browser */ }   // we put the reader back ourselves

  // Every page we open is numbered in the browser's own history (history.state.em). That tells us for certain
  // whether someone went back, and gives each page its own scroll position and list length to come back to.
  var here = null;                        // the page on screen: { i: its number, h: its address }
  var places = sget('em.places') || {};   // number -> { h: address, y: scroll position, x: what the page itself remembers }
  var note = {};                          // the current page's own memory (how much of a list was open, for example)
  var flush = null;                       // set by a page with unsaved typing: stores it before the page goes away
  function number(i, h) { try { history.replaceState({ em: i }, '', h); } catch (e) { /* called too often */ } }
  // The link that was followed last and how far down the screen it was. Back puts it there again, even if the page has
  // become longer or shorter meanwhile (the home page may have a new "Continue" card at the top, for example).
  var followed = null;
  function linksTo(h) { return $all('a[href^="#/"]', view).filter(function (a) { return a.getAttribute('href') === h; }); }
  view.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]'), p = a;
    while (p && p !== view && !/fixed|sticky/.test(getComputedStyle(p).position)) p = p.parentElement;   // something that does not scroll along says nothing
    var h = a && a.getAttribute('href');
    followed = a && p === view ? { a: h, n: linksTo(h).indexOf(a), top: a.getBoundingClientRect().top, y: window.scrollY } : null;
  });
  function keepPlace() {
    if (!here) return;
    places[here.i] = { h: here.h, y: Math.round(window.scrollY), x: note, f: followed && followed.y === window.scrollY ? followed : null };
    sset('em.places', places);
  }
  function findPlace(kept) {
    var a = kept.f && linksTo(kept.f.a)[kept.f.n];
    window.scrollTo(0, a && a.getClientRects().length ? window.scrollY + a.getBoundingClientRect().top - kept.f.top : kept.y);
  }
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  // Show another page instead of this one, so that Back does not stop here again.
  function swap(h) { number(here ? here.i : 0, h); if (location.hash === h) route(); else location.replace(h); }
  // Leave a finished page (a saved or deleted note) for the page it belongs to.
  function leaveTo(h) { flush = null; if (here && places[here.i - 1] && places[here.i - 1].h === h) history.back(); else swap(h); }
  // The address of this page changes a little (a search word, for example) without opening a new one.
  function readdress(h) { if (here) { number(here.i, h); here.h = h; } }

  // Back to the page before this one, or to `home` when this is the first page of the visit (a shared link).
  function back(home) {
    var at = here;
    if (!at || at.i === 0) return swap(home);
    history.back();
    setTimeout(function () { if (here === at && !document.hidden) swap(home); }, 700);   // nothing there after all
  }
  document.getElementById('btn-back').addEventListener('click', function () { back(Store.current() ? '#/home' : '#/login'); });

  var routes = {
    login: viewLogin, home: viewHome, quiz: viewQuizSetup, play: viewPlay, summary: viewSummary,
    history: viewHistory, dictionary: viewDictionary, concept: viewConcept, philosophers: viewPhilosophers,
    philosopher: viewPhilosopher, timeline: viewTimeline, tree: viewTree, today: viewToday, reads: viewReads, mine: viewMine, progress: viewProgress, bookmarks: viewBookmarks,
    settings: viewSettings, about: viewAbout, yours: viewYours,
    explore: viewExplore, which: viewWhich, debates: viewDebates, debate: viewDebate, paths: viewPaths, path: viewPath, search: viewSearch
  };
  function routeName(h) { var n = h.replace(/^#\/?/, '').split('?')[0].split('/')[0] || 'home'; return routes.hasOwnProperty(n) ? n : 'home'; }
  // Somewhere else to go first: people without a name yet see the login page, and then the page they wanted.
  function redirect(h) {
    var n = routeName(h);
    if (!Store.current() && n !== 'login' && n !== 'about') { if (n !== 'home') sset('em.wanted', h); return '#/login'; }
    if (Store.current() && n === 'login') return '#/home';
    return '';
  }
  function enter() { var h = sget('em.wanted'); sset('em.wanted', null); swap(h || '#/home'); }

  function route(how) {
    how = how || {};
    var known = history.state && typeof history.state.em === 'number';
    var i = known ? history.state.em : here ? here.i + (how.stay ? 0 : 1) : 0;
    var h = location.hash || '#/home', instead = redirect(h);
    if (instead) h = instead;
    if (instead || !known) number(i, h);

    if (flush) flush();
    flush = null;
    if (!how.stay && closeDialog) closeDialog();
    if (listWatch) { listWatch.disconnect(); listWatch = null; }
    keepPlace();
    followed = null;
    if (!known) Object.keys(places).forEach(function (k) { if (+k >= i || +k < i - 80) delete places[k]; }); // a new page: later ones can no longer be reached
    var mine = here = { i: i, h: h };
    var kept = places[i] && places[i].h === h ? places[i] : null;   // we have been on this very page before
    note = kept && kept.x || {};

    var name = routeName(h);
    var arg = h.replace(/^#\/?/, '').split('?')[0].split('/').slice(1).join('/');
    applyChrome(name);
    view.className = 'view view-' + name;
    stopSpeaking();
    keyHandler = null;
    routes[name](arg);
    if (here !== mine) return;     // that page sent us on to another one, which is already drawn
    document.title = (view.dataset.title ? view.dataset.title + ' · ' : '') + 'Encyclopaedia Moralis';
    if (route.ready && !view.contains(document.activeElement) && !$('.modal-back')) view.focus({ preventScroll: true });
    if (kept) findPlace(kept); else window.scrollTo(0, 0);
    if (isManuscript() && animOn() && route.ready && !how.stay) Quill.turnPage();
    route.ready = true;
  }
  window.addEventListener('hashchange', function () { route(); });
  // Tapping the menu item of the page you are on takes you back to its top.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (!a || !here || a.getAttribute('href') !== here.h || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: animOn() ? 'smooth' : 'auto' });
  });
  // Phones may close the page while it is in the background, so everything is stored when it is hidden.
  function tuckAway() { if (flush) flush(); keepPlace(); }
  window.addEventListener('pagehide', tuckAway);
  document.addEventListener('visibilitychange', function () { if (document.hidden) tuckAway(); });
  Store.onSwitch = function () { route(); };
  Store.onSaveError = function () { if (!Store.onSaveError.told) { Store.onSaveError.told = true; setTimeout(function () { toast(t('saveFailed'), 7000); }, 50); } };

  /* Long lists are drawn a few screens at a time while the reader scrolls. The page remembers how much was shown,
     so coming back lands on the same spot. */
  var listWatch = null;
  function growList(box, items, html, step) {
    if (listWatch) { listWatch.disconnect(); listWatch = null; }
    var end = box.nextElementSibling && box.nextElementSibling.classList.contains('list-end') ? box.nextElementSibling : null;
    if (!end) {
      end = document.createElement('div');
      end.className = 'list-end';
      end.innerHTML = '<button type="button" class="btn btn-ghost">' + esc(t('showMore')) + '</button>';
      box.parentNode.insertBefore(end, box.nextSibling);
      end.firstChild.addEventListener('click', function () { end.more(); });
    }
    var n = 0;
    end.more = function (count) {
      var part = items.slice(n, n + (count || step));
      n += part.length;
      box.insertAdjacentHTML('beforeend', part.map(html).join(''));
      note.shown = n;
      end.hidden = n >= items.length;
      if (end.hidden && listWatch) { listWatch.disconnect(); listWatch = null; }
    };
    box.innerHTML = '';
    end.more(Math.max(step, note.shown || 0));
    if (!end.hidden && 'IntersectionObserver' in window) {
      listWatch = new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) return;
        end.more();
        if (listWatch) { listWatch.unobserve(end); listWatch.observe(end); }   // look again: the end may still be close
      }, { rootMargin: '1400px 0px' });
      listWatch.observe(end);
    }
  }

  /* ---------- page chrome ---------- */
  function applyTheme() {
    var st = Store.settings(), root = document.documentElement;
    root.setAttribute('data-theme', st.theme);
    root.setAttribute('lang', st.lang === 'zh' ? 'zh-CN' : 'en');
    root.setAttribute('data-size', st.size || 'm');
    root.classList.toggle('no-anim', !animOn());
    var tc = $('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', st.theme === 'manuscript' ? '#e1c896' : '#0e1015');   // the browser's own bar matches ours
  }
  // The menu: five headings. Explore and Yours have a page of their own and, on a computer, a list under the heading.
  var MENU = [
    { id: 'home', t: 'navHome' },
    { id: 'quiz', t: 'navQuiz', also: ['play', 'summary'] },
    { id: 'dictionary', t: 'navDictionary', also: ['concept'] },
    { id: 'explore', t: 'navExplore', also: ['philosopher', 'debate', 'path'],
      sub: [['which', 'whichTitle'], ['philosophers', 'navPhilosophers'], ['timeline', 'navTimeline'], ['tree', 'tabTree'], ['debates', 'debatesTitle'], ['paths', 'pathsTitle'], ['reads', 'readsTitle'], ['today', 'ideaOfDay']] },
    { id: 'yours', t: 'navYours', also: [],
      sub: [['mine', 'mineNotes'], ['mine/maps', 'mineMaps'], ['mine/quotes', 'mineQuotes'], ['bookmarks', 'bookmarks'], ['history', 'navHistory'], ['progress', 'navProgress'], ['settings', 'navSettings'], ['about', 'navAbout']] }
  ];
  // Phone menu icons: thin lines for the modern look, pen-and-ink drawings for the manuscript.
  var TAB_ICONS = {
    modern: {
      home: '<path d="M4 11.200L12 4.500l8 6.700V19a1 1 0 0 1-1 1h-4.600v-5.600H9.600V20H5a1 1 0 0 1-1-1z"/>',
      quiz: '<path d="M12 4.500v15M8.500 19.500h7M5 7.300h14M5 7.300L2.600 13.200h4.800zM19 7.300l-2.400 5.900h4.800zM2.600 13.200a2.400 2.400 0 0 0 4.800 0M16.600 13.200a2.400 2.400 0 0 0 4.800 0"/>',
      dictionary: '<path d="M12 7C10 5.400 7 5 3.500 5.400v12.400c3.500-.4 6.500 0 8.500 1.600 2-1.600 5-2 8.500-1.600V5.400C17 5 14 5.400 12 7zM12 7v12.400"/>',
      explore: '<circle cx="12" cy="12" r="8.500"/><path d="M15.700 8.300l-2.200 5.200-5.200 2.200 2.200-5.200z"/>',
      yours: '<circle cx="12" cy="8.500" r="3.700"/><path d="M4.800 19.700c.8-3.500 3.700-5.400 7.200-5.400s6.400 1.900 7.200 5.400"/>'
    },
    manuscript: {
      home: '<path d="M4.500 21V11.200C4.500 7 7.600 3.800 12 2.200c4.400 1.600 7.500 4.800 7.500 9V21M2.800 21.200h18.400"/><path class="solid" d="M8.600 21v-7.200c0-2.300 1.300-3.900 3.400-4.900 2.100 1 3.400 2.600 3.400 4.900V21z"/>',
      quiz: '<path d="M12 3.500v17M7.500 21h9M4.500 7c2.500-1.200 5-1.200 7.500 0 2.500-1.200 5-1.200 7.500 0M4.500 7l-2.500 6.200M4.500 7L7 13.200M19.500 7L17 13.200M19.500 7l2.500 6.200"/><path class="solid" d="M1.600 13.200h5.800a2.900 2.700 0 0 1-5.800 0zM16.600 13.200h5.800a2.900 2.700 0 0 1-5.800 0zM12 1.600l1.500 1.700L12 5l-1.500-1.700z"/>',
      dictionary: '<path d="M12 6.300C9.600 4.500 6.300 4 2.500 4.600v13.600c3.800-.6 7.100-.1 9.500 1.700 2.400-1.800 5.700-2.300 9.500-1.700V4.600c-3.800-.6-7.100-.1-9.500 1.700zM12 6.300v13.600"/><path class="fine" d="M5 11.200c1.700-.1 3.200.1 4.600.6M5 14c1.700-.1 3.200.1 4.600.6M19 8.400c-1.700-.1-3.200.1-4.600.6M19 11.200c-1.700-.1-3.200.1-4.600.6M19 14c-1.700-.1-3.200.1-4.600.6"/><path class="solid" d="M4.900 6.800h2.900v2.300H4.900z"/>',
      explore: '<path class="solid" d="M12 1.500l2.300 8.200 8.200 2.300-8.200 2.300L12 22.500l-2.300-8.200L1.500 12l8.200-2.300z"/><path d="M5.400 5.400l3.400 3.100M18.600 5.400l-3.400 3.100M5.400 18.600l3.400-3.100M18.600 18.600l-3.400-3.100"/>',
      yours: '<path class="solid" d="M21 2.500C13.600 3.300 8.600 7.900 7.300 15.400 13.400 14.900 18.400 10.700 21 2.500z"/><path d="M3 21.500C5.200 16.300 9 11.400 14.600 7.900M3 21.500h5.500"/>'
    }
  };
  function drawMenu(name, user) {
    var nav = $('#mainnav'), tabs = $('#tabbar'), key = user ? lang() + Store.settings().theme : '';
    if (nav.dataset.key !== key) {
      nav.dataset.key = tabs.dataset.key = key;
      nav.innerHTML = !user ? '' : MENU.map(function (m) {
        var a = '<a href="#/' + m.id + '" data-m="' + m.id + '"' + (m.sub ? ' aria-haspopup="true"' : '') + '>' + esc(t(m.t)) + (m.sub ? '<i class="nav-caret" aria-hidden="true"></i>' : '') + '</a>';
        return !m.sub ? a : '<div class="nav-group">' + a + '<div class="nav-sub">' + m.sub.map(function (x) { return '<a href="#/' + x[0] + '" data-p="' + x[0] + '">' + esc(t(x[1])) + '</a>'; }).join('') + '</div></div>';
      }).join('');
      var icons = TAB_ICONS[isManuscript() ? 'manuscript' : 'modern'];
      tabs.innerHTML = !user ? '' : MENU.map(function (m) {
        return '<a href="#/' + m.id + '" data-m="' + m.id + '"><svg viewBox="0 0 24 24" aria-hidden="true">' + icons[m.id] + '</svg><span>' + esc(t(m.t)) + '</span></a>';
      }).join('');
      nav.setAttribute('aria-label', t('menu')); tabs.setAttribute('aria-label', t('menu'));
    }
    var on = MENU.filter(function (m) { return m.id === name || (m.also || []).indexOf(name) >= 0 || (m.sub || []).some(function (x) { return x[0] === name; }); })[0];
    $all('[data-m]').forEach(function (a) {
      var hit = !!on && a.dataset.m === on.id;
      a.classList.toggle('active', hit);
      if (hit) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var path = (location.hash || '#/home').slice(2).split('?')[0];
    $all('[data-p]', nav).forEach(function (a) { a.classList.toggle('active', a.dataset.p === path); });
    // a list that is open under the mouse closes once something was chosen from it
    if (nav.matches(':hover') || nav.contains(document.activeElement)) nav.classList.add('shut');
  }
  $('#mainnav').addEventListener('mouseleave', function () { this.classList.remove('shut'); });
  $('#mainnav').addEventListener('focusin', function (e) { if (e.target.dataset.m) this.classList.remove('shut'); });
  $('#mainnav').addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    this.classList.add('shut');
    var g = e.target.closest('.nav-group'); if (g && e.target.dataset.p) { g.firstChild.focus(); this.classList.add('shut'); }
  });
  // How much of the screen the top bar covers, so that nothing we scroll to hides behind it.
  function measureBar() {
    var bar = $('#topbar'), stuck = getComputedStyle(bar).position === 'sticky';
    document.documentElement.style.setProperty('--bar-h', (stuck ? bar.offsetHeight : 0) + 'px');
  }
  if ('ResizeObserver' in window) new ResizeObserver(measureBar).observe($('#topbar'));
  window.addEventListener('resize', measureBar);

  function applyChrome(name) {
    applyTheme();
    var user = Store.current();
    document.body.classList.toggle('logged-out', !user);
    document.body.classList.toggle('playing', name === 'play');
    $('#btn-back').classList.toggle('off', name === 'home' || name === 'login');
    $('#btn-back span').textContent = t('back');
    $('#btn-back').setAttribute('aria-label', t('back'));
    drawMenu(name, user);
    var themeLabel = isManuscript() ? t('themeToModern') : t('themeToManuscript');
    var sp = themeLabel.indexOf(' ');
    $('#btn-theme').innerHTML = '<span class="tb-icon">' + esc(themeLabel.slice(0, sp)) + '</span> <span class="tb-text">' + esc(themeLabel.slice(sp + 1)) + '</span>';
    $('#btn-theme').title = t('switchTheme');
    $('#btn-theme').setAttribute('aria-label', t('switchTheme'));
    $('#btn-theme').classList.toggle('tb-new', !Store.settings().triedBoth);
    $('#btn-lang').textContent = lang() === 'zh' ? 'English' : '中文';
    $('#btn-search').title = t('searchTitle'); $('#btn-search').setAttribute('aria-label', t('searchTitle'));
    $('#btn-search').classList.toggle('active', name === 'search');
    $('#btn-lang').title = t('switchLanguage');
    var chip = $('#user-chip');
    chip.style.display = user ? '' : 'none';
    if (user) {
      chip.innerHTML = '<span class="avatar">' + esc(Array.from(user.name)[0].toUpperCase()) + '</span><span>' + esc(user.name) + '</span>';
      chip.title = t('navSettings'); chip.setAttribute('aria-label', t('navSettings') + ' · ' + user.name);
    }
    $('#footer').innerHTML = '<span>Encyclopaedia Moralis</span> · <span>' +
      esc(t('footerCount', { c: EM.concepts.length, p: Object.keys(EM.philosophers).length, s: EM.scenarios.length })) +
      '</span> · <a href="#/about">' + esc(t('navAbout')) + '</a> · <a href="#/settings">' + esc(t('navSettings')) + '</a>' +
      '<div class="footer-credit">© ' + new Date().getFullYear() + ' Encyclopaedia Moralis · ' + esc(t('madeBy', { n: 'Sanila.N.K' })) + '</div>';
    if (toTop) { toTop.title = t('toTop'); toTop.setAttribute('aria-label', t('toTop')); }
    measureBar();
  }
  function setTheme(th) {
    Store.setSetting('theme', th);
    Store.setSetting('triedBoth', true);
    rerender();
    if (isManuscript() && animOn()) Quill.turnPage();
  }
  $('#btn-theme').addEventListener('click', function () { setTheme(isManuscript() ? 'modern' : 'manuscript'); });
  $('#btn-lang').addEventListener('click', function () {
    Store.setSetting('lang', lang() === 'zh' ? 'en' : 'zh');
    rerender();
  });
  // draw the current page again, in the same place
  function rerender() { route({ stay: true }); }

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
      wantedLine() +
      '<p class="muted small">' + esc(t('loginNote')) + '</p>' +
      (names.length ? '' : '<button type="button" class="btn btn-ghost" id="login-guest">' + esc(t('lookAround')) + '</button>') +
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
      enter();
    });
    $all('.profile-btn').forEach(function (b) {
      b.addEventListener('click', function () { Store.login(b.dataset.name); enter(); });
    });
    if ($('#login-guest')) $('#login-guest').addEventListener('click', function () { Store.login(t('guestName')); enter(); });
    bindThemeLang();
    if (!touchOnly()) $('#login-name').focus();   // on a phone this would push the keyboard up before anyone has read the page
  }
  // Someone who opened a shared link is told that it comes next.
  function wantedLine() {
    var h = sget('em.wanted') || '', m = /^#\/(concept|philosopher|debate|path)\/([^?]+)/.exec(h), n = '';
    if (m) {
      var x = m[1] === 'concept' ? concept(m[2]) : m[1] === 'philosopher' ? phil(m[2]) : (m[1] === 'debate' ? EM.debates : EM.paths).filter(function (y) { return y.id === m[2]; })[0];
      n = x ? L(x.n || x.q) : '';
    }
    return n ? '<p class="login-next">' + esc(t('loginNext', { x: n })) + '</p>' : '';
  }
  function touchOnly() { return !!(window.matchMedia && window.matchMedia('(hover: none)').matches); }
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
      (isStandalone() ? '' : '<p class="small muted">' + esc(t('installTip')) + '</p>') + '</section>' + resumeCard() + '</article>';
    var pr = $('#today-practice');
    if (pr) pr.addEventListener('click', function () {
      var ids = scen.map(function (s) { return 'sc:' + s; });
      if (c.ex) ids.unshift('id:' + c.id);
      startSession(lastOpts(), ids);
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
      streak: Store.liveStreak(), best: p.streak.best, viewed: p.viewed.length, bookmarks: p.bookmarks.length + Store.saved('p').length + Store.saved('r').length };
  }

  function viewHome() {
    var p = Store.current();
    var st = stats();
    var c = conceptOfTheDay();
    setTitle(t('navHome'));
    var recent = p.history.slice(-3).reverse();
    var newHere = !p.history.length && !p.viewed.length && !Store.ideas().length;
    view.innerHTML =
      '<section class="home">' +
      '<div class="home-head"><h1>' + esc(t(newHere ? 'greetingNew' : 'greeting', { name: p.name })) + '</h1>' +
      '<p class="muted">' + esc(t('homeSub')) + '</p></div>' +
      resumeCard() + lookBanner() +
      '<div class="grid home-grid">' +
      '<a class="card cta cta-quiz" href="#/quiz"><span class="cta-icon">⚖</span><h2>' + esc(t('navQuiz')) + '</h2><p>' + esc(t('quizBlurb')) + '</p></a>' +
      '<a class="card cta cta-dict" href="#/dictionary"><span class="cta-icon">📖</span><h2>' + esc(t('navDictionary')) + '</h2><p>' + esc(t('dictBlurb', { n: EM.concepts.length })) + '</p></a>' +
      '<div class="card cotd"><div class="eyebrow"><a href="#/today">' + esc(t('conceptOfDay')) + ' →</a></div>' +
      '<h2><a href="#/concept/' + c.id + '">' + esc(L(c.n)) + '</a></h2><div class="sub">' + esc(other(c.n)) + '</div>' +
      catTag(c.c) + '<div class="cotd-text">' + prose(L(c.d)) + '</div>' +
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
      '</div></div>' +
      '<h2 class="home-more"><a href="#/explore">' + esc(t('homeMore')) + ' →</a></h2>' +
      '<div class="tile-grid tile-short">' + tileFor('which') + tileFor('mine') + ['debates', 'paths', 'philosophers', 'timeline', 'tree', 'reads'].map(tileFor).join('') + '</div></section>';
    bindThemeLang();
    if (!Store.settings().tourDone) setTimeout(function () { if (here && here.h === '#/home') showTour(); }, 400);
    var ld = $('#look-dismiss');
    if (ld) ld.addEventListener('click', function () { Store.setSetting('triedBoth', true); $('.look-banner').remove(); applyChrome('home'); });
  }
  function tile(href, icon, title, text, count, cls) {
    return '<a class="card tile' + (cls ? ' ' + cls : '') + '" href="' + href + '"><span class="cta-icon" aria-hidden="true">' + icon + '</span><span class="tile-text"><strong>' + esc(title) +
      (count ? ' <span class="tile-count">' + esc(count) + '</span>' : '') + '</strong><span class="tile-desc small">' + esc(text) + '</span></span></a>';
  }
  function tileFor(id) {
    var p = Store.current(), done = EM.paths.filter(function (pa) { return pathDone(pa.id).length; }).length, nMine = Store.ideas().length;
    switch (id) {
      case 'which': return tile('#/which', '🪞', t('whichTitle'), t('whichBlurb') + (p.which && phil(p.which.id) ? ' ' + t('whichYours', { name: L(phil(p.which.id).n) }) : ''), 0, 'tile-which');
      case 'mine': return tile('#/mine', '✒', t('navMine'), t('mineBlurb') + (nMine ? ' ' + t('mineCount', { n: nMine }) + (lang() === 'zh' ? '。' : '.') : ''));
      case 'debates': return tile('#/debates', '⚔', t('debatesTitle'), t('debatesBlurb', { n: EM.debates.length }));
      case 'paths': return tile('#/paths', '🧭', t('pathsTitle'), t('pathsBlurb', { n: EM.paths.length }) + (done ? ' ' + t('pathsStarted', { n: done }) : ''));
      case 'philosophers': return tile('#/philosophers', '🏛', t('navPhilosophers'), t('philBlurb', { n: Object.keys(EM.philosophers).length }));
      case 'timeline': return tile('#/timeline', '⏳', t('navTimeline'), t('timelineBlurb'));
      case 'tree': return tile('#/tree', '🌳', t('tabTree'), t('treeBlurb'));
      case 'reads': return tile('#/reads', '📜', t('readsTitle'), t('readsBlurb', { n: EM.reads.length }));
      case 'today': return tile('#/today', '🕯', t('ideaOfDay'), t('todayBlurb'));
    }
    return '';
  }
  // "Continue where you left off": the quiz, note, questionnaire or learning path that is still unfinished.
  function resumeCard() {
    var p = Store.current(), rows = [];
    var r = p.round, run = p.whichRun, drafts = Store.drafts();
    if (begun(r)) {
      rows.push(['#/play', '⚖', t('navQuiz'), t('questionNofM', { n: r.i + 1 + (r.cur && r.cur.ts ? 1 : 0), m: r.ids.length })]);
    }
    Object.keys(drafts).sort(function (a, b) { return drafts[b].ts - drafts[a].ts; }).slice(0, 2).forEach(function (k) {
      var d = drafts[k], q = k.indexOf('quote:') === 0, id = q ? k.slice(6) : k;
      if (id.indexOf('new') !== 0 && !Store.item(q ? 'quotes' : 'ideas', id)) return;
      rows.push([q ? '#/mine/quote/' + id : id === 'new' ? '#/mine/new' : '#/mine/' + id + '/edit', q ? '❝' : '✒', t(q ? 'resumeQuote' : 'resumeNote'), snippet(d.title || d.text || '…', 60)]);
    });
    if (run && (run.answers || []).length && (!p.which || JSON.stringify(run.answers) !== JSON.stringify(p.which.answers))) {
      rows.push(['#/which/go', '🪞', t('whichTitle'), t('resumeWhich', { n: run.answers.length })]);
    }
    var going = EM.paths.filter(function (pa) { var d = pathDone(pa.id).length; return d && d < pa.days.length; });
    var pa = going.filter(function (x) { return x.id === p.pathLast; })[0] || going[0];
    if (pa) rows.push(['#/path/' + pa.id, '🧭', L(pa.n), t('pathDay', { n: pa.days.findIndex(function (_, i) { return pathDone(pa.id).indexOf(i) < 0; }) + 1 })]);
    if (!rows.length) return '';
    return '<section class="card resume" aria-label="' + esc(t('resumeTitle')) + '"><div class="eyebrow">' + esc(t('resumeTitle')) + '</div>' + rows.slice(0, 4).map(function (x) {
      return '<a href="' + x[0] + '"><span class="cta-icon" aria-hidden="true">' + x[1] + '</span><span class="resume-text"><strong>' + esc(x[2]) + '</strong> <span class="small muted">' + esc(x[3]) + '</span></span><span class="resume-go" aria-hidden="true">→</span></a>';
    }).join('') + '</section>';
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
    var mark = histMark(h);
    var first = q.concepts[0] && concept(q.concepts[0]);
    return '<a class="hist-line" href="#/history/' + h.ts + '">' + mark + '<span class="hist-text">' + esc(snippet(L(q.scenario), 90)) + '</span>' +
      (first ? '<span class="muted small">' + esc(L(first.n)) + '</span>' : '') + '</a>';
  }
  function snippet(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  /* --- quiz setup --- */
  function lastOpts() { // the choices made last time
    var o = Store.current().quizOpts || {};
    return { type: o.type || 'mixed', cats: (o.cats || []).filter(function (c) { return EM.catById[c]; }), level: o.level || 'all', count: o.count || '10' };
  }
  function viewQuizSetup() {
    setTitle(t('navQuiz'));
    var o = lastOpts(), r = Store.current().round, left = begun(r) ? roundLeft(r) : 0;
    var catBtns = EM.cats.map(function (c) {
      var n = EM.concepts.filter(function (x) { return x.c === c.id; }).length;
      return '<button type="button" class="pill ' + (o.cats.indexOf(c.id) >= 0 ? 'on' : '') + '" data-cat="' + c.id + '" style="--cat:' + c.color + '">' +
        esc(L(c.n)) + ' <span class="muted">' + n + '</span></button>';
    }).join('');
    view.innerHTML =
      '<section class="quiz-setup"><h1>' + esc(t('quizTitle')) + '</h1><p class="muted">' + esc(t('quizIntro')) + '</p>' +
      (left ? '<div class="card quiz-open"><div><strong>' + esc(t('quizOpen')) + '</strong> <span class="muted">' + esc(t('questionNofM', { n: r.ids.length - left + 1, m: r.ids.length })) + '</span></div>' +
        '<div class="btn-row"><a class="btn btn-primary" href="#/play">' + esc(t('quizContinue')) + ' →</a><button type="button" class="btn btn-ghost" id="quiz-drop">' + esc(t('quizDrop')) + '</button></div></div>' : '') +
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
    $('#start').addEventListener('click', function () { Store.setField('quizOpts', o); startSession(JSON.parse(JSON.stringify(o))); });
    if ($('#quiz-drop')) $('#quiz-drop').addEventListener('click', function () { Store.setFields({ round: Store.current().roundOld || null, roundOld: null }); rerender(); });
  }

  /* --- quiz play --- */
  // The quiz in progress is part of the profile (p.round), so following a link, reloading or closing the app loses nothing.
  function viewPlay() {
    var p = Store.current(), r = p.round;
    if (!r || !r.ids || !r.ids.length) { swap(p.lastRound ? '#/summary' : '#/quiz'); return; }
    var qid = r.ids[r.i], q = qid && buildQuestion(qid, seeded(r.seed + qid));   // the same seed gives the same order of answers
    if (!qid) { finishRound(r); return; }
    if (!q) { r.i++; r.cur = null; saveRound(r); viewPlay(); return; }           // a question that no longer exists
    var cur = r.cur || (r.cur = { chosen: null, typed: '', ts: null });
    var entry = cur.ts ? p.history[Store.findAnswer(cur.ts, qid)] : null, last = r.i + 1 >= r.ids.length;
    if (cur.ts && !entry) cur.ts = null;
    setTitle(t('navQuiz'));
    var letters = 'ABCDEFGH';
    view.innerHTML =
      '<section class="play">' +
      '<div class="play-head"><span class="counter">' + esc(t('questionNofM', { n: r.i + 1, m: r.ids.length })) + '</span>' +
      '<div class="progress-bar"><i style="width:' + (100 * r.i / r.ids.length) + '%"></i></div>' +
      '<span class="play-tags">' + catTag(q.cat) + levelDots(q.level) + '</span></div>' +
      '<article class="card qcard">' +
      '<div class="eyebrow">' + esc(t(q.kind === 'scenario' ? 'scenario' : 'situation')) + '</div>' +
      '<div class="scenario dropcap">' + prose(L(q.scenario)) + '</div>' +
      ornament() +
      '<h2 class="question" id="q-ask">' + inline(L(q.question)) + '</h2>' +
      '<div class="options" role="radiogroup" aria-labelledby="q-ask">' +
      q.options.map(function (o, i) {
        return '<button type="button" class="option" role="radio" aria-checked="false" data-i="' + i + '"><span class="opt-letter">' + letters[i] + '</span><span class="opt-text">' + inline(L(o.label)) + '</span></button>';
      }).join('') +
      '</div>' +
      '<div class="hint-box" id="hint-box" hidden></div>' +
      '<label class="own-label" for="own">' + esc(t('ownAnswer')) + '</label>' +
      '<textarea id="own" rows="3" maxlength="2000" placeholder="' + esc(t('ownPlaceholder')) + '">' + esc(cur.typed || '') + '</textarea>' +
      '<p class="small muted kbd-help">' + esc(t('kbdHelp')) + '</p>' +
      '<div id="result"></div>' +
      '</article>' +
      // the buttons stay at the bottom of the screen, however long the question or the explanation is
      '<div class="play-bar" id="play-bar"></div></section>';

    var chosen = cur.chosen, done = !!entry, own = $('#own'), bar = $('#play-bar');
    function mark() {
      $all('.option').forEach(function (x, i) { var on = i === chosen; x.classList.toggle('chosen', on); x.setAttribute('aria-checked', on); });
    }
    function remember() { if (done) return; cur.chosen = chosen; cur.typed = own.value; saveRound(r); }
    $all('.option').forEach(function (b) {
      b.addEventListener('click', function () { if (done) return; chosen = +b.dataset.i; mark(); remember(); });
    });
    mark();
    var timer;
    own.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(remember, 500); });
    flush = function () { clearTimeout(timer); if (!done && own.value !== (cur.typed || '')) remember(); };

    function showHint(jump) {
      var box = $('#hint-box');
      box.hidden = false;
      box.innerHTML = '<strong>' + esc(t('hint')) + ':</strong> ' + q.hint.map(function (h) { return esc(L(h)); }).join(' · ');
      if (jump) box.scrollIntoView({ behavior: animOn() ? 'smooth' : 'auto', block: 'nearest' });
    }
    function nextQuestion() {
      flush = null; stopSpeaking();
      r.i++; r.cur = null; r.hint = false;
      if (r.i >= r.ids.length) { finishRound(r); return; }
      saveRound(r);
      viewPlay();
      window.scrollTo(0, 0);
      view.focus({ preventScroll: true });
      if (isManuscript() && animOn()) Quill.turnPage();
    }
    function drawBar() {
      if (!done) {
        bar.innerHTML = '<button type="button" class="btn btn-ghost" id="btn-hint">💡 ' + esc(t('hint')) + '</button>' +
          '<button type="button" class="btn btn-ghost" id="btn-skip">' + esc(t('skip')) + '</button>' +
          '<button type="button" class="btn btn-primary" id="btn-submit">' + esc(t('submit')) + '</button>';
        $('#btn-hint').addEventListener('click', function () { r.hint = true; saveRound(r); showHint(true); });
        $('#btn-skip').addEventListener('click', nextQuestion);
        $('#btn-submit').addEventListener('click', submit);
      } else {
        var v = entry.correct === true ? ['ok', '✓ ' + t('correct')] : entry.correct === false ? ['bad', '✗ ' + t('incorrect')] : ['pending', t('compareShort')];
        bar.innerHTML = '<span class="bar-verdict ' + v[0] + '">' + esc(v[1]) + '</span>' +
          '<button type="button" class="btn btn-primary" id="btn-next">' + esc(t(last ? 'finish' : 'next')) + ' →</button>';
        $('#btn-next').addEventListener('click', nextQuestion);
      }
    }
    function reveal(live) {
      mark();
      $all('.option').forEach(function (b, i) {
        b.disabled = true;
        if (i === q.answer) b.classList.add('correct');
        if (i === chosen && i !== q.answer) b.classList.add('wrong');
        // Once answered, each option links to what it names: its dictionary entry or its thinker.
        var a = optionLink(q.options[i]);
        if (a) b.insertAdjacentHTML('afterend', a);
      });
      own.disabled = true;
      if (!own.value) { own.hidden = true; $('.own-label').hidden = true; }
      $('.kbd-help').hidden = true;
      $('.progress-bar i').style.width = (100 * (r.i + 1) / r.ids.length) + '%';
      renderResult($('#result'), q, entry, live, drawBar);
      drawBar();
    }
    function submit() {
      if (done) return;
      var typed = own.value.trim();
      if (chosen === null && !typed) { toast(t('pickOrType')); return; }
      done = true;
      clearTimeout(timer);
      entry = {
        qid: qid, kind: q.kind, chosen: chosen,
        chosenLabel: chosen === null ? null : q.options[chosen].label,
        typed: typed, correct: chosen === null ? null : chosen === q.answer, hint: !!r.hint
      };
      Store.record(entry, q.concepts);
      r.results.push({ qid: qid, ts: entry.ts });
      r.cur = cur = { chosen: chosen, typed: typed, ts: entry.ts };
      saveRound(r);
      if (document.activeElement === own) own.blur();
      reveal(true);
      setTimeout(function () { var box = $('#result'); if (box) box.scrollIntoView({ behavior: animOn() ? 'smooth' : 'auto', block: 'start' }); }, 60);
    }
    if (r.hint) showHint();
    if (done) reveal(false); else drawBar();

    keyHandler = function (e) {
      if ($('.modal-back')) return;
      if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !done) submit();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var n = parseInt(e.key, 10), onControl = e.target.closest && e.target.closest('a, button:not(.option)');
      if (!done && n >= 1 && n <= q.options.length) $all('.option')[n - 1].click();
      else if (e.key === 'Enter' && onControl) return;      // Enter on a button or link does what that button or link does
      else if (!done && e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (done && (e.key === 'Enter' || e.key.toLowerCase() === 'n')) { e.preventDefault(); nextQuestion(); }
      else if (!done && e.key.toLowerCase() === 'h') $('#btn-hint').click();
    };
  }
  function saveRound(r) { r.ts = Date.now(); Store.setField('round', r); }
  function finishRound(r) {
    flush = null;
    var p = Store.current(), old = roundLeft(p.roundOld) ? p.roundOld : null;
    if (!r.results.length) { Store.setFields({ round: old, roundOld: null }); swap('#/quiz'); return; }   // everything was skipped
    Store.setFields({ lastRound: { opts: r.opts, n: r.ids.length, results: r.results, ts: Date.now() }, round: old, roundOld: null });
    swap('#/summary');
  }
  var keyHandler = null;
  document.addEventListener('keydown', function (e) {
    if (keyHandler && view.classList.contains('view-play')) keyHandler(e);
  });

  // The answer panel, shared by the quiz and the history review.
  function renderResult(box, q, entry, live, onMark) {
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
    if (entry.correct !== true && entry.correct !== false && entry.typed) {
      html += '<div class="self-mark" id="self-mark"><span>' + esc(t('selfMarkQ')) + '</span>' +
        '<button class="btn btn-ok" data-self="1">' + esc(t('iWasRight')) + '</button>' +
        '<button class="btn btn-bad" data-self="0">' + esc(t('iWasWrong')) + '</button></div>';
    }
    if (q.explain) html += '<div class="explain"><div class="eyebrow">' + esc(t('whyHeading')) + '</div>' + prose(L(q.explain)) + '</div>';
    html += '<div class="concept-cards"><div class="eyebrow">' + esc(t('whatIsItCalled')) + '</div>' +
      q.concepts.map(conceptMini).join('') + '</div>';
    box.innerHTML = '<div class="result">' + html + '</div>';
    var animate = isManuscript() && animOn() && live;
    function ink(id, text) { var el = $(id, box); return el ? Quill.write(el, text, { animate: animate }) : Promise.resolve(); }
    var first = ink('#ink-choice', entry.chosenLabel ? L(entry.chosenLabel).replace(/\*/g, '') : '');
    if (animate) first.then(function () { ink('#ink-typed', entry.typed); });
    else ink('#ink-typed', entry.typed);      // both at once, so the page has its full length before we scroll to a place in it
    $all('[data-self]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var ok = b.dataset.self === '1';
        Store.selfMark(Store.findAnswer(entry.ts, entry.qid), ok, q.concepts);
        entry.correct = ok;
        var sm = $('#self-mark', box);
        sm.innerHTML = '<span class="' + (ok ? 'ok' : 'bad') + '">' + esc(t(ok ? 'markedRight' : 'markedWrong')) + '</span>';
        if (onMark) onMark();
      });
    });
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
    var p = Store.current(), S = p.lastRound;
    if (!S) { swap('#/quiz'); return; }
    setTitle(t('summary'));
    var rows = S.results.map(function (r) { return p.history[Store.findAnswer(r.ts, r.qid)]; }).filter(Boolean);
    var right = rows.filter(function (h) { return h.correct === true; }).length;
    var wrong = rows.filter(function (h) { return h.correct === false; }).length;
    var pend = rows.length - right - wrong, skipped = S.n - S.results.length, left = begun(p.round) ? roundLeft(p.round) : 0;
    view.innerHTML = '<section class="summary"><h1>' + esc(t('summary')) + '</h1>' +
      (left ? '<div class="card quiz-open"><div><strong>' + esc(t('quizOpen')) + '</strong> <span class="muted">' + esc(t('questionNofM', { n: p.round.ids.length - left + 1, m: p.round.ids.length })) + '</span></div>' +
        '<div class="btn-row"><a class="btn btn-primary" href="#/play">' + esc(t('quizContinue')) + ' →</a></div></div>' : '') +
      '<div class="card"><div class="stat-row">' + statBox(right, t('correct')) + statBox(wrong, t('incorrect')) + (pend ? statBox(pend, t('selfJudged')) : '') + (skipped > 0 ? statBox(skipped, t('skipped')) : '') + '</div>' +
      '<p class="small muted">' + esc(t('summaryTip')) + '</p>' +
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
  function histMark(h) { return h.correct === true ? '<span class="ok">✓</span>' : h.correct === false ? '<span class="bad">✗</span>' : '<span class="pending">?</span>'; }
  // One answered question with its explanation, as it was after answering.
  function answerBody(body, h) {
    var q = buildQuestion(h.qid, seeded(h.qid));
    body.innerHTML = '<div class="scenario">' + prose(L(q.scenario)) + '</div><h3 class="question">' + inline(L(q.question)) + '</h3><div class="res"></div>' +
      '<button class="btn btn-ghost" data-again="' + esc(h.qid) + '">' + esc(t('tryAgain')) + '</button>';
    renderResult($('.res', body), q, h, false);
    $('[data-again]', body).addEventListener('click', function () { startSession(lastOpts(), [h.qid]); });
  }
  function viewHistory(arg) {
    var p = Store.current();
    if (arg) {
      var one = p.history.filter(function (h) { return String(h.ts) === arg; })[0];
      if (!one || !buildQuestion(one.qid, seeded(one.qid))) { swap('#/history'); return; }
      setTitle(t('navHistory'));
      view.innerHTML = '<section class="history"><div class="eyebrow"><a href="#/history">' + esc(t('navHistory')) + '</a></div>' +
        '<article class="card"><p class="small muted">' + esc(t('answeredOn', { d: fmtDate(one.ts) })) + '</p><div class="hist-one"></div></article></section>';
      answerBody($('.hist-one'), one);
      return;
    }
    setTitle(t('navHistory'));
    var all = p.history.slice().reverse();
    var list = all.filter(function (h) {
      if (histFilter === 'right') return h.correct === true;
      if (histFilter === 'wrong') return h.correct === false;
      if (histFilter === 'unmarked') return h.correct !== true && h.correct !== false;
      return true;
    });
    // questions whose latest answer was wrong; those answered rightly since are left out
    var seen = {}, wrongNow = [];
    all.forEach(function (h) { if (!seen[h.qid]) { seen[h.qid] = 1; if (h.correct === false) wrongNow.push(h.qid); } });
    view.innerHTML = '<section class="history"><h1>' + esc(t('navHistory')) + '</h1><p class="muted">' + esc(t('historyIntro')) + '</p>' +
      '<div class="toolbar"><div class="seg" id="hf">' +
      ['all', 'right', 'wrong', 'unmarked'].map(function (k) { return '<button class="seg-btn ' + (histFilter === k ? 'on' : '') + '" data-v="' + k + '">' + esc(t('hf_' + k)) + '</button>'; }).join('') +
      '</div>' + (wrongNow.length ? '<button class="btn btn-ghost" id="retry-wrong">' + esc(t('retryWrong')) + '</button>' : '') + '</div>' +
      (list.length ? '<div class="hist-cards" id="hist-cards"></div>' : '<p class="empty">' + esc(t('noHistory')) + '</p>') + '</section>';
    $all('#hf .seg-btn').forEach(function (b) { b.addEventListener('click', function () { histFilter = b.dataset.v; note = {}; rerender(); }); });
    if ($('#retry-wrong')) $('#retry-wrong').addEventListener('click', function () { startSession({ type: 'mixed', cats: [], level: 'all', count: '10' }, wrongNow.slice(0, 30)); });
    if (!list.length) return;
    var opened = note.open || (note.open = []);     // the questions that are open, so that Back finds them open again
    function fill(d) {
      if (d.dataset.filled) return;
      d.dataset.filled = '1';
      answerBody($('.hist-body', d), p.history.filter(function (h) { return String(h.ts) === d.dataset.ts; })[0]);
    }
    growList($('#hist-cards'), list, function (h) {
      var q = buildQuestion(h.qid, seeded(h.qid));
      return !q ? '' : '<details class="card hist-card" data-ts="' + h.ts + '"' + (opened.indexOf(String(h.ts)) >= 0 ? ' open' : '') + '><summary>' + histMark(h) +
        '<span class="hist-text">' + esc(snippet(L(q.scenario), 140)) + '</span><span class="muted small">' + esc(fmtDate(h.ts)) + '</span></summary>' +
        '<div class="hist-body"></div></details>';
    }, 40);
    $all('#hist-cards details[open]').forEach(fill);
    $('#hist-cards').addEventListener('toggle', function (e) {
      var d = e.target, at = opened.indexOf(d.dataset.ts);
      if (!d.dataset.ts) return;
      if (d.open) { fill(d); if (at < 0) opened.push(d.dataset.ts); } else if (at >= 0) opened.splice(at, 1);
    }, true);
  }

  /* --- dictionary --- */
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function searchText(c) {
    if (!c._s) {
      var ps = (c.p || []).map(function (id) { var p = phil(id); return p ? p.n.join(' ') : ''; }).join(' ');
      c._s = norm([c.n.join(' '), (c.aka || []).join(' '), c.d.join(' '), ps].join(' '));
    }
    return c._s;
  }
  // Entries in the order of their names, worked out once for each language ("The Golden Rule" is filed under G).
  var nameOrder = {};
  var PINYIN = [['A', '阿'], ['B', '八'], ['C', '嚓'], ['D', '哒'], ['E', '妸'], ['F', '发'], ['G', '旮'], ['H', '哈'], ['J', '讥'], ['K', '咔'], ['L', '垃'], ['M', '痳'], ['N', '拏'], ['O', '噢'],
    ['P', '妑'], ['Q', '七'], ['R', '呥'], ['S', '扨'], ['T', '它'], ['W', '穵'], ['X', '夕'], ['Y', '丫'], ['Z', '帀']];   // the first character of each letter in pinyin order
  function filedUnder(c) { return L(c.n).replace(/^The /, '').replace(/^[\s"'“”‘’«»(（《「ʿʾ]+/, ''); }
  function namesInOrder() {
    var k = lang(), zh = k === 'zh';
    if (!nameOrder[k]) {
      var coll = new Intl.Collator(zh ? 'zh-CN' : 'en');
      var pinyin = zh && Intl.Collator.supportedLocalesOf(['zh-CN']).length > 0;
      var list = EM.concepts.map(function (c) {
        var key = filedUnder(c), ch = norm(key).charAt(0).toUpperCase(), letter = /[A-Z]/.test(ch) ? ch : '';
        if (!letter && pinyin && CJK.test(ch)) PINYIN.forEach(function (x) { if (coll.compare(ch, x[1]) >= 0) letter = x[0]; });
        return { c: c, key: key, letter: letter };
      }).sort(function (a, b) { return coll.compare(a.key, b.key); });
      var letters = {}, byId = {};
      list.forEach(function (x) { if (x.letter) letters[x.letter] = 1; byId[x.c.id] = x.letter; });
      nameOrder[k] = { list: list.map(function (x) { return x.c; }), letters: Object.keys(letters).sort(), of: byId };
    }
    return nameOrder[k];
  }
  // How well an entry answers a search: 0 = its name starts with the word, 4 = the word is only in its definition.
  function searchRank(c, q) {
    if (!c._n) { c._n = norm(c.n.join(' | ')); c._a = norm((c.aka || []).join(' | ')); }
    var at = c._n.indexOf(q);
    if (at === 0 || (at > 0 && c._n.slice(at - 2, at) === '| ') || c._n.indexOf('the ' + q) === 0) return 0;
    if (at > 0) return /[\s(（“"-]/.test(c._n.charAt(at - 1)) ? 1 : 2;
    return c._a.indexOf(q) >= 0 ? 3 : 4;
  }
  function conceptCard(c) {
    return '<a class="concept-card" href="#/concept/' + c.id + '" style="--cat:' + (cat(c.c).color || '') + '">' +
      '<div class="cc-top">' + catTag(c.c) + levelDots(c.l) + (Store.isBookmarked(c.id) ? '<span class="bm">★</span>' : '') + (Store.isMastered(c.id) ? '<span class="mastered-dot" title="' + esc(t('mastered')) + '">✓</span>' : '') + '</div>' +
      '<h3>' + esc(L(c.n)) + '</h3><div class="sub">' + esc(other(c.n)) + '</div>' +
      '<p>' + esc(snippet(L(c.d).replace(/\*/g, ''), lang() === 'zh' ? 75 : 150)) + '</p></a>';
  }
  var dictSort = 'az';
  function viewDictionary() {
    setTitle(t('navDictionary'));
    // what was searched and chosen belongs to this visit of the page: Back brings it back, a fresh visit starts with everything
    var from = /[?&]cat=([\w-]+)/.exec(location.hash);
    var dict = note.dict || (note.dict = { q: '', cat: from && EM.catById[from[1]] ? from[1] : 'all', level: 'all', letter: '', marked: false });
    var order = namesInOrder(), count = {};
    EM.concepts.forEach(function (c) { count[c.c] = (count[c.c] || 0) + 1; });
    if (order.letters.indexOf(dict.letter) < 0) dict.letter = '';
    view.innerHTML = '<section class="dictionary"><div class="dict-head"><h1>' + esc(t('navDictionary')) + '</h1>' +
      '<p class="muted">' + esc(t('dictIntro', { n: EM.concepts.length })) + '</p></div>' +
      '<div class="dict-layout"><aside class="dict-side card">' +
      '<input type="search" id="dq" placeholder="' + esc(t('searchPlaceholder')) + '" aria-label="' + esc(t('searchPlaceholder')) + '" value="' + esc(dict.q) + '" autocomplete="off" enterkeyhint="search">' +
      '<div class="dict-pick"><select id="dc" aria-label="' + esc(t('categories')) + '"><option value="all">' + esc(t('allCategories')) + '</option>' +
      EM.cats.map(function (c) { return '<option value="' + c.id + '">' + esc(L(c.n)) + ' (' + (count[c.id] || 0) + ')</option>'; }).join('') + '</select>' +
      '<button type="button" class="btn btn-ghost" id="dmore" aria-expanded="false" aria-controls="dfilters">' + esc(t('filters')) + '</button></div>' +
      '<div class="cat-pick"><h4>' + esc(t('categories')) + '</h4><div class="cat-list">' +
      '<button class="cat-item" data-c="all">' + esc(t('allCategories')) + ' <span>' + EM.concepts.length + '</span></button>' +
      EM.cats.map(function (c) {
        return '<button class="cat-item" data-c="' + c.id + '" style="--cat:' + c.color + '"><i></i>' + esc(L(c.n)) + ' <span>' + (count[c.id] || 0) + '</span></button>';
      }).join('') + '</div></div>' +
      '<div class="dict-filters" id="dfilters"><h4>' + esc(t('difficulty')) + '</h4><select id="dl" aria-label="' + esc(t('difficulty')) + '"><option value="all">' + esc(t('allLevels')) + '</option>' +
      [1, 2, 3].map(function (l) { return '<option value="' + l + '">' + esc(levelName(l)) + '</option>'; }).join('') + '</select>' +
      '<h4>' + esc(t('sortBy')) + '</h4><select id="ds" aria-label="' + esc(t('sortBy')) + '">' +
      ['az', 'cat', 'level'].map(function (k) { return '<option value="' + k + '">' + esc(t('sort_' + k)) + '</option>'; }).join('') + '</select>' +
      '<label class="check"><input type="checkbox" id="dm"> ' + esc(t('onlyBookmarks')) + '</label></div>' +
      '</aside><div class="dict-main">' +
      (order.letters.length > 1 ? '<div class="az" id="daz" role="group" aria-label="' + esc(t('letters')) + '"><button type="button" data-l="">' + esc(t('hf_all')) + '</button>' +
        order.letters.map(function (l) { return '<button type="button" data-l="' + l + '">' + l + '</button>'; }).join('') + '</div>' : '') +
      '<div class="dict-line"><p class="muted small" id="dcount" role="status"></p><button type="button" class="btn btn-ghost btn-sm" id="dclear" hidden>✕ ' + esc(t('clearFilters')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="drandom">' + esc(t('openRandom')) + '</button></div>' +
      '<div class="concept-grid" id="dgrid"></div></div></div></section>';
    var list = [];
    function draw() {
      var q = norm(dict.q.trim());
      list = order.list.filter(function (c) {
        if (dict.cat !== 'all' && c.c !== dict.cat) return false;
        if (dict.level !== 'all' && String(c.l || 1) !== String(dict.level)) return false;
        if (dict.letter && order.of[c.id] !== dict.letter) return false;
        if (dict.marked && !Store.isBookmarked(c.id)) return false;
        return !q || searchText(c).indexOf(q) >= 0;
      });
      if (dictSort === 'cat') { var at = {}; EM.cats.forEach(function (c, i) { at[c.id] = i; }); list.sort(function (a, b) { return at[a.c] - at[b.c]; }); }
      if (dictSort === 'level') list.sort(function (a, b) { return (a.l || 1) - (b.l || 1); });
      if (q) list = list.map(function (c) { return [searchRank(c, q), c]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }); // best matches first
      $('#dcount').textContent = t('showingN', { n: list.length });
      $('#dc').value = dict.cat; $('#dl').value = dict.level; $('#ds').value = dictSort; $('#dm').checked = dict.marked;
      $all('.cat-item').forEach(function (x) { x.classList.toggle('on', x.dataset.c === dict.cat); });
      $all('#daz button').forEach(function (x) { var on = x.dataset.l === dict.letter; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      var extra = (dict.level !== 'all') + dict.marked + (dictSort !== 'az');
      $('#dmore').innerHTML = esc(t('filters')) + (extra ? ' <span class="tile-count">' + extra + '</span>' : '');
      $('#dclear').hidden = !(q || dict.cat !== 'all' || dict.level !== 'all' || dict.letter || dict.marked);
      $('#drandom').hidden = list.length < 2;
      $('#dgrid').className = list.length ? 'concept-grid' : '';
      if (list.length) growList($('#dgrid'), list, conceptCard, 60);
      else {
        growList($('#dgrid'), [], String, 60);
        $('#dgrid').innerHTML = '<p class="empty">' + esc(t(dict.marked && !q ? 'noBookmarks' : 'noMatches')) + (q ? '<br><a class="btn btn-ghost" href="#/search?q=' + encodeURIComponent(dict.q.trim()) + '">' + esc(t('searchAll')) + '</a>' : '') + '</p>';
      }
    }
    function changed() { // new choices start again at the top of the list
      note.shown = 0; draw();
      var top = $('.dict-main').getBoundingClientRect().top;
      if (top < 0) $('.dict-main').scrollIntoView({ block: 'start', behavior: 'auto' });
    }
    var timer;
    $('#dq').addEventListener('input', function (e) { dict.q = e.target.value; clearTimeout(timer); timer = setTimeout(function () { if ($('#dgrid')) changed(); }, 120); });
    $('#dq').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });   // puts the phone keyboard away
    $all('.cat-item').forEach(function (b) { b.addEventListener('click', function () { dict.cat = b.dataset.c; changed(); }); });
    $('#dc').addEventListener('change', function (e) { dict.cat = e.target.value; changed(); });
    $('#dl').addEventListener('change', function (e) { dict.level = e.target.value; changed(); });
    $('#ds').addEventListener('change', function (e) { dictSort = e.target.value; changed(); });
    $('#dm').addEventListener('change', function (e) { dict.marked = e.target.checked; changed(); });
    $all('#daz button').forEach(function (b) { b.addEventListener('click', function () { dict.letter = b.dataset.l === dict.letter ? '' : b.dataset.l; changed(); }); });
    $('#dmore').addEventListener('click', function () { var on = $('#dfilters').classList.toggle('open'); this.setAttribute('aria-expanded', on); });
    $('#dclear').addEventListener('click', function () { dict.q = $('#dq').value = ''; dict.cat = dict.level = 'all'; dict.letter = ''; dict.marked = false; changed(); });
    $('#drandom').addEventListener('click', function () { go('#/concept/' + list[Math.floor(Math.random() * list.length)].id); });
    draw();
    warmSearch();
  }
  // Prepares the texts to search in small steps while nothing else is happening, so the first letter typed is not slow.
  function warmSearch() {
    var i = 0, idle = window.requestIdleCallback || function (f) { return setTimeout(f, 60); };
    if (warmSearch.done) return;
    warmSearch.done = true;
    (function step() {
      EM.concepts.slice(i, i + 25).forEach(function (c) { searchText(c); searchRank(c, ' '); });
      i += 25;
      if (i < EM.concepts.length) idle(step);
    })();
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
  // an old or mistyped link
  function nothingHere(list, name) {
    setTitle(t('notFound'));
    view.innerHTML = '<div class="empty"><p>' + esc(t('notFound')) + '</p><div class="btn-row"><a class="btn btn-ghost" href="#/' + list + '">' + esc(t(name)) + '</a>' +
      '<a class="btn btn-ghost" href="#/search">' + esc(t('searchAll')) + '</a></div></div>';
  }
  function viewConcept(id) {
    var c = concept(id);
    if (!c) { nothingHere('dictionary', 'navDictionary'); return; }
    Store.markViewed(id);
    setTitle(L(c.n));
    var m = Store.current().mastery[id];
    var scen = EM.scenariosByConcept[id] || [];
    var usedBy = EM.concepts.filter(function (o) { return o.id !== id && ((o.r || []).indexOf(id) >= 0); }).map(function (o) { return o.id; });
    var related = (c.r || []).concat(usedBy.filter(function (x) { return (c.r || []).indexOf(x) < 0; }));
    var opposed = (c.o || []).concat(EM.concepts.filter(function (o) { return (o.o || []).indexOf(id) >= 0 && (c.o || []).indexOf(o.id) < 0; }).map(function (o) { return o.id; }));
    view.innerHTML = '<article class="entry">' +
      '<div class="entry-head card">' +
      '<div class="entry-meta">' + catLink(c.c) + levelDots(c.l) + '<span class="muted small">' + esc(levelName(c.l)) + '</span></div>' +
      '<h1 class="entry-title">' + esc(L(c.n)) + '</h1><div class="sub big">' + esc(other(c.n)) + '</div>' +
      (akaFor(c.aka).length ? '<div class="aka muted small">' + esc(t('alsoKnownAs')) + ': ' + esc(akaFor(c.aka).join(' · ')) + '</div>' : '') +
      '<div class="btn-row">' +
      starButton('c:' + id) +
      (c.ex || scen.length ? '<button class="btn btn-primary" id="practice">' + esc(t('practiceThis')) + '</button>' : '') +
      '<a class="btn btn-ghost" href="#/mine/new?k=' + id + '">✒ ' + esc(t('pathNote')) + '</a>' +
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
      notesAbout(id) +
      sourcesCard(c.n[0], c.n[1], c.p || [], true, c.c) +
      '</div>' + pagerFor(id) + '</article>';
    bindTools(L(c.n), function () { return [L(c.n), L(c.d), c.ex ? t('example') + '. ' + L(c.ex) : '']; });
    var pr = $('#practice');
    if (pr) pr.addEventListener('click', function () {
      var ids = scen.map(function (s) { return 'sc:' + s; });
      if (c.ex) ids.unshift('id:' + id);
      startSession(lastOpts(), ids);
    });
  }
  // the person's own notes that mention this idea or thinker
  function notesAbout(v) {
    var mine = Store.items('ideas').filter(function (x) { return (x.links || []).indexOf(v) >= 0; });
    return mine.length ? '<section class="card"><h2>' + esc(t('yourNotes')) + '</h2><div class="chips">' + mine.map(function (x) { return linkChip('n:' + x.id); }).join('') + '</div></section>' : '';
  }
  function pagerFor(id) {
    var list = EM.concepts.filter(function (c) { return c.c === concept(id).c; });
    var i = list.findIndex(function (c) { return c.id === id; });
    var prev = list[i - 1], next = list[i + 1];
    return '<nav class="pager" aria-label="' + esc(L(cat(concept(id).c).n)) + '">' +
      (prev ? '<a class="btn btn-ghost" rel="prev" href="#/concept/' + prev.id + '">← <span>' + esc(L(prev.n)) + '</span></a>' : '<span></span>') +
      (next ? '<a class="btn btn-ghost" rel="next" href="#/concept/' + next.id + '"><span>' + esc(L(next.n)) + '</span> →</a>' : '<span></span>') + '</nav>';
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
    if (!x) { swap('#/mine'); return; }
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
      askConfirm(t('mineDeleteQ'), function () { Store.deleteItem('ideas', x.id); Store.setDraft(x.id, null); leaveTo('#/mine'); }, t('mineDelete'));
    });
  }
  // Writing that is not saved yet is kept as a draft while it is typed, so that Back, a phone call or a closed
  // app loses nothing. `read` gives the fields as they are now, `clean` the fields as they were last saved.
  function keepDraft(key, read, clean) {
    var timer, base = JSON.stringify(clean);
    function changed() { return JSON.stringify(read()) !== base; }
    function store() { clearTimeout(timer); Store.setDraft(key, changed() ? read() : null); }
    flush = store;
    return {
      touch: function () { clearTimeout(timer); timer = setTimeout(store, 600); },
      changed: changed,
      drop: function () { clearTimeout(timer); flush = null; Store.setDraft(key, null); }
    };
  }
  function draftLine(d) {
    return !d ? '' : '<div class="note-line draft-line"><span>' + esc(t('draftBack', { d: fmtDate(d.ts) })) + '</span> <button type="button" class="btn btn-ghost btn-sm" id="draft-drop">' + esc(t('draftDrop')) + '</button></div>';
  }
  function noteEditor(x) {
    var draft = x ? JSON.parse(JSON.stringify(x)) : { title: '', text: '', book: mineBook, links: [] };
    draft.links = draft.links || [];
    var about = !x && (/[?&]k=((?:p:)?[\w-]+)/.exec(location.hash) || [])[1];   // "write a note" on an idea or a thinker links the note to it
    if (about && linkName(about)) draft.links.push(about);
    function fields(o) { return { title: o.title || '', text: o.text || '', book: o.book || '', links: (o.links || []).slice() }; }
    var key = x ? x.id : 'new', saved = fields(draft), kept = Store.drafts()[key];
    if (kept) {
      ['title', 'text', 'book'].forEach(function (k) { draft[k] = kept[k] || ''; });
      draft.links = (kept.links || []).slice();
      if (about && linkName(about) && draft.links.indexOf(about) < 0) draft.links.push(about);
    }
    var books = [];
    Store.items('ideas').forEach(function (n) { if (n.book && books.indexOf(n.book) < 0) books.push(n.book); });
    setTitle(x ? t('mineEdit') : t('mineNew'));
    view.innerHTML = '<section class="card idea-editor">' +
      '<div class="eyebrow"><a href="#/mine">' + esc(t('navMine')) + '</a></div>' +
      '<h1>' + esc(x ? t('mineEdit') : t('mineNew')) + '</h1>' + draftLine(kept) +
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
      '<button type="button" class="btn btn-ghost" id="icancel">' + esc(t('cancel')) + '</button><span class="small muted" id="ikept">' + esc(t('draftKept')) + '</span></div></section>';
    var home = x ? '#/mine/' + x.id : '#/mine';
    var keep = keepDraft(key, function () { return { title: $('#it').value, text: $('#ix').value, book: $('#ib').value, links: draft.links.slice() }; }, saved);
    ['it', 'ib', 'ix'].forEach(function (f) { $('#' + f).addEventListener('input', keep.touch); });
    if ($('#draft-drop')) $('#draft-drop').addEventListener('click', function () { keep.drop(); rerender(); });
    $('#icancel').addEventListener('click', function () {
      if (!keep.changed()) { keep.drop(); back(home); return; }
      askConfirm(t('draftCancelQ'), function () { keep.drop(); back(home); }, t('draftDrop'), t('draftStay'));
    });
    function chips() {
      $('#ichips').innerHTML = draft.links.map(function (v, i) {
        return '<span class="chip idea-chip">' + esc(linkName(v)) + ' <button type="button" aria-label="×" data-rm="' + i + '">×</button></span>';
      }).join('');
      $all('[data-rm]').forEach(function (b) { b.addEventListener('click', function () { draft.links.splice(+b.dataset.rm, 1); chips(); keep.touch(); }); });
    }
    chips();
    linkSearch($('#il'), $('#isugg'), function () { return draft.links.concat(x ? ['n:' + x.id] : []); },
      function (v) { draft.links.push(v); chips(); keep.touch(); $('#il').focus(); }, true);
    $('#isave').addEventListener('click', function () {
      draft.title = $('#it').value.trim().slice(0, 200); draft.text = $('#ix').value.slice(0, 50000);
      draft.book = $('#ib').value.trim().slice(0, 60);
      if (!draft.title && !draft.text.trim()) { toast(t('mineNeedText')); return; }
      var done = Store.saveItem('ideas', draft);
      keep.drop();
      toast(t('mineSaved'));
      if (x) leaveTo(home); else swap('#/mine/' + done.id);
    });
    if (!x && !touchOnly()) $('#it').focus();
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
      go('#/mine/map/' + m.id);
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
    if (!m) { swap('#/mine/maps'); return; }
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
    $('#map-del').addEventListener('click', function () { askConfirm(t('mapDeleteMapQ'), function () { Store.deleteItem('maps', m.id); leaveTo('#/mine/maps'); }, t('mineDelete')); });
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
    var sheet = document.getElementById('web-fonts');   // the list of fonts itself may still be on its way
    var listed = !sheet || sheet.media !== 'print' ? Promise.resolve() : new Promise(function (ok) { sheet.addEventListener('load', ok); sheet.addEventListener('error', ok); setTimeout(ok, 8000); });
    return listed.then(function () { return Promise.all(['IM Fell English', 'IM Fell English SC', 'UnifrakturMaguntia', 'Homemade Apple', 'Inter', 'Noto Serif SC', 'Ma Shan Zheng'].map(function (f) {
      return document.fonts.load('40px "' + f + '"').catch(function () {});
    })); }).catch(function () {});
  }
  function quoteMaker(arg) {
    var id = arg, qs = location.hash.split('?')[1] || '';   // the router drops the query, so read it here
    var existing = id !== 'new' ? Store.item('quotes', id) : null;
    if (id !== 'new' && !existing) { swap('#/mine/quotes'); return; }
    var fromNote = /(?:^|&)n=([\w]+)/.exec(qs);
    var note0 = fromNote && Store.item('ideas', fromNote[1]);   // made from one of the person's notes
    var q = existing ? JSON.parse(JSON.stringify(existing)) : {
      text: note0 ? snippet(note0.text || note0.title, 400) : '', who: Store.current().name, work: '',
      border: isManuscript() ? 'illuminated' : 'laurel', paper: isManuscript() ? 'parchment' : 'night', font: isManuscript() ? 'print' : 'modern'
    };
    function fields() { return { text: q.text, who: q.who, work: q.work || '', border: q.border, paper: q.paper, font: q.font }; }
    var key = 'quote:' + (existing ? existing.id : note0 ? 'new?n=' + note0.id : 'new'), saved = fields(), kept = Store.drafts()[key];
    if (kept) Object.keys(saved).forEach(function (k) { if (kept[k] !== undefined) q[k] = kept[k]; });
    var famous = allQuotes();
    setTitle(t('quoteNew'));
    function opts(list, cur, prefix) {
      return list.map(function (v) { return '<button type="button" data-' + prefix + '="' + v + '" class="seg-btn' + (cur === v ? ' on' : '') + '">' + esc(t(prefix + '_' + v)) + '</button>'; }).join('');
    }
    view.innerHTML = '<section class="mine quote-maker">' +
      '<div class="eyebrow"><a href="#/mine/quotes">' + esc(t('navMine')) + ' · ' + esc(t('mineQuotes')) + '</a></div>' +
      '<h1>' + esc(t('quoteNew')) + '</h1>' + draftLine(kept) +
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
    var cv = $('#qcv'), keep = keepDraft(key, fields, saved);
    if ($('#draft-drop')) $('#draft-drop').addEventListener('click', function () { keep.drop(); rerender(); });
    function redraw() { drawQuote(cv, q); }
    function edited() { redraw(); keep.touch(); }
    quoteFontsReady().then(redraw);
    redraw();
    ['qtext', 'qwho', 'qwork'].forEach(function (fid) {
      $('#' + fid).addEventListener('input', function (e) { q[{ qtext: 'text', qwho: 'who', qwork: 'work' }[fid]] = e.target.value; edited(); });
    });
    ['border', 'paper', 'font'].forEach(function (k) {
      $all('[data-' + k + ']').forEach(function (b) {
        b.addEventListener('click', function () {
          q[k] = b.dataset[k];
          $all('[data-' + k + ']').forEach(function (x) { x.classList.toggle('on', x === b); });
          edited();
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
          pick.value = ''; $('#qsugg').innerHTML = ''; edited();
        });
      });
    });
    $('#qsave').addEventListener('click', function () {
      if (!q.text.trim()) { toast(t('mineNeedText')); return; }
      var done = Store.saveItem('quotes', q);
      keep.drop();
      toast(t('mineSaved'));
      if (!existing) swap('#/mine/quote/' + done.id); else rerender();
    });
    $('#qdl').addEventListener('click', function () {
      cv.toBlob(function (b) { download('quote-' + new Date().toISOString().slice(0, 10) + '.png', b); });
    });
    if (existing) $('#qdel').addEventListener('click', function () {
      askConfirm(t('mineDeleteQ'), function () { Store.deleteItem('quotes', existing.id); keep.drop(); leaveTo('#/mine/quotes'); }, t('mineDelete'));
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
    var ideas = Store.current().bookmarks.map(concept).filter(Boolean), ps = Store.saved('p').map(phil).filter(Boolean);
    var rs = Store.saved('r').map(function (id) { return EM.reads.filter(function (r) { return r.id === id; })[0]; }).filter(Boolean);
    view.innerHTML = '<section class="bookmarks"><h1>' + esc(t('bookmarks')) + '</h1>' +
      (ideas.length + ps.length + rs.length ? '' : '<p class="empty">' + esc(t('noBookmarksYet')) + '</p>') +
      (ideas.length ? '<h2 class="era-head">' + esc(t('sk_concept')) + '</h2><div class="concept-grid">' + ideas.slice().reverse().map(conceptCard).join('') + '</div>' : '') +
      (ps.length ? '<h2 class="era-head">' + esc(t('sk_thinker')) + '</h2><div class="phil-grid">' + ps.slice().reverse().map(philCard).join('') + '</div>' : '') +
      (rs.length ? '<h2 class="era-head">' + esc(t('sk_read')) + '</h2><div class="read-grid">' + rs.slice().reverse().map(function (r) { return readCard(r); }).join('') + '</div>' : '') + '</section>';
  }

  /* --- philosophers --- */
  function sortedPhils() {
    return Object.keys(EM.philosophers).map(function (id) { var p = EM.philosophers[id]; p.id = id; return p; })
      .sort(function (a, b) { return a.y[0] - b.y[0]; });
  }
  function philCard(p) {
    return '<a class="card phil-card" href="#/philosopher/' + p.id + '"><h3>' + esc(L(p.n)) + '</h3><div class="sub">' + esc(other(p.n)) + '</div>' +
      '<div class="muted small">' + esc(lifespan(p)) + '</div><div class="small">' + esc(L(p.s)) + '</div>' +
      '<div class="muted small phil-n">' + esc(t('nConcepts', { n: (EM.conceptsByPhil[p.id] || []).length })) + '</div></a>';
  }
  function viewPhilosophers() {
    setTitle(t('navPhilosophers'));
    view.innerHTML = '<section class="philosophers"><h1>' + esc(t('navPhilosophers')) + '</h1>' +
      '<p class="muted">' + esc(t('philIntro')) + '</p>' +
      '<input type="search" id="pq" class="wide-search" placeholder="' + esc(t('searchPhil')) + '" aria-label="' + esc(t('searchPhil')) + '" value="' + esc(note.q || '') + '" autocomplete="off" enterkeyhint="search">' +
      '<div id="pjump"></div><div id="plist"></div></section>';
    var sorted = sortedPhils();
    function draw() {
      var q = norm((note.q || '').trim());
      var all = sorted.filter(function (p) { return !q || norm(p.n.join(' ') + ' ' + p.s.join(' ')).indexOf(q) >= 0; });
      var eras = EM.eras.map(function (era) { return { era: era, ps: all.filter(function (p) { return p.era === era.id; }) }; }).filter(function (x) { return x.ps.length; });
      $('#pjump').innerHTML = eras.length > 1 ? jumpBar(eras.map(function (x) { return ['era-' + x.era.id, L(x.era.n)]; })) : '';
      $('#plist').innerHTML = eras.map(function (x) {
        return '<h2 class="era-head" id="era-' + x.era.id + '">' + esc(L(x.era.n)) + ' <span class="muted small">(' + x.ps.length + ')</span></h2><div class="phil-grid">' + x.ps.map(philCard).join('') + '</div>';
      }).join('') || '<p class="empty">' + esc(t('noMatches')) + '</p>';
    }
    $('#pq').addEventListener('input', function (e) { note.q = e.target.value; draw(); });
    $('#pq').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
    draw();
  }

  function viewPhilosopher(id) {
    var p = phil(id);
    if (!p) { nothingHere('philosophers', 'navPhilosophers'); return; }
    setTitle(L(p.n));
    var cs = EM.conceptsByPhil[id] || [];
    var infBy = p.inf || [], infTo = EM.influenced[id] || [];
    var mine = EM.reads.filter(function (r) { return readAuthors(r).indexOf(id) >= 0; }).sort(function (a, b) { return (a.y || 0) - (b.y || 0); });
    var works = mine.filter(function (r) { return r.k !== 'guide'; }), guides = mine.filter(function (r) { return r.k === 'guide'; });
    view.innerHTML = '<article class="entry phil-page">' +
      '<div class="card entry-head"><div class="entry-meta"><span class="cat-tag">' + esc(L((EM.eraById[p.era] || {}).n)) + '</span></div>' +
      '<h1 class="entry-title">' + esc(L(p.n)) + '</h1><div class="sub big">' + esc(other(p.n)) + '</div>' +
      '<div class="muted">' + esc(lifespan(p)) + ' · ' + esc(L(p.s)) + '</div><div class="btn-row">' + starButton('p:' + id) + '<a class="btn btn-ghost" href="#/mine/new?k=p:' + id + '">✒ ' + esc(t('pathNote')) + '</a>' + toolButtons() + '</div></div>' +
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
      notesAbout('p:' + id) +
      sourcesCard(p.n[0], p.n[1], [id], false) +
      '</div></article>';
    bindTools(L(p.n), function () { return [L(p.n), lifespan(p), L(p.b)]; });
  }

  /* --- timeline --- */
  function viewTimeline() {
    setTitle(t('navTimeline'));
    var ps = sortedPhils();
    var html = '<section class="timeline-page"><div class="page-head-row"><h1>' + esc(t('navTimeline')) + '</h1>' + timelineTabs('list') + '</div><p class="muted">' + esc(t(touchOnly() ? 'timelineIntroTouch' : 'timelineIntro')) + '</p>' +
      jumpBar(EM.eras.filter(function (e) { return ps.some(function (p) { return p.era === e.id; }); }).map(function (e) { return ['tl-' + e.id, L(e.n)]; })) + '<div class="timeline">';
    var lastEra = null;
    ps.forEach(function (p, i) {
      if (p.era !== lastEra) {
        lastEra = p.era;
        html += '<div class="tl-era" id="tl-' + p.era + '">' + esc(L((EM.eraById[p.era] || {}).n)) + '</div>';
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
  var treeOpts = { ideas: false, lineage: true, sel: null };   // sel: the thinker chosen on this visit of the page
  var measureCtx = null;
  function textWidth(s, font) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    measureCtx.font = font;
    return measureCtx.measureText(s).width;
  }
  function viewTree() {
    setTitle(t('tabTree'));
    treeOpts.sel = note.sel || null;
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
      '<div class="tree-tools"><div class="tree-jumps"><span class="small muted">' + esc(t('treeJump')) + ':</span> ' + jumps.map(function (j) {
        return '<button class="btn btn-ghost btn-sm" data-jump="' + j[0] + '">' + esc(j[1]) + '</button>';
      }).join('') + '</div>' +
      '<label class="check"><input type="checkbox" id="tr-ideas"' + (treeOpts.ideas ? ' checked' : '') + '> ' + esc(t('treeIdeas')) + '</label>' +
      '<label class="check"><input type="checkbox" id="tr-lineage"' + (treeOpts.lineage ? ' checked' : '') + '> ' + esc(t('treeLineage')) + '</label></div>' +
      '<div class="tree-wrap card">' + labels + '<div class="tree-scroll" id="tree-scroll">' + svg + '</div></div>' +
      '<p class="small muted">' + esc(t('treeHint')) + '</p>' +
      '<aside class="tree-panel card" id="tree-panel" hidden></aside></section>';

    var scroller = $('#tree-scroll'), svgEl = $('.tree-svg'), panel = $('#tree-panel'), keep = note;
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
      treeOpts.sel = keep.sel = id;
      if (!id) { panel.hidden = true; highlight(null); return; }
      var p = phil(id), ideas = keyIdeas(id).slice(0, 8);
      panel.innerHTML = '<button class="tree-close" aria-label="' + esc(t('close')) + '">×</button>' +
        '<div class="eyebrow tree-branch" style="--lane:' + nodes[id].lane.color + '">' + esc(L(nodes[id].lane.n)) + '</div>' +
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
    $('#tr-ideas').addEventListener('change', function (e) { treeOpts.ideas = e.target.checked; rerender(); });
    $('#tr-lineage').addEventListener('change', function (e) { treeOpts.lineage = e.target.checked; if (treeOpts.sel) highlight(treeOpts.sel); });
    if (nodes[treeOpts.sel]) showPanel(treeOpts.sel);
    scroller.scrollLeft = keep.left || 0;
    scroller.addEventListener('scroll', function () { keep.left = scroller.scrollLeft; }, { passive: true });
  }

  /* --- philosophy reads --- */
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
      '<div class="read-top"><span class="read-kind">' + esc(t('kindOne_' + r.k)) + '</span>' + catTag(r.c) + (r.y != null ? '<span class="read-year">' + esc(readYear(r)) + '</span>' : '') + starButton('r:' + r.id, true) + '</div>' +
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
    var f = note.f || (note.f = { q: mq ? decode(mq[1]) : '', kind: 'all', cat: 'all' });
    var cats = EM.cats.filter(function (c) { return EM.reads.some(function (r) { return r.c === c.id; }); });
    view.innerHTML = '<section class="reads"><h1>' + esc(t('readsTitle')) + '</h1>' +
      '<p class="muted">' + esc(t('readsIntro')) + '</p>' +
      '<div class="reads-filters card"><input type="search" id="rq" placeholder="' + esc(t('searchReads')) + '" aria-label="' + esc(t('searchReads')) + '" value="' + esc(f.q) + '" autocomplete="off" enterkeyhint="search">' +
      '<div class="seg" id="rk">' + ['all'].concat(READ_KINDS, 'saved').map(function (k) {
        return '<button class="seg-btn" data-v="' + k + '">' + esc(k === 'all' ? t('kindAll') : k === 'saved' ? '★ ' + t('bookmarks') : t('kind_' + k)) + '</button>';
      }).join('') + '</div>' +
      '<select id="rc" aria-label="' + esc(t('categories')) + '"><option value="all">' + esc(t('allCategories')) + '</option>' + cats.map(function (c) {
        return '<option value="' + c.id + '">' + esc(L(c.n)) + '</option>';
      }).join('') + '</select></div>' +
      '<p class="small muted" id="rcount" role="status"></p><div id="rlist" class="read-grid"></div>' +
      '<p class="small muted reads-note">' + esc(t('readsNote')) + '</p></section>';
    function text(r) {
      if (!r._s) r._s = norm([r.t.join(' '), r.d.join(' '), r.tr || '', readAuthors(r).map(function (id) { var p = phil(id); return p ? p.n.join(' ') : ''; }).join(' '), cat(r.c).n.join(' ')].join(' '));
      return r._s;
    }
    function draw() {
      var q = norm(f.q.trim());
      var list = EM.reads.filter(function (r) {
        return (f.kind === 'all' || (f.kind === 'saved' ? Store.isSaved('r', r.id) : r.k === f.kind)) && (f.cat === 'all' || r.c === f.cat) && (!q || text(r).indexOf(q) >= 0);
      });
      $('#rcount').textContent = t('nReads', { n: list.length });
      $('#rc').value = f.cat;
      $all('#rk .seg-btn').forEach(function (x) { x.classList.toggle('on', x.dataset.v === f.kind); });
      // with nothing chosen, each kind starts with a few texts and a button for the rest
      var few = f.kind === 'all' && f.cat === 'all' && !q ? 6 : Infinity, items = [];
      READ_KINDS.forEach(function (k) {
        var rs = list.filter(function (r) { return r.k === k; });
        if (!rs.length) return;
        rs.sort(function (a, b) { return k === 'guide' ? L(a.t).localeCompare(L(b.t), lang() === 'zh' ? 'zh-CN' : 'en') : a.y - b.y; });
        items.push('<h2 class="era-head">' + esc(t('kind_' + k)) + ' <span class="muted small">(' + rs.length + ')</span></h2>');
        items = items.concat(rs.slice(0, few));
        if (rs.length > few) items.push('<p class="read-all"><button type="button" class="btn btn-ghost" data-kind="' + k + '">' + esc(t('showAllOf', { n: rs.length, x: t('kind_' + k).toLowerCase() })) + '</button></p>');
      });
      growList($('#rlist'), items, function (x) { return typeof x === 'string' ? x : readCard(x); }, 40);
      if (!items.length) $('#rlist').innerHTML = '<p class="empty">' + esc(t(f.kind === 'saved' && !q ? 'noSavedReads' : 'noMatches')) + '</p>';
    }
    function changed() { note.shown = 0; draw(); }
    $('#rq').addEventListener('input', function (e) { f.q = e.target.value; changed(); });
    $('#rq').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
    $all('#rk .seg-btn').forEach(function (b) { b.addEventListener('click', function () { f.kind = b.dataset.v; changed(); }); });
    $('#rlist').addEventListener('click', function (e) {
      var b = e.target.closest('[data-kind]');
      if (!b) return;
      f.kind = b.dataset.kind; changed();
      $('.reads-filters').scrollIntoView({ block: 'start', behavior: 'auto' });
    });
    $('#rc').addEventListener('change', function (e) { f.cat = e.target.value; changed(); });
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
      '<h3>' + esc(t('textSize')) + '</h3><div class="seg" id="size">' + ['s', 'm', 'l', 'xl'].map(function (z) {
        return '<button class="seg-btn size-' + z + (((Store.settings().size || 'm') === z) ? ' on' : '') + '" data-size-pick="' + z + '" aria-label="' + esc(t('size_' + z)) + '" title="' + esc(t('size_' + z)) + '">' + (lang() === 'zh' ? '字' : 'Aa') + '</button>';
      }).join('') + '</div>' +
      '<h3>' + esc(t('animations')) + '</h3><label class="check"><input type="checkbox" id="anim"' + (animOn() ? ' checked' : '') + '> ' + esc(t('animationsDesc')) + '</label><div class="btn-row"><button class="btn btn-ghost" id="tour-again">' + esc(t('tourAgain')) + '</button></div></div>' +
      '<div class="card"><h3>' + esc(t('profile')) + '</h3>' +
      '<form id="rename" class="row"><input id="newname" maxlength="40" value="' + esc(p.name) + '"><button class="btn btn-ghost" type="submit">' + esc(t('rename')) + '</button></form>' +
      '<div class="btn-row"><button class="btn btn-ghost" id="logout">' + esc(t('switchUser')) + '</button></div>' +
      '<p class="small muted">' + esc(t('storageNote')) + '</p>' +
      '<div class="danger"><button class="btn btn-bad" id="reset">' + esc(t('resetProgress')) + '</button>' +
      '<button class="btn btn-bad" id="delete">' + esc(t('deleteProfile')) + '</button></div></div>' +
      backupCard() + '</section>';
    bindThemeLang();
    $all('[data-size-pick]').forEach(function (b) { b.addEventListener('click', function () { Store.setSetting('size', b.dataset.sizePick); rerender(); }); });
    if (/[?&]to=backup/.test(location.hash) && !note.seen) setTimeout(function () { if ($('#backup')) $('#backup').scrollIntoView({ block: 'start', behavior: 'auto' }); }, 0);
    note.seen = true;
    $('#tour-again').addEventListener('click', showTour);
    $('#anim').addEventListener('change', function (e) { Store.setSetting('animations', e.target.checked); applyTheme(); });
    $('#rename').addEventListener('submit', function (e) {
      e.preventDefault();
      if (Store.rename($('#newname').value)) { toast(t('saved')); rerender(); } else toast(t('nameTaken'));
    });
    $('#logout').addEventListener('click', function () { Store.logout(); sset('em.wanted', null); go('#/login'); });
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
    var groups = [['exMeet', ['which', 'philosophers', 'timeline', 'tree']], ['exThink', ['debates', 'paths', 'today']], ['exRead', ['reads']]];
    view.innerHTML = '<section class="explore"><h1>' + esc(t('navExplore')) + '</h1>' +
      '<form class="card search-box" id="ex-search"><input type="search" id="ex-q" placeholder="' + esc(t('searchAll')) + '" aria-label="' + esc(t('searchTitle')) + '" enterkeyhint="search"><button class="btn btn-primary" type="submit">' + esc(t('searchGo')) + '</button></form>' +
      groups.map(function (g) {
        return '<h2>' + esc(t(g[0])) + '</h2><div class="tile-grid">' + g[1].map(tileFor).join('') +
          (g[0] === 'exRead' ? tile('#/dictionary', '📖', t('navDictionary'), t('dictBlurb', { n: EM.concepts.length })) : '') + '</div>';
      }).join('') + '</section>';
    $('#ex-search').addEventListener('submit', function (e) { e.preventDefault(); go('#/search?q=' + encodeURIComponent($('#ex-q').value.trim())); });
  }
  // Everything that belongs to the person, in one place.
  function viewYours() {
    setTitle(t('navYours'));
    var p = Store.current(), st = stats();
    var earned = badges().filter(function (b) { return b.ok; }).length;
    view.innerHTML = '<section class="yours"><h1>' + esc(t('navYours')) + '</h1><p class="muted">' + esc(t('yoursIntro', { name: p.name })) + '</p>' + resumeCard() +
      '<h2>' + esc(t('yoursWriting')) + '</h2><div class="tile-grid">' +
      tile('#/mine', '✒', t('mineNotes'), t('mineNotesDesc'), Store.items('ideas').length) +
      tile('#/mine/maps', '🌳', t('mineMaps'), t('mineMapsDesc'), Store.items('maps').length) +
      tile('#/mine/quotes', '❝', t('mineQuotes'), t('mineQuotesDesc'), Store.items('quotes').length) + '</div>' +
      '<h2>' + esc(t('yoursLearning')) + '</h2><div class="tile-grid">' +
      tile('#/bookmarks', '★', t('bookmarks'), t('bookmarksDesc'), st.bookmarks) +
      tile('#/history', '⚖', t('navHistory'), t('historyDesc'), st.answered) +
      tile('#/progress', '🔥', t('progressTitle'), t('progressDesc', { s: st.streak, b: earned })) +
      (p.which && phil(p.which.id) ? tile('#/which/result', '🪞', t('whichTitle'), t('whichYours', { name: L(phil(p.which.id).n) })) : '') + '</div>' +
      '<h2>' + esc(t('yoursSite')) + '</h2><div class="tile-grid">' +
      tile('#/settings', '⚙', t('navSettings'), t('settingsDesc')) +
      tile('#/settings?to=backup', '⇩', t('backupTitle'), backupAge()) +
      tile('#/about', '🏛', t('navAbout'), t('aboutDesc')) + '</div></section>';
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
    if (i < 0) { swap('#/debates'); return; }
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
    if (!pa) { swap('#/paths'); return; }
    setTitle(L(pa.n));
    var done = pathDone(pa.id);
    var opened = note.open || (note.open = [pa.days.findIndex(function (_, i) { return done.indexOf(i) < 0; })]);   // the next day to do, or what was open before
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
        return '<details class="card path-day' + (isDone ? ' done' : '') + '" data-i="' + i + '"' + (opened.indexOf(i) >= 0 ? ' open' : '') + '><summary><span class="day-n">' + esc(t('pathDay', { n: i + 1 })) + '</span> ' +
          '<span class="day-t">' + esc(L(d.t)) + '</span><span class="day-check" aria-hidden="true">' + (isDone ? '✓' : '') + '</span></summary>' +
          prose(L(d.txt)) +
          ((d.k || []).length ? '<div class="chips">' + d.k.map(function (k) { return conceptLink(k); }).join('') + '</div>' : '') +
          ((d.p || []).length ? '<div class="chips">' + d.p.map(philLink).join('') + '</div>' : '') +
          (d.r ? read(d.r) : '') +
          '<div class="path-try"><strong>' + esc(t('pathTry')) + '</strong> ' + inline(L(d.try)) + '</div>' +
          '<div class="btn-row"><button class="btn ' + (isDone ? 'btn-ghost' : 'btn-primary') + '" data-day="' + i + '">' + esc(isDone ? t('pathUndo') : t('pathMark')) + '</button>' +
          '<a class="btn btn-ghost" href="#/mine/new' + ((d.k || [])[0] ? '?k=' + d.k[0] : '') + '">' + esc(t('pathNote')) + '</a></div></details>';
      }).join('') + '</article>';
    $all('.path-day').forEach(function (d) {
      d.addEventListener('toggle', function () {
        var i = +d.dataset.i, at = opened.indexOf(i);
        if (d.open && at < 0) opened.push(i); else if (!d.open && at >= 0) opened.splice(at, 1);
      });
    });
    $all('[data-day]').forEach(function (b) {
      b.addEventListener('click', function () {
        var all = Store.current().paths || {}, list = (all[pa.id] || []).slice(), n = +b.dataset.day, k = list.indexOf(n);
        if (k >= 0) list.splice(k, 1); else list.push(n);
        all[pa.id] = list; Store.setFields({ paths: all, pathLast: pa.id });
        if (k < 0 && list.length === pa.days.length) toast(t('pathCongrats'));
        note.open = null;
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
    var m = /[?&]q=([^&]*)/.exec(location.hash), q0 = m ? decode(m[1]) : '';
    var mk = /[?&]k=(\w+)/.exec(location.hash), kindF = mk ? mk[1] : 'all';
    view.innerHTML = '<section class="search"><h1>' + esc(t('searchTitle')) + '</h1>' +
      '<div class="card search-box"><input type="search" id="sq" value="' + esc(q0) + '" placeholder="' + esc(t('searchPh')) + '" aria-label="' + esc(t('searchTitle')) + '" autocomplete="off" enterkeyhint="search"></div>' +
      '<div class="seg wrap" id="sk"></div><p class="small muted" id="scount" role="status"></p><div id="sres"></div></section>';
    if (!searchIndex) searchIndex = buildSearchIndex();
    function run() {
      var raw = $('#sq').value.trim(), words = norm(raw).split(/\s+/).filter(Boolean);
      if (!words.length) { readdress('#/search'); $('#sk').innerHTML = ''; $('#scount').textContent = ''; $('#sres').innerHTML = '<p class="muted">' + esc(t('searchHint')) + '</p>'; return; }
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
      readdress('#/search?q=' + encodeURIComponent(raw) + (kindF === 'all' ? '' : '&k=' + kindF));   // so Back, reload and sharing find the same results
      $('#sk').innerHTML = ['all'].concat(SEARCH_KINDS.filter(function (k) { return counts[k]; })).map(function (k) {
        return '<button class="seg-btn' + (kindF === k ? ' on' : '') + '" data-k="' + k + '">' + esc(t('sk_' + k)) + ' <span class="muted">' + (k === 'all' ? hits.length : counts[k]) + '</span></button>';
      }).join('');
      $all('#sk .seg-btn').forEach(function (b) { b.addEventListener('click', function () { kindF = b.dataset.k; note.shown = 0; run(); }); });
      var shown = hits.filter(function (h) { return kindF === 'all' || h.it.k === kindF; });
      $('#scount').textContent = t('searchCount', { n: hits.length });
      if (!shown.length) { $('#sres').innerHTML = '<p class="empty">' + esc(t('noMatches')) + '</p>'; return; }
      $('#sres').innerHTML = '<ul class="search-list" id="slist"></ul>';
      growList($('#slist'), shown, function (h) {
        var it = h.it;
        if (it.k === 'thinker') it.sub = lifespan(phil(it.id));
        return '<li><a class="card search-hit" href="' + it.href + '"><span class="sk-tag sk-' + it.k + '">' + esc(t('sk1_' + it.k)) + '</span>' +
          '<span class="sh-title">' + esc(L(it.title)) + '</span>' + (L(it.sub) ? '<span class="sh-sub small muted">' + esc(snippet(L(it.sub), 120)) + '</span>' : '') + '</a></li>';
      }, 40);
    }
    var timer;
    $('#sq').addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { if ($('#sq')) { note.shown = 0; run(); } }, 150); });
    $('#sq').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
    run();
    if (!q0) $('#sq').focus();
  }

  /* --- backup and restore --- */
  function backupAge() { var at = Store.current().lastBackup; return at ? t('backupLast', { d: fmtDate(at) }) : t('backupNever'); }
  // Safari deletes what a website stored after seven days of use without a visit, unless the site is on the home screen.
  function safariTab() { return /Safari\//.test(navigator.userAgent) && /Apple/.test(navigator.vendor || '') && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) && !isStandalone(); }
  function backupCard() {
    var p = Store.current();
    var n = { notes: Store.items('ideas').length, maps: Store.items('maps').length, quotes: Store.items('quotes').length, answers: p.history.length };
    return '<div class="card backup" id="backup"><h3>' + esc(t('backupTitle')) + '</h3>' +
      '<p>' + esc(t('backupIntro')) + '</p>' +
      '<p class="small muted">' + esc(t('backupContains', n)) + ' <strong>' + esc(backupAge()) + '</strong></p>' +
      (safariTab() ? '<p class="note-line">' + esc(t('safariNote')) + '</p>' : '') +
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
    function made() { Store.setField('lastBackup', Date.now()); }
    $('#bk-file').addEventListener('click', function () { made(); download(fileName(), new Blob([Store.exportJSON()], { type: 'application/json' })); });
    $('#bk-copy').addEventListener('click', function () {
      var txt = Store.exportJSON();
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { made(); toast(t('backupCopied')); }, function () {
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
        askConfirm(t('backupReplaceQ', { name: b.name }), function () { Store.importJSON(txt); searchIndex = null; toast(t('imported')); go('#/home'); });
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

  /* ---------- small comforts ---------- */
  // back to the top of a long page
  var toTop = document.createElement('button');
  toTop.type = 'button'; toTop.className = 'to-top';
  toTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: animOn() && window.scrollY < 6000 ? 'smooth' : 'auto' }); });
  document.body.appendChild(toTop);
  window.addEventListener('scroll', function () { toTop.classList.toggle('show', window.scrollY > window.innerHeight * 1.5); }, { passive: true });

  // "/" goes to the search box, and the arrow keys turn from one dictionary entry to the next
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !Store.current() || $('.modal-back')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === '/') {
      var box = $('input[type=search]', view);
      e.preventDefault();
      if (box && box.offsetParent) { box.focus(); box.select(); } else go('#/search');
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && view.classList.contains('view-concept')) {
      var a = $('.pager [rel=' + (e.key === 'ArrowLeft' ? 'prev' : 'next') + ']');
      if (a) a.click();
    }
  });

  /* ---------- start ---------- */
  EM.debug = { buildQuestion: buildQuestion, candidateIds: candidateIds };
  // offline support and "Add to Home Screen" (needs http/https, so not when opened as a file)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    var sw = navigator.serviceWorker, hadOne = !!sw.controller, looked = Date.now();
    window.addEventListener('load', function () { sw.register('sw.js').catch(function () {}); });
    // When a new version has arrived while the page is open, offer to show it.
    sw.addEventListener('controllerchange', function () { if (hadOne) updateBar(); hadOne = true; });
    // The home-screen app can stay open for days, so look for a new version when someone comes back to it.
    document.addEventListener('visibilitychange', function () {
      if (document.hidden || Date.now() - looked < 3600000) return;
      looked = Date.now();
      sw.getRegistration().then(function (r) { if (r) r.update(); }).catch(function () {});
    });
  }
  function updateBar() {
    if ($('.update-bar')) return;
    var bar = document.createElement('div');
    bar.className = 'update-bar card';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>' + esc(t('updateReady')) + '</span><button type="button" class="btn btn-primary btn-sm" data-a="now">' + esc(t('updateNow')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-a="later" aria-label="' + esc(t('close')) + '">✕</button>';
    bar.addEventListener('click', function (e) {
      var a = e.target.dataset.a;
      if (a) bar.remove();
      if (a === 'now') { tuckAway(); location.reload(); }
    });
    document.body.appendChild(bar);
  }
  EM.debug.updateBar = updateBar;
  route();
})();
