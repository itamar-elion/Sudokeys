/** The stored levels and daily challenges. scripts/make-boards.ts writes both files. */
import daily from './data/daily.json';
import levels from './data/levels.json';
import { RULES, type Setup } from './game';

export const WORLD_SIZE = 20;
export const LEVELS = levels.length;
export const WORLDS = LEVELS / WORLD_SIZE;
export const DAILIES = daily.length;
export const worldOf = (level: number) => Math.ceil(level / WORLD_SIZE);
export const firstLevel = (world: number) => (world - 1) * WORLD_SIZE + 1;
export const levelLocks = (level: number) => levels[level - 1].locks.length;

export function levelSetup(level: number): Setup {
  const { difficulty, locks, start } = levels[level - 1];
  return { mode: 'level', level, day: '', seed: level, goal: 9, difficulty, seconds: 0, start, locks };
}

/** YYYY-MM-DD on the player's own calendar. */
export function localDay(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** Which stored challenge a date gets. The list starts over once it has been played through. */
export function dailyIndex(day: string): number {
  const days = Math.round((Date.parse(day) - Date.parse('2026-12-25')) / 86_400_000);
  return ((days % DAILIES) + DAILIES) % DAILIES;
}
export function dailySetup(day: string): Setup {
  const i = dailyIndex(day);
  return { mode: 'daily', level: 0, day, seed: 1_000_000 + i, goal: 0, difficulty: null, seconds: RULES.dailySeconds, start: daily[i] };
}
