/** Builds the app edition as one page and puts it in mobile/src/game.ts, so that the phone app needs no connection. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

process.env.VITE_EDITION = 'app';
const { output } = await build({
  logLevel: 'warn',
  build: { write: false, assetsInlineLimit: Infinity, cssCodeSplit: false, modulePreload: false, copyPublicDir: false },
});
const text = (test) => output.filter((f) => test.test(f.fileName)).map((f) => String(f.code ?? f.source)).join('\n');
const js = text(/\.js$/).replaceAll('</script', '<\\/script');
const css = text(/\.css$/);
if (/url\((?!["']?data:)/.test(css)) throw new Error('A font or picture was left outside the page');
const html = readFileSync('index.html', 'utf8')
  .replace(/<link [^>]*>\n?/g, '')
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${js}</script>`)
  .replace('</head>', () => `<style>${css}</style>\n</head>`);
mkdirSync('mobile/src', { recursive: true });
writeFileSync('mobile/src/game.ts', `// Written by scripts/app-html.mjs\nexport default ${JSON.stringify(html)};\n`);
console.log(`mobile/src/game.ts: ${Math.round(html.length / 1024)} KB`);
