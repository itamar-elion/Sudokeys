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

/** A digit that plain logic (naked or hidden single) settles in an unlocked box. */
export function nextDeduction(board: Board, locked: ReadonlySet<number>): [cell: number, digit: number] | null {
  const masks = board.map((d, i) => (d ? 0 : candidates(board, i)));
  for (const i of CELLS) {
    if (!board[i] && !locked.has(boxOf(i)) && bitCount(masks[i]) === 1) return [i, Math.log2(masks[i]) + 1];
  }
  for (const u of UNITS) {
    for (let d = 1; d < 10; d++) {
      if (u.some((i) => board[i] === d)) continue;
      const spots = u.filter((i) => (masks[i] >> (d - 1)) & 1);
      if (spots.length === 1 && !locked.has(boxOf(spots[0]))) return [spots[0], d];
    }
  }
  return null;
}

/** Can plain logic complete some box from here? */
export function canFinishBox(board: Board, locked: ReadonlySet<number>): boolean {
  const g = [...board];
  for (;;) {
    if (BOX_CELLS.some((cells) => cells.every((i) => g[i]))) return true;
    const next = nextDeduction(g, locked);
    if (!next) return false;
    g[next[0]] = next[1];
  }
}
