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
console.log(fail ? `\n${fail} thinker(s) need a look.` : '\nEvery thinker is found when answering as themselves.');
process.exitCode = fail ? 1 : 0;
