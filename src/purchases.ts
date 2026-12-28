/**
 * What is sold for real money: no ads, single sets, and Sudokeys Pro. Only the store knows what a player owns, so nothing
 * bought here is ever mixed with what was bought with keys: a refund takes it back, and a new phone brings it along.
 */
import { OFFERS, PARTS, SETS, canWear, inSeason, isSpecial, missing, type Collection, type SetId } from './sets';

export type Outcome = 'bought' | 'cancelled' | 'waiting' | 'nothing' | 'failed';
export interface Store {
  /** Asks for the prices and for what is owned. The answers come later, and `owned` only when the store really knows. */
  open(products: readonly string[], heard: (owned?: string[]) => void): void;
  /** In the player's own currency, as the store writes it. Undefined for what can't be bought now. */
  price(product: string): string | undefined;
  buy(product: string): Promise<Outcome>;
  restore(): Promise<Outcome>;
}

/** For good. */
export const NO_ADS = 'sudokeys.remove_ads';
/** Sudokeys Pro, a subscription: no ads, every set for as long as it lasts, and keys every week. */
export const PRO_MONTH = 'sudokeys.pro.monthly';
export const PRO_YEAR = 'sudokeys.pro.yearly';
export const setProduct = (set: SetId) => `sudokeys.set.${set}`;
const SOLD = SETS.filter((s) => OFFERS[s].price);
/** The same names as at App Store Connect and in Play Console (docs/PURCHASES.md). The prices are set there, not here. */
export const PRODUCTS: readonly string[] = [NO_ADS, PRO_MONTH, PRO_YEAR, ...SOLD.map(setProduct)];

export const isPro = (owned: readonly string[]) => owned.includes(PRO_MONTH) || owned.includes(PRO_YEAR);
export const hasNoAds = (owned: readonly string[]) => owned.includes(NO_ADS) || isPro(owned);
/** The collection with what the store gives. A set that was refunded, or that Pro had lent, comes off. */
export function withPaid(c: Collection, owned: readonly string[]): Collection {
  const next: Collection = { ...c, paid: SOLD.filter((s) => owned.includes(setProduct(s))), lent: isPro(owned), on: { ...c.on } };
  for (const p of PARTS) if (!canWear(next, next.on[p], p)) next.on[p] = 'classic';
  return next;
}
/** Whether to offer this for money. Whoever pays for Pro is never asked to pay for more. */
export function offered(product: string, c: Collection, owned: readonly string[], now: Date): boolean {
  if (isPro(owned)) return false;
  if (product === NO_ADS) return !owned.includes(NO_ADS);
  if (product === PRO_MONTH || product === PRO_YEAR) return true;
  const set = SOLD.find((s) => setProduct(s) === product);
  return !!set && missing(c, set).length > 0 && inSeason(set, now);
}

/** About two levels' worth: the cheapest set takes two weeks of them, so playing stays the way to most keys. */
export const PRO_KEYS = 30;
const WEEK = 7 * 86_400_000;
/**
 * The keys that Pro has added by now, or null when it is too early. Weeks away from the game count, because they were
 * paid for. `joined` is for the moment Pro starts, so that the time between two subscriptions doesn't count.
 */
export function weeklyKeys(c: Collection, now: number, joined = false): Collection | null {
  const passed = c.proAt === undefined ? 1 : Math.floor((now - c.proAt) / WEEK);
  if (passed < 1) return null;
  if (joined || c.proAt === undefined) return { ...c, coins: c.coins + PRO_KEYS, proAt: now };
  return { ...c, coins: c.coins + passed * PRO_KEYS, proAt: c.proAt + passed * WEEK };
}

/** Nothing is for sale: the site, and an app that was built without purchases. */
export const noStore: Store = {
  open: () => {},
  price: () => undefined,
  buy: () => Promise.resolve('failed'),
  restore: () => Promise.resolve('failed'),
};

/** For `npm run dev` only, to see the shop with prices: localStorage.setItem('sudokeys-dev-store', '1'). No money moves. */
export function devStore(): Store {
  if (localStorage.getItem('sudokeys-dev-store') !== '1') return noStore;
  let heard: (owned?: string[]) => void = () => {};
  const owned = () => JSON.parse(localStorage.getItem('sudokeys-paid') ?? '[]') as string[];
  return {
    open: (_, then) => { heard = then; heard(); },
    price: (p) => (p === NO_ADS ? '$4.99' : p === PRO_MONTH ? '$1.99' : p === PRO_YEAR ? '$12.99' : SOLD.some((s) => isSpecial(s) && setProduct(s) === p) ? '$1.99' : '$0.99'),
    buy: (p) => { heard([...owned(), p]); return Promise.resolve('bought'); },
    restore: () => Promise.resolve(owned().length ? 'bought' : 'nothing'),
  };
}
