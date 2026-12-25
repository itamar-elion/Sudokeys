import { expect, it } from 'vitest';
import { pickEdition } from '../src/edition';
import { firstLevel } from '../src/levels';
import { levelOpen, nextLevel, noProgress, winLevel, worldState, type Progress } from '../src/progress';

const HOUR = 3_600_000;
const winWorld = (world: number, p: Progress, now: number) => {
  for (let n = firstLevel(world); n < firstLevel(world) + 20; n++) p = winLevel(n, 2, 90, p, now);
  return p;
};

it('opens levels one after the other', () => {
  const p = winLevel(1, 3, 50, noProgress(), 0);
  expect([1, 2, 3].map((n) => levelOpen(n, p, 0, false))).toEqual([true, true, false]);
});
it('keeps the best stars', () => {
  expect(winLevel(1, 1, 50, winLevel(1, 3, 50, noProgress(), 0), 0).stars[1]).toBe(3);
});
it('opens world 2 at once, and world 3 after a day', () => {
  let p = winWorld(1, noProgress(), 1000);
  expect(worldState(2, p, 1000, false).kind).toBe('open');
  expect(worldState(3, p, 1000, false).kind).toBe('locked');
  p = winWorld(2, p, 1000);
  expect(worldState(3, p, 1000, false)).toEqual({ kind: 'waiting', until: 1000 + 24 * HOUR });
  expect(nextLevel(p, 1000, false)).toBeNull();
  expect(worldState(3, p, 1000 + 24 * HOUR, false).kind).toBe('open');
  expect(nextLevel(p, 1000 + 24 * HOUR, false)).toBe(41);
});
it('opens a waiting world for a video, and only that one', () => {
  const p = { ...winWorld(2, winWorld(1, noProgress(), 0), 0), opened: [3] };
  expect(worldState(3, p, 0, false).kind).toBe('open');
  expect(worldState(4, p, 0, false).kind).toBe('locked');
});
it('opens every world with Pro, and keeps the ones played in when Pro ends', () => {
  expect(worldState(10, noProgress(), 0, true).kind).toBe('open');
  expect(levelOpen(181, noProgress(), 0, true)).toBe(true);
  expect(levelOpen(182, noProgress(), 0, true)).toBe(false);
  expect(worldState(10, winLevel(181, 3, 50, noProgress(), 0), 0, false).kind).toBe('open');
});
it('keeps the best solving time, and copes without one', () => {
  let p = winLevel(1, 3, 80, noProgress(), 0);
  p = winLevel(1, 3, 95, p, 0);
  expect(p.times[1]).toBe(80);
  p = winLevel(1, 3, 61, p, 0);
  p = winLevel(1, 3, null, p, 0);
  expect(p.times[1]).toBe(61);
  expect(winLevel(2, 3, null, p, 0).times).toEqual({ 1: 61 });
});
it('is the site unless a build or the address says otherwise', () => {
  expect(pickEdition(undefined, '')).toBe('site');
  expect(pickEdition('site', '?edition=app')).toBe('app');
  expect(pickEdition('app', '')).toBe('app');
  expect(pickEdition(undefined, '?edition=other')).toBe('site');
});
