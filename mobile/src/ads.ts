/**
 * Google AdMob. Google's own test videos play unless a build is given real units, so nobody in a test version
 * can create false traffic. Apple's tracking question comes before the first video, and only a yes allows
 * personalised adverts.
 */
import { Platform } from 'react-native';
import { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } from 'expo-tracking-transparency';
import mobileAds, {
  AdEventType, AdsConsent, AdsConsentPrivacyOptionsRequirementStatus, RewardedAd, RewardedAdEventType, TestIds,
} from 'react-native-google-mobile-ads';

const OWN_UNIT = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS : process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID;
const UNIT = OWN_UNIT || TestIds.REWARDED;
const LOAD_MS = 15_000;

let ready: Promise<boolean> | null = null;
let choices = false;
export const offersAdChoices = () => choices;

/** Asks for consent where the law wants it, then starts the library. False when no advert may be asked for. */
export function prepareAds(): Promise<boolean> {
  ready ??= (async () => {
    try {
      await AdsConsent.gatherConsent();
    } catch {
      // Offline, or no consent message is set up at AdMob yet. The answer below decides.
    }
    try {
      const info = await AdsConsent.getConsentInfo();
      choices = info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
      // Test videos carry no personal data to Google's advertisers.
      if (!info.canRequestAds && UNIT !== TestIds.REWARDED) return false;
      await mobileAds().initialize();
      return true;
    } catch {
      return false;
    }
  })();
  // A failed start, such as without a connection, is tried again at the next video.
  void ready.then((ok) => { if (!ok) ready = null; });
  return ready;
}

/** Asks once, when a video is about to play, so that it is clear what the question is about. */
async function mayTrack(): Promise<boolean> {
  try {
    const now = await getTrackingPermissionsAsync();
    return (now.canAskAgain && !now.granted ? await requestTrackingPermissionsAsync() : now).granted;
  } catch {
    return false;
  }
}

export async function showAdChoices(): Promise<void> {
  await AdsConsent.showPrivacyOptionsForm().catch(() => {});
}

/** One video. Earned only once Google says so, and none when there is no advert, no connection or no answer in time. */
export async function showRewarded(): Promise<'earned' | 'closed' | 'none'> {
  if (!(await prepareAds())) return 'none';
  const personal = await mayTrack();
  return new Promise((resolve) => {
    const ad = RewardedAd.createForAdRequest(UNIT, { requestNonPersonalizedAdsOnly: !personal });
    let earned = false;
    const done = (result: 'earned' | 'closed' | 'none') => {
      clearTimeout(timer);
      stop.forEach((f) => f());
      resolve(result);
    };
    const timer = setTimeout(() => done('none'), LOAD_MS);
    const stop = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        clearTimeout(timer);
        ad.show().catch(() => done('none'));
      }),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; }),
      ad.addAdEventListener(AdEventType.CLOSED, () => done(earned ? 'earned' : 'closed')),
      ad.addAdEventListener(AdEventType.ERROR, () => done('none')),
    ];
    ad.load();
  });
}
