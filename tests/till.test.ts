import { expect, it } from 'vitest';
import { makeTill, type Bought, type Shop } from '../mobile/src/till';

const paid = (productId: string, more: Partial<Bought> = {}): Bought => ({ productId, purchaseState: 'purchased', ...more });
/** A shop that answers at once, and notes what it was asked. */
function setup(over: Partial<Shop<Bought>> = {}) {
  const said: object[] = [];
  const finished: string[] = [];
  const shop: Shop<Bought> = {
    connect: () => Promise.resolve(),
    prices: (ids) => Promise.resolve(ids.map((id) => ({ id, displayPrice: '$1' }))),
    owned: () => Promise.resolve([]),
    request: () => Promise.resolve(),
    finish: (p) => { finished.push(p.productId); return Promise.resolve(); },
    sync: () => Promise.resolve(),
    ...over,
  };
  return { till: makeTill(shop, (m) => said.push(m)), said, finished };
}

it('tells the prices and what is owned', async () => {
  const { till, said } = setup({ owned: () => Promise.resolve([paid('a'), paid('b', { purchaseState: 'pending' })]) });
  await till.open(['a', 'b']);
  expect(said).toEqual([{ type: 'store', owned: ['a'] }, { type: 'store', prices: { a: '$1', b: '$1' } }]);
});
it('says nothing about what is owned when the store does not answer', async () => {
  const { till, said } = setup({ owned: () => Promise.reject(new Error('offline')) });
  await till.open(['a']);
  expect(said).toEqual([{ type: 'store', prices: { a: '$1' } }]);
});
it('connects again after a failure', async () => {
  let tries = 0;
  const { till, said } = setup({ connect: () => (++tries === 1 ? Promise.reject(new Error('no')) : Promise.resolve()) });
  await till.open(['a']);
  expect(said).toEqual([]);
  await till.open(['a']);
  expect(said).toHaveLength(2);
});
it('hands over a purchase before it answers, and finishes it', async () => {
  const { till, said, finished } = setup();
  await till.buy(7, 'a');
  till.heard(paid('a'));
  expect(said).toEqual([{ type: 'store', owned: ['a'] }, { type: 'paid', id: 7, outcome: 'bought' }]);
  expect(finished).toEqual(['a']);
});
it('hands over nothing while a payment waits for approval, and does so when it comes', async () => {
  const { till, said, finished } = setup();
  await till.buy(1, 'a');
  till.heard(paid('a', { purchaseState: 'pending' }));
  expect(said).toEqual([{ type: 'paid', id: 1, outcome: 'waiting' }]);
  expect(finished).toEqual([]);
  till.heard(paid('a'));
  expect(said.slice(1)).toEqual([{ type: 'store', owned: ['a'] }]);
});
it('answers once, and tells a change of mind from a failure', async () => {
  const { till, said } = setup({ request: () => Promise.reject(Object.assign(new Error(), { code: 'user-cancelled' })) });
  await till.buy(1, 'a');
  await till.failed({ code: 'user-cancelled' });
  expect(said).toEqual([{ type: 'paid', id: 1, outcome: 'cancelled' }]);
  const other = setup({ request: () => Promise.reject(new Error('broken')) });
  await other.till.buy(2, 'a');
  expect(other.said).toEqual([{ type: 'paid', id: 2, outcome: 'failed' }]);
});
it('gives what was already owned instead of failing', async () => {
  const { till, said } = setup({
    request: () => Promise.reject(Object.assign(new Error(), { code: 'already-owned' })),
    owned: () => Promise.resolve([paid('a')]),
  });
  await till.buy(3, 'a');
  expect(said).toEqual([{ type: 'store', owned: ['a'] }, { type: 'paid', id: 3, outcome: 'bought' }]);
});
it('restores, and says when there was nothing', async () => {
  const some = setup({ owned: () => Promise.resolve([paid('a')]) });
  await some.till.restore(1);
  expect(some.said.at(-1)).toEqual({ type: 'paid', id: 1, outcome: 'bought' });
  const none = setup();
  await none.till.restore(2);
  expect(none.said.at(-1)).toEqual({ type: 'paid', id: 2, outcome: 'nothing' });
  const offline = setup({ sync: () => Promise.reject(new Error('offline')) });
  await offline.till.restore(3);
  expect(offline.said).toEqual([{ type: 'paid', id: 3, outcome: 'failed' }]);
});
it('finishes a purchase that a closed app left behind, since Google refunds those', async () => {
  const { till, finished } = setup({
    owned: () => Promise.resolve([paid('a', { isAcknowledgedAndroid: false }), paid('b', { isAcknowledgedAndroid: true })]),
  });
  await till.open(['a', 'b']);
  expect(finished).toEqual(['a']);
});
it('keeps a purchase that comes while the list of what is owned is on its way', async () => {
  let answer: (p: Bought[]) => void = () => {};
  const { till, said } = setup({ owned: () => new Promise((r) => { answer = r; }) });
  const opening = till.open(['a']);
  await Promise.resolve();
  await Promise.resolve();
  till.heard(paid('a'));
  answer([]);
  await opening;
  expect(said.filter((m) => 'owned' in m).at(-1)).toEqual({ type: 'store', owned: ['a'] });
});
