/**
 * Writes src/data/levels.json and src/data/daily.json: `npm run boards`.
 * A level is solved here step by step, by logic alone and with its locks, so none can get stuck. A daily
 * challenge is played through in several random orders.
 * Changing these files changes the levels people are in the middle of, so do it only on purpose.
 */
import { writeFileSync } from 'node:fs';
import {
  BOXES, BOX_CELLS, CELLS, ONLY_DIGIT, ONLY_IN_BOX, ONLY_IN_LINE, boardRnd, boxOf, effort, moves, shuffle, solveRetry,
} from '../src/engine';
import { RULES, makeStart, place, startGame, type Setup } from '../src/game';

const DAILY_ORDERS = 4;
/** Far more than the clock allows. */
const DAILY_KEYS = 30;
const STARTS = 16;

/** Plays in a random order. False if the game ever got stuck. */
function canPlay(setup: Setup, keys: number, order: number): boolean {
  const g = startGame(setup);
  const rnd = boardRnd(order, g.values, 1);
  for (;;) {
    const options = moves(g.values, new Set(g.locked));
    if (!options.length) return false;
    const [cell, digit] = options[Math.floor(rnd() * options.length)];
    const { kind } = place(g, cell, digit);
    if (kind === 'wrong') return false;
    if (g.keys >= keys) return true;
  }
}
const holds = (setup: Setup, keys: number, orders: number) =>
  Array.from({ length: orders }, (_, order) => canPlay(setup, keys, order)).every(Boolean);

const startEffort = (start: string) => {
  const board = [...start].map(Number);
  return effort(board, new Set(BOXES.filter((b) => BOX_CELLS[b].every((i) => !board[i]))));
};
/** Start boards from easy to hard. */
function starts(seed: number, attempt: number): string[] {
  return Array.from({ length: STARTS }, (_, k) => makeStart(3 + (k % 3), boardRnd(seed, [attempt, k])))
    .map((start) => ({ start, e: startEffort(start) }))
    .sort((a, b) => a.e - b.e)
    .map((x) => x.start);
}

// ---------- levels ----------
/** Every digit that these ways of seeing one can settle, opening a lock for each finished box. True if that solves it all. */
function solvable(start: number[], locks: number[], hardest: number): boolean {
  const locked = new Set(locks);
  const board = start.map((d, i) => (locked.has(boxOf(i)) ? 0 : d));
  for (let opened = 0; ; ) {
    const found = moves(board, locked).filter((m) => m[2] <= hardest);
    for (const [cell, digit] of found) board[cell] = digit;
    const finished = BOXES.filter((b) => BOX_CELLS[b].every((i) => board[i])).length;
    if (finished === 9) return true;
    if (finished > opened && opened < locks.length) {
      const box = locks[opened++];
      locked.delete(box);
      for (const i of BOX_CELLS[box]) board[i] = start[i];
    } else if (!found.length) return false;
  }
}
/** From an easy level to a hard one, 0 to 1. A new world begins a little easier than the last one ended. */
const curve = (level: number) => Math.floor((level - 1) / 20) / 9 * 0.8 + (((level - 1) % 20) / 19) * 0.2;
/** One lock for the whole first world, then more and more. */
const LOCKS = [1, 2, 2, 3, 3, 3, 4, 4, 5, 5];
/** Cells to fill in: a quick board at first, a full sudoku in the end. */
const emptyCells = (level: number) => Math.round(18 + 34 * curve(level) ** 0.75);

let rejected = 0;
const levels = [];
for (let level = 1; level <= 200; level++) {
  const world = Math.floor((level - 1) / 20);
  const hardest = world < 1 ? ONLY_IN_BOX : world < 3 ? ONLY_IN_LINE : ONLY_DIGIT;
  for (let attempt = 0; ; attempt++) {
    const rnd = boardRnd(level, [attempt]);
    const full = solveRetry(Array(81).fill(0), rnd, 50);
    if (!full) continue;
    const start = [...full];
    const locks = shuffle(BOXES, rnd).slice(0, LOCKS[world]);
    let empty = 0;
    const dig = (i: number) => {
      if (!start[i] || empty >= emptyCells(level)) return;
      start[i] = 0;
      if (solvable(start, locks, hardest)) empty++;
      else start[i] = full[i];
    };
    // Every box gets at least two empty cells, then the rest go anywhere.
    for (const b of BOXES) for (const i of shuffle(BOX_CELLS[b], rnd).slice(0, 2)) dig(i);
    for (const i of shuffle(CELLS, rnd)) if (BOX_CELLS[boxOf(i)].filter((c) => start[c]).length > 1) dig(i);
    if (empty < emptyCells(level) || BOX_CELLS.some((cells) => cells.filter((i) => !start[i]).length < 2)) { rejected++; continue; }
    levels.push({ difficulty: Number(curve(level).toFixed(2)), locks, start: start.join('') });
    break;
  }
}

const daily: string[] = [];
for (let i = 0; i < 366; i++) {
  for (let attempt = 0; ; attempt++) {
    const start = starts(1_000_000 + i, attempt)[4];
    const setup: Setup = { mode: 'daily', level: 0, day: '', seed: 1_000_000 + i, goal: 0, difficulty: null, seconds: RULES.dailySeconds, start };
    if (holds(setup, DAILY_KEYS, DAILY_ORDERS)) { daily.push(start); break; }
    rejected++;
  }
}
const lines = (items: unknown[]) => `[\n${items.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;
writeFileSync('src/data/levels.json', lines(levels));
writeFileSync('src/data/daily.json', lines(daily));
console.log({ levels: levels.length, daily: new Set(daily).size, rejected });
