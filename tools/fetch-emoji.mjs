// Downloads the Noto Color Emoji pictures (Apache 2.0) used by js/data.js into img/emoji/,
// so the app shows the same pictures on every phone and works offline.
// Run after adding a word with a new emoji:   node tools/fetch-emoji.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { PICS, OBJECTS } = await import(pathToFileURL(path.join(root, 'js/data.js')).href);
const { emojiFile } = await import(pathToFileURL(path.join(root, 'js/pics.js')).href);

const all = new Set();
const add = p => { if (p && p.e) all.add(p.e); if (p && p.opp) add(p.opp); };
Object.values(PICS).forEach(add);
Object.values(OBJECTS).forEach(add);
['⭐', '🎉', '🙌', '🌟'].forEach(e => all.add(e));   // feedback stars used by the app

const dir = path.join(root, 'img/emoji');
fs.mkdirSync(dir, { recursive: true });
let got = 0, failed = [];
for (const e of all) {
  const file = emojiFile(e);
  const out = path.join(dir, file);
  if (fs.existsSync(out)) continue;
  const url = `https://cdn.jsdelivr.net/gh/googlefonts/noto-emoji@v2.047/png/128/emoji_u${file}`;
  const res = await fetch(url);
  if (!res.ok) { failed.push(`${e} ${url} ${res.status}`); continue; }
  fs.writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  got++;
}
console.log(`${all.size} emoji, ${got} downloaded`);
if (failed.length) { console.error('FAILED:\n' + failed.join('\n')); process.exit(1); }
