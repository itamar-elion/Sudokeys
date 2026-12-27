import '@fontsource-variable/rubik';
import './style.css';
import { demoAds } from './ads';
import { beginRun, count, deleteScores, endRunOnline, getTable, sendCounts, sendPending, type Table } from './api';
import { duelQuery, readDuel, type Duel } from './duel';
import { pickEdition } from './edition';
import { BOXES, BOX_CELLS, CELLS, PEERS, boxOf } from './engine';
import { RULES, chancesLeft, runFrom, guideGame, keySeconds, logVideo, place, starsFor, startGame, toggleNote, useHint, type Game, type PlaceResult, type Setup } from './game';
import { currentLang, initLang, setLang, t } from './i18n';
import { LEVELS, WORLDS, WORLD_SIZE, dailySetup, firstLevel, levelLocks, levelSetup, localDay, worldOf } from './levels';
import { levelOpen, nextLevel, winLevel, worldState } from './progress';
import { nickname } from './nickname';
import { buzz, hasAdChoices, inPhoneApp, openAdChoices, phoneAds, askReview, tellScheme } from './native';
import { noStore, type Plan } from './purchases';
import { shareText } from './share';
import { BOARDS, LOOKS, digitHtml, digitText, isOpen, kindOf, openedBy, rankFor, type BoardLook, type Digits, type Kind, type Look } from './skins';
import { setSound, sound } from './sound';
import { XP, comboDrop, comboKey, comboSeconds, comboTick, gameXp, newCombo, rankOf } from './xp';
import { addRun, bestKeys, collection, dailyResults, daysPlayed, mayAskReview, guideSeen, lastMode, moveOldLevel, needsGuide, noteVisit, progress, saveCollection, saveDaily, saveGame, saveProgress, saveSound, savedGame, soundOn, topRuns } from './storage';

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
/** A skin that is still locked, tried for one game. */
let trial: Look | null = null;
/** Set once this run has passed the record. */
let recordSaid = false;
const worn = (kind: Kind): Look => (trial && kindOf(trial) === kind ? trial : collection()[kind]);
const skin = () => (inApp ? worn('digits') : 'classic') as Digits;
const boardLook = () => (inApp ? worn('board') : 'plain') as BoardLook;
const comboOf = (g: Game) => (g.combo ??= newCombo());
const panelOpen = () => !$('panel').hidden;
/** Whether a video can give more hints or time in this game. */
const videoHelps = () => inApp && game.mode !== 'daily';
const blocked = () => busy || panelOpen() || game.over;

// ---------- board ----------
const LOCK = `<div class="door"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M41 48v-8a9 9 0 0 1 18 0v8" fill="none" stroke="currentColor" stroke-width="5"/><rect x="35" y="47" width="30" height="24" rx="5" fill="currentColor"/><circle cx="50" cy="59" r="3.5" fill="var(--lock)"/></svg></div>`;
$('board').innerHTML = BOX_CELLS.map(
  (cells, b) => `<div class="box" id="b${b}">${cells.map((i) => `<button class="cell" id="c${i}" data-cell="${i}"></button>`).join('')}${LOCK}</div>`,
).join('');
const face = (d: number, s = skin()) => digitHtml(d, s, currentLang());
/** Puts the skin in use on the board and the digit keys. */
function dress(): void {
  const s = skin();
  $('board').className = $('pad').className = `skin-${s}`;
  for (const b of BOARDS) document.body.classList.toggle(`board-${b}`, b === boardLook());
  tellScheme(getComputedStyle(document.body).colorScheme);
  $('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button class="d${d}" data-digit="${d}" aria-label="${d}">${face(d, s)}</button>`).join('');
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const say = (text: string) => ($('msg').textContent = text);

function drawStats(): void {
  const seconds = Math.max(0, Math.ceil(game.secondsLeft));
  const timed = game.seconds > 0;
  $('v1').textContent = timed ? clock(seconds) : String(game.level);
  $('l1').textContent = t(timed ? 'time' : 'level');
  $('stat1').classList.toggle('low', timed && seconds < 30);
  $('v2').textContent = game.locks ? `${game.locks.length - game.locked.length}/${game.locks.length}` : game.mode === 'endless' ? `${game.keys}/${chase()}` : String(game.keys);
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

/** The next number of keys worth reaching in Endless: breaking the record, or a round number. */
const chase = () => {
  if (game.duel && game.keys <= game.duel) return game.duel + 1;
  const best = bestKeys();
  if (best >= 3 && game.keys <= best) return best + 1;
  return [3, 5, 10, 15, 20].find((n) => n > game.keys) ?? (Math.floor(game.keys / 10) + 1) * 10;
};

/** The combo's multiplier, the time left to keep it, and the XP so far. */
function drawCombo(): void {
  $('combo').hidden = !inApp;
  if (!inApp) return;
  const c = comboOf(game);
  $('combo').className = game.mode === 'guide' || !c.step ? 'idle' : `step${c.step}`;
  $('combo').querySelector('b')!.textContent = `+${XP.combo[Math.max(0, c.step - 1)]}`;
  $('combo').querySelector('i')!.style.width = `${(c.left / comboSeconds(game)) * 100}%`;
  $('combo').querySelector('span')!.textContent = `${Math.round(c.xp)} XP`;
}

function draw(): void {
  drawStats();
  drawCombo();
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
    if (d) e.classList.add(`d${d}`);
    if (game.mine.includes(i)) e.classList.add('mine');
    if (!locked) {
      if (i === selected) e.classList.add('selected');
      else if (digit && d === digit) e.classList.add('same');
      else if (selected >= 0 && PEERS[selected].includes(i)) e.classList.add('peer');
    }
    e.setAttribute('aria-label', locked ? t('locked') : t('cell', { r: Math.floor(i / 9) + 1, c: (i % 9) + 1, v: d || t('empty') }));
    if (d || !notes?.length) e.innerHTML = d ? face(d) : '';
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
    ...(offersPro() ? [[t('pro'), showPro] as Action] : []),
    ...(inApp ? [[toOpen() ? t('shopMenu', { n: toOpen() }) : t('shop'), openLock] as Action] : []),
    [t('howTo'), startGuide], [t('language'), () => { setLang(currentLang() === 'he' ? 'en' : 'he'); dress(); intro(); draw(); showMenu(); }],
  ];
  if (!game.over) actions.push([t('resume'), closePanel]);
  panel('Sudokeys', t('about'), actions);
  const foot = Object.assign(document.createElement('p'), { className: 'quiet', textContent: inApp ? '' : `${t('appComing')} ` });
  foot.append(Object.assign(document.createElement('a'), { textContent: t('privacy'), href: `${import.meta.env.VITE_API ?? ''}/privacy?lang=${currentLang()}` }));
  if (inApp) {
    const b = Object.assign(document.createElement('button'), { className: 'link', textContent: t(soundOn() ? 'soundOn' : 'soundOff') });
    b.onclick = () => { saveSound(!soundOn()); setSound(soundOn()); b.textContent = t(soundOn() ? 'soundOn' : 'soundOff'); sound('key'); };
    foot.append(' · ', b);
  }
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
      b.setAttribute('aria-label', t('levelLabel', { n, k: levelLocks(n) }));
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
    if (offersPro()) actions.splice(-1, 0, [t('pro'), showPro]);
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

/** Pro is not mentioned anywhere until it can really be bought. */
const offersPro = () => inApp && store.available;

function showPro(): void {
  count('pro_open');
  if (store.isPro()) return panel(t('proOn'), t('proAbout'), [[t('menu'), showMenu]]);
  const buy = (plan: Plan) => () => void store.buy(plan).then((ok) => { showPro(); if (!ok) say(t('buyFailed')); });
  const actions: Action[] = [[t('monthly'), buy('monthly')], [t('yearly'), buy('yearly'), true]];
  actions.push([t('restore'), () => void store.restore().then(showPro)], [t('menu'), showMenu]);
  const about = Object.assign(document.createElement('p'), { textContent: t('proTrial') });
  panel(t('pro'), t('proAbout'), actions, about);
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
  game.mode === 'guide' ? t('guideFill') : game.duel ? t('duelIntro', { n: game.duel }) : game.mode === 'level' ? t(game.locks?.length === 1 ? 'introLevel1' : 'introLevel', { n: game.locks?.length ?? 0 }) : t(game.mode === 'daily' ? 'dailyIntro' : 'introEndless', { n: RULES.dailySeconds / 60 }),
);

function play(g: Game): void {
  // Every kind of game waits in its own place.
  if (game) saveGame(game);
  flight?.end();
  game = g;
  recordSaid = game.keys > bestKeys();
  selected = -1;
  closePanel();
  saveGame(game);
  intro();
  draw();
}
const start = (setup: Setup) => {
  if (trial) { trial = null; dress(); }
  play(startGame(setup));
};
/** Goes back to an unfinished run or ends it for a new one. Without one, starts. */
const freshRun = () => runFrom(Math.floor(Math.random() * 2 ** 31));
function playEndless(): void {
  const run = game.mode === 'endless' && !game.over ? game : savedGame('endless');
  if (!run) return start(freshRun());
  const resume = () => { if (run === game) closePanel(); else play(run); };
  if (!run.started) return resume();
  panel(t('runOpen'), t('collected', { n: run.keys }), [
    [t('resume'), resume, true], [t('newRun'), () => { award(run); closeRun(run); void endRunOnline(run); count('endless_end'); start(freshRun()); }], [t('menu'), showMenu],
  ]);
}
/** A friend's link: the same start, and their keys to beat. It never ends a run that is under way without asking. */
function offerDuel(duel: Duel): void {
  const run = savedGame('endless');
  panel(t('duelTitle'), t('duelAbout', { n: duel.keys }), [
    [t('duelPlay'), () => {
      if (run?.started) { award(run); closeRun(run); void endRunOnline(run); }
      play({ ...startGame(runFrom(duel.seed)), duel: duel.keys });
    }, true],
    [t('menu'), showMenu],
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
  const guide = guideGame(inApp ? levelSetup(1) : dailySetup(localDay()));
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

const shareAction = (text: string, primary = false, label = t('share'), query = '', then = () => {}): Action => [label, () => void shareText(text, query).then((r) => {
  if (r === 'shared' || r === 'copied') count('share');
  if (r === 'copied') say(t('copied'));
  if (r === 'shared' || r === 'copied') then();
  if (r === 'failed') say(t('shareFailed'));
}), primary];

/** A challenge to a friend from this run's start. The first of the day gives XP too. */
function duelAction(g: Game): Action {
  const gift = inApp && collection().shared !== localDay();
  return shareAction(t('duelShare', { n: g.keys }), false, gift ? t('duelSendXp', { n: XP.challenge }) : t('duelSend'), duelQuery({ seed: g.seed, keys: g.keys }), () => {
    const c = collection();
    if (!inApp || c.shared === localDay()) return;
    saveCollection({ ...c, xp: c.xp + XP.challenge, shared: localDay() });
    say(t('gained', { n: XP.challenge }));
  });
}
/**
 * Asks for a rating right after a good moment, and only of someone who keeps coming back: from the third day of play,
 * and not again for four months.
 */
function maybeAskReview(): void {
  if (inPhoneApp && daysPlayed() >= 3 && mayAskReview(Date.now())) setTimeout(askReview, 1800);
}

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
  const best = bestKeys();
  const { duel } = game;
  if (isBest && keys >= 5) maybeAskReview();
  const xp = award(game);
  const body = document.createElement('div');
  if (xp) body.append(xpBlock(xp, isBest || mode !== 'endless' || best - keys > 3 || !keys ? '' : t(best - keys ? 'nearRecord' : 'nearRecord1', { n: best - keys + 1 })));
  body.append(table);
  if (mode === 'daily') {
    saveDaily(day, game);
    const actions: Action[] = [[t('endless'), playEndless], [t('menu'), showMenu]];
    if (keys) actions.unshift(shareAction(t('shareDaily', { day: dayText(day), n: keys }), true));
    return panel(t(mistake ? 'outOfChances' : 'dailyOver'), `${mistake ? `${mistake}. ` : ''}${collected}. ${t('dailyNext')}`, withLock(actions), body);
  }
  closeRun(game);
  const why = t(mistake ? 'outOfChances' : game.secondsLeft > 0 ? 'runOver' : 'timeUp');
  const against = duel ? `. ${t(keys > duel ? 'duelWon' : keys === duel ? 'duelEven' : 'duelLost', { n: duel })}` : '';
  panel(isBest ? t('newBest') : why, `${isBest ? `${why}. ` : ''}${mistake ? `${mistake}. ` : ''}${collected}${against}`, withLock([
    [t('newGame'), () => start(freshRun()), true],
    ...(keys ? [duelAction(game)] : []),
    [t('scores'), () => showScores('endless')], [t('menu'), showMenu],
  ]), body);
}

// ---------- XP and skins ----------
/** How many locks a new rank has opened that the player hasn't seen yet. */
const toOpen = () => {
  const c = collection();
  let n = 0;
  for (let r = c.seen + 1; r <= rankOf(c.xp).rank && openedBy(r); r++) n++;
  return n;
};
interface Award { got: number; before: number; combo: number; comboBest: boolean; again: boolean }
/** Counts a finished game's XP, once. */
function award(g: Game, again = false): Award | null {
  if (!inApp || !g.combo) return null;
  const { best } = g.combo;
  const got = gameXp(g, g.combo, again);
  g.combo = undefined;
  if (!got) return null;
  const c = collection();
  saveCollection({ ...c, xp: c.xp + got, bestCombo: Math.max(c.bestCombo, best) });
  return { got, before: c.xp, combo: best, comboBest: best > c.bestCombo && best > 2, again };
}
const SMALL_LOCK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="3.5" y="8.5" width="13" height="9.5" rx="2.5" fill="currentColor"/></svg>';
const GOLD_KEY = $('key').outerHTML.replace('id="key"', 'class="gold"');
/** What the game was worth, and the way to the next rank. */
function xpBlock(a: Award, near: string): HTMLElement {
  const add = (tag: string, className: string, text: string) => box.appendChild(Object.assign(document.createElement(tag), { className, textContent: text }));
  const box = Object.assign(document.createElement('div'), { className: 'xp' });
  const now = rankOf(a.before + a.got);
  const was = rankOf(a.before);
  const up = now.rank > was.rank;
  if (near || a.comboBest) add('p', 'near', near || t('comboRecord', { n: a.combo }));
  add('b', 'gained', t('gained', { n: a.got })).dir = 'ltr';
  const why = [
    a.combo > 1 && !a.comboBest ? t('timesCombo', { n: a.combo }) : '',
    game.mistakes ? (game.mistakes === 1 ? t('careful1') : '') : t('careful'),
    game.mode === 'daily' ? t('forDaily', { n: XP.daily }) : '', a.again ? t('wonBefore') : '',
  ].filter(Boolean).join(' · ');
  if (why) add('p', 'quiet', why);
  const row = add('div', 'fill', '');
  row.innerHTML = `${GOLD_KEY}<div class="progress"><i></i></div>`;
  const bar = row.querySelector('i')!;
  bar.style.width = `${(was.have / was.need) * 100}%`;
  setTimeout(() => { bar.style.width = up ? '100%' : `${(now.have / now.need) * 100}%`; }, 150);
  if (up) setTimeout(() => { row.classList.add('made'); sound('open'); }, 900);
  add('p', up ? 'near' : '', up ? t('rankUp', { n: now.rank }) : t('toRank', { n: now.need - now.have, r: now.rank + 1 }));
  return box;
}
/** A new skin comes before anything else. */
const withLock = (actions: Action[]): Action[] =>
  toOpen() ? [[t('openLock'), openLock, true], ...actions.map(([label, run]): Action => [label, run])] : actions;

/** A few cells in a look, over whatever the other kind is now. */
const sample = (look: Look, digits: number[]) => {
  const s = kindOf(look) === 'digits' ? (look as Digits) : skin();
  return { className: `${kindOf(look) === 'board' ? `board-${look} ` : ''}skin-${s}`, html: digits.map((d, k) => `<span class="cell d${d}${k % 3 === 1 ? ' mine' : ''}">${face(d, s)}</span>`).join('') };
};

/** The shop, where XP is the only money: the looks that the player's rank has opened, and those still ahead. */
function showShop(kind: Kind = 'digits'): void {
  const c = collection();
  const { rank, have, need } = rankOf(c.xp);
  const next = openedBy(rank + 1);
  const body = document.createElement('div');
  body.innerHTML = `<div class="rank">${GOLD_KEY}<b></b><span></span><div class="progress"><i style="width:${(have / need) * 100}%"></i></div></div>`;
  body.querySelector('b')!.textContent = t('rank', { n: rank });
  body.querySelector('span')!.textContent = next ? t('toLook', { n: need - have, look: t(`look_${next}`) }) : t('toRank', { n: need - have, r: rank + 1 });
  const tabs = body.appendChild(Object.assign(document.createElement('div'), { className: 'tabs' }));
  for (const k of ['digits', 'board'] as const) {
    const b = tabs.appendChild(Object.assign(document.createElement('button'), { textContent: `${t(`kind_${k}`)} ${LOOKS[k].filter((l) => isOpen(c, l) && rankFor(l) <= c.seen).length}/${LOOKS[k].length}` }));
    b.setAttribute('aria-pressed', String(k === kind));
    b.onclick = () => showShop(k);
  }
  const grid = body.appendChild(Object.assign(document.createElement('div'), { className: 'shelf' }));
  for (const look of LOOKS[kind]) {
    const open = isOpen(c, look) && rankFor(look) <= c.seen;
    const using = look === c[kind];
    const { className, html } = sample(look, [1, 5, 8]);
    const b = grid.appendChild(Object.assign(document.createElement('button'), {
      id: `look-${look}`,
      className: `tile${open ? ' open' : ''}${using ? ' using' : ''}`,
      innerHTML: `<span class="sample ${className}">${html}</span><b></b><small></small>${LOCK}`,
    }));
    const locked = t('rank', { n: rankFor(look) });
    b.querySelector('b')!.textContent = t(`look_${look}`);
    b.querySelector('small')!.textContent = using ? t('useSkin') : open ? t('putOn') : locked;
    if (!open) b.querySelector('small')!.insertAdjacentHTML('afterbegin', SMALL_LOCK);
    b.setAttribute('aria-label', `${t(`look_${look}`)}. ${using ? t('useSkin') : open ? '' : `${t('locked')}, ${locked}`}`);
    b.onclick = () => {
      if (!open) return offerSkin(look);
      wear(look);
      showShop(kind);
    };
  }
  const go: Action = game.over ? [t('newGame'), anotherGame, true] : [t('resume'), closePanel, true];
  panel(t('shop'), '', withLock([go, [t('menu'), showMenu]]), body);
  $('panel').classList.add('shop');
}
function wear(look: Look): void {
  trial = null;
  saveCollection({ ...collection(), [kindOf(look)]: look });
  dress();
  draw();
}
/** The key turns in the lock that the next unseen rank opened, and what was behind it is put on. */
function openLock(): void {
  const c = collection();
  const look = toOpen() ? openedBy(c.seen + 1) : undefined;
  if (!look) return showShop();
  showShop(kindOf(look));
  const tile = $(`look-${look}`);
  tile.insertAdjacentHTML('beforeend', GOLD_KEY);
  tile.classList.add('opening');
  $('panel').inert = true;
  sound('open');
  buzz('win');
  setTimeout(() => {
    $('panel').inert = false;
    saveCollection({ ...collection(), seen: rankFor(look) });
    wear(look);
    showShop(kindOf(look));
  }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1500);
}
/** The next level after a level, and another run after a run. */
const anotherGame = () => (game.mode === 'level' ? home() : playEndless());
function offerSkin(look: Look): void {
  const { className, html } = sample(look, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const body = Object.assign(document.createElement('div'), { className: `trial ${className}`, innerHTML: html });
  panel(t(`look_${look}`), t('skinLocked', { n: rankFor(look) }), [[t('trySkin'), () => {
    if (game.over) anotherGame();
    trial = look;
    dress();
    closePanel();
    draw();
    say(t('tryOn'));
  }, true], [t('back'), () => showShop(kindOf(look))]], body);
}

/** Whole seconds of play, or null when they weren't counted from the start. */
const solveSeconds = (g: Game) => (g.elapsed < 0 ? null : Math.max(1, Math.round(g.elapsed)));

function showWin(previousBest: number | undefined, xp: Award | null): void {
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
  if (worldDone && previousBest === undefined) maybeAskReview();
  const title = worldDone ? t('worldDone', { n: worldOf(level) }) : t('levelDone', { n: level });
  const lines = [mistakes ? t('mistakesN', { n: mistakes }) : t('clean')];
  if (seconds !== null) {
    lines.push(t('solveTime', { t: clock(seconds) }));
    if (previousBest) lines.push(seconds < previousBest ? t('newBestTime') : t('bestTime', { t: clock(previousBest) }));
  }
  const body = document.createElement('div');
  body.append(row);
  if (xp) body.append(xpBlock(xp, ''));
  panel(level === LEVELS && worldDone ? t('allDone') : title, lines.join(' · '), withLock(actions), body);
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

/** The combo after a finished box: the XP jumps out of it. */
function scoreKey(closed: number, hinted: boolean): void {
  if (!inApp || game.mode === 'guide') return;
  const c = comboOf(game);
  const got = comboKey(c, comboSeconds(game), hinted);
  const pop = $('pop');
  pop.textContent = `+${got} XP`;
  pop.className = `step${c.step}`;
  pop.style.left = `${(((closed % 3) * 2 + 1) / 6) * 100}%`;
  pop.style.top = `${((Math.floor(closed / 3) * 2 + 1) / 6) * 100}%`;
  pop.animate([{ opacity: 0, transform: 'translate(-50%,-90%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-150%) scale(1.15)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,-160%)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-220%)' }], { duration: 1100, easing: 'ease-out' });
  sound('key', c.step);
}

async function show(result: PlaceResult, cell: number, digit: number, hinted = false): Promise<void> {
  if (result.kind === 'ignored') return;
  if (result.kind === 'wrong') {
    buzz('wrong');
    sound('wrong');
    if (game.combo) comboDrop(game.combo, comboSeconds(game));
    drawCombo();
    const why = t(result.clash ? 'clash' : 'unfit', { d: digitText(digit, skin(), currentLang()) });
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
  if (result.kind === 'early') {
    sound('digit');
    say(t('early'));
    return saveGame(game);
  }
  if (result.kind === 'placed') {
    say(result.free ? t('free') : '');
    sound('digit');
    saveGame(game);
    draw();
    return;
  }
  if (result.kind === 'box') {
    scoreKey(result.closed, hinted);
    buzz('key');
    saveGame(game);
    say(t('boxDone'));
    draw();
    const box = $('b' + result.closed);
    box.classList.add('done');
    setTimeout(() => box.classList.remove('done'), 700);
    return;
  }
  // The state has already moved on, so the finished box is completed on screen by hand.
  const previousBest = progress().times[game.level];
  scoreKey(result.closed, hinted);
  buzz(result.kind === 'won' || (game.combo?.step ?? 0) > 3 ? 'win' : 'key');
  const box = $('b' + result.closed);
  const last = $('c' + cell);
  last.innerHTML = face(digit);
  last.classList.add(`d${digit}`);
  box.classList.add('done');
  drawStats();
  if (result.kind === 'key') {
    saveGame(game);
    say(game.mode === 'endless' ? t('keyTime', { n: keySeconds(game.keys) }) : game.locks && !game.locked.length ? t('allUnlocked') : t('key'));
    const best = bestKeys();
    if (game.mode === 'endless' && best >= 3) {
      if (game.keys > best && !recordSaid) {
        recordSaid = true;
        say(t('record'));
        $('board').animate([{ boxShadow: '0 0 0 0 #ffb400' }, { boxShadow: '0 0 0 10px #ffb40099' }, { boxShadow: '0 0 0 22px #ffb40000' }], { duration: 900 });
        sound('win');
      } else if (game.keys <= best && best + 1 - game.keys < 3) say(t('toRecord', { n: best + 1 - game.keys }));
    }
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
  count('level_win');
  if (game.level % WORLD_SIZE === 0) count('world_done');
  const again = !!progress().stars[game.level];
  const xp = award(game, again);
  sound('win');
  saveProgress(winLevel(game.level, starsFor(game.mistakes), solveSeconds(game), progress(), Date.now()));
  say(t('boardDone'));
  await wait(700);
  if (!store.isPro()) await ads.afterLevel(game.level);
  if (selected >= 0 && game.locked.includes(boxOf(selected))) selected = -1;
  box.classList.remove('done');
  busy = false;
  draw();
  showWin(previousBest, xp);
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
  void show(h.result, h.cell, h.digit, true);
  if (h.result.kind === 'placed') say(t('hinted', { d: digitText(h.digit, skin(), currentLang()) }));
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
    if (dailyResults()[localDay()]) play(savedGame('endless') ?? startGame(freshRun()));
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
  // The time to keep a combo runs from the moment of the key, whether or not a cell is picked.
  if (game.combo) {
    if (comboTick(game.combo, passed, comboSeconds(game))) say(t('comboDown'));
    drawCombo();
  }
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
setSound(inApp && soundOn());
dress();
closeOldDaily();
moveOldLevel();
const visit = noteVisit(localDay());
if (visit) count('open');
if (visit === 'first') count('first_open');
if (visit === 'nextDay') count('back_next_day');
if (visit === 'afterWeek') count('back_after_week');
void sendPending();
const duel = readDuel(location.search);
if (needsGuide()) startGuide();
else home();
if (duel) {
  // The link has done its work: loading the page again goes back to the game.
  history.replaceState(null, '', location.pathname + (inApp && !inPhoneApp ? '?edition=app' : ''));
  if (needsGuide()) afterGuide = () => { home(); offerDuel(duel); };
  else offerDuel(duel);
}
