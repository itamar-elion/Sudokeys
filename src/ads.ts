export interface Ads {
  /** False for the stand-in, so that the screen can say so. */
  readonly real: boolean;
  /** Resolves true once the viewer has earned the reward, false if the video failed or was closed. */
  rewarded(onProgress: (done: number, secondsLeft: number) => void): Promise<boolean>;
  /** The place for a full-screen advert after a level is won. Resolves when the game may go on. */
  afterLevel(level: number): Promise<void>;
}

/** Stand-in with no advert. An ad network's player, such as AdMob in the native app, replaces it. */
export const demoAds: Ads = {
  real: false,
  rewarded: (onProgress) =>
    new Promise((resolve) => {
      const length = 5000;
      const from = performance.now();
      const timer = setInterval(() => {
        const done = Math.min(1, (performance.now() - from) / length);
        onProgress(done, Math.ceil(((1 - done) * length) / 1000));
        if (done === 1) {
          clearInterval(timer);
          resolve(true);
        }
      }, 100);
    }),
  // Deliberately empty for now.
  afterLevel: () => Promise.resolve(),
};
