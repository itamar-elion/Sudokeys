/** Rules of Sudokeys. Plain serialisable state; the UI owns the clock and all drawing. */
import {
  BOX_CELLS, CELLS, PEERS, boxOf, canFinishBox, candidates, nextDeduction, shuffle, solve, solveRetry,
  type Board, type Rnd,
} from './engine';

export const LEVELS = 20;
export const RULES = {
  hints: 3,
  adHints: 2,
  startSeconds: 180,
  keySeconds: 20,
  mistakeSeconds: 5,
  adSeconds: 60,
} as const;

export interface Game {
  /** 1..LEVELS, or 0 for endless. */
  level: number;
  values: Board;
  /** A full board that agrees with every visible digit. Locked boxes in it may still change. */
  solution: Board;
  locked: number[];
  /** Cells the player filled in. */
  mine: number[];
  notes: Record<number, number[]>;
  /** What each box held when it was last finished, so that it comes back different. */
  lastDigits: Record<number, number[]>;
  closedAt: Record<number, number>;
  keys: number;
  hints: number;
  mistakes: number;
  secondsLeft: number;
  /** The endless clock waits for the first digit. */
  started: boolean;
  extraTimeUsed: boolean;
  over: boolean;
}

export type PlaceResult =
  | { kind: 'ignored' }
  | { kind: 'wrong'; clash: boolean }
  | { kind: 'placed' }
  | { kind: 'key'; closed: number; opened: number }
  | { kind: 'won'; closed: number }
  | { kind: 'stuck'; closed: number };

export const levelGoal = (level: number) => 3 + Math.floor((level - 1) / 2);
export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes < 3 ? 2 : 1);

/** Clues shown in a newly opened box: fewer as the game gets harder. */
const openingClues = (g: Game) =>
  g.level ? Math.max(2, 6 - Math.floor((g.level - 1) / 4)) : Math.max(2, 5 - Math.floor(g.keys / 4));

export function createGame(level: number, rnd: Rnd = Math.random): Game {
  const perBox = level ? Math.max(3, 5 - Math.floor((level - 1) / 6)) : 4;
  for (;;) {
    const solution = solveRetry(Array(81).fill(0), rnd, 50);
    if (!solution) continue;
    const locked = new Set(rnd() < 0.5 ? [0, 2, 6, 8] : [1, 3, 5, 7]);
    const values: Board = Array(81).fill(0);
    BOX_CELLS.forEach((cells, b) => {
      if (!locked.has(b)) for (const i of shuffle(cells, rnd).slice(0, perBox)) values[i] = solution[i];
    });
    for (const i of shuffle(CELLS, rnd)) {
      if (canFinishBox(values, locked)) break;
      const empty = BOX_CELLS[boxOf(i)].filter((j) => !values[j]).length;
      if (!locked.has(boxOf(i)) && !values[i] && empty > 2) values[i] = solution[i];
    }
    if (!canFinishBox(values, locked)) continue;
    return {
      level, values, solution, locked: [...locked], mine: [], notes: {}, lastDigits: {}, closedAt: {},
      keys: 0, hints: RULES.hints, mistakes: 0, secondsLeft: RULES.startSeconds,
      started: false, extraTimeUsed: false, over: false,
    };
  }
}

const canPlay = (g: Game, cell: number) => !g.over && !g.locked.includes(boxOf(cell)) && !g.values[cell];

export function toggleNote(g: Game, cell: number, digit: number): boolean {
  if (!canPlay(g, cell)) return false;
  g.started = true;
  const n = g.notes[cell] ?? [];
  g.notes[cell] = n.includes(digit) ? n.filter((x) => x !== digit) : [...n, digit];
  return true;
}

export function place(g: Game, cell: number, digit: number, rnd: Rnd = Math.random): PlaceResult {
  if (!canPlay(g, cell)) return { kind: 'ignored' };
  g.started = true;
  if (g.solution[cell] !== digit) {
    // Another digit is fine too, as long as the visible board can still be completed.
    let other: Board | null = null;
    if ((candidates(g.values, cell) >> (digit - 1)) & 1) {
      const trial = [...g.values];
      trial[cell] = digit;
      other = solveRetry(trial, rnd);
    }
    if (!other) {
      g.mistakes++;
      if (!g.level) g.secondsLeft -= RULES.mistakeSeconds;
      return { kind: 'wrong', clash: PEERS[cell].some((p) => g.values[p] === digit) };
    }
    g.solution = other;
  }
  g.values[cell] = digit;
  g.mine.push(cell);
  delete g.notes[cell];
  for (const p of PEERS[cell]) if (g.notes[p]) g.notes[p] = g.notes[p].filter((x) => x !== digit);

  const box = boxOf(cell);
  if (!BOX_CELLS[box].every((i) => g.values[i])) return { kind: 'placed' };

  g.keys++;
  if (!g.level) g.secondsLeft += RULES.keySeconds;
  if (g.level && g.keys >= levelGoal(g.level)) {
    g.over = true;
    return { kind: 'won', closed: box };
  }
  const opened = swapBox(g, box, rnd);
  if (opened === null) {
    g.over = true;
    return { kind: 'stuck', closed: box };
  }
  return { kind: 'key', closed: box, opened };
}

/** Fills one digit for the player. Null when plain logic has nothing to offer. */
export function useHint(g: Game, rnd: Rnd = Math.random): { cell: number; digit: number; result: PlaceResult } | null {
  if (g.over || g.hints < 1) return null;
  const next = nextDeduction(g.values, new Set(g.locked));
  if (!next) return null;
  g.hints--;
  return { cell: next[0], digit: next[1], result: place(g, next[0], next[1], rnd) };
}

/**
 * Locks the finished box and opens another with new digits.
 *
 * The digits of a box are fully fixed by the other eight, so a box can only come back different
 * while some locked (still unseen) box in its row or column is free to change with it. Hence the
 * preference for boxes that have a locked neighbour in both.
 */
function swapBox(g: Game, finished: number, rnd: Rnd): number | null {
  const board = [...g.values];
  g.lastDigits[finished] = BOX_CELLS[finished].map((i) => g.values[i]);
  g.closedAt[finished] = g.keys;
  for (const i of BOX_CELLS[finished]) {
    board[i] = 0;
    delete g.notes[i];
  }
  const hidden = new Set([...g.locked, finished]);
  const visible = g.solution.map((d, i) => (hidden.has(boxOf(i)) ? 0 : d));

  const rank = new Map(
    g.locked.map((b) => {
      const rest = [...hidden].filter((x) => x !== b);
      const row = rest.some((x) => Math.floor(x / 3) === Math.floor(b / 3));
      const col = rest.some((x) => x % 3 === b % 3);
      const waited = g.keys - (g.closedAt[b] ?? -3);
      return [b, (row ? 5 : 0) + (col ? 5 : 0) + waited + rnd() * 3];
    }),
  );

  for (const box of [...g.locked].sort((a, b) => rank.get(b)! - rank.get(a)!)) {
    const cells = BOX_CELLS[box];
    const locked = new Set(hidden);
    locked.delete(box);
    const last = g.lastDigits[box];
    const changed = (s: Board) => (last ? cells.filter((i, k) => s[i] !== last[k]).length : 9);
    const options = Array.from({ length: 8 }, () => solve(visible, rnd))
      .filter((s): s is Board => s !== null)
      .sort((a, b) => changed(b) - changed(a))
      .slice(0, 3);
    for (let clues = openingClues(g); clues < 8; clues++) {
      for (const solution of options) {
        for (let k = 0; k < 4; k++) {
          const values = [...board];
          for (const i of shuffle(cells, rnd).slice(0, clues)) values[i] = solution[i];
          if (!canFinishBox(values, locked)) continue;
          g.values = values;
          g.solution = solution;
          g.locked = [...locked];
          g.mine = g.mine.filter((i) => boxOf(i) !== finished && boxOf(i) !== box);
          return box;
        }
      }
    }
  }
  return null;
}
