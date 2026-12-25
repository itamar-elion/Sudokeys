/** Which worlds and levels are open. */
import { WORLDS, WORLD_SIZE, firstLevel, worldOf } from './levels';

/** From this world on, finishing a world starts a wait before the next one opens. */
export const FIRST_WAITING_WORLD = 3;
export const WORLD_WAIT_HOURS = 24;

export interface Progress {
  /** Best stars for each level that was won. */
  stars: Record<number, number>;
  /** Best solving time for each level, in whole seconds. */
  times: Record<number, number>;
  /** When a world's last level was first won, in milliseconds. */
  finishedAt: Record<number, number>;
  /** Worlds opened early with a video. */
  opened: number[];
}
export const noProgress = (): Progress => ({ stars: {}, times: {}, finishedAt: {}, opened: [] });

export type WorldState = { kind: 'open' } | { kind: 'waiting'; until: number } | { kind: 'locked' };

export function worldState(world: number, p: Progress, now: number, pro: boolean): WorldState {
  if (world === 1 || pro) return { kind: 'open' };
  // Someone whose Pro has ended keeps the worlds they have already played in.
  for (let n = firstLevel(world); n < firstLevel(world) + WORLD_SIZE; n++) if (p.stars[n]) return { kind: 'open' };
  const finished = p.finishedAt[world - 1];
  if (finished === undefined) return { kind: 'locked' };
  if (world < FIRST_WAITING_WORLD || p.opened.includes(world)) return { kind: 'open' };
  // A clock that was moved back must not turn the wait into weeks.
  const until = Math.min(finished, now) + WORLD_WAIT_HOURS * 3_600_000;
  return now >= until ? { kind: 'open' } : { kind: 'waiting', until };
}

export const levelOpen = (level: number, p: Progress, now: number, pro: boolean) =>
  worldState(worldOf(level), p, now, pro).kind === 'open' &&
  (level === firstLevel(worldOf(level)) || !!p.stars[level] || !!p.stars[level - 1]);

/** The first open level that has not been won, or null while the player waits (or has won them all). */
export function nextLevel(p: Progress, now: number, pro: boolean): number | null {
  for (let n = 1; n <= WORLDS * WORLD_SIZE; n++) if (!p.stars[n] && levelOpen(n, p, now, pro)) return n;
  return null;
}

/** Notes a win. `seconds` is null when the solving time isn't known. Returns the updated progress. */
export function winLevel(level: number, stars: number, seconds: number | null, p: Progress, now: number): Progress {
  const world = worldOf(level);
  const next: Progress = {
    ...p,
    stars: { ...p.stars, [level]: Math.max(stars, p.stars[level] ?? 0) },
    times: seconds === null ? p.times : { ...p.times, [level]: Math.min(seconds, p.times[level] ?? Infinity) },
    finishedAt: { ...p.finishedAt },
  };
  const all = Array.from({ length: WORLD_SIZE }, (_, k) => firstLevel(world) + k);
  if (!next.finishedAt[world] && all.every((n) => next.stars[n])) next.finishedAt[world] = now;
  return next;
}
