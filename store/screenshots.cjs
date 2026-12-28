// Makes the App Store pictures from the real game: npm run build, then node store/screenshots.cjs [folder]
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

const out = process.argv[2] ?? 'store/out';
const root = path.join(__dirname, '..');
const font = readFileSync(path.join(root, 'node_modules/@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2')).toString('base64');
const fontHe = readFileSync(path.join(root, 'node_modules/@fontsource-variable/rubik/files/rubik-hebrew-wght-normal.woff2')).toString('base64');

/** Points, scale: the sizes App Store Connect asks for. */
const SIZES = { iphone: [402, 874, 3], duo: [669, 951, 3], ipad: [1032, 1376, 2] };
const day = 86_400_000;
const SHOTS = [
  { id: 'key', en: 'Finish a box, get a key', he: 'מסיימים ריבוע, מקבלים מפתח', back: '#0b6f73', ink: '#fff', level: 32, solve: 1, wait: 420 },
  { id: 'locks', en: 'Open the locks, solve the sudoku', he: 'פותחים מנעולים, פותרים את הסודוקו', back: '#ffcf4d', ink: '#1c2529', level: 124, solve: 0, cells: 4 },
  { id: 'endless', en: 'Endless sudoku: how far can you get?', he: 'סודוקו בלי סוף: כמה רחוק תגיעו?', back: '#b3124f', ink: '#fff', endless: true, solve: 6, wait: 2600, cells: 1 },
  { id: 'sets', en: 'Win keys, unlock new worlds', he: 'מרוויחים מפתחות, פותחים עולמות', back: '#6b431f', ink: '#fff', level: 58, solve: 1, wait: 1500, cells: 2, set: 'pirates' },
  { id: 'levels', en: '200 levels, at your own pace', he: '200 שלבים, בקצב שלך', back: '#a5281b', ink: '#fff', level: 93, set: 'rome' },
  { id: 'night', en: 'A new challenge every day', he: 'אתגר חדש בכל יום', back: '#5a4bc4', ink: '#fff', daily: true, solve: 3, wait: 1500, cells: 1, set: 'space' },
];

const solveBoxes = async (page, slot, boxes, wait) => {
  for (let done = 0; done < boxes; ) {
    const finished = await page.evaluate((slot) => {
      const g = JSON.parse(localStorage.getItem(`sudokeys-${slot}`));
      const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
      const left = {};
      g.values.forEach((d, i) => { const b = boxOf(i); if (!d && !g.locked.includes(b)) left[b] = (left[b] ?? 0) + 1; });
      const [box, n] = Object.entries(left).sort((a, b) => a[1] - b[1])[0];
      const cell = g.values.findIndex((d, i) => !d && boxOf(i) === Number(box));
      document.getElementById(`c${cell}`).click();
      document.querySelector(`#pad [data-digit="${g.solution[cell]}"]`).click();
      return n === 1;
    }, slot);
    if (finished) { done++; await page.waitForTimeout(done === boxes ? wait : 950); } else await page.waitForTimeout(25);
  }
};

(async () => {
  const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--port', '4197', '--strictPort'], { cwd: root });
  await new Promise((r) => setTimeout(r, 2000));
  const browser = await chromium.launch();
  try {
    for (const [size, [w, h, scale]] of Object.entries(SIZES)) for (const lang of ['en', 'he']) {
      mkdirSync(path.join(out, lang), { recursive: true });
      for (const [n, s] of SHOTS.entries()) {
        // The game is laid out for the card it is shown in, so that nothing is scaled.
        const phone = size === 'iphone';
        const head = Math.round(h * (phone ? 0.2 : 0.17));
        const cardW = Math.round(w * (phone ? 0.95 : 0.88));
        const cardH = h - head - (phone ? 10 : 36);
        const context = await browser.newContext({ viewport: { width: cardW, height: cardH }, deviceScaleFactor: scale, colorScheme: 'light', locale: lang });
        const page = await context.newPage();
        await page.addInitScript(({ s, lang, day }) => {
          const put = (k, v) => localStorage.setItem(`sudokeys-${k}`, JSON.stringify(v));
          if (localStorage.getItem('sudokeys-guided')) return;
          const stars = {};
          const finishedAt = {};
          for (let i = 1; i < (s.level ?? 40); i++) stars[i] = i % 7 === 3 ? 2 : 3;
          for (let k = 1; k * 20 < (s.level ?? 40); k++) finishedAt[k] = Date.now() - 9 * day;
          put('guided', true);
          put('lang', lang);
          put('sound', false);
          put('progress', { stars, times: {}, finishedAt, opened: [] });
          const every = (x) => ({ board: x, digits: x, lock: x });
          const set = s.set ?? 'classic';
          put('collection', { xp: 12000, coins: 86, seen: 17, bestCombo: 5, own: every(['classic', set]), on: every(set) });
          put('runs', [{ keys: 11, at: Date.now() - day }]);
        }, { s, lang, day });
        await page.goto('http://localhost:4197/?edition=app');
        await page.waitForTimeout(350);
        // The menu itself is the picture of a shot that plays nothing.
        if (s.solve !== undefined) {
          await page.click(s.daily ? '.ways button >> nth=0' : s.endless ? '.ways button >> nth=1' : '#enter', { force: true });
          await page.waitForTimeout(2500);
        }
        if (s.solve) await solveBoxes(page, s.daily ? 'game-daily' : s.endless ? 'game' : 'game-level', s.solve, s.wait ?? 1000);
        if (s.cells) await page.evaluate((k) => { [...document.querySelectorAll('.cell')].filter((c) => !c.innerHTML && c.closest('.box').querySelector('.lk.gone'))[k]?.click(); }, s.cells);
        await page.waitForTimeout(s.wait && s.wait < 600 ? 0 : 200);
        const game = (await page.screenshot()).toString('base64');
        const card = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale });
        await card.setContent(`<html lang="${lang}" dir="${lang === 'he' ? 'rtl' : 'ltr'}"><style>
          @font-face{font-family:R;src:url(data:font/woff2;base64,${font});font-weight:300 900;unicode-range:U+0-2FF,U+2000-206F}
          @font-face{font-family:R;src:url(data:font/woff2;base64,${fontHe});font-weight:300 900;unicode-range:U+590-5FF}
          body{margin:0;background:${s.back};color:${s.ink};font-family:R;height:${h}px;overflow:hidden;display:grid;grid-template-rows:${head}px auto;justify-items:center}
          h1{align-self:center;margin:0;width:88%;text-align:center;text-wrap:balance;font-weight:700;line-height:1.08;font-size:${phone ? 41 : Math.round(w * 0.066)}px}
          img{width:${cardW}px;height:${cardH}px;border-radius:${phone ? 34 : 30}px;display:block}</style><h1>${s[lang]}</h1><img src="data:image/png;base64,${game}">`);
        await card.evaluate(() => Promise.all([document.fonts.ready, document.images[0].decode()]));
        await card.screenshot({ path: path.join(out, lang, `${size}-${n + 1}-${s.id}.jpg`), type: 'jpeg', quality: 92 });
        await card.close();
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
