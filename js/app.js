// שאלון אוצר מילים — a picture-pointing and drag test of word comprehension for toddlers,
// built on the HCDI parent questionnaires (ages 1-2 and 2-3). Everything stays on this device.
import { AGES, PICS, CONFUSABLE, OBJECTS, SCENES, TASKS } from './data.js';
import { picHtml, emojiUrl } from './pics.js';
import { NORMS, rowFor, band, monthsBetween } from './norms.js';

// ---------- storage (never rename these keys: they hold the clinician's saved tests) ----------
const K_SETTINGS = 'babyvocab-settings', K_CURRENT = 'babyvocab-current', K_HISTORY = 'babyvocab-history';
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('השמירה במכשיר נכשלה'); } };

let settings = Object.assign({ speak: true, shuffle: true }, load(K_SETTINGS, {}));
const saveSettings = () => save(K_SETTINGS, settings);

// photos the clinician took for words (IndexedDB: they can be large)
const photos = new Map();
function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open('babyvocab', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function loadPhotos() {
  try {
    const d = await db();
    await new Promise(ok => {
      const tx = d.transaction('photos').objectStore('photos').openCursor();
      tx.onsuccess = () => { const c = tx.result; if (c) { photos.set(c.key, c.value); c.continue(); } else ok(); };
      tx.onerror = () => ok();
    });
  } catch { /* no IndexedDB: default pictures only */ }
}
async function setPhoto(label, dataUrl) {
  const d = await db();
  await new Promise((ok, fail) => {
    const tx = d.transaction('photos', 'readwrite');
    if (dataUrl) tx.objectStore('photos').put(dataUrl, label); else tx.objectStore('photos').delete(label);
    tx.oncomplete = ok; tx.onerror = () => fail(tx.error);
  });
  if (dataUrl) photos.set(label, dataUrl); else photos.delete(label);
}

// ---------- helpers ----------
const $ = s => document.querySelector(s);
const app = () => $('#app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const first = label => label.split('/')[0].replace(/\(.*?\)/g, '').trim();
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const showWord = g => (g === 'f' ? 'תראי לי' : 'תראה לי');
const dateStr = t => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// picture of a word: the clinician's photo first, then the default picture
const picOf = label => (photos.has(label) ? { photo: photos.get(label) } : PICS[label]);
const hasPic = label => photos.has(label) || !!PICS[label];

function instruction(label, gender) {
  const s = showWord(gender);
  const p = PICS[label];
  if (photos.has(label) || !p || !p.say) return `${s} ${first(label)}`;
  return p.say.replace('{S}', s);
}

// ---------- speech ----------
let heVoice = null, warnedVoice = false;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  heVoice = speechSynthesis.getVoices().find(v => /^he|^iw/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// Hebrew voices guess the vowels and read "תראה לי" as "tir'e li"; vowel marks (niqqud) fix the words they get wrong.
const NIQQUD = [['תראה לי', 'תַּרְאֶה לִי'], ['תראי לי', 'תַּרְאִי לִי'], ['שימי ', 'שִׂימִי '], ['שים ', 'שִׂים '], ['תני ', 'תְּנִי '], ['תן ', 'תֵּן ']];
function voiced(text) {
  for (const [a, b] of NIQQUD) if (text.startsWith(a)) return b + text.slice(a.length);
  return text;
}
// In the Android app (Capacitor) the WebView has no speechSynthesis: use the native text-to-speech plugin.
const NATIVE = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor.Plugins : null;
// Android back button: from any screen back to the home screen (a test in progress is saved and can be resumed);
// on the home screen it closes the app.
if (NATIVE && NATIVE.App) {
  NATIVE.App.addListener('backButton', () => {
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch { /* no web speech */ }
    if (NATIVE.TextToSpeech) NATIVE.TextToSpeech.stop().catch(() => {});
    if (document.querySelector('.screen.home')) NATIVE.App.exitApp(); else home();
  });
}
async function copyText(text) {
  if (NATIVE && NATIVE.Clipboard) return NATIVE.Clipboard.write({ string: text });
  return navigator.clipboard.writeText(text);
}
function speak(text) {
  if (NATIVE && NATIVE.TextToSpeech) {
    const t = voiced(text.replace(/\?$/, ''));
    NATIVE.TextToSpeech.stop().catch(() => {}).then(() => NATIVE.TextToSpeech.speak({ text: t, lang: 'he-IL', rate: 0.9 }))
      .catch(() => { if (!warnedVoice) { warnedVoice = true; toast('אין במכשיר קול בעברית — יש להקריא את ההוראה'); } });
    return;
  }
  if (!('speechSynthesis' in window)) return;
  if (!heVoice) {
    pickVoice();
    if (!heVoice) { if (!warnedVoice) { warnedVoice = true; toast('אין במכשיר קול בעברית — יש להקריא את ההוראה'); } return; }
  }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(voiced(text.replace(/\?$/, '')));
  u.voice = heVoice; u.lang = heVoice.lang; u.rate = 0.9;
  speechSynthesis.speak(u);
}

// ---------- building a test ----------
const NOUN_CATS = new Set(['animals', 'vehicles', 'toys', 'food', 'clothes', 'body', 'furniture', 'house', 'outside', 'places', 'people']);
const ACTION_CATS = new Set(['verbs', 'adjectives', 'states']);
const kindOf = id => (id === 'sounds' ? 'sounds' : id === 'quantities' ? 'quantities' : ACTION_CATS.has(id) ? 'actions' : 'nouns');

const confGroup = new Map();
CONFUSABLE.forEach((g, i) => g.forEach(w => { if (!confGroup.has(w)) confGroup.set(w, []); confGroup.get(w).push(i); }));
function clash(a, b) {
  if (a === b || first(a) === first(b)) return true;
  const pa = picOf(a), pb = picOf(b);
  if (pa && pb && pa.e && pa.e === pb.e) return true;
  const ga = confGroup.get(a) || [], gb = confGroup.get(b) || [];
  return ga.some(i => gb.includes(i));
}

function distractors(age, catId, word) {
  const cats = AGES[age].categories.filter(c => c.kind === 'point');
  const kind = kindOf(catId);
  // contrast words (PICS.ex) are asked with their own 2 pictures and are never used as distractors.
  // Action words use distractors drawn in the same style (drawing / emoji), so the style gives no hint.
  const style = w => (photos.has(w) ? 'photo' : PICS[w].img ? 'img' : 'e');
  const usable = w => hasPic(w) && w !== word && (photos.has(w) || !PICS[w].ex)
    && (kind !== 'actions' || photos.has(word) || style(w) === style(word));
  const same = (cats.find(c => c.id === catId).words).filter(usable);
  const other = cats.filter(c => c.id !== catId && kindOf(c.id) === kind).flatMap(c => c.words.filter(usable));
  const chosen = [];
  const ok = w => !clash(w, word) && chosen.every(c => typeof c !== 'string' || !clash(w, c));
  const tryFrom = list => { const c = shuffle(list).find(ok); if (c) chosen.push(c); return !!c; };
  if (kind === 'nouns') {
    // one from the same category and one from another (e.g. airplane: car + shirt)
    if (chosen.length < 2) tryFrom(same);
    while (chosen.length < 2 && tryFrom(other.concat(same)));
  } else {
    while (chosen.length < 2 && tryFrom(same.concat(kind === 'actions' ? other : [])));
  }
  return chosen.map(c => (typeof c === 'string' ? { w: c } : c));
}

function buildItems(age, selection, gender) {
  const items = [];
  for (const cat of AGES[age].categories) {
    const sel = selection[cat.id];
    if (!sel || !sel.length) continue;
    items.push({ t: 'break', cat: cat.id });
    const list = settings.shuffle ? shuffle(sel) : sel;
    for (const w of list) {
      if (cat.kind === 'drag') { items.push({ t: 'drag', cat: cat.id, task: w }); continue; }
      const ex = !photos.has(w) && PICS[w] && PICS[w].ex;
      if (ex) {
        ex.forEach((e, i) => items.push({ t: 'point', cat: cat.id, w, ex: i, opts: shuffle([{ w, target: true }, { opp: true }]),
          say: e.say.replace('{S}', showWord(gender)) }));
        continue;
      }
      const opts = shuffle([{ w, target: true }, ...distractors(age, cat.id, w)]);
      items.push({ t: 'point', cat: cat.id, w, opts, say: instruction(w, gender) });
    }
  }
  return items;
}

// ---------- screens ----------
let session = load(K_CURRENT, null);
const saveSession = () => save(K_CURRENT, session);

function home() {
  const resume = session && !session.done && session.items && session.idx < session.items.length;
  app().innerHTML = `
    <section class="screen home">
      <header class="hero">
        <div class="logo"><img src="${emojiUrl('🗣️')}" alt=""></div>
        <h1>שאלון אוצר מילים</h1>
        <p class="sub">הערכת הבנת מילים לפעוטות — מבוסס על שאלוני ההורים "מילים ראשונות"</p>
      </header>
      ${resume ? `<button class="btn resume" id="resume">▶ המשך את הבדיקה של ${esc(session.name || 'הילד/ה')} (${session.idx}/${session.items.length})</button>` : ''}
      <div class="card form">
        <label class="lbl" for="name">שם פרטי של הנבדק/ת</label>
        <input id="name" type="text" maxlength="30" autocomplete="off" placeholder="שם פרטי" value="${esc(settings.lastName || '')}">
        <div class="lbl">מין (קובע את לשון ההוראות ואת הנורמות)</div>
        <div class="seg" id="gender">
          <button data-g="m" class="${settings.gender !== 'f' ? 'on' : ''}">בן (תראה לי)</button>
          <button data-g="f" class="${settings.gender === 'f' ? 'on' : ''}">בת (תראי לי)</button>
        </div>
        <label class="lbl" for="birth">תאריך לידה (להשוואה לנורמות, לא חובה)</label>
        <input id="birth" type="date" max="${new Date().toISOString().slice(0, 10)}">
      </div>
      <div class="ages">
        <button class="age" data-age="1-2"><span class="big">1–2</span><span>שנים</span><small>12–24 חודשים</small></button>
        <button class="age" data-age="2-3"><span class="big">2–3</span><span>שנים</span><small>25–36 חודשים</small></button>
      </div>
      <div class="links">
        <button class="link" id="history">📋 בדיקות קודמות</button>
        <button class="link" id="photos">📷 תמונות</button>
      </div>
      <p class="note">הנתונים נשמרים רק במכשיר הזה.</p>
      <p class="note credit">ציורי הפעולות: Sergio Palao, <a href="https://arasaac.org" target="_blank" rel="noopener">ARASAAC</a> (ממשלת אראגון), רישיון CC BY-NC-SA · אימוג'י: Noto Emoji</p>
    </section>`;
  if (resume) $('#resume').onclick = () => run();
  $('#gender').onclick = e => {
    const g = e.target.closest('button'); if (!g) return;
    settings.gender = g.dataset.g; saveSettings();
    $('#gender').querySelectorAll('button').forEach(b => b.classList.toggle('on', b === g));
  };
  $('#history').onclick = history;
  $('#photos').onclick = () => photosScreen();
  document.querySelectorAll('.age').forEach(b => b.onclick = () => {
    const name = $('#name').value.trim();
    if (!name) { $('#name').focus(); $('#name').classList.add('bad'); toast('יש להזין שם פרטי'); return; }
    settings.lastName = name; saveSettings();
    plan(b.dataset.age, name, $('#birth').value || null);
  });
}

// choose categories (and words) for this test
function plan(age, name, birth) {
  const A = AGES[age];
  const sel = {};
  A.categories.forEach(c => { sel[c.id] = c.kind === 'drag' ? c.tasks.slice() : c.words.filter(hasPic); });
  const off = new Set();   // categories switched off
  const render = () => {
    app().innerHTML = `
      <section class="screen plan">
        <div class="topline"><button class="back" id="back">→ חזרה</button><h2>${esc(name)} · ${A.title}</h2></div>
        <p class="sub">בחרו קטגוריות לבדיקה. לחיצה על שם הקטגוריה פותחת את המילים.</p>
        <div class="tools">
          <button class="chip" id="all">בחר הכל</button><button class="chip" id="none">נקה הכל</button>
          <label class="chip toggle"><input type="checkbox" id="shuf" ${settings.shuffle ? 'checked' : ''}> סדר אקראי</label>
        </div>
        <div class="cats">
          ${A.categories.map(c => {
            const total = c.kind === 'drag' ? c.tasks.length : c.words.length;
            const pics = c.kind === 'drag' ? c.tasks.length : c.words.filter(hasPic).length;
            const n = off.has(c.id) ? 0 : sel[c.id].length;
            return `<div class="cat ${off.has(c.id) ? 'off' : ''}" data-c="${c.id}">
              <div class="cathead">
                <input type="checkbox" class="catck" ${off.has(c.id) || !pics ? '' : 'checked'} ${pics ? '' : 'disabled'}>
                <button class="catname">${esc(c.name)}</button>
                <span class="count">${n}/${total}</span>
              </div>
              <div class="words" hidden>
                ${c.kind === 'drag'
                  ? c.tasks.map(t => `<button class="w ${sel[c.id].includes(t) ? 'on' : ''}" data-w="${t}">${esc(TASKS[t].say[settings.gender === 'f' ? 1 : 0])}</button>`).join('')
                  : c.words.map((w, i) => `<button class="w ${hasPic(w) ? (sel[c.id].includes(w) ? 'on' : '') : 'nop'}" data-i="${i}" ${hasPic(w) ? '' : 'disabled title="אין תמונה — אפשר להוסיף במסך התמונות"'}>${esc(w)}</button>`).join('')}
              </div>
            </div>`;
          }).join('')}
        </div>
        <p class="note">מילים באפור — אין להן תמונה (אפשר להוסיף צילום במסך "תמונות"). הן יופיעו בסיכום לסימון ידני.</p>
        <button class="btn go" id="go">התחל בדיקה (<span id="total"></span> פריטים)</button>
      </section>`;
    updTotal();
    $('#back').onclick = home;
    $('#all').onclick = () => { off.clear(); A.categories.forEach(c => sel[c.id] = c.kind === 'drag' ? c.tasks.slice() : c.words.filter(hasPic)); render(); };
    $('#none').onclick = () => { A.categories.forEach(c => off.add(c.id)); render(); };
    $('#shuf').onchange = e => { settings.shuffle = e.target.checked; saveSettings(); };
    document.querySelectorAll('.cat').forEach(el => {
      const c = A.categories.find(x => x.id === el.dataset.c);
      el.querySelector('.catck').onchange = e => { if (e.target.checked) { off.delete(c.id); if (!sel[c.id].length) sel[c.id] = c.kind === 'drag' ? c.tasks.slice() : c.words.filter(hasPic); } else off.add(c.id); render(); };
      el.querySelector('.catname').onclick = () => { const w = el.querySelector('.words'); w.hidden = !w.hidden; };
      el.querySelectorAll('.w:not(.nop)').forEach(b => b.onclick = () => {
        const w = c.kind === 'drag' ? b.dataset.w : c.words[+b.dataset.i];
        const s = sel[c.id];
        if (s.includes(w)) s.splice(s.indexOf(w), 1); else s.push(w);
        // keep questionnaire order
        sel[c.id] = (c.kind === 'drag' ? c.tasks : c.words).filter(x => s.includes(x));
        b.classList.toggle('on');
        if (!sel[c.id].length) off.add(c.id); else off.delete(c.id);
        el.classList.toggle('off', off.has(c.id));
        el.querySelector('.catck').checked = !off.has(c.id);
        el.querySelector('.count').textContent = `${off.has(c.id) ? 0 : sel[c.id].length}/${c.kind === 'drag' ? c.tasks.length : c.words.length}`;
        updTotal();
      });
    });
    $('#go').onclick = () => {
      const selection = {};
      A.categories.forEach(c => { if (!off.has(c.id)) selection[c.id] = sel[c.id]; });
      const gender = settings.gender === 'f' ? 'f' : 'm';
      const items = buildItems(age, selection, gender);
      if (!items.length) { toast('לא נבחרו פריטים'); return; }
      session = { id: Date.now(), name, gender, age, birth, start: Date.now(), items, idx: 0, answers: {}, manual: {} };
      saveSession();
      run();
    };
  };
  const updTotal = () => {
    const n = A.categories.reduce((s, c) => s + (off.has(c.id) ? 0 : sel[c.id].length), 0);
    $('#total').textContent = n;
  };
  render();
}

// ---------- running the test ----------
let busy = false;
function run() {
  busy = false;
  if (!session || session.idx >= session.items.length) return finish();
  const it = session.items[session.idx];
  if (it.t === 'break') return breakScreen(it);
  if (it.t === 'point') return pointScreen(it);
  return dragScreen(it);
}

const catName = id => AGES[session.age].categories.find(c => c.id === id).name;
function progress() {
  const real = session.items.filter(i => i.t !== 'break');
  const done = session.items.slice(0, session.idx).filter(i => i.t !== 'break').length;
  return `${done + 1}/${real.length}`;
}
function clinicianBar(it) {
  return `<div class="cbar">
      <button class="cb" id="cbEnd" title="סיום הבדיקה">⏹ סיום</button>
      <button class="cb" id="cbBack" title="חזרה לפריט הקודם">↩ הקודם</button>
      <button class="cb" id="cbSkip" title="דילוג — לא נבדק">⏭ דלג</button>
      <span class="prog">${esc(catName(it.cat))} · ${progress()}</span>
    </div>`;
}
function wireBar() {
  $('#cbEnd').onclick = () => { if (confirm('לסיים את הבדיקה ולעבור לסיכום?')) finish(); };
  $('#cbBack').onclick = () => {
    let i = session.idx - 1;
    while (i >= 0 && session.items[i].t === 'break') i--;
    if (i < 0) return;
    delete session.answers[i];
    session.idx = i; saveSession(); run();
  };
  $('#cbSkip').onclick = () => answer({ res: 'skip' }, 0);
}

function answer(a, delay) {
  if (busy) return;
  busy = true;
  session.answers[session.idx] = a;
  session.idx++;
  saveSession();
  if (delay) setTimeout(run, delay); else run();
}

function breakScreen(it) {
  const cat = AGES[session.age].categories.find(c => c.id === it.cat);
  let n = 0;
  for (let i = session.idx + 1; i < session.items.length && session.items[i].t !== 'break'; i++) n++;
  app().innerHTML = `
    <section class="screen brk">
      <div class="brkcard">
        <div class="small">${esc(session.name)} · ${AGES[session.age].title}</div>
        <h2>${esc(cat.name)}</h2>
        <p>${n} פריטים</p>
        <button class="btn" id="cont">המשך ▶</button>
        <button class="link" id="skipcat">דלג על הקטגוריה</button>
        <button class="link" id="endnow">סיום וסיכום</button>
      </div>
    </section>`;
  $('#cont').onclick = () => { session.idx++; saveSession(); run(); };
  $('#skipcat').onclick = () => {
    session.idx++;
    while (session.idx < session.items.length && session.items[session.idx].t !== 'break') { session.answers[session.idx] = { res: 'skip' }; session.idx++; }
    saveSession(); run();
  };
  $('#endnow').onclick = () => { if (confirm('לסיים את הבדיקה ולעבור לסיכום?')) finish(); };
}

function cheer() {
  const s = document.createElement('img');
  s.className = 'cheer'; s.src = emojiUrl(pick(['⭐', '🌟', '🎉', '🙌'])); s.alt = '';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 900);
}

function optPic(it, o) {
  const ex = it.ex != null && PICS[it.w] && PICS[it.w].ex ? PICS[it.w].ex[it.ex] : null;
  if (ex) return o.opp ? ex.opp : ex.pic;
  return o.opp ? null : picOf(o.w);
}
// name of a question in the results: "גבוה (עץ)" for the examples of a contrast word
const itemName = it => (it.ex != null && PICS[it.w] && PICS[it.w].ex ? `${first(it.w)} (${PICS[it.w].ex[it.ex].n})` : first(it.w));

function pointScreen(it) {
  app().innerHTML = `
    <section class="screen test">
      ${clinicianBar(it)}
      <div class="say"><button class="spk" id="spk" aria-label="השמע">🔊</button><span>${esc(it.say)}</span></div>
      <div class="choices n${it.opts.length}">
        ${it.opts.map((o, i) => `<button class="choice" data-i="${i}">${picHtml(optPic(it, o))}</button>`).join('')}
      </div>
    </section>`;
  wireBar();
  $('#spk').onclick = () => speak(it.say);
  document.querySelectorAll('.choice').forEach(b => b.onclick = () => {
    if (busy) return;
    const o = it.opts[+b.dataset.i];
    b.classList.add('picked');
    if (o.target) cheer();
    answer({ res: o.target ? 'ok' : 'bad', chose: o.opp ? '#opp' : o.w }, 750);
  });
}

// ---------- drag tasks ----------
const UNITW = 100, UNITH = 44, ITEM = 13;   // scene size and dragged-item size, in scene units
const noHe = n => (n.startsWith('ה') ? n.slice(1) : n);
const SURFACE = { table: [0.3, 12], chair: [0.6, 10], bed: [1, 12] };   // [part of height that is "on", how far above counts]
const CONTAINER = new Set(['box', 'car', 'bath']);

// every relation the point (cx, cy) has with the scene's objects
function relations(scene, cx, cy) {
  const rel = [];
  const objs = SCENES[scene].map(o => ({ ...o, x1: o.x + o.w, y1: o.y + o.h }));
  for (const o of objs) {
    const inX = (m = 0) => cx >= o.x - m && cx <= o.x1 + m;
    if (SURFACE[o.id]) {
      const [part, above] = SURFACE[o.id];
      if (inX(2) && cy >= o.y - above && cy <= o.y + o.h * part) rel.push({ r: 'on', o: o.id });
      else if (part < 1 && inX() && cy > o.y + o.h * part && cy <= o.y1 + 4) rel.push({ r: 'under', o: o.id });
    } else if (CONTAINER.has(o.id)) {
      if (inX(1) && cy >= o.y - 6 && cy <= o.y1 + 2) rel.push({ r: 'in', o: o.id });
    } else if (inX(4) && cy >= o.y - 6 && cy <= o.y1 + 4) rel.push({ r: 'to', o: o.id });
  }
  const touching = new Set(rel.map(r => r.o));
  const sorted = objs.slice().sort((a, b) => a.x - b.x);
  for (let i = 0; i + 1 < sorted.length; i++) {
    const a = sorted[i], b = sorted[i + 1];
    if (cx > a.x1 - 3 && cx < b.x + 3 && cy >= Math.min(a.y, b.y) - 6 && cy <= UNITH && !touching.has(a.id) && !touching.has(b.id)) rel.push({ r: 'between', o: [a.id, b.id] });
  }
  for (const o of objs) {
    if (touching.has(o.id)) continue;
    const gap = cx < o.x ? o.x - cx : cx - o.x1;
    if (gap > 0 && gap <= 14 && cy >= o.y - 8 && cy <= o.y1 + 6) rel.push({ r: 'near', o: o.id, gap });
  }
  return rel;
}
function relText(r) {
  const n = id => OBJECTS[id].name;
  switch (r.r) {
    case 'on': return `על ${n(r.o)}`;
    case 'under': return `מתחת ל${noHe(n(r.o))}`;
    case 'in': return `ב${noHe(n(r.o))}`;
    case 'to': return `ל${noHe(n(r.o))}`;
    case 'between': return `בין ${n(r.o[0])} ל${noHe(n(r.o[1]))}`;
    case 'near': return `ליד ${n(r.o)}`;
  }
  return 'במקום אחר';
}
function bestRel(rels) {
  const order = ['on', 'in', 'to', 'under', 'between', 'near'];
  const s = rels.slice().sort((a, b) => order.indexOf(a.r) - order.indexOf(b.r) || (a.gap || 0) - (b.gap || 0));
  return s[0] || null;
}
function goalMet(goal, drops) {
  const [item, r, obj] = goal;
  return drops.some(d => d.item === item && d.rels.some(x =>
    (x.r === r || (r === 'on' && obj === 'bed' && x.r === 'in')) &&
    (Array.isArray(obj) ? Array.isArray(x.o) && obj.every(o => x.o.includes(o)) : x.o === obj)));
}

function dragScreen(it) {
  const task = TASKS[it.task];
  const say = task.say[session.gender === 'f' ? 1 : 0];
  const objHtml = o => {
    const ob = OBJECTS[o.id];
    const style = `left:${o.x}%;top:${o.y / UNITH * 100}%;width:${o.w}%;height:${o.h / UNITH * 100}%`;
    return `<div class="sobj o-${o.id}" style="${style}">${picHtml(ob.svg ? { svg: ob.svg } : { e: ob.e })}</div>`;
  };
  app().innerHTML = `
    <section class="screen test drag">
      ${clinicianBar(it)}
      <div class="say"><button class="spk" id="spk" aria-label="השמע">🔊</button><span>${esc(say)}</span></div>
      <div class="dragarea">
        <div class="tray" id="tray">${task.tray.map(id => `<div class="titem" data-id="${id}"><img src="${emojiUrl(OBJECTS[id].e)}" alt="" draggable="false"></div>`).join('')}</div>
        <div class="scene" id="scene">
          <div class="floor"></div>
          ${SCENES[task.scene].map(objHtml).join('')}
        </div>
      </div>
    </section>`;
  wireBar();
  $('#spk').onclick = () => speak(say);
  const scene = $('#scene');
  const drops = [];
  document.querySelectorAll('.titem').forEach(el => {
    el.addEventListener('pointerdown', e => {
      if (busy) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const ghost = el.cloneNode(true);
      ghost.className = 'ghost';
      const sr = scene.getBoundingClientRect();
      const size = sr.width * ITEM / UNITW;
      Object.assign(ghost.style, { width: size + 'px', height: size + 'px' });
      document.body.appendChild(ghost);
      const move = ev => { ghost.style.left = (ev.clientX - size / 2) + 'px'; ghost.style.top = (ev.clientY - size / 2) + 'px'; };
      move(e);
      el.classList.add('lifted');
      const up = ev => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        ghost.remove();
        const s = scene.getBoundingClientRect();
        const cx = (ev.clientX - s.left) / s.width * UNITW, cy = (ev.clientY - s.top) / s.height * UNITH;
        if (ev.type === 'pointercancel' || cx < 0 || cx > UNITW || cy < 0 || cy > UNITH) { el.classList.remove('lifted'); return; }
        // leave the item where the child put it (no snapping: the app never shows the "right" place)
        const placed = document.createElement('img');
        placed.className = 'placed'; placed.src = el.querySelector('img').src; placed.alt = '';
        Object.assign(placed.style, { left: (cx - ITEM / 2) + '%', top: ((cy - ITEM / 2) / UNITH * 100) + '%', width: ITEM + '%', height: (ITEM / UNITH * 100) + '%' });
        scene.appendChild(placed);
        el.remove();
        const rels = relations(task.scene, cx, cy);
        const best = bestRel(rels);
        drops.push({ item: el.dataset.id, rels, desc: `${OBJECTS[el.dataset.id].name} ${best ? relText(best) : 'במקום אחר'}` });
        if (drops.length >= task.goals.length) {
          const ok = task.goals.every(g => goalMet(g, drops));
          if (ok) cheer();
          answer({ res: ok ? 'ok' : 'bad', did: drops.map(d => d.desc).join(', ') }, 900);
        }
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  });
}

// ---------- results ----------
function finish() {
  if (!session) return home();
  session.done = true;
  session.end = session.end || Date.now();
  const hist = load(K_HISTORY, []);
  const i = hist.findIndex(h => h.id === session.id);
  if (i >= 0) hist[i] = session; else hist.unshift(session);
  save(K_HISTORY, hist);
  localStorage.removeItem(K_CURRENT);
  const s = session;
  session = null;
  results(s);
}

function summarize(s) {
  const A = AGES[s.age];
  const cats = [];
  for (const c of A.categories) {
    const rows = { ok: [], bad: [], skip: [] };
    s.items.forEach((it, i) => {
      if (it.cat !== c.id || it.t === 'break') return;
      const a = s.answers[i];
      if (!a) return;
      if (it.t === 'drag') {
        const say = TASKS[it.task].say[s.gender === 'f' ? 1 : 0];
        rows[a.res].push(a.res === 'bad' ? `${say} (ביצע: ${a.did})` : say);
      } else if (a.res === 'bad') {
        rows.bad.push(`${itemName(it)} (בחר: ${a.chose === '#opp' ? 'התמונה ההפוכה' : first(a.chose)})`);
      } else rows[a.res].push(itemName(it));
    });
    const tested = new Set(s.items.filter(it => it.cat === c.id && it.t === 'point').map(it => it.w));
    const notTested = c.kind === 'drag' ? [] : c.words.filter(w => !tested.has(w));
    if (rows.ok.length + rows.bad.length + rows.skip.length + notTested.length) cats.push({ id: c.id, name: c.name, ...rows, notTested });
  }
  Object.entries(A.notPictured).forEach(([name, words]) => cats.push({ id: 'np-' + name, name, ok: [], bad: [], skip: [], notTested: words.split(/\s*,\s*/) }));
  return cats;
}

function resultsText(s) {
  const cats = summarize(s);
  const ok = cats.reduce((n, c) => n + c.ok.length, 0), bad = cats.reduce((n, c) => n + c.bad.length, 0);
  const L = [`שאלון אוצר מילים — ${s.name}`, `${AGES[s.age].title} · ${dateStr(s.start)}`, `הצליח ${ok} מתוך ${ok + bad}`, ''];
  for (const c of cats) {
    const m = s.manual[c.id] || {};
    const mOk = c.notTested.filter(w => m[w] === 'ok'), mBad = c.notTested.filter(w => m[w] === 'bad');
    if (!c.ok.length && !c.bad.length && !mOk.length && !mBad.length) continue;
    L.push(`${c.name}${c.ok.length + c.bad.length ? ` (${c.ok.length}/${c.ok.length + c.bad.length})` : ''}:`);
    if (c.ok.length) L.push(`  הצליח: ${c.ok.join(', ')}`);
    if (c.bad.length) L.push(`  לא הצליח: ${c.bad.join(', ')}`);
    if (mOk.length) L.push(`  הצליח (סימון ידני): ${mOk.join(', ')}`);
    if (mBad.length) L.push(`  לא הצליח (סימון ידני): ${mBad.join(', ')}`);
    L.push('');
  }
  return L.join('\n');
}

function results(s) {
  const cats = summarize(s);
  const ok = cats.reduce((n, c) => n + c.ok.length, 0), bad = cats.reduce((n, c) => n + c.bad.length, 0);
  const pct = ok + bad ? Math.round(ok / (ok + bad) * 100) : 0;
  const list = (cls, title, arr) => arr.length ? `<div class="rrow ${cls}"><b>${title}</b> ${arr.map(esc).join(', ')}</div>` : '';
  app().innerHTML = `
    <section class="screen results">
      <div class="topline noprint"><button class="back" id="home">→ לדף הבית</button></div>
      <h2>${esc(s.name)} · ${AGES[s.age].title}</h2>
      <p class="sub">${dateStr(s.start)} · שאלון אוצר מילים (הבנה)</p>
      <div class="score"><span class="num">${ok}/${ok + bad}</span><span>הצליח (${pct}%)</span></div>
      <div class="actions noprint">
        <button class="chip" id="copy">📋 העתקה</button>
        ${NATIVE ? '' : '<button class="chip" id="print">🖨️ הדפסה / PDF</button>'}
        ${navigator.share || (NATIVE && NATIVE.Share) ? '<button class="chip" id="share">📤 שיתוף</button>' : ''}
      </div>
      <div id="norms"></div>
      ${cats.filter(c => c.ok.length + c.bad.length + c.skip.length).map(c => `
        <div class="rcat">
          <h3>${esc(c.name)} <span class="count">${c.ok.length}/${c.ok.length + c.bad.length}</span></h3>
          ${list('ok', '✔ הצליח:', c.ok)}
          ${list('bad', '✘ לא הצליח:', c.bad)}
          ${list('skip', '⏭ דילוג:', c.skip)}
        </div>`).join('')}
      <h2 class="manualh">לא נבדקו באפליקציה</h2>
      <p class="sub noprint">אפשר לבדוק עם חפצים או תמונות אמיתיים ולסמן כאן: לחיצה אחת ✔, שתיים ✘, שלוש — ניקוי.</p>
      ${cats.filter(c => c.notTested.length).map(c => `
        <div class="rcat manual" data-c="${esc(c.id)}">
          <h3>${esc(c.name)}</h3>
          <div class="mwords">${c.notTested.map((w, i) => { const m = (s.manual[c.id] || {})[w]; return `<button class="mw ${m || ''}" data-i="${i}">${m === 'ok' ? '✔ ' : m === 'bad' ? '✘ ' : ''}${esc(w)}</button>`; }).join('')}</div>
        </div>`).join('')}
    </section>`;
  $('#home').onclick = home;
  normsSection(s);
  if ($('#print')) $('#print').onclick = () => window.print();
  $('#copy').onclick = async () => {
    try { await copyText(resultsText(s)); toast('הסיכום הועתק'); } catch { toast('ההעתקה נכשלה'); }
  };
  if ($('#share')) $('#share').onclick = () => {
    const data = { title: `שאלון אוצר מילים — ${s.name}`, text: resultsText(s) };
    (NATIVE && NATIVE.Share ? NATIVE.Share.share(data) : navigator.share(data)).catch(() => {});
  };
  document.querySelectorAll('.rcat.manual').forEach(el => {
    const c = cats.find(x => x.id === el.dataset.c);
    el.querySelectorAll('.mw').forEach(b => b.onclick = () => {
      const w = c.notTested[+b.dataset.i];
      const m = s.manual[c.id] = s.manual[c.id] || {};
      m[w] = m[w] === 'ok' ? 'bad' : m[w] === 'bad' ? undefined : 'ok';
      if (!m[w]) delete m[w];
      b.className = 'mw ' + (m[w] || '');
      b.textContent = (m[w] === 'ok' ? '✔ ' : m[w] === 'bad' ? '✘ ' : '') + w;
      keep(s);
      normsSection(s);
    });
  });
}

function keep(s) {
  const hist = load(K_HISTORY, []);
  const i = hist.findIndex(h => h.id === s.id);
  if (i >= 0) { hist[i] = s; save(K_HISTORY, hist); }
}

// ---------- comparison with the age norms ----------
// Comprehension (ages 1-2): the norms count words understood out of the whole questionnaire list.
// The app tests only part of the list, so the count is projected: success rate x words in the list.
function comprehension(s) {
  const cats = summarize(s);
  const words = new Map();
  s.items.forEach((it, i) => {
    const a = s.answers[i];
    if (it.t !== 'point' || !a || a.res === 'skip') return;
    words.set(it.w, (words.get(it.w) ?? true) && a.res === 'ok');
  });
  let tried = words.size, ok = [...words.values()].filter(Boolean).length;
  for (const c of cats) for (const w of c.notTested) {
    const m = (s.manual[c.id] || {})[w];
    if (m) { tried++; if (m === 'ok') ok++; }
  }
  const A = AGES[s.age];
  const listSize = A.categories.reduce((n, c) => n + (c.words ? c.words.length : 0), 0)
    + Object.values(A.notPictured).reduce((n, w) => n + w.split(',').length, 0);
  return { ok, tried, listSize, projected: tried ? Math.round(ok / tried * listSize) : 0 };
}

function normsSection(s) {
  const el = $('#norms');
  if (!el) return;
  const months = s.months ?? (s.birth ? monthsBetween(s.birth, s.start) : null);
  const wg = s.age === '1-2';
  const bandHtml = (v, table) => {
    const r = rowFor(table, months);
    const b = band(v, r.q);
    return `<div><span class="band b${b.band}">${b.text}</span></div>
      <div class="qrow">${['10', '25', '50', '75', '90'].map((p, i) => `<span>אחוזון ${p}: <b>${Math.round(r.q[i])}</b></span>`).join('')}</div>
      ${r.clamped ? `<div class="warn">הגיל מחוץ לטווח הטבלה — הושווה לגיל ${r.age} חודשים</div>` : ''}`;
  };
  let comp = '';
  if (months != null && wg) {
    const c = comprehension(s);
    comp = c.tried < 20
      ? `<div class="nbox"><h4>הבנת מילים</h4><p class="fine">נבדקו ${c.tried} מילים בלבד — מעט מדי להשוואה לנורמות ההבנה (נדרשות 20 לפחות).</p></div>`
      : `<div class="nbox">
          <h4>הבנת מילים (נורמות MB-CDI-WG, הבנה)</h4>
          <p>הבין/ה ${c.ok} מתוך ${c.tried} מילים שנבדקו (${Math.round(c.ok / c.tried * 100)}%). הערכה לכל השאלון (${c.listSize} מילים): <b>כ-${c.projected} מילים</b></p>
          ${bandHtml(c.projected, NORMS.wgComprehension)}
          <p class="fine">ההערכה מניחה שהמילים שנבדקו מייצגות את כל השאלון. בפועל נבדקו בעיקר מילים מוחשיות שקל לצייר, ולכן ייתכן שההערכה גבוהה מעט. בלי הערכה, לפי המילים שנבדקו בלבד: לפחות ${c.ok} מילים — ${band(c.ok, rowFor(NORMS.wgComprehension, months).q).text}.</p>
        </div>`;
  }
  const prodTable = wg ? NORMS.wgProduction[s.gender === 'f' ? 'f' : 'm'] : NORMS.wsProduction;
  const prod = months == null ? '' : `<div class="nbox">
      <h4>מילים שהילד/ה אומר/ת (נורמות ${wg ? `MB-CDI-WG, הבעה, ${s.gender === 'f' ? 'בנות' : 'בנים'}` : 'MB-CDI-WS, הבעה'})</h4>
      <label class="nin">מספר המילים שסומנו "מבין ואומר" בשאלון להורים: <input id="says" type="number" min="0" max="700" inputmode="numeric" value="${s.says ?? ''}"></label>
      ${s.says != null ? bandHtml(+s.says, prodTable) : `<p class="fine">${wg ? '' : 'לגיל 2–3 יש נורמות להבעה בלבד, ולכן ההבנה שנבדקה כאן לא מושווית לנורמות. '}אפשר להזין את מספר המילים שהילד/ה אומר/ת לפי השאלון להורים.</p>`}
    </div>`;
  el.innerHTML = `<div class="rcat norms">
      <h3>השוואה לנורמות לגיל</h3>
      <label class="nin">גיל בחודשים: <input id="months" type="number" min="8" max="48" inputmode="numeric" value="${months ?? ''}"></label>
      ${months == null ? '<p class="fine">יש להזין גיל בחודשים (או תאריך לידה במסך הפתיחה) כדי להשוות לנורמות.</p>' : ''}
      ${comp}${prod}
      <p class="fine">הנורמות מבוססות על דיווח הורים בשאלון, וכאן הילד/ה נבדק/ת ישירות על חלק מהמילים. ההשוואה היא נתון משלים בלבד ואינה אבחנה.</p>
    </div>`;
  $('#months').onchange = e => { const v = e.target.value; s.months = v === '' ? null : +v; keep(s); normsSection(s); };
  const says = $('#says');
  if (says) says.onchange = e => { const v = e.target.value; s.says = v === '' ? null : +v; keep(s); normsSection(s); };
}

function history() {
  const hist = load(K_HISTORY, []);
  app().innerHTML = `
    <section class="screen history">
      <div class="topline"><button class="back" id="home">→ חזרה</button><h2>בדיקות קודמות</h2></div>
      ${hist.length ? '' : '<p class="sub">עדיין אין בדיקות שמורות.</p>'}
      <div class="hlist">
        ${hist.map((h, i) => {
          const c = summarize(h); const ok = c.reduce((n, x) => n + x.ok.length, 0), bad = c.reduce((n, x) => n + x.bad.length, 0);
          return `<div class="hrow"><button class="hopen" data-i="${i}"><b>${esc(h.name)}</b> · ${AGES[h.age].title} · ${dateStr(h.start)} <span class="count">${ok}/${ok + bad}</span></button><button class="hdel" data-i="${i}" aria-label="מחיקה">🗑️</button></div>`;
        }).join('')}
      </div>
    </section>`;
  $('#home').onclick = home;
  document.querySelectorAll('.hopen').forEach(b => b.onclick = () => results(hist[+b.dataset.i]));
  document.querySelectorAll('.hdel').forEach(b => b.onclick = () => {
    const h = hist[+b.dataset.i];
    if (!confirm(`למחוק את הבדיקה של ${h.name} מ-${dateStr(h.start)}?`)) return;
    hist.splice(+b.dataset.i, 1); save(K_HISTORY, hist); history();
  });
}

// ---------- the clinician's own photos ----------
function photosScreen(filter = '') {
  const seen = new Map();   // category name -> words (both ages, without repeats)
  for (const age of Object.keys(AGES)) for (const c of AGES[age].categories) {
    if (c.kind !== 'point') continue;
    if (!seen.has(c.name)) seen.set(c.name, []);
    const arr = seen.get(c.name);
    c.words.forEach(w => { if (!arr.includes(w)) arr.push(w); });
  }
  const all = [...seen.entries()];
  app().innerHTML = `
    <section class="screen photos">
      <div class="topline"><button class="back" id="home">→ חזרה</button><h2>תמונות</h2></div>
      <p class="sub">אפשר להחליף כל תמונה בצילום של חפץ אמיתי, או להוסיף תמונה למילה שאין לה. התמונות נשמרות רק במכשיר הזה.</p>
      <input id="find" type="search" placeholder="חיפוש מילה" value="${esc(filter)}">
      <input id="file" type="file" accept="image/*" hidden>
      ${all.map(([name, words]) => {
        const ws = words.filter(w => !filter || w.includes(filter));
        if (!ws.length) return '';
        return `<h3>${esc(name)}</h3><div class="pgrid">${ws.map(w => `
          <div class="pcell ${hasPic(w) ? '' : 'none'}">
            <div class="pthumb">${hasPic(w) ? picHtml(picOf(w)) : '<span>אין תמונה</span>'}</div>
            <div class="pname">${esc(w)}</div>
            <div class="pbtns"><button class="padd" data-w="${esc(w)}">📷</button>${photos.has(w) ? `<button class="prm" data-w="${esc(w)}" title="חזרה לתמונה הרגילה">↺</button>` : ''}</div>
          </div>`).join('')}</div>`;
      }).join('')}
    </section>`;
  $('#home').onclick = home;
  let t;
  $('#find').oninput = e => { clearTimeout(t); t = setTimeout(() => { photosScreen(e.target.value.trim()); const f = $('#find'); f.focus(); f.setSelectionRange(f.value.length, f.value.length); }, 300); };
  let target = null;
  $('#file').onchange = async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f || !target) return;
    try { await setPhoto(target, await shrink(f)); photosScreen(filter); toast('התמונה נשמרה'); } catch { toast('שמירת התמונה נכשלה'); }
  };
  document.querySelectorAll('.padd').forEach(b => b.onclick = () => { target = b.dataset.w; $('#file').click(); });
  document.querySelectorAll('.prm').forEach(b => b.onclick = async () => { await setPhoto(b.dataset.w, null); photosScreen(filter); });
}

// a photo made small (max 480px, JPEG) so many fit on the device
function shrink(file) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 480 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = fail;
    img.src = URL.createObjectURL(file);
  });
}

// ---------- start ----------
// keep saved tests even when the device is short on space
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker.register('sw.js').then(() => {
    // fetch every picture once, so the whole test works offline in the clinic
    const all = new Set();
    const files = new Set();
    Object.values(PICS).forEach(p => {
      if (p.e) all.add(p.e);
      if (p.img) files.add('img/' + p.img);
      (p.ex || []).forEach(x => [x.pic, x.opp].forEach(q => q.e && all.add(q.e)));
    });
    setTimeout(() => files.forEach(f => fetch(f).catch(() => {})), 3000);
    Object.values(OBJECTS).forEach(o => o.e && all.add(o.e));
    ['⭐', '🌟', '🎉', '🙌', '🗣️'].forEach(e => all.add(e));
    setTimeout(() => all.forEach(e => fetch(emojiUrl(e)).catch(() => {})), 3000);
  }).catch(() => {});
}
window.__app = { get session() { return session; }, summarize, resultsText, relations };
loadPhotos().then(home);
