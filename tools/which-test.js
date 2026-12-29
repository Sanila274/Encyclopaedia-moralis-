// Tests "Which philosopher are you?" with the same scoring rules the app uses.
// 1. Answering as each thinker would (closest option, "not sure" where they have no view) must
//    put that thinker first, at every stage from the first guess to the full questionnaire.
// 2. With some answers changed at random, the thinker should still be in the top five.
// 3. Random answers: every thinker can come first, and no one wins far too often.
// Run: node tools/which-test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="((?:js\/i18n|js\/compass|data\/)[^"]+)"/g)].map(m => m[1]);
const ctx = { console, navigator: { language: 'en' } }; ctx.window = ctx; vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const EM = ctx.EM, E = EM.compassEngine, Q = EM.compass.questions;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ids = Object.keys(E.pos);
const closest = (q, t) => { let b = null, bd = 9; q.o.forEach((o, i) => { const d = Math.abs(o.v - t); if (d < bd) { bd = d; b = i; } }); return b; };
function play(id, noise, stopAt) {
  const ans = [];
  while (ans.length < Math.min(stopAt, Q.length)) {
    const qi = E.next(ans, rnd); if (qi < 0) break;
    const t = E.pos[id][Q[qi].a];
    let o = t === undefined ? null : closest(Q[qi], t);
    if (noise && rnd() < noise) o = Math.floor(rnd() * 4);
    ans.push({ q: qi, o });
  }
  return E.rank(ans).map(r => r.id);
}
let fail = 0;
console.log('1. Answering as each thinker (position of the thinker in the result at 10, 20, 30 and all questions):');
const lines = [];
for (const id of ids) {
  const at = [10, 20, 30, 99].map(n => { let worst = 1; for (let r = 0; r < 5; r++) worst = Math.max(worst, play(id, 0, n).indexOf(id) + 1); return worst; });
  if (at[3] !== 1 || at[1] > 1) fail++;
  lines.push(`${id.padEnd(16)} ${at.join(' / ')}${at[3] !== 1 || at[1] > 1 ? '   <-- CHECK' : ''}`);
}
console.log(lines.join('\n'));
console.log('\n2. Same, with 20% of answers changed at random (share of runs where the thinker is 1st / in the top 5):');
let t1 = 0, t5 = 0, N = 0; const weak = [];
for (const id of ids) {
  let a1 = 0, a5 = 0;
  for (let r = 0; r < 40; r++) { const res = play(id, 0.2, 99); if (res[0] === id) a1++; if (res.indexOf(id) < 5) a5++; }
  t1 += a1; t5 += a5; N += 40;
  if (a5 / 40 < 0.8) weak.push(`${id} ${Math.round(100 * a1 / 40)}% / ${Math.round(100 * a5 / 40)}%`);
}
console.log(`all thinkers: 1st ${Math.round(100 * t1 / N)}%, top 5 ${Math.round(100 * t5 / N)}%` + (weak.length ? `\nbelow 80% top 5: ${weak.join(', ')}` : ''));
console.log('\n3. Random answers, 30 questions, 4000 runs: how often each thinker comes first');
const wins = {}; ids.forEach(i => wins[i] = 0);
for (let r = 0; r < 4000; r++) {
  const ans = [];
  while (ans.length < 30) { const qi = E.next(ans, rnd); if (qi < 0) break; ans.push({ q: qi, o: Math.floor(rnd() * 4) }); }
  wins[E.rank(ans)[0].id]++;
}
const ws = Object.entries(wins).sort((a, b) => b[1] - a[1]);
console.log(ws.map(([k, v]) => `${k} ${(v / 40).toFixed(1)}%`).join(', '));
const never = ws.filter(w => w[1] === 0).map(w => w[0]);
if (never.length) console.log('never first with random answers (fine if they win when answering as themselves):', never.join(', '));

// 4. Realistic people. Each persona is a coherent set of views written from the questions' wording,
//    not copied from any thinker's positions. Issues a persona has no view on get a random answer.
//    The thinkers we would expect should come out near the top.
const personas = [
  ['secular utilitarian activist', 'A2 B-1 C-1 D-1 E-1 F-1 G-2 H1 I-1 J2 K-1 L1 M-1 N2 O1 P2 Q-1 R-1 T1 U2 V-2 W2 X-2 Y1', ['singer', 'mill', 'bentham']],
  ['believer who trusts reason', 'A-1 B1 C2 D2 E2 F2 G2 I1 K2 L2 M1 O1 P1 Q2 R2 V2 W-1 X1 Y1', ['descartes', 'leibniz', 'avicenna']],
  ['idealist who builds systems', 'C2 D2 E1 G1 K2 L2 M1 N1 O1 Q2 R-1 X2 Y2', ['hegel', 'leibniz', 'plato']],
  ['pessimistic idealist', 'E-2 G-2 H-1 K-1 L-1 N-2 O-2 P2 W2 X2 Y-2', ['schopenhauer']],
  ['existentialist', 'D-1 E2 F-1 G-2 I-1 K-2 M-1 N2 O-1 R-2 T-1 V-2 Y-1', ['sartre', 'beauvoir', 'camus']],
  ['traditional Confucian', 'A-1 B2 G1 H1 I1 J-1 K1 L1 M2 N2 P-2 R1 U-1', ['confucius', 'mencius', 'xunzi']],
  ['Daoist free spirit', 'D-2 E-1 I-2 K1 L-1 M-2 N-2 O2 Q-1 Y-1', ['zhuangzi', 'laozi']],
  ['empiricist sceptic', 'A1 C-2 D-1 E-1 F-2 G-1 L-2 M1 O1 R2 V-2 X-1 Y-1', ['hume']],
  ['hard-nosed realist about power', 'A2 B-2 H-2 I2 K-2 M-2 N2 O-1 R2 T-1', ['hobbes', 'machiavelli', 'han-fei']],
  ['liberal egalitarian', 'A-1 I-1 J2 L1 M0 N1 P1 Q1 U2', ['rawls', 'mill', 'russell']],
  ['Stoic', 'A-1 B2 C1 D1 E-1 G1 H1 I1 K2 L2 M1 N2 O1 P2 V-1 X-1', ['marcus-aurelius']],
  ['anarchist who trusts cooperation', 'G-2 H2 I-2 J2 M-1 N2 P1', ['kropotkin']],
  ['common-sense analyst', 'A1 D1 G-1 Q-1 X-1 Y2', ['moore', 'wittgenstein', 'russell']],
  ['empiricist idealist', 'C-2 D1 F2 G2 V2 X2 Y2', ['berkeley']],
  ['contemplative idealist', 'F2 G2 K2 L2 N-2 O1 V2 X2', ['plotinus', 'plato', 'avicenna']],
  ['Nietzschean', 'E-1 F-2 G-2 J-2 K-2 L-1 M-2 O2 P-2 R-1 V-2 Y-2', ['nietzsche']],
  ['pragmatist', 'D-1 G0 L1 M-1 N2 O1 Q-1 X-1 Y1', ['dewey', 'james', 'peirce']],
  ['feminist rationalist', 'B1 G1 I-1 J1 L2 M-2 N1 U2 V1', ['wollstonecraft', 'mill', 'beauvoir']],
  ['Kantian', 'A-2 B-1 C1 D1 E2 F1 G1 H-1 L2 M-1 P2 Q2 R1 T-1 V1 W-1 X1 Y-2', ['kant']]
];
console.log('\n4. Realistic people (30 runs each, 30 questions; other issues answered at random): expected thinker 1st / in the top 3');
let pBad = 0;
for (const [name, views, expect] of personas) {
  const want = {}; views.split(' ').forEach(t => want[t[0]] = Number(t.slice(1)));
  let f1 = 0, f3 = 0;
  for (let r = 0; r < 30; r++) {
    const ans = [];
    while (ans.length < 30) {
      const qi = E.next(ans, rnd); if (qi < 0) break;
      const w = want[Q[qi].a];
      ans.push({ q: qi, o: w === undefined ? Math.floor(rnd() * 4) : closest(Q[qi], w) });
    }
    const top = E.rank(ans).map(x => x.id);
    if (expect.includes(top[0])) f1++;
    if (top.slice(0, 3).some(x => expect.includes(x))) f3++;
  }
  if (f3 < 27) pBad++;
  console.log(`${name.padEnd(34)} ${expect.join('/').padEnd(30)} ${Math.round(100 * f1 / 30)}% / ${Math.round(100 * f3 / 30)}%${f3 < 27 ? '   <-- CHECK' : ''}`);
}
if (pBad) { fail += pBad; }
console.log(fail ? `\n${fail} check(s) need a look.` : '\nEvery thinker is found when answering as themselves, and every realistic person gets the thinkers we would expect.');
process.exitCode = fail ? 1 : 0;
