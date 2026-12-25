/** Progress kept in this browser. A shared leaderboard needs a server and can replace `addRun`/`topRuns`. */
import type { Game } from './game';

export interface Run { keys: number; at: number }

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

export const stars = () => read<Record<number, number>>('stars', {});
export function saveStars(level: number, count: number): void {
  const s = stars();
  if (!(s[level] >= count)) write('stars', { ...s, [level]: count });
}

export const savedGame = () => read<Game | null>('game', null);
export const saveGame = (g: Game | null) => write('game', g);

export const savedLang = () => read<string | null>('lang', null);
export const saveLang = (l: string) => write('lang', l);
