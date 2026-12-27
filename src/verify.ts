/**
 * Checks a finished run from its log. Runs on the server, so it only follows what happened and never
 * searches for solutions: that keeps it well inside the free plan's 10 ms of processor time.
 */
import { BOXES, BOX_CELLS, PEERS, boxOf } from './engine';
import { LOCKS, RULES, keySeconds, type LogEntry } from './game';

export interface Claim { mode: 'daily' | 'endless'; start: string; log: LogEntry[] }
export type Verdict = { ok: true; keys: number; mistakes: number; seconds: number } | { ok: false; why: string };

/** Nobody keeps up more digits a second than this over a whole run. */
const MIN_SECONDS_PER_DIGIT = 0.4;
/** The clock is drawn five times a second, so a digit can land just after zero. */
const SLACK = 1.5;
/** Endless used to start with four locks too, and builds that do are still in use. */
const LOCKED_AT_START = { daily: LOCKS[4], endless: [...LOCKS[3], ...LOCKS[4]] };
export const MAX_LOG = 5000;

const no = (why: string): Verdict => ({ ok: false, why });
const whole = (x: unknown, from: number, to: number): x is number => Number.isInteger(x) && (x as number) >= from && (x as number) <= to;

export function verifyRun(claim: Claim): Verdict {
  const { mode, start, log } = claim;
  if (typeof start !== 'string' || !/^\d{81}$/.test(start)) return no('start');
  if (!Array.isArray(log) || log.length > MAX_LOG) return no('log');
  const board = [...start].map(Number);
  const fits = (cell: number, digit: number) => PEERS[cell].every((p) => board[p] !== digit);
  const filled = (box: number) => BOX_CELLS[box].filter((i) => board[i]).length;

  const locked = new Set(BOXES.filter((b) => !filled(b)));
  if (!LOCKED_AT_START[mode].some((x) => x.join() === [...locked].join())) return no('start locks');
  if (BOXES.some((b) => filled(b) > 7) || board.some((d, i) => d && !fits(i, d))) return no('start board');

  let keys = 0;
  let mistakes = 0;
  /** Clues in all the boxes that opened. */
  let given = 0;
  let hints = RULES.hints as number;
  let digits = 0;
  let timeVideo = false;
  let now = 0;
  /** The moment the clock runs out, in seconds of play. */
  let end: number = mode === 'daily' ? RULES.dailySeconds : RULES.startSeconds;
  /** A box that was just finished and still has to be swapped. */
  let finished = -1;

  for (const e of log) {
    if (!Array.isArray(e)) return no('entry');
    if (finished >= 0 && e[0] !== 'k') return no('swap missing');
    if (e[0] === 'k') {
      const [, opened, inside] = e;
      if (finished < 0 || !whole(opened, 0, 8) || !locked.has(opened)) return no('swap');
      if (typeof inside !== 'string' || !/^\d{9}$/.test(inside)) return no('new box');
      for (const i of BOX_CELLS[finished]) board[i] = 0;
      locked.add(finished);
      locked.delete(opened);
      const clues = [...inside].filter((d) => d !== '0').length;
      // The game digs out as many clues as it can. Over 150 honest runs a box had 7 at most once it got hard,
      // and a run never drifted more than 14 clues above 5.8 a box.
      given += clues;
      if (clues < 2 || clues > (keys > 18 ? 7 : 8) || given > 5.8 * keys + 20) return no('clues');
      for (let k = 0; k < 9; k++) {
        const d = Number(inside[k]);
        const cell = BOX_CELLS[opened][k];
        if (d && !fits(cell, d)) return no('new box clashes');
        board[cell] = d;
      }
      finished = -1;
      continue;
    }
    if (mistakes >= RULES.chances) return no('after the last chance');
    const at = e[1];
    if (typeof at !== 'number' || !Number.isFinite(at) || at < now) return no('time');
    now = at;
    if (e[0] === 'v') {
      if (mode === 'daily') return no('video');
      if (e[2] === 'hints') hints += RULES.adHints;
      else if (e[2] === 'time' && !timeVideo && now >= end - SLACK) {
        timeVideo = true;
        end = now + RULES.adSeconds;
      } else return no('video');
      continue;
    }
    if (now > end + SLACK) return no('after the clock');
    if (e[0] === 'x') {
      mistakes++;
      continue;
    }
    if (e[0] !== 'd' && e[0] !== 'h') return no('entry');
    const [, , cell, digit] = e;
    if (!whole(cell, 0, 80) || !whole(digit, 1, 9)) return no('digit');
    if (board[cell] || locked.has(boxOf(cell)) || !fits(cell, digit)) return no('digit');
    if (e[0] === 'h' && --hints < 0) return no('hints');
    if (e[0] === 'd') digits++;
    board[cell] = digit;
    if (filled(boxOf(cell)) === 9) {
      finished = boxOf(cell);
      keys++;
      if (mode === 'endless') end += keySeconds(keys);
    }
  }
  // The clock starts with the first digit, and a lucky start is quick.
  if (now + 3 < digits * MIN_SECONDS_PER_DIGIT) return no('pace');
  return { ok: true, keys, mistakes, seconds: now };
}
