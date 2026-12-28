/** Rules of Sudokeys. Plain serialisable state; the UI owns the clock and all drawing. */
import {
  BOXES, BOX_CELLS, CELLS, PEERS, boardRnd, boxOf, canFinishBox, candidates, effort, nextDeduction, shuffle, solve, solveRetry, unsettled,
  type Board, type Rnd,
} from './engine';

import type { Combo } from './xp';

export const RULES = {
  hints: 3,
  /** Mistakes that end a run against the clock. In a level they only cost stars. */
  chances: 3,
  adHints: 2,
  /** How many times in a game someone without ads gets those hints at once. */
  freeRefills: 3,
  /** Endless starts with this much, and keys add to it. */
  startSeconds: 180,
  /** The daily challenge's whole time, the same for everyone. */
  dailySeconds: 300,
  adSeconds: 60,
} as const;

export type Mode = 'level' | 'daily' | 'endless' | 'guide';

/** Where a game starts. Everything after it follows from the seed and the player's moves. */
export interface Setup {
  mode: Mode;
  /** The level's number, or 0. */
  level: number;
  /** The daily challenge's date, or ''. */
  day: string;
  seed: number;
  /** Finished boxes that win the game (all nine in a level), or 0 to play until the clock runs out. */
  goal: number;
  /** How hard the boxes that open are, from 0 to 1. Null for harder and harder as the keys add up. */
  difficulty: number | null;
  /** 0 for no clock. */
  seconds: number;
  /** 81 digits, 0 for empty. Against the clock, the boxes that are entirely empty are locked. */
  start: string;
  /**
   * Levels only. A level is one sudoku with one solution, and these of its boxes are locked at first, in the
   * order they open. `start` has their clues too.
   */
  locks?: number[];
}

/**
 * What happened in a run against the clock, for the server to check. Times are seconds of play.
 * d: a digit, h: a digit from a hint, x: a mistake, v: a video, k: the box that opened and its nine cells.
 */
export type LogEntry =
  | ['d' | 'h', at: number, cell: number, digit: number]
  | ['x', at: number]
  | ['v', at: number, reward: 'hints' | 'time']
  | ['k', opened: number, cells: string];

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
  keys: number;
  hints: number;
  mistakes: number;
  /** The rules this game is played by. Runs from before the three chances have none. */
  rules: number;
  secondsLeft: number;
  /** Seconds of play so far, without pauses. -1 when it isn't known (a game from version 0.1). */
  elapsed: number;
  /** The clock waits for the first digit. */
  started: boolean;
  extraTimeUsed: boolean;
  /** Hints that came without a video, for a player who paid for no ads. */
  freeRefills?: number;
  over: boolean;
  log: LogEntry[];
  /** How many keys a friend got from the same start, in a challenge. */
  duel?: number;
  /** The combo and the XP so far. Only the app keeps one. */
  combo?: Combo;
  /** The server's number for this run: '' before it is asked for, '-' without one. */
  run: string;
}

export type PlaceResult =
  | { kind: 'ignored' }
  | { kind: 'wrong'; clash: boolean }
  /** `free`: against the clock, where another digit would have been just as good. */
  | { kind: 'placed'; free?: true }
  | { kind: 'key'; closed: number; opened: number }
  /** Levels only: a finished box when no lock is left. */
  | { kind: 'box'; closed: number }
  /** Levels only: a digit that can't be told from others yet. */
  | { kind: 'early' }
  | { kind: 'won'; closed: number };

export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes < 3 ? 2 : 1);
/** Against the clock, boxes reach full difficulty at this many keys, and by then a key adds less time. */
const RAMP_KEYS = 18;
export const rampedDifficulty = (keys: number) => Math.min(1, keys / RAMP_KEYS);
/** Endless only. Seconds that the key with this number adds: 18 at first, 8 at full difficulty, then slowly less, so every run ends. */
export const keySeconds = (key: number) =>
  Math.max(3, Math.round(key <= RAMP_KEYS ? 18 - 10 * rampedDifficulty(key) : 8 - (key - RAMP_KEYS) / 6));

/** The board's own random numbers. Drawn afresh for each move, so a reload changes nothing. */
const rndOf = (g: Game) => boardRnd(g.seed, g.values, g.keys);

export const CURRENT_RULES = 2;
/** Mistakes left before the run ends, or null where they don't end it. */
export const chancesLeft = (g: Game) => (g.seconds ? Math.max(0, RULES.chances - g.mistakes) : null);

/** Where the locks of a start board can be: four of them, or three with one in every row and column of boxes. */
export const LOCKS = {
  4: [[0, 2, 6, 8], [1, 3, 5, 7]],
  3: [[0, 4, 8], [0, 5, 7], [1, 3, 8], [1, 5, 6], [2, 3, 7], [2, 4, 6]],
};
/** A start board with some locked boxes, on which some box can be finished. */
export function makeStart(perBox: number, rnd: Rnd, locks: 3 | 4 = 4): string {
  for (;;) {
    const solution = solveRetry(Array(81).fill(0), rnd, 50);
    if (!solution) continue;
    const locked = new Set(LOCKS[locks][Math.floor(rnd() * LOCKS[locks].length)]);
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
  const locked = setup.locks ? [...setup.locks] : BOXES.filter((b) => BOX_CELLS[b].every((i) => !values[i]));
  const solution = solveRetry(values, boardRnd(setup.seed, values), 50);
  for (const b of locked) for (const i of BOX_CELLS[b]) values[i] = 0;
  if (!solution) throw new Error('This start board has no solution');
  return {
    ...setup, values, solution, locked, mine: [], notes: {}, lastDigits: {},
    keys: 0, hints: RULES.hints, mistakes: 0, rules: CURRENT_RULES, secondsLeft: setup.seconds, elapsed: 0,
    started: false, extraTimeUsed: false, over: false, log: [], run: '',
  };
}

/** An Endless run that anyone can start again from its number: the same board, and the same boxes for the same moves. */
export const runFrom = (seed: number): Setup => ({ ...endlessSetup(boardRnd(seed, [3])), seed });
/** Three locks: more to fill in for a key than with four, and a box still hardly ever comes back as it was. */
export function endlessSetup(rnd: Rnd = Math.random): Setup {
  return {
    mode: 'endless', level: 0, day: '', seed: Math.floor(rnd() * 2 ** 31), goal: 0, difficulty: null,
    seconds: RULES.startSeconds, start: makeStart(4, rnd, 3),
  };
}

/** A first board with a box that needs only two more digits. Returns that box too. */
export function guideGame(from: Setup): { game: Game; box: number } {
  const g = startGame({ ...from, mode: 'guide', level: 0, goal: 0, seconds: 0 });
  const locked = new Set(g.locked);
  const v = [...g.values];
  const order: number[] = [];
  let box = -1;
  while (box < 0) {
    const [cell, digit] = nextDeduction(v, locked)!;
    v[cell] = digit;
    order.push(cell);
    if (BOX_CELLS[boxOf(cell)].every((i) => v[i])) box = boxOf(cell);
  }
  // Fill in everything up to the last two digits.
  for (const cell of order.slice(0, -2)) g.values[cell] = v[cell];
  g.solution = solveRetry(g.values, rndOf(g), 50)!;
  return { game: g, box };
}

const canPlay = (g: Game, cell: number) => !g.over && !g.locked.includes(boxOf(cell)) && !g.values[cell];

export function toggleNote(g: Game, cell: number, digit: number): boolean {
  if (!canPlay(g, cell)) return false;
  g.started = true;
  const n = g.notes[cell] ?? [];
  g.notes[cell] = n.includes(digit) ? n.filter((x) => x !== digit) : [...n, digit];
  return true;
}

const at = (g: Game) => Math.round(Math.max(0, g.elapsed) * 10) / 10;
export function logVideo(g: Game, reward: 'hints' | 'time'): void {
  if (g.seconds) g.log.push(['v', at(g), reward]);
}

/** More hints with no video. False once a game has had its share: without an end to them, hints could win every table and level. */
export function freeHints(g: Game): boolean {
  const used = g.freeRefills ?? 0;
  if (used >= RULES.freeRefills) return false;
  g.freeRefills = used + 1;
  g.hints += RULES.adHints;
  logVideo(g, 'hints');
  return true;
}

/** Could another digit go in this cell too? Against the clock, boxes that are still locked change to fit. */
function isFree(g: Game, cell: number, digit: number): boolean {
  if (g.locks || !unsettled(g.values, new Set(g.locked)).includes(cell)) return false;
  const others = candidates(g.values, cell) & ~(1 << (digit - 1));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].some((d) => {
    if (!((others >> (d - 1)) & 1)) return false;
    const trial = [...g.values];
    trial[cell] = d;
    return !!solve(trial, rndOf(g));
  });
}

export function place(g: Game, cell: number, digit: number, hinted = false): PlaceResult {
  if (!canPlay(g, cell)) return { kind: 'ignored' };
  g.started = true;
  if (g.locks && g.solution[cell] !== digit) {
    // The digit may look right as long as the clues that rule it out are behind a lock. That is no mistake.
    if ((candidates(g.values, cell) >> (digit - 1)) & 1 && unsettled(g.values, new Set(g.locked)).includes(cell)) return { kind: 'early' };
    g.mistakes++;
    return { kind: 'wrong', clash: PEERS[cell].some((p) => g.values[p] === digit) };
  }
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
      if (chancesLeft(g) === 0) g.over = true;
      if (g.seconds) g.log.push(['x', at(g)]);
      return { kind: 'wrong', clash: PEERS[cell].some((p) => g.values[p] === digit) };
    }
    g.solution = other;
  }
  const free = isFree(g, cell, digit);
  g.values[cell] = digit;
  if (g.seconds) g.log.push([hinted ? 'h' : 'd', at(g), cell, digit]);
  g.mine.push(cell);
  delete g.notes[cell];
  for (const p of PEERS[cell]) if (g.notes[p]) g.notes[p] = g.notes[p].filter((x) => x !== digit);

  const box = boxOf(cell);
  if (!BOX_CELLS[box].every((i) => g.values[i])) return free ? { kind: 'placed', free } : { kind: 'placed' };

  g.keys++;
  if (g.mode === 'endless') g.secondsLeft += keySeconds(g.keys);
  if (g.goal && g.keys >= g.goal) {
    g.over = true;
    return { kind: 'won', closed: box };
  }
  if (g.locks) {
    // The finished box stays, and its key opens the next lock.
    const next = g.locked.shift();
    if (next === undefined) return { kind: 'box', closed: box };
    for (const i of BOX_CELLS[next]) g.values[i] = Number(g.start[i]);
    return { kind: 'key', closed: box, opened: next };
  }
  const opened = swapBox(g, box);
  if (g.seconds) g.log.push(['k', opened, BOX_CELLS[opened].map((i) => g.values[i]).join('')]);
  return { kind: 'key', closed: box, opened };
}

/** Fills one digit for the player. Null when plain logic has nothing to offer. */
export function useHint(g: Game): { cell: number; digit: number; result: PlaceResult } | null {
  if (g.over || g.hints < 1) return null;
  const next = nextDeduction(g.values, new Set(g.locked));
  if (!next) return null;
  g.hints--;
  return { cell: next[0], digit: next[1], result: place(g, next[0], next[1], true) };
}

/** How many different ways of opening each locked box are weighed. */
const TRIES = 4;
/** A box that comes back with fewer changed digits than this feels like the same box. */
const CHANGED = 3;

/**
 * Locks the finished box and opens another with new digits.
 *
 * The digits of a box are fully fixed by the other eight, so a box can only come back different
 * while some locked (still unseen) box in its row or column is free to change with it. So every locked
 * box is tried with several solutions, each with as few clues as still let some box be finished, and
 * the opening that asks for the wanted effort is taken.
 */
function swapBox(g: Game, finished: number): number {
  const rnd = rndOf(g);
  const board = [...g.values];
  g.lastDigits[finished] = BOX_CELLS[finished].map((i) => g.values[i]);
  for (const i of BOX_CELLS[finished]) {
    board[i] = 0;
    delete g.notes[i];
  }
  const hidden = new Set([...g.locked, finished]);
  const visible = g.solution.map((d, i) => (hidden.has(boxOf(i)) ? 0 : d));

  interface Opening { box: number; values: Board; solution: Board; locked: Set<number>; effort: number; fresh: boolean }
  const openings: Opening[] = [];
  for (const box of [...g.locked].sort((a, b) => a - b)) {
    const cells = BOX_CELLS[box];
    const locked = new Set(hidden);
    locked.delete(box);
    const last = g.lastDigits[box];
    for (let k = 0; k < TRIES; k++) {
      // The solution at hand always fits, if the search for another one gives up. So a game can't get stuck:
      // whatever the board, the last empty cell of a new box can be worked out.
      const solution = solve(visible, rnd) ?? g.solution;
      const values = [...board];
      for (const i of cells) values[i] = solution[i];
      let clues = 9;
      for (const i of shuffle(cells, rnd)) {
        if (clues <= 2) break;
        values[i] = 0;
        // With every cell filled the box would count as finished, so that never passes for an answer.
        if (canFinishBox(values, locked)) clues--;
        else values[i] = solution[i];
      }
      openings.push({
        box, values, solution, locked, effort: effort(values, locked),
        fresh: !last || cells.filter((i, n) => solution[i] !== last[n]).length >= CHANGED,
      });
    }
  }
  const fresh = openings.filter((o) => o.fresh);
  const pool = (fresh.length ? fresh : openings).sort((a, b) => a.effort - b.effort);
  const pick = pool[Math.round((g.difficulty ?? rampedDifficulty(g.keys)) * (pool.length - 1))];
  g.values = pick.values;
  g.solution = pick.solution;
  g.locked = [...pick.locked];
  g.mine = g.mine.filter((i) => boxOf(i) !== finished && boxOf(i) !== pick.box);
  return pick.box;
}
