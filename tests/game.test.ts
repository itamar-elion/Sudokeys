import { describe, expect, it } from 'vitest';
import { BOX_CELLS, CELLS, PEERS, UNITS, moves, boardRnd, boxOf, candidates, solveRetry, unsettled, type Board, type Rnd } from '../src/engine';
import { RULES, chancesLeft, endlessSetup, guideGame, keySeconds, place, starsFor, startGame, useHint, type Game } from '../src/game';
import { DAILIES, LEVELS, WORLDS, dailyIndex, dailySetup, levelLocks, levelSetup, localDay } from '../src/levels';
import { insertRun, upgradeGame, upgradeProgress } from '../src/storage';

const seeded = (seed: number): Rnd => boardRnd(seed, []);
const isFull = (b: Board) => UNITS.every((u) => new Set(u.map((i) => b[i])).size === 9 && u.every((i) => b[i]));

function expectSound(g: Game): void {
  expect(g.locked).toHaveLength(g.mode === 'daily' ? 4 : 3);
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

/** Plays legal digits in a random order. */
function playOne(g: Game, rnd: Rnd) {
  const options = moves(g.values, new Set(g.locked));
  const [cell, digit] = options[Math.floor(rnd() * options.length)];
  return place(g, cell, digit);
}

describe('levels', () => {
  it('are ten worlds of twenty, with more locks and more to fill in', () => {
    expect([LEVELS, WORLDS]).toEqual([200, 10]);
    const empty = (n: number) => [...levelSetup(n).start].filter((d) => d === '0').length;
    expect(Array.from({ length: 20 }, (_, k) => levelLocks(k + 1))).toEqual(Array(20).fill(1));
    expect([levelLocks(21), levelLocks(200)]).toEqual([2, 5]);
    expect([empty(1), empty(200)]).toEqual([18, 52]);
    for (let n = 2; n <= 200; n++) expect(empty(n)).toBeGreaterThan(empty(n - 1) - 8);
  });
  it('are sudokus that logic alone solves, in any order, and every finished box opens a lock', () => {
    for (let level = 1; level <= LEVELS; level++) {
      const rnd = seeded(5000 + level);
      const g = startGame(levelSetup(level));
      const locks = g.locked.length;
      expect(isFull(g.solution)).toBe(true);
      while (!g.over) {
        const { kind } = playOne(g, rnd);
        expect(kind).toMatch(/placed|key|box|won/);
        expect(g.locked).toHaveLength(Math.max(0, locks - g.keys));
        for (const i of CELLS) if (g.locked.includes(boxOf(i))) expect(g.values[i]).toBe(0);
      }
      expect(g.values).toEqual(g.solution);
      expect([g.keys, g.mistakes]).toEqual([9, 0]);
    }
  }, 60_000);
  it('have no mistake where the board cannot tell yet', () => {
    let early = 0;
    for (let level = 100; level <= 200; level += 10) {
      const g = startGame(levelSetup(level));
      const open = unsettled(g.values, new Set(g.locked));
      for (const cell of open) {
        const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== g.solution[cell] && (candidates(g.values, cell) >> (d - 1)) & 1);
        if (!wrong) continue;
        expect(place(g, cell, wrong)).toEqual({ kind: 'early' });
        early++;
      }
      expect(g.mistakes).toBe(0);
      expect(g.values.every((d) => !d || d > 0)).toBe(true);
    }
    expect(early).toBeGreaterThan(20);
  });
  it('go the same way for the same moves, and after a reload', () => {
    const [a, b] = [startGame(levelSetup(150)), startGame(levelSetup(150))];
    let copy = b;
    const rnd = seeded(9);
    while (!a.over) {
      const options = moves(a.values, new Set(a.locked));
      const [cell, digit] = options[Math.floor(rnd() * options.length)];
      place(a, cell, digit);
      copy = JSON.parse(JSON.stringify(copy)) as Game;
      place(copy, cell, digit);
      expect(copy).toEqual(JSON.parse(JSON.stringify(a)));
    }
  });
  it('give stars by mistakes', () => {
    expect([0, 1, 2, 3, 9].map(starsFor)).toEqual([3, 2, 2, 1, 1]);
  });
});

describe('daily challenge', () => {
  it('has a year of different boards, then starts over', () => {
    expect(DAILIES).toBe(366);
    const day = (n: number) => new Date(Date.UTC(2026, 11, 25 + n)).toISOString().slice(0, 10);
    expect(new Set(Array.from({ length: 366 }, (_, n) => dailySetup(day(n)).start)).size).toBe(366);
    expect(dailyIndex(day(366))).toBe(dailyIndex(day(0)));
    expect(dailyIndex('2026-12-24')).toBe(365);
  });
  it('uses the date on the player\'s own calendar', () => {
    expect(localDay(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
  it('can be played far past what the clock allows', () => {
    for (let n = 0; n < 366; n += 30) {
      const g = startGame(dailySetup(new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10)));
      const rnd = seeded(n);
      while (g.keys < 40) expect(playOne(g, rnd).kind).toMatch(/placed|key/);
    }
  });
});

describe('endless', () => {
  it('keeps going, stays sound, and brings boxes back changed', () => {
    const rnd = seeded(7);
    const g = startGame(endlessSetup(rnd));
    const seen: Record<number, string> = {};
    let repeats = 0;
    while (g.keys < 150) {
      expectSound(g);
      g.hints = 1;
      const h = useHint(g)!;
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
  it('adds time for a key, which the daily challenge never does', () => {
    const d = startGame(dailySetup('2027-03-03'));
    while (!d.keys) { d.hints = 1; useHint(d); }
    expect(d.secondsLeft).toBe(300);
    const rnd = seeded(3);
    const g = startGame(endlessSetup(rnd));
    while (!g.keys) { g.hints = 1; useHint(g); }
    expect(g.secondsLeft).toBe(RULES.startSeconds + keySeconds(1));
  });
});

describe('placing digits', () => {
  const emptyCell = (g: Game) => CELLS.find((i) => !g.values[i] && !g.locked.includes(boxOf(i)))!;

  const clash = (g: Game, cell: number) => place(g, cell, g.values[PEERS[cell].find((p) => g.values[p])!]);

  it('refuses a clash, and ends a run against the clock at the third', () => {
    for (const setup of [endlessSetup(seeded(1)), dailySetup('2027-01-01')]) {
      const g = startGame(setup);
      const cell = emptyCell(g);
      expect(clash(g, cell)).toEqual({ kind: 'wrong', clash: true });
      expect(g.values[cell]).toBe(0);
      expect([g.mistakes, chancesLeft(g), g.over, g.secondsLeft]).toEqual([1, 2, false, setup.seconds]);
      clash(g, cell);
      expect(g.over).toBe(false);
      clash(g, cell);
      expect([chancesLeft(g), g.over]).toEqual([0, true]);
      expect(clash(g, cell).kind).toBe('ignored');
    }
  });
  it('never ends a level for mistakes', () => {
    const g = startGame(levelSetup(1));
    for (let k = 0; k < 9; k++) clash(g, emptyCell(g));
    expect([g.mistakes, chancesLeft(g), g.over]).toEqual([9, null, false]);
  });
  it('accepts any digit that still leaves a solvable board', () => {
    let accepted = 0;
    for (let s = 0; s < 30; s++) {
      const rnd = seeded(s);
      const g = startGame(endlessSetup(rnd));
      for (const cell of CELLS) {
        if (g.values[cell] || g.locked.includes(boxOf(cell)) || BOX_CELLS[boxOf(cell)].filter((i) => !g.values[i]).length < 2) continue;
        const other = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== g.solution[cell] && (candidates(g.values, cell) >> (d - 1)) & 1);
        if (!other) continue;
        const result = place(g, cell, other);
        if (result.kind === 'placed') {
          expect(result.free).toBe(true);
          accepted++;
        }
        expectSound(g);
        break;
      }
    }
    expect(accepted).toBeGreaterThan(0);
  });
  it('ignores filled and locked cells', () => {
    const g = startGame(levelSetup(1));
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

it('carries on games and stars from version 0.1', () => {
  const values = Array(81).fill(0);
  // Levels were played by other rules until each became one sudoku.
  expect(upgradeGame({ level: 5, keys: 2, values })).toBeNull();
  expect(upgradeGame({ ...startGame(levelSetup(5)), locks: undefined })).toBeNull();
  expect(upgradeGame(startGame(levelSetup(5)))).toMatchObject({ level: 5, goal: 9 });
  expect(upgradeGame({ level: 0, keys: 2, values })).toMatchObject({ mode: 'endless', goal: 0, seconds: 180 });
  // A run from before the three chances gets all of them. A level keeps its count.
  const before = { ...startGame(dailySetup('2027-01-01')), rules: undefined, mistakes: 5 } as unknown as Game;
  expect(upgradeGame(before)).toMatchObject({ mistakes: 0, over: false });
  expect(upgradeGame(upgradeGame({ ...before, mistakes: 2, rules: 2 }))).toMatchObject({ mistakes: 2 });
  expect(upgradeGame({ ...before, ...levelSetup(3), mistakes: 5 })).toMatchObject({ mistakes: 5 });
  const stars = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 2]));
  expect(upgradeProgress(null, stars, 77)).toEqual({ stars, times: {}, finishedAt: { 1: 77 }, opened: [] });
});

it('starts the guide two digits away from a key, in a level and against the clock', () => {
  for (const setup of [levelSetup(1), dailySetup('2027-01-01')]) {
    const { game, box } = guideGame(setup);
    expect(BOX_CELLS[box].filter((i) => !game.values[i])).toHaveLength(2);
    game.hints = 2;
    useHint(game);
    expect(useHint(game)?.result).toMatchObject({ kind: 'key', closed: box });
  }
});

it('makes keys worth less and less time, but never nothing', () => {
  const all = Array.from({ length: 200 }, (_, k) => keySeconds(k + 1));
  expect(all[0]).toBeLessThanOrEqual(18);
  expect(all.every((s, i) => s >= 3 && (!i || s <= all[i - 1]))).toBe(true);
});

it('starts Endless with three locks, one in every row and column of boxes', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { locked } = startGame(endlessSetup(seeded(seed)));
    expect([locked.length, new Set(locked.map((b) => b % 3)).size, new Set(locked.map((b) => Math.floor(b / 3))).size]).toEqual([3, 3, 3]);
  }
});
