import { describe, expect, it } from 'vitest';
import { BOX_CELLS, CELLS, PEERS, UNITS, boxOf, candidates, solveRetry, type Board, type Rnd } from '../src/engine';
import { LEVELS, RULES, createGame, levelGoal, place, starsFor, useHint, type Game } from '../src/game';
import { insertRun } from '../src/storage';

/** Repeatable random numbers (mulberry32). */
const seeded = (seed: number): Rnd => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const isFull = (b: Board) => UNITS.every((u) => new Set(u.map((i) => b[i])).size === 9 && u.every((i) => b[i]));

function expectSound(g: Game): void {
  expect(g.locked).toHaveLength(4);
  expect(isFull(g.solution)).toBe(true);
  for (const i of CELLS) {
    if (g.locked.includes(boxOf(i))) expect(g.values[i]).toBe(0);
    else if (g.values[i]) expect(g.values[i]).toBe(g.solution[i]);
  }
}

describe('engine', () => {
  it('makes full valid boards', () => {
    for (let s = 0; s < 20; s++) expect(isFull(solveRetry(Array(81).fill(0), seeded(s), 50)!)).toBe(true);
  });
});

describe('levels', () => {
  it('can all be won with plain logic', () => {
    for (let level = 1; level <= LEVELS; level++) {
      const rnd = seeded(level);
      const g = createGame(level, rnd);
      while (!g.over) {
        expectSound(g);
        g.hints = 1;
        expect(useHint(g, rnd)?.result.kind).toMatch(/placed|key|won/);
      }
      expect(g.keys).toBe(levelGoal(level));
    }
  });
  it('gives stars by mistakes', () => {
    expect([0, 1, 2, 3, 9].map(starsFor)).toEqual([3, 2, 2, 1, 1]);
  });
});

describe('endless', () => {
  it('keeps going, stays sound, and brings boxes back changed', () => {
    const rnd = seeded(7);
    const g = createGame(0, rnd);
    const seen: Record<number, string> = {};
    let repeats = 0;
    while (g.keys < 150) {
      expectSound(g);
      g.hints = 1;
      const h = useHint(g, rnd)!;
      if (h.result.kind !== 'key') {
        expect(h.result.kind).toBe('placed');
        continue;
      }
      const { closed } = h.result;
      const digits = g.lastDigits[closed].join('');
      if (seen[closed] === digits) repeats++;
      seen[closed] = digits;
    }
    expect(repeats).toBeLessThan(15);
  });
  it('adds time for a key', () => {
    const rnd = seeded(3);
    const g = createGame(0, rnd);
    while (!g.keys) { g.hints = 1; useHint(g, rnd); }
    expect(g.secondsLeft).toBe(RULES.startSeconds + RULES.keySeconds);
  });
});

describe('placing digits', () => {
  const emptyCell = (g: Game) => CELLS.find((i) => !g.values[i] && !g.locked.includes(boxOf(i)))!;

  it('refuses a clash and charges for it', () => {
    const g = createGame(0, seeded(1));
    const cell = emptyCell(g);
    const digit = g.values[PEERS[cell].find((p) => g.values[p])!];
    expect(place(g, cell, digit)).toEqual({ kind: 'wrong', clash: true });
    expect(g.values[cell]).toBe(0);
    expect(g.mistakes).toBe(1);
    expect(g.secondsLeft).toBe(RULES.startSeconds - RULES.mistakeSeconds);
  });
  it('accepts any digit that still leaves a solvable board', () => {
    let accepted = 0;
    for (let s = 0; s < 30; s++) {
      const rnd = seeded(s);
      const g = createGame(0, rnd);
      for (const cell of CELLS) {
        if (g.values[cell] || g.locked.includes(boxOf(cell)) || BOX_CELLS[boxOf(cell)].filter((i) => !g.values[i]).length < 2) continue;
        const other = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== g.solution[cell] && (candidates(g.values, cell) >> (d - 1)) & 1);
        if (!other) continue;
        if (place(g, cell, other, rnd).kind === 'placed') accepted++;
        expectSound(g);
        break;
      }
    }
    expect(accepted).toBeGreaterThan(0);
  });
  it('ignores filled and locked cells', () => {
    const g = createGame(1, seeded(2));
    expect(place(g, BOX_CELLS[g.locked[0]][0], 5).kind).toBe('ignored');
    expect(place(g, g.values.findIndex(Boolean), 5).kind).toBe('ignored');
    expect(g.mistakes).toBe(0);
  });
});

it('keeps the ten best runs, best first', () => {
  let runs = [] as { keys: number; at: number }[];
  for (let i = 1; i <= 12; i++) runs = insertRun(runs, { keys: i, at: i });
  expect(runs.map((r) => r.keys)).toEqual([12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
});
