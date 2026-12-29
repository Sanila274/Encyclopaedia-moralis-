/* Encyclopaedia Moralis: local storage of profiles, progress and settings.
   Everything is kept on this device in localStorage. No server, no account. */
(function () {
  'use strict';
  var KEY = 'encyclopaedia-moralis.v1';

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function daysBetween(a, b) {
    var da = new Date(a + 'T00:00:00'), db = new Date(b + 'T00:00:00');
    return Math.round((db - da) / 86400000);
  }

  function blankProfile(name) {
    return {
      name: name,
      created: Date.now(),
      history: [],          // {qid, kind, ts, chosen, chosenLabel, typed, correct, self}
      bookmarks: [],        // concept ids
      saved: { p: [], r: [] }, // bookmarked thinkers (p) and reads (r)
      viewed: [],           // concept ids opened in the dictionary
      ideas: [],            // Your Philosophy notes: {id, title, text, book, links: ['concept-id' | 'p:thinker-id'], created, updated}
      maps: [],             // mind maps: {id, title, nodes: [{id, text, parent, link}], created, updated}
      quotes: [],           // quote cards: {id, text, who, work, border, paper, font, created, updated}
      drafts: {},           // writing not saved yet: 'new' | note id | 'quote:new' | 'quote:' + id -> {the fields, ts}
      mastery: {},          // conceptId -> {r: right, w: wrong, last: bool}
      round: null,          // the quiz in progress: {v, ids, i, seed, opts, results: [{qid, ts}], hint, cur: {chosen, typed, ts}, ts}
      roundOld: null,       // an unfinished quiz set aside while another one is played
      lastRound: null,      // the last finished quiz, for the results page: {opts, n, results, ts}
      quizOpts: null,       // the choices made on the quiz page last time: {type, cats, level, count}
      pathLast: null,       // the learning path worked on last
      lastBackup: null,     // when a backup was last made
      which: null,          // last "Which philosopher are you?" result: {v: 2, id, top: [[thinker, percent]], answers: [{q, o}], ts}
      whichRun: null,       // the questionnaire in progress: {answers, ts}
      votes: {},            // great debates: debateId -> 'a' | 'b' | 'n' (not sure)
      paths: {},            // learning paths: pathId -> [finished day indexes]
      streak: { last: null, count: 0, best: 0 }
    };
  }

  var state, lastRaw = null, saveFailed = false;
  function load() {
    lastRaw = null;
    try { lastRaw = localStorage.getItem(KEY); state = JSON.parse(lastRaw) || null; } catch (e) { state = null; }
    if (!state || typeof state !== 'object') state = {};
    state.profiles = state.profiles || {};
    state.settings = state.settings || {};
    if (!state.settings.theme) state.settings.theme = 'modern';
    if (!state.settings.lang) state.settings.lang = (navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
    if (state.settings.animations === undefined) state.settings.animations = true;
  }
  function save() {
    var raw = JSON.stringify(state);
    try { localStorage.setItem(KEY, raw); lastRaw = raw; saveFailed = false; }
    catch (e) { saveFailed = true; if (Store.onSaveError) Store.onSaveError(); } // storage full or blocked
  }
  // The site may be open in a second tab. Before changing anything, take over what that tab has saved
  // since, so that neither tab writes an old copy over the other's notes and answers.
  function sync() {
    if (saveFailed) return;  // nothing reaches storage, so what is in memory is all there is
    try {
      var raw = localStorage.getItem(KEY);
      if (raw === null || raw === lastRaw || !JSON.parse(raw).profiles) return;
    } catch (e) { return; }  // blocked or unreadable: keep what we have
    load();
  }
  load();
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    var who = state.current;
    sync();
    if (state.current !== who && Store.onSwitch) Store.onSwitch(); // signed in or out in the other tab
  });
  // Ask the browser not to clear our data when it runs short of space (Firefox would interrupt with a question, so not there).
  function askToKeep() {
    if (askToKeep.done) return;
    askToKeep.done = true;
    try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(function () {}); } catch (e) { /* not supported */ }
  }

  var Store = {
    today: today,
    settings: function () { return state.settings; },
    setSetting: function (k, v) { sync(); state.settings[k] = v; save(); },
    onSaveError: null,      // set by the app: called when a change could not be stored
    onSwitch: null,         // set by the app: called when another tab signs in or out

    profileNames: function () {
      return Object.keys(state.profiles).sort(function (a, b) {
        return (state.profiles[b].lastSeen || 0) - (state.profiles[a].lastSeen || 0);
      });
    },
    current: function () { return state.current && state.profiles[state.current] ? state.profiles[state.current] : null; },
    login: function (name) {
      name = String(name || '').trim().slice(0, 40);
      if (!name) return null;
      sync();
      if (!state.profiles[name]) state.profiles[name] = blankProfile(name);
      state.profiles[name].lastSeen = Date.now();
      state.current = name;
      save();
      return state.profiles[name];
    },
    logout: function () { sync(); state.current = null; save(); },
    deleteProfile: function (name) {
      sync();
      delete state.profiles[name];
      if (state.current === name) state.current = null;
      save();
    },
    rename: function (newName) {
      sync();
      var p = this.current();
      newName = String(newName || '').trim().slice(0, 40);
      if (!p || !newName || state.profiles[newName]) return false;
      delete state.profiles[p.name];
      p.name = newName;
      state.profiles[newName] = p;
      state.current = newName;
      save();
      return true;
    },

    record: function (entry, conceptIds) {
      sync();
      askToKeep();
      var p = this.current();
      if (!p) return;
      entry.ts = entry.ts || Date.now();
      p.history.push(entry);
      if (p.history.length > 5000) p.history.splice(0, p.history.length - 5000);
      if (entry.correct === true || entry.correct === false) this.applyMastery(conceptIds, entry.correct);
      this.touchStreak();
      save();
      return p.history.length - 1;
    },
    // Where an answer sits in the history, found by its time and question (positions can shift, these do not).
    findAnswer: function (ts, qid) {
      var h = (this.current() || { history: [] }).history;
      for (var i = h.length - 1; i >= 0; i--) if (h[i].ts === ts && h[i].qid === qid) return i;
      return -1;
    },
    // A typed-only answer is marked later by the person.
    selfMark: function (index, correct, conceptIds) {
      var at = this.current() && this.current().history[index];
      sync();
      if (at) index = this.findAnswer(at.ts, at.qid);
      var p = this.current();
      if (!p || !p.history[index]) return;
      var e = p.history[index];
      if (e.correct === true || e.correct === false) return;
      e.correct = !!correct;
      e.self = true;
      this.applyMastery(conceptIds, e.correct);
      save();
    },
    applyMastery: function (ids, ok) {
      var p = this.current();
      (ids || []).forEach(function (id) {
        var m = p.mastery[id] || (p.mastery[id] = { r: 0, w: 0, last: false });
        if (ok) m.r++; else m.w++;
        m.last = ok;
      });
    },
    isMastered: function (id) {
      var p = this.current();
      var m = p && p.mastery[id];
      return !!(m && m.r >= 2 && m.last && m.r > m.w);
    },
    touchStreak: function () {
      var p = this.current(), t = today(), s = p.streak;
      if (s.last === t) return;
      if (s.last && daysBetween(s.last, t) === 1) s.count++;
      else s.count = 1;
      s.last = t;
      if (s.count > s.best) s.best = s.count;
    },
    liveStreak: function () {
      var p = this.current();
      if (!p || !p.streak.last) return 0;
      var gap = daysBetween(p.streak.last, today());
      return gap <= 1 ? p.streak.count : 0;
    },

    toggleBookmark: function (id) {
      sync();
      var p = this.current();
      var i = p.bookmarks.indexOf(id);
      if (i >= 0) p.bookmarks.splice(i, 1); else p.bookmarks.push(id);
      save();
      return i < 0;
    },
    isBookmarked: function (id) { var p = this.current(); return !!(p && p.bookmarks.indexOf(id) >= 0); },
    // Thinkers (kind 'p') and reads (kind 'r') can be bookmarked too.
    saved: function (kind) { var p = this.current(); return (p && p.saved && p.saved[kind]) || []; },
    isSaved: function (kind, id) { return this.saved(kind).indexOf(id) >= 0; },
    toggleSaved: function (kind, id) {
      sync();
      var p = this.current(), all = p.saved || (p.saved = {}), list = all[kind] || (all[kind] = []), i = list.indexOf(id);
      if (i >= 0) list.splice(i, 1); else list.push(id);
      save();
      return i < 0;
    },
    markViewed: function (id) {
      var p = this.current();
      if (!p || p.viewed.indexOf(id) >= 0) return;
      sync();
      p = this.current();
      if (p && p.viewed.indexOf(id) < 0) { p.viewed.push(id); save(); }
    },

    // The person's own writing: notes ('ideas'), mind maps ('maps') and quote cards ('quotes').
    items: function (kind) { var p = this.current(); if (!p) return []; return p[kind] || (p[kind] = []); },
    item: function (kind, id) { return this.items(kind).filter(function (x) { return x.id === id; })[0] || null; },
    saveItem: function (kind, obj) {
      sync();
      askToKeep();
      var list = this.items(kind), now = Date.now();
      obj.updated = now;
      if (!obj.id) { obj.id = kind[0] + now.toString(36) + Math.random().toString(36).slice(2, 6); obj.created = now; list.push(obj); }
      else { var i = list.findIndex(function (x) { return x.id === obj.id; }); if (i >= 0) list[i] = obj; else list.push(obj); }
      save();
      return obj;
    },
    deleteItem: function (kind, id) {
      sync();
      var p = this.current();
      if (!p) return;
      p[kind] = this.items(kind).filter(function (x) { return x.id !== id; });
      save();
    },
    ideas: function () { return this.items('ideas'); },

    // Writing that has not been saved yet, kept safe until the person saves it or throws it away.
    drafts: function () { var p = this.current(); return (p && p.drafts) || {}; },
    setDraft: function (key, val) {
      sync();
      var p = this.current();
      if (!p) return;
      p.drafts = p.drafts || {};
      if (val) { val.ts = Date.now(); p.drafts[key] = val; } else if (p.drafts[key]) delete p.drafts[key]; else return;
      save();
    },

    setField: function (k, v) { var o = {}; o[k] = v; this.setFields(o); },
    setFields: function (fields) {
      sync();
      var p = this.current();
      if (!p) return;
      Object.keys(fields).forEach(function (k) { p[k] = fields[k]; });
      save();
    },

    // A backup is the profile itself plus a small "backup" stamp, so older exports still restore.
    exportJSON: function () {
      var p = this.current();
      var out = { backup: { app: 'Encyclopaedia Moralis', at: new Date().toISOString() } };
      Object.keys(p).forEach(function (k) { out[k] = p[k]; });
      return JSON.stringify(out, null, 2);
    },
    parseBackup: function (text) {
      var data = JSON.parse(String(text).trim());
      if (!data || !data.name || !Array.isArray(data.history)) throw new Error('bad file');
      delete data.backup;
      return data;
    },
    // Restore by replacing: the backup becomes a profile of its own (by its name) and is signed in.
    importJSON: function (text) {
      var data = this.parseBackup(text);
      sync();
      var base = blankProfile(data.name);
      Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
      state.profiles[data.name] = data;
      state.current = data.name;
      save();
      return data;
    },
    // Restore by merging into the signed-in profile: nothing here is lost, and newer edits win.
    mergeJSON: function (text) {
      sync();
      var b = this.parseBackup(text), p = this.current();
      if (!p) throw new Error('no profile');
      ['ideas', 'maps', 'quotes'].forEach(function (k) {
        var mine = p[k] || (p[k] = []);
        (b[k] || []).forEach(function (x) {
          var i = mine.findIndex(function (y) { return y.id === x.id; });
          if (i < 0) mine.push(x); else if ((x.updated || 0) > (mine[i].updated || 0)) mine[i] = x;
        });
      });
      ['bookmarks', 'viewed'].forEach(function (k) {
        (b[k] || []).forEach(function (id) { if (p[k].indexOf(id) < 0) p[k].push(id); });
      });
      p.saved = p.saved || {};
      ['p', 'r'].forEach(function (k) {
        var list = p.saved[k] || (p.saved[k] = []);
        ((b.saved || {})[k] || []).forEach(function (id) { if (list.indexOf(id) < 0) list.push(id); });
      });
      p.drafts = p.drafts || {};
      Object.keys(b.drafts || {}).forEach(function (k) {
        if (!p.drafts[k] || (b.drafts[k].ts || 0) > (p.drafts[k].ts || 0)) p.drafts[k] = b.drafts[k];
      });
      ['round', 'lastRound', 'quizOpts', 'pathLast'].forEach(function (k) { if (b[k] && !p[k]) p[k] = b[k]; });
      var seen = {};
      p.history.forEach(function (e) { seen[e.ts + '|' + e.qid] = 1; });
      (b.history || []).forEach(function (e) { if (!seen[e.ts + '|' + e.qid]) p.history.push(e); });
      p.history.sort(function (x, y) { return (x.ts || 0) - (y.ts || 0); });
      if (p.history.length > 5000) p.history.splice(0, p.history.length - 5000);
      Object.keys(b.mastery || {}).forEach(function (id) {
        var x = b.mastery[id], y = p.mastery[id];
        if (!y || (x.r + x.w) > (y.r + y.w)) p.mastery[id] = x;
      });
      var bs = b.streak || {}, ps = p.streak;
      if (bs.last && (!ps.last || bs.last > ps.last)) { ps.last = bs.last; ps.count = bs.count; }
      ps.best = Math.max(ps.best || 0, bs.best || 0, ps.count || 0);
      if (b.which && (!p.which || b.which.ts > p.which.ts)) p.which = b.which;
      if (b.whichRun && (!p.whichRun || (b.whichRun.ts || 0) > (p.whichRun.ts || 0))) p.whichRun = b.whichRun;
      p.votes = p.votes || {};
      Object.keys(b.votes || {}).forEach(function (id) { if (!p.votes[id]) p.votes[id] = b.votes[id]; });
      p.paths = p.paths || {};
      Object.keys(b.paths || {}).forEach(function (id) {
        var list = p.paths[id] || (p.paths[id] = []);
        b.paths[id].forEach(function (d) { if (list.indexOf(d) < 0) list.push(d); });
      });
      if (b.created && b.created < p.created) p.created = b.created;
      save();
      return p;
    },
    resetProgress: function () {
      sync();
      var p = this.current();
      if (!p) return;
      var fresh = blankProfile(p.name);
      fresh.created = p.created;
      ['ideas', 'maps', 'quotes', 'drafts', 'lastBackup'].forEach(function (k) { fresh[k] = p[k] || fresh[k]; });   // resetting quiz progress never deletes the person's own writing
      state.profiles[p.name] = fresh;
      save();
    }
  };

  window.EM = window.EM || {};
  window.EM.Store = Store;
})();
