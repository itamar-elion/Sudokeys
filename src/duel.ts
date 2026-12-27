/** A challenge to a friend: a link to the board that an Endless run started from, and the keys it got. */
export interface Duel { seed: number; keys: number }

export const duelQuery = ({ seed, keys }: Duel): string => `?duel=${seed.toString(36)}-${keys}`;

export function readDuel(search: string): Duel | null {
  const m = /^([0-9a-z]{1,7})-(\d{1,3})$/.exec(new URLSearchParams(search).get('duel') ?? '');
  if (!m) return null;
  const seed = parseInt(m[1], 36);
  const keys = Number(m[2]);
  return seed < 2 ** 31 && keys > 0 ? { seed, keys } : null;
}
