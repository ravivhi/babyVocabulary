// Copies the app's files into www/, the folder Capacitor bundles into the Android app.
// The native app needs no internet: every page, script, font and picture is inside it.
//   node tools/make-www.mjs   (or: npm run sync — also copies www/ into the Android project)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');
const FILES = ['index.html', 'manifest.json', 'css', 'js', 'img', 'fonts', 'icons'];   // not sw.js: the app works offline anyway

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www);
for (const f of FILES) fs.cpSync(path.join(root, f), path.join(www, f), { recursive: true });
const count = fs.readdirSync(www, { recursive: true }).length;
console.log(`www/: ${count} files`);
