/**
 * Writes src/data/levels.json and src/data/daily.json: `npm run boards`.
 * Every board is played through in several random orders, and one that ever gets stuck is replaced.
 * Changing these files changes the levels people are in the middle of, so do it only on purpose.
 */
import { writeFileSync } from 'node:fs';
import { BOXES, BOX_CELLS, boardRnd, effort, moves } from '../src/engine';
import { RULES, makeStart, place, startGame, type Setup } from '../src/game';

const LEVEL_ORDERS = 10;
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
    if (kind === 'stuck' || kind === 'wrong') return false;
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

/** Harder from world to world, and inside each world too. A new world begins a little easier than the last one ended. */
const curve = (world: number, step: number) => (world / 9) * 0.75 + (step / 19) * 0.25;

let rejected = 0;
const levels = [];
for (let level = 1; level <= 200; level++) {
  const world = Math.floor((level - 1) / 20);
  const step = (level - 1) % 20;
  const difficulty = Number(curve(world, step).toFixed(2));
  const goal = Math.round(3 + world * 0.4 + (step / 19) * 3);
  for (let attempt = 0; ; attempt++) {
    const start = starts(level, attempt)[Math.round(difficulty * (STARTS - 1))];
    const setup: Setup = { mode: 'level', level, day: '', seed: level, goal, difficulty, seconds: 0, start };
    if (!holds(setup, goal, LEVEL_ORDERS)) { rejected++; continue; }
    levels.push({ goal, difficulty, start });
    break;
  }
}

const daily: string[] = [];
for (let i = 0; i < 366; i++) {
  for (let attempt = 0; ; attempt++) {
    const start = starts(1_000_000 + i, attempt)[4];
    const setup: Setup = { mode: 'daily', level: 0, day: '', seed: 1_000_000 + i, goal: 0, difficulty: null, seconds: RULES.startSeconds, start };
    if (holds(setup, DAILY_KEYS, DAILY_ORDERS)) { daily.push(start); break; }
    rejected++;
  }
}
const lines = (items: unknown[]) => `[\n${items.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;
writeFileSync('src/data/levels.json', lines(levels));
writeFileSync('src/data/daily.json', lines(daily));
console.log({ levels: levels.length, daily: new Set(daily).size, rejected });
