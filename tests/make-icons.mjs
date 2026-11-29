// Draws the app icons:  cd tests && node make-icons.mjs
//   icons/icon-192.png, icon-512.png (web; icon-512 is also the Google Play store icon) and the Android app's
//   launcher icons (square, round, adaptive foreground on a #2F7D6D background) and splash screens.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const img = fs.readFileSync(path.join(root, 'img/emoji/1f5e3.png')).toString('base64');
const res = path.join(root, 'android/app/src/main/res');

const BG = 'linear-gradient(160deg,#3c9a87,#2f7d6d)';
const badge = pct => `<div style="width:${pct}%;aspect-ratio:1;background:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center"><img src="data:image/png;base64,${img}" style="width:68%"></div>`;
// kind: 'square' (full teal square), 'round' (teal circle), 'fg' (adaptive foreground: badge only, transparent),
//       'splash' (light screen with the round icon in the middle)
function html(kind, w, h) {
  const box = (bg, inner, radius = '0') => `<div style="width:${w}px;height:${h}px;background:${bg};border-radius:${radius};display:flex;align-items:center;justify-content:center">${inner}</div>`;
  if (kind === 'square') return box(BG, badge(62));
  if (kind === 'round') return box(BG, badge(62), '50%');
  if (kind === 'fg') return box('transparent', badge(42));
  const s = Math.round(Math.min(w, h) * 0.38);
  return box('#f4f8f6', `<div style="width:${s}px;height:${s}px;border-radius:50%;background:${BG};display:flex;align-items:center;justify-content:center">${badge(62)}</div>`);
}

const out = [['square', 192, 192, 'icons/icon-192.png'], ['square', 512, 512, 'icons/icon-512.png']];
const DPI = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
if (fs.existsSync(res)) {
  for (const [d, k] of Object.entries(DPI)) {
    out.push(['square', 48 * k, 48 * k, `mipmap-${d}/ic_launcher.png`]);
    out.push(['round', 48 * k, 48 * k, `mipmap-${d}/ic_launcher_round.png`]);
    out.push(['fg', 108 * k, 108 * k, `mipmap-${d}/ic_launcher_foreground.png`]);
  }
  // splash screens: keep the size of each file Capacitor created
  const SPLASH = { '': [480, 320], 'land-mdpi': [480, 320], 'land-hdpi': [800, 480], 'land-xhdpi': [1280, 720], 'land-xxhdpi': [1600, 960],
    'land-xxxhdpi': [1920, 1280], 'port-mdpi': [320, 480], 'port-hdpi': [480, 800], 'port-xhdpi': [720, 1280], 'port-xxhdpi': [960, 1600],
    'port-xxxhdpi': [1280, 1920] };
  for (const [d, [w, h]] of Object.entries(SPLASH)) out.push(['splash', w, h, `drawable${d ? '-' + d : ''}/splash.png`]);
}

const b = await puppeteer.launch({ executablePath: chrome, headless: 'new' });
for (const [kind, w, h, file] of out) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: h });
  await p.setContent(`<body style="margin:0;background:transparent">${html(kind, w, h)}</body>`);
  await p.screenshot({ path: file.startsWith('icons/') ? path.join(root, file) : path.join(res, file), omitBackground: true });
  await p.close();
}
await b.close();
console.log(out.length, 'icons');
