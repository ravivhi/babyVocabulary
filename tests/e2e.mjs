// End-to-end test: loads the real app in headless Chrome and runs whole tests the way a clinician would.
// Setup (once): cd tests && npm install        Run: node e2e.mjs        (Chrome: set CHROME_PATH if needed)
// Screenshots go to tests/shots/ (git-ignored) for a visual check.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const shots = path.join(here, 'shots');
fs.mkdirSync(shots, { recursive: true });

const chromePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(p => p && fs.existsSync(p));
if (!chromePath) { console.error('Chrome not found. Set CHROME_PATH.'); process.exit(2); }

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!p.startsWith(root) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL0 = `http://127.0.0.1:${server.address().port}/`;

let failures = 0;
const check = (cond, msg) => { if (cond) console.log('  ok  ' + msg); else { failures++; console.log('  FAIL ' + msg); } };

// ---------- data checks (no browser) ----------
console.log('data');
const D = await import(pathToFileURL(path.join(root, 'js/data.js')).href);
const { emojiFile } = await import(pathToFileURL(path.join(root, 'js/pics.js')).href);
const missing = [];
const need = p => {
  if (p && p.e && !fs.existsSync(path.join(root, 'img/emoji', emojiFile(p.e)))) missing.push(p.e);
  if (p && p.img && !fs.existsSync(path.join(root, 'img', p.img))) missing.push(p.img);
  if (p && p.ex) p.ex.forEach(x => { need(x.pic); need(x.opp); });
};
Object.values(D.PICS).forEach(need); Object.values(D.OBJECTS).forEach(need);
check(!missing.length, `every picture file exists ${missing.join(' ')}`);
check(Object.values(D.PICS).filter(p => p.ex).every(p => p.ex.length === 2 && p.ex.every(x => x.n && x.say.startsWith('{S}') && x.pic && x.opp)), 'every contrast word has 2 examples, each with its opposite');
check(['גבוה', 'ארוך', 'קצר', 'גדול', 'קטן', 'מלא', 'ריק', 'נמוך'].every(w => D.PICS[w].ex), 'size words are asked with 2 pictures');
check(D.AGES['2-3'].categories.find(c => c.id === 'verbs').words.filter(w => D.PICS[w] && D.PICS[w].img).length >= 45, 'action words have drawings of people doing them');
const allWords = new Set(Object.values(D.AGES).flatMap(a => a.categories.flatMap(c => c.words || [])));
check(Object.keys(D.PICS).every(k => allWords.has(k)), 'every picture belongs to a questionnaire word');
const badTasks = Object.values(D.AGES).flatMap(a => a.categories.flatMap(c => c.tasks || [])).filter(t => !D.TASKS[t]);
check(!badTasks.length, `every drag task exists ${badTasks}`);
check(Object.values(D.TASKS).every(t => D.SCENES[t.scene] && t.tray.every(i => D.OBJECTS[i]) && t.goals.every(g => [g[2]].flat().every(o => D.SCENES[t.scene].some(s => s.id === o)))), 'drag tasks use objects that are in their scene');

const browser = await puppeteer.launch({ executablePath: chromePath, headless: 'new', args: ['--no-sandbox'] });
const errors = [];
async function newPage(w = 1280, h = 800, mobile = false) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile });
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  return page;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const text = (page, sel) => page.$eval(sel, e => e.innerText);
const session = page => page.evaluate(() => JSON.parse(localStorage.getItem('babyvocab-current')));

async function startTest(page, { name = 'נועה', gender = 'f', age = '1-2', cats = ['vehicles'], shuffle = false }) {
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.$eval('#name', (e, v) => { e.value = v; }, name);
  await page.click(`#gender [data-g="${gender}"]`);
  await page.click(`.age[data-age="${age}"]`);
  await page.waitForSelector('.plan');
  if (!shuffle) { const on = await page.$eval('#shuf', e => e.checked); if (on) await page.click('#shuf'); }
  await page.click('#none');
  for (const c of cats) await page.$eval(`.cat[data-c="${c}"] .catck`, e => e.click());
  await page.click('#go');
  await sleep(300); if (process.env.DBG) { console.log(errors, await page.evaluate(() => document.body.innerText.slice(0, 300))); }
}

// ---------- 1. pointing test, results ----------
console.log('pointing');
{
  const page = await newPage();
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.screenshot({ path: path.join(shots, 'home.png'), fullPage: true });
  await page.click('.age[data-age="1-2"]');
  check(!(await page.$('.plan')), 'cannot start without a name');

  check(!(await page.$('#birth')), 'no birth date field (norms removed)');
  await startTest(page, { cats: ['vehicles', 'animals', 'adjectives'] });
  await page.waitForSelector('.brk');
  await page.screenshot({ path: path.join(shots, 'break.png') });
  check((await text(page, '.brkcard h2')).includes('בעלי חיים'), 'first a break screen with the category name');
  let s = await session(page);
  const items = s.items.filter(i => i.t === 'point');
  const plain = items.filter(i => i.ex == null), contrast = items.filter(i => i.ex != null);
  check(plain.every(i => i.opts.length === 3 && i.opts.filter(o => o.target).length === 1), 'every item has 3 pictures, one of them right');
  check(plain.every(i => new Set(i.opts.map(o => o.w || '#')).size === 3), 'the 3 pictures are different words');
  check(contrast.every(i => i.opts.length === 2 && i.opts.some(o => o.opp) && i.opts.some(o => o.target)), 'contrast words: 2 pictures, the word and its opposite');
  check(contrast.filter(i => i.w === 'גדול').length === 2 && contrast.find(i => i.w === 'גדול').say.startsWith('תראי לי'), '"big" is asked twice (teddy, ball)');
  check(s.items.find(i => i.w === 'מטוס/ אווירון').say === 'תראי לי מטוס', 'girl gets "תראי לי מטוס"');

  // answer: right for the first 30 items, wrong after that; take one tablet screenshot on the way
  let n = 0, shot = false, back = false;
  while (true) {
    if (await page.$('.brk')) { await page.click('#cont'); continue; }
    if (!(await page.$('.choice'))) break;
    s = await session(page);
    const it = s.items[s.idx];
    if (!shot && it.w === 'מטוס/ אווירון') { await sleep(300); await page.screenshot({ path: path.join(shots, 'point-tablet.png') }); shot = true; }
    if (it.w === 'גדול') await page.screenshot({ path: path.join(shots, `point-big-${it.ex}.png`) });
    const right = it.opts.findIndex(o => o.target);
    const pickI = n < 30 ? right : (right + 1) % it.opts.length;
    await page.click(`.choice[data-i="${pickI}"]`);
    if (n === 0 || n === 31) {   // the star shows only after a right answer
      await sleep(80);
      check(!!(await page.$('.cheer')) === (n < 30), n < 30 ? 'a star after a right answer' : 'no star after a wrong answer');
    }
    await sleep(850);
    n++;
    if (n === 5 && !back) {   // the clinician's "previous" undoes the last answer
      back = true;
      await page.click('#cbBack');
      const s2 = await session(page);
      check(s2.idx === s.idx && !s2.answers[s.idx], 'back undoes the last answer');
      n--;
    }
    if (n === 6) {   // reload in the middle: the test continues where it was
      await page.goto(URL0, { waitUntil: 'networkidle0' });
      check(!!(await page.$('#resume')), 'home offers to continue after a reload');
      await page.click('#resume');
    }
  }
  await page.waitForSelector('.results');
  const total = items.length;
  check((await text(page, '.score .num')) === `30/${total}`, `score 30/${total}`);
  const body = await text(page, '.results');
  check(/✔ הצליח:/.test(body) && /✘ לא הצליח:.*\(בחר: /.test(body), 'results list successes and failures with what was chosen');
  check(body.includes('כלי תחבורה') && body.includes('בעלי חיים'), 'results grouped by category');
  check(!body.includes('נורמות') && !/אחוזון/.test(body) && !(await page.$('#months')), 'no norms section in the results');
  check(body.includes('לא נבדקו באפליקציה') && body.includes('מילות שאלה'), 'words without pictures are listed for hand marking');
  // manual marking
  await page.click('.rcat.manual .mw');
  check((await page.$eval('.rcat.manual .mw', e => e.className)).includes('ok'), 'manual mark ✔');
  await page.screenshot({ path: path.join(shots, 'results.png'), fullPage: true });
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('babyvocab-history')));
  check(hist.length === 1 && Object.keys(hist[0].manual).length === 1, 'history keeps the test and the manual marks');
  await page.close();
}

// ---------- 2. drag tasks: drop every item where the instruction says ----------
console.log('drag');
{
  const page = await newPage();
  await startTest(page, { name: 'דני', gender: 'm', age: '2-3', cats: ['drag'] });
  await page.waitForSelector('.brk'); await page.click('#cont');
  const target = (task, goal) => {
    const [, r, obj] = goal;
    const S = D.SCENES[task.scene];
    const o = id => S.find(x => x.id === id);
    if (r === 'between') { const [a, b] = obj.map(o); return [(a.x + a.w + b.x) / 2, Math.max(a.y, b.y) + 8]; }
    const t = o(obj);
    if (r === 'on' && obj === 'table') return [t.x + t.w / 2, t.y - 4];
    if (r === 'on' && obj === 'chair') return [t.x + t.w / 2, t.y + t.h * 0.3];
    if (r === 'under') return [t.x + t.w / 2, t.y + t.h * 0.75];
    if (r === 'near') return [t.x - 5, t.y + t.h / 2];
    return [t.x + t.w / 2, t.y + t.h / 2];
  };
  let shot = false, count = 0;
  while (await page.$('.scene')) {
    const s = await session(page);
    const it = s.items[s.idx];
    const task = D.TASKS[it.task];
    if (!shot && it.task === 't-two-step') { await page.screenshot({ path: path.join(shots, 'drag.png') }); shot = true; }
    const wrong = it.task === 't-ball-mom';   // give the ball to dad instead
    for (const g of task.goals) {
      const from = await page.$eval(`.titem[data-id="${g[0]}"]`, e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      const sc = await page.$eval('#scene', e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
      let [tx, ty] = target(task, wrong ? [g[0], 'to', 'dad'] : g);
      const to = [sc[0] + tx / 100 * sc[2], sc[1] + ty / 44 * sc[3]];
      await page.mouse.move(...from); await page.mouse.down();
      await page.mouse.move(to[0], to[1], { steps: 8 }); await page.mouse.up();
      await sleep(80);
    }
    await sleep(1000);
    const a = (await session(page))?.answers?.[s.idx] || (await page.evaluate(i => JSON.parse(localStorage.getItem('babyvocab-history'))[0].answers[i], s.idx));
    check(a && a.res === (wrong ? 'bad' : 'ok'), `${it.task}: ${a && a.did} → ${a && a.res}`);
    count++;
  }
  check(count === D.AGES['2-3'].categories.find(c => c.id === 'drag').tasks.length, 'all drag tasks were shown');
  const body = await text(page, '.results');
  check(body.includes('תן את הכדור לאמא (ביצע: הכדור לאבא)'), 'results say what the child did instead');
  await page.close();
}

// ---------- 3. phones and tablets ----------
// Every screen must fit without scrolling sideways, the pictures must be fully visible and large enough to tap,
// and the drag scene must fit under the instruction.
console.log('devices');
const DEVICES = [['phone-small', 360, 640, true], ['phone', 390, 844, true], ['phone-land', 844, 390, true],
  ['tablet', 820, 1180, true], ['tablet-land', 1180, 820, true], ['desktop', 1280, 800, false]];
const inView = (page, sel, min) => page.$$eval(sel, (els, min) => els.length > 0 && els.every(e => {
  const r = e.getBoundingClientRect();
  return r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.width >= min && r.height >= min;
}), min);
const noSideways = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
for (const [name, w, h, mobile] of DEVICES) {
  const page = await newPage(w, h, mobile);
  const min = Math.min(w, h) < 500 ? 90 : 150;
  await startTest(page, { name: 'יואב', gender: 'm', age: '2-3', cats: ['verbs', 'adjectives', 'drag'] });
  await page.waitForSelector('.brk'); await page.click('#cont');
  await page.waitForSelector('.choice'); await sleep(400);
  await page.screenshot({ path: path.join(shots, `${name}-verb.png`) });
  check(await inView(page, '.choice', min), `${name}: 3 action pictures fully visible`);
  check(await noSideways(page), `${name}: no sideways scrolling (pictures)`);
  // jump to the first contrast question
  let st = await session(page);
  const ci = st.items.findIndex(it => it.ex != null);
  await page.evaluate(i => { const v = JSON.parse(localStorage.getItem('babyvocab-current')); v.idx = i; localStorage.setItem('babyvocab-current', JSON.stringify(v)); }, ci);
  await page.goto(URL0, { waitUntil: 'networkidle0' }); await page.click('#resume');
  await page.waitForSelector('.choices.n2'); await sleep(300);
  await page.screenshot({ path: path.join(shots, `${name}-contrast.png`) });
  check(await inView(page, '.choice', min), `${name}: 2 contrast pictures fully visible`);
  // jump to the drag part
  st = await session(page);
  const di = st.items.findIndex(it => it.t === 'drag');
  await page.evaluate(i => { const v = JSON.parse(localStorage.getItem('babyvocab-current')); v.idx = i; localStorage.setItem('babyvocab-current', JSON.stringify(v)); }, di);
  await page.goto(URL0, { waitUntil: 'networkidle0' }); await page.click('#resume');
  await page.waitForSelector('.scene'); await sleep(300);
  await page.screenshot({ path: path.join(shots, `${name}-drag.png`) });
  check(await inView(page, '.scene', 100) && await inView(page, '.titem', 40), `${name}: drag scene and items fit on screen`);
  check(await noSideways(page), `${name}: no sideways scrolling (drag)`);
  await page.click('#cbEnd'); await page.waitForSelector('.results'); await sleep(200);
  await page.screenshot({ path: path.join(shots, `${name}-results.png`) });
  check(await noSideways(page), `${name}: no sideways scrolling (results)`);
  await page.goto(URL0, { waitUntil: 'networkidle0' });
  await page.screenshot({ path: path.join(shots, `${name}-home.png`) });
  check(await noSideways(page), `${name}: no sideways scrolling (home)`);
  await page.click('#history'); await page.waitForSelector('.hopen');
  check(await noSideways(page), `${name}: no sideways scrolling (history)`);
  await page.$eval('#home', e => e.click()); await page.$eval('#photos', e => e.click());
  await page.waitForSelector('.screen.photos');
  await sleep(300);
  check(await noSideways(page), `${name}: no sideways scrolling (photos)`);
  await page.click('#home'); await page.$eval('#name', e => { e.value = 'דנה'; }); await page.click('.age[data-age="1-2"]'); await page.waitForSelector('.plan');
  await page.screenshot({ path: path.join(shots, `${name}-plan.png`) });
  check(await noSideways(page), `${name}: no sideways scrolling (plan)`);
  await page.close();
}

// ---------- 4. native Android app (Capacitor) ----------
// No emulator here: a fake Capacitor bridge records what the app asks the native plugins to do.
console.log('native app');
{
  const page = await newPage(390, 844, true);
  await page.evaluateOnNewDocument(() => {
    const calls = window.__calls = [];
    const rec = (name, ret) => (...a) => { calls.push([name, ...a]); return Promise.resolve(ret); };
    let back = null;
    window.__back = () => back && back();
    window.Capacitor = { isNativePlatform: () => true, Plugins: {
      TextToSpeech: { speak: rec('speak'), stop: rec('stop') },
      Share: { share: rec('share') },
      Clipboard: { write: rec('copy') },
      App: { addListener: (ev, cb) => { if (ev === 'backButton') back = cb; return Promise.resolve({ remove() {} }); }, exitApp: rec('exit') },
    } };
  });
  await startTest(page, { name: 'נועה', gender: 'f', age: '1-2', cats: ['vehicles'] });
  await page.waitForSelector('.brk'); await page.click('#cont'); await page.waitForSelector('.choice');
  await sleep(300);
  let calls = await page.evaluate(() => window.__calls);
  check(!calls.some(c => c[0] === 'speak'), 'native: nothing is spoken before the speaker is pressed');
  await page.click('#spk'); await sleep(200);
  calls = await page.evaluate(() => window.__calls);
  const sp = calls.find(c => c[0] === 'speak');
  check(sp && sp[1].lang === 'he-IL' && sp[1].text.startsWith('תַּרְאִי לִי'), 'native: the speaker uses Android text-to-speech, with vowel marks');
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.home')) && !!(await page.$('#resume')), 'native: Back during a test goes home and the test can be resumed');
  await page.click('#resume'); await page.waitForSelector('.choice');
  await page.click('#cbEnd'); await page.waitForSelector('.results');
  check(!(await page.$('#print')) && !!(await page.$('#share')), 'native: no print button, share uses the Android share sheet');
  await page.click('#copy'); await page.click('#share'); await sleep(200);
  calls = await page.evaluate(() => window.__calls);
  check(calls.some(c => c[0] === 'copy' && c[1].string.includes('נועה')) && calls.some(c => c[0] === 'share' && c[1].text.includes('נועה')), 'native: copy and share send the results');
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.home')), 'native: Back on the results goes home');
  // history -> results -> Back -> history -> Back -> home
  await page.click('#history'); await page.waitForSelector('.hopen'); await page.click('.hopen'); await page.waitForSelector('.results');
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.history')), 'native: Back on results opened from the history goes back to the history');
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.home')), 'native: Back on the history goes home');
  // photos and plan screens go back home
  await page.click('#photos'); await sleep(300);
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.home')), 'native: Back on the photos screen goes home');
  await page.click('.age[data-age="2-3"]'); await page.waitForSelector('.plan');
  await page.evaluate(() => window.__back()); await sleep(200);
  check(!!(await page.$('.screen.home')), 'native: Back on the plan screen goes home');
  // home: the first Back does not close the app, a second one within 2 s does
  await page.evaluate(() => window.__back()); await sleep(200);
  calls = await page.evaluate(() => window.__calls);
  check(!calls.some(c => c[0] === 'exit') && !!(await page.$('.toast')) && !!(await page.$('.screen.home')), 'native: one Back on the home screen does not close the app');
  await page.evaluate(() => window.__back()); await sleep(200);
  calls = await page.evaluate(() => window.__calls);
  check(calls.some(c => c[0] === 'exit'), 'native: a second Back on the home screen closes the app');
  await page.close();
}

check(!errors.length, 'no page errors ' + errors.join(' | '));
await browser.close();
server.close();
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
