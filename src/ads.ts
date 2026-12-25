export interface RewardedAds {
  /** False for the stand-in, so that the screen can say so. */
  readonly real: boolean;
  /** Resolves true once the viewer has earned the reward, false if the video failed or was closed. */
  show(onProgress: (done: number, secondsLeft: number) => void): Promise<boolean>;
}

/** Stand-in with no advert. Replace it with an ad network's player, such as AdMob in the native app. */
export const demoAds: RewardedAds = {
  real: false,
  show: (onProgress) =>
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
};
