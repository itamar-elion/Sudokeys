/**
 * What a copy of the progress holds, and which one is brought back. No phone code here, so that it can be tested.
 *
 * Every device writes a copy under its own key and never touches another's. A copy is only ever read by a device on
 * which nothing has been won yet, so no progress can be written over.
 */
export type Saved = Record<string, string>;
interface Copy { at: number; saved: Saved }

export const PREFIX = 'sudokeys-';
/**
 * These stay on the phone: the key to the player's scores on the server, and the games that hang on it. What was paid for
 * stays too, because the store itself brings it to a new phone.
 */
const PRIVATE = new Set(['player', 'pending', 'game', 'game-daily', 'paid'].map((k) => PREFIX + k));
export const isPrivate = (key: string) => PRIVATE.has(key);
export const shared = (saved: Saved): Saved =>
  Object.fromEntries(Object.entries(saved).filter(([k]) => k.startsWith(PREFIX) && !isPrivate(k)));

const COPY = 'copy-';
/** iCloud gives an app 1 MB in all. A copy is about 10 to 20 KB. */
const MOST = 12;
const LARGEST = 80_000;

function parse<T>(text: string | undefined): Partial<T> {
  try {
    return (JSON.parse(text ?? 'null') as T | null) ?? {};
  } catch {
    return {};
  }
}
/** How far the player got: XP first, then the levels and the runs. Zero for someone who has won nothing yet. */
export function worth(saved: Saved): number {
  const levels = Object.keys(parse<{ stars: object }>(saved[PREFIX + 'progress']).stars ?? parse<object>(saved[PREFIX + 'stars'])).length;
  const runs = parse<unknown[]>(saved[PREFIX + 'runs']).length ?? 0;
  return (Number(parse<{ xp: number }>(saved[PREFIX + 'collection']).xp) || 0) * 1000 + levels * 10 + runs;
}

export const copyKey = (device: string) => COPY + device;
/** The text of a copy, or null when there is nothing worth keeping. */
export function makeCopy(saved: Saved, now: number): string | null {
  if (!worth(saved)) return null;
  const text = JSON.stringify({ at: now, saved: shared(saved) } satisfies Copy);
  return text.length > LARGEST ? null : text;
}
const copies = (cloud: Record<string, string>) =>
  Object.entries(cloud)
    .filter(([key]) => key.startsWith(COPY))
    .map(([key, text]) => {
      const c = parse<Copy>(text);
      const saved = shared(c.saved ?? {});
      return { key, at: c.at ?? 0, saved, worth: worth(saved) };
    })
    .sort((a, b) => b.worth - a.worth || b.at - a.at);

/** What to bring back to this device: the copy that got furthest, and only when nothing has been won here. */
export function toRestore(here: Saved, cloud: Record<string, string>): Saved | null {
  if (worth(here)) return null;
  const best = copies(cloud)[0];
  return best?.worth ? best.saved : null;
}
/** Copies of old devices that no longer fit. Never this device's own. */
export const toDrop = (cloud: Record<string, string>, own: string) =>
  copies(cloud).filter((c) => c.key !== own).slice(MOST - 1).map((c) => c.key);
