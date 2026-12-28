import { describe, expect, it } from 'vitest';
import { RULES, freeHints, runFrom, startGame } from '../src/game';
import { NO_ADS, PRODUCTS, PRO_KEYS, PRO_MONTH, PRO_YEAR, hasNoAds, isPro, noStore, offered, setProduct, weeklyKeys, withPaid } from '../src/purchases';
import { SETS, buy, canWear, goal, isSpecial, news, noCollection, owns } from '../src/sets';

const winter = new Date(2026, 11, 27);
const summer = new Date(2027, 6, 1);
const WEEK = 7 * 86_400_000;
const fresh = noCollection();
const forGood = (paid: string[]) => SETS.filter((s) => owns(withPaid(fresh, paid), s, 'board'));
const wearable = (paid: string[]) => SETS.filter((s) => canWear(withPaid(fresh, paid), s, 'board'));

describe('what a purchase gives', () => {
  it('gives a single set only itself, and leaves the ads', () => {
    expect(forGood([setProduct('space')])).toEqual(['classic', 'space']);
    expect(forGood([setProduct('ice')])).toEqual(['classic', 'ice']);
    expect(hasNoAds([setProduct('space')])).toBe(false);
  });
  it('gives no sets with the ads removed', () => {
    expect(hasNoAds([NO_ADS])).toBe(true);
    expect(wearable([NO_ADS])).toEqual(['classic']);
  });
  it('lends every set with Pro, special ones too, and takes the ads away', () => {
    for (const plan of [PRO_MONTH, PRO_YEAR]) {
      expect(isPro([plan]) && hasNoAds([plan])).toBe(true);
      expect(wearable([plan])).toEqual([...SETS]);
      expect(forGood([plan])).toEqual(['classic']);
    }
  });
  it('lets a Pro player keep a set for keys, also after Pro ends', () => {
    const c = buy({ ...withPaid(fresh, [PRO_MONTH]), coins: 60 }, 'rome', 'all', winter)!;
    expect(owns(withPaid(c, []), 'rome', 'board')).toBe(true);
    expect(canWear(withPaid(c, []), 'japan', 'board')).toBe(false);
  });
  it('is not sold again for keys, and is no news when its rank comes', () => {
    const c = withPaid({ ...fresh, xp: 1000, coins: 999 }, [setProduct('egypt'), setProduct('rome')]);
    expect(buy(c, 'rome', 'all', winter)).toBeNull();
    expect(goal(c, winter)).toBe('japan');
    expect(news(c)).toEqual(['jungle']);
  });
  it('takes off a set that was refunded or that Pro had lent', () => {
    const c = { ...fresh, on: { board: 'space', digits: 'classic', lock: 'space' } as const };
    expect(withPaid(c, [setProduct('space')]).on.board).toBe('space');
    expect(withPaid(c, [PRO_YEAR]).on.board).toBe('space');
    expect(withPaid(c, []).on).toEqual(fresh.on);
  });
});

describe('the weekly keys of Pro', () => {
  const from = 1_000 * WEEK;
  it('come at once, and then every seven days', () => {
    const c = weeklyKeys(fresh, from, true)!;
    expect(c.coins).toBe(fresh.coins + PRO_KEYS);
    expect(weeklyKeys(c, from + WEEK - 1)).toBeNull();
    expect(weeklyKeys(c, from + WEEK)!.coins).toBe(c.coins + PRO_KEYS);
  });
  it('wait for a player who was away, since every week was paid for', () => {
    const c = weeklyKeys(fresh, from, true)!;
    const back = weeklyKeys(c, from + 3.5 * WEEK)!;
    expect(back.coins).toBe(c.coins + 3 * PRO_KEYS);
    expect(weeklyKeys(back, from + 4 * WEEK)!.coins).toBe(back.coins + PRO_KEYS);
  });
  it('are not paid for the time between two subscriptions, or twice in a week', () => {
    const c = weeklyKeys(fresh, from, true)!;
    expect(weeklyKeys(c, from + 9 * WEEK, true)!.coins).toBe(c.coins + PRO_KEYS);
    expect(weeklyKeys(c, from + 2, true)).toBeNull();
  });
});

describe('what is offered for money', () => {
  it('sells a regular set at any rank, and a special one only in its season', () => {
    expect(isSpecial('ice') && !isSpecial('magic')).toBe(true);
    expect(offered(setProduct('magic'), fresh, [], summer)).toBe(true);
    expect(offered(setProduct('ice'), fresh, [], winter)).toBe(true);
    expect(offered(setProduct('ice'), fresh, [], summer)).toBe(false);
  });
  it('never sells what the player has', () => {
    const byKeys = buy({ ...fresh, coins: 60 }, 'rome', 'all', winter)!;
    expect(offered(setProduct('rome'), byKeys, [], winter)).toBe(false);
    expect(offered(NO_ADS, fresh, [NO_ADS], winter)).toBe(false);
    expect(offered(PRO_YEAR, fresh, [NO_ADS], winter)).toBe(true);
  });
  it('sells nothing more to someone who pays for Pro, and no second plan', () => {
    expect(PRODUCTS.filter((p) => offered(p, withPaid(fresh, [PRO_MONTH]), [PRO_MONTH], winter))).toEqual([]);
  });
  it('has nothing for sale until a store answers', () => {
    expect(PRODUCTS.map((p) => noStore.price(p)).filter(Boolean)).toEqual([]);
  });
});

describe('hints without a video', () => {
  it('come three times in a game, so that they can’t play it for the player', () => {
    const g = startGame(runFrom(5));
    expect([1, 2, 3, 4].map(() => freeHints(g))).toEqual([true, true, true, false]);
    expect(g.hints).toBe(RULES.hints + 3 * RULES.adHints);
  });
  it('are counted per game, also after the game is saved', () => {
    const g = startGame(runFrom(5));
    freeHints(g);
    const saved = JSON.parse(JSON.stringify(g)) as typeof g;
    expect([freeHints(saved), freeHints(saved), freeHints(saved)]).toEqual([true, true, false]);
    expect(freeHints(startGame(runFrom(6)))).toBe(true);
  });
});
