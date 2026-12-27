import { useMemo, useRef, useState } from 'react';
import { Linking, Share, StyleSheet, View, useColorScheme } from 'react-native';
import * as Haptics from 'expo-haptics';
import * as StoreReview from 'expo-store-review';
import Storage from 'expo-sqlite/kv-store';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import game from './src/game';
import { offersAdChoices, prepareAds, showAdChoices, showRewarded } from './src/ads';

/** The page is inside the app. The site's address gives it a place to save in, and reaches the shared tables. */
const SITE = 'https://sudokeys.pages.dev/';

type Message =
  | { type: 'save'; key: string; text: string }
  | { type: 'buzz'; kind: 'key' | 'wrong' | 'win' }
  | { type: 'share'; text: string }
  | { type: 'ad'; id: number }
  | { type: 'bar'; style: 'light' | 'dark' | 'auto' }
  | { type: 'review' }
  | { type: 'adChoices' };

/** Puts back what the web view may have lost, before the game starts. */
function restore(): string {
  const saved = Object.fromEntries(
    Storage.getAllKeysSync().filter((k) => k.startsWith('sudokeys-')).map((k) => [k, Storage.getItemSync(k)]),
  );
  return `try{const s=${JSON.stringify(saved)};for(const k in s)if(localStorage.getItem(k)===null)localStorage.setItem(k,s[k])}catch(e){}true;`;
}

const BUZZ = {
  key: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  wrong: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  win: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
};

export default function App() {
  const web = useRef<WebView<object>>(null);
  const background = useColorScheme() === 'dark' ? '#14191c' : '#ffffff';
  const [bar, setBar] = useState<'light' | 'dark' | 'auto'>('auto');
  const before = useMemo(restore, []);
  const source = useMemo(() => ({ html: game, baseUrl: SITE }), []);
  const tell = (message: object) => web.current?.injectJavaScript(`window.fromApp(${JSON.stringify(message)});true;`);

  const hear = async (text: string) => {
    const m = JSON.parse(text) as Message;
    if (m.type === 'save') Storage.setItemSync(m.key, m.text);
    else if (m.type === 'buzz') BUZZ[m.kind]().catch(() => {});
    else if (m.type === 'share') Share.share({ message: m.text }).catch(() => {});
    else if (m.type === 'ad') tell({ type: 'ad', id: m.id, earned: await showRewarded() });
    else if (m.type === 'bar') setBar(m.style);
    else if (m.type === 'review') {
      if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview().catch(() => {});
    } else if (m.type === 'adChoices') await showAdChoices();
  };

  return (
    <View style={[styles.fill, { backgroundColor: background }]}>
      <StatusBar style={bar} />
      <WebView<object>
        ref={web}
        source={source}
        style={[styles.fill, { backgroundColor: background }]}
        injectedJavaScriptBeforeContentLoaded={before}
        onMessage={(e) => void hear(e.nativeEvent.data)}
        onLoadEnd={() => void prepareAds().then(() => tell({ type: 'adChoices', offer: offersAdChoices() }))}
        // Only the game itself opens here. A link, such as the privacy page, opens in the browser.
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === SITE || url === 'about:blank') return true;
          Linking.openURL(url).catch(() => {});
          return false;
        }}
        onContentProcessDidTerminate={() => web.current?.reload()}
        originWhitelist={['*']}
        domStorageEnabled
        bounces={false}
        overScrollMode="never"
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

const styles = StyleSheet.create({ fill: { flex: 1 } });
