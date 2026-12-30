import '@fontsource-variable/rubik';
import './style.css';
import './sets.css';
import { demoAds, type VideoEnd } from './ads';
import { lockSvg, sceneSvg } from './art';
import { beginRun, count, deleteScores, endRunOnline, getTable, sendCounts, sendPending, type Table } from './api';
import { duelQuery, readDuel, type Duel } from './duel';
import { pickEdition } from './edition';
import { BOXES, BOX_CELLS, CELLS, PEERS, boxOf } from './engine';
import { RULES, chancesLeft, freeHints, runFrom, guideGame, keySeconds, logVideo, place, starsFor, startGame, toggleNote, useHint, type Game, type PlaceResult, type Setup } from './game';
import { currentLang, initLang, setLang, t } from './i18n';
import { LEVELS, WORLDS, WORLD_SIZE, dailySetup, firstLevel, levelLocks, levelSetup, localDay, worldOf } from './levels';
import { levelOpen, nextLevel, winLevel, worldState } from './progress';
import { nickname } from './nickname';
import { buzz, hasAdChoices, inPhoneApp, openAdChoices, phoneAds, askReview, cancelReminder, onBack, phoneStore, remindAt, tellScheme } from './native';
import { NO_ADS, PRODUCTS, PRO_KEYS, PRO_MONTH, PRO_YEAR, devStore, hasNoAds, isPro, noStore, offered, setProduct, weeklyKeys, type Outcome } from './purchases';
import { shareText } from './share';
import { OFFERS, PARTS, SETS, buy, canTry, canWear, daysLeft, digitText, forSale, goal, inSeason, isSpecial, loot, missing, news, owns, partPrice, setPrice, tryOut, type Loot, type Part, type SetId } from './sets';
import { setSound, sound, wakeSound } from './sound';
import { XP, comboDrop, comboKey, comboSeconds, comboTick, gameXp, newCombo, rankOf } from './xp';
import { addRun, bestKeys, collection, dailyResults, daysPlayed, mayAskReview, mayShowAd, guideSeen, moveOldLevel, needsGuide, noteVisit, owned, progress, saveCollection, saveDaily, saveGame, saveOwned, saveProgress, saveSound, savedGame, soundOn, topRuns } from './storage';

const $ = (id: string) => document.getElementById(id)!;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The app has levels, videos and the shop. The site has none of them. */
const inApp = pickEdition(import.meta.env.VITE_EDITION, location.search) === 'app';
const ads = inPhoneApp ? phoneAds : demoAds;
document.body.classList.toggle('phone', inPhoneApp);
const store = !inApp ? noStore : inPhoneApp ? phoneStore : import.meta.env.DEV ? devStore() : noStore;
const noAds = () => hasNoAds(owned());

let game: Game; // set once the page starts, at the bottom of this file
let selected = -1;
let notesOn = false;
/** The last moments of a won level. */
let busy = false;
/** While a key flies, the box it came from and the one it opens stay as they were. The rest can be played. */
let flight: { closed: number; opened: number; end: () => void } | null = null;
/** The box that the first-time guide points at. */
let target = -1;
/** A set that isn't the player's yet, tried for one move. */
let trial: SetId | null = null;
/** Where the player is. The menu and the shop are places of their own, away from the board. */
let at: 'lobby' | 'shop' | 'play' = 'lobby';
/** Set once this run has passed the record. */
let recordSaid = false;
const worn = (part: Part): SetId => (inApp ? trial ?? collection().on[part] : 'classic');
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const comboOf = (g: Game) => (g.combo ??= newCombo());
const panelOpen = () => !$('veil').hidden;
/** Whether a video can give more hints or time in this game. */
const videoHelps = () => inApp && game.mode !== 'daily';
const blocked = () => at !== 'play' || busy || closing || panelOpen() || game.over;

// ---------- places ----------
const COIN = '<svg class="coin" viewBox="0 0 60 60" aria-hidden="true"><path d="M22 6a16 16 0 1 0 5 31l5 5h6v6h6v6h11V43L37 26A16 16 0 0 0 22 6Zm-4 9a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" fill="#ffb400" stroke="#2b1a00" stroke-width="3" fill-rule="evenodd"/></svg>';
function goTo(place: typeof at): void {
  at = place;
  for (const id of ['lobby', 'shop', 'play'] as const) $(id).hidden = id !== place;
  clearInterval(showcase);
  if (place !== 'play') {
    trial = null;
    addProKeys();
  }
  dress();
  if (place === 'lobby') drawLobby();
  if (place === 'shop') openShop();
}
/** The door of the lock in use closes over the screen, and opens on the next place. */
let closing = false;
function through(then: () => void): void {
  if (closing) return;
  closePanel();
  const gate = $('gate');
  if (still()) return then();
  closing = true;
  gate.className = 'closing';
  gate.innerHTML = lockSvg(worn('lock'), 'on shut');
  gate.hidden = false;
  sound('shut');
  setTimeout(() => {
    then();
    const next = worn('lock');
    gate.innerHTML = lockSvg(next);
    setTimeout(() => {
      gate.className = '';
      closing = false;
      gate.firstElementChild!.classList.add('on');
      sound(`open-${next}`, 1, 0.6);
      setTimeout(() => { if (!closing) { gate.hidden = true; gate.replaceChildren(); } }, 1700);
    }, 140);
  }, 480);
}
const toLobby = () => (at === 'play' ? through(() => goTo('lobby')) : closePanel());
/** The way out of a panel: to the menu, or just back to it. */
const out = (): Action => [t(at === 'play' ? 'menu' : 'back'), toLobby];

// ---------- board ----------
$('board').innerHTML = `<div>${BOX_CELLS.map(
  (cells, b) => `<div class="box" id="b${b}">${cells.map((i) => `<button class="cell" id="c${i}" data-cell="${i}"></button>`).join('')}</div>`,
).join('')}</div>`;
const DARK_SKIES: SetId[] = ['classic', 'pirates', 'sea', 'ice', 'space', 'magic'];
/** Puts the sets in use on everything. */
function dress(): void {
  const digits = worn('digits');
  for (const set of SETS) document.body.classList.toggle(`board-${set}`, set === worn('board'));
  $('board').className = `digits-${digits}`;
  $('pad').className = `pad digits-${digits}`;
  // On the menu the clock of the phone is over the sky of the scene.
  tellScheme(at === 'lobby' ? (DARK_SKIES.includes(worn('board')) ? 'dark' : 'light') : getComputedStyle(document.body).colorScheme);
  $('pad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-digit="${d}" aria-label="${d}">${digitText(d, digits)}</button>`).join('');
  for (const b of BOXES) {
    $('b' + b).querySelector('.lk')?.remove();
    $('b' + b).insertAdjacentHTML('beforeend', lockSvg(worn('lock')));
  }
  doors.clear();
}
/** Which boxes are seen open. A box that isn't here yet takes its place without a show. */
const doors = new Map<number, boolean>();
function setDoor(b: number, open: boolean): void {
  const was = doors.get(b);
  if (was === open) return;
  doors.set(b, open);
  const lock = $('b' + b).querySelector('.lk')!;
  lock.classList.remove('on', 'shut', 'gone');
  if (was === undefined || still()) return void lock.classList.toggle('gone', open);
  void lock.getBoundingClientRect(); // starts the drawing over
  if (!open) return lock.classList.add('on', 'shut');
  lock.classList.add('on');
  sound(`open-${worn('lock')}`, 1, 0.8);
  setTimeout(() => { if (doors.get(b)) lock.classList.add('gone'); }, 1700);
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let toastTimer = 0;
/** Over the board, or for a moment at the bottom of any other place. */
function say(text: string): void {
  if (at === 'play') return void ($('msg').textContent = text);
  $('toast').textContent = text;
  $('toast').hidden = !text;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { $('toast').hidden = true; }, 3000);
}
const PAUSE = '<svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1h5v18H2zM11 1h5v18h-5z" fill="currentColor"/></svg>';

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
  if (game.mode === 'guide') $('pause').textContent = t('skip');
  else $('pause').innerHTML = PAUSE;
  $('pause').setAttribute('aria-label', t(game.mode === 'guide' ? 'skip' : 'pause'));
  document.body.classList.toggle('guide', game.mode === 'guide');
  // The guide shows the top row of the game that comes after it, so that it is already familiar.
  if (game.mode === 'guide' && !inApp) {
    $('v1').textContent = clock(RULES.dailySeconds);
    $('l1').textContent = t('time');
    $('v3').textContent = '●'.repeat(RULES.chances);
    $('v3').setAttribute('aria-label', t('chancesLeft', { n: RULES.chances }));
    $('l3').textContent = t('chances');
  } else if (game.mode === 'guide') $('v1').textContent = '1';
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
    if (!inFlight(b)) setDoor(b, !game.locked.includes(b));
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
    if (d || !notes?.length) e.textContent = d ? digitText(d, worn('digits')) : '';
    else e.innerHTML = `<small>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((x) => `<span>${notes.includes(x) ? x : ''}</span>`).join('')}</small>`;
  }
  $('notes').setAttribute('aria-pressed', String(notesOn));
}

// ---------- panels ----------
type Action = [label: string, run: () => void, primary?: boolean];
function panel(title: string, text: string, actions: Action[], body?: Node, set?: SetId): void {
  const p = $('panel');
  const h = document.createElement('h2');
  h.textContent = title;
  const about = document.createElement('p');
  about.textContent = text;
  about.hidden = !text;
  p.className = `panel${set ? ` board-${set}` : ''}`;
  p.replaceChildren(h, about, ...(body ? [body] : []));
  // The main thing to do has a line of its own, and the others go in pairs.
  const others = actions.filter(([, , primary]) => !primary).length;
  let k = 0;
  for (const [label, run, primary] of actions) {
    const b = document.createElement('button');
    b.textContent = label;
    if (primary) b.className = 'primary';
    else if (others - k++ > 1 || others % 2 === 0) b.className = 'half';
    b.onclick = run;
    p.append(b);
  }
  $('veil').hidden = false;
  p.scrollTop = 0;
  p.focus({ preventScroll: true });
}
const closePanel = (): void => { $('veil').hidden = true; };
const starText = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

const ICONS = {
  daily: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5"/>',
  endless: '<path d="M7 8c-6 0-6 8 0 8 5 0 5-8 10-8s6 8 0 8c-5 0-5-8-10-8Z"/>',
  shop: '<path d="M4 11v9h16v-9M2 10l3-6h14l3 6c0 3-4 3-5 0-1 3-4 3-5 0-1 3-4 3-5 0-1 3-5 3-5 0Z"/>',
  scores: '<path d="M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v5M8 21h8"/>',
};
const make = (tag: string, className: string, html = '') => Object.assign(document.createElement(tag), { className, innerHTML: html });

/** The menu: a place in the style of the board, with the door to the next game in the middle. */
function drawLobby(): void {
  const lobby = $('lobby');
  const c = collection();
  lobby.innerHTML = sceneSvg(worn('board'), 'xMidYMax');
  const inside = lobby.appendChild(make('div', 'in'));
  const top = inside.appendChild(make('div', 'top'));
  if (inApp) {
    const { rank, have, need } = rankOf(c.xp);
    top.append(make('div', 'chip', `<span>${t('rank', { n: rank })}</span><span class="progress"><i style="width:${(have / need) * 100}%"></i></span>`));
    const purse = top.appendChild(make('button', 'chip', `<span>${c.coins}</span>${COIN}`));
    purse.setAttribute('aria-label', t('myKeys', { n: c.coins }));
    purse.onclick = () => goTo('shop');
  }
  const title = inside.appendChild(make('h1', '', 'Sudokeys'));
  title.dir = 'ltr';
  const [label, goIn] = nextGame();
  const door = inside.appendChild(make('button', '', `${lockSvg(worn('lock'))}<b></b>`));
  door.id = 'enter';
  door.querySelector('b')!.textContent = label;
  door.onclick = goIn;
  const ways = inside.appendChild(make('nav', 'ways'));
  const way = (icon: keyof typeof ICONS, text: string, run: () => void, note = '', badge = 0) => {
    const b = ways.appendChild(make('button', '', `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true">${ICONS[icon]}</svg><span></span>`));
    b.querySelector('span')!.textContent = text;
    if (note) b.append(Object.assign(document.createElement('small'), { textContent: note }));
    if (badge) b.append(Object.assign(document.createElement('span'), { className: 'new', textContent: String(badge) }));
    b.onclick = run;
  };
  const done = dailyResults()[localDay()];
  const open = (mode: 'daily' | 'endless') => { const g = savedGame(mode); return g?.started && (mode !== 'daily' || g.day === localDay()) ? t('goOn') : ''; };
  if (inApp) way('daily', t('daily'), showDaily, done ? '✓' : open('daily'));
  way('endless', t('endlessShort'), playEndless, open('endless'));
  if (inApp) way('shop', t('shop'), () => goTo('shop'), '', news(c).length);
  else way('scores', t('scores'), () => showScores());
  const more = inside.appendChild(make('div', 'more'));
  if (!inApp) more.append(Object.assign(document.createElement('p'), { textContent: t('appComing') }));
  const small = (text: string, run: () => void) => { const b = more.appendChild(make('button', '')); b.textContent = text; b.onclick = run; };
  if (inApp) small(t('levels'), () => showWorld());
  if (inApp) small(t('scores'), () => showScores());
  small(t('settings'), showSettings);
}
/** What the big door leads to. */
function nextGame(): [label: string, run: () => void] {
  if (!inApp) return [t('daily'), showDaily];
  const saved = savedGame('level');
  if (saved?.started) return [t('goOnLevel', { n: saved.level }), () => enterGame(saved)];
  const next = nextLevel(progress(), Date.now());
  return next ? [t('levelN', { n: next }), () => start(levelSetup(next))] : [t('worldsWait'), () => showWorld()];
}

function showSettings(): void {
  const actions: Action[] = [
    [t('language'), () => { setLang(currentLang() === 'he' ? 'en' : 'he'); drawLobby(); showSettings(); }],
    ...(inApp ? [soundAction(showSettings)] : []),
    [t('howTo'), () => through(startGuide)],
    ...(isPro(owned()) ? [['Sudokeys Pro', showPro] as Action] : []),
    ...(selling() ? [[t('restore'), () => void restore()] as Action] : []),
    ...(hasAdChoices() ? [[t('adChoices'), openAdChoices] as Action] : []),
    [t('back'), closePanel],
  ];
  panel(t('settings'), '', actions);
  const foot = $('panel').appendChild(make('p', 'quiet'));
  foot.append(privacyLink());
}
const soundAction = (then: () => void): Action => [t(soundOn() ? 'soundOn' : 'soundOff'), () => {
  saveSound(!soundOn());
  setSound(soundOn());
  wakeSound(worn('lock'));
  sound('key');
  then();
}];

/** Without a number: the world the player is in, or the one they are waiting for. */
function showWorld(world = 0): void {
  const p = progress();
  const now = Date.now();
  if (!world) {
    const next = nextLevel(p, now);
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

  const state = worldState(world, p, now);
  const actions: Action[] = [out()];
  if (state.kind === 'open') {
    const grid = body.appendChild(Object.assign(document.createElement('div'), { className: 'levels' }));
    for (let n = firstLevel(world); n < firstLevel(world) + WORLD_SIZE; n++) {
      const b = document.createElement('button');
      b.append(String(n), Object.assign(document.createElement('small'), { textContent: p.stars[n] ? starText(p.stars[n]) : '' }));
      b.disabled = !levelOpen(n, p, now);
      if (!b.disabled && !p.stars[n]) b.className = 'now';
      b.setAttribute('aria-label', t('levelLabel', { n, k: levelLocks(n) }));
      b.onclick = () => pickLevel(n);
      grid.append(b);
    }
  } else {
    const minutes = state.kind === 'waiting' ? Math.ceil((state.until - now) / 60_000) : 0;
    const text = state.kind === 'waiting'
      ? t('worldWaiting', { t: t('hoursMinutes', { h: Math.floor(minutes / 60), m: minutes % 60 }) })
      : t('worldLocked', { n: world - 1 });
    body.append(Object.assign(document.createElement('p'), { className: 'locked', textContent: text }));
    if (state.kind === 'waiting') {
      actions.unshift([t(noAds() ? 'openFree' : 'openNow'), () => void openWorld(world), true]);
      if (inPhoneApp) actions.splice(1, 0, [t('remind'), () => {
        remindAt(state.until, t('remindTitle', { n: world }), t('remindText'));
        closePanel();
        say(t('remindSet'));
      }]);
    }
  }
  panel(t('world', { n: world }), '', actions, body);
}

/** A level that is under way goes on, and giving it up for another one is never by accident. */
function pickLevel(n: number): void {
  const saved = savedGame('level');
  if (saved?.level === n) return enterGame(saved);
  if (!saved?.started) return start(levelSetup(n));
  panel(t('leaveSure'), `${t('levelN', { n: saved.level })}. ${lostKeys(saved)}`, [
    [t('goOnLevel', { n: saved.level }), () => enterGame(saved), true], [t('levelN', { n }), () => start(levelSetup(n))], out(),
  ]);
}

async function openWorld(world: number): Promise<void> {
  const end = await earnReward();
  if (end === 'none') return noVideo(() => void openWorld(world), t('back'), () => showWorld(world));
  if (end === 'closed') {
    showWorld(world);
    return void say(t('adClosed'));
  }
  const p = progress();
  saveProgress({ ...p, opened: [...p.opened, world] });
  cancelReminder();
  showWorld(world);
  say(t('worldOpened', { n: world }));
}

// ---------- purchases for money ----------
/** Money is not mentioned anywhere until the store has given prices. */
const selling = () => PRODUCTS.some((p) => store.price(p));
/** The price of something that the player can buy right now, or undefined. */
const moneyFor = (product: string) => (offered(product, collection(), owned(), new Date()) ? store.price(product) : undefined);

/** The store's news: prices, or what the player owns. A game that is being played is left alone. */
function hearStore(list?: string[]): void {
  const changed = !!list && [...list].sort().join() !== [...owned()].sort().join();
  if (changed) {
    const joined = !isPro(owned()) && isPro(list);
    saveOwned(list);
    if (joined) addProKeys(true);
  }
  if (at === 'play' || closing) return;
  if (changed) dress();
  if (at === 'shop') drawShop();
  else if (changed) drawLobby();
}
/** The weekly keys of Pro come by themselves, with nothing to collect. */
function addProKeys(joined = false): void {
  if (!isPro(owned())) return;
  const had = collection();
  const c = weeklyKeys(had, Date.now(), joined);
  if (!c) return;
  saveCollection(c);
  if (at !== 'play') say(t('gotProKeys', { n: c.coins - had.coins }));
}
/** One payment at a time. */
let paying = false;
async function payWith(ask: () => Promise<Outcome>): Promise<Outcome> {
  if (paying) return 'cancelled';
  paying = true;
  try {
    return await ask();
  } finally {
    paying = false;
  }
}
async function payFor(product: string, then: () => void): Promise<void> {
  const outcome = await payWith(() => store.buy(product));
  if (outcome === 'bought') then();
  else if (outcome !== 'cancelled') say(t(outcome === 'waiting' ? 'payWaiting' : 'buyFailed'));
}
async function restore(): Promise<void> {
  const outcome = await payWith(() => store.restore());
  if (outcome !== 'cancelled') say(t(outcome === 'bought' ? 'restored' : outcome === 'nothing' ? 'restoreNone' : 'restoreFailed'));
}

const noAdsAbout = () => t('noAdsAbout', { n: RULES.freeRefills * RULES.adHints });
const thank = (name: string) => () => {
  closePanel();
  drawShop();
  sound('buy');
  buzz('win');
  say(t('thanks', { s: name }));
};
function showNoAds(): void {
  const price = moneyFor(NO_ADS);
  if (price) panel(t('noAds'), noAdsAbout(), [[t('buyFor', { p: price }), () => void payFor(NO_ADS, thank(t('noAds'))), true], [t('back'), closePanel]], make('p', 'quiet', t('payOnce')));
}
const ANDROID = /Android/.test(navigator.userAgent);
const link = (text: string, href: string) => Object.assign(document.createElement('a'), { textContent: text, href });
const privacyLink = () => link(t('privacy'), `${import.meta.env.VITE_API ?? ''}/privacy?lang=${currentLang()}`);
/** What Pro gives, what it costs and how it ends. Apple wants all of it here, and the links, before anyone pays. */
function showPro(): void {
  const pro = isPro(owned());
  const body = make('div', '', `<ul class="holds">${[
    [t('noAds'), noAdsAbout()], [t('proSets'), t('proSetsAbout')], [t('proKeys', { n: PRO_KEYS }), t('proKeysAbout')],
  ].map(([what, more]) => `<li><b>${what}</b><small>${more}</small></li>`).join('')}</ul><p>${t('proEnds')}</p>`);
  const plans: Action[] = [];
  for (const [product, text] of [[PRO_YEAR, 'proYear'], [PRO_MONTH, 'proMonth']] as const) {
    const price = moneyFor(product);
    if (price) plans.push([t(text, { p: price }), () => void payFor(product, thank('Sudokeys Pro')), product === PRO_YEAR]);
  }
  if (!pro && !plans.length) return;
  panel(pro ? t('proOn') : 'Sudokeys Pro', '', [...plans, [t('back'), closePanel]], body);
  const foot = $('panel').appendChild(make('p', 'quiet links'));
  if (pro) foot.append(link(t('manage'), ANDROID ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions'));
  else {
    body.append(make('p', 'quiet', t('proTerms')));
    if (!ANDROID) foot.append(link(t('terms'), 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'));
    foot.append(privacyLink());
  }
}

// ---------- daily challenge ----------
const dayText = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(currentLang(), { day: 'numeric', month: 'long', year: 'numeric' });

/** Starts today's challenge, goes back to it, or shows how it went. */
function showDaily(): void {
  const day = localDay();
  const done = dailyResults()[day];
  if (done) {
    const actions: Action[] = [[t('endless'), playEndless], out()];
    if (done.keys) actions.unshift(shareAction(t('shareDaily', { day: dayText(day), n: done.keys }), true));
    return panel(t('dailyDone'), `${t('collected', { n: done.keys })}. ${t('dailyNext')}`, actions, sharedTable(getTable('daily', day)));
  }
  const saved = savedGame('daily');
  if (saved?.day === day) return enterGame(saved);
  start(dailySetup(day));
}
/** A challenge left unfinished on an earlier day counts as far as it got. */
function closeOldDaily(): void {
  if (at === 'play' && game?.mode === 'daily' && !game.over) return; // still being played past midnight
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

/** The shared table. It fills in when the server answers, and says so when it doesn't. `about` goes under the rows. */
function sharedTable(answer: Promise<Table | null>, about = ''): HTMLElement {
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
    if (about) box.append(Object.assign(note(about), { className: 'quiet' }));
    if (mine) box.prepend(note(t(mine.place ? 'yourPlace' : 'yourPlaceFar', { n: mine.place ?? 0, name: nickname(mine.name) })));
  });
  return box;
}

function showScores(mode: 'daily' | 'endless' = 'daily'): void {
  const body = document.createElement('div');
  const tabs = body.appendChild(Object.assign(document.createElement('div'), { className: 'tabs' }));
  for (const m of ['daily', 'endless'] as const) {
    const b = tabs.appendChild(Object.assign(document.createElement('button'), { className: 'tab', textContent: t(m === 'daily' ? 'today' : 'endlessShort') }));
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
  panel(t('scores'), '', [out(), [t('forget'), askForget]], body);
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
  flight?.end();
  game = g;
  recordSaid = game.keys > bestKeys();
  selected = -1;
  closePanel();
  saveGame(game);
  intro();
  draw();
}
/** Into a game, or back to one. */
function enterGame(g: Game, set: SetId | null = null): void {
  through(() => {
    goTo('play');
    trial = set;
    // The try is used up here, so that leaving before the move doesn't give another one.
    if (set) saveCollection(tryOut(collection(), set));
    dress();
    const goesOn = g.started;
    play(g);
    if (set) say(t('trying', { s: t(`set_${set}`) }));
    if (goesOn && g.seconds) pause();
  });
}
const start = (setup: Setup, set: SetId | null = null) => enterGame(startGame(setup), set);
/** Goes back to an unfinished run or ends it for a new one. Without one, starts. */
const freshRun = () => runFrom(Math.floor(Math.random() * 2 ** 31));
function playEndless(): void {
  const run = savedGame('endless');
  if (!run && !topRuns().length) return panel(t('endlessShort'), t('endlessAbout'), [[t('letsPlay'), () => start(freshRun()), true], out()]);
  if (!run) return start(freshRun());
  if (!run.started) return enterGame(run);
  panel(t('runOpen'), t('collected', { n: run.keys }), [
    [t('resume'), () => enterGame(run), true], [t('newRun'), () => { dropRun(run); start(freshRun()); }], out(),
  ]);
}
/** Ends a run from the menu. It counts as far as it got. */
function dropRun(run: Game): void {
  award(run);
  closeRun(run);
  void endRunOnline(run);
  count('endless_end');
}
/** A friend's link: the same start, and their keys to beat. It never ends a run that is under way without asking. */
function offerDuel(duel: Duel): void {
  const run = savedGame('endless');
  panel(t('duelTitle'), t('duelAbout', { n: duel.keys }), [
    [t('duelPlay'), () => {
      if (run?.started) dropRun(run);
      enterGame({ ...startGame(runFrom(duel.seed)), duel: duel.keys });
    }, true],
    out(),
  ]);
}
/** Ends an endless run, with its keys counted. */
function closeRun(run: Game): void {
  run.over = true;
  addRun(run.keys);
  saveGame(run);
}

/** The first time, and from the menu: one box to finish, on a board that doesn't count. */
let afterGuide: () => void = toLobby;
function startGuide(): void {
  goTo('play');
  const guide = guideGame(inApp ? levelSetup(11) : dailySetup(localDay()));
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
  const best = bestKeys();
  const { duel } = game;
  if (isBest && keys >= 5) maybeAskReview();
  const xp = award(game);
  // With a bonus, the total is more than what was collected, and the table counts only that.
  const bonus = !!xp?.loot.chest;
  // When there is nothing to hand in, the table still shows how the others did.
  const table = sharedTable(endRunOnline(game).then((x) => x ?? getTable(mode === 'daily' ? 'daily' : 'endless', day)), bonus ? t('tableCounts') : '');
  const body = document.createElement('div');
  if (xp) body.append(lootBlock(xp, isBest || mode !== 'endless' || best - keys > 3 || !keys ? '' : t(best - keys ? 'nearRecord' : 'nearRecord1', { n: best - keys + 1 })));
  body.append(table);
  if (mode === 'daily') {
    saveDaily(day, game);
    const actions: Action[] = [[t('endless'), playEndless], out()];
    if (keys) actions.unshift(shareAction(t('shareDaily', { day: dayText(day), n: keys }), true));
    return panel(t(mistake ? 'outOfChances' : 'dailyOver'), `${mistake ? `${mistake}. ` : ''}${bonus ? '' : `${collected}. `}${t('dailyNext')}`, actions, body);
  }
  closeRun(game);
  const why = t(mistake ? 'outOfChances' : game.secondsLeft > 0 ? 'runOver' : 'timeUp');
  const against = duel ? `. ${t(keys > duel ? 'duelWon' : keys === duel ? 'duelEven' : 'duelLost', { n: duel })}` : '';
  panel(isBest ? t('newBest') : why, `${isBest ? `${why}. ` : ''}${mistake ? `${mistake}. ` : ''}${collected}${against}`, [
    [t('newGame'), () => start(freshRun()), true],
    ...(keys ? [duelAction(game)] : []),
    [t('scores'), () => showScores('endless')], out(),
  ], body);
}

// ---------- what a game was worth ----------
interface Award { got: number; before: number; combo: number; comboBest: boolean; again: boolean; loot: Loot }
/** Counts a finished game's XP and keys, once. */
function award(g: Game, again = false): Award | null {
  if (!inApp || !g.combo) return null;
  const { best } = g.combo;
  const got = gameXp(g, g.combo, again);
  const keys = loot(g, again);
  g.combo = undefined;
  if (!got && !keys.total) return null;
  const c = collection();
  saveCollection({ ...c, xp: c.xp + got, coins: c.coins + keys.total, bestCombo: Math.max(c.bestCombo, best) });
  return { got, before: c.xp, combo: best, comboBest: best > c.bestCombo && best > 2, again, loot: keys };
}
const CHEST = `<svg class="chest" viewBox="0 0 200 150" aria-hidden="true"><g class="lid"><path d="M22 76V60q0-24 24-24h108q24 0 24 24v16Z" fill="#a35a26"/><path d="M44 76V37h16v39zM140 76V37h16v39z" fill="#f0c04a"/><rect x="88" y="62" width="24" height="26" rx="4" fill="#f0c04a"/></g><g class="up">${[0, 1, 2, 3, 4].map((i) => `<svg x="${30 + i * 26}" y="${i % 2 ? 40 : 46}" width="38" height="38" ${COIN.slice(COIN.indexOf('viewBox'), -6)}</svg>`).join('')}</g><path d="M22 74h156v62q0 8-8 8H30q-8 0-8-8Z" fill="#8a4b1f"/><path d="M22 74h156v12H22Z" fill="#3a1c08"/><path d="M44 74h16v70H44zM140 74h16v70h-16z" fill="#e0a92f"/></svg>`;
/** The keys, where they came from, the way to the next rank, and the set they are for. */
function lootBlock(a: Award, near: string): HTMLElement {
  const box = make('div', 'loot');
  const { keys, chest, care, total } = a.loot;
  const p = (className: string, text: string) => box.appendChild(Object.assign(document.createElement('p'), { className, textContent: text }));
  if (chest) box.insertAdjacentHTML('beforeend', CHEST);
  if (near || a.comboBest) p('good', near || t('comboRecord', { n: a.combo }));
  if (chest) p('', t('lootTotal'));
  if (total) {
    const sum = box.appendChild(make('div', 'sum', `<span dir="ltr">+${still() ? total : 0}</span>${COIN}`));
    // The number counts up while the chest rattles.
    if (!still()) for (let k = 1; k <= 20; k++) setTimeout(() => { sum.firstElementChild!.textContent = `+${Math.round((total * k) / 20)}`; }, (chest ? 650 : 150) + k * 35);
  }
  if (chest) {
    const list = box.appendChild(document.createElement('ul'));
    const row = (text: string, n: string) => { const li = list.appendChild(document.createElement('li')); li.append(Object.assign(document.createElement('span'), { textContent: text }), Object.assign(document.createElement('b'), { textContent: n, dir: 'ltr' })); };
    row(t(game.locks ? 'lootKeys' : 'lootRun'), String(keys));
    row(t('lootChest'), `+${chest}`);
    if (care) row(t(care === 4 ? 'lootCare' : 'lootCare1'), `+${care}`);
  }
  const meter = (text: string, from: number, to: number, className = '') => {
    const m = box.appendChild(make('div', 'meter', `<span></span><div class="progress"><i class="${className}" style="width:${from * 100}%"></i></div>`));
    m.firstElementChild!.textContent = text;
    setTimeout(() => { m.querySelector('i')!.style.width = `${Math.min(1, to) * 100}%`; }, 300);
  };
  const c = collection();
  const set = goal(c, new Date());
  if (set) {
    const price = setPrice(c, set);
    meter(c.coins >= price ? t('goalReady', { s: t(`set_${set}`) }) : t('goalLeft', { n: price - c.coins, s: t(`set_${set}`) }), Math.min(1, Math.max(0, c.coins - total) / price), c.coins / price);
  }
  const was = rankOf(a.before);
  const now = rankOf(a.before + a.got);
  const up = now.rank > was.rank;
  meter(`${t('gained', { n: a.got })} · ${up ? t('rankUp', { n: now.rank }) : t('toRank', { n: now.need - now.have, r: now.rank + 1 })}`, up ? 0 : was.have / was.need, now.have / now.need, 'xp');
  const fresh = news(c).filter((x) => OFFERS[x].rank > was.rank);
  if (fresh.length) p('good', t('newInShop', { s: fresh.map((x) => t(`set_${x}`)).join(', ') }));
  sound(chest ? 'chest' : 'buy');
  return box;
}

// ---------- the shop ----------
let shelf: 'sets' | 'mine' = 'sets';
/** The locks on show open again and again. */
let showcase = 0;
const MINI = [[1, 8, 4, 6, 3, 9, 5, 2, 7], [2, 9, 5, 7, 1, 4, 8, 3, 6], [3, 7, 2, 8, 4, 1, 9, 6, 5], [4, 5, 8, 2, 9, 6, 7, 1, 3]];
/** A corner of a board in these looks, with one box locked. */
const mini = (board: SetId, digits: SetId, lock: SetId) =>
  `<div class="mini board-${board} digits-${digits}"><div>${MINI.map((box, k) => `<div class="box">${box.map((d, i) => `<span class="cell${i % 4 === 2 ? ' mine' : ''}">${digitText(d, digits)}</span>`).join('')}${k === 1 ? lockSvg(lock) : ''}</div>`).join('')}</div></div>`;
function openLock(lock: Element): void {
  lock.classList.remove('on');
  void lock.getBoundingClientRect();
  lock.classList.add('on');
  setTimeout(() => lock.classList.remove('on'), 1900);
}
function openShop(): void {
  shelf = 'sets';
  drawShop();
  // Whoever opened the game without a connection may have one now.
  if (!selling()) store.open(PRODUCTS, hearStore);
  $('shop').scrollTop = 0;
  const c = collection();
  saveCollection({ ...c, seen: rankOf(c.xp).rank });
  if (still()) return;
  const all = () => { if (!panelOpen()) $('goods').querySelectorAll('.lk').forEach((x, k) => setTimeout(() => openLock(x), (k % 4) * 260)); };
  setTimeout(all, 600);
  showcase = window.setInterval(all, 4200);
}
const seasonTag = (set: SetId, now: Date) => (OFFERS[set].months && inSeason(set, now) ? t('season', { n: daysLeft(set, now) }) : '');
function drawShop(): void {
  const c = collection();
  const now = new Date();
  const place = $('shop');
  const top = place.scrollTop;
  place.innerHTML = `<div class="head"><div class="top"><button class="chip" id="shopBack">${t('menu')}</button><h2>${t('shop')}</h2><div class="chip"><span id="purse">${c.coins}</span>${COIN}</div></div><div class="tabs"><button class="tab"></button><button class="tab"></button></div></div><div id="goods"></div>`;
  $('shopBack').onclick = () => goTo('lobby');
  (['sets', 'mine'] as const).forEach((k, i) => {
    const b = place.querySelectorAll<HTMLButtonElement>('.tab')[i];
    b.textContent = t(k === 'sets' ? 'sets' : 'myStyle');
    b.setAttribute('aria-pressed', String(shelf === k));
    b.onclick = () => { shelf = k; drawShop(); place.scrollTop = 0; };
  });
  const goods = $('goods');
  if (shelf === 'mine') {
    goods.innerHTML = `<div class="mix">${mini(c.on.board, c.on.digits, c.on.lock)}<div>${PARTS.map((p) => `<h3>${t(`part_${p}`)}</h3><div class="row">${SETS.filter((x) => canWear(c, x, p)).map((x) => `<button data-part="${p}" data-set="${x}" aria-pressed="${c.on[p] === x}">${t(`set_${x}`)}</button>`).join('')}</div>`).join('')}<p>${t('mixAbout')}</p></div></div>`;
    goods.querySelectorAll<HTMLButtonElement>('.row button').forEach((b) => {
      b.onclick = () => {
        const [part, set] = [b.dataset.part as Part, b.dataset.set as SetId];
        wear({ [part]: set });
        if (part === 'lock') sound(`open-${set}`);
        drawShop();
        if (part === 'lock') openLock(goods.querySelector('.lk')!);
      };
    });
    return;
  }
  // What can be bought comes first, then what the next ranks bring, and then what is already owned.
  const { rank } = rankOf(c.xp);
  const order = (x: SetId) => (!missing(c, x).length ? 200 : OFFERS[x].rank > rank ? 100 + OFFERS[x].rank : inSeason(x, now) ? 0 : 150);
  const card = (x: SetId) => {
    const left = missing(c, x).length;
    const tag = seasonTag(x, now);
    const price = !left ? t('yours') : c.lent ? t('withPro') : OFFERS[x].rank > rank ? t('inRank', { n: OFFERS[x].rank }) : !inSeason(x, now) ? t('seasonBack') : `${setPrice(c, x)}${COIN}`;
    const money = moneyFor(setProduct(x));
    const kind = selling() ? `<span class="kind${isSpecial(x) ? ' special' : ''}">${t(isSpecial(x) ? 'kindSpecial' : 'kindRegular')}</span>` : '';
    const b = make('button', `set board-${x}`, `${tag ? `<span class="tag">${tag}</span>` : ''}${kind}<span class="pic">${sceneSvg(x)}${mini(x, x, x)}</span><span class="txt"><h3>${t(`set_${x}`)}</h3><span class="prices"><span class="price${left && !c.lent && forSale(c, x, now) ? '' : ' no'}">${price}</span>${money ? `<span class="price money">${money}</span>` : ''}</span><span>${t(`about_${x}`)}</span></span>`);
    b.id = `set-${x}`;
    b.onclick = () => showSet(x);
    return b;
  };
  const shelfOf = (sets: SetId[]) => {
    const list = make('div', 'shelf');
    list.append(...sets.map(card));
    return list;
  };
  const sold = SETS.filter((y) => OFFERS[y].price).sort((a, b) => order(a) - order(b));
  if (!selling()) goods.append(shelfOf(sold));
  else {
    const deals = make('div', 'deals');
    const deal = (name: string, about: string, price: string | undefined, open: () => void, best = '') => {
      if (!price) return;
      const b = deals.appendChild(make('button', `deal${best}`, `<b>${name}</b><span>${about}</span><span class="price money">${price}</span>`));
      b.onclick = open;
    };
    deal(t('noAds'), noAdsAbout(), moneyFor(NO_ADS), showNoAds);
    const month = moneyFor(PRO_MONTH);
    deal('Sudokeys Pro', t('proShort', { n: PRO_KEYS }), month && t('proMonth', { p: month }), showPro, ' best');
    if (deals.childElementCount) goods.append(deals);
    // What is regular and what is special has to be plain at first sight, because they don't cost the same.
    for (const special of [false, true]) {
      goods.append(make('div', 'group', `<h3>${t(special ? 'specialSets' : 'regularSets')}</h3><p>${t(special ? 'specialAbout' : 'regularAbout')}</p>`));
      goods.append(shelfOf(sold.filter((x) => isSpecial(x) === special)));
    }
    const again = goods.appendChild(make('button', 'chip again', t('restore')));
    again.onclick = () => void restore();
  }
  place.scrollTop = top;
}
function wear(on: Partial<Record<Part, SetId>>): void {
  const c = collection();
  saveCollection({ ...c, on: { ...c.on, ...on } });
  dress();
}
/** A set that fits the player's keys right now, after a game. */
function shopActions(): Action[] {
  const c = collection();
  const set = goal(c, new Date());
  return set && c.coins >= setPrice(c, set) ? [[t('toShop'), () => through(() => goTo('shop'))]] : [];
}
/** One set, up close: its parts, and what they cost. In a game, `tried` says that it was just tried there. */
function showSet(x: SetId, tried = false): void {
  const c = collection();
  const now = new Date();
  const name = t(`set_${x}`);
  const left = missing(c, x);
  const body = make('div', '', mini(x, x, x));
  if (selling()) body.prepend(make('p', `kind${isSpecial(x) ? ' special' : ''}`, `${t(isSpecial(x) ? 'kindSpecial' : 'kindRegular')}`));
  const money = moneyFor(setProduct(x));
  const pay = (what: Part | 'all', price: number) => () => {
    const next = buy(collection(), x, what, new Date());
    if (!next) return say(price - c.coins === 1 ? t('needKey1') : t('needKeys', { n: price - c.coins }));
    saveCollection(next);
    count('shop_buy');
    dress();
    sound('buy');
    buzz('win');
    const news = t('bought', { s: what === 'all' ? name : `${name}, ${t(`part_${what}`)}` });
    if (missing(next, x).length) {
      if (tried) draw();
      else drawShop();
      showSet(x, tried);
      return say(news);
    }
    wholeSet(news);
  };
  // A whole set opens its own door, on the menu in its own style. After a try, the game goes on with it.
  const wholeSet = (news: string) => {
    if (!tried) return through(() => { goTo('lobby'); say(news); });
    closePanel();
    draw();
    sound(`open-${x}`);
    say(news);
  };
  const actions: Action[] = [[t('watchOpen'), () => { openLock(body.querySelector('.lk')!); sound(`open-${x}`); }]];
  let about = '';
  const wearIt: Action = [t('wearSet'), () => { wear({ board: x, digits: x, lock: x }); drawShop(); closePanel(); sound(`open-${x}`); }, true];
  if (!left.length) actions.unshift(wearIt);
  else {
    const sale = forSale(c, x, now);
    if (!sale) about = inSeason(x, now) ? t('setSoon', { n: OFFERS[x].rank, r: rankOf(c.xp).rank }) : t('seasonBack');
    else {
      for (const p of PARTS) {
        const row = body.appendChild(make('div', 'part', `<span>${t(`part_${p}`)}</span>`));
        if (owns(c, x, p)) { row.append(Object.assign(document.createElement('span'), { textContent: t('yours') })); continue; }
        const b = row.appendChild(make('button', `price${c.coins < partPrice(x, p) ? ' no' : ''}`, `${partPrice(x, p)}${COIN}`));
        b.setAttribute('aria-label', `${t(`part_${p}`)}: ${partPrice(x, p)}`);
        b.onclick = pay(p, partPrice(x, p));
      }
      actions.unshift([`${t(left.length < PARTS.length ? 'restOfSet' : 'wholeSet')}: ${setPrice(c, x)} 🔑`, pay('all', setPrice(c, x)), !c.lent]);
    }
    if (c.lent) {
      about = sale ? t('keepAbout') : '';
      actions.unshift(wearIt);
    }
    if (money) {
      actions.splice(sale ? 1 : 0, 0, [t('unlockNow', { p: money }), () => void payFor(setProduct(x), () => {
        wear({ board: x, digits: x, lock: x });
        sound('buy');
        buzz('win');
        wholeSet(t('bought', { s: name }));
      }), !sale]);
    }
    const next = nextLevel(progress(), Date.now());
    if (next && canTry(c, x)) actions.push([t('trySet'), () => { const g = savedGame('level'); if (g?.started) enterGame(g, x); else start(levelSetup(next), x); }]);
  }
  if (tried) about = about ? `${t('tried')} ${about}` : t('tried');
  actions.push([t(tried ? 'resume' : 'back'), closePanel]);
  panel(name, about, actions, body, x);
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
  const actions: Action[] = [shareAction(t(seconds === null ? 'shareLevel' : 'shareLevelTime', { n: level, s: '⭐'.repeat(s), t: clock(seconds ?? 0) })), [t('again'), () => start(levelSetup(level))], ...(xp ? shopActions() : []), out()];
  if (level < LEVELS && levelOpen(level + 1, p, now)) {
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
  if (xp) body.append(lootBlock(xp, ''));
  panel(level === LEVELS && worldDone ? t('allDone') : title, lines.join(' · '), actions, body);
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
function scoreKey(closed: number, hinted: boolean, kind: PlaceResult['kind']): void {
  if (!inApp) return;
  if (game.mode === 'guide') return sound('key');
  const c = comboOf(game);
  const got = comboKey(c, comboSeconds(game), hinted);
  const pop = $('pop');
  pop.textContent = `+${got} XP`;
  pop.className = `step${c.step}`;
  pop.style.left = `${(((closed % 3) * 2 + 1) / 6) * 100}%`;
  pop.style.top = `${((Math.floor(closed / 3) * 2 + 1) / 6) * 100}%`;
  pop.animate([{ opacity: 0, transform: 'translate(-50%,-90%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-150%) scale(1.15)', offset: 0.25 }, { opacity: 1, transform: 'translate(-50%,-160%)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-220%)' }], { duration: 1100, easing: 'ease-out' });
  sound(game.locks && !game.locked.length && kind === 'box' ? 'box' : 'key', c.step);
}

/** One move was made with a set that was tried: it comes off, and the player is offered to buy it. */
async function endTrial(): Promise<void> {
  const set = trial;
  if (!set || game.over) return;
  // A moment to see the move, and a key that flies to its lock.
  busy = true;
  await wait(1400);
  busy = false;
  trial = null;
  dress();
  draw();
  showSet(set, true);
}

async function show(result: PlaceResult, cell: number, digit: number, hinted = false): Promise<void> {
  if (result.kind === 'ignored') return;
  void endTrial();
  if (result.kind === 'wrong') {
    buzz('wrong');
    sound('wrong');
    if (game.combo) comboDrop(game.combo, comboSeconds(game));
    drawCombo();
    const why = t(result.clash ? 'clash' : 'unfit', { d: digitText(digit, worn('digits')) });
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
    scoreKey(result.closed, hinted, result.kind);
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
  scoreKey(result.closed, hinted, result.kind);
  buzz(result.kind === 'won' || (game.combo?.step ?? 0) > 3 ? 'win' : 'key');
  const box = $('b' + result.closed);
  const last = $('c' + cell);
  last.textContent = digitText(digit, worn('digits'));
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
    if (!still()) flyKey(result.closed, result.opened);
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
  if (!noAds() && mayShowAd(Date.now())) await ads.afterLevel(game.level);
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
  if (h.result.kind === 'placed') say(t('hinted', { d: digitText(h.digit, worn('digits')) }));
}

// ---------- rewarded video ----------
/** Plays a video in the panel. Whoever paid for no ads gets the reward without one. */
async function earnReward(free = noAds()): Promise<VideoEnd> {
  if (free) return 'earned';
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
  }).then((end) => {
    if (end === 'earned') count('video_done');
    return end;
  }).catch(() => 'none');
}

/** Says that there is no video, and stays until the player picks: once more, or the way out. */
function noVideo(again: () => void, outLabel: string, wayOut: () => void): void {
  panel(t('adNone'), t('adNoneWhy'), [[t('tryAgain'), again, true], [outLabel, wayOut]]);
}

/** App only. Hints in any game but the daily challenge, and one extra minute in an endless run. */
function offer(reward: 'hints' | 'time'): void {
  const time = reward === 'time';
  if (!time && noAds() && freeHints(game)) {
    saveGame(game);
    drawStats();
    return say(t('gotHints', { n: RULES.adHints }));
  }
  const decline = time ? () => endRun() : closePanel;
  const declineLabel = t(time ? 'endGame' : 'notNow');
  const take = () => void earnReward(time && noAds()).then((end) => {
    if (end === 'none') return noVideo(take, declineLabel, decline);
    if (end === 'closed') {
      decline();
      return say(t('adClosed'));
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
  // Whoever paid for no ads and had the free hints may still choose a video for more, like everyone else.
  if (time && noAds()) return take();
  panel(t(time ? 'timeUp' : 'noHintsLeft'), t(time ? 'offerTime' : 'offerHints', { n: time ? RULES.adSeconds : RULES.adHints }), [
    [t('watch'), take, true], [declineLabel, decline],
  ]);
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
const pause = () => panel(t('paused'), '', [[t('resume'), closePanel, true], ...(game.mode === 'level' && game.started ? [[t('restart'), restart] as Action] : []), ...(inApp ? [soundAction(pause)] : []), [t('leave'), leave]]);
/** The same level from its first digit. */
const restart = () => panel(t('restartSure'), lostKeys(game), [[t('stay'), closePanel, true], [t('restart'), () => start(levelSetup(game.level), trial)]]);
/** What giving up a level costs. */
function lostKeys(g: Game): string {
  const got = g.locks!.length - g.locked.length;
  return got > 1 ? t('loseKeys', { n: got }) : t(got ? 'loseKey1' : 'loseLevel');
}
/** Only leaving on purpose costs anything. A game that is cut off, by a call or a closed app, waits as it was. */
function leave(): void {
  const go = () => { game.over = true; saveGame(game); toLobby(); };
  if (!game.started) return go();
  if (game.mode === 'daily') { toLobby(); setTimeout(() => say(t('dailyWaits')), still() ? 0 : 700); return; }
  const stay: Action = [t(game.mode === 'endless' ? 'resume' : 'stay'), closePanel, true];
  if (game.mode === 'endless') return panel(t('endRunSure'), t('endRunKeeps', { n: game.keys }), [stay, [t('endRun'), () => endRun()]]);
  panel(t('leaveSure'), lostKeys(game), [stay, [t('leaveYes'), go]]);
}
$('pause').onclick = () => {
  if (blocked()) return;
  if (game.mode === 'guide') endGuide();
  else pause();
};
/** Android's back button. Only from the menu does it leave the app. */
onBack(() => {
  if (closing || busy) return true;
  if (panelOpen()) {
    const buttons = [...$('panel').querySelectorAll('button')];
    // A video that is loading has no buttons, and goes on. Over a game that goes on, back is back to the game.
    if (!buttons.length) return true;
    const wayOut = buttons.find((b) => [t('back'), t('menu')].includes(b.textContent ?? ''));
    if (at === 'play' && game.mode === 'guide') buttons[0].click();
    else if (at === 'play' && !game.over) closePanel();
    else if (wayOut) wayOut.click();
    else toLobby();
    return true;
  }
  if (at === 'shop') goTo('lobby');
  else if (at === 'play') $('pause').click();
  else return false;
  return true;
});
// Phones let sound start only from a touch.
addEventListener('pointerdown', () => { if (inApp) wakeSound(worn('lock')); }, { capture: true });
addEventListener('click', (e) => { if ((e.target as Element).closest('#lobby button,#shop button,.panel button,#tools button,#pause')) sound('press'); });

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
  if (!document.hidden) {
    // A subscription may have ended, or a purchase on another device come, while the game was put away.
    if (selling()) store.open(PRODUCTS, hearStore);
    return closeOldDaily();
  }
  if (at === 'play') {
    saveGame(game);
    // Whoever comes back to a clock finds it stopped.
    if (game.seconds && game.started && !blocked()) pause();
  }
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
store.open(PRODUCTS, hearStore);
const duel = readDuel(location.search);
if (needsGuide()) {
  // Straight to a board, and from there to a first game. The menu comes after it.
  afterGuide = () => start(inApp ? levelSetup(1) : dailySetup(localDay()));
  startGuide();
} else goTo('lobby');
if (duel) {
  // The link has done its work: loading the page again goes back to the game.
  history.replaceState(null, '', location.pathname + (inApp && !inPhoneApp ? '?edition=app' : ''));
  if (needsGuide()) afterGuide = () => through(() => { goTo('lobby'); offerDuel(duel); });
  else offerDuel(duel);
}
