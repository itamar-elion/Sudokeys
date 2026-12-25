/**
 * Writes src/data/levels.json and src/data/daily.json: `npm run boards`.
 * Every board is played through in several random orders, and one that ever gets stuck is replaced.
 * Changing these files changes the levels people are in the middle of, so do it only on purpose.
 */
import { writeFileSync } from 'node:fs';
import { allDeductions, boardRnd } from '../src/engine';
import { RULES, makeStart, place, startGame, type Setup } from '../src/game';

const ORDERS = 12;
const DAILY_KEYS = 40;

/** Digits a flawless player fills in to reach `keys`, or null if the game got stuck. */
function play(setup: Setup, keys: number, order: number): number | null {
  const g = startGame(setup);
  const rnd = boardRnd(order, g.values, 1);
  for (let digits = 1; ; digits++) {
    const options = allDeductions(g.values, new Set(g.locked));
    if (!options.length) return null;
    const { kind } = place(g, ...options[Math.floor(rnd() * options.length)]);
    if (kind === 'stuck' || kind === 'wrong') return null;
    if (g.keys >= keys) return digits;
  }
}
function digitsNeeded(setup: Setup, keys: number): number[] | null {
  const all: number[] = [];
  for (let order = 0; order < ORDERS; order++) {
    const n = play(setup, keys, order);
    if (n === null) return null;
    all.push(n);
  }
  return all.sort((a, b) => a - b);
}

let rejected = 0;
const levels = [];
for (let level = 1; level <= 200; level++) {
  const world = Math.floor((level - 1) / 20);
  const step = (level - 1) % 20;
  const goal = Math.round(3 + world * 0.5 + step * 0.25);
  const clues = Math.max(2, Math.round(6 - world * 0.3 - step * 0.06));
  for (let attempt = 0; ; attempt++) {
    const start = makeStart(Math.max(3, 5 - Math.floor(world / 3)), boardRnd(level, [attempt]));
    const setup: Setup = { mode: 'level', level, day: '', seed: level, goal, clues, seconds: 0, start };
    const digits = digitsNeeded(setup, goal);
    if (!digits) { rejected++; continue; }
    levels.push({ goal, clues, start });
    if (step === 0 || step === 19) console.log({ level, goal, clues, digits: `${digits[0]}-${digits.at(-1)}` });
    break;
  }
}

const daily: string[] = [];
for (let i = 0; i < 366; i++) {
  for (let attempt = 0; ; attempt++) {
    const start = makeStart(4, boardRnd(1_000_000 + i, [attempt]));
    const setup: Setup = { mode: 'daily', level: 0, day: '', seed: 1_000_000 + i, goal: 0, clues: 0, seconds: RULES.startSeconds, start };
    if (digitsNeeded(setup, DAILY_KEYS)) { daily.push(start); break; }
    rejected++;
  }
}
const lines = (items: unknown[]) => `[\n${items.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`;
writeFileSync('src/data/levels.json', lines(levels));
writeFileSync('src/data/daily.json', lines(daily));
console.log({ levels: levels.length, daily: new Set(daily).size, rejected });
