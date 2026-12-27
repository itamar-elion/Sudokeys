/** Combos, the XP they add, and the ranks that XP leads to. The shared tables count keys only, never XP. */
import { rampedDifficulty, type Game } from './game';

export const XP = {
  /** What the keys of a combo give, from the first one on. */
  combo: [10, 20, 30, 40, 50],
  /** For a whole game with no mistakes, and with one. */
  clean: 1.5,
  oneMistake: 1.25,
  daily: 100,
  /** The first challenge sent to a friend in a day. */
  challenge: 100,
  /** A level that was already won. */
  again: 0.25,
} as const;
/** XP from a rank to the next: 300 from the first, 600 from the second, and so on. */
export const rankCost = (rank: number) => 300 * rank;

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

/** Harder boxes get longer. In a level, many boxes are close to done, so there is less time for each. */
export const comboSeconds = (g: Pick<Game, 'difficulty' | 'keys' | 'locks'>) =>
  g.locks ? 6 + 12 * (g.difficulty ?? 0) : 10 + 10 * (g.difficulty ?? rampedDifficulty(g.keys));

/** A finished box. One that a hint finished counts, but doesn't raise the combo. Returns the XP it gave. */
export function comboKey(c: Combo, seconds: number, hinted = false): number {
  if (!hinted || !c.step) c.step = Math.min(XP.combo.length, c.step + 1);
  if (!hinted) c.row++;
  c.best = Math.max(c.best, c.row);
  c.left = seconds;
  const got = XP.combo[c.step - 1];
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

/** The rank that this much XP has reached, and how far along the next one is. */
export function rankOf(total: number): { rank: number; have: number; need: number } {
  let rank = 1;
  for (; total >= rankCost(rank); rank++) total -= rankCost(rank);
  return { rank, have: total, need: rankCost(rank) };
}
