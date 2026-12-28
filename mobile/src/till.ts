/**
 * The rules of a real purchase: what counts as owned, when the game is told, and when the store is told that the player
 * got it. No phone code here, so that it can be tested. store.ts gives it the real store.
 */
export interface Bought {
  productId: string;
  purchaseState: string;
  isAcknowledgedAndroid?: boolean | null;
}
export interface Shop<P extends Bought> {
  connect(): Promise<unknown>;
  prices(products: string[]): Promise<{ id: string; displayPrice: string }[]>;
  owned(): Promise<P[]>;
  request(product: string): Promise<unknown>;
  /** Tells the store that the player got it. Google gives the money back after three days without this. */
  finish(purchase: P): Promise<unknown>;
  /** Asks the store's server again, for a restore. */
  sync(): Promise<unknown>;
}
type Outcome = 'bought' | 'cancelled' | 'waiting' | 'nothing' | 'failed';
export type Answer =
  | { type: 'store'; prices?: Record<string, string>; owned?: string[] }
  | { type: 'paid'; id: number; outcome: Outcome };

const paidFor = (p: Bought) => p.purchaseState === 'purchased';
const codeOf = (error: unknown) => (error as { code?: string } | null)?.code;

export function makeTill<P extends Bought>(shop: Shop<P>, tell: (answer: Answer) => void) {
  let connected: Promise<unknown> | null = null;
  let owned: string[] = [];
  /** Goes up with every purchase, so that a list that was asked for before it is not believed. */
  let sales = 0;
  let buying: { id: number; product: string } | null = null;

  const connect = () => {
    connected ??= shop.connect().catch((e: unknown) => { connected = null; throw e; });
    return connected;
  };
  const answer = (outcome: Outcome) => {
    if (buying) tell({ type: 'paid', id: buying.id, outcome });
    buying = null;
  };
  // A purchase that couldn't be finished now is finished the next time the game opens.
  const finish = (p: P) => void shop.finish(p).catch(() => {});

  async function refresh(): Promise<void> {
    const before = sales;
    const list = (await shop.owned()).filter(paidFor);
    list.filter((p) => p.isAcknowledgedAndroid === false).forEach(finish);
    const found = list.map((p) => p.productId);
    owned = sales === before ? found : [...new Set([...found, ...owned])];
    tell({ type: 'store', owned });
  }

  async function failed(error: unknown): Promise<void> {
    const code = codeOf(error);
    if (code === 'already-owned' && buying) {
      const { product } = buying;
      await refresh().catch(() => {});
      return answer(owned.includes(product) ? 'bought' : 'failed');
    }
    answer(code === 'user-cancelled' || code === 'purchase-in-progress' ? 'cancelled' : code === 'deferred-payment' || code === 'pending' ? 'waiting' : 'failed');
  }

  return {
    failed,
    /** A purchase that went through: just now, on another device, or after a parent said yes. */
    heard(p: P): void {
      const mine = buying?.product === p.productId;
      if (!paidFor(p)) { if (mine) answer('waiting'); return; }
      sales++;
      owned = [...new Set([...owned, p.productId])];
      tell({ type: 'store', owned });
      finish(p);
      if (mine) answer('bought');
    },
    async open(products: string[]): Promise<void> {
      try {
        await connect();
      } catch {
        return; // No store on this phone, or no connection. The shop goes on with keys alone.
      }
      await Promise.all([
        refresh().catch(() => {}),
        shop.prices(products)
          .then((list) => tell({ type: 'store', prices: Object.fromEntries(list.map((p) => [p.id, p.displayPrice])) }))
          .catch(() => {}),
      ]);
    },
    async buy(id: number, product: string): Promise<void> {
      buying = { id, product };
      try {
        await connect();
        await shop.request(product);
      } catch (e) {
        await failed(e);
      }
    },
    async restore(id: number): Promise<void> {
      let outcome: Outcome = 'failed';
      try {
        await connect();
        await shop.sync();
        await refresh();
        outcome = owned.length ? 'bought' : 'nothing';
      } catch {
        // Offline, or the player closed the store's own sign-in.
      }
      tell({ type: 'paid', id, outcome });
    },
  };
}
