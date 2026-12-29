/* Matching for "Which philosopher are you?" (data in data/which-compass.js).
   Kept apart from the page code so that tools/which-test.js can run exactly the same rules.

   Every thinker has answered the same questions as you. For each question you both have a view on:
     - the same answer counts 1, a neighbouring answer about a third, an opposite answer nearly 0;
     - from that we take away what the thinkers as a whole would score with your answer, so agreeing on
       something nearly everybody believes says little, and sharing a rare view says a lot;
     - the views a thinker is best known for count double.
   The match is 0 when a thinker is no closer to you than thinkers usually are, and 1 when every answer
   is the same. Thinkers with few documented views, and short runs, are held back a little (HOLD),
   so nobody wins by luck. */
(function (EM) {
  var C = EM.compass, Q = C.questions;
  var AXES = Object.keys(C.axes), IDS = Object.keys(C.thinkers);
  var NEAR = 0.6;          // two different answers are never closer than this
  var HOLD = 4;            // how strongly thin evidence is pulled towards "no closer than usual"
  var KNOWN = 2;           // weight of the views a thinker is best known for
  var MIN = 10;            // real answers needed before a first guess

  var index = {}; Q.forEach(function (q, i) { index[q.id] = i; });
  var SAY = {}, WEIGHT = {}, POS = {};   // thinker -> answers and weights by question; thinker -> { axis: average position }
  IDS.forEach(function (id) {
    var say = SAY[id] = {}, wt = WEIGHT[id] = {}, sum = {}, n = {};
    C.thinkers[id].trim().split(/\s+/).forEach(function (tok) {
      var m = /^([A-Z]+\d+)([a-e])(\*?)$/.exec(tok), qi = m ? index[m[1]] : undefined;
      if (qi === undefined) return;      // reported by tools/validate.js
      var o = 'abcde'.indexOf(m[2]), a = Q[qi].a;
      say[qi] = o; wt[qi] = m[3] ? KNOWN : 1;
      sum[a] = (sum[a] || 0) + Q[qi].o[o].v; n[a] = (n[a] || 0) + 1;
    });
    POS[id] = {};
    Object.keys(sum).forEach(function (a) { POS[id][a] = sum[a] / n[a]; });
  });

  // How far apart two answers to a question are, and how alike that makes them.
  function apart(q, a, b) {
    if (a === b) return 0;
    var x = q.o[a], y = q.o[b], dv = x.v - y.v, d = (x.off || 0) - (y.off || 0);
    return Math.max(NEAR, Math.sqrt(dv * dv + d * d));
  }
  function alike(q, a, b) { return Math.exp(-apart(q, a, b)); }

  // For each question and answer: what thinkers score with it on average, and how likely it is for each thinker's kind of person.
  var USUAL = [], CHANCE = [];
  Q.forEach(function (q, qi) {
    var no = q.o.length, given = q.o.map(function () { return 1; }), n = no;
    USUAL[qi] = q.o.map(function (_, o) {
      var s = 0.4, k = 1;
      IDS.forEach(function (id) { if (SAY[id][qi] !== undefined) { s += alike(q, o, SAY[id][qi]); k++; } });
      return s / k;
    });
    IDS.forEach(function (id) { if (SAY[id][qi] !== undefined) { given[SAY[id][qi]]++; n++; } });
    var base = given.map(function (g) { return 0.5 / no + 0.5 * g / n; });
    CHANCE[qi] = {};
    IDS.forEach(function (id) {
      var own = SAY[id][qi];
      if (own === undefined) { CHANCE[qi][id] = base; return; }
      var w = q.o.map(function (_, o) { return Math.exp(-apart(q, o, own) / 0.8); });
      var z = w.reduce(function (a, b) { return a + b; }, 0);
      CHANCE[qi][id] = w.map(function (x, o) { return 0.65 * x / z + 0.35 * base[o]; });
    });
  });

  // answers: [{ q: question index, o: option index or null for "not sure" }]
  function real(answers) {
    return answers.filter(function (a) { return a.o !== null && a.o !== undefined && Q[a.q] && Q[a.q].o[a.o]; });
  }
  function count(answers) { return real(answers).length; }

  // Your average position on each axis (for the map and the ideas).
  function where(answers) {
    var sum = {}, n = {}, out = {};
    real(answers).forEach(function (a) {
      var q = Q[a.q];
      sum[q.a] = (sum[q.a] || 0) + q.o[a.o].v; n[q.a] = (n[q.a] || 0) + 1;
    });
    Object.keys(sum).forEach(function (k) { out[k] = { v: sum[k] / n[k], n: n[k] }; });
    return out;
  }

  function matchOne(id, mine) {
    var s = 0, w = 0, shared = 0, same = 0;
    mine.forEach(function (a) {
      var o = SAY[id][a.q];
      if (o === undefined) return;
      var g = WEIGHT[id][a.q], u = USUAL[a.q][a.o];
      s += g * (alike(Q[a.q], a.o, o) - u); w += g * (1 - u);
      shared++; if (o === a.o) same++;
    });
    var score = s / (w + HOLD);
    return { id: id, score: score, pct: percent(score), shared: shared, same: same };
  }
  // 50% = no closer to you than thinkers usually are, 100% = the same answer every time.
  function percent(score) { return Math.max(0, Math.round(50 + 50 * (score > 0 ? Math.pow(score, 0.75) : score))); }
  function rank(answers) {
    var mine = real(answers);
    return IDS.map(function (id) { return matchOne(id, mine); })
      .sort(function (x, y) { return (y.score - x.score) || (y.shared - x.shared) || (x.id < y.id ? -1 : 1); });
  }

  // The next question is the one whose answer should tell us most about which thinker you are closest to.
  function next(answers, rnd) {
    rnd = rnd || Math.random;
    var asked = {}, seen = {}, last = null;
    answers.forEach(function (a) { asked[a.q] = 1; if (Q[a.q]) { last = Q[a.q].a; seen[last] = (seen[last] || 0) + 1; } });
    var ranked = rank(answers), top = ranked[0].score, total = 0;
    var run = ranked.map(function (r) { var w = Math.exp(14 * (r.score - top)); total += w; return { id: r.id, w: w }; });
    run.forEach(function (r) { r.w /= total; });
    run = run.filter(function (r) { return r.w > 0.0005; });
    var spread = answers.length < 4 ? 1.2 : 0.3;   // more variety in the opening questions
    var best = -1, pick = -1;
    Q.forEach(function (q, qi) {
      if (asked[qi]) return;
      var no = q.o.length, p = [], val = 0, o;
      for (o = 0; o < no; o++) { p[o] = 0; run.forEach(function (r) { p[o] += r.w * CHANCE[qi][r.id][o]; }); }
      run.forEach(function (r) {
        var c = CHANCE[qi][r.id], h = 0;
        for (var i = 0; i < no; i++) h += c[i] * Math.log(c[i] / p[i]);
        val += r.w * h;
      });
      var k = seen[q.a] || 0;
      val *= k === 0 ? 1.25 : k === 1 ? 1 : 0.85;
      if (q.a === last) val *= 0.25;               // no two questions in a row on the same topic
      val *= 1 + spread * (rnd() - 0.5);
      if (val > best) { best = val; pick = qi; }
    });
    return pick;
  }

  // Question by question: where you and a thinker give the same answer, a close one, or a different one.
  // "same" is sorted by how much it tells, "differ" by how far apart you are.
  function compare(id, answers) {
    var all = [];
    real(answers).forEach(function (a) {
      var o = SAY[id][a.q];
      if (o === undefined) return;
      var q = Q[a.q], g = WEIGHT[id][a.q];
      all.push({ q: a.q, me: a.o, they: o, known: g > 1, d: apart(q, a.o, o), w: g * (alike(q, a.o, o) - USUAL[a.q][a.o]) });
    });
    return {
      all: all,
      same: all.filter(function (x) { return x.me === x.they; }).sort(function (x, y) { return y.w - x.w; }),
      differ: all.filter(function (x) { return x.d >= 1.9; }).sort(function (x, y) { return (y.d - x.d) || (x.w - y.w); })
    };
  }

  // Thinkers furthest from your answers, among those who share at least `min` questions with you.
  function opposites(answers, n, min) {
    return rank(answers).filter(function (r) { return r.shared >= (min || 4) && r.score < 0; }).reverse().slice(0, n || 4);
  }

  // Ideas your answers support, strongest first; and ideas from the other side of your strongest views.
  function ideas(answers) {
    var w = {}, me = where(answers);
    real(answers).forEach(function (a) {
      var o = Q[a.q].o[a.o];
      (o.k || []).forEach(function (k) { w[k] = (w[k] || 0) + Math.max(Math.abs(o.v), 0.5); });
    });
    Object.keys(me).forEach(function (a) {
      var u = me[a].v, ax = C.axes[a];
      if (Math.abs(u) >= 1.5) (u > 0 ? ax.kHi : ax.kLo).forEach(function (k) { w[k] = (w[k] || 0) + 1; });
    });
    var like = Object.keys(w).filter(function (k) { return EM.byId[k]; }).sort(function (x, y) { return w[y] - w[x]; }).map(function (k) { return { id: k, w: w[k] }; });
    var liked = {}; like.forEach(function (x) { liked[x.id] = 1; });
    var strong = Object.keys(me).filter(function (a) { return Math.abs(me[a].v) >= 1; })
      .sort(function (x, y) { return Math.abs(me[y].v) * me[y].n - Math.abs(me[x].v) * me[x].n; });
    var challenge = [];
    strong.forEach(function (a) {
      var ax = C.axes[a];
      (me[a].v > 0 ? ax.kLo : ax.kHi).forEach(function (k) { if (EM.byId[k] && !liked[k] && challenge.indexOf(k) < 0) challenge.push(k); });
    });
    return { like: like, challenge: challenge.slice(0, 8) };
  }

  EM.compassEngine = { axes: AXES, ids: IDS, says: SAY, pos: POS, count: count, where: where, rank: rank, next: next, compare: compare, opposites: opposites, ideas: ideas, MIN: MIN };
})(window.EM);
