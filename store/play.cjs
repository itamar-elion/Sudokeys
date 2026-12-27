// Makes Google Play's feature graphic: node store/play.cjs. (Its icon is mobile/assets/icon.png at 512 pixels.)
const { chromium } = require('playwright');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const font = readFileSync(require.resolve('@fontsource-variable/rubik/files/rubik-latin-wght-normal.woff2')).toString('base64');
const lock = (color, hole, open) => `<svg viewBox="22 ${open ? 4 : 12} 56 ${open ? 82 : 74}"><path d="M35 46V${open ? 26 : 34}a15 15 0 0 1 30 0v${open ? 4 : 12}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="${open ? 'round' : 'butt'}"/><rect x="25" y="45" width="50" height="38" rx="8" fill="${color}"/><circle cx="50" cy="64" r="6" fill="${hole}"/></svg>`;
const html = (body, css) => `<!doctype html><style>@font-face{font-family:Rubik;src:url(data:font/woff2;base64,${font});font-weight:300 900}*{box-sizing:border-box}html,body{margin:0;height:100%}body{font-family:Rubik;display:grid;place-items:center}${css}</style>${body}`;

// Four boxes of one finished sudoku, two of them still locked.
const BOXES = [[5, 3, 4, 6, 7, 2, 1, 9, 8], null, null, [7, 6, 1, 8, 5, 3, 9, 2, 4]];
const box = (digits, k) => (digits
  ? `<div class="box">${digits.map((d, i) => `<b class="${(i * 5 + k) % 4 === 1 ? 'mine' : ''}">${d}</b>`).join('')}</div>`
  : `<div class="box shut">${lock('#fff', '#0b6f73', k === 1)}</div>`);
const FEATURE = html(
  `<main><section><h1>Sudokeys</h1><p>Finish a box. Open a lock.</p></section><div class="board">${BOXES.map(box).join('')}</div></main>`,
  `main{width:1024px;height:500px;background:#0b6f73;color:#fff;display:grid;grid-template-columns:1fr 390px;align-items:center;gap:20px;padding:0 60px 0 56px;overflow:hidden}
h1{margin:0;font-size:92px;font-weight:900;line-height:1;letter-spacing:-2px}p{margin:18px 0 0;font-size:35px;font-weight:600}
.board{width:390px;height:390px;display:grid;grid-template-columns:1fr 1fr;gap:7px;background:#063f42;padding:7px;border-radius:24px;justify-self:end}
.box{display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);gap:2px;border-radius:14px;overflow:hidden;background:#bfdedb}
.box b{background:#fff;color:#14282b;display:grid;place-items:center;font-size:40px;font-weight:500}.box .mine{color:#0b7276}
.shut{background:#128f92;display:block;padding:34px 0}.shut svg{display:block;height:100%;margin:auto}`,
);

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await page.setContent(FEATURE);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, 'store/play/feature.png') });
  await browser.close();
})();
