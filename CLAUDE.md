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
- Action words use ARASAAC pictograms (`img/verbs/<id>.png`, from `https://static.arasaac.org/pictograms/<id>/<id>_300.png`,
  CC BY-NC-SA — keep the credit on the home screen and in the README; the app must stay free / non-commercial).
  Distractors for action words are always the same picture style as the target.
- Contrast words (big/small, tall/low, long/short, full/empty, one/many) are `ex` entries: 2 examples per word,
  each asked with only 2 pictures (the word and its opposite), drawn by `DRAW` in js/pics.js on a shared scale.
- Instructions are spoken only when the speaker button is pressed (clinician request). `NIQQUD` in app.js adds
  vowel marks so the voice says "tar'e li", not "tir'e li".
- A star shows only after a right answer (clinician request).
- Android app: Bubblewrap TWA in `android/` (copied from ehadi), package `com.raviv.babyVocabulary`, upload key
  `~/signing-keys/babyVocabulary` (alias babyvocabulary, SHA-256 DA:FA:93:DF:…:DA:D5:9F; asset links in
  ravivhi.github.io/.well-known/assetlinks.json). The app loads the live site, so web changes need no rebuild.
  Build from PowerShell: remove env `NoDefaultCurrentDirectoryInExePath`, set BUBBLEWRAP_KEYSTORE_PASSWORD /
  BUBBLEWRAP_KEY_PASSWORD from signing-secrets.txt, `bubblewrap build --skipPwaValidation`, then `gradlew --stop`.
  Never `bubblewrap update` (reverts targetSdk 36). After editing twa-manifest.json, write its sha1 to
  manifest-checksum.txt. Bump versionCode (app/build.gradle + twa-manifest.json) only when android/ changes.
  Icons: `cd tests && node make-icons.mjs` draws the web and Android icons.
- Layout must work on phones (portrait + landscape) and tablets — the `devices` part of e2e.mjs checks it.
- Commit as ravivhi <ravivhilleli@gmail.com> (comes from the global git includeIf — no local override).
- Once tests pass, commit and push to main, then watch the Pages run (`gh run watch`).
- The app has no backend and no Firebase; everything stays on the device.
