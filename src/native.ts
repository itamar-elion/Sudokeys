/** The line to the phone app, which shows the game in a web view (mobile/App.tsx). On the site none of it does anything. */
import type { Ads } from './ads';

interface Host {
  ReactNativeWebView?: { postMessage(text: string): void };
  /** Called by the app. */
  fromApp?: (message: { type: 'ad'; id: number; earned: boolean } | { type: 'adChoices'; offer: boolean }) => void;
}
const host = (typeof window === 'undefined' ? {} : window) as Host;

export const inPhoneApp = !!host.ReactNativeWebView;
const send = (message: object) => host.ReactNativeWebView?.postMessage(JSON.stringify(message));

/** The app keeps a copy of what is saved, because a phone may clear a web view's own storage. */
export const mirror = (key: string, text: string) => send({ type: 'save', key, text });
export const buzz = (kind: 'key' | 'wrong' | 'win') => send({ type: 'buzz', kind });
/** So that the clock and battery at the top of the phone can be read over the board in use. */
export const tellScheme = (scheme: string) => send({ type: 'bar', style: scheme === 'dark' ? 'light' : scheme === 'light' ? 'dark' : 'auto' });
export const shareNatively = (text: string) => send({ type: 'share', text });
/** Google's own screen for changing the choice about adverts. Only offered where the law asks for it. */
export const openAdChoices = () => send({ type: 'adChoices' });
/** Apple's own question about a rating. The phone decides whether to show it, a few times a year at most. */
export const askReview = () => send({ type: 'review' });
let adChoices = false;
export const hasAdChoices = () => adChoices;

let lastAd = 0;
const waiting = new Map<number, (earned: boolean) => void>();
host.fromApp = (m) => {
  if (m.type === 'adChoices') adChoices = m.offer;
  else {
    waiting.get(m.id)?.(m.earned);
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
