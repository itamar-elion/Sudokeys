/** Sudoku logic only: no game rules, no DOM. A board is 81 digits, 0 = empty. */
export type Board = number[];
export type Rnd = () => number;

export const CELLS = [...Array(81).keys()];
export const BOXES = [...Array(9).keys()];
export const boxOf = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
/** The nine cells of each box. */
export const BOX_CELLS = BOXES.map((b) => CELLS.filter((i) => boxOf(i) === b));
/** All 27 rows, columns and boxes. */
export const UNITS = BOXES.flatMap((k) => [
  CELLS.filter((i) => Math.floor(i / 9) === k),
  CELLS.filter((i) => i % 9 === k),
  BOX_CELLS[k],
]);
/** Cells that share a row, column or box with each cell. */
export const PEERS = CELLS.map((i) =>
  [...new Set(UNITS.filter((u) => u.includes(i)).flat())].filter((j) => j !== i),
);

export function shuffle<T>(items: readonly T[], rnd: Rnd): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Random numbers fixed by a seed and a board, so that the same moves lead to the same game on every phone. */
export function boardRnd(seed: number, board: Board, step = 0): Rnd {
  let h = (seed ^ 0x9e3779b9) | 0;
  for (const x of [step, ...board]) h = Math.imul(h ^ x, 0x01000193) + 0x6d2b79f5;
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bit mask of digits that no peer uses (bit 0 = digit 1). */
export function candidates(board: Board, cell: number): number {
  let mask = 511;
  for (const p of PEERS[cell]) if (board[p]) mask &= ~(1 << (board[p] - 1));
  return mask;
}

function bitCount(m: number): number {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
}

/** One random full board that extends `start`, or null if none was found within `budget` steps. */
export function solve(start: Board, rnd: Rnd, budget = 4000): Board | null {
  const g = [...start];
  let steps = 0;
  const search = (): boolean | null => {
    if (++steps > budget) return null;
    let cell = -1;
    let mask = 0;
    let fewest = 10;
    for (const i of CELLS) {
      if (g[i]) continue;
      const m = candidates(g, i);
      const c = bitCount(m);
      if (c < fewest) {
        cell = i;
        mask = m;
        fewest = c;
        if (c < 2) break;
      }
    }
    if (cell < 0) return true;
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rnd)) {
      if (!((mask >> (d - 1)) & 1)) continue;
      g[cell] = d;
      const r = search();
      if (r !== false) return r;
      g[cell] = 0;
    }
    return false;
  };
  return search() ? g : null;
}

/** `solve` with fresh random starts, since an unlucky one can run out of budget. */
export function solveRetry(start: Board, rnd: Rnd, attempts = 6): Board | null {
  for (let k = 0; k < attempts; k++) {
    const s = solve(start, rnd);
    if (s) return s;
  }
  return null;
}

/** Candidate masks for every empty cell, 0 for filled ones. */
const masksOf = (board: Board) => board.map((d, i) => (d ? 0 : candidates(board, i)));
function fill(board: Board, masks: number[], cell: number, digit: number): void {
  board[cell] = digit;
  masks[cell] = 0;
  for (const p of PEERS[cell]) masks[p] &= ~(1 << (digit - 1));
}
const digitOf = (bit: number) => 32 - Math.clz32(bit);

/** How a digit can be seen, from easy to hard. */
export const LAST_CELL = 1; // the last empty cell of a row, column or box
export const ONLY_IN_BOX = 2; // the one place for a digit in its box
export const ONLY_IN_LINE = 3; // the one place for a digit in its row or column
export const ONLY_DIGIT = 4; // every other digit is ruled out for the cell
export type Move = [cell: number, digit: number, kind: number];

/** Every digit that plain logic settles right now in the unlocked boxes, with the easiest way to see it. */
export function moves(board: Board, locked: ReadonlySet<number>, masks = masksOf(board)): Move[] {
  const kinds = Array<number>(81).fill(9);
  const digits = Array<number>(81).fill(0);
  const note = (cell: number, bit: number, kind: number) => {
    if (kind < kinds[cell]) {
      kinds[cell] = kind;
      digits[cell] = digitOf(bit);
    }
  };
  UNITS.forEach((u, k) => {
    let once = 0;
    let twice = 0;
    let empty = 0;
    for (const i of u) {
      if (board[i]) continue;
      empty++;
      twice |= once & masks[i];
      once |= masks[i];
    }
    const single = once & ~twice;
    if (!single) return;
    const kind = empty === 1 ? LAST_CELL : k % 3 === 2 ? ONLY_IN_BOX : ONLY_IN_LINE;
    for (const i of u) if (masks[i] & single) note(i, masks[i] & single, kind);
  });
  const found: Move[] = [];
  for (const i of CELLS) {
    if (locked.has(boxOf(i))) continue;
    const m = masks[i];
    if (m && !(m & (m - 1))) note(i, m, ONLY_DIGIT);
    if (digits[i]) found.push([i, digits[i], kinds[i]]);
  }
  return found;
}

const emptyIn = (board: Board, box: number) => BOX_CELLS[box].reduce((n, i) => n + (board[i] ? 0 : 1), 0);
/** The easiest move, in the box closest to done. */
function easiest(board: Board, options: Move[]): Move {
  let best = options[0];
  let left = emptyIn(board, boxOf(best[0]));
  for (const m of options) {
    if (m[2] > best[2]) continue;
    const n = emptyIn(board, boxOf(m[0]));
    if (m[2] < best[2] || n < left) {
      best = m;
      left = n;
    }
  }
  return best;
}
/** The digit to give as a hint, or null when plain logic has nothing to offer. */
export function nextDeduction(board: Board, locked: ReadonlySet<number>): Move | null {
  const options = moves(board, locked);
  return options.length ? easiest(board, options) : null;
}

/** Can plain logic complete some box from here? */
export function canFinishBox(board: Board, locked: ReadonlySet<number>): boolean {
  const g = [...board];
  const masks = masksOf(g);
  const left = BOXES.map((b) => (locked.has(b) ? Infinity : emptyIn(g, b)));
  if (left.includes(0)) return true;
  const put = (cell: number, bit: number) => {
    fill(g, masks, cell, digitOf(bit));
    return --left[boxOf(cell)] === 0;
  };
  for (let moved = true; moved; ) {
    moved = false;
    for (const i of CELLS) {
      const m = masks[i];
      if (!m || m & (m - 1) || locked.has(boxOf(i))) continue;
      if (put(i, m)) return true;
      moved = true;
    }
    for (const u of UNITS) {
      let once = 0;
      let twice = 0;
      for (const i of u) {
        twice |= once & masks[i];
        once |= masks[i];
      }
      const single = once & ~twice;
      if (!single) continue;
      for (const i of u) {
        const bit = masks[i] & single;
        if (!bit || bit & (bit - 1) || locked.has(boxOf(i))) continue;
        if (put(i, bit)) return true;
        moved = true;
      }
    }
  }
  return false;
}

/** The empty cells of the open boxes that plain logic never gets to, however far it goes. None means no guessing. */
export function unsettled(board: Board, locked: ReadonlySet<number>): number[] {
  const g = [...board];
  const masks = masksOf(g);
  for (let moved = true; moved; ) {
    moved = false;
    for (const i of CELLS) {
      const m = masks[i];
      if (!m || m & (m - 1) || locked.has(boxOf(i))) continue;
      fill(g, masks, i, digitOf(m));
      moved = true;
    }
    for (const u of UNITS) {
      let once = 0;
      let twice = 0;
      for (const i of u) {
        twice |= once & masks[i];
        once |= masks[i];
      }
      const single = once & ~twice;
      if (!single) continue;
      for (const i of u) {
        const bit = masks[i] & single;
        if (!bit || bit & (bit - 1) || locked.has(boxOf(i))) continue;
        fill(g, masks, i, digitOf(bit));
        moved = true;
      }
    }
  }
  return CELLS.filter((i) => !g[i] && !locked.has(boxOf(i)));
}

/** Rough seconds it takes to spot a digit of each kind when it is the only one on the board. */
const SPOT = [0, 1.2, 3.5, 8, 10];
/** An estimate of how long an average player needs to finish the next box. Infinity when plain logic can't. */
export function effort(board: Board, locked: ReadonlySet<number>): number {
  const g = [...board];
  const masks = masksOf(g);
  let seconds = 0;
  for (;;) {
    if (BOXES.some((b) => !locked.has(b) && !emptyIn(g, b))) return seconds;
    const options = moves(g, locked, masks);
    if (!options.length) return Infinity;
    let rate = 0;
    for (const m of options) rate += 1 / SPOT[m[2]];
    seconds += 1.5 + Math.min(25, 2 / rate);
    const [cell, digit] = easiest(g, options);
    fill(g, masks, cell, digit);
  }
}
