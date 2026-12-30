/** The line to the phone app, which shows the game in a web view (mobile/App.tsx). On the site none of it does anything. */
import type { Ads, VideoEnd } from './ads';
import type { Outcome, Store } from './purchases';

interface Host {
  ReactNativeWebView?: { postMessage(text: string): void };
  /** Called by the app. */
  fromApp?: (message: { type: 'ad'; id: number; end: VideoEnd } | { type: 'adChoices'; offer: boolean } | { type: 'back' } | { type: 'store'; prices?: Record<string, string>; owned?: string[] } | { type: 'paid'; id: number; outcome: Outcome }) => void;
}
const host = (typeof window === 'undefined' ? {} : window) as Host;

export const inPhoneApp = !!host.ReactNativeWebView;
const send = (message: object) => host.ReactNativeWebView?.postMessage(JSON.stringify(message));

/** The app keeps a copy of what is saved, because a phone may clear a web view's own storage. */
export const mirror = (key: string, text: string) => send({ type: 'save', key, text });
export const buzz = (kind: 'key' | 'wrong' | 'win') => send({ type: 'buzz', kind });
/** So that the clock and battery at the top of the phone can be read over the board in use, on a strip of its colour. */
export const tellScheme = (scheme: string) => {
  if (inPhoneApp) send({ type: 'bar', style: scheme === 'dark' ? 'light' : scheme === 'light' ? 'dark' : 'auto', color: getComputedStyle(document.body).backgroundColor });
};
export const shareNatively = (text: string) => send({ type: 'share', text });
/** Google's own screen for changing the choice about adverts. Only offered where the law asks for it. */
export const openAdChoices = () => send({ type: 'adChoices' });
/** Apple's own question about a rating. The phone decides whether to show it, a few times a year at most. */
export const askReview = () => send({ type: 'review' });
/**
 * A notification from the phone itself at this time (in milliseconds), for a world that opens. There is only ever one, and
 * a new time replaces the old. The first call brings up the phone's question about notifications, so call it from a tap.
 */
export const remindAt = (at: number, title: string, text: string) => send({ type: 'remind', at, title, text });
export const cancelReminder = () => send({ type: 'forgetReminder' });
/** Android's back button. The handler closes or leaves something and returns true, or false to leave the app. */
export const onBack = (handler: () => boolean): void => { goBack = handler; };
let goBack = () => false;
let adChoices = false;
export const hasAdChoices = () => adChoices;

let prices: Record<string, string> = {};
let storeSays: (owned?: string[]) => void = () => {};
let lastPayment = 0;
const paying = new Map<number, (outcome: Outcome) => void>();
const pay = (message: object) =>
  new Promise<Outcome>((resolve) => {
    const id = ++lastPayment;
    paying.set(id, resolve);
    send({ ...message, id });
  });
/** Apple's or Google's store. An app that was built without purchases never answers, so there are no prices. */
export const phoneStore: Store = {
  open: (products, heard) => {
    storeSays = heard;
    send({ type: 'store', products });
  },
  price: (product) => prices[product],
  buy: (product) => pay({ type: 'buy', product }),
  restore: () => pay({ type: 'restore' }),
};

let lastAd = 0;
const waiting = new Map<number, (end: VideoEnd) => void>();
host.fromApp = (m) => {
  if (m.type === 'adChoices') adChoices = m.offer;
  else if (m.type === 'back') {
    if (!goBack()) send({ type: 'exit' });
  }
  else if (m.type === 'store') {
    prices = m.prices ?? prices;
    storeSays(m.owned);
  } else if (m.type === 'paid') {
    paying.get(m.id)?.(m.outcome);
    paying.delete(m.id);
  } else {
    waiting.get(m.id)?.(m.end);
    waiting.delete(m.id);
  }
};

export const phoneAds: Ads = {
  real: true,
  rewarded: () =>
    new Promise((resolve) => {
      const id = ++lastAd;
      waiting.set(id, resolve);
      send({ type: 'ad', id });
    }),
  // Deliberately empty for now, as in demoAds.
  afterLevel: () => Promise.resolve(),
};
