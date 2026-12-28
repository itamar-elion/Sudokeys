import { describe, expect, it } from 'vitest';
import { copyKey, makeCopy, toDrop, toRestore, worth, type Saved } from '../mobile/src/copy';

const player = (levels: number, xp = 0): Saved => ({
  'sudokeys-progress': JSON.stringify({ stars: Object.fromEntries(Array.from({ length: levels }, (_, i) => [i + 1, 3])) }),
  'sudokeys-collection': JSON.stringify({ xp }),
  'sudokeys-player': '"secret"', 'sudokeys-pending': '[]', 'sudokeys-game': '{"run":"r"}', 'sudokeys-game-daily': '{}',
  'sudokeys-paid': '["sudokeys.remove_ads"]',
});
const cloud = (...saved: Saved[]) => Object.fromEntries(saved.map((s, i) => [copyKey(`d${i}`), makeCopy(s, i)!]));

describe('the copy in the cloud', () => {
  it('holds no purchases, which the store itself brings to a new phone', () => {
    expect(makeCopy(player(3), 1)).not.toContain('remove_ads');
  });
  it('holds nothing that opens the player’s scores on the server', () => {
    const text = makeCopy(player(3), 1)!;
    expect(text).not.toContain('secret');
    expect(Object.keys((JSON.parse(text) as { saved: Saved }).saved)).toEqual(['sudokeys-progress', 'sudokeys-collection']);
  });
  it('is not made before anything was won', () => {
    expect(makeCopy(player(0), 1)).toBeNull();
    expect(makeCopy({ 'sudokeys-guided': 'true' }, 1)).toBeNull();
  });
  it('comes back on a new device, the furthest one first', () => {
    const back = toRestore({ 'sudokeys-guided': 'true' }, cloud(player(40, 900), player(2, 30)))!;
    expect(worth(back)).toBe(worth(player(40, 900)));
  });
  it('never replaces progress, however small', () => {
    expect(toRestore(player(1), cloud(player(40, 900)))).toBeNull();
    expect(toRestore({ 'sudokeys-runs': '[{"keys":4,"at":1}]' }, cloud(player(40)))).toBeNull();
  });
  it('is ignored when it can’t be read', () => {
    expect(toRestore({}, { [copyKey('x')]: '{oops', other: 'text' })).toBeNull();
  });
  it('makes room by dropping the least of the old devices, and never its own', () => {
    const all = cloud(...Array.from({ length: 15 }, (_, i) => player(i + 1)));
    const gone = toDrop(all, copyKey('d0'));
    expect(gone).toHaveLength(3);
    expect(gone).not.toContain(copyKey('d0'));
    expect(gone).not.toContain(copyKey('d14'));
  });
});
