import { inPhoneApp, shareNatively } from './native';

/** Opens the phone's share sheet, or copies the text where there is none. */
export async function shareText(text: string, query = ''): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const local = !location.protocol.startsWith('http') || /^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname);
  // A development address is useless to a friend.
  const full = local ? text : `${text}\n${location.origin}${location.pathname}${query}`;
  if (inPhoneApp) {
    shareNatively(full);
    return 'shared';
  }
  if (navigator.share) {
    try {
      await navigator.share({ text: full });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(full);
    return 'copied';
  } catch {
    return 'failed';
  }
}
