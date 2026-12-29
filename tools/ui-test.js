// Uses the site like a person would, on a phone and on a computer, and checks that nothing breaks or gets lost.
// Run: node tools/ui-test.js              every check (about a minute)
//      node tools/ui-test.js quiz notes   only the checks whose name contains one of these words
// Needs Playwright with Chromium: npm install -g playwright && npx playwright install chromium
const fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http');
let chromium;
try { chromium = require('playwright').chromium; } catch (e) {
  console.log('This check needs Playwright: npm install -g playwright && npx playwright install chromium'); process.exit(2);
}
const root = path.join(__dirname, '..');
const KEY = 'encyclopaedia-moralis.v1';

/* ---------- the site's own data, to know what to expect ---------- */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const data = { console, navigator: { language: 'en' } }; data.window = data; vm.createContext(data);
[...html.matchAll(/<script src="((?:js\/i18n|data\/)[^"]+)"/g)].forEach(m => vm.runInContext(fs.readFileSync(path.join(root, m[1]), 'utf8'), data, { filename: m[1] }));
const EM = data.EM;

/* ---------- a small web server for the site ---------- */
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
let version = '';        // added to sw.js, to pretend that a new version was published
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html');
  const file = path.join(root, name);
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': (TYPES[file.split('.').pop()] || 'text/plain') + '; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(name === '/sw.js' ? fs.readFileSync(file, 'utf8') + version : fs.readFileSync(file));
});

/* ---------- helpers ---------- */
const PHONE = { viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true };
const COMPUTER = { viewport: { width: 1280, height: 800 } };
const now = Date.now();
const note1 = { id: 'inote1', title: 'On courage', text: 'Courage is a mean.\n\nSo says Aristotle.', book: 'Virtues', links: ['golden-mean', 'p:aristotle'], created: now - 9e6, updated: now - 9e6 };
const person = more => Object.assign({
  name: 'Ada', created: now - 9e8, lastSeen: now, history: [], bookmarks: [], viewed: [], ideas: [note1], maps: [{ id: 'mmap1', title: 'What is good?', nodes: [{ id: 'r', text: 'What is good?', parent: null, link: null }, { id: 'n1', text: 'Virtue', parent: 'r', link: 'p:aristotle' }], created: now, updated: now }],
  quotes: [{ id: 'qcard1', text: 'Know thyself', who: 'Delphi', work: '', border: 'laurel', paper: 'ivory', font: 'print', created: now, updated: now }],
  mastery: {}, which: null, whichRun: null, votes: {}, paths: {}, streak: { last: null, count: 0, best: 0 }
}, more);
const answers = n => EM.scenarios.slice(0, n).map((s, i) => ({ qid: 'sc:' + s.id, kind: 'scenario', chosen: 0, chosenLabel: s.o[0], typed: i % 3 ? '' : 'My own words', correct: i % 2 === 0, hint: false, ts: now - (n - i) * 60000 }));
const saved = (settings, more) => { const p = person(more); return { profiles: { [p.name]: p }, current: p.name, settings: Object.assign({ theme: 'modern', lang: 'en', animations: false, tourDone: true, triedBoth: true }, settings) }; };

let browser, base;
const checks = [], failures = [];
const check = (name, f) => checks.push({ name, f });
// Opens the site in a fresh browser of its own. Requests to other sites (the web fonts) are not made.
async function open(device, state, more) {
  const ctx = await browser.newContext(Object.assign({}, device, { serviceWorkers: 'block' }, more));
  await ctx.route(u => u.origin !== base, r => r.abort());
  if (state) await ctx.addInitScript(([k, s]) => { if (!localStorage.getItem(k) && !sessionStorage.getItem('seeded')) { localStorage.setItem(k, s); sessionStorage.setItem('seeded', '1'); } }, [KEY, JSON.stringify(state)]);
  return ctx;
}
async function start(ctx, hash, problems) {
  const page = await ctx.newPage();
  page.on('pageerror', e => problems.push('error on the page: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  await page.goto(base + '/index.html' + (hash || ''));
  await page.waitForSelector('#view > *');
  return page;
}
const look = page => page.evaluate(() => ({ h: location.hash, y: Math.round(scrollY), title: document.title, width: document.documentElement.scrollWidth, screen: innerWidth }));
const profile = page => page.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); return s.profiles[s.current]; }, KEY);
const visit = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(60); };
const topOf = link => link.evaluate(e => Math.round(e.getBoundingClientRect().top));     // how far down the screen something is
const follow = link => link.evaluate(e => { e.scrollIntoView({ block: 'center' }); const top = e.getBoundingClientRect().top; e.click(); return Math.round(top); });   // clicks it and tells where it was
const near = (a, b, by) => Math.abs(a - b) <= (by === undefined ? 3 : by);

/* ---------- the checks ---------- */

// Every page, in both looks and both languages: no errors, nothing wider than the screen, no missing texts, no Chinese in English mode.
const PAGES = ['home', 'today', 'quiz', 'play', 'summary', 'history', 'history/' + (now - 60000), 'dictionary', 'dictionary?cat=fallacy', 'dictionary?cat=nothing', 'concept/golden-mean', 'concept/trolley-problem', 'concept/nothing',
  'philosophers', 'philosopher/aristotle', 'philosopher/nobody', 'timeline', 'tree', 'explore', 'which', 'debates', 'debate/' + EM.debates[0].id, 'debate/nothing', 'paths', 'path/' + EM.paths[0].id, 'path/nothing', 'reads',
  'mine', 'mine/inote1', 'mine/inote1/edit', 'mine/new', 'mine/new?k=p:plato', 'mine/nothing', 'mine/maps', 'mine/map/mmap1', 'mine/map/nothing', 'mine/quotes', 'mine/quote/new', 'mine/quote/qcard1', 'mine/quote/nothing',
  'search', 'search?q=justice', 'search?q=100%', 'search?q=zzzz', 'reads?q=%E0%A4%A', 'bookmarks', 'progress', 'yours', 'settings', 'about', 'nowhere', ''];
[['phone', PHONE], ['computer', COMPUTER]].forEach(d => ['modern', 'manuscript'].forEach(theme => ['en', 'zh'].forEach(lang => {
  check('pages: ' + d[0] + ', ' + theme + ', ' + lang, async (ok, problems) => {
    const ids = EM.scenarios.slice(0, 3).map(s => 'sc:' + s.id);
    const ctx = await open(d[1], saved({ theme, lang }, { history: answers(12), bookmarks: ['golden-mean'], saved: { p: ['plato'], r: [EM.reads[0].id] },
      round: { v: 1, ids, i: 1, seed: 'abc', opts: {}, results: [{ qid: ids[0], ts: now - 60000 * 12 }], hint: false, cur: null, ts: now },
      lastRound: { opts: { type: 'mixed', cats: [], level: 'all', count: '5' }, n: 5, results: answers(12).slice(0, 4).map(h => ({ qid: h.qid, ts: h.ts })), ts: now } }));
    const page = await start(ctx, '', problems);
    for (const h of PAGES) {
      await visit(page, '#/' + h);
      const s = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, sw: innerWidth, text: document.getElementById('view').innerText, title: document.title, y: scrollY }));
      ok(s.w <= s.sw, '#/' + h + ' is wider than the screen (' + s.w + ' > ' + s.sw + ')');
      ok(s.text.trim().length > 10, '#/' + h + ' is empty');
      ok(!/undefined|NaN|\[object|null/.test(s.text.replace(/null (hypothesis|result)/g, '')), '#/' + h + ' shows a programming word: ' + (/.{0,30}(undefined|NaN|\[object|null).{0,30}/.exec(s.text) || [''])[0]);
      ok(s.y === 0, '#/' + h + ' does not open at its top');
      if (lang === 'en') ok(!/[\u3400-\u9fff]/.test(s.text.replace(/中文/g, '')), '#/' + h + ' shows Chinese in English mode: ' + (/.{0,20}[\u3400-\u9fff]+/.exec(s.text.replace(/中文/g, '')) || [''])[0]);
    }
    await ctx.close();
  });
})));

// The texts of the buttons and messages exist in both languages.
check('texts in both languages', async ok => {
  const src = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8'), S = EM.strings, used = new Set();
  for (const m of src.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/\bt\([^'()]*\? '([A-Za-z0-9_]+)' : '([A-Za-z0-9_]+)'/g)) { used.add(m[1]); used.add(m[2]); }
  const starts = [...used].filter(k => new RegExp("t\\('" + k + "' ?\\+").test(src));     // 'level' + 1, for example
  ['en', 'zh'].forEach(l => {
    const gone = [...used].filter(k => !(k in S[l]) && !starts.includes(k));
    ok(!gone.length, 'missing in ' + l + ': ' + gone.join(', '));
  });
  ok(!Object.keys(S.en).filter(k => !(k in S.zh)).length, 'only in English: ' + Object.keys(S.en).filter(k => !(k in S.zh)).join(', '));
  ok(!Object.keys(S.zh).filter(k => !(k in S.en)).length, 'only in Chinese: ' + Object.keys(S.zh).filter(k => !(k in S.en)).join(', '));
});

[['phone', PHONE, 'manuscript', 'en'], ['computer', COMPUTER, 'modern', 'zh']].forEach(d => {
  check('quiz: ' + d[0], async (ok, problems) => {
    const ctx = await open(d[1], saved({ theme: d[2], lang: d[3] }));
    const page = await start(ctx, '#/quiz', problems);
    await page.click('#q-count [data-v="5"]');
    await page.click('#q-level [data-v="1"]');
    await page.click('#start');
    await page.waitForSelector('.option');
    const inside = async sel => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, sel);
    ok(await inside('#btn-submit'), 'the answer button is not on the screen');
    ok(await page.evaluate(() => getComputedStyle(document.getElementById('tabbar')).display === 'none' || !document.body.classList.contains('playing')), 'the menu and the quiz buttons are both at the bottom');
    // choosing, typing and the hint survive a reload
    await page.click('#btn-hint');
    await page.click('.option >> nth=2');
    await page.fill('#own', 'Because of duty');
    const order = await page.$$eval('.opt-text', els => els.map(e => e.textContent));
    await page.reload(); await page.waitForSelector('.option');
    const again = await page.evaluate(() => ({ order: [...document.querySelectorAll('.opt-text')].map(e => e.textContent), typed: document.getElementById('own').value, chosen: [...document.querySelectorAll('.option')].findIndex(e => e.classList.contains('chosen')), hint: !document.getElementById('hint-box').hidden }));
    ok(again.order.join() === order.join(), 'after a reload the answers are in another order');
    ok(again.typed === 'Because of duty' && again.chosen === 2 && again.hint, 'after a reload the chosen answer, typed text or hint is gone: ' + JSON.stringify(again));
    // the verdict can be seen, and so can the way on
    await page.click('#btn-submit'); await page.waitForTimeout(250);
    const v = await page.evaluate(() => ({ bar: document.getElementById('topbar').getBoundingClientRect().bottom, verdict: document.querySelector('.verdict').getBoundingClientRect().top, vh: innerHeight }));
    ok(v.verdict >= v.bar - 1 && v.verdict < v.vh * .7, 'the verdict is hidden: ' + JSON.stringify(v));
    ok(await inside('#btn-next'), 'the button for the next question is not on the screen');
    // reading a definition and coming back
    const name = page.locator('.concept-mini h3 a').first(), long = () => page.evaluate(() => document.documentElement.scrollHeight);
    const length = await long(), spot = await follow(name); await page.waitForTimeout(80);
    ok((await look(page)).h.startsWith('#/concept/') && (await look(page)).y === 0, 'the definition does not open at its top');
    await page.click('#btn-back'); await page.waitForSelector('.verdict');
    ok(near(await topOf(name), spot), 'Back does not return to the same place: the name is at ' + await topOf(name) + ' on the screen instead of ' + spot);
    ok(near(await long(), length) && await page.isVisible('#hint-box'), 'the question looks different after Back: ' + await long() + ' long instead of ' + length);
    ok((await profile(page)).history.length === 1 && await page.locator('.option:disabled').count() === 4, 'Back asks the same question again');
    // skipping, then finishing
    await page.click('#btn-next'); await page.waitForTimeout(40);
    ok((await look(page)).y === 0, 'the next question does not start at the top');
    await page.click('#btn-skip');
    for (let i = 0; i < 3; i++) { await page.click('.option >> nth=0'); await page.click('#btn-submit'); await page.click('#btn-next'); await page.waitForTimeout(40); }
    ok((await look(page)).h === '#/summary' && await page.locator('.hist-line').count() === 4, 'the results are not complete');
    await page.reload(); await page.waitForSelector('.summary');
    ok(await page.locator('.hist-line').count() === 4, 'the results are gone after a reload');
    await page.click('.hist-line >> nth=0'); await page.waitForSelector('.verdict');
    await page.click('#btn-back'); await page.waitForSelector('.summary');
    await page.click('#btn-back'); await page.waitForSelector('.quiz-setup');   // not the finished quiz again
    ok(await page.locator('#q-count .on').getAttribute('data-v') === '5' && await page.locator('#q-level .on').getAttribute('data-v') === '1', 'the quiz page forgot the choices made last time');
    // a quiz set aside for another one comes back
    await page.click('#start'); await page.waitForSelector('.option'); await page.click('.option >> nth=0'); await page.click('#btn-submit');
    await visit(page, '#/concept/trolley-problem'); await page.click('#practice'); await page.waitForSelector('.option');
    const n = (await profile(page)).round.ids.length;
    for (let i = 0; i < n; i++) { await page.click('.option >> nth=0'); await page.click('#btn-submit'); await page.click('#btn-next'); await page.waitForTimeout(40); }
    await page.click('.quiz-open a'); await page.waitForSelector('.play');
    ok((await profile(page)).round.ids.length === 5 && await page.locator('.verdict').count() === 1, 'the quiz that was set aside did not come back');
    await visit(page, '#/home');
    ok(await page.locator('.resume a[href="#/play"]').count() === 1, 'the home page does not offer the unfinished quiz');
    await ctx.close();
  });
});

check('quiz: own words only, keyboard', async (ok, problems) => {
  const ctx = await open(COMPUTER, saved({}, { round: { v: 1, ids: EM.scenarios.slice(0, 2).map(s => 'sc:' + s.id), i: 0, seed: 'x', opts: {}, results: [], hint: false, cur: null, ts: now } }));
  const page = await start(ctx, '#/play', problems);
  await page.keyboard.press('Enter');
  ok(await page.locator('.toast').count() === 1, 'an empty answer gives no message');
  await page.fill('#own', 'I would say utilitarianism'); await page.keyboard.press('Control+Enter'); await page.waitForSelector('#self-mark');
  await page.click('[data-self="1"]');
  ok((await profile(page)).history[0].correct === true, 'marking your own answer is not kept');
  ok((await page.textContent('.bar-verdict')).indexOf('✓') === 0, 'the bar does not follow the mark');
  await page.keyboard.press('n'); await page.waitForTimeout(60);
  await page.keyboard.press('h'); await page.keyboard.press('3'); await page.keyboard.press('Enter'); await page.waitForTimeout(60);
  const p = await profile(page);
  ok(p.history.length === 2 && p.history[1].chosen === 2 && p.history[1].hint === true, 'the keyboard does not answer a question');
  await ctx.close();
});

// The right answer must not sit on one letter more than on the others.
check('quiz: the right answer moves around', async (ok, problems) => {
  const ctx = await open(COMPUTER, saved());
  const page = await start(ctx, '', problems);
  const n = await page.evaluate(() => {
    const EM = window.EM, at = [0, 0, 0, 0];
    const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
    const rnd = seed => { let s = h(seed) || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; };
    EM.debug.candidateIds({ type: 'mixed' }).forEach((q, i) => { const x = EM.debug.buildQuestion(q, rnd('seed' + i % 7 + q)); at[x.answer]++; });
    return at;
  });
  const all = n.reduce((a, b) => a + b, 0);
  ok(n.every(x => x > all * .2 && x < all * .3), 'answers are not spread evenly: ' + n.join(', '));
  await ctx.close();
});

[['phone', PHONE, 'modern'], ['computer', COMPUTER, 'manuscript']].forEach(d => {
  check('back: ' + d[0], async (ok, problems) => {
    const ctx = await open(d[1], saved({ theme: d[2], animations: true }, { history: answers(60) }));
    const page = await start(ctx, '', problems);
    // from each long page: scroll down, open something, come back to the same place
    for (const [h, link, y] of [['#/dictionary', '.concept-card', 9000], ['#/philosophers', '.phil-card', 5000], ['#/timeline', '.tl-card', 7000], ['#/reads', '.read-by a', 1500], ['#/search?q=virtue', '.search-hit', 2600], ['#/debates', '.debate-card', 500], ['#/explore', '.tile', 200]]) {
      await visit(page, h);
      for (let i = 0; i < 12 && (await look(page)).y < y - 5; i++) { await page.evaluate(to => window.scrollTo(0, to), y); await page.waitForTimeout(50); }
      const from = (await look(page)).y;
      const at = await page.evaluate(([sel]) => { const a = [...document.querySelectorAll('#view ' + sel)].find(e => { const r = e.getBoundingClientRect(); return r.top > 120 && r.bottom < innerHeight - 120; }); if (a) { a.click(); return a.getAttribute('href'); } return null; }, [link]);
      ok(at, 'nothing to open on ' + h + ' at ' + from);
      await page.waitForTimeout(80);
      const there = await look(page);
      ok(there.h === at && there.y === 0, at + ' opens at ' + there.y + ' instead of its top');
      await page.click('#btn-back'); await page.waitForTimeout(120);
      const back = await look(page);
      ok(near(back.y, from), 'Back to ' + h + ' lands at ' + back.y + ' instead of ' + from);
    }
    // also when the page has become longer meanwhile: the home page gets a "Continue" card once a learning path is begun
    await visit(page, '#/home');
    const tile = page.locator('#view a[href="#/paths"]').first();
    const cards = await page.locator('.resume').count(), spot = await follow(tile); await page.waitForTimeout(60);
    await page.locator('#view a[href^="#/path/"]').first().click(); await page.waitForSelector('[data-day]'); await page.locator('[data-day]').first().click();
    await page.click('#btn-back'); await page.waitForTimeout(60); await page.click('#btn-back'); await page.waitForTimeout(80);
    ok(cards === 0 && await page.locator('.resume').count() === 1, 'the home page has no new card after beginning a path');
    ok(near(await topOf(tile), spot), 'Back to the home page puts the link at ' + await topOf(tile) + ' on the screen instead of ' + spot);
    // what was typed and chosen in the dictionary is still there after Back, and gone on a fresh visit
    await visit(page, '#/home'); await visit(page, '#/dictionary');
    await page.fill('#dq', 'virtue'); await page.waitForTimeout(200);
    const count = await page.textContent('#dcount');
    await page.click('.concept-card >> nth=2'); await page.waitForTimeout(60); await page.click('#btn-back'); await page.waitForTimeout(80);
    ok(await page.inputValue('#dq') === 'virtue' && await page.textContent('#dcount') === count, 'the dictionary forgot the search after Back');
    await visit(page, '#/home'); await visit(page, '#/dictionary');
    ok(await page.inputValue('#dq') === '', 'a fresh visit to the dictionary still has the old search');
    // open cards among the past questions stay open
    await visit(page, '#/history');
    await page.click('.hist-card >> nth=3 >> summary'); await page.waitForTimeout(60);
    await page.locator('.hist-card >> nth=3 >> .concept-mini h3 a').first().click(); await page.waitForTimeout(80);
    await page.click('#btn-back'); await page.waitForTimeout(80);
    ok(await page.locator('.hist-card[open] .verdict').count() === 1, 'an open question closed again after Back');
    // search words are part of the address, so Back and reload find them
    await visit(page, '#/search'); await page.fill('#sq', 'plato'); await page.waitForTimeout(250);
    ok((await look(page)).h === '#/search?q=plato', 'the search is not part of the address');
    await page.click('.search-hit >> nth=1'); await page.waitForTimeout(60); await page.click('#btn-back'); await page.waitForTimeout(80);
    ok(await page.inputValue('#sq') === 'plato' && await page.locator('.search-hit').count() > 5, 'the search is empty after Back');
    await page.reload(); await page.waitForSelector('.search-hit');
    // leaving through Back never gets stuck: every step shows another page until the home page
    const seen = [];
    for (let i = 0; i < 60 && (await look(page)).h !== '#/home'; i++) { seen.push((await look(page)).h); await page.click('#btn-back'); await page.waitForTimeout(45); }
    ok((await look(page)).h === '#/home', 'Back never reached the home page: ' + seen.slice(-6).join(' '));
    await ctx.close();
  });
});

check('shared link: first visit', async (ok, problems) => {
  const ctx = await open(PHONE, null);
  const page = await start(ctx, '#/concept/trolley-problem', problems);
  ok((await look(page)).h === '#/login', 'a new visitor does not see the login page');
  ok((await page.textContent('.login-next')).includes(EM.byId['trolley-problem'].n[0]), 'the login page does not say what comes next');
  ok(await page.evaluate(() => document.activeElement.tagName) !== 'INPUT', 'the phone keyboard opens by itself');
  await page.click('#login-guest'); await page.waitForTimeout(80);
  ok((await look(page)).h === '#/concept/trolley-problem', 'the shared page did not open after signing in');
  await page.click('#btn-back'); await page.waitForTimeout(100);
  ok((await look(page)).h === '#/home', 'Back from a shared page does not lead to the home page');
  await ctx.close();
});

check('notes: nothing typed is lost', async (ok, problems) => {
  const ctx = await open(PHONE, saved({ animations: false }));
  const page = await start(ctx, '#/mine', problems);
  await page.click('a[href="#/mine/new"]'); await page.fill('#it', 'A thought'); await page.fill('#ix', 'Half a sentence');
  await page.click('.tabbar a[href="#/home"]'); await page.waitForSelector('.resume a[href="#/mine/new"]');
  await page.click('.resume a[href="#/mine/new"]'); await page.waitForSelector('.draft-line');
  ok(await page.inputValue('#ix') === 'Half a sentence', 'an unsaved note is gone');
  await page.fill('#ix', 'A whole sentence'); await page.waitForTimeout(700); await page.reload(); await page.waitForSelector('#ix');
  ok(await page.inputValue('#ix') === 'A whole sentence', 'an unsaved note is gone after a reload');
  await page.click('#icancel'); ok(await page.locator('.modal').count() === 1, 'Cancel throws a text away without asking');
  await page.click('[data-a="no"]'); ok(await page.inputValue('#ix') === 'A whole sentence', 'staying on the page loses the text');
  await page.click('#isave'); await page.waitForSelector('.idea-page');
  let p = await profile(page);
  ok(p.ideas.length === 2 && p.ideas[1].text === 'A whole sentence' && !Object.keys(p.drafts).length, 'the saved note or its draft is wrong');
  await page.click('#btn-back'); await page.waitForTimeout(80);
  ok((await look(page)).h === '#/home', 'Back after saving opens the editor again: ' + (await look(page)).h);
  // changing an old note, then deciding against it
  await visit(page, '#/mine/inote1'); await page.click('a[href="#/mine/inote1/edit"]'); await page.fill('#ix', 'Something worse'); await page.click('#icancel'); await page.click('[data-a="yes"]'); await page.waitForTimeout(100);
  p = await profile(page);
  ok(p.ideas[0].text === note1.text && !Object.keys(p.drafts).length && (await look(page)).h === '#/mine/inote1', 'throwing a change away goes wrong');
  // a quote card half made
  await visit(page, '#/mine/quote/new'); await page.fill('#qtext', 'All is flux'); await page.click('#btn-back'); await page.waitForTimeout(80);
  await visit(page, '#/mine/quote/new'); ok(await page.inputValue('#qtext') === 'All is flux', 'an unsaved quote card is gone');
  // a note written from an idea is linked to it, and the idea shows the note
  await visit(page, '#/concept/trolley-problem'); await page.click('a[href="#/mine/new?k=trolley-problem"]'); await page.fill('#ix', 'I would pull the lever'); await page.click('#isave'); await page.waitForTimeout(80);
  await page.click('#btn-back'); await page.waitForTimeout(100);
  ok((await look(page)).h === '#/concept/trolley-problem' && (await page.textContent('.entry-body')).includes('I would pull the lever'), 'the idea does not show the note about it');
  await ctx.close();
});

check('two tabs do not overwrite each other', async (ok, problems) => {
  const ctx = await open(COMPUTER, saved());
  const a = await start(ctx, '#/mine/new', problems), b = await start(ctx, '#/concept/trolley-problem', problems);
  await a.fill('#it', 'From the first tab'); await a.click('#isave'); await a.waitForSelector('.idea-page');
  await b.click('[data-star]');
  await b.evaluate(() => { location.hash = '#/mine/new'; }); await b.waitForSelector('#it'); await b.fill('#it', 'From the second tab'); await b.click('#isave'); await b.waitForSelector('.idea-page');
  await a.bringToFront(); await visit(a, '#/concept/golden-mean'); await a.click('[data-star]');
  const p = await profile(a);
  ok(p.ideas.map(x => x.title).join('|') === 'On courage|From the first tab|From the second tab', 'a note is gone: ' + p.ideas.map(x => x.title).join('|'));
  ok(p.bookmarks.length === 2, 'a bookmark is gone: ' + p.bookmarks.join());
  await ctx.close();
});

check('storage full: a warning, and the page still works', async (ok, problems) => {
  const ctx = await open(COMPUTER, saved());
  const page = await start(ctx, '#/mine/new', problems);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.fill('#it', 'Does not fit'); await page.click('#isave'); await page.waitForTimeout(150);
  ok((await page.textContent('.toast')) === EM.strings.en.saveFailed, 'no warning that the note could not be stored');
  ok((await page.textContent('h1')).includes('Does not fit'), 'the note is not shown');
  await ctx.close();
});

check('menu and keyboard: computer', async (ok, problems) => {
  const ctx = await open(COMPUTER, saved());
  const page = await start(ctx, '', problems);
  await page.hover('[data-m="explore"]'); await page.waitForTimeout(250);
  ok(await page.locator('.nav-sub a[href="#/reads"]').isVisible(), 'the list under Explore does not open');
  await page.click('.nav-sub a[href="#/reads"]'); await page.waitForTimeout(100);
  ok((await look(page)).h === '#/reads' && !await page.locator('.nav-sub a[href="#/reads"]').isVisible(), 'the list stays open after choosing');
  ok(await page.locator('#mainnav .active[data-m="explore"]').count() === 1, 'the menu does not show where you are');
  await page.mouse.move(600, 600);
  await visit(page, '#/home'); await page.focus('[data-m="yours"]'); await page.waitForTimeout(250);
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement.dataset.p) === 'mine', 'the keyboard cannot reach the list under Yours');
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  ok(!await page.locator('.nav-sub a[href="#/mine"]').isVisible(), 'Escape does not close the list');
  await visit(page, '#/dictionary'); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('/');
  ok(await page.evaluate(() => document.activeElement.id) === 'dq', '"/" does not go to the search box');
  await page.keyboard.press('Escape');
  await visit(page, '#/concept/ad-hominem'); const h = (await look(page)).h;
  if (await page.locator('.pager [rel=next]').count()) { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(80); ok((await look(page)).h !== h, 'the arrow keys do not turn the page'); await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(80); ok((await look(page)).h === h, 'the left arrow does not turn back'); }
  await ctx.close();
});

check('menu: phone', async (ok, problems) => {
  const ctx = await open(PHONE, saved({ theme: 'manuscript' }));
  const page = await start(ctx, '', problems);
  for (const m of ['quiz', 'dictionary', 'explore', 'yours', 'home']) {
    await page.click('.tabbar [data-m="' + m + '"]'); await page.waitForTimeout(80);
    ok((await look(page)).h === '#/' + m && await page.locator('.tabbar .active[data-m="' + m + '"]').count() === 1, 'the button ' + m + ' at the bottom does not work');
  }
  const bars = await page.evaluate(() => ({ top: document.getElementById('topbar').offsetHeight, bottom: document.getElementById('tabbar').getBoundingClientRect(), vh: innerHeight, low: getComputedStyle(document.body).paddingBottom }));
  ok(bars.top <= 70, 'the top bar covers ' + bars.top + ' pixels');
  ok(near(bars.bottom.bottom, bars.vh, 1), 'the menu is not at the bottom of the screen');
  // the end of the page can be scrolled out from under the menu
  await page.evaluate(() => window.scrollTo(0, 1e6)); await page.waitForTimeout(60);
  ok(await page.evaluate(() => document.getElementById('footer').getBoundingClientRect().bottom <= document.getElementById('tabbar').getBoundingClientRect().top + 1), 'the menu covers the end of the page');
  // every button is big enough for a finger
  for (const h of ['#/home', '#/dictionary', '#/quiz', '#/yours', '#/settings']) {
    await visit(page, h);
    const small = await page.evaluate(() => [...document.querySelectorAll('.tabbar a, .topbar button, .topbar a, #view .btn, #view .seg-btn, #view .pill, #view select, #view input:not([type=checkbox]):not([hidden])')].filter(e => e.offsetParent && e.offsetHeight < 32).map(e => (e.id || e.textContent.trim().slice(0, 20)) + ' ' + e.offsetHeight));
    ok(!small.length, h + ' has buttons that are too small for a finger: ' + small.slice(0, 5).join(', '));
  }
  await ctx.close();
});

check('text sizes', async (ok, problems) => {
  const ctx = await open(PHONE, saved({ theme: 'manuscript' }));
  const page = await start(ctx, '#/settings', problems), px = {};
  for (const z of ['s', 'm', 'l', 'xl']) {
    await visit(page, '#/settings'); await page.click('[data-size-pick="' + z + '"]');
    await visit(page, '#/concept/golden-mean');
    px[z] = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.entry-def p')).fontSize));
  }
  ok(px.s < px.m && px.m < px.l && px.l < px.xl, 'the sizes do not differ: ' + JSON.stringify(px));
  for (const h of ['home', 'quiz', 'dictionary', 'concept/golden-mean', 'philosophers', 'tree', 'settings', 'yours', 'explore', 'reads', 'mine/new', 'mine/quote/new']) {
    await visit(page, '#/' + h); const s = await look(page);
    ok(s.width <= s.screen, '#/' + h + ' is wider than the screen in the largest size (' + s.width + ')');
  }
  await page.reload(); await page.waitForSelector('#view > *');
  ok(await page.evaluate(() => document.documentElement.dataset.size) === 'xl', 'the size is forgotten after a reload');
  await ctx.close();
});

check('dictionary: letters, filters, search', async (ok, problems) => {
  const ctx = await open(PHONE, saved({ lang: 'en' }, { bookmarks: ['golden-mean'] }));
  const page = await start(ctx, '#/dictionary', problems);
  const total = EM.concepts.length, shown = async () => parseInt((await page.textContent('#dcount')).replace(/\D+/, ''), 10);
  ok(await shown() === total, 'not every entry is listed');
  let sum = 0;
  for (const l of await page.$$eval('#daz button', els => els.map(e => e.dataset.l).filter(Boolean))) {
    await page.click('#daz [data-l="' + l + '"]'); sum += await shown();
    const names = await page.$$eval('.concept-card h3', els => els.map(e => e.textContent));
    const wrong = names.filter(n => n.replace(/^The /, '').normalize('NFD').replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase() !== l);
    ok(!wrong.length, 'under ' + l + ': ' + wrong.slice(0, 3).join(', '));
  }
  ok(sum === total, 'the letters together show ' + sum + ' of ' + total + ' entries');
  await page.click('#dclear'); ok(await shown() === total, 'clearing the choices does not show everything');
  await page.click('#dmore'); await page.check('#dm'); ok(await shown() === 1, 'the bookmarks filter does not work');
  await page.click('#dclear'); await page.fill('#dq', 'trolley'); await page.waitForTimeout(200);
  ok(/trolley/i.test(await page.textContent('.concept-card h3')), 'the best match does not come first');
  await page.click('#dclear'); await page.click('#drandom'); await page.waitForTimeout(80); ok((await look(page)).h.startsWith('#/concept/'), 'the random entry does not open');
  // scrolling shows the whole list, a part at a time
  await page.click('#btn-back'); await page.waitForTimeout(80);
  for (let i = 0; i < 40 && await page.locator('.list-end:not([hidden])').count(); i++) { await page.evaluate(() => window.scrollTo(0, 1e7)); await page.waitForTimeout(60); }
  ok(await page.locator('.concept-card').count() === total, 'scrolling to the end shows ' + await page.locator('.concept-card').count() + ' of ' + total);
  await ctx.close();
});

// "Which philosopher are you?", answered the way one thinker would: that thinker has to come out on top.
const thinks = id => Object.fromEntries(EM.compass.thinkers[id].match(/[A-Z]+\d+[a-e]/g).map(x => [x.slice(0, -1), 'abcde'.indexOf(x.slice(-1))]));   // question id -> answer
[['phone', PHONE, 'manuscript', 'en', 'hume'], ['computer', COMPUTER, 'modern', 'zh', 'mencius']].forEach(([device, size, theme, lang, who]) => {
  check('philosopher quiz: ' + device, async (ok, problems) => {
    const l = lang === 'zh' ? 1 : 0, says = thinks(who), Q = EM.compass.questions;
    const ctx = await open(size, saved({ theme, lang }));
    const page = await start(ctx, '#/which', problems);
    await page.click('#which-start'); await page.waitForSelector('.which-q');
    const answer = async () => {
      const asked = await page.locator('.which-q h2').innerText(), q = Q.find(x => x.q[l] === asked.trim()), o = q ? says[q.id] : undefined;
      ok(q, 'unknown question: ' + asked);
      ok(await page.locator('.which-opt.on').count() === 0 && await page.locator('#which-ok').isDisabled(), 'an answer is already chosen when question ' + (q && q.id) + ' opens');
      if (o === undefined) return page.click('#which-skip');
      await page.click('.which-opt[data-i="' + o + '"]');
      ok(await page.locator('.which-q h2').innerText() === asked, 'question ' + q.id + ' is gone before it is confirmed');
      await page.click('#which-ok');
    };
    for (let i = 0; i < 24; i++) await answer();
    await page.click('#which-done'); await page.waitForSelector('.which-result');
    for (const more of await page.locator('.which-result details > summary').all()) await more.click();
    const r = await page.evaluate(() => ({ name: document.querySelector('.which-text h1').innerText, text: document.getElementById('view').innerText, w: document.documentElement.scrollWidth, sw: innerWidth }));
    ok(r.name.includes(EM.philosophers[who].n[l]), 'the answers of ' + who + ' lead to ' + r.name);
    ok(r.w <= r.sw, 'the result is wider than the screen (' + r.w + ' > ' + r.sw + ')');
    ok(!/undefined|NaN|\[object|\{[a-z]\}/.test(r.text), 'the result shows a programming word');
    if (lang === 'en') ok(!/[\u3400-\u9fff]/.test(r.text), 'the result shows Chinese in English mode');
    const first = await profile(page), pct = first.which.top.map(x => x[1]);
    ok(pct.length === 5 && pct.every((x, i) => !i || x <= pct[i - 1]) && pct[0] <= 100, 'the five percentages are odd: ' + pct);
    // answering more goes on from there, also after closing the site
    await page.click('.which-more >> nth=0'); await page.waitForSelector('.which-q'); await answer();
    await page.reload(); await page.waitForSelector('#view > *'); await visit(page, '#/which'); await page.click('#which-resume'); await page.waitForSelector('.which-q');
    ok((await profile(page)).whichRun.answers.length === first.which.answers.length + 1, 'going on does not keep the earlier answers');
    await ctx.close();
  });
});

check('philosopher quiz: “Not sure” to everything', async (ok, problems) => {
  const n = EM.compass.questions.length, ctx = await open(PHONE, saved({}, { whichRun: { answers: EM.compass.questions.slice(0, n - 1).map((q, i) => ({ q: i, o: null })), ts: now } }));
  const page = await start(ctx, '#/which', problems);
  await page.click('#which-resume'); await page.click('#which-skip'); await page.waitForSelector('#which-back');
  await page.click('#which-back'); await page.waitForSelector('.which-opt');
  ok((await profile(page)).whichRun.answers.length === 0, 'the skipped questions do not come back');
  await ctx.close();
});

check('philosopher quiz: results saved by older versions', async (ok, problems) => {
  const says = thinks('epicurus'), old = EM.compass.questions.slice(0, 49).map((q, i) => ({ q: i, o: says[q.id] === undefined || says[q.id] > 3 ? null : says[q.id] }));
  for (const which of [{ v: 2, id: 'dewey', top: [['dewey', 88], ['mill', 87], ['hume', 80], ['kant', 70], ['marx', 66]], answers: old, ts: now }, { id: 'kant', score: 9, ts: now }]) {
    const ctx = await open(PHONE, saved({}, { which })), page = await start(ctx, '#/which/result', problems);
    const p = await profile(page);
    if (which.v) ok(p.which.id === 'epicurus' && await page.locator('.which-text h1').innerText().then(x => x.includes('Epicurus')), 'an old result is not worked out again: ' + p.which.id);
    else ok(await page.locator('.which-intro').count() === 1, 'a result without answers does not lead back to the start');
    await visit(page, '#/home'); ok(!/undefined|NaN/.test(await page.locator('#view').innerText()), 'the home page shows a programming word');
    await ctx.close();
  }
});

check('update notice', async (ok, problems) => {
  const ctx = await open(PHONE, saved(), { serviceWorkers: 'allow' });
  const page = await start(ctx, '#/concept/golden-mean', problems);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise(r => { if (navigator.serviceWorker.controller) r(); else navigator.serviceWorker.addEventListener('controllerchange', r); })));
  await page.waitForTimeout(150);
  ok(await page.locator('.update-bar').count() === 0, 'the first visit already announces an update');
  await page.reload(); await page.waitForSelector('.entry');
  version = '\n// another version ' + Date.now();
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
  await page.waitForSelector('.update-bar', { timeout: 15000 }).catch(() => ok(false, 'a new version is not announced'));
  if (await page.locator('.update-bar').count()) { await page.click('.update-bar [data-a="now"]'); await page.waitForTimeout(400); await page.waitForSelector('.entry'); ok((await look(page)).h === '#/concept/golden-mean' && await page.locator('.update-bar').count() === 0, 'showing the new version goes wrong'); }
  // and without a connection the site still opens
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.entry').catch(() => ok(false, 'the site does not open offline'));
  version = ''; await ctx.close();
});

/* ---------- run them, a few at a time ---------- */
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch();
  const words = process.argv.slice(2).map(w => w.toLowerCase()), todo = checks.filter(c => !words.length || words.some(w => c.name.toLowerCase().includes(w)));
  const began = Date.now();
  async function worker() {
    for (let c; (c = todo.shift());) {
      const problems = [], t = Date.now();
      try { await c.f((good, msg) => { if (!good) problems.push(msg); }, problems); }
      catch (e) { problems.push('stopped: ' + e.message.split('\n').slice(0, 3).join(' ')); }
      console.log((problems.length ? '✗ ' : '✓ ') + c.name + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' s)');
      [...new Set(problems)].slice(0, 15).forEach(x => console.log('    ' + x));
      if (problems.length) failures.push(c.name);
    }
  }
  await Promise.all([1, 2, 3, 4].map(worker));
  await browser.close(); server.close();
  console.log(failures.length ? '\n' + failures.length + ' checks found something: ' + failures.join('; ') : '\nAll checks passed in ' + Math.round((Date.now() - began) / 1000) + ' s.');
  process.exit(failures.length ? 1 : 0);
})();
