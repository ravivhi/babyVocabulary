// Draws the app icons:  cd tests && node make-icons.mjs
//   icons/icon-192.png, icon-512.png (web) and the Android app's launcher, maskable, splash and store icons.
// The picture sits inside the middle 62%, so the same drawing is also safe as a maskable (adaptive) icon.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const img = fs.readFileSync(path.join(root, 'img/emoji/1f5e3.png')).toString('base64');
const res = 'android/app/src/main/res';
const DPI = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const out = [[192, 'icons/icon-192.png'], [512, 'icons/icon-512.png'], [512, 'android/store_icon.png']];
for (const [d, k] of Object.entries(DPI)) {
  out.push([48 * k, `${res}/mipmap-${d}/ic_launcher.png`]);
  out.push([Math.round(82 * k), `${res}/mipmap-${d}/ic_maskable.png`]);
  out.push([300 * k, `${res}/drawable-${d}/splash.png`]);
}
const b = await puppeteer.launch({ executablePath: chrome, headless: 'new' });
for (const [size, file] of out) {
  if (!fs.existsSync(path.dirname(path.join(root, file)))) continue;
  const p = await b.newPage();
  await p.setViewport({ width: size, height: size });
  await p.setContent(`<body style="margin:0"><div style="width:${size}px;height:${size}px;background:linear-gradient(160deg,#3c9a87,#2f7d6d);display:flex;align-items:center;justify-content:center">
    <div style="width:62%;height:62%;background:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center"><img src="data:image/png;base64,${img}" style="width:68%"></div></div></body>`);
  await p.screenshot({ path: path.join(root, file) });
  await p.close();
}
await b.close();
console.log(out.length, 'icons');
