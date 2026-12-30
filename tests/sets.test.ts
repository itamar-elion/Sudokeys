import css from '../src/sets.css?raw';
import { expect, it } from 'vitest';
import { OFFERS, PARTS, SETS, WELCOME, buy, canTry, daysLeft, digitText, forSale, goal, inSeason, loot, missing, news, noCollection, partPrice, setPrice, tryOut, upgradeCollection } from '../src/sets';

const winter = new Date(2026, 11, 27);
const summer = new Date(2027, 6, 1);

it('pays for a level only once it is solved, most of it in the chest', () => {
  const level = { mode: 'level' as const, keys: 9, locks: [1, 2, 3], mistakes: 0 };
  expect(loot(level)).toEqual({ keys: 3, chest: 8, care: 4, total: 15 });
  expect(loot({ ...level, mistakes: 1 }).total).toBe(13);
  expect(loot({ ...level, mistakes: 5 }).total).toBe(11);
  expect(loot(level, true).total).toBe(3);
  expect(loot({ mode: 'endless', keys: 14, mistakes: 3 }).total).toBe(14);
  expect(loot({ mode: 'daily', keys: 0, mistakes: 0 }).total).toBe(0);
});
it('buys a part, then the rest for no more than the whole set', () => {
  let c = { ...noCollection(), coins: 100 };
  c = buy(c, 'rome', 'digits', winter)!;
  expect(c.coins).toBe(100 - partPrice('rome', 'digits'));
  expect(c.on).toEqual({ board: 'classic', digits: 'rome', lock: 'classic' });
  expect(setPrice(c, 'rome')).toBeLessThanOrEqual(OFFERS.rome.price);
  c = buy(c, 'rome', 'all', winter)!;
  expect(missing(c, 'rome')).toEqual([]);
  expect(c.on).toEqual({ board: 'rome', digits: 'rome', lock: 'rome' });
  expect(c.coins).toBeGreaterThanOrEqual(0);
  expect(buy(c, 'rome', 'all', winter)).toBeNull();
  expect(buy({ ...c, coins: 3 }, 'japan', 'all', winter)).toBeNull();
});
it('a set costs less whole than in parts', () => {
  for (const s of SETS.slice(1)) expect(PARTS.reduce((n, p) => n + partPrice(s, p), 0)).toBeGreaterThan(OFFERS[s].price);
});
it('sells by rank and by season', () => {
  const c = { ...noCollection(), coins: 999 };
  expect(forSale(c, 'magic', winter)).toBe(false);
  expect(buy(c, 'magic', 'all', winter)).toBeNull();
  expect([inSeason('ice', winter), inSeason('ice', summer), daysLeft('ice', new Date(2027, 1, 27))]).toEqual([true, false, 2]);
  expect(daysLeft('ice', winter)).toBe(64);
  expect(news({ ...c, xp: 1000 })).toEqual(['egypt', 'jungle']);
  expect(news({ ...c, xp: 1000, seen: 3 })).toEqual([]);
  expect(goal(c, winter)).toBe('rome');
});
it('lets each set be tried once', () => {
  const c = noCollection();
  expect(canTry(c, 'rome')).toBe(true);
  const tried = tryOut(tryOut(c, 'rome'), 'rome');
  expect(tried.tried).toEqual(['rome']);
  expect([canTry(tried, 'rome'), canTry(tried, 'japan')]).toEqual([false, true]);
  // It is still remembered after the collection was saved and read again.
  expect(canTry(upgradeCollection(JSON.parse(JSON.stringify(tried)), 0), 'rome')).toBe(false);
});
it('has nothing to try in a set that can be worn already', () => {
  expect(canTry(noCollection(), 'classic')).toBe(false);
  expect(canTry({ ...noCollection(), lent: true }, 'rome')).toBe(false);
});
it('turns levels that were won before the shop into keys, once', () => {
  const c = upgradeCollection({ xp: 500, digits: 'hand' } as object, 4);
  expect(c).toMatchObject({ xp: 500, coins: WELCOME + 48 });
  expect(upgradeCollection({ ...c, coins: 3 }, 9).coins).toBe(3);
});
it('writes only Rome in Roman numerals', () => {
  expect([digitText(8, 'rome'), digitText(8, 'japan')]).toEqual(['VIII', '8']);
});

/** Every pair of colours that text is read in, on every board. */
it('can be read on every board', () => {
  const lum = (hex: string) => {
    const h = hex.length < 6 ? [...hex.slice(1)].map((x) => x + x).join('') : hex.slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const poor: string[] = [];
  for (const set of SETS) {
    const block = css.match(new RegExp(`\\.board-${set}\\{([^}]*)\\}`))![1];
    for (const dark of [0, 1]) {
      const get = (name: string): string => {
        const v = block.match(new RegExp(`--${name}:(light-dark\\(([^,]+),([^)]+)\\)|[^;]+)`))!;
        const c = v[2] ? [v[2], v[3]][dark] : v[1];
        return c.startsWith('var(') ? get(c.slice(6, -1)) : c;
      };
      const read = (text: string, on: string, least: number) => {
        const [a, b] = [text.startsWith('#') ? text : get(text), get(on)].map(lum);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (ratio < least) poor.push(`${set}${dark ? ' dark' : ''}: ${text} on ${on} ${ratio.toFixed(2)}`);
      };
      for (const on of ['bg', 'cell', 'peer', 'same', 'sel', 'btn', 'line']) read('ink', on, 4.5);
      for (const on of ['cell', 'peer', 'bg']) read('mine', on, 4.5);
      read('mine', 'same', 3);
      read('#fff', 'door2', 4.5);
    }
  }
  expect([...new Set(poor)]).toEqual([]);
});
