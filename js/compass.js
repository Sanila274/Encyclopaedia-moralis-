/* Scoring for "Which philosopher are you?" (data in data/which-compass.js).
   Kept apart from the page code so that tools/which-test.js can run exactly the same rules. */
(function (EM) {
  var C = EM.compass;
  var AXES = Object.keys(C.axes);
  var POS = {};            // thinker -> { axis: value }
  Object.keys(C.thinkers).forEach(function (id) {
    var p = {};
    C.thinkers[id].trim().split(/\s+/).forEach(function (tok) { p[tok[0]] = Number(tok.slice(1)); });
    POS[id] = p;
  });
  var PRIOR = 3;         // how many "average" answers every thinker starts with (keeps thin profiles from winning on luck)

  // answers: [{ q: question index, o: option index or null for "not sure" }]
  function where(answers) {
    var sum = {}, n = {};
    answers.forEach(function (a) {
      if (a.o === null || a.o === undefined) return;
      var q = C.questions[a.q], v = q.o[a.o].v;
      sum[q.a] = (sum[q.a] || 0) + v; n[q.a] = (n[q.a] || 0) + 1;
    });
    var out = {};
    Object.keys(sum).forEach(function (k) { out[k] = { v: sum[k] / n[k], n: n[k] }; });
    return out;
  }
  function matchOne(id, me) {
    var p = POS[id], s = 0, w = 0, shared = 0;
    Object.keys(me).forEach(function (a) {
      if (p[a] === undefined) return;
      var wt = Math.min(me[a].n, 2);
      s += wt * (1 - Math.abs(me[a].v - p[a]) / 4); w += wt; shared++;
    });
    return { id: id, score: (s + PRIOR * 0.5) / (w + PRIOR), shared: shared };
  }
  function rank(answers) {
    var me = where(answers);
    return Object.keys(POS).map(function (id) { return matchOne(id, me); })
      .sort(function (x, y) { return (y.score - x.score) || (y.shared - x.shared) || (x.id < y.id ? -1 : 1); });
  }
  // The next question is the one whose axis best separates the thinkers still near the top.
  function next(answers, rnd) {
    rnd = rnd || Math.random;
    var asked = {}, me = where(answers);
    answers.forEach(function (a) { asked[a.q] = 1; });
    var top = rank(answers).slice(0, 10), best = -1, pick = -1;
    var w0 = top[0].score;
    var ws = top.map(function (r) { return Math.exp((r.score - w0) * 25); });
    C.questions.forEach(function (q, qi) {
      if (asked[qi]) return;
      var vals = [], wts = [], cover = 0, tot = 0;
      top.forEach(function (r, i) { tot += ws[i]; var v = POS[r.id][q.a]; if (v !== undefined) { vals.push(v); wts.push(ws[i]); cover += ws[i]; } });
      var val = 0;
      if (vals.length > 1) {
        var W = wts.reduce(function (a, b) { return a + b; }, 0), m = 0, vr = 0;
        vals.forEach(function (v, i) { m += wts[i] * v; }); m /= W;
        vals.forEach(function (v, i) { vr += wts[i] * (v - m) * (v - m); }); vr /= W;
        val = vr * (cover / tot) + 0.15 * (cover / tot);
      }
      var seen = me[q.a] ? me[q.a].n : 0;
      val *= seen === 0 ? 1.6 : seen === 1 ? 1 : 0.3;
      val += rnd() * 0.04;
      if (val > best) { best = val; pick = qi; }
    });
    return pick;
  }
  // Ideas your answers support, strongest first; and ideas from the other side of your strongest views.
  function ideas(answers) {
    var w = {}, me = where(answers);
    answers.forEach(function (a) {
      if (a.o === null || a.o === undefined) return;
      var o = C.questions[a.q].o[a.o];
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
  // Where you and a thinker agree and differ, axis by axis.
  function compare(id, answers) {
    var p = POS[id], me = where(answers), agree = [], differ = [];
    Object.keys(me).forEach(function (a) {
      if (p[a] === undefined) return;
      var d = Math.abs(me[a].v - p[a]);
      if (d <= 0.75) agree.push({ a: a, d: d, n: me[a].n }); else if (d >= 2) differ.push({ a: a, d: d, n: me[a].n });
    });
    agree.sort(function (x, y) { return (x.d - y.d) || (y.n - x.n); });
    differ.sort(function (x, y) { return y.d - x.d; });
    return { agree: agree, differ: differ };
  }
  // Thinkers whose documented views are furthest from the user's, on at least `min` shared issues.
  function opposites(answers, n, min) {
    var me = where(answers), out = [];
    Object.keys(POS).forEach(function (id) {
      var p = POS[id], sh = 0, d = 0;
      Object.keys(me).forEach(function (a) { if (p[a] !== undefined) { sh++; d += Math.abs(me[a].v - p[a]); } });
      if (sh >= (min || 4)) out.push({ id: id, d: d / sh, n: sh });
    });
    out.sort(function (x, y) { return (y.d - x.d) || (y.n - x.n); });
    return out.slice(0, n || 4);
  }
  EM.compassEngine = { axes: AXES, pos: POS, where: where, rank: rank, next: next, ideas: ideas, compare: compare, opposites: opposites, MIN: 10 };
})(window.EM);
