import { expect, it } from 'vitest';
import { duelQuery, readDuel } from '../src/duel';
import { runFrom } from '../src/game';
import { BOARDS, DIGITS, digitText, isOpen, noCollection, openedBy, rankFor } from '../src/skins';
import { comboDrop, comboKey, comboTick, gameXp, newCombo, rankOf } from '../src/xp';

it('gives more for every key that follows closely, up to 50', () => {
  const c = newCombo();
  expect([1, 2, 3, 4, 5, 6].map(() => comboKey(c, 30))).toEqual([10, 20, 30, 40, 50, 50]);
  expect(c).toMatchObject({ step: 5, best: 6, xp: 200 });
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
it('opens one skin with every rank, digits and boards in turn', () => {
  expect(rankOf(0)).toEqual({ rank: 1, have: 0, need: 300 });
  expect(rankOf(950)).toEqual({ rank: 3, have: 50, need: 900 });
  expect([1, 2, 3, 4, 17, 18].map(openedBy)).toEqual([undefined, 'outline', 'pastel', 'hand', 'gold', undefined]);
  const all = [...DIGITS, ...BOARDS];
  expect(all.map(rankFor).sort((a, b) => a - b)).toEqual([1, 1, ...Array.from({ length: 16 }, (_, k) => k + 2)]);
  const open = (xp: number) => all.filter((l) => isOpen({ ...noCollection(), xp }, l)).length;
  expect([0, 299, 300, 900, 40_800, 1e6].map(open)).toEqual([2, 2, 3, 4, 18, 18]);
});
it('writes digits the way a skin does', () => {
  expect(digitText(8, 'roman', 'en')).toBe('VIII');
  expect([digitText(9, 'letters', 'he'), digitText(9, 'letters', 'en'), digitText(9, 'dice', 'en')]).toEqual(['ט', 'I', '9']);
});

it('sends a challenge that starts from the same board', () => {
  const setup = runFrom(123456789);
  expect(runFrom(123456789)).toEqual(setup);
  const query = duelQuery({ seed: setup.seed, keys: 14 });
  expect(readDuel(query)).toEqual({ seed: 123456789, keys: 14 });
  for (const bad of ['', '?duel=', '?duel=abc', '?duel=abc-0', '?duel=<b>-3', '?duel=zzzzzzz-5']) expect(readDuel(bad)).toBeNull();
});
