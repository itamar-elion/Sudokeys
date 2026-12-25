import '@fontsource-variable/rubik';
import './style.css';
import { demoAds } from './ads';
import { BOXES, BOX_CELLS, CELLS, PEERS, boxOf } from './engine';
import { LEVELS, RULES, createGame, levelGoal, place, starsFor, toggleNote, useHint, type Game, type PlaceResult } from './game';
import { currentLang, initLang, setLang, t } from './i18n';
import { shareText } from './share';
import { addRun, bestKeys, saveGame, saveStars, savedGame, stars, topRuns } from './storage';

const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const ads = demoAds;

let game: Game;
let selected = -1;
let notesOn = false;
/** An animation is running. */
let busy = false;
const panelOpen = () => !$('panel').hidden;
const blocked = () => busy || panelOpen() || game.over;

// ---------- board ----------
const LOCK = `<div class="door"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M41 48v-8a9 9 0 0 1 18 0v8" fill="none" stroke="currentColor" stroke-width="5"/><rect x="35" y="47" width="30" height="24" rx="5" fill="currentColor"/><circle cx="50" cy="59" r="3.5" fill="var(--lock)"/></svg></div>`;
$('board').innerHTML = BOX_CELLS.map(
  (cells, b) => `<div class="box" id="b${b}">${cells.map((i) => `<button class="cell" id="c${i}" data-cell="${i}"></button>`).join('')}${LOCK}</div>`,
).join('');
$('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-digit="${d}">${d}</button>`).join('');

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const say = (text: string) => ($('msg').textContent = text);

function drawStats(): void {
  const seconds = Math.max(0, Math.ceil(game.secondsLeft));
  const endless = !game.level;
  $('v1').textContent = endless ? clock(seconds) : String(game.level);
  $('l1').textContent = t(endless ? 'time' : 'level');
  $('stat1').classList.toggle('low', endless && seconds < 30);
  $('v2').textContent = endless ? String(game.keys) : `${game.keys}/${levelGoal(game.level)}`;
  $('l2').textContent = t('keys');
  $('v3').textContent = String(endless ? Math.max(bestKeys(), game.keys) : game.mistakes);
  $('l3').textContent = t(endless ? 'best' : 'mistakes');
  $('hint').textContent = game.hints > 0 ? t('hint', { n: game.hints }) : t('moreHints');
  $('notes').textContent = t('notes');
  $('pause').textContent = t('pause');
  $('menu').textContent = t('menu');
}

function draw(): void {
  drawStats();
  const digit = selected >= 0 ? game.values[selected] : 0;
  for (const b of BOXES) $('b' + b).classList.toggle('open', !game.locked.includes(b));
  for (const i of CELLS) {
    const e = $('c' + i) as HTMLButtonElement;
    const locked = game.locked.includes(boxOf(i));
    const d = game.values[i];
    const notes = game.notes[i];
    e.disabled = locked;
    e.className = 'cell';
    if (game.mine.includes(i)) e.classList.add('mine');
    if (!locked) {
      if (i === selected) e.classList.add('selected');
      else if (digit && d === digit) e.classList.add('same');
      else if (selected >= 0 && PEERS[selected].includes(i)) e.classList.add('peer');
    }
    e.setAttribute('aria-label', locked ? t('locked') : t('cell', { r: Math.floor(i / 9) + 1, c: (i % 9) + 1, v: d || t('empty') }));
    if (d || !notes?.length) e.textContent = d ? String(d) : '';
    else e.innerHTML = `<small>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => `<span>${notes.includes(x) ? x : ''}</span>`).join('')}</small>`;
  }
  $('notes').setAttribute('aria-pressed', String(notesOn));
}

// ---------- panels ----------
type Action = [label: string, run: () => void, primary?: boolean];
function panel(title: string, text: string, actions: Action[], body?: Node): void {
  const p = $('panel');
  const h = document.createElement('h2');
  h.textContent = title;
  const about = document.createElement('p');
  about.textContent = text;
  about.hidden = !text;
  p.replaceChildren(h, about, ...(body ? [body] : []));
  for (const [label, run, primary] of actions) {
    const b = document.createElement('button');
    b.textContent = label;
    if (primary) b.className = 'primary';
    b.onclick = run;
    p.append(b);
  }
  p.hidden = false;
  p.scrollTop = 0;
}
const closePanel = () => ($('panel').hidden = true);
const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

function showMenu(): void {
  const actions: Action[] = [[t('levels'), showLevels, true], [t('endless'), () => start(0)], [t('scores'), showScores]];
  if (!game.over) actions.push([t('resume'), closePanel]);
  actions.push([t('language'), () => { setLang(currentLang() === 'he' ? 'en' : 'he'); intro(); draw(); showMenu(); }]);
  panel('Sudokeys', t('about'), actions);
}

const nextLevel = () => {
  const done = stars();
  for (let n = 1; n <= LEVELS; n++) if (!done[n]) return n;
  return LEVELS;
};

function showLevels(): void {
  const done = stars();
  const open = nextLevel();
  const grid = document.createElement('div');
  grid.className = 'levels';
  for (let n = 1; n <= LEVELS; n++) {
    const b = document.createElement('button');
    const s = document.createElement('small');
    s.textContent = done[n] ? starText(done[n]) : '';
    b.append(String(n), s);
    b.disabled = n > open && !done[n];
    b.setAttribute('aria-label', t('levelLabel', { n, k: levelGoal(n) }));
    b.onclick = () => start(n);
    grid.append(b);
  }
  panel(t('levels'), '', [[t('menu'), showMenu]], grid);
}

function showScores(): void {
  const runs = topRuns();
  const table = document.createElement('table');
  const row = (cells: string[], tag: 'th' | 'td') => {
    const tr = table.insertRow();
    for (const c of cells) tr.append(Object.assign(document.createElement(tag), { textContent: c }));
  };
  row([t('place'), t('keys'), t('date')], 'th');
  runs.forEach((r, i) => row([String(i + 1), String(r.keys), new Date(r.at).toLocaleDateString(currentLang(), { day: 'numeric', month: 'short' })], 'td'));
  panel(t('scores'), runs.length ? '' : t('noScores'), [[t('newGame'), () => start(0), true], [t('menu'), showMenu]], runs.length ? table : undefined);
}

// ---------- play ----------
const intro = () => say(game.level ? t('introLevel', { n: levelGoal(game.level) }) : t('introEndless'));

function start(level: number): void {
  // Leaving an endless run for another game still counts its keys.
  if (game && !game.level && !game.over) addRun(game.keys);
  game = createGame(level);
  selected = -1;
  closePanel();
  saveGame(game);
  intro();
  draw();
}

const shareAction = (text: string): Action => [t('share'), () => void shareText(text).then((r) => {
  if (r === 'copied') say(t('copied'));
  if (r === 'failed') say(t('shareFailed'));
})];

function endEndless(): void {
  const isBest = game.keys > bestKeys();
  game.over = true;
  addRun(game.keys);
  saveGame(null);
  drawStats();
  panel(t(isBest ? 'newBest' : 'timeUp'), t('collected', { n: game.keys }), [
    [t('newGame'), () => start(0), true],
    ...(game.keys ? [shareAction(t('shareEndless', { n: game.keys }))] : []),
    [t('scores'), showScores], [t('menu'), showMenu],
  ]);
}

function showWin(): void {
  const { level, mistakes } = game;
  const s = starsFor(mistakes);
  const row = Object.assign(document.createElement('div'), { className: 'stars', textContent: starText(s) });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', t('starsOf', { n: s }));
  const actions: Action[] = [shareAction(t('shareLevel', { n: level, s: '⭐'.repeat(s) })), [t('again'), () => start(level)], [t('menu'), showMenu]];
  if (level < LEVELS) actions.unshift([t('nextLevel', { n: level + 1 }), () => start(level + 1), true]);
  panel(level === LEVELS ? t('allDone') : t('levelDone', { n: level }), mistakes ? t('mistakesN', { n: mistakes }) : t('clean'), actions, row);
}

async function flyKey(from: number, to: number): Promise<void> {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  // The key is 15% of the board wide, so one board width is 666% of the key.
  const at = (b: number) => `translate(${(((b % 3) * 2 + 1) / 6) * 666 - 50}%,${((Math.floor(b / 3) * 2 + 1) / 6) * 666 - 50}%)`;
  await wait(250);
  const flight = $('key').animate(
    [
      { transform: `${at(from)} scale(.4)`, opacity: 1 },
      { transform: `${at(from)} scale(1.3)`, opacity: 1, offset: 0.3 },
      { transform: `${at(to)} scale(1)`, opacity: 1, offset: 0.85 },
      { transform: `${at(to)} rotate(90deg)`, opacity: 1 },
    ],
    { duration: 750, easing: 'ease-in-out' },
  );
  await Promise.race([flight.finished, wait(900)]);
}

async function show(result: PlaceResult, cell: number, digit: number): Promise<void> {
  if (result.kind === 'ignored') return;
  if (result.kind === 'wrong') {
    say(t(result.clash ? 'clash' : 'unfit', { d: digit }) + (game.level ? '' : t('penalty', { n: RULES.mistakeSeconds })));
    const e = $('c' + cell);
    e.classList.remove('wrong');
    void e.offsetWidth; // restarts the shake
    e.classList.add('wrong');
    drawStats();
    return;
  }
  if (result.kind === 'placed') {
    say('');
    saveGame(game);
    draw();
    return;
  }
  // The state has already moved on, so the finished box is completed on screen by hand.
  busy = true;
  const box = $('b' + result.closed);
  const last = $('c' + cell);
  last.textContent = String(digit);
  box.classList.add('done');
  drawStats();
  if (result.kind === 'key') {
    saveGame(game);
    say(game.level ? t('key') : t('keyTime', { n: RULES.keySeconds }));
    await flyKey(result.closed, result.opened);
  } else {
    saveGame(null);
    if (result.kind === 'won') {
      saveStars(game.level, starsFor(game.mistakes));
      say(t('lastKey'));
      await wait(700);
    } else if (!game.level) addRun(game.keys);
  }
  if (selected >= 0 && game.locked.includes(boxOf(selected))) selected = -1;
  box.classList.remove('done');
  busy = false;
  draw();
  if (result.kind === 'won') showWin();
  if (result.kind === 'stuck') {
    const { level } = game;
    panel(t('stuck'), t('stuckWhy'), [[t('again'), () => start(level), true], [t('menu'), showMenu]]);
  }
}

function enter(digit: number): void {
  if (blocked()) return;
  if (selected < 0) return void say(t('pickCell'));
  if (game.values[selected]) return void say(t('cellFull'));
  if (notesOn) {
    toggleNote(game, selected, digit);
    saveGame(game);
    return draw();
  }
  const cell = selected;
  void show(place(game, cell, digit), cell, digit);
}

function hint(): void {
  if (blocked()) return;
  if (game.hints < 1) return offer('hints');
  const h = useHint(game);
  if (!h) return void say(t('noHint'));
  selected = h.cell;
  void show(h.result, h.cell, h.digit);
  if (h.result.kind === 'placed') say(t('hinted', { d: h.digit }));
}

// ---------- rewarded video ----------
function offer(reward: 'hints' | 'time'): void {
  const time = reward === 'time';
  const decline = time ? endEndless : closePanel;
  panel(t(time ? 'timeUp' : 'noHintsLeft'), t(time ? 'offerTime' : 'offerHints', { n: time ? RULES.adSeconds : RULES.adHints }), [
    [t('watch'), () => void watch(reward, decline), true],
    [t(time ? 'endGame' : 'notNow'), decline],
  ]);
}

async function watch(reward: 'hints' | 'time', decline: () => void): Promise<void> {
  const bar = Object.assign(document.createElement('div'), { className: 'progress' });
  const fill = bar.appendChild(document.createElement('i'));
  const left = document.createElement('p');
  const body = document.createElement('div');
  body.append(left, bar);
  panel(ads.real ? '' : t('adDemo'), '', [], body);
  const earned = await ads.show((done, seconds) => {
    fill.style.width = `${done * 100}%`;
    if (!ads.real) left.textContent = t('adLeft', { n: seconds });
  }).catch(() => false);
  if (!earned) {
    decline();
    return void say(t('adFailed'));
  }
  if (reward === 'time') {
    game.secondsLeft = RULES.adSeconds;
    game.extraTimeUsed = true;
  } else game.hints += RULES.adHints;
  closePanel();
  saveGame(game);
  drawStats();
  say(reward === 'time' ? t('gotTime', { n: RULES.adSeconds }) : t('gotHints', { n: RULES.adHints }));
}

// ---------- input ----------
$('board').onclick = (e) => {
  const cell = (e.target as Element).closest<HTMLElement>('.cell');
  if (!cell || blocked()) return;
  selected = Number(cell.dataset.cell);
  draw();
};
$('pad').onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (b) enter(Number(b.dataset.digit));
};
const toggleNotes = () => { notesOn = !notesOn; draw(); };
$('notes').onclick = toggleNotes;
$('hint').onclick = hint;
const pause = () => panel(t('paused'), '', [[t('resume'), closePanel, true], [t('menu'), showMenu]]);
$('pause').onclick = () => { if (!blocked()) pause(); };
// An open panel has its own way out, and must not be skipped (the video, the end of a run).
$('menu').onclick = () => { if (!busy && !panelOpen()) showMenu(); };

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || blocked()) return;
  if (/^[1-9]$/.test(e.key)) return enter(Number(e.key));
  if (e.key === 'n') return toggleNotes();
  const move = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!move) return;
  e.preventDefault();
  let i = selected < 0 ? 40 : selected;
  for (let k = 0; k < 9; k++) {
    i = Math.abs(move) === 1 ? Math.floor(i / 9) * 9 + (((i % 9) + move + 9) % 9) : (i + move + 81) % 81;
    if (!game.locked.includes(boxOf(i))) break;
  }
  if (game.locked.includes(boxOf(i))) return;
  selected = i;
  draw();
  $('c' + i).focus();
});

// ---------- clock ----------
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  const passed = Math.min(1, (now - lastTick) / 1000);
  lastTick = now;
  if (game.level || !game.started || blocked() || document.hidden) return;
  game.secondsLeft -= passed;
  drawStats();
  if (game.secondsLeft <= 0) game.extraTimeUsed ? endEndless() : offer('time');
}, 200);
addEventListener('visibilitychange', () => { if (document.hidden && !game.over) saveGame(game); });

// ---------- start ----------
initLang();
const saved = savedGame();
if (saved && !saved.over && saved.values?.length === 81) {
  game = saved;
  intro();
  draw();
  if (!game.level && game.started) pause();
} else start(nextLevel());
