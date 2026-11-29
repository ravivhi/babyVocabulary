# babyVocabulary — שאלון אוצר מילים

A clinic tool for a speech clinician: the toddler points at one of 3 pictures ("תראה לי מטוס") or drags
objects in a scene ("שים את הדובי על השולחן"). Words follow the Hebrew MB-CDI parent questionnaires
(HCDI-WG ages 1–2, HCDI-WS ages 2–3). Results are shown by category and compared with age norms.

Live at https://ravivh.com/babyVocabulary/ (published by .github/workflows/pages.yml on every push to main).

## Layout
- `index.html`, `css/app.css`, `js/app.js` — vanilla ES-module PWA, RTL Hebrew, no build step.
- `js/data.js` — pictures (PICS), confusable groups, word lists per age (AGES), drag scenes/tasks.
- `js/norms.js` — percentile tables (WG comprehension, WG production by gender, WS production).
- `js/pics.js` — picture rendering (Noto Color Emoji PNGs in `img/emoji/`, a few inline SVGs, clinician photos).
- `sw.js` — cache-first service worker.
- `tools/fetch-emoji.mjs` — downloads any emoji used in data.js that is missing from `img/emoji/`.
- `tests/e2e.mjs` — puppeteer-core end-to-end test with the installed Chrome.

## Rules
- Run `cd tests && node e2e.mjs` before every commit; it must print `all passed`. Look at `tests/shots/*.png` after visual changes.
- Bump `CACHE` in `sw.js` (`babyvocab-vN`) on every change to the site files.
- Never rename the localStorage keys (`babyvocab-settings`, `babyvocab-current`, `babyvocab-history`)
  or the IndexedDB name (`babyvocab`) — clinicians' saved sessions and photos live there.
- After adding a new emoji to data.js, run `node tools/fetch-emoji.mjs` and commit the PNGs.
- Commit as ravivhi <ravivhilleli@gmail.com> (comes from the global git includeIf — no local override).
- Once tests pass, commit and push to main, then watch the Pages run (`gh run watch`).
- The app has no backend and no Firebase; everything stays on the device.
