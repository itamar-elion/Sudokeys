"""Makes the game's sounds (src/sounds/*.mp3). Run: python3 scripts/make-sounds.py   (needs numpy, scipy and ffmpeg)

Nothing is recorded: struck things are sums of the tones that wood, stone, metal and glass ring with, strings are plucked
delay lines, and everything is heard in the same small room. All the notes are from C major pentatonic, so that any two
sounds that meet are in tune.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
rng = np.random.default_rng(7)
C, D, E, G, A = 261.63, 293.66, 329.63, 392.0, 440.0


def t(sec): return np.arange(int(SR * sec)) / SR
def band(x, lo=None, hi=None, order=2):
    if lo and hi: s = butter(order, [lo, hi], 'band', fs=SR, output='sos')
    elif lo: s = butter(order, lo, 'high', fs=SR, output='sos')
    else: s = butter(order, hi, 'low', fs=SR, output='sos')
    return sosfilt(s, x)
def noise(sec): return rng.standard_normal(int(SR * sec))
def env(sec, attack=.01, power=2.):
    x = t(sec); e = np.clip(1 - x / sec, 0, 1) ** power
    return e * np.clip(x / attack, 0, 1)
def swell(sec, peak=.5):
    x = t(sec) / sec
    return np.sin(np.pi * np.where(x < peak, x / peak / 2, .5 + (x - peak) / (1 - peak) / 2)) ** 1.5
def mix(sec, *parts):
    """Each part is (when, sound, loudness)."""
    out = np.zeros(int(SR * sec))
    for at, x, v in parts:
        i = int(SR * at); x = x[:max(0, len(out) - i)]
        out[i:i + len(x)] += x * v
    return out
def struck(f, ratios, decays, amps, sec=None, soft=.0015):
    """Something hit once. Its tones die away at their own speed, the high ones first."""
    sec = sec or max(decays) * 5
    x = t(sec); y = sum(a * np.sin(2 * np.pi * f * r * x + rng.uniform(0, 6)) * np.exp(-x / d) for r, d, a in zip(ratios, decays, amps))
    return y * (1 - np.exp(-x / soft)) / sum(amps)
def wood(f, d=.05): return struck(f, [1, 2.57, 4.95], [d, d * .5, d * .25], [1, .35, .12]) + mix(d * 5, (0, band(noise(.012), 300, 2200) * env(.012, .001), .12))
def stone(f, d=.07): return struck(f, [1, 1.61, 2.43, 3.9], [d, d * .7, d * .4, d * .2], [1, .6, .35, .15], soft=.003)
def metal(f, d=.12): return struck(f, [1, 1.53, 2.31, 3.17, 4.42], [d, d * .8, d * .55, d * .35, d * .2], [1, .6, .4, .22, .1])
def coin(f=2300): return struck(f, [1, 1.48, 2.09, 2.83], [.13, .1, .06, .03], [1, .7, .35, .15], .5, .001)
def glass(f, d=.5): return struck(f, [1, 2.32, 4.25], [d, d * .45, d * .2], [1, .22, .07], d * 5, .003)
def kalimba(f, d=.42): return struck(f, [1, 2.0, 5.4], [d, d * .4, .035], [1, .16, .12], d * 5, .003)
def bell(f, d=1.): return struck(f, [.5, 1, 1.2, 1.5, 2, 2.76], [d, d, d * .7, d * .5, d * .4, d * .2], [.3, 1, .25, .2, .25, .08], d * 4, .004)
def string(f, sec=1.6, bright=.45, damp=.996):
    """A plucked string: a burst of noise goes round and round, and gets duller each time."""
    n = int(SR / f); buf = band(noise(.05), None, 1200 + 7000 * bright)[:n]; buf = buf - buf.mean()
    out = np.zeros(int(SR * sec)); last = 0.
    for i in range(len(out)):
        v = buf[i % n]; out[i] = v; buf[i % n] = damp * (.5 * v + .5 * last); last = v
    out *= np.clip(t(sec) / .002, 0, 1) * np.clip((sec - t(sec)) / .2, 0, 1)
    return out / (np.abs(out).max() + 1e-9)
def grains(sec, per_second, make, shape=None):
    """Many small knocks at random moments: rubble, dry leaves, a pile of coins."""
    out = np.zeros(int(SR * (sec + .6))); shape = shape or (lambda u: 1)
    for at in np.sort(rng.uniform(0, sec, int(sec * per_second))):
        g = make() * rng.uniform(.3, 1) * shape(at / sec); i = int(at * SR); g = g[:len(out) - i]; out[i:i + len(g)] += g
    return out
def drag(sec, rough=70, f=150):
    """Stone on stone."""
    low = band(noise(sec), 45, 220) * 1.4; mid = band(noise(sec), 250, 900) * .35
    x = t(sec); jag = .55 + .45 * np.interp(x, np.linspace(0, sec, int(sec * 38)), rng.uniform(0, 1, int(sec * 38)))
    return (low + mid) * jag * swell(sec, .45) + grains(sec, rough, lambda: stone(rng.uniform(f, f * 4), .015), lambda u: np.sin(np.pi * u))[:len(x)] * .5
def creak(sec, f0, f1):
    """Wood that sticks and slips: a rough row of ticks that ring in the plank."""
    x = t(sec); f = f0 + (f1 - f0) * (x / sec) + 14 * np.sin(2 * np.pi * 3.1 * x); phase = np.cumsum(f) / SR
    ticks = np.diff(np.floor(phase), prepend=0) * rng.uniform(.4, 1, len(x))
    return sum(band(ticks, c * .85, c * 1.15) * a for c, a in ((420, 1), (760, .7), (1350, .35))) * swell(sec, .4) * 14
def whoosh(sec, lo, hi, peak=.4):
    n = noise(sec); k = 6; u = t(sec) / sec * (k - 1); out = 0
    for i in range(k):
        c = lo * (hi / lo) ** (i / (k - 1)); out = out + band(n, c * .7, c * 1.4) * np.clip(1 - np.abs(u - i), 0, 1)
    return out * swell(sec, peak)
def bubble(f, sec=.09):
    x = t(sec); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * x / sec)) / SR) * env(sec, .008, 1.6)
def pad(freqs, sec, peak=.3, hi=1500):
    x = t(sec); y = 0
    for f in freqs:
        for cents in (-6, 0, 5):
            ff = f * 2 ** (cents / 1200); y = y + sum(np.sin(2 * np.pi * ff * k * x + rng.uniform(0, 6)) / k ** 1.8 for k in range(1, 7))
    return band(y, None, hi) * swell(sec, peak) / len(freqs) / 3
def chip(f, sec=.09): 
    x = t(sec); return band(np.sign(np.sin(2 * np.pi * f * x)) * .5 + np.sin(2 * np.pi * f * x) * .5, None, 2600) * env(sec, .004, 1.2)
def coins(sec, rate=26): return grains(sec, rate, lambda: coin(rng.choice([1568, 1760, 2093, 2349, 2637]) * rng.uniform(.99, 1.01)), lambda u: (1 - u) ** .7 + .15)


def room(x, wet=.2, sec=.9, hi=3800):
    """The same small room for everything, a little different for each ear."""
    out = []
    for _ in range(2):
        n = int(SR * sec); ir = band(rng.standard_normal(n), 160, hi) * np.exp(-np.arange(n) / SR / (sec / 5.5)); ir[:int(SR * .008)] = 0
        for ms, a in ((11, .5), (19, .4), (29, .3)): ir[int(SR * ms / 1000 * rng.uniform(.95, 1.05))] += a * 6
        ir /= np.sqrt((ir ** 2).sum()); out.append(np.concatenate([x, np.zeros(n)]) + wet * fftconvolve(np.concatenate([x, np.zeros(1)]), ir)[:len(x) + n])
    return np.stack(out)


SOUNDS = {
    # name: (sound, loudness in dB, how much room, length of the room)
    'tap': (lambda: wood(330, .035) + mix(.175, (0, wood(660, .015), .2)), -30, .08, .3),
    'wrong': (lambda: mix(.7, (0, struck(294, [1, 1.5, 2.6], [.08, .05, .03], [.8, .5, .3], soft=.005), 1), (0, wood(147, .06), .5), (.11, struck(233, [1, 1.5, 2.6], [.1, .05, .03], [.8, .5, .3], soft=.005), .9)), -25, .12, .5),
    'key': (lambda: mix(1.6, (0, kalimba(2 * C), 1), (.075, kalimba(3 * C), .55), (.02, coin(2093), .05), (.07, coin(2637), .035)), -21, .22, .9),
    'box': (lambda: mix(1.4, (0, kalimba(2 * C), .7), (0, kalimba(2 * E), .4)), -25, .2, .8),
    'win': (lambda: mix(3.2, *[(i * .085, kalimba(f, .6), .55) for i, f in enumerate((C, G, 2 * C, 2 * D, 2 * E, 2 * G, 4 * C))], (.05, pad((C / 2, C, G, 2 * E / 2), 3., .3), 1.1), (.68, bell(4 * C, .5), .12)), -20, .26, 1.4),
    'chest': (lambda: mix(2.6, (0, creak(.5, 45, 95), .5), (.5, wood(95, .12), 1), (.5, wood(180, .06), .5), (.58, coins(1.1, 24), .5), (.62, kalimba(2 * C, .6), .35), (.74, kalimba(2 * G, .6), .3), (.86, kalimba(4 * C, .6), .22)), -21, .2, 1.),
    'buy': (lambda: mix(1.8, (0, coins(.35, 34), .5), (.16, kalimba(2 * C, .5), .7), (.26, kalimba(2 * E, .5), .6), (.36, kalimba(2 * G, .6), .6), (.16, wood(110, .08), .6)), -22, .22, .9),
    # A phone's speaker plays nothing below about 350 Hz, so a thud has a latch in it too.
    'shut': (lambda: mix(1., (0, whoosh(.28, 300, 1100, .8), .5), (.24, wood(82, .12), .7), (.24, wood(430, .05), .8), (.25, metal(560, .06), .4), (.33, metal(840, .03), .25)), -23, .28, .8),
    # What opens in each set.
    'open-classic': (lambda: mix(1.7, (0, metal(1700, .018), .5), (.05, band(noise(.12), 1500, 4200) * swell(.12), .12), (.15, metal(430, .045), .8), (.15, wood(120, .07), .9), (.2, whoosh(.4, 250, 900), .22), (.3, kalimba(C, .5), .35), (.42, kalimba(G, .5), .3)), -21, .2, .8),
    'open-rome': (lambda: mix(2.6, (0, drag(.85, 60, 140), .55), (.02, creak(.6, 28, 46), .22), (.84, stone(72, .16), 1.1), (.84, wood(105, .1), .5), (.62, string(C, 1.7, .3), .32), (.72, string(G, 1.7, .3), .28), (.82, string(2 * C, 1.6, .3), .24)), -21, .3, 1.4),
    'open-egypt': (lambda: mix(2.9, (0, drag(1.15, 95, 110), .7), (0, band(noise(1.1), 450, 1300) * swell(1.1, .45), .12), (1.12, stone(58, .2), 1.1), (.95, bell(C / 2, 1.), .3), (1.02, bell(G / 2, .9), .16), (1.1, band(noise(.7), 900, 3200) * env(.7, .15, 2.5), .025)), -21, .32, 1.6),
    'open-japan': (lambda: mix(2.4, (0, whoosh(.42, 500, 1500, .6), .32), (0, grains(.4, 42, lambda: wood(rng.uniform(380, 620), .012)), .16), (.43, wood(410, .06), .9), (.43, wood(205, .09), .6), (.55, string(2 * D, 1.6, .5), .34), (.67, string(2 * A, 1.6, .5), .3), (.83, string(2 * G, 1.5, .5), .24)), -22, .24, 1.1),
    'open-pirates': (lambda: mix(2.4, (0, metal(900, .025), .3), (.03, creak(.5, 40, 88), .62), (.5, wood(88, .13), 1), (.55, coins(1., 30), .55), (.62, kalimba(2 * G, .4), .16)), -21, .2, .9),
    'open-ice': (lambda: mix(2.4, (0, stone(900, .02), .5), (.09, grains(.5, 60, lambda: glass(rng.uniform(1500, 3600), .035), lambda u: (1 - u) ** 1.6), .55), (.1, stone(210, .05), .8), (.12, glass(2 * C, .5), .3), (.2, glass(2 * G, .5), .24), (.3, glass(4 * C, .4), .12)), -22, .3, 1.3),
    'open-space': (lambda: mix(2.3, (0, struck(660, [1, 2], [.05, .03], [1, .2], soft=.005), .25), (.13, struck(880, [1, 2], [.06, .03], [1, .2], soft=.005), .25), (.26, whoosh(.75, 2600, 700, .16), .42), (.27, metal(150, .08), .8), (.95, metal(105, .13), .8), (.35, pad((C, G, 2 * D), 1.7, .4, 1800), .55)), -21, .26, 1.2),
    'open-retro': (lambda: mix(1.4, *[(i * .06, chip(f, .1), .7) for i, f in enumerate((C, E, G, 2 * C, 2 * E))], (.3, chip(2 * G, .28), .6), (.0, band(noise(.2), None, 900) * env(.2, .004), .3)), -23, .12, .5),
    'open-sea': (lambda: mix(2.7, (0, whoosh(.95, 180, 520, .45), .7), (.1, wood(150, .08), .5), *[(.18 + i * .075 + rng.uniform(0, .04), bubble(rng.uniform(330, 820), rng.uniform(.06, .12)), .28) for i in range(12)], (.62, string(2 * C, 1.8, .35), .22), (.72, string(2 * E, 1.8, .35), .2), (.82, string(2 * G, 1.8, .35), .2), (.92, string(4 * C, 1.6, .35), .16)), -21, .32, 1.5),
    'open-steam': (lambda: mix(2.4, *[(i * .085, metal(rng.uniform(560, 700), .022), .55) for i in range(6)], (.52, metal(180, .07), 1), (.52, wood(90, .1), .8), (.56, whoosh(.85, 3200, 1300, .1), .3), (.7, bell(2 * C, .7), .22), (.86, bell(2 * G, .6), .14)), -21, .22, 1.),
    'open-magic': (lambda: mix(3., (0, whoosh(.7, 400, 2200, .85), .22), (.05, pad((C, 2 * D, G, A), 2.4, .3, 2200), .8), *[(.18 + i * .07, glass(f, .4), .2) for i, f in enumerate((2 * C, 2 * E, 2 * G, 2 * A, 4 * C, 4 * D, 4 * E))]), -22, .36, 1.8),
    'open-jungle': (lambda: mix(2.4, (0, grains(.7, 150, lambda: band(noise(.02), 900, 3800) * env(.02, .003), lambda u: np.sin(np.pi * u) + .1), .22), (0, creak(.45, 30, 52), .25), (.6, stone(82, .13), 1), (.66, wood(2 * C, .06), .55), (.78, wood(2 * E, .06), .5), (.86, wood(2 * D, .06), .4), (1., wood(2 * G, .07), .5)), -21, .26, 1.2),
}


def loudest(x):
    """How loud the loudest tenth of a second is, in dB, roughly as an ear weighs it."""
    m = band(band(x.mean(0), 250, None, 1), None, 9000, 1); n = SR // 10
    p = np.convolve(m ** 2, np.ones(n) / n, 'same').max()
    return 10 * np.log10(p + 1e-12)


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent / 'src/sounds'); out.mkdir(parents=True, exist_ok=True)
    for name, (make, db, wet, sec) in SOUNDS.items():
        x = room(band(make(), 38), wet, sec)
        x = x * 10 ** ((db - loudest(x)) / 20)
        peak = np.abs(x).max()
        if peak > .7: x = np.tanh(x / .7) * .7
        # Cut the silence at the end, and fade into it.
        loud = np.where(np.abs(x).max(0) > 10 ** (-58 / 20))[0]; x = x[:, :loud[-1] + 1]
        f = min(x.shape[1], int(SR * .12)); x[:, -f:] *= np.linspace(1, 0, f) ** 1.5
        pcm = (x.T * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', str(out / f'{name}.mp3')], input=pcm, check=True)
        print(f'{name:14}{x.shape[1] / SR:5.2f} s  peak {20 * np.log10(np.abs(x).max()):6.1f} dB  loudest {loudest(x):6.1f} dB')


if __name__ == '__main__':
    main()
