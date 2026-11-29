// Draws icons/icon-192.png and icon-512.png:  cd tests && node make-icons.mjs
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p));
const img = fs.readFileSync(path.join(root, 'img/emoji/1f5e3.png')).toString('base64');
const b = await puppeteer.launch({ executablePath: chrome, headless: 'new' });
for (const size of [192, 512]) {
  const p = await b.newPage();
  await p.setViewport({ width: size, height: size });
  await p.setContent(`<body style="margin:0"><div style="width:${size}px;height:${size}px;background:linear-gradient(160deg,#3c9a87,#2f7d6d);display:flex;align-items:center;justify-content:center">
    <div style="width:62%;height:62%;background:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center"><img src="data:image/png;base64,${img}" style="width:68%"></div></div></body>`);
  await p.screenshot({ path: path.join(root, `icons/icon-${size}.png`) });
}
await b.close();
