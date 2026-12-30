/** The themed sets: what they cost, when they reach the shop, and what the player owns and wears. */
import { rankOf } from './xp';
import type { Game } from './game';

/** In the order of the shop. The first one is there from the start. */
export const SETS = ['classic', 'rome', 'japan', 'pirates', 'sea', 'ice', 'egypt', 'jungle', 'space', 'steam', 'retro', 'magic'] as const;
export type SetId = (typeof SETS)[number];
/** The three things a set changes. They can be bought and worn one by one. */
export const PARTS = ['board', 'digits', 'lock'] as const;
export type Part = (typeof PARTS)[number];

interface Offer {
  /** For the whole set, in keys. */
  price: number;
  /** The rank that puts it in the shop. */
  rank: number;
  /** Only sold in these months (1 is January), which makes it a special set. Whoever bought it keeps it. */
  months?: number[];
}
export const OFFERS: Record<SetId, Offer> = {
  classic: { price: 0, rank: 1 },
  rome: { price: 60, rank: 1 },
  japan: { price: 60, rank: 1 },
  pirates: { price: 70, rank: 1 },
  sea: { price: 70, rank: 1 },
  ice: { price: 80, rank: 1, months: [12, 1, 2] },
  egypt: { price: 80, rank: 2 },
  jungle: { price: 80, rank: 3 },
  space: { price: 90, rank: 4 },
  steam: { price: 90, rank: 5 },
  retro: { price: 100, rank: 6 },
  magic: { price: 120, rank: 7 },
};
/** A special set belongs to a season or an event. It is only sold then, and its price in money is higher. */
export const isSpecial = (set: SetId) => !!OFFERS[set].months;
/** Part by part comes to a quarter more than the whole set. */
const SHARE: Record<Part, number> = { board: 0.45, digits: 0.3, lock: 0.5 };
export const partPrice = (set: SetId, part: Part) => Math.round((OFFERS[set].price * SHARE[part]) / 5) * 5;

export interface Collection {
  /** All the XP ever earned. */
  xp: number;
  /** Keys in the pocket, to spend. */
  coins: number;
  own: Record<Part, SetId[]>;
  /** Sets that were paid for with money, and whether Pro lends all the others. Never saved: the store says it (purchases.ts). */
  paid?: SetId[];
  lent?: boolean;
  /** When Pro last added its weekly keys, in milliseconds. */
  proAt?: number;
  on: Record<Part, SetId>;
  /** Sets that had their one try in a game. */
  tried?: SetId[];
  /** The last rank whose news in the shop the player has seen. */
  seen: number;
  bestCombo: number;
  /** The day a challenge to a friend last gave XP. */
  shared?: string;
}
/** A few keys to start with, so that the first level already buys something. */
export const WELCOME = 10;
export const noCollection = (): Collection => ({
  xp: 0, coins: WELCOME, seen: 1, bestCombo: 0,
  own: { board: ['classic'], digits: ['classic'], lock: ['classic'] },
  on: { board: 'classic', digits: 'classic', lock: 'classic' },
});
/** Before there were sets, ranks opened single skins. The XP stays, and levels that were won then give their keys now. */
export function upgradeCollection(saved: Partial<Collection>, levelsWon: number): Collection {
  const fresh = noCollection();
  if (saved.own && saved.on) return { ...fresh, ...saved };
  const { xp = 0, bestCombo = 0, shared } = saved;
  return { ...fresh, xp, bestCombo, coins: WELCOME + levelsWon * 12, ...(shared ? { shared } : {}) };
}

/** For good, with keys or money. */
export const owns = (c: Collection, set: SetId, part: Part) => c.own[part].includes(set) || !!c.paid?.includes(set);
export const canWear = (c: Collection, set: SetId, part: Part) => !!c.lent || owns(c, set, part);
export const missing = (c: Collection, set: SetId) => PARTS.filter((p) => !owns(c, set, p));
/** A set that isn't the player's can be tried once, for one move. */
export const canTry = (c: Collection, set: SetId) => !c.lent && missing(c, set).length > 0 && !c.tried?.includes(set);
export const tryOut = (c: Collection, set: SetId): Collection => (c.tried?.includes(set) ? c : { ...c, tried: [...(c.tried ?? []), set] });
/** The rest of a set never costs more than the whole of it. */
export const setPrice = (c: Collection, set: SetId) => Math.min(OFFERS[set].price, missing(c, set).reduce((sum, p) => sum + partPrice(set, p), 0));
export const inSeason = (set: SetId, now: Date) => !OFFERS[set].months || OFFERS[set].months.includes(now.getMonth() + 1);
/** Whole days until a set of the season leaves the shop. */
export function daysLeft(set: SetId, now: Date): number {
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  while (inSeason(set, end)) end.setMonth(end.getMonth() + 1);
  return Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
}
export const forSale = (c: Collection, set: SetId, now: Date) => OFFERS[set].rank <= rankOf(c.xp).rank && inSeason(set, now);

/** Buys a part or whatever is missing of a set, and puts it on. Null when there aren't enough keys, or nothing to buy. */
export function buy(c: Collection, set: SetId, what: Part | 'all', now: Date): Collection | null {
  const parts = missing(c, set).filter((p) => what === 'all' || p === what);
  const price = what === 'all' ? setPrice(c, set) : partPrice(set, what);
  if (!parts.length || c.coins < price || !forSale(c, set, now)) return null;
  const next = { ...c, coins: c.coins - price, own: { ...c.own }, on: { ...c.on } };
  for (const p of parts) {
    next.own[p] = [...c.own[p], set];
    next.on[p] = set;
  }
  return next;
}
/** What the player is saving for: the cheapest set still to be completed. */
export const goal = (c: Collection, now: Date): SetId | undefined =>
  SETS.filter((s) => missing(c, s).length && forSale(c, s, now)).sort((a, b) => setPrice(c, a) - setPrice(c, b))[0];
/** Sets that a new rank has put in the shop since the player last looked. */
export const news = (c: Collection) => SETS.filter((s) => OFFERS[s].rank > c.seen && OFFERS[s].rank <= rankOf(c.xp).rank && missing(c, s).length);

export interface Loot { keys: number; chest: number; care: number; total: number }
/**
 * The keys that a finished game puts in the pocket. A level pays only once its sudoku is solved, and most of it is the
 * chest at the end, so opening the locks and leaving is never worth it.
 */
export function loot(g: Pick<Game, 'mode' | 'mistakes' | 'keys' | 'locks'>, again = false): Loot {
  const keys = g.locks ? g.locks.length : g.keys;
  const pays = !again && (g.mode === 'level' || (g.mode === 'daily' && keys > 0));
  const chest = pays ? 8 : 0;
  const care = pays ? (g.mistakes === 0 ? 4 : g.mistakes === 1 ? 2 : 0) : 0;
  return { keys, chest, care, total: keys + chest + care };
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
/** Only Rome writes digits in its own way. In every other set they are the usual ones, in its style. */
export const digitText = (d: number, set: SetId) => (set === 'rome' ? ROMAN[d - 1] : String(d));
