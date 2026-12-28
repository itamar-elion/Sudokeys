import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Platform, Share, StyleSheet, View, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as StoreReview from 'expo-store-review';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import game from './src/game';
import { offersAdChoices, prepareAds, showAdChoices, showRewarded } from './src/ads';
import { bringBack, keep, readAll, whenCloudAnswers } from './src/keep';
import { forgetReminder, remind } from './src/remind';
import { SELLING, openTill } from './src/store';

/** The page is inside the app. The site's address gives it a place to save in, and reaches the shared tables. */
const SITE = 'https://sudokeys.pages.dev/';
const ANDROID = Platform.OS === 'android';

type Message =
  | { type: 'save'; key: string; text: string }
  | { type: 'buzz'; kind: 'key' | 'wrong' | 'win' }
  | { type: 'share'; text: string }
  | { type: 'ad'; id: number }
  | { type: 'bar'; style: 'light' | 'dark' | 'auto'; color?: string }
  | { type: 'review' }
  | { type: 'adChoices' }
  | { type: 'remind'; at: number; title: string; text: string }
  | { type: 'forgetReminder' }
  | { type: 'exit' }
  | { type: 'store'; products: string[] }
  | { type: 'buy'; id: number; product: string }
  | { type: 'restore'; id: number }
  | { type: 'page'; insets: boolean; modern: boolean };

/** Puts back what the web view may have lost, before the game starts. A copy from the cloud (`all`) replaces what is there. */
const restore = (all: boolean) =>
  `try{const s=${JSON.stringify(readAll())};for(const k in s)if(${all}||localStorage.getItem(k)===null)localStorage.setItem(k,s[k])}catch(e){}true;`;

/** Older web views on Android say nothing about the phone's bars, and very old ones don't know the page's colours. */
const LOOK = `(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(d);const c=getComputedStyle(d);const insets=['Top','Right','Bottom','Left'].some(k=>parseFloat(c['padding'+k])>0);d.remove();window.ReactNativeWebView.postMessage(JSON.stringify({type:'page',insets,modern:CSS.supports('color','light-dark(red,red)')&&CSS.supports('width','1cqw')}))})();true;`;

function askForUpdate(): void {
  const hebrew = (readAll()['sudokeys-lang'] ?? Intl.DateTimeFormat().resolvedOptions().locale).includes('he');
  const [title, text, go, later] = hebrew
    ? ['צריך עדכון קטן', 'חלק מהמסך לא ייראה טוב עד שמעדכנים את Android System WebView. זה בחינם ולוקח רגע.', 'לעדכן', 'אחר כך']
    : ['A small update is needed', 'Parts of the screen won’t look right until Android System WebView is updated. It’s free and quick.', 'Update', 'Later'];
  Alert.alert(title, text, [
    { text: later, style: 'cancel' },
    { text: go, onPress: () => void Linking.openURL('https://play.google.com/store/apps/details?id=com.google.android.webview').catch(() => {}) },
  ]);
}

const BUZZ = {
  key: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  wrong: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  win: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
};

function Game() {
  const web = useRef<WebView<object>>(null);
  const loaded = useRef(false);
  const insets = useSafeAreaInsets();
  const background = useColorScheme() === 'dark' ? '#14191c' : '#ffffff';
  const [bar, setBar] = useState<{ style: 'light' | 'dark' | 'auto'; color?: string }>({ style: 'auto' });
  /** The page keeps clear of the phone's bars by itself. Where it can't, the app leaves the room. */
  const [padded, setPadded] = useState(false);
  /** A new number opens the page again from the start. */
  const [page, setPage] = useState(() => ({ n: 0, before: restore(bringBack()) }));
  const source = useMemo(() => ({ html: game, baseUrl: SITE }), []);
  const tell = (message: object) => web.current?.injectJavaScript(`window.fromApp?.(${JSON.stringify(message)});true;`);
  const till = useRef<ReturnType<typeof openTill> | null>(null);
  const openAgain = useCallback((all: boolean) => {
    loaded.current = false;
    setPage((p) => ({ n: p.n + 1, before: restore(all) }));
  }, []);

  useEffect(() => whenCloudAnswers(() => { if (bringBack()) openAgain(true); }), [openAgain]);
  // The page decides what back means: close a panel, pause, or go to the menu. In the menu it says 'exit'.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!loaded.current) return false;
      tell({ type: 'back' });
      return true;
    });
    return () => back.remove();
  }, []);

  const hear = async (text: string) => {
    const m = JSON.parse(text) as Message;
    if (m.type === 'save') keep(m.key, m.text);
    else if (m.type === 'buzz') BUZZ[m.kind]().catch(() => {});
    else if (m.type === 'share') Share.share({ message: m.text }).catch(() => {});
    else if (m.type === 'ad') tell({ type: 'ad', id: m.id, earned: await showRewarded() });
    else if (m.type === 'bar') setBar({ style: m.style, color: m.color });
    else if (m.type === 'review') {
      if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview().catch(() => {});
    } else if (m.type === 'adChoices') await showAdChoices();
    else if (m.type === 'remind') await remind(m.at, m.title, m.text).catch(() => {});
    else if (m.type === 'forgetReminder') await forgetReminder().catch(() => {});
    else if (m.type === 'store') {
      if (SELLING) await (till.current ??= openTill(tell)).open(m.products);
    } else if (m.type === 'buy') await till.current?.buy(m.id, m.product);
    else if (m.type === 'restore') await till.current?.restore(m.id);
    else if (m.type === 'exit') BackHandler.exitApp();
    else if (m.type === 'page' && ANDROID) {
      setPadded(!m.insets);
      if (!m.modern) askForUpdate();
    }
  };

  const color = bar.color ?? background;
  return (
    <View
      style={[
        styles.fill, { backgroundColor: color },
        padded && { paddingTop: insets.top, paddingRight: insets.right, paddingBottom: insets.bottom, paddingLeft: insets.left },
      ]}
    >
      <StatusBar style={bar.style} />
      <WebView<object>
        key={page.n}
        ref={web}
        source={source}
        style={[styles.fill, { backgroundColor: color }]}
        injectedJavaScriptBeforeContentLoaded={page.before}
        injectedJavaScript={ANDROID ? LOOK : undefined}
        onMessage={(e) => void hear(e.nativeEvent.data)}
        onLoadEnd={() => {
          loaded.current = true;
          void prepareAds().then(() => tell({ type: 'adChoices', offer: offersAdChoices() }));
        }}
        // Only the game itself opens here. A link, such as the privacy page, opens in the browser.
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === SITE || url === 'about:blank') return true;
          Linking.openURL(url).catch(() => {});
          return false;
        }}
        // Either phone may close a page in the background to save memory. The game goes on from where it was saved.
        onContentProcessDidTerminate={() => web.current?.reload()}
        onRenderProcessGone={() => openAgain(false)}
        originWhitelist={['*']}
        domStorageEnabled
        bounces={false}
        overScrollMode="never"
        setBuiltInZoomControls={false}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        allowsLinkPreview={false}
        dataDetectorTypes="none"
        textZoom={100}
        webviewDebuggingEnabled={__DEV__}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <Game />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
