/** One local notification, for when the next world opens. Nothing goes through a server. */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const ID = 'world';
const CHANNEL = 'worlds';

/** Asks the phone's question about notifications if it was never answered, then sets the time. A no is final here. */
export async function remind(at: number, title: string, body: string): Promise<boolean> {
  if (!(at > Date.now())) return false;
  // Android 13 asks its question only once there is a channel.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: title, importance: Notifications.AndroidImportance.DEFAULT });
  }
  const now = await Notifications.getPermissionsAsync();
  const { granted } = now.granted || !now.canAskAgain ? now : await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  if (!granted) return false;
  // The same name each time, so a new time replaces the old one.
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title, body, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
  return true;
}
export async function forgetReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(ID);
  await Notifications.dismissNotificationAsync(ID);
}
