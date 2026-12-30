// Checks the data files: counts, missing references, examples that give away the answer.
// Run: node tools/validate.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="((?:js\/i18n|data\/)[^"]+)"/g)].map(m => m[1]);
const ctx = { window: {}, console, navigator: { language: 'en' } };
ctx.window = ctx; vm.createContext(ctx);
for (const f of files) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) { console.log('MISSING FILE', f); continue; }
  vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: f });
}
const EM = ctx.EM;
const problems = [];
const byCat = {};
EM.concepts.forEach(c => {
  byCat[c.c] = (byCat[c.c] || 0) + 1;
  if (!EM.catById[c.c]) problems.push(`concept ${c.id}: unknown category ${c.c}`);
  ['n', 'd'].forEach(k => { if (!c[k] || !c[k][0] || !c[k][1]) problems.push(`concept ${c.id}: missing ${k}`); });
  if (!c.ex || !c.ex[0] || !c.ex[1]) problems.push(`concept ${c.id}: missing example`);
  (c.p || []).forEach(p => { if (!EM.philosophers[p]) problems.push(`concept ${c.id}: unknown thinker ${p}`); });
  ['r', 'o', 'x'].forEach(k => (c[k] || []).forEach(id => { if (!EM.byId[id]) problems.push(`concept ${c.id}: ${k} -> unknown ${id}`); }));
  if (c.q && c.q.by && !EM.philosophers[c.q.by]) problems.push(`concept ${c.id}: quote by unknown ${c.q.by}`);
  // the example must not name the concept
  if (c.ex) {
    const name = c.n[0].replace(/\(.*?\)/g, '').trim().toLowerCase();
    if (name.length > 4 && c.ex[0].toLowerCase().includes(name)) problems.push(`concept ${c.id}: example contains its own name "${name}"`);
    const zh = c.n[1].replace(/（.*?）/g, '').trim();
    if (zh.length > 1 && c.ex[1].includes(zh)) problems.push(`concept ${c.id}: zh example contains its own name "${zh}"`);
  }
});
// one entry per title, and no "also known as" that is really another entry
const titleOf = {}, aliasOf = {}, low = s => s.toLowerCase();
EM.concepts.forEach(c => c.n.forEach(t => {
  if (titleOf[low(t)]) problems.push(`concept ${c.id}: same title as ${titleOf[low(t)]} ("${t}")`);
  titleOf[low(t)] = c.id;
}));
EM.concepts.forEach(c => (c.aka || []).forEach(a => {
  const owner = titleOf[low(a)] || aliasOf[low(a)];
  if (owner) problems.push(`concept ${c.id}: "also known as ${a}" is already used by ${owner}`);
  aliasOf[low(a)] = c.id;
}));
// links show on both pages, so a pair is either related or opposed, never both
EM.concepts.forEach(c => (c.o || []).forEach(id => {
  if ((c.r || []).includes(id) || ((EM.byId[id] || {}).r || []).includes(c.id)) problems.push(`concepts ${c.id} and ${id}: both related and opposed`);
}));
// a quotation used twice reads the same in Chinese
const quoteZh = {};
EM.concepts.filter(c => c.q).forEach(c => {
  const k = low(c.q.en).replace(/[^a-z]/g, '');
  if (quoteZh[k] && quoteZh[k].zh !== c.q.zh) problems.push(`concept ${c.id}: same quote as ${quoteZh[k].id} but different Chinese`);
  quoteZh[k] = { id: c.id, zh: c.q.zh };
});
Object.entries(EM.philosophers).forEach(([id, p]) => {
  (p.inf || []).forEach(x => { if (!EM.philosophers[x]) problems.push(`thinker ${id}: influenced by unknown ${x}`); });
  if (!p.n || !p.b || !p.s || !p.y) problems.push(`thinker ${id}: missing fields`);
  (p.w || []).forEach(w => { if (!/^《.+》(（.+）)?$/.test(w[1])) problems.push(`thinker ${id}: the Chinese title "${w[1]}" needs 《》`); });
});
const ids = new Set();
EM.scenarios.forEach(s => {
  if (ids.has(s.id)) problems.push(`scenario ${s.id}: duplicate id`);
  ids.add(s.id);
  (s.k || []).forEach(k => { if (!EM.byId[k]) problems.push(`scenario ${s.id}: unknown concept ${k}`); });
  (s.p || []).forEach(p => { if (!EM.philosophers[p]) problems.push(`scenario ${s.id}: unknown thinker ${p}`); });
  if (!(s.a >= 0 && s.a < s.o.length)) problems.push(`scenario ${s.id}: bad answer index`);
  ['s', 'q', 'x'].forEach(k => { if (!s[k] || !s[k][0] || !s[k][1]) problems.push(`scenario ${s.id}: missing ${k}`); });
  s.o.forEach((o, i) => { if (!o[0] || !o[1]) problems.push(`scenario ${s.id}: option ${i} missing a language`); });
});
// an answer option that names an entry or a thinker outright uses the same Chinese name
const plain = s => s.replace(/\s*(\(.*?\)|（.*?）)/g, '').replace(/[“”‘’《》]/g, '').trim(), zhName = {};
EM.concepts.forEach(c => { zhName[low(plain(c.n[0]))] = plain(c.n[1]); });
Object.values(EM.philosophers).forEach(p => { zhName[low(plain(p.n[0]))] = plain(p.n[1]); });
EM.scenarios.forEach(s => s.o.forEach((o, i) => {
  const zh = zhName[low(plain(o[0]))];
  if (zh && !plain(o[1]).includes(zh)) problems.push(`scenario ${s.id}: option ${i} says "${o[1]}", the dictionary says "${zh}"`);
}));
// English mode shows no Chinese characters (`aka` mixes both languages and is sorted out when it is shown)
const han = /[\u3400-\u9fff]/;
const noHan = (where, o, key) => {
  if (key === 'aka' || !o || typeof o !== 'object') return;
  if (Array.isArray(o) && typeof o[0] === 'string' && typeof o[1] === 'string' && han.test(o[1])) {
    if (han.test(o[0])) problems.push(`${where}: Chinese characters in the English text ("${o[0].match(/.{0,20}[\u3400-\u9fff]+/)[0]}")`);
    return;
  }
  if (typeof o.en === 'string' && han.test(o.en)) problems.push(`${where}: Chinese characters in the English text ("${o.en}")`);
  Object.entries(o).forEach(([k, v]) => noHan(`${where} ${k}`, v, k));
};
EM.concepts.forEach(c => noHan(`concept ${c.id}`, c));
EM.scenarios.forEach(s => noHan(`scenario ${s.id}`, s));
Object.entries(EM.philosophers).forEach(([id, p]) => noHan(`thinker ${id}`, p));
[['reads', EM.reads], ['debates', EM.debates], ['paths', EM.paths]].forEach(([name, part]) => (part || []).forEach(x => noHan(`${name} ${x.id}`, x)));
// initials in Chinese names: G·E·摩尔, not G. E. 摩尔
[EM.concepts, EM.philosophers, EM.scenarios, EM.reads, EM.debates, EM.paths].forEach(part => {
  (JSON.stringify(part || []).match(/[A-Z]\. ?[\u4e00-\u9fff]{1,4}/g) || []).forEach(m => problems.push(`Chinese name with spaced initials: ${m}`));
});
// philosophy reads
const readIds = new Set();
(EM.reads || []).forEach(r => {
  if (readIds.has(r.id)) problems.push(`read ${r.id}: duplicate id`);
  readIds.add(r.id);
  [].concat(r.by || []).forEach(p => { if (!EM.philosophers[p]) problems.push(`read ${r.id}: unknown thinker ${p}`); });
  if (!EM.catById[r.c]) problems.push(`read ${r.id}: unknown category ${r.c}`);
  if (!['book', 'dialogue', 'essay', 'guide'].includes(r.k)) problems.push(`read ${r.id}: bad kind ${r.k}`);
  if (!/^https:\/\//.test(r.url || '')) problems.push(`read ${r.id}: url must be https`);
  ['t', 'd'].forEach(k => { if (!r[k] || !r[k][0] || !r[k][1]) problems.push(`read ${r.id}: missing ${k}`); });
  if (r.k !== 'guide' && r.y == null) problems.push(`read ${r.id}: missing year`);
});
const urls = {};
(EM.reads || []).forEach(r => { if (urls[r.url]) problems.push(`read ${r.id}: same link as ${urls[r.url]}`); urls[r.url] = r.id; });
// tree branches: every thinker on exactly one branch
const onTree = {};
(EM.treeLanes || []).forEach(l => l.m.forEach(id => {
  if (!EM.philosophers[id]) problems.push(`tree ${l.id}: unknown thinker ${id}`);
  if (onTree[id]) problems.push(`tree: ${id} is on two branches (${onTree[id]}, ${l.id})`);
  onTree[id] = l.id;
}));
Object.entries(EM.treeKey || {}).forEach(([p, c]) => { if (!EM.philosophers[p] || !EM.byId[c]) problems.push(`tree key idea: ${p} -> ${c}`); });
// answer-option links: one entry per option, each a known concept, a known thinker ("p:id") or null
Object.entries(EM.optionLinks || {}).forEach(([sid, links]) => {
  const s = EM.scenarios.find(x => x.id === sid);
  if (!s) { problems.push(`option links: unknown scenario ${sid}`); return; }
  if (links.length !== s.o.length) problems.push(`option links ${sid}: ${links.length} links for ${s.o.length} options`);
  links.forEach(v => { if (v && !(v.indexOf('p:') === 0 ? EM.philosophers[v.slice(2)] : EM.byId[v])) problems.push(`option links ${sid}: unknown ${v}`); });
});
EM.scenarios.forEach(s => { if (EM.optionLinks && !EM.optionLinks[s.id]) problems.push(`option links: scenario ${s.id} has none (add it to data/option-links.js)`); });
Object.keys(EM.philosophers).forEach(id => { if (!onTree[id]) problems.push(`tree: ${id} is on no branch (add it to data/tree.js)`); });
// "Which philosopher are you?": thinkers' answers, questions, ideas and portraits all line up
const pair = (x) => Array.isArray(x) && x[0] && x[1];
if (EM.compass) {
  const C = EM.compass, axes = Object.keys(C.axes), port = Object.assign({}, (EM.whichQuiz || {}).results, C.blurbs);
  const quiz = m => problems.push('which quiz: ' + m), byId = {};
  axes.forEach(a => {
    const x = C.axes[a];
    ['n', 'lo', 'hi'].forEach(f => { if (!pair(x[f])) quiz(`axis ${a} missing ${f}`); });
    [...x.kLo, ...x.kHi].forEach(k => { if (!EM.byId[k]) quiz(`axis ${a} idea ${k} unknown`); });
    if (!C.questions.some(q => q.a === a)) quiz(`no question for axis ${a}`);
  });
  C.questions.forEach((q, i) => {
    if (byId[q.id]) quiz(`two questions called ${q.id}`);
    byId[q.id] = q;
    if (!axes.includes(q.a)) quiz(`question ${q.id} unknown axis ${q.a}`);
    if (!pair(q.q)) quiz(`question ${q.id} missing a language`);
    if (q.o.length < 4 || q.o.length > 5) quiz(`question ${q.id} should have 4 or 5 answers`);
    q.o.forEach((o, j) => {
      if (!pair(o.t)) quiz(`question ${q.id} answer ${j} missing a language`);
      if (!(o.v >= -2 && o.v <= 2) || !((o.off || 0) >= 0 && (o.off || 0) <= 2)) quiz(`question ${q.id} answer ${j} bad value`);
      (o.k || []).forEach(k => { if (!EM.byId[k]) quiz(`question ${q.id} idea ${k} unknown`); });
    });
  });
  // Saved results remember a question by its place in the list, so these must never move or go. Add new ids at the end here too.
  const ORDER = 'A1 A2 B1 B2 C1 C2 D1 D2 E1 E2 F1 F2 G1 G2 H1 H2 I1 I2 J1 J2 K1 K2 L1 L2 M1 M2 N1 N2 O1 O2 P1 P2 Q1 Q2 R1 R2 T1 T2 U1 U2 V1 V2 W1 X1 X2 X3 Y1 Y2 W2 FO1 I3 X4 Y3 Z1 Z2 S1 AR1 PU1 CO1';
  if (C.questions.map(q => q.id).join(' ') !== ORDER) quiz('the questions are not in the saved order (add new ones at the end, and to ORDER in tools/validate.js)');
  Object.entries(C.thinkers).forEach(([id, s]) => {
    if (!EM.philosophers[id]) quiz(`unknown thinker ${id}`);
    if (!pair(port[id])) quiz(`no portrait for ${id}`);
    const seen = {}; let stars = 0;
    s.trim().split(/\s+/).forEach(t => {
      const m = /^([A-Z]+\d+)([a-e])(\*?)$/.exec(t), q = m && byId[m[1]];
      if (!q || !q.o['abcde'.indexOf(m[2])]) return quiz(`${id} has an unknown answer ${t}`);
      if (seen[m[1]]) quiz(`${id} answers ${m[1]} twice`);
      seen[m[1]] = 1; if (m[3]) stars++;
    });
    if (Object.keys(seen).length < 15) quiz(`${id} has too few answers to match on`);
    if (stars < 3 || stars > 8) quiz(`${id} should have 3 to 8 starred answers, not ${stars}`);
  });
  Object.keys(port).forEach(id => { if (!C.thinkers[id]) quiz(`portrait for ${id}, who is not in the quiz`); });
  // English mode shows no Chinese, and initials in Chinese names are written G·E·摩尔
  const texts = [...axes.flatMap(a => ['n', 'lo', 'hi'].map(f => C.axes[a][f])), ...C.questions.flatMap(q => [q.q, ...q.o.map(o => o.t)]), ...Object.values(port)];
  texts.forEach(x => {
    if (/[\u3400-\u9fff]/.test(x[0])) quiz(`Chinese characters in the English text "${x[0].slice(0, 40)}"`);
    if (!/[\u3400-\u9fff]/.test(x[1])) quiz(`no Chinese in the Chinese text "${x[1].slice(0, 40)}"`);
    if (/[A-Z]\. ?[\u4e00-\u9fff]/.test(x[1])) quiz(`spaced initials in "${x[1].slice(0, 40)}"`);
  });
}
// great debates
const debateIds = new Set();
(EM.debates || []).forEach(d => {
  if (debateIds.has(d.id)) problems.push(`debate ${d.id}: duplicate id`); debateIds.add(d.id);
  if (!pair(d.q) || !pair(d.intro)) problems.push(`debate ${d.id}: missing question or intro`);
  if (!EM.catById[d.c]) problems.push(`debate ${d.id}: unknown category ${d.c}`);
  (d.k || []).forEach(k => { if (!EM.byId[k]) problems.push(`debate ${d.id}: unknown concept ${k}`); });
  [d.a, d.b].forEach(side => {
    if (!EM.philosophers[side.p]) problems.push(`debate ${d.id}: unknown thinker ${side.p}`);
    if (!pair(side.stance) || !side.points.every(pair)) problems.push(`debate ${d.id}: ${side.p} missing a language`);
    if (side.quote && (!pair(side.quote.t) || !pair(side.quote.w))) problems.push(`debate ${d.id}: ${side.p} quote needs text and source`);
  });
});
// learning paths
const pathIds = new Set(), readIdSet = new Set((EM.reads || []).map(r => r.id));
(EM.paths || []).forEach(pa => {
  if (pathIds.has(pa.id)) problems.push(`path ${pa.id}: duplicate id`); pathIds.add(pa.id);
  if (!pair(pa.n) || !pair(pa.d)) problems.push(`path ${pa.id}: missing name or description`);
  pa.days.forEach((d, i) => {
    if (!pair(d.t) || !pair(d.txt) || !pair(d.try)) problems.push(`path ${pa.id} day ${i + 1}: missing a language`);
    (d.k || []).forEach(k => { if (!EM.byId[k]) problems.push(`path ${pa.id} day ${i + 1}: unknown concept ${k}`); });
    (d.p || []).forEach(p => { if (!EM.philosophers[p]) problems.push(`path ${pa.id} day ${i + 1}: unknown thinker ${p}`); });
    if (d.r && !readIdSet.has(d.r)) problems.push(`path ${pa.id} day ${i + 1}: unknown read ${d.r}`);
  });
});
const usedThinkers = new Set(EM.concepts.flatMap(c => c.p || []));
const unused = Object.keys(EM.philosophers).filter(p => !usedThinkers.has(p));
console.log('Concepts:', EM.concepts.length, byCat);
console.log('Thinkers:', Object.keys(EM.philosophers).length, '| not linked to any concept:', unused.join(', ') || 'none');
console.log('Scenarios:', EM.scenarios.length);
console.log('Reads:', (EM.reads || []).length, '| Debates:', (EM.debates || []).length, '| Paths:', (EM.paths || []).length, '| Which-philosopher questions:', EM.compass ? EM.compass.questions.length : 0, '| thinkers:', EM.compass ? Object.keys(EM.compass.thinkers).length : 0);
console.log(problems.length ? problems.join('\n') : 'No problems found.');
process.exitCode = problems.length ? 1 : 0;
