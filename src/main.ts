import '@fontsource-variable/rubik';
import './style.css';
import { demoAds } from './ads';
import { beginRun, count, deleteScores, endRunOnline, getTable, sendCounts, sendPending, type Table } from './api';
import { pickEdition } from './edition';
import { BOXES, BOX_CELLS, CELLS, PEERS, boxOf } from './engine';
import { RULES, chancesLeft, endlessSetup, guideGame, keySeconds, logVideo, place, starsFor, startGame, toggleNote, useHint, type Game, type PlaceResult, type Setup } from './game';
import { currentLang, initLang, setLang, t } from './i18n';
import { LEVELS, WORLDS, WORLD_SIZE, dailySetup, firstLevel, levelGoal, levelSetup, localDay, worldOf } from './levels';
import { levelOpen, nextLevel, winLevel, worldState } from './progress';
import { nickname } from './nickname';
import { buzz, hasAdChoices, inPhoneApp, openAdChoices, phoneAds } from './native';
import { noStore, type Plan } from './purchases';
import { shareText } from './share';
import { addRun, bestKeys, dailyResults, guideSeen, lastMode, moveOldLevel, needsGuide, noteVisit, progress, saveDaily, saveGame, saveProgress, savedGame, topRuns } from './storage';

const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The app has levels, videos and Pro. The site has none of them. */
const inApp = pickEdition(import.meta.env.VITE_EDITION, location.search) === 'app';
const ads = inPhoneApp ? phoneAds : demoAds;
document.body.classList.toggle('phone', inPhoneApp);
const store = noStore;

let game: Game; // set once the page starts, at the bottom of this file
let selected = -1;
let notesOn = false;
/** The last moments of a won level. */
let busy = false;
/** While a key flies, the box it came from and the one it opens stay as they were. The rest can be played. */
let flight: { closed: number; opened: number; end: () => void } | null = null;
/** The box that the first-time guide points at. */
let target = -1;
const panelOpen = () => !$('panel').hidden;
/** Whether a video can give more hints or time in this game. */
const videoHelps = () => inApp && game.mode !== 'daily';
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
  const timed = game.seconds > 0;
  $('v1').textContent = timed ? clock(seconds) : String(game.level);
  $('l1').textContent = t(timed ? 'time' : 'level');
  $('stat1').classList.toggle('low', timed && seconds < 30);
  $('v2').textContent = game.goal ? `${game.keys}/${game.goal}` : String(game.keys);
  $('l2').textContent = t('keys');
  const chances = chancesLeft(game);
  $('v3').textContent = chances === null ? String(game.mistakes) : '●'.repeat(chances) + '○'.repeat(RULES.chances - chances);
  if (chances === null) $('v3').removeAttribute('aria-label');
  else $('v3').setAttribute('aria-label', t('chancesLeft', { n: chances }));
  $('v3').parentElement!.classList.toggle('low', chances === 1 || chances === 0);
  $('l3').textContent = t(chances === null ? 'mistakes' : 'chances');
  $('hint').textContent = game.hints > 0 || !videoHelps() ? t('hint', { n: game.hints }) : t('moreHints');
  $('notes').textContent = t('notes');
  $('pause').textContent = t(game.mode === 'guide' ? 'skip' : 'pause');
  document.body.classList.toggle('guide', game.mode === 'guide');
  // The guide shows the top row of the game that comes after it, so that it is already familiar.
  if (game.mode === 'guide' && !inApp) {
    $('v1').textContent = clock(RULES.dailySeconds);
    $('l1').textContent = t('time');
    $('v3').textContent = '●'.repeat(RULES.chances);
    $('v3').setAttribute('aria-label', t('chancesLeft', { n: RULES.chances }));
    $('l3').textContent = t('chances');
  } else if (game.mode === 'guide') $('v1').textContent = '1';
  $('menu').textContent = t('menu');
}

function draw(): void {
  drawStats();
  const digit = selected >= 0 ? game.values[selected] : 0;
  const inFlight = (b: number) => flight?.closed === b || flight?.opened === b;
  for (const b of BOXES) {
    if (!inFlight(b)) $('b' + b).classList.toggle('open', !game.locked.includes(b));
    $('b' + b).classList.toggle('target', b === target);
  }
  // A digit that every open box already has is not needed for now.
  $('pad').querySelectorAll('button').forEach((e, k) => {
    e.classList.toggle('spare', BOXES.every((b) => game.locked.includes(b) || BOX_CELLS[b].some((i) => game.values[i] === k + 1)));
  });
  for (const i of CELLS) {
    if (inFlight(boxOf(i))) continue;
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
  p.className = 'panel';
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
const closePanel = (): void => { $('panel').hidden = true; };
const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

function showMenu(): void {
  const actions: Action[] = [
    ...(inApp ? [[t('levels'), () => showWorld(), true] as Action] : []),
    [t('daily'), showDaily, !inApp], [t('endless'), playEndless], [t('scores'), () => showScores()],
    ...(inApp ? [[t('pro'), showPro] as Action] : []),
    [t('howTo'), startGuide], [t('language'), () => { setLang(currentLang() === 'he' ? 'en' : 'he'); intro(); draw(); showMenu(); }],
  ];
  if (!game.over) actions.push([t('resume'), closePanel]);
  panel('Sudokeys', t('about'), actions);
  const foot = Object.assign(document.createElement('p'), { className: 'quiet', textContent: inApp ? '' : `${t('appComing')} ` });
  foot.append(Object.assign(document.createElement('a'), { textContent: t('privacy'), href: `${import.meta.env.VITE_API ?? ''}/privacy?lang=${currentLang()}` }));
  if (hasAdChoices()) {
    const b = Object.assign(document.createElement('button'), { className: 'link', textContent: t('adChoices') });
    b.onclick = openAdChoices;
    foot.append(' · ', b);
  }
  $('panel').append(foot);
  $('panel').classList.add('menu');
}

/** Without a number: the world the player is in, or the one they are waiting for. */
function showWorld(world = 0): void {
  const p = progress();
  const pro = store.isPro();
  const now = Date.now();
  if (!world) {
    const next = nextLevel(p, now, pro);
    world = next ? worldOf(next) : WORLDS;
    if (!next) while (world > 1 && !p.finishedAt[world - 1]) world--;
  }
  const body = document.createElement('div');
  const nav = body.appendChild(Object.assign(document.createElement('div'), { className: 'worlds' }));
  const step = (label: string, sign: string, to: number) => {
    const b = nav.appendChild(Object.assign(document.createElement('button'), { textContent: sign, disabled: to < 1 || to > WORLDS }));
    b.setAttribute('aria-label', label);
    b.onclick = () => showWorld(to);
  };
  const forward = document.documentElement.dir === 'rtl';
  step(t('worldPrev'), forward ? '›' : '‹', world - 1);
  nav.append(Object.assign(document.createElement('span'), { dir: 'ltr', textContent: `${world} / ${WORLDS}` }));
  step(t('worldNext'), forward ? '‹' : '›', world + 1);

  const state = worldState(world, p, now, pro);
  const actions: Action[] = [[t('menu'), showMenu]];
  if (state.kind === 'open') {
    const grid = body.appendChild(Object.assign(document.createElement('div'), { className: 'levels' }));
    for (let n = firstLevel(world); n < firstLevel(world) + WORLD_SIZE; n++) {
      const b = document.createElement('button');
      b.append(String(n), Object.assign(document.createElement('small'), { textContent: p.stars[n] ? starText(p.stars[n]) : '' }));
      b.disabled = !levelOpen(n, p, now, pro);
      b.setAttribute('aria-label', t('levelLabel', { n, k: levelGoal(n) }));
      b.onclick = () => start(levelSetup(n));
      grid.append(b);
    }
  } else {
    const minutes = state.kind === 'waiting' ? Math.ceil((state.until - now) / 60_000) : 0;
    const text = state.kind === 'waiting'
      ? t('worldWaiting', { t: t('hoursMinutes', { h: Math.floor(minutes / 60), m: minutes % 60 }) })
      : t('worldLocked', { n: world - 1 });
    body.append(Object.assign(document.createElement('p'), { className: 'locked', textContent: text }));
    if (state.kind === 'waiting') actions.unshift([t('openNow'), () => void openWorld(world), true]);
    actions.splice(-1, 0, [t('pro'), showPro]);
  }
  panel(t('world', { n: world }), '', actions, body);
}

async function openWorld(world: number): Promise<void> {
  if (!(await earnReward())) {
    showWorld(world);
    return void say(t('adFailed'));
  }
  const p = progress();
  saveProgress({ ...p, opened: [...p.opened, world] });
  showWorld(world);
  say(t('worldOpened', { n: world }));
}

function showPro(): void {
  count('pro_open');
  if (store.isPro()) return panel(t('proOn'), t('proAbout'), [[t('menu'), showMenu]]);
  const buy = (plan: Plan) => () => void store.buy(plan).then((ok) => { showPro(); if (!ok) say(t('buyFailed')); });
  const actions: Action[] = [[t('monthly'), buy('monthly')], [t('yearly'), buy('yearly'), true]];
  if (store.available) actions.push([t('restore'), () => void store.restore().then(showPro)]);
  actions.push([t('menu'), showMenu]);
  const about = Object.assign(document.createElement('p'), { textContent: t('proTrial') });
  panel(t('pro'), t('proAbout'), actions, about);
  if (store.available) return;
  $('panel').querySelectorAll('button').forEach((b, i) => { if (i < 2) b.disabled = true; });
  about.append(document.createElement('br'), Object.assign(document.createElement('b'), { textContent: t('proSoon') }));
}

// ---------- daily challenge ----------
const dayText = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(currentLang(), { day: 'numeric', month: 'long', year: 'numeric' });

/** Starts today's challenge, goes back to it, or shows how it went. */
function showDaily(): void {
  const day = localDay();
  const done = dailyResults()[day];
  if (done) {
    const actions: Action[] = [[t('endless'), playEndless], [t('menu'), showMenu]];
    if (done.keys) actions.unshift(shareAction(t('shareDaily', { day: dayText(day), n: done.keys }), true));
    return panel(t('dailyDone'), `${t('collected', { n: done.keys })}. ${t('dailyNext')}`, actions, sharedTable(getTable('daily', day)));
  }
  if (game?.mode === 'daily' && game.day === day && !game.over) return closePanel();
  const saved = savedGame('daily');
  if (saved?.day === day) return resumeGame(saved);
  start(dailySetup(day));
}
/** A challenge left unfinished on an earlier day counts as far as it got. */
function closeOldDaily(): void {
  if (game?.mode === 'daily' && !game.over) return; // still being played past midnight
  const saved = savedGame('daily');
  if (!saved || saved.day === localDay()) return;
  saveDaily(saved.day, saved);
  void endRunOnline(saved);
  saveGame({ ...saved, over: true });
}

type Cells = (string | number)[];
function makeTable(head: string[], rows: { cells: Cells; me?: boolean }[]): HTMLTableElement {
  const table = document.createElement('table');
  const add = (cells: Cells, tag: 'th' | 'td') => {
    const tr = table.insertRow();
    cells.forEach((c, k) => tr.append(Object.assign(document.createElement(tag), { textContent: String(c), className: head[k] === t('keys') ? 'keys' : '' })));
    return tr;
  };
  add(head, 'th');
  for (const { cells, me } of rows) add(cells, 'td').className = me ? 'me' : '';
  return table;
}

/** The shared table. It fills in when the server answers, and says so when it doesn't. */
function sharedTable(answer: Promise<Table | null>): HTMLElement {
  const box = document.createElement('div');
  const note = (text: string) => Object.assign(document.createElement('p'), { textContent: text });
  box.append(note(t('loading')));
  void answer.catch(() => null).then((table) => {
    if (!table) return box.replaceChildren(note(t('noTable')));
    if (!table.top.length) return box.replaceChildren(note(t('emptyTable')));
    box.replaceChildren(makeTable(
      ['', t('name'), t('keys'), t('mistakes')],
      table.top.map((x, i) => ({ cells: [i + 1, x.me ? `${nickname(x.name)} (${t('you')})` : nickname(x.name), x.keys, x.mistakes], me: x.me })),
    ));
    const { mine } = table;
    if (mine) box.prepend(note(t(mine.place ? 'yourPlace' : 'yourPlaceFar', { n: mine.place ?? 0, name: nickname(mine.name) })));
  });
  return box;
}

function showScores(mode: 'daily' | 'endless' = 'daily'): void {
  const body = document.createElement('div');
  const tabs = body.appendChild(Object.assign(document.createElement('div'), { className: 'tabs' }));
  for (const m of ['daily', 'endless'] as const) {
    const b = tabs.appendChild(Object.assign(document.createElement('button'), { textContent: t(m === 'daily' ? 'today' : 'endlessShort') }));
    b.setAttribute('aria-pressed', String(m === mode));
    b.onclick = () => showScores(m);
  }
  body.append(sharedTable(getTable(mode, localDay())));
  if (mode === 'endless') {
    const runs = topRuns();
    body.append(Object.assign(document.createElement('h3'), { textContent: t('thisDevice') }));
    body.append(runs.length
      ? makeTable(['', t('keys'), t('date')], runs.map((x, i) => ({ cells: [i + 1, x.keys, new Date(x.at).toLocaleDateString(currentLang(), { day: 'numeric', month: 'short' })] })))
      : Object.assign(document.createElement('p'), { textContent: t('noScores') }));
  }
  panel(t('scores'), '', [[t('menu'), showMenu], [t('forget'), askForget]], body);
}
function askForget(): void {
  const forget = () => void deleteScores().then(() => { showScores(); say(t('forgotten')); }, () => { showScores(); say(t('forgetFailed')); });
  panel(t('forget'), t('forgetSure'), [[t('back'), () => showScores(), true], [t('forget'), forget]]);
}

// ---------- play ----------
const intro = () => say(
  game.mode === 'guide' ? t('guideFill') : game.mode === 'level' ? t('introLevel', { n: game.goal }) : t(game.mode === 'daily' ? 'dailyIntro' : 'introEndless', { n: RULES.dailySeconds / 60 }),
);

function play(g: Game): void {
  // Every kind of game waits in its own place.
  if (game) saveGame(game);
  flight?.end();
  game = g;
  selected = -1;
  closePanel();
  saveGame(game);
  intro();
  draw();
}
const start = (setup: Setup) => play(startGame(setup));
/** Goes back to an unfinished run or ends it for a new one. Without one, starts. */
function playEndless(): void {
  const run = game.mode === 'endless' && !game.over ? game : savedGame('endless');
  if (!run) return start(endlessSetup());
  const resume = () => { if (run === game) closePanel(); else play(run); };
  if (!run.started) return resume();
  panel(t('runOpen'), t('collected', { n: run.keys }), [
    [t('resume'), resume, true], [t('newRun'), () => { closeRun(run); void endRunOnline(run); count('endless_end'); start(endlessSetup()); }], [t('menu'), showMenu],
  ]);
}
/** Ends an endless run, with its keys counted. */
function closeRun(run: Game): void {
  run.over = true;
  addRun(run.keys);
  saveGame(run);
}

/** The first time, and from the menu: one box to finish, on a board that doesn't count. */
let afterGuide: () => void = showMenu;
function startGuide(): void {
  const before = game;
  afterGuide = before && !before.over ? () => resumeGame(before) : home;
  const guide = guideGame(levelSetup(1));
  target = guide.box;
  play(guide.game);
}
function endGuide(): void {
  count('guide_end');
  target = -1;
  document.body.classList.remove('guide-end');
  guideSeen();
  afterGuide();
}
function resumeGame(g: Game): void {
  if (g !== game) play(g);
  if (g.seconds && g.started) pause();
}

const shareAction = (text: string, primary = false): Action => [t('share'), () => void shareText(text).then((r) => {
  if (r === 'shared' || r === 'copied') count('share');
  if (r === 'copied') say(t('copied'));
  if (r === 'failed') say(t('shareFailed'));
}), primary];

/** The first digit or note of a run against the clock asks the server for its number. */
function noteStart(g: Game): void {
  if (!g.seconds || g.run) return;
  count(g.mode === 'daily' ? 'daily_start' : 'endless_start');
  void beginRun(g).then(() => { if (g === game) saveGame(g); });
}

/** The clock ran out for good, the player ended the run, or `mistake` says what the third mistake was. */
function endRun(mistake = ''): void {
  const { keys, mode, day } = game;
  const isBest = mode === 'endless' && keys > bestKeys();
  game.over = true;
  saveGame(game);
  drawStats();
  const collected = t('collected', { n: keys });
  count(mode === 'daily' ? 'daily_end' : 'endless_end');
  // When there is nothing to hand in, the table still shows how the others did.
  const table = sharedTable(endRunOnline(game).then((x) => x ?? getTable(mode === 'daily' ? 'daily' : 'endless', day)));
  if (mode === 'daily') {
    saveDaily(day, game);
    const actions: Action[] = [[t('endless'), playEndless], [t('menu'), showMenu]];
    if (keys) actions.unshift(shareAction(t('shareDaily', { day: dayText(day), n: keys }), true));
    return panel(t(mistake ? 'outOfChances' : 'dailyOver'), `${mistake ? `${mistake}. ` : ''}${collected}. ${t('dailyNext')}`, actions, table);
  }
  closeRun(game);
  const why = t(mistake ? 'outOfChances' : game.secondsLeft > 0 ? 'runOver' : 'timeUp');
  panel(isBest ? t('newBest') : why, `${isBest ? `${why}. ` : ''}${mistake ? `${mistake}. ` : ''}${collected}`, [
    [t('newGame'), () => start(endlessSetup()), true],
    ...(keys ? [shareAction(t('shareEndless', { n: keys }))] : []),
    [t('scores'), () => showScores('endless')], [t('menu'), showMenu],
  ], table);
}

/** Whole seconds of play, or null when they weren't counted from the start. */
const solveSeconds = (g: Game) => (g.elapsed < 0 ? null : Math.max(1, Math.round(g.elapsed)));

function showWin(previousBest: number | undefined): void {
  const { level, mistakes } = game;
  const seconds = solveSeconds(game);
  const s = starsFor(mistakes);
  const row = Object.assign(document.createElement('div'), { className: 'stars', textContent: starText(s) });
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', t('starsOf', { n: s }));
  const p = progress();
  const now = Date.now();
  const worldDone = level % WORLD_SIZE === 0 && !!p.finishedAt[worldOf(level)];
  const actions: Action[] = [shareAction(t(seconds === null ? 'shareLevel' : 'shareLevelTime', { n: level, s: '⭐'.repeat(s), t: clock(seconds ?? 0) })), [t('again'), () => start(levelSetup(level))], [t('menu'), showMenu]];
  if (level < LEVELS && levelOpen(level + 1, p, now, store.isPro())) {
    actions.unshift([t('nextLevel', { n: level + 1 }), () => start(levelSetup(level + 1)), true]);
  } else if (level < LEVELS) actions.unshift([t('toWorlds'), () => showWorld(worldOf(level + 1)), true]);
  const title = worldDone ? t('worldDone', { n: worldOf(level) }) : t('levelDone', { n: level });
  const lines = [mistakes ? t('mistakesN', { n: mistakes }) : t('clean')];
  if (seconds !== null) {
    lines.push(t('solveTime', { t: clock(seconds) }));
    if (previousBest) lines.push(seconds < previousBest ? t('newBestTime') : t('bestTime', { t: clock(previousBest) }));
  }
  panel(level === LEVELS && worldDone ? t('allDone') : title, lines.join(' · '), actions, row);
}

/** The key flies from the finished box to the one it opens. Meanwhile the rest of the board can be played. */
function flyKey(closed: number, opened: number): void {
  // The key is 15% of the board wide, so one board width is 666% of the key.
  const at = (b: number) => `translate(${(((b % 3) * 2 + 1) / 6) * 666 - 50}%,${((Math.floor(b / 3) * 2 + 1) / 6) * 666 - 50}%)`;
  const key = $('key').animate(
    [
      { transform: `${at(closed)} scale(.4)`, opacity: 1 },
      { transform: `${at(closed)} scale(1.3)`, opacity: 1, offset: 0.3 },
      { transform: `${at(opened)} scale(1)`, opacity: 1, offset: 0.85 },
      { transform: `${at(opened)} rotate(90deg)`, opacity: 1 },
    ],
    { duration: 800, easing: 'ease-in-out' },
  );
  const landing = setTimeout(() => flight?.end(), 820);
  flight = {
    closed, opened,
    end: () => {
      clearTimeout(landing);
      key.cancel();
      flight = null;
      $('b' + closed).classList.remove('done');
      draw();
    },
  };
}

async function show(result: PlaceResult, cell: number, digit: number): Promise<void> {
  if (result.kind === 'ignored') return;
  if (result.kind === 'wrong') {
    buzz('wrong');
    const why = t(result.clash ? 'clash' : 'unfit', { d: digit });
    say(why);
    const e = $('c' + cell);
    e.classList.remove('wrong');
    void e.offsetWidth; // restarts the shake
    e.classList.add('wrong');
    drawStats();
    saveGame(game);
    if (!game.over) return;
    // The third mistake: a moment to see it, and the run is over.
    busy = true;
    say(t('outOfChances'));
    await wait(900);
    busy = false;
    return endRun(why);
  }
  if (result.kind === 'placed') {
    say('');
    saveGame(game);
    draw();
    return;
  }
  // The state has already moved on, so the finished box is completed on screen by hand.
  const previousBest = progress().times[game.level];
  buzz(result.kind === 'won' ? 'win' : 'key');
  const box = $('b' + result.closed);
  const last = $('c' + cell);
  last.textContent = String(digit);
  box.classList.add('done');
  drawStats();
  if (result.kind === 'key') {
    saveGame(game);
    say(game.mode === 'endless' ? t('keyTime', { n: keySeconds(game.keys) }) : t('key'));
    if (selected >= 0 && game.locked.includes(boxOf(selected))) selected = -1;
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) flyKey(result.closed, result.opened);
    else box.classList.remove('done');
    if (game.mode === 'guide') {
      target = -1;
      busy = true;
      draw();
      await wait(1100);
      busy = false;
      say('');
      panel(t('guideDone'), t(inApp ? 'guideRulesLevels' : 'guideRules'), [[t('letsPlay'), endGuide, true]]);
      // Below the board, so that the board and the top row stay in sight.
      document.body.classList.add('guide-end');
      return;
    }
    return draw();
  }
  busy = true;
  saveGame(game);
  if (result.kind === 'won') {
    count('level_win');
    if (game.level % WORLD_SIZE === 0) count('world_done');
    saveProgress(winLevel(game.level, starsFor(game.mistakes), solveSeconds(game), progress(), Date.now()));
    say(t('lastKey'));
    await wait(700);
    if (!store.isPro()) await ads.afterLevel(game.level);
  } else if (game.mode === 'endless') addRun(game.keys);
  else if (game.mode === 'daily') saveDaily(game.day, game);
  if (result.kind === 'stuck') void endRunOnline(game);
  if (selected >= 0 && game.locked.includes(boxOf(selected))) selected = -1;
  box.classList.remove('done');
  busy = false;
  draw();
  if (result.kind === 'won') showWin(previousBest);
  if (result.kind === 'stuck') {
    const { mode, level } = game;
    const again: Action[] = mode === 'daily' ? [] : [[t('again'), () => start(mode === 'level' ? levelSetup(level) : endlessSetup()), true]];
    panel(t('stuck'), t('stuckWhy'), [...again, [t('menu'), showMenu]]);
  }
}

function enter(digit: number): void {
  if (blocked()) return;
  if (selected < 0) return void say(t('pickCell'));
  if (game.values[selected]) return void say(t('cellFull'));
  if (notesOn) {
    toggleNote(game, selected, digit);
    noteStart(game);
    saveGame(game);
    return draw();
  }
  const cell = selected;
  // A second key takes over from the first one's flight.
  if (BOX_CELLS[boxOf(cell)].filter((i) => !game.values[i]).length === 1) flight?.end();
  const result = place(game, cell, digit);
  noteStart(game);
  void show(result, cell, digit);
}

function hint(): void {
  if (blocked()) return;
  if (game.hints < 1) count('hints_out');
  if (game.hints < 1) return videoHelps() ? offer('hints') : void say(t('noHintsLeft'));
  flight?.end();
  const h = useHint(game);
  if (!h) return void say(t('noHint'));
  selected = h.cell;
  noteStart(game);
  void show(h.result, h.cell, h.digit);
  if (h.result.kind === 'placed') say(t('hinted', { d: h.digit }));
}

// ---------- rewarded video ----------
/** Plays a video in the panel. Pro players get the reward without one. */
async function earnReward(): Promise<boolean> {
  if (store.isPro()) return true;
  count('video_offer');
  const bar = Object.assign(document.createElement('div'), { className: 'progress' });
  const fill = bar.appendChild(document.createElement('i'));
  const left = document.createElement('p');
  const body = document.createElement('div');
  body.append(left, bar);
  bar.hidden = ads.real;
  panel(t(ads.real ? 'adLoading' : 'adDemo'), '', [], body);
  return ads.rewarded((done, seconds) => {
    fill.style.width = `${done * 100}%`;
    if (!ads.real) left.textContent = t('adLeft', { n: seconds });
  }).then((earned) => {
    if (earned) count('video_done');
    return earned;
  }).catch(() => false);
}

/** App only. Hints in any game but the daily challenge, and one extra minute in an endless run. */
function offer(reward: 'hints' | 'time'): void {
  const time = reward === 'time';
  const decline = time ? () => endRun() : closePanel;
  const take = () => void earnReward().then((earned) => {
    if (!earned) {
      decline();
      return say(t('adFailed'));
    }
    logVideo(game, reward);
    if (time) {
      game.secondsLeft = RULES.adSeconds;
      game.extraTimeUsed = true;
    } else game.hints += RULES.adHints;
    closePanel();
    saveGame(game);
    drawStats();
    say(time ? t('gotTime', { n: RULES.adSeconds }) : t('gotHints', { n: RULES.adHints }));
  });
  if (store.isPro()) return take();
  panel(t(time ? 'timeUp' : 'noHintsLeft'), t(time ? 'offerTime' : 'offerHints', { n: time ? RULES.adSeconds : RULES.adHints }), [
    [t('watch'), take, true], [t(time ? 'endGame' : 'notNow'), decline],
  ]);
}

/** Where the game opens. */
function home(): void {
  if (inApp) {
    // Back to what was being played. A board that was only looked at doesn't count.
    const last = savedGame(lastMode());
    const unfinished = last?.started ? last : savedGame('level');
    const next = nextLevel(progress(), Date.now(), store.isPro());
    if (unfinished) resumeGame(unfinished);
    else {
      start(levelSetup(next ?? 1));
      // Everything open has been won: the next world is still on its way.
      if (!next) showWorld();
    }
  } else {
    // The daily challenge opens the site. Once it is done, a run of Endless waits behind the result.
    if (dailyResults()[localDay()]) play(savedGame('endless') ?? startGame(endlessSetup()));
    showDaily();
  }
}

// ---------- input ----------
$('board').onclick = (e) => {
  const cell = (e.target as Element).closest<HTMLElement>('.cell');
  if (!cell || blocked() || game.locked.includes(boxOf(Number(cell.dataset.cell)))) return;
  // Tapping the box that the key is opening opens it at once.
  if (flight?.opened === boxOf(Number(cell.dataset.cell))) flight.end();
  selected = Number(cell.dataset.cell);
  draw();
  if (game.mode === 'guide' && !game.values[selected]) say(t('guidePick'));
};
$('pad').onclick = (e) => {
  const b = (e.target as Element).closest<HTMLElement>('button');
  if (b) enter(Number(b.dataset.digit));
};
const toggleNotes = () => { notesOn = !notesOn; draw(); };
$('notes').onclick = toggleNotes;
$('hint').onclick = hint;
const pause = () => panel(t('paused'), '', [
  [t('resume'), closePanel, true],
  ...(game.mode === 'endless' && game.started ? [[t('endRun'), () => endRun()] as Action] : []),
  [t('menu'), showMenu],
]);
$('pause').onclick = () => {
  if (blocked()) return;
  if (game.mode === 'guide') endGuide();
  else pause();
};
// An open panel has its own way out, and must not be skipped (the video, the end of a run).
$('menu').onclick = () => { if (!busy && !panelOpen() && game.mode !== 'guide') showMenu(); };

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
  if (blocked() || document.hidden || game.mode === 'guide') return;
  if (!game.seconds) {
    // No pressure while playing: the time only shows once the level is won. It counts from the first cell picked.
    if (game.elapsed > 0 || (game.elapsed === 0 && selected >= 0)) game.elapsed += passed;
    return;
  }
  if (!game.started) return;
  if (game.elapsed >= 0) game.elapsed += passed;
  game.secondsLeft -= passed;
  drawStats();
  if (game.secondsLeft > 0) return;
  if (videoHelps() && !game.extraTimeUsed) offer('time');
  else endRun();
}, 200);
addEventListener('visibilitychange', () => { 
  if (!document.hidden) return closeOldDaily();
  saveGame(game);
  sendCounts(inApp ? 'app' : 'site');
});

// ---------- start ----------
initLang();
closeOldDaily();
moveOldLevel();
const visit = noteVisit(localDay());
if (visit) count('open');
if (visit === 'first') count('first_open');
if (visit === 'nextDay') count('back_next_day');
if (visit === 'afterWeek') count('back_after_week');
void sendPending();
if (needsGuide()) startGuide();
else home();
