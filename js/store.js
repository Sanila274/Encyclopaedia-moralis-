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

    exportJSON: function () { return JSON.stringify(this.current(), null, 2); },
    importJSON: function (text) {
      var data = JSON.parse(text);
      if (!data || !data.name || !Array.isArray(data.history)) throw new Error('bad file');
      var base = blankProfile(data.name);
      Object.keys(base).forEach(function (k) { if (data[k] === undefined) data[k] = base[k]; });
      state.profiles[data.name] = data;
      state.current = data.name;
      save();
      return data;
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
