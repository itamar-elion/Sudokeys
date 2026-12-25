/** Combos, the XP they multiply, and the golden keys that XP turns into. The shared tables count keys only, never XP. */
import { rampedDifficulty, type Game } from './game';

export const XP = {
  perKey: 10,
  /** What a key's XP is multiplied by, from the first key of a combo on. */
  combo: [1, 1.5, 2, 2.5, 3],
  /** For a whole game with no mistakes, and with one. */
  clean: 1.5,
  oneMistake: 1.25,
  daily: 100,
  /** A level that was already won. */
  again: 0.25,
} as const;
/** XP for each golden key, one after the other. */
export const KEY_COSTS = [300, 600, 900, 1200, 1500, 2000, 2500, 3000];

export interface Combo {
  /** 0 before the first key, then 1 to 5. */
  step: number;
  /** Seconds left to finish another box before the combo goes down a step. */
  left: number;
  /** Keys since it last went down, and the most of them in this game. */
  row: number;
  best: number;
  xp: number;
}
export const newCombo = (): Combo => ({ step: 0, left: 0, row: 0, best: 0, xp: 0 });

/** Harder boxes get longer. */
export const comboSeconds = (g: Pick<Game, 'difficulty' | 'keys'>) => 14 + 16 * (g.difficulty ?? rampedDifficulty(g.keys));
export const multiplier = (c: Combo) => XP.combo[Math.max(0, c.step - 1)];

/** A finished box. One that a hint finished counts, but doesn't raise the combo. Returns the XP it gave. */
export function comboKey(c: Combo, seconds: number, hinted = false): number {
  if (!hinted || !c.step) c.step = Math.min(XP.combo.length, c.step + 1);
  if (!hinted) c.row++;
  c.best = Math.max(c.best, c.row);
  c.left = seconds;
  const got = XP.perKey * multiplier(c);
  c.xp += got;
  return got;
}
/** After a mistake, or when the time for another box runs out. */
export function comboDrop(c: Combo, seconds: number): void {
  if (!c.step) return;
  c.step = Math.max(1, c.step - 1);
  c.row = 0;
  c.left = c.step > 1 ? seconds : 0;
}
/** Returns whether the combo went down. */
export function comboTick(c: Combo, passed: number, seconds: number): boolean {
  if (c.step < 2 && !c.left) return false;
  c.left = Math.max(0, c.left - passed);
  if (c.left) return false;
  const before = c.step;
  comboDrop(c, seconds);
  return c.step < before;
}

/** What a finished game is worth. */
export function gameXp(g: Pick<Game, 'mode' | 'mistakes' | 'keys'>, c: Combo, again = false): number {
  if (!g.keys) return 0;
  const care = g.mistakes === 0 ? XP.clean : g.mistakes === 1 ? XP.oneMistake : 1;
  return Math.round(c.xp * care * (again ? XP.again : 1)) + (g.mode === 'daily' ? XP.daily : 0);
}

/** How many golden keys this much XP has made, and how far the next one is. `need` is 0 after the last. */
export function goldenKeys(total: number): { made: number; have: number; need: number } {
  let made = 0;
  for (; made < KEY_COSTS.length && total >= KEY_COSTS[made]; made++) total -= KEY_COSTS[made];
  return { made, have: total, need: KEY_COSTS[made] ?? 0 };
}
