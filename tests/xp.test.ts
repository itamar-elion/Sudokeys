import { expect, it } from 'vitest';
import { CLASSIC, SKINS, digitText, inReach, isOpen, noCollection } from '../src/skins';
import { KEY_COSTS, comboDrop, comboKey, comboTick, gameXp, goldenKeys, newCombo } from '../src/xp';

it('multiplies keys that come one after the other, up to three times', () => {
  const c = newCombo();
  expect([1, 2, 3, 4, 5, 6].map(() => comboKey(c, 30))).toEqual([10, 15, 20, 25, 30, 30]);
  expect(c).toMatchObject({ step: 5, best: 6, xp: 130 });
});
it('goes down one step at a time, by a mistake or by the clock', () => {
  const c = newCombo();
  for (let i = 0; i < 4; i++) comboKey(c, 30);
  comboDrop(c, 30);
  expect(c).toMatchObject({ step: 3, row: 0, best: 4, left: 30 });
  expect(comboTick(c, 29, 30)).toBe(false);
  expect(comboTick(c, 2, 30)).toBe(true);
  expect(c.step).toBe(2);
  comboTick(c, 40, 30);
  expect(c).toMatchObject({ step: 1, left: 0 });
  expect(comboTick(c, 40, 30)).toBe(false);
  expect(c.step).toBe(1);
});
it('a hint gives a key its XP but not a higher step', () => {
  const c = newCombo();
  comboKey(c, 30);
  expect(comboKey(c, 30, true)).toBe(10);
  expect(c).toMatchObject({ step: 1, best: 1 });
});
it('pays for care, for the daily challenge, and less for a level won before', () => {
  const c = { ...newCombo(), xp: 100 };
  expect(gameXp({ mode: 'endless', mistakes: 0, keys: 5 }, c)).toBe(150);
  expect(gameXp({ mode: 'endless', mistakes: 1, keys: 5 }, c)).toBe(125);
  expect(gameXp({ mode: 'daily', mistakes: 3, keys: 5 }, c)).toBe(200);
  expect(gameXp({ mode: 'level', mistakes: 2, keys: 5 }, c, true)).toBe(25);
  expect(gameXp({ mode: 'daily', mistakes: 0, keys: 0 }, newCombo())).toBe(0);
});
it('makes one golden key for every lock on the board', () => {
  expect(KEY_COSTS.length).toBe(SKINS.length - 1);
  expect(goldenKeys(0)).toEqual({ made: 0, have: 0, need: 300 });
  expect(goldenKeys(950)).toEqual({ made: 2, have: 50, need: 900 });
  expect(goldenKeys(1e6)).toMatchObject({ made: 8, need: 0 });
});
it('opens the skins from the middle outwards', () => {
  const c = noCollection();
  expect(isOpen(c, CLASSIC)).toBe(true);
  expect(SKINS.map((_, p) => p).filter((p) => inReach(c, p))).toEqual([1, 3, 5, 7]);
  c.opened.push(1);
  expect(SKINS.map((_, p) => p).filter((p) => inReach(c, p))).toEqual([0, 2, 3, 5, 7]);
});
it('writes digits the way a skin does', () => {
  expect(digitText(8, 'roman', 'en')).toBe('VIII');
  expect([digitText(9, 'letters', 'he'), digitText(9, 'letters', 'en'), digitText(9, 'dice', 'en')]).toEqual(['ט', 'I', '9']);
});
