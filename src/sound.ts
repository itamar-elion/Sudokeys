/** Short sounds, made on the spot. App only. */
let on = false;
let audio: AudioContext | null = null;
export const setSound = (value: boolean): void => { on = value; };

/** Notes of a scale without half steps, so that anything played together fits. */
const NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
function note(hz: number, at = 0, length = 0.18, volume = 0.12, type: OscillatorType = 'triangle'): void {
  audio ??= new AudioContext();
  void audio.resume();
  const start = audio.currentTime + at;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

/** `step` is the combo's: every step sounds a note higher. */
export function sound(kind: 'digit' | 'key' | 'wrong' | 'win' | 'open', step = 1): void {
  if (!on) return;
  try {
    if (kind === 'digit') note(NOTES[0] / 2, 0, 0.07, 0.06);
    if (kind === 'key') [0, 1, 2].slice(0, step > 2 ? 3 : 2).forEach((k) => note(NOTES[Math.min(NOTES.length - 1, step - 1 + k)], k * 0.08, 0.28));
    if (kind === 'wrong') note(155, 0, 0.22, 0.1, 'sine');
    if (kind === 'win') NOTES.slice(0, 6).forEach((hz, k) => note(hz, k * 0.07, 0.3));
    if (kind === 'open') [0, 2, 4, 5].forEach((n, k) => note(NOTES[n], k * 0.1, 0.45));
  } catch {
    // No sound on this device.
  }
}
