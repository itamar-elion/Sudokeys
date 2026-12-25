/** How digits look. The skins lie on a board of their own: nine boxes, all locked but the one in the middle. */
export type Skin = 'roman' | 'hand' | 'rainbow' | 'night' | 'classic' | 'pastel' | 'letters' | 'pixel' | 'dice';
/** By their place on the board, row by row. */
export const SKINS: Skin[] = ['roman', 'hand', 'rainbow', 'night', 'classic', 'pastel', 'letters', 'pixel', 'dice'];
export const CLASSIC = SKINS.indexOf('classic');

export interface Collection {
  /** All the XP ever earned. It is never spent. */
  xp: number;
  /** Places of the skins that a golden key opened. */
  opened: number[];
  /** The place of the skin in use. */
  using: number;
  bestCombo: number;
}
export const noCollection = (): Collection => ({ xp: 0, opened: [], using: CLASSIC, bestCombo: 0 });

export const isOpen = (c: Collection, place: number) => place === CLASSIC || c.opened.includes(place);
/** A lock can be opened from the box beside, above or below it. */
export const inReach = (c: Collection, place: number) =>
  !isOpen(c, place) && SKINS.some((_, p) => isOpen(c, p) && Math.abs((p % 3) - (place % 3)) + Math.abs(Math.floor(p / 3) - Math.floor(place / 3)) === 1);

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
/** A digit as text, for sentences too. */
export function digitText(d: number, skin: Skin, lang: string): string {
  if (skin === 'roman') return ROMAN[d - 1];
  if (skin === 'letters') return (lang === 'he' ? 'אבגדהוזחט' : 'ABCDEFGHI')[d - 1];
  return String(d);
}
const DOTS = ['4', '08', '048', '0268', '02468', '023568', '0234568', '01235678', '012345678'];
/** A digit as it is drawn in a cell. */
export const digitHtml = (d: number, skin: Skin, lang: string): string =>
  skin === 'dice'
    ? `<svg class="dots" viewBox="0 0 30 30" aria-hidden="true">${[...DOTS[d - 1]].map(Number).map((p) => `<circle cx="${5 + (p % 3) * 10}" cy="${5 + Math.floor(p / 3) * 10}" r="3.4"/>`).join('')}</svg>`
    : digitText(d, skin, lang);
