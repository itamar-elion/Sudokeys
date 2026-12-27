/** The game's sounds (made by scripts/make-sounds.py). App only: the site never loads them. */
import type { SetId } from './sets';

const FILES = import.meta.glob<string>('./sounds/*.mp3', { query: '?url', import: 'default', eager: true });
type Sound = 'digit' | 'press' | 'key' | 'box' | 'wrong' | 'win' | 'chest' | 'buy' | 'shut' | `open-${SetId}`;
/** Those that are another sound, quieter or higher. */
const AS: Partial<Record<Sound, [file: string, volume: number, rate: number]>> = { digit: ['tap', 1, 1], press: ['tap', 0.5, 1.5] };
/** Every step of a combo sounds a note higher, on a scale where all notes fit. */
const STEPS = [0, 2, 4, 7, 9];

let on = false;
let audio: AudioContext | null = null;
const ready = new Map<string, Promise<AudioBuffer>>();
export const setSound = (value: boolean): void => { on = value; };

function load(file: string): Promise<AudioBuffer> {
  let sound = ready.get(file);
  if (!sound) {
    const url = FILES[`./sounds/${file}.mp3`];
    // In the phone app the sounds are inside the page itself.
    const bytes = url.startsWith('data:')
      ? Promise.resolve(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer)
      : fetch(url).then((r) => r.arrayBuffer());
    sound = bytes.then((b) => audio!.decodeAudioData(b));
    ready.set(file, sound);
  }
  return sound;
}
/** Phones only allow sound from the first touch on, so everything is made ready then. */
export function wakeSound(lock: SetId): void {
  if (!on) return;
  try {
    if (!audio) {
      audio = new AudioContext();
      // The player's own music goes on, and the switch that silences the phone silences the game.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      for (const file of ['tap', 'key', 'box', 'wrong', 'win', 'chest', 'shut', `open-${lock}`]) void load(file).catch(() => {});
    }
    void audio.resume();
  } catch {
    // No sound on this device.
  }
}

/** `step` is the combo's. */
export function sound(kind: Sound, step = 1, volume = 1): void {
  if (!on || !audio) return;
  const [file, loud, speed] = AS[kind] ?? [kind, 1, 1];
  const asked = performance.now();
  void load(file).then((buffer) => {
    // Late is worse than never.
    if (!audio || performance.now() - asked > 400) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed * (kind === 'key' ? 2 ** (STEPS[Math.min(STEPS.length, step) - 1] / 12) : kind === 'digit' ? 0.96 + Math.random() * 0.08 : 1);
    gain.gain.value = loud * volume;
    source.connect(gain).connect(audio.destination);
    source.start();
  }).catch(() => {});
}
