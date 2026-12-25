/** Rules of Sudokeys. Plain serialisable state; the UI owns the clock and all drawing. */
import {
  BOXES, BOX_CELLS, CELLS, PEERS, boardRnd, boxOf, canFinishBox, candidates, nextDeduction, shuffle, solve, solveRetry,
  type Board, type Rnd,
} from './engine';

export const RULES = {
  hints: 3,
  adHints: 2,
  /** Endless and the daily challenge. */
  startSeconds: 180,
  keySeconds: 20,
  mistakeSeconds: 5,
  adSeconds: 60,
} as const;

export type Mode = 'level' | 'daily' | 'endless';

/** Where a game starts. Everything after it follows from the seed and the player's moves. */
export interface Setup {
  mode: Mode;
  /** The level's number, or 0. */
  level: number;
  /** The daily challenge's date, or ''. */
  day: string;
  seed: number;
  /** Keys that win the game, or 0 to play until the clock runs out. */
  goal: number;
  /** Clues in a newly opened box, or 0 for fewer and fewer as the keys add up. */
  clues: number;
  /** 0 for no clock. */
  seconds: number;
  /** 81 digits, 0 for empty. Locked boxes are entirely empty. */
  start: string;
}

export interface Game extends Setup {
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
  /** Seconds of play so far, without pauses. -1 when it isn't known (a game from version 0.1). */
  elapsed: number;
  /** The clock waits for the first digit. */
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

export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes < 3 ? 2 : 1);
export const endlessClues = (keys: number) => Math.max(2, 5 - Math.floor(keys / 4));

/** The board's own random numbers. Drawn afresh for each move, so a reload changes nothing. */
const rndOf = (g: Game) => boardRnd(g.seed, g.values, g.keys);

/** A start board with four locked boxes, on which some box can be finished. */
export function makeStart(perBox: number, rnd: Rnd): string {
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
    if (canFinishBox(values, locked)) return values.join('');
  }
}

export function startGame(setup: Setup): Game {
  const values = [...setup.start].map(Number);
  const locked = BOXES.filter((b) => BOX_CELLS[b].every((i) => !values[i]));
  const solution = solveRetry(values, boardRnd(setup.seed, values), 50);
  if (!solution) throw new Error('This start board has no solution');
  return {
    ...setup, values, solution, locked, mine: [], notes: {}, lastDigits: {}, closedAt: {},
    keys: 0, hints: RULES.hints, mistakes: 0, secondsLeft: setup.seconds, elapsed: 0,
    started: false, extraTimeUsed: false, over: false,
  };
}

export function endlessSetup(rnd: Rnd = Math.random): Setup {
  return {
    mode: 'endless', level: 0, day: '', seed: Math.floor(rnd() * 2 ** 31), goal: 0, clues: 0,
    seconds: RULES.startSeconds, start: makeStart(4, rnd),
  };
}

const canPlay = (g: Game, cell: number) => !g.over && !g.locked.includes(boxOf(cell)) && !g.values[cell];

export function toggleNote(g: Game, cell: number, digit: number): boolean {
  if (!canPlay(g, cell)) return false;
  g.started = true;
  const n = g.notes[cell] ?? [];
  g.notes[cell] = n.includes(digit) ? n.filter((x) => x !== digit) : [...n, digit];
  return true;
}

export function place(g: Game, cell: number, digit: number): PlaceResult {
  if (!canPlay(g, cell)) return { kind: 'ignored' };
  g.started = true;
  if (g.solution[cell] !== digit) {
    // Another digit is fine too, as long as the visible board can still be completed.
    let other: Board | null = null;
    if ((candidates(g.values, cell) >> (digit - 1)) & 1) {
      const trial = [...g.values];
      trial[cell] = digit;
      other = solveRetry(trial, rndOf(g));
    }
    if (!other) {
      g.mistakes++;
      if (g.seconds) g.secondsLeft -= RULES.mistakeSeconds;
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
  if (!g.goal) g.secondsLeft += RULES.keySeconds;
  if (g.goal && g.keys >= g.goal) {
    g.over = true;
    return { kind: 'won', closed: box };
  }
  const opened = swapBox(g, box);
  if (opened === null) {
    g.over = true;
    return { kind: 'stuck', closed: box };
  }
  return { kind: 'key', closed: box, opened };
}

/** Fills one digit for the player. Null when plain logic has nothing to offer. */
export function useHint(g: Game): { cell: number; digit: number; result: PlaceResult } | null {
  if (g.over || g.hints < 1) return null;
  const next = nextDeduction(g.values, new Set(g.locked));
  if (!next) return null;
  g.hints--;
  return { cell: next[0], digit: next[1], result: place(g, next[0], next[1]) };
}

/**
 * Locks the finished box and opens another with new digits.
 *
 * The digits of a box are fully fixed by the other eight, so a box can only come back different
 * while some locked (still unseen) box in its row or column is free to change with it. Hence the
 * preference for boxes that have a locked neighbour in both.
 */
function swapBox(g: Game, finished: number): number | null {
  const rnd = rndOf(g);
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
    for (let clues = g.clues || endlessClues(g.keys); clues < 9; clues++) {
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
