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
Object.entries(EM.philosophers).forEach(([id, p]) => {
  (p.inf || []).forEach(x => { if (!EM.philosophers[x]) problems.push(`thinker ${id}: influenced by unknown ${x}`); });
  if (!p.n || !p.b || !p.s || !p.y) problems.push(`thinker ${id}: missing fields`);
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
const usedThinkers = new Set(EM.concepts.flatMap(c => c.p || []));
const unused = Object.keys(EM.philosophers).filter(p => !usedThinkers.has(p));
console.log('Concepts:', EM.concepts.length, byCat);
console.log('Thinkers:', Object.keys(EM.philosophers).length, '| not linked to any concept:', unused.join(', ') || 'none');
console.log('Scenarios:', EM.scenarios.length);
console.log('Reads:', (EM.reads || []).length);
console.log(problems.length ? problems.join('\n') : 'No problems found.');
process.exitCode = problems.length ? 1 : 0;
