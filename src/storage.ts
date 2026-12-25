/** What this browser remembers. */
import type { Game, Mode } from './game';
import { WORLDS, WORLD_SIZE, firstLevel } from './levels';
import { noProgress, type Progress } from './progress';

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
    localStorage.setItem('sudokeys-' + key, JSON.stringify(value));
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
  if (g.mode) return { streak: 0, ...g } as Game;
  return {
    ...(g as Game),
    mode: g.level ? 'level' : 'endless', day: '', seed: 1, start: '',
    goal: g.level ? 3 + Math.floor((g.level - 1) / 2) : 0,
    difficulty: g.level ? 0.1 : null,
    seconds: g.level ? 0 : 180,
    elapsed: -1, streak: 0,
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
  write('last', g.mode);
}
export const lastMode = () => read<Exclude<Mode, 'guide'>>('last', 'level');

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

export const savedLang = () => read<string | null>('lang', null);
export const saveLang = (l: string) => write('lang', l);
