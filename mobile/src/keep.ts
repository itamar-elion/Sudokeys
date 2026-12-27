/**
 * Where the progress is kept. The phone's own storage is the source. A copy goes to the player's own cloud: iCloud here
 * in code, and on Android through Google's backup, which takes the file named in plugins/android.js.
 */
import { AppState, Platform } from 'react-native';
import Storage, { SQLiteStorage } from 'expo-sqlite/kv-store';
import Cloud from '../modules/cloud-copy';
import { PREFIX, copyKey, isPrivate, makeCopy, toDrop, toRestore, type Saved } from './copy';

/** On Android the backup takes a whole file, so what must not leave the phone has a file of its own. */
const Private = Platform.OS === 'android' ? new SQLiteStorage('Private') : Storage;
const placeOf = (key: string) => (isPrivate(key) ? Private : Storage);

export function readAll(): Saved {
  const saved: Saved = {};
  for (const store of new Set([Storage, Private])) {
    for (const key of store.getAllKeysSync()) {
      const text = key.startsWith(PREFIX) ? store.getItemSync(key) : null;
      if (text !== null) saved[key] = text;
    }
  }
  return saved;
}
function device(): string {
  let id = Storage.getItemSync('device');
  if (!id) {
    id = Math.random().toString(36).slice(2, 12);
    Storage.setItemSync('device', id);
  }
  return id;
}

let timer: ReturnType<typeof setTimeout> | null = null;
function copyNow(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!Cloud) return;
  try {
    const own = copyKey(device());
    const text = makeCopy(readAll(), Date.now());
    if (!text) return;
    for (const key of toDrop(Cloud.all(), own)) Cloud.remove(key);
    Cloud.set(own, text);
  } catch {
    // The phone's own storage has everything. The copy is tried again with the next save.
  }
}
/** iCloud slows down an app that writes too often, so a copy waits for a quiet moment or for the game to close. */
export function keep(key: string, text: string): void {
  placeOf(key).setItemSync(key, text);
  if (Cloud && !isPrivate(key)) timer ??= setTimeout(copyNow, 30_000);
}
AppState.addEventListener('change', (state) => { if (state !== 'active' && timer) copyNow(); });

/** On a device where nothing has been won: brings the copy back. True when there was one. */
export function bringBack(): boolean {
  if (!Cloud) return false;
  try {
    const saved = toRestore(readAll(), Cloud.all());
    if (!saved) return false;
    for (const key in saved) Storage.setItemSync(key, saved[key]);
    // A level that was begun here before the copy came belongs to the other progress.
    if (!saved[`${PREFIX}game-level`]) Storage.removeItemSync(`${PREFIX}game-level`);
    return true;
  } catch {
    return false;
  }
}
/** iCloud may only answer after the game has opened. */
export function whenCloudAnswers(run: () => void): () => void {
  const listener = Cloud?.addListener('onChange', run);
  return () => listener?.remove();
}
