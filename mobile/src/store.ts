/**
 * Real purchases, through Apple's and Google's own stores. Off unless a build is given EXPO_PUBLIC_PURCHASES=on: then the
 * store is never opened, the game gets no prices, and so it shows nothing for money (docs/PURCHASES.md).
 */
import {
  fetchProducts, finishTransaction, getAvailablePurchases, initConnection, purchaseErrorListener, purchaseUpdatedListener,
  requestPurchase, restorePurchases, type ProductSubscription, type Purchase,
} from 'expo-iap';
import { makeTill, type Answer } from './till';

export const SELLING = process.env.EXPO_PUBLIC_PURCHASES === 'on';

/** A subscription is asked for in its own way, and Google wants the token of the plan as well. */
const subscriptions = new Map<string, ProductSubscription>();
function request(sku: string) {
  const plan = subscriptions.get(sku);
  if (!plan) return requestPurchase({ request: { apple: { sku }, google: { skus: [sku] } }, type: 'in-app' });
  const offerToken = plan.subscriptionOffers?.find((o) => o.offerTokenAndroid)?.offerTokenAndroid;
  return requestPurchase({
    request: { apple: { sku }, google: { skus: [sku], subscriptionOffers: offerToken ? [{ sku, offerToken }] : [] } },
    type: 'subs',
  });
}

export function openTill(tell: (answer: Answer) => void) {
  const till = makeTill<Purchase>({
    connect: () => initConnection(),
    prices: async (skus) => {
      const products = (await fetchProducts({ skus, type: 'all' })) ?? [];
      for (const p of products) if (p.type === 'subs') subscriptions.set(p.id, p);
      return products.map(({ id, displayPrice }) => ({ id, displayPrice }));
    },
    owned: () => getAvailablePurchases(),
    request,
    finish: (purchase) => finishTransaction({ purchase, isConsumable: false }),
    sync: () => restorePurchases(),
  }, tell);
  // Before the store opens, because that is when it hands over what was paid for while the game was closed.
  purchaseUpdatedListener((p) => till.heard(p));
  purchaseErrorListener((e) => void till.failed(e));
  return till;
}
