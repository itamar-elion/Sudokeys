import { describe, expect, it } from 'vitest';
import { BOX_CELLS, boardRnd, boxOf, moves } from '../src/engine';
import { endlessSetup, keySeconds, logVideo, place, startGame, useHint, type Game, type LogEntry } from '../src/game';
import { dailySetup } from '../src/levels';
import { NICKNAMES, nickname } from '../src/nickname';
import { verifyRun } from '../src/verify';

/** An honest run: random right digits, with a mistake in `slips` of them, about `pace` seconds a digit, until the clock runs out. */
function playRun(seed: number, pace = 5, setup = endlessSetup(boardRnd(seed, [1])), slips = 0): Game {
  const g = startGame(setup);
  const rnd = boardRnd(seed, [2]);
  for (;;) {
    const before = g.elapsed;
    if (g.started) {
      g.elapsed += pace * (0.6 + 0.8 * rnd());
      g.secondsLeft -= g.elapsed - before;
    }
    if (g.secondsLeft <= 0 || g.over) return g;
    if (rnd() < slips) {
      const cell = g.values.findIndex((d, i) => !d && !g.locked.includes(boxOf(i)));
      place(g, cell, g.values[BOX_CELLS[boxOf(cell)].find((i) => g.values[i])!]);
      continue;
    }
    if (g.hints && rnd() < 0.02) { useHint(g); continue; }
    const options = moves(g.values, new Set(g.locked));
    const [cell, digit] = options[Math.floor(rnd() * options.length)];
    place(g, cell, digit);
  }
}
const claim = (g: Game, mode: 'daily' | 'endless' = 'endless') => ({ mode, start: g.start, log: JSON.parse(JSON.stringify(g.log)) as LogEntry[] });

describe('checking a run', () => {
  it('passes honest runs with the right score', () => {
    for (let seed = 0; seed < 18; seed++) {
      const g = playRun(seed, 3 + (seed % 6), undefined, (seed % 3) * 0.02);
      expect(verifyRun(claim(g))).toMatchObject({ ok: true, keys: g.keys, mistakes: g.mistakes });
    }
  }, 60_000);
  it('passes an honest daily challenge', () => {
    const g = playRun(3, 4, dailySetup('2027-02-03'));
    expect(verifyRun(claim(g, 'daily'))).toMatchObject({ ok: true, keys: g.keys });
  });
  it('gives the daily challenge five minutes and not a second for keys', () => {
    const g = playRun(4, 4, dailySetup('2027-02-04'));
    const c = claim(g, 'daily');
    c.log.forEach((e) => { if (e[0] !== 'k') e[1] *= 1.2; });
    expect(verifyRun(c)).toEqual({ ok: false, why: 'after the clock' });
  });
  it('allows the minute from a video in Endless, once, and never in the daily challenge', () => {
    const g = playRun(5);
    const before = g.keys;
    logVideo(g, 'time');
    g.secondsLeft = 60;
    while (g.keys === before) {
      g.elapsed += 1;
      const [cell, digit] = moves(g.values, new Set(g.locked))[0];
      place(g, cell, digit);
    }
    expect(verifyRun(claim(g))).toMatchObject({ ok: true, keys: before + 1 });
    expect(verifyRun(claim(g, 'daily'))).toMatchObject({ ok: false });
    const twice = claim(g);
    twice.log.push(['v', g.elapsed, 'time']);
    expect(verifyRun(twice)).toMatchObject({ ok: false });
  });
  it('passes a short quick run', () => {
    const g = startGame(endlessSetup(boardRnd(21, [])));
    while (!g.keys) {
      const [cell, digit] = moves(g.values, new Set(g.locked))[0];
      place(g, cell, digit);
      g.elapsed += 0.3;
    }
    expect(verifyRun(claim(g))).toMatchObject({ ok: true, keys: 1 });
  });
  it('is quick enough for the server', () => {
    const g = playRun(8, 1.2);
    const from = performance.now();
    for (let k = 0; k < 20; k++) verifyRun(claim(g));
    expect((performance.now() - from) / 20).toBeLessThan(5);
  });

  const cheat = (change: (log: LogEntry[], g: Game) => void, why?: string) => {
    const g = playRun(11);
    const c = claim(g);
    change(c.log, g);
    const verdict = verifyRun(c);
    expect(verdict.ok).toBe(false);
    if (why && !verdict.ok) expect(verdict.why).toBe(why);
  };
  it('refuses made-up runs', () => {
    cheat((log) => { log.splice(log.findIndex((e) => e[0] === 'd'), 1); });
    cheat((log) => { (log[2] as unknown[])[3] = 0; });
    cheat((log) => { log.forEach((e) => { if (e[0] !== 'k') e[1] = 0; }); }, 'pace');
    cheat((log) => { log.forEach((e) => { if (e[0] !== 'k') e[1] *= 2; }); }, 'after the clock');
    cheat((log) => { const k = log.find((e) => e[0] === 'k')!; (k as unknown[])[2] = '123456789'; });
    cheat((log) => { log.forEach((e) => { if (e[0] === 'd') e[0] = 'h'; }); }, 'hints');
    cheat((log) => { log.reverse(); });
    cheat((log) => { log.push(['d', 'x' as unknown as number, 1, 1]); });
  });
  it('refuses a fourth mistake, or anything after the third', () => {
    const g = playRun(11);
    const c = claim(g);
    c.log = c.log.filter((e) => e[0] !== 'x');
    const at = g.log.reduce((last, e) => (e[0] === 'k' ? last : e[1]), 0);
    c.log.push(['x', at], ['x', at], ['x', at]);
    // Ending on the third mistake is an honest end.
    expect(verifyRun(c)).toMatchObject({ ok: true, mistakes: 3 });
    c.log.push(['x', at]);
    expect(verifyRun(c)).toEqual({ ok: false, why: 'after the last chance' });
    c.log.splice(-4, 4, ['x', at]);
    c.log.unshift(['x', 0], ['x', 0], ['x', 0]);
    expect(verifyRun(c)).toEqual({ ok: false, why: 'after the last chance' });
  });
  it('refuses nonsense without breaking', () => {
    for (const log of [null, 'x', [null], [[]], [['k']], [['d']], [['d', 1, 99, 5]], [['d', NaN, 1, 5]], [['v', 0, 'keys']]]) {
      expect(verifyRun({ mode: 'endless', start: endlessSetup(boardRnd(1, [])).start, log: log as never }).ok).toBe(false);
    }
    expect(verifyRun({ mode: 'endless', start: '1'.repeat(81), log: [] }).ok).toBe(false);
    expect(verifyRun({ mode: 'endless', start: 5 as never, log: [] }).ok).toBe(false);
  });
  it('refuses boxes handed out too full', () => {
    // A forger's dream: every new box nearly done.
    const start = endlessSetup(boardRnd(2, [])).start;
    expect(keySeconds(1)).toBeGreaterThan(0);
    const g = startGame({ ...endlessSetup(boardRnd(2, [])), start });
    for (let k = 0; k < 25; k++) {
      while (true) {
        const [cell, digit] = moves(g.values, new Set(g.locked))[0];
        g.elapsed += 1;
        const { kind } = place(g, cell, digit);
        if (kind !== 'key') continue;
        const last = g.log.at(-1) as ['k', number, string];
        const cells = BOX_CELLS[last[1]];
        cells.slice(0, 8).forEach((i) => { g.values[i] = g.solution[i]; });
        g.values[cells[8]] = 0;
        last[2] = cells.map((i) => g.values[i]).join('');
        break;
      }
    }
    expect(verifyRun(claim(g))).toEqual({ ok: false, why: 'clues' });
  });
});

it('has a nickname for every number', () => {
  const all = new Set(Array.from({ length: NICKNAMES }, (_, n) => nickname(n)));
  expect(all.size).toBe(NICKNAMES);
});
