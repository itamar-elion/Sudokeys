export type Plan = 'monthly' | 'yearly';

export interface Purchases {
  /** False until a store is connected: the Pro screen then only says what is coming. */
  readonly available: boolean;
  isPro(): boolean;
  /** Resolves true once the player has Pro. A new subscriber's first week is free, which the store applies. */
  buy(plan: Plan): Promise<boolean>;
  restore(): Promise<boolean>;
}

/** No store yet, so nobody can have Pro. The one exception is `npm run dev`, to see the game as a Pro player. */
export const noStore: Purchases = {
  available: false,
  isPro: () => import.meta.env.DEV && typeof localStorage !== 'undefined' && localStorage.getItem('sudokeys-dev-pro') === '1',
  buy: () => Promise.resolve(false),
  restore: () => Promise.resolve(false),
};
