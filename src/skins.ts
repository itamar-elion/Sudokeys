/** Two collections that go together freely: how digits look, and how the board looks. Every rank opens one more. */
import { rankOf } from './xp';

/** Each in the order it opens. The first is there from the start. */
export const DIGITS = ['classic', 'outline', 'hand', 'rainbow', 'pixel', 'letters', 'dice', 'chinese', 'roman'] as const;
export const BOARDS = ['plain', 'pastel', 'night', 'paper', 'rose', 'ocean', 'wood', 'neon', 'gold'] as const;
export type Digits = (typeof DIGITS)[number];
export type BoardLook = (typeof BOARDS)[number];
export type Look = Digits | BoardLook;
export type Kind = 'digits' | 'board';
export const LOOKS: Record<Kind, readonly Look[]> = { digits: DIGITS, board: BOARDS };
export const kindOf = (look: Look): Kind => (DIGITS.some((d) => d === look) ? 'digits' : 'board');

export interface Collection {
  /** All the XP ever earned. */
  xp: number;
  digits: Digits;
  board: BoardLook;
  /** The last rank whose lock the player has seen open. */
  seen: number;
  bestCombo: number;
  /** The day a challenge to a friend last gave XP. */
  shared?: string;
}
export const noCollection = (): Collection => ({ xp: 0, digits: 'classic', board: 'plain', seen: 1, bestCombo: 0 });
/** Even ranks open digits and odd ones boards. */
export function rankFor(look: Look): number {
  const kind = kindOf(look);
  const place = LOOKS[kind].indexOf(look);
  return place ? place * 2 + (kind === 'board' ? 1 : 0) : 1;
}
/** What reaching this rank opens, if anything. */
export const openedBy = (rank: number): Look | undefined => (rank > 1 ? [...DIGITS, ...BOARDS].find((l) => rankFor(l) === rank) : undefined);
export const isOpen = (c: Collection, look: Look) => rankFor(look) <= rankOf(c.xp).rank;

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
/** A digit as text, for sentences too. */
export function digitText(d: number, skin: Digits, lang: string): string {
  if (skin === 'roman') return ROMAN[d - 1];
  if (skin === 'chinese') return '一二三四五六七八九'[d - 1];
  if (skin === 'letters') return (lang === 'he' ? 'אבגדהוזחט' : 'ABCDEFGHI')[d - 1];
  return String(d);
}
const DOTS = ['4', '08', '048', '0268', '02468', '023568', '0234568', '01235678', '012345678'];
/** A digit as it is drawn in a cell. */
export const digitHtml = (d: number, skin: Digits, lang: string): string =>
  skin === 'dice'
    ? `<svg class="dots" viewBox="0 0 30 30" aria-hidden="true">${[...DOTS[d - 1]].map(Number).map((p) => `<circle cx="${5 + (p % 3) * 10}" cy="${5 + Math.floor(p / 3) * 10}" r="3.4"/>`).join('')}</svg>`
    : digitText(d, skin, lang);
