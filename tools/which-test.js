// Tests "Which philosopher are you?" with the same matching rules the site uses (js/compass.js).
// 1. As themselves: every thinker, answering as their works do and "Not sure" elsewhere, comes first.
// 2. Admirers: people who mostly agree with a thinker, above all on the views the thinker is best known for,
//    and otherwise answer like an ordinary visitor. Their thinker should come first, or at least in the top five.
// 3. Realistic people, described by the kind of person they are and not by any thinker's answers.
// 4. Ordinary visitors and people who click at random: nobody comes up far too often, and nobody is out of reach.
// Run: node tools/which-test.js          everything (about a minute)
//      node tools/which-test.js peirce   only this thinker (a few seconds)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="((?:js\/i18n|js\/compass|data\/)[^"]+)"/g)].map(m => m[1]);
const ctx = { console, navigator: { language: 'en' } }; ctx.window = ctx; vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
const EM = ctx.EM, E = EM.compassEngine, Q = EM.compass.questions, ids = E.ids;
const at = {}; Q.forEach((q, i) => { at[q.id] = i; });
const best = {}; ids.forEach(id => { best[id] = new Set((EM.compass.thinkers[id].match(/[A-Z]+\d+(?=[a-e]\*)/g) || []).map(x => at[x])); });

let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };

// Ordinary visitors: six kinds of people, each with a leaning on every topic (-2 to 2). A rough model, set by judgement.
const KINDS = {
  secular: [.30, 'A.5 B.4 C-.7 D0 E.2 F-.7 G-1.3 H.7 I-1 J1.2 K-.8 L.7 M-.9 N.6 O.7 P.5 Q-.3 R-.3 T.2 U1.7 V-1 W.6 X-1 Y0 FO.4 PU.5 AR.9 CO.3 Z.6 S.3'],
  religious: [.25, 'A-.8 B.9 C0 D.8 E1 F1.3 G1.7 H.2 I.5 J.1 K1.6 L.3 M1 N.5 O.9 P-.5 Q.2 R1 T-.3 U.2 V1.6 W-.7 X.3 Y.7 FO.5 PU-.7 AR-.4 CO1 Z1.1 S-1'],
  spiritual: [.15, 'A0 B.9 C.2 D-.4 E.5 F.8 G.9 H1 I-.8 J.7 K.6 L-.5 M-.3 N-.1 O.8 P.5 Q-.5 R0 T.4 U1.3 V.9 W.9 X.8 Y-.4 FO-.9 PU1 AR.6 CO.3 Z.8 S-.9'],
  moderate: [.20, 'A.3 B.5 C-.5 D.6 E.7 F.4 G.1 H.3 I.2 J-.1 K.2 L.7 M.4 N.2 O.9 P-.4 Q0 R.6 T-.2 U1 V.1 W-.4 X-.5 Y.7 FO.7 PU-.6 AR.4 CO.8 Z.6 S-.4'],
  libertarian: [.05, 'A.2 B0 C-.3 D.4 E1.3 F.3 G-.6 H-.3 I-1.5 J-1.4 K-.5 L.8 M-.4 N.2 O.8 P-.6 Q0 R.6 T-.5 U.8 V-.6 W-.7 X-.9 Y.6 FO.9 PU-.7 AR.8 CO-1.1 Z.5 S.2'],
  rebel: [.05, 'A.2 B-.2 C-.3 D-.8 E-.2 F-.8 G-1.2 H-.8 I-1.2 J.8 K-1.4 L-.6 M-1.2 N-.8 O-1.2 P0 Q-.8 R-.6 T-.4 U1.2 V-1.1 W.6 X-.6 Y-.8 FO.6 PU1.2 AR1 CO-1.3 Z.6 S0']
};
const kinds = Object.keys(KINDS).map(name => ({ name, share: KINDS[name][0], lean: Object.fromEntries([...KINDS[name][1].matchAll(/([A-Z]+)(-?[\d.]+)/g)].map(m => [m[1], +m[2]])) }));
function visitor() {
  let x = rnd(), kind = kinds[0];
  for (const k of kinds) { if (x < k.share) { kind = k; break; } x -= k.share; }
  const view = {}; for (const a in kind.lean) view[a] = Math.max(-2.4, Math.min(2.4, kind.lean[a] + .8 * gauss()));
  return { kind: kind.name, view };
}
function says(v, qi) {   // the closer an answer is to the visitor's view, the likelier it is
  const w = Q[qi].o.map(o => Math.exp(-((o.v - (v.view[Q[qi].a] || 0)) ** 2) / 1.62) * (o.off ? .8 : 1));
  let x = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; }
  return w.length - 1;
}
function take(answers, n, answer) {   // go on with the questionnaire until n questions have been asked
  while (answers.length < n) { const q = E.next(answers, rnd); if (q < 0) break; answers.push({ q, o: answer(q) }); }
  return answers;
}
const place = (answers, id) => E.rank(answers).findIndex(r => r.id === id) + 1;
const STOPS = [10, 20, 30, 99], RUNS = 100;

// Realistic people. "J1bc" = question J1, answer b or c. Everything not listed gets "Not sure".
const PEOPLE = [
  ['committed utilitarian', 'A1ab A2ab B1d B2d C1c D1bc E1c E2cd G1cd G2d H1be I2cd J1ab J2a K1c L1a L2ab M1c M2c N1ab N2ab P1a P2ab Q1b R2ab U1ab U2a V1c V2cd W1a W2ab Z1ab Z2a S1b PU1b', 'singer bentham mill'],
  ['believer who trusts reason', 'A1cd B1ab C1a C2a D1a D2a E1ab F1a F2a G1a G2ab I3b K1a K2a L1a L2a M1b O1b Q1a Q2a R1a T1abd V1a V2ab X3c X4ab Y1b Y2d Y3a Z1d Z2cd S1cd PU1ac', 'descartes leibniz avicenna plato'],
  ['idealist who builds systems', 'C1ab C2a D1a G1b K1a K2a L1ab M1b N1a O1b Q1a Q2a R1c R2c X1ab X2a X3ab X4ab Y1b Y2d Y3ab CO1ab AR1c S1cd I3b', 'hegel leibniz plato'],
  ['pessimist', 'C1b D1c E1d E2d G1cd G2d H1cd H2cd K1d K2d L1cd N1de N2d O1d O2d R2a T1c V1c W1a W2ab X1ab X3ab Y1d Z2b CO1d AR1b S1cd PU1bd', 'schopenhauer'],
  ['existentialist', 'D1c E1a E2a F1cd G1cd G2d I1d J1ab K1c K2c L2d M1cd M2cd N1a N2a O1bc R1d R2d T2c U1a U2a V1c V2d Z1c Z2c CO1bc S1cd AR1c FO1ab', 'sartre beauvoir'],
  ['traditional Confucian', 'A1c B1a B2ab C1c G1b H1ae I1a I3b J1bc K1a K2a L1b L2b M1a M2ab N1a N2b O1b P1d P2d R1ab R2ab U1cd V2c Z1d Z2d CO1a PU1c AR1d FO1b', 'confucius mencius xunzi'],
  ['Daoist free spirit', 'D1cd D2cd F1d F2c G1b G2c H1b I1cd I3d K2a L2c M1cd M2c N1d N2d O1ab Q1c Y1cd Y2ab Y3d Z1cd Z2b CO1cd S1d PU1d FO1cd', 'zhuangzi laozi'],
  ['empiricist sceptic', 'A1b C1cd C2d D1c D2c E1c E2c F1cd F2c G1c G2d I2c J1c K2c L1cd L2c M1b P1c R2a V1cd V2c W1c W2c X4cd Y1c Y3ac Z2a S1c AR1b PU1b', 'hume'],
  ['hard-nosed realist about power', 'A1a A2a B1d C1c G1cd H1cd H2d I1ab I2ab I3a J1cd K1d L1a M1c N1a P2c R2a T1c Z2e FO1a PU1b V1c', 'hobbes machiavelli han-fei'],
  ['liberal egalitarian', 'A1bc A2bd B1c D1bc E1b G1c H1be I1cd I2cd I3c J1b J2b K1bc L1b L2b M1c N1ab N2b O1b P1b P2ab Q1b R1b R2b T1e U1ab U2a V1c W1bc Z1c Z2c S1c PU1bc CO1bc FO1b', 'rawls mill russell'],
  ['Stoic', 'A1cd B1a B2ab D1b E1c E2cd F2c G1ab G2bc H1ae I3b K1a K2a L1a L2a M1b N1b N2bc O1b P1ab P2ab R1a R2a T1ab V1cd V2c W1c X2b Z1d Z2bd CO1ab PU1c', 'marcus-aurelius'],
  ['anarchist who trusts cooperation', 'G1cd G2d H1ab H2ab I1d I2d I3de J1a J2a K1c M1cd M2c N1a N2a P2a R1bc T1e U1a U2a V1c FO1abc PU1d CO1ab Z1c Z2c S1ab', 'kropotkin'],
  ['common-sense analyst', 'A1bc B1bc D1b D2b E1bc F2b G1cd G2d I3c K1bc L1b M1b N1c Q1bd Q2d X1c X3c Y1a Y2c Y3a Z1c S1c AR1ab', 'moore'],
  ['only minds and ideas are real', 'C1cd C2d D1b F1a F2a G1a G2ab K1a L1ab M1b V1a V2ab X1a X2a X3a X4d Y1ac Y2cd', 'berkeley'],
  ['contemplative mystic', 'B1a C1a F1a F2a G1a K1a K2a L1a N1de N2d O1ab V1a V2a X1a X2a X4a Y1de Y2d Z1d Z2bd CO1d W1ab W2ab S1d', 'plotinus plato'],
  ['Nietzschean', 'C1c D1c E1cd F1d F2cd G1d G2d I1c I3b J1cd K1c K2d L1cd L2cd M1d M2cd N1d O1a O2a Q1c R1cd V1cd V2d Y1d Y2a Y3d Z1cd Z2e CO1d FO1a AR1ab S1c PU1d', 'nietzsche'],
  ['pragmatist', 'A1b B1b B2a C1c D1c E1b F2c G1bc H1e I2c I3ce J1ab J2b K1c L1b L2b M1c M2b N1ab N2b O1b Q1c R1b R2bc T1e U1ab U2a V1bc X2bc X4c Y2b Y3c Z1c Z2c S1b AR1b PU1c CO1ab', 'dewey james peirce'],
  ['feminist of the Enlightenment', 'B1a B2a D1b E1b F1a G1ab G2b H1e I1d I3c J1ab K1a L1a L2a M1cd M2c N1a N2ab O1b T1ab U1a U2a V1a V2ab W1bc Y2cd Z1d Z2c CO1bc PU1cd', 'wollstonecraft'],
  ['Kantian', 'A1d A2d B1c B2c C1b C2b D1ab D2a E1ab E2a F1b G1b I2c I3c L1a L2a M2b N2b P2a Q1a R2ab T1cd T2c V1b V2b W1cd X1b X3b X4b Y1d Z1d Z2d S1c AR1a PU1a CO1c', 'kant'],
  ['secular libertarian', 'A1b A2bc C1c D1b E1b F1c G1cd G2d H1c I1d I2d I3cd J1d J2d K1c L1a M1c P1c Q1bc T1c U1b V1c V2d W1c W2c Y1b Y2c Z1c Z2c S1b PU1ab CO1c AR1b FO1b', 'nozick'],
  ['believer in the free market', 'A1c B1b C1c D1b E1ab E2b G1ab G2ab H1ac I1c I2c I3c J1cd J2d K1a L1bc M1b N1b P1cd P2c T1c U1c V1ab V2b W1c W2c Y1a Y2cd Z1cd Z2bc S1c PU1a CO1bc FO1b', 'smith locke'],
  ['traditional conservative', 'A1c B1ab B2b C1c D1b E1b F1a G1a G2ab H1c I1a I2b I3bc J1c J2c K1a K2a L1bc L2b M1a M2a N1b N2b P1d P2cd R1ab T1cd U1cd V1a V2b W1c W2c Y2d Z1d Z2d S1cd PU1ab CO1a AR1cd FO1b', 'burke'],
  ['progressive activist', 'A1b A2b B1c C1c D1c E1c E2d F1c G1cd G2d H1be I1d I2c I3e J1a J2ab K1c L1b M1d N1a N2a P1a P2a R1c R2c T1e U1a U2a V1c V2d W1ab W2ab X2c Y2b Z1c Z2c S1b PU1d CO1ab AR1c FO1abc', 'marx beauvoir dewey kropotkin'],
  ['effective altruist', 'A1ab A2ab B1d B2d C1c D1c E1c G1cd G2d H1be I2c I3c J1ab J2a K1c L1a L2a M1c M2c N1ab N2b P1a P2a R2b U1ab U2a V1c W1a W2a X2c Y2c Z1bc Z2c S1bc PU1b AR1be FO1b', 'singer'],
  ['believer who trusts the heart', 'A1d D1cd D2c E1ab F1a F2a G1a G2a H1cd K1a K2a L1cd L2d M1bc N1cd N2cd O1c T1d V1a V2a Z1d Z2d S1d CO1bd', 'pascal kierkegaard'],
  ['quiet seeker of pleasure', 'A1b B1b D1b G1c G2d K1b K2c L1b L2ab M1c N1cd N2cd O1b P1c V1cd V2d X1d X2cd X3d Y1ab Z1ab Z2ab S1b', 'epicurus'],
  ['non-violent reformer', 'A1cd A2d B1a B2b F1a G1ab H1ab I1d I2c I3cde J1ab J2a K1a M1b N1a N2a P1ab P2ab U1ab U2ab V1a W1ab W2ab FO1d PU1c Z1d Z2d CO1ab', 'gandhi'],
  ['democrat who thinks society spoils us', 'C1c F1a G1b G2b H1b H2b I1d I3e J1a J2b L1c L2c M1d M2c P2c R1c R2c T1e V1a S1d CO1d AR1d', 'rousseau'],
  ['citizen who thinks for themselves', 'E1b I1d I2c I3e L1b L2a N1a N2ab O1b Q1c R2d T1b T2a Y2b Y3a Z1c Z2ce FO1c CO1b AR1a S1d', 'arendt'],
  ['absurdist', 'D1c G1c G2d K1d K2cd M2c N2a O1ab O2a Q1c V1c V2d FO1c PU1d Z1c AR1c', 'camus'],
  ['believer in balance and good habits', 'B1a B2ab C1c D1ab E1b G1b H1e I3b J1c K1b L1ab L2b M1b N1ae O1b P1c Q1b Q2b R1a T1c X4c Y1ab Y2d Y3a Z1c Z2c CO1a PU1c AR1c', 'aristotle'],
  ['determinist who finds God in nature', 'C1a D1a E1d E2d F2c G1b G2c I2cd K1b L1a L2a M1c N1e Q1a Q2a R2a T1b V2c X2b X4b Y2d Z1d Z2c S1b', 'spinoza']
];

if (!isMainThread) {
  const { part, share, of, only } = workerData; seed = 1000 + 7919 * share + part.length;
  const mine = ids.filter((id, i) => only ? id === only : i % of === share);
  if (part === 'self') {
    parentPort.postMessage(mine.map(id => [id, STOPS.map(n => { let w = 1; for (let r = 0; r < 5; r++) w = Math.max(w, place(take([], n, q => { const o = E.says[id][q]; return o === undefined ? null : o; }), id)); return w; })]));
  } else if (part === 'admirers') {
    const N = 32;
    parentPort.postMessage(mine.map(id => {
      const t1 = STOPS.map(() => 0), t5 = STOPS.map(() => 0);
      for (let r = 0; r < N; r++) {
        const v = visitor(), a = [], answer = q => { const o = E.says[id][q]; return o !== undefined && rnd() < (best[id].has(q) ? .9 : .6) ? o : says(v, q); };
        STOPS.forEach((n, i) => { const p = place(take(a, n, answer), id); if (p === 1) t1[i]++; if (p <= 5) t5[i]++; });
      }
      return [id, t1.map(x => x / N), t5.map(x => x / N)];
    }));
  } else if (part === 'people') {
    parentPort.postMessage(PEOPLE.filter((_, i) => i % of === share).map(([name, views, expect]) => {
      const want = {}; views.split(' ').forEach(t => { const m = /^([A-Z]+\d+)([a-e]+)$/.exec(t); if (!m || at[m[1]] === undefined || [...m[2]].some(l => !Q[at[m[1]]].o['abcde'.indexOf(l)])) throw new Error(`${name}: ${t}`); want[at[m[1]]] = m[2]; });
      const good = expect.split(' '), seen = {}; let f1 = 0, f3 = 0;
      for (let r = 0; r < RUNS; r++) {
        const top = E.rank(take([], 30, q => want[q] ? 'abcde'.indexOf(want[q][Math.floor(rnd() * want[q].length)]) : null)).slice(0, 3).map(x => x.id);
        if (good.includes(top[0])) f1++; if (top.some(x => good.includes(x))) f3++; top.forEach(x => { seen[x] = (seen[x] || 0) + 1; });
      }
      return [name, good.join(', '), f1 / RUNS, f3 / RUNS, Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]).join(', ')];
    }));
  } else {
    const N = 500, first = {}, five = {}, click = {}, byKind = {}, pct = [];
    ids.forEach(id => { first[id] = five[id] = click[id] = 0; });
    for (let r = 0; r < N; r++) {
      const v = visitor(), res = E.rank(take([], 25, q => says(v, q)));
      first[res[0].id]++; res.slice(0, 5).forEach(x => five[x.id]++); pct.push([res[0].pct, res[4].pct]);
      (byKind[v.kind] = byKind[v.kind] || {})[res[0].id] = (byKind[v.kind][res[0].id] || 0) + 1;
      click[E.rank(take([], 25, q => Math.floor(rnd() * Q[q].o.length)))[0].id]++;
    }
    parentPort.postMessage({ N, first, five, click, byKind, pct });
  }
} else {
  const only = process.argv[2]; if (only && !ids.includes(only)) { console.error('No thinker called ' + only); process.exit(2); }
  const jobs = []; const of = only ? 1 : 4;
  (only ? ['self', 'admirers'] : ['visitors', 'admirers', 'self', 'people']).forEach(part => { for (let share = 0; share < of; share++) jobs.push({ part, share, of, only }); });
  const out = { self: [], admirers: [], people: [], visitors: [] }; let running = 0, fail = 0;
  const pc = x => Math.round(100 * x) + '%', flag = bad => { if (bad) fail++; return bad ? '   <-- CHECK' : ''; };
  const start = () => { while (running < 4 && jobs.length) { const j = jobs.shift(); running++; new Worker(__filename, { workerData: j }).on('message', m => out[j.part].push(...[].concat(j.part === 'visitors' ? [m] : m))).on('error', e => { console.error(e); process.exit(1); }).on('exit', () => { running--; jobs.length || running ? start() : report(); }); } };
  function report() {
    const self = Object.fromEntries(out.self), adm = Object.fromEntries(out.admirers.map(x => [x[0], x])), list = ids.filter(id => self[id]);
    console.log('Every thinker as themselves (worst place in 5 runs), and 32 of their admirers (first place / top five),\nafter 10, 20, 30 and all questions:');
    list.forEach(id => { const s = self[id], a = adm[id]; console.log(id.padEnd(16), s.join(' ').padEnd(10), STOPS.map((_, i) => (pc(a[1][i]) + ' / ' + pc(a[2][i])).padStart(13)).join(''), flag(s[1] > 1 || s[2] > 1 || s[3] > 1 || s[0] > 3 || a[2][1] < .8 || a[1][3] < .8)); });
    const mean = (k, i) => list.reduce((x, id) => x + adm[id][k][i], 0) / list.length;
    console.log('all'.padEnd(27), STOPS.map((_, i) => (pc(mean(1, i)) + ' / ' + pc(mean(2, i))).padStart(13)).join(''), flag(!only && (mean(1, 1) < .85 || mean(2, 1) < .95 || mean(1, 3) < .95)));
    if (!only) {
      console.log('\nRealistic people after 30 questions: an expected thinker first / in the top three, and who they mostly get');
      out.people.sort((a, b) => a[3] - b[3]).forEach(p => console.log(p[0].padEnd(38), (pc(p[2]) + ' / ' + pc(p[3])).padEnd(12), 'expected ' + p[1].padEnd(32), 'got ' + p[4], flag(p[3] < .9)));
      const N = out.visitors.reduce((a, r) => a + r.N, 0), sum = k => { const t = {}; ids.forEach(id => { t[id] = out.visitors.reduce((a, r) => a + r[k][id], 0) / N; }); return Object.entries(t).sort((a, b) => b[1] - a[1]); };
      const show = l => l.map(x => x[0] + ' ' + (100 * x[1]).toFixed(1) + '%').join(', ');
      const first = sum('first'), five = sum('five'), click = sum('click');
      console.log(`\n${N} ordinary visitors after 25 questions, first place: ${show(first.slice(0, 8))} … ${show(first.slice(-5))}${flag(first[0][1] > .12)}`);
      console.log(`in the top five least often: ${show(five.slice(-6))}${flag(five[five.length - 1][1] === 0)}`);
      const kindsOut = {}; out.visitors.forEach(r => Object.entries(r.byKind).forEach(([k, m]) => Object.entries(m).forEach(([id, n]) => { (kindsOut[k] = kindsOut[k] || {})[id] = (kindsOut[k][id] || 0) + n; })));
      Object.entries(kindsOut).forEach(([k, m]) => { const n = Object.values(m).reduce((a, b) => a + b, 0); console.log('  ' + k.padEnd(12), Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 7).map(x => x[0] + ' ' + pc(x[1] / n)).join(', ')); });
      const p = out.visitors.flatMap(r => r.pct), mid = i => p.map(x => x[i]).sort((a, b) => a - b)[p.length >> 1];
      console.log(`usual match shown: first ${mid(0)}%, fifth ${mid(1)}%`);
      console.log(`random clicking, first place: ${show(click.slice(0, 5))} … ${show(click.slice(-3))}${flag(click[0][1] > .08 || click[click.length - 1][1] === 0)}`);
    }
    console.log(fail ? `\n${fail} line(s) to check.` : '\nAll good.');
    process.exitCode = fail ? 1 : 0;
  }
  start();
}
