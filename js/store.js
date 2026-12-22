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
      viewed: [],           // concept ids opened in the dictionary
      ideas: [],            // Your Philosophy notes: {id, title, text, book, links: ['concept-id' | 'p:thinker-id'], created, updated}
      maps: [],             // mind maps: {id, title, nodes: [{id, text, parent, link}], created, updated}
      quotes: [],           // quote cards: {id, text, who, work, border, paper, font, created, updated}
      mastery: {},          // conceptId -> {r: right, w: wrong, last: bool}
      which: null,          // last "Which philosopher are you?" result: {v: 2, id, top: [[thinker, percent]], answers: [{q, o}], ts}
      whichRun: null,       // the questionnaire in progress: {answers, ts}
      votes: {},            // great debates: debateId -> 'a' | 'b' | 'n' (not sure)
      paths: {},            // learning paths: pathId -> [finished day indexes]
      streak: { last: null, count: 0, best: 0 }
    };
  }

  var state;
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { state = null; }
    if (!state || typeof state !== 'object') state = {};
    state.profiles = state.profiles || {};
    state.settings = state.settings || {};
    if (!state.settings.theme) state.settings.theme = 'modern';
    if (!state.settings.lang) state.settings.lang = (navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
    if (state.settings.animations === undefined) state.settings.animations = true;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
  }
  load();

  var Store = {
    today: today,
    settings: function () { return state.settings; },
    setSetting: function (k, v) { state.settings[k] = v; save(); },

    profileNames: function () {
      return Object.keys(state.profiles).sort(function (a, b) {
        return (state.profiles[b].lastSeen || 0) - (state.profiles[a].lastSeen || 0);
      });
    },
    current: function () { return state.current && state.profiles[state.current] ? state.profiles[state.current] : null; },
    login: function (name) {
      name = String(name || '').trim().slice(0, 40);
      if (!name) return null;
      if (!state.profiles[name]) state.profiles[name] = blankProfile(name);
      state.profiles[name].lastSeen = Date.now();
      state.current = name;
      save();
      return state.profiles[name];
    },
    logout: function () { state.current = null; save(); },
    deleteProfile: function (name) {
      delete state.profiles[name];
      if (state.current === name) state.current = null;
      save();
    },
    rename: function (newName) {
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
    // A typed-only answer is marked later by the person.
    selfMark: function (index, correct, conceptIds) {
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
      var p = this.current();
      var i = p.bookmarks.indexOf(id);
      if (i >= 0) p.bookmarks.splice(i, 1); else p.bookmarks.push(id);
      save();
      return i < 0;
    },
    isBookmarked: function (id) { var p = this.current(); return !!(p && p.bookmarks.indexOf(id) >= 0); },
    markViewed: function (id) {
      var p = this.current();
      if (p && p.viewed.indexOf(id) < 0) { p.viewed.push(id); save(); }
    },

    // The person's own writing: notes ('ideas'), mind maps ('maps') and quote cards ('quotes').
    items: function (kind) { var p = this.current(); if (!p) return []; return p[kind] || (p[kind] = []); },
    item: function (kind, id) { return this.items(kind).filter(function (x) { return x.id === id; })[0] || null; },
    saveItem: function (kind, obj) {
      var list = this.items(kind), now = Date.now();
      obj.updated = now;
      if (!obj.id) { obj.id = kind[0] + now.toString(36) + Math.random().toString(36).slice(2, 6); obj.created = now; list.push(obj); }
      else { var i = list.findIndex(function (x) { return x.id === obj.id; }); if (i >= 0) list[i] = obj; else list.push(obj); }
      save();
      return obj;
    },
    deleteItem: function (kind, id) {
      var p = this.current();
      if (!p) return;
      p[kind] = this.items(kind).filter(function (x) { return x.id !== id; });
      save();
    },
    ideas: function () { return this.items('ideas'); },

    setField: function (k, v) { var p = this.current(); if (p) { p[k] = v; save(); } },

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
      var base = blankProfile(data.name);
      Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
      state.profiles[data.name] = data;
      state.current = data.name;
      save();
      return data;
    },
    // Restore by merging into the signed-in profile: nothing here is lost, and newer edits win.
    mergeJSON: function (text) {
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
      var p = this.current();
      if (!p) return;
      var fresh = blankProfile(p.name);
      fresh.created = p.created;
      ['ideas', 'maps', 'quotes'].forEach(function (k) { fresh[k] = p[k] || []; });   // resetting quiz progress never deletes the person's own writing
      state.profiles[p.name] = fresh;
      save();
    }
  };

  window.EM = window.EM || {};
  window.EM.Store = Store;
})();
