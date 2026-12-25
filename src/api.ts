/** The server. Everything here may fail, and the game must not care. */
import { EVENTS, type EventName } from './events';
import type { Game } from './game';
import { addPending, dropPending, pendingRuns, playerId, forgetPlayer } from './storage';

/** The site's own address, or the one a phone build is given. */
const BASE = import.meta.env.VITE_API ?? '';

export interface Table {
  top: { name: number; keys: number; mistakes: number; me: boolean }[];
  mine: { name: number; keys: number; mistakes: number; place: number | null } | null;
}

class Refused extends Error {}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${BASE}/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  // A 4xx is final. Anything else may work later.
  if (r.status >= 400 && r.status < 500) throw new Refused(String(r.status));
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
}

/** Asks for a run number once, with the first digit. Without one the result stays on the device. */
export async function beginRun(g: Game): Promise<void> {
  if (g.run !== '' || g.elapsed < 0 || g.mode === 'level') return;
  g.run = '-';
  try {
    g.run = (await post<{ id: string }>('run', { player: playerId(), mode: g.mode, day: g.day })).id;
  } catch {
    // Offline or no server.
  }
}

/** Hands in a finished run. Null when it can't be ranked now; it is kept for later if that could help. */
export async function endRunOnline(g: Game): Promise<Table | null> {
  if (!g.run || g.run === '-' || !g.keys) return null;
  const claim = { player: playerId(), run: g.run, start: g.start, log: g.log };
  try {
    return await post<Table>('score', claim);
  } catch (e) {
    if (!(e instanceof Refused)) addPending(claim);
    return null;
  }
}

/** Runs that ended without a connection. */
export async function sendPending(): Promise<void> {
  for (const claim of pendingRuns()) {
    try {
      await post('score', claim);
    } catch (e) {
      if (!(e instanceof Refused)) return;
    }
    dropPending(claim.run);
  }
}

export const getTable = (mode: 'daily' | 'endless', day: string) => post<Table>('scores', { player: playerId(), mode, day });

export async function deleteScores(): Promise<void> {
  await post('forget', { player: playerId() });
  forgetPlayer();
}

// ---------- totals ----------
const waiting: Partial<Record<EventName, number>> = {};
const silent = navigator.doNotTrack === '1' || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export function count(name: EventName): void {
  if (!silent) waiting[name] = (waiting[name] ?? 0) + 1;
}
/** Sent together when the page is put away, to keep the number of requests small. */
export function sendCounts(edition: string): void {
  const events = Object.fromEntries(EVENTS.filter((n) => waiting[n]).map((n) => [`${edition}.${n}`, waiting[n]]));
  if (!Object.keys(events).length) return;
  for (const n of EVENTS) delete waiting[n];
  void fetch(`${BASE}/api/count`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ events }), keepalive: true,
  }).catch(() => undefined);
}
