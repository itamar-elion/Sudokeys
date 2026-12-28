/** What this browser remembers. */
import { mirror } from './native';
import { CURRENT_RULES, type Game, type Mode } from './game';
import { WORLDS, WORLD_SIZE, firstLevel } from './levels';
import { noProgress, type Progress } from './progress';
import { withPaid } from './purchases';
import { upgradeCollection, type Collection } from './sets';

export interface Run { keys: number; at: number }
export interface DailyResult { keys: number; mistakes: number }

function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem('sudokeys-' + key) ?? 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown): void {
  try {
    const text = JSON.stringify(value);
    localStorage.setItem('sudokeys-' + key, text);
    mirror('sudokeys-' + key, text);
  } catch {
    // Private window or full storage: the game still works, it just forgets.
  }
}

export const topRuns = () => read<Run[]>('runs', []);
export const bestKeys = () => topRuns()[0]?.keys ?? 0;
export const insertRun = (runs: Run[], run: Run) =>
  [...runs, run].sort((a, b) => b.keys - a.keys || a.at - b.at).slice(0, 10);
export function addRun(keys: number): void {
  if (keys > 0) write('runs', insertRun(topRuns(), { keys, at: Date.now() }));
}

/** Version 0.1 kept only the stars, for its 20 levels. */
export function upgradeProgress(saved: Progress | null, oldStars: Record<number, number>, now: number): Progress {
  if (saved) return { ...noProgress(), ...saved };
  const p = { ...noProgress(), stars: oldStars };
  for (let w = 1; w <= WORLDS; w++) {
    if (Array.from({ length: WORLD_SIZE }, (_, k) => firstLevel(w) + k).every((n) => p.stars[n])) p.finishedAt[w] = now;
  }
  return p;
}
export const progress = () => upgradeProgress(read<Progress | null>('progress', null), read('stars', {}), Date.now());
export const saveProgress = (p: Progress) => write('progress', p);

/** A game saved by version 0.1 has no seed or goal of its own. It is finished under the rules it was started with. */
export function upgradeGame(g: (Partial<Game> & Pick<Game, 'values' | 'level' | 'keys'>) | null): Game | null {
  if (!g || g.values?.length !== 81 || g.over) return null;
  // Levels used to be about collecting keys. One that was saved then can't go on, so it starts again.
  if ((g.mode ? g.mode === 'level' : g.level) && !g.locks) return null;
  // Runs from before the shared tables have no log, so they stay on the device.
  // Those also start the three chances with a clean count.
  if (g.mode) {
    const old = (g.rules ?? 0) < CURRENT_RULES;
    return { run: '-', ...g, log: g.log ?? [], rules: CURRENT_RULES, mistakes: old && g.seconds ? 0 : g.mistakes } as Game;
  }
  return {
    ...(g as Game),
    mode: 'endless', day: '', seed: 1, start: '', goal: 0, difficulty: null, seconds: 180,
    elapsed: -1, rules: CURRENT_RULES, mistakes: 0, log: [], run: '-',
  };
}
/** Each kind of game has a place of its own, so that playing another kind doesn't lose it. */
const SLOTS: Record<Exclude<Mode, 'guide'>, string> = { endless: 'game', daily: 'game-daily', level: 'game-level' };
/** Version 0.1 kept every kind in the one place that is Endless's now. */
export function moveOldLevel(): void {
  const g = upgradeGame(read<Game | null>(SLOTS.endless, null));
  if (g?.mode !== 'level') return;
  write(SLOTS.level, g);
  write(SLOTS.endless, null);
}
export const savedGame = (mode: Exclude<Mode, 'guide'>) => upgradeGame(read<Game | null>(SLOTS[mode], null));
export function saveGame(g: Game): void {
  if (g.mode === 'guide') return;
  write(SLOTS[g.mode], g.over ? null : g);
}

/** Someone who has never played here gets the short guide, once. */
export const needsGuide = () =>
  !read('guided', false) && !['stars', 'progress', 'runs', 'daily', ...Object.values(SLOTS)].some((k) => read<unknown>(k, null));
export const guideSeen = () => write('guided', true);

export const dailyResults = () => read<Record<string, DailyResult>>('daily', {});
export function saveDaily(day: string, result: DailyResult): void {
  const all = dailyResults();
  // One counted attempt a day.
  if (!all[day]) write('daily', { ...all, [day]: result });
}

export interface Claim { player: string; run: string; start: string; log: Game['log'] }
/** Runs that ended offline, to be handed in later. */
export const pendingRuns = () => read<Claim[]>('pending', []);
export const addPending = (c: Claim) => write('pending', [...pendingRuns(), c].slice(-3));
export const dropPending = (run: string) => write('pending', pendingRuns().filter((c) => c.run !== run));

/** A random number that stands for this device in the shared tables. */
export function playerId(): string {
  let id = read('player', '');
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    write('player', id);
  }
  return id;
}
export function forgetPlayer(): void {
  write('player', null);
  write('pending', null);
}

/** Notes a visit. Returns what it was, once a day, or null for another visit on the same day. */
export const daysPlayed = () => read<{ days?: number } | null>('visits', null)?.days ?? 0;
/** True at most once in four months. */
export function mayAskReview(now: number): boolean {
  if (now - read('review', 0) < 120 * 86_400_000) return false;
  write('review', now);
  return true;
}
/** An advert between levels: never on a player's first day, and never within half an hour of the one before. */
export function mayShowAd(now: number): boolean {
  if (daysPlayed() < 2 || now - read('advert', 0) < 30 * 60_000) return false;
  write('advert', now);
  return true;
}
export function noteVisit(day: string): 'first' | 'nextDay' | 'afterWeek' | 'other' | null {
  const v = read<{ first: string; last: string; days?: number } | null>('visits', null);
  if (v?.last === day) return null;
  write('visits', { first: v?.first ?? day, last: day, days: (v?.days ?? (v ? 1 : 0)) + 1 });
  if (!v) return 'first';
  const days = Math.round((Date.parse(day) - Date.parse(v.first)) / 86_400_000);
  return days === 1 ? 'nextDay' : days === 7 ? 'afterWeek' : 'other';
}

/** The products that the store last said are the player's, so that they are there without a connection too. */
export const owned = () => read<string[]>('paid', []);
export const saveOwned = (products: string[]) => write('paid', products);
export const collection = (): Collection => withPaid(upgradeCollection(read<Partial<Collection>>('collection', {}), Object.keys(progress().stars).length), owned());
export const saveCollection = ({ paid: _, lent: __, ...c }: Collection) => write('collection', c);
export const soundOn = () => read('sound', true);
export const saveSound = (on: boolean) => write('sound', on);

export const savedLang = () => read<string | null>('lang', null);
export const saveLang = (l: string) => write('lang', l);
