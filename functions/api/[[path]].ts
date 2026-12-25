/** The server: shared tables with checked scores, and daily totals of what happened in the game. */
import { EVENTS } from '../../src/events';
import type { LogEntry } from '../../src/game';
import { dailySetup } from '../../src/levels';
import { NICKNAMES } from '../../src/nickname';
import { MAX_LOG, verifyRun } from '../../src/verify';

interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface Env { DB?: { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown> } }
type Db = NonNullable<Env['DB']>;

const HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
  // No cookies or sign-in, so any page may ask. The phone app calls from an address of its own.
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const refuse = (error: string, status = 400) => reply({ error }, status);

const DAY_MS = 86_400_000;
const RUN_LIFE = 2 * DAY_MS;
const RUNS_PER_HOUR = 60;
const DAILY_KEPT_DAYS = 60;
const TOP = 20;
const COUNTED_PLACES = 1000;
const MAX_BODY = 200_000;

async function hash(player: string): Promise<{ id: string; name: number }> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`sudokeys:${player}`)));
  const id = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { id, name: ((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) % NICKNAMES };
}

/** A date somewhere on Earth right now. */
function isToday(day: unknown, now: number): day is string {
  if (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day)) return false;
  const start = Date.parse(day);
  return now >= start - 14 * 3_600_000 && now < start + DAY_MS + 12 * 3_600_000;
}
const isDay = (day: unknown): day is string => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day));

interface Row { player: string; name: number; keys: number; mistakes: number; at: number }

async function table(db: Db, mode: string, day: string, player: string) {
  const [from, where, args] = mode === 'daily' ? ['daily', 'day = ?', [day]] : ['endless', '1 = 1', []];
  const top = await db.prepare(`SELECT player, name, keys, mistakes FROM ${from} WHERE ${where} ORDER BY keys DESC, mistakes, at LIMIT ${TOP}`).bind(...args).all<Row>();
  const mine = await db.prepare(`SELECT * FROM ${from} WHERE ${where} AND player = ?`).bind(...args, player).first<Row>();
  let place: number | null = null;
  if (mine) {
    const better = await db.prepare(
      `SELECT COUNT(*) AS n FROM (SELECT 1 FROM ${from} WHERE ${where} AND (keys > ? OR (keys = ? AND (mistakes < ? OR (mistakes = ? AND at < ?)))) LIMIT ${COUNTED_PLACES})`,
    ).bind(...args, mine.keys, mine.keys, mine.mistakes, mine.mistakes, mine.at).first<{ n: number }>();
    if (better && better.n < COUNTED_PLACES) place = better.n + 1;
  }
  return {
    top: top.results.map((r) => ({ name: r.name, keys: r.keys, mistakes: r.mistakes, me: r.player === player })),
    mine: mine && { name: mine.name, keys: mine.keys, mistakes: mine.mistakes, place },
  };
}

async function handle(path: string, body: Record<string, unknown>, db: Db, now: number): Promise<Response> {
  if (path === 'count') {
    const events = Object.entries((body.events ?? {}) as Record<string, unknown>)
      .filter(([name, n]) => /^(site|app)\.\w+$/.test(name) && (EVENTS as readonly string[]).includes(name.split('.')[1]) && Number.isInteger(n) && (n as number) > 0)
      .slice(0, EVENTS.length);
    const day = new Date(now).toISOString().slice(0, 10);
    const add = db.prepare('INSERT INTO counts (day, name, n) VALUES (?, ?, ?) ON CONFLICT (day, name) DO UPDATE SET n = n + excluded.n');
    if (events.length) await db.batch(events.map(([name, n]) => add.bind(day, name, Math.min(n as number, 50))));
    return reply({ ok: true });
  }

  if (typeof body.player !== 'string' || !/^[0-9a-f]{32}$/.test(body.player)) return refuse('player');
  const { id: player, name } = await hash(body.player);
  const mode = body.mode === 'daily' ? 'daily' : 'endless';

  if (path === 'run') {
    if (mode === 'daily' && !isToday(body.day, now)) return refuse('day');
    const day = mode === 'daily' ? (body.day as string) : '';
    const recent = await db.prepare('SELECT COUNT(*) AS n FROM runs WHERE player = ? AND created > ?').bind(player, now - 3_600_000).first<{ n: number }>();
    if ((recent?.n ?? 0) >= RUNS_PER_HOUR) return refuse('too many', 429);
    const id = crypto.randomUUID();
    await db.batch([
      db.prepare('INSERT INTO runs (id, player, mode, day, created) VALUES (?, ?, ?, ?, ?)').bind(id, player, mode, day, now),
      db.prepare('DELETE FROM runs WHERE created < ?').bind(now - RUN_LIFE),
      db.prepare('DELETE FROM daily WHERE day < ?').bind(new Date(now - DAILY_KEPT_DAYS * DAY_MS).toISOString().slice(0, 10)),
    ]);
    return reply({ id });
  }

  if (path === 'score') {
    if (typeof body.run !== 'string') return refuse('run');
    const run = await db.prepare('SELECT mode, day, created, used FROM runs WHERE id = ? AND player = ?').bind(body.run, player).first<{ mode: 'daily' | 'endless'; day: string; created: number; used: number }>();
    if (!run || run.used || now - run.created > RUN_LIFE) return refuse('run');
    if (!Array.isArray(body.log) || body.log.length > MAX_LOG) return refuse('log');
    if (run.mode === 'daily' && body.start !== dailySetup(run.day).start) return refuse('start');
    const verdict = verifyRun({ mode: run.mode, start: body.start as string, log: body.log as LogEntry[] });
    if (!verdict.ok) return refuse(verdict.why, 422);
    // Play time can't be longer than the time that has really passed.
    if (verdict.seconds * 1000 > now - run.created + 10_000) return refuse('too soon', 422);
    const claimed = await db.prepare('UPDATE runs SET used = 1 WHERE id = ? AND used = 0').bind(body.run).run();
    if (!claimed.meta.changes) return refuse('run');
    const { keys, mistakes } = verdict;
    if (keys && run.mode === 'daily') {
      await db.prepare('INSERT OR IGNORE INTO daily (day, player, name, keys, mistakes, at) VALUES (?, ?, ?, ?, ?, ?)').bind(run.day, player, name, keys, mistakes, now).run();
    } else if (keys) {
      await db.prepare(
        'INSERT INTO endless (player, name, keys, mistakes, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (player) DO UPDATE SET keys = excluded.keys, mistakes = excluded.mistakes, at = excluded.at WHERE excluded.keys > keys OR (excluded.keys = keys AND excluded.mistakes < mistakes)',
      ).bind(player, name, keys, mistakes, now).run();
    }
    return reply(await table(db, run.mode, run.day, player));
  }

  if (path === 'scores') {
    if (mode === 'daily' && !isDay(body.day)) return refuse('day');
    return reply(await table(db, mode, mode === 'daily' ? (body.day as string) : '', player));
  }

  if (path === 'forget') {
    await db.batch(['runs', 'endless', 'daily'].map((from) => db.prepare(`DELETE FROM ${from} WHERE player = ?`).bind(player)));
    return reply({ ok: true });
  }
  return refuse('not found', 404);
}

export async function onRequest({ request, env, params }: { request: Request; env: Env; params: { path?: string | string[] } }): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEADERS });
  if (request.method !== 'POST') return refuse('method', 405);
  if (!env.DB) return refuse('unavailable', 503);
  const text = await request.text();
  if (text.length > MAX_BODY) return refuse('too long', 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return refuse('json');
  }
  if (!body || typeof body !== 'object') return refuse('json');
  try {
    return await handle([params.path].flat().join('/'), body as Record<string, unknown>, env.DB, Date.now());
  } catch (e) {
    // Most likely the tables aren't there yet. The game carries on without the server.
    console.error(e instanceof Error ? e.message : 'failed');
    return refuse('unavailable', 503);
  }
}
