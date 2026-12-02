# babyVocabulary — שאלון אוצר מילים

A clinic tool for a speech clinician: the toddler points at one of 3 pictures ("תראה לי מטוס") or drags
objects in a scene ("שים את הדובי על השולחן"). Words follow the Hebrew MB-CDI parent questionnaires
(HCDI-WG ages 1–2, HCDI-WS ages 2–3). Results are shown by category. The age-norms comparison was removed (owner's request 2026-12-02) — do not bring it back.

Android app only (owner's choice 2026-11-29): a native Capacitor app in `android/` with the web files bundled inside.
The web version at ravivh.com/babyVocabulary was taken down (pages.yml deleted, GitHub Pages turned off) — do not re-publish it
unless the owner asks. The files still run in a browser for the tests (`tests/e2e.mjs` serves them locally).

## Layout
- `index.html`, `css/app.css`, `js/app.js` — vanilla ES-module PWA, RTL Hebrew, no build step.
- `js/data.js` — pictures (PICS), confusable groups, word lists per age (AGES), drag scenes/tasks.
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
- Android app: **native Capacitor 7 app** in `android/` (owner's choice 2026-11-29: "make my app an android native
  app without needing the url"). The web files are bundled inside the APK (`www/` → `android/app/src/main/assets/public`),
  so it works with no internet and does not load ravivh.com. Package `com.raviv.babyVocabulary`, upload key
  `~/signing-keys/babyVocabulary` (alias babyvocabulary, SHA-256 DA:FA:93:DF:…:DA:D5:9F), read by
  android/app/build.gradle from signing-secrets.txt. versionCode 1 was the old web-wrapper (TWA); native starts at 2.
  - **Every change to the site needs a new app build** to reach the Android app: bump versionCode + versionName in
    android/app/build.gradle, then `npm run sync` (= tools/make-www.mjs + `npx cap sync android`), then build from
    PowerShell with JDK 21: `$env:JAVA_HOME='C:\Program Files\Microsoft\jdk-21.0.10.7-hotspot'`,
    `cd android; .\gradlew.bat assembleRelease bundleRelease; .\gradlew.bat --stop`. Outputs:
    android/app/build/outputs/apk/release/app-release.apk and bundle/release/app-release.aab (copied to the repo root
    as babyVocabulary-vN.apk/.aab, git-ignored). android/local.properties (sdk.dir) is local, not committed.
  - npm uses the public registry through the project `.npmrc` (the global registry is the company Artifactory).
  - Native plugins: @capacitor-community/text-to-speech (the WebView has no speechSynthesis), @capacitor/share,
    @capacitor/clipboard, @capacitor/app (Back = the screen's own "→ חזרה" button, during a test → home; on home the first Back only shows a hint, a second within 2 s closes the app — owner: Back must not exit by accident). app.js uses them
    through `NATIVE`; the e2e "native app" part fakes the bridge to test these paths.
  - Icons: `cd tests && node make-icons.mjs` draws the web icons and the Android launcher/round/adaptive/splash images.
- Layout must work on phones (portrait + landscape) and tablets — the `devices` part of e2e.mjs checks it.
- Commit as ravivhi <ravivhilleli@gmail.com> (comes from the global git includeIf — no local override).
- Once tests pass, commit and push to main, then build a new APK (see the Android rules).
- The app has no backend and no Firebase; everything stays on the device.
