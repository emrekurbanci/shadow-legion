"""Oyun ici muzik donguleri: menu, kosu, boss. Hepsi ayni ezgiden (re minor). kullanim: loops.py menu|run|boss cikti.wav"""
import sys
import wave

import numpy as np

import score as S
from score import SR, T, bell, bp, braam, brass, boom, choir, env, hp, lp, metal, n, pluck, strings, sweep, taiko, white

rng = np.random.default_rng(21)


class Loop:
    """Basi sonuna dikissiz baglanan tampon: tasan ses basa doner."""

    def __init__(self, sec):
        self.n = int(round(sec * SR))
        self.sec = self.n / SR
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))
        self.memo = {}

    def put(self, x, t, vol=1.0, pan=0.0, send=0.25):
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)]) * 1.2
        i = int(round(t * SR)) % self.n
        idx = (np.arange(x.shape[1]) + i) % self.n
        for c in range(2):
            np.add.at(self.dry[c], idx, x[c] * vol * (1 - send * 0.5))
            np.add.at(self.wet[c], idx, x[c] * vol * send)

    def c(self, key, f, var=3):
        """Tekrarlanan notalar bir kez uretilir; birkac cesidi sirayla calinir"""
        k = (key, int(rng.integers(var)))
        if k not in self.memo:
            self.memo[k] = f()
        return self.memo[k]


def reverb(x, rt=2.2, damp=5600):
    L = int(rt * SR)
    t = np.arange(L) / SR
    o = []
    for c in range(2):
        ir = lp(rng.standard_normal(L), damp, 1) * np.exp(-6.9 * t / rt)
        ir[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
        for _ in range(8):
            ir[int(rng.uniform(0.01, 0.07) * SR)] += rng.uniform(4, 9) * rng.choice([-1, 1])
        ir /= np.sqrt(np.sum(ir ** 2))
        ir = np.concatenate([np.zeros(int(0.022 * SR)), ir])
        N = x.shape[1]
        if len(ir) > N:
            ir = ir[:N]
        y = np.concatenate([x[c], x[c]])
        y = hp(y, 140)[N:]
        o.append(np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(ir, N), N))
    return np.stack(o)


def master(m, path, bass=0.4, tight=0.36, air=0.0):
    y = m.dry + reverb(m.wet)
    N = m.n
    y = np.concatenate([y, y], axis=1)
    y = np.stack([hp(c, 36) for c in y])
    y = np.stack([c - bass * lp(c, 100, 1) + (0.5 + air) * hp(c, 1500, 1) + (0.35 + air) * hp(c, 5000, 1) for c in y])
    y /= np.percentile(np.abs(y), 99.9)
    p = lp(np.max(np.abs(y), axis=0), 7, 1)
    y = y / np.maximum(1, p / tight) ** 0.4
    y = y[:, N:]
    y = y / np.percentile(np.abs(y), 99.9) * 0.9
    y = np.tanh(y * 1.25) / np.tanh(1.25) * 0.92
    # Sonuna bas kismi eklenir: calarken dongu noktasi kodlayici boslugundan etkilenmez
    y = np.concatenate([y, y[:, : int(1.2 * SR)]], axis=1)
    d = (np.clip(y, -1, 1).T * 32767).astype('<i2')
    with wave.open(path, 'wb') as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(d.tobytes())
    print(path, 'dongu', round(m.sec, 4), 'sn')


# ---------- ritim takimi ----------
def kick():
    t = T(0.34)
    f = 47 + 125 * np.exp(-t * 42)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11)
    return np.tanh((x + hp(white(0.34), 2500) * np.exp(-t * 260) * 0.5 + bp(white(0.34), 300, 1300) * np.exp(-t * 90) * 0.6) * 1.9) * 0.85


def snare():
    t = T(0.36)
    x = (np.sin(2 * np.pi * (188 + 70 * np.exp(-t * 60)) * t) * np.exp(-t * 21) + 0.6 * np.sin(2 * np.pi * 331 * t) * np.exp(-t * 28)) * 0.8
    x += hp(white(0.36), 1500) * np.exp(-t * 16) * 0.75 + bp(white(0.36), 700, 2600) * np.exp(-t * 26) * 0.6
    return np.tanh(x * 1.5) * 0.8


def hat(op=False):
    d = 0.3 if op else 0.07
    t = T(d)
    return hp(white(d), 7200, 3) * np.exp(-t * (11 if op else 62))


def crash():
    d = 2.2
    t = T(d)
    x = bp(white(d), 2600, 13000) * np.exp(-t * 2.3)
    for f in (3120, 4410, 5270, 6830, 8120):
        x += 0.12 * np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t * 3)
    return np.stack([x, np.roll(x, 401)])


def guitar(f, d, mute=False, chord=(1, 1.4983, 2)):
    """iki ayri kayit, sol ve sag; bozulma ve hoparlor kabini"""
    t = T(d + 0.05)
    out = []
    for _ in range(2):
        x = np.zeros(len(t))
        for r in chord:
            for _ in range(2):
                fq = f * r * 2 ** (rng.normal(0, 4) / 1200) * (1 + 0.006 * np.exp(-t * 30))
                k = np.arange(1, 48)
                x += S.osc(S.table(k ** -1.0), fq)
        x *= np.exp(-t * (17 if mute else 0.9)) * np.minimum(1, t / 0.002)
        x = hp(x, 110 if mute else 90)
        x = np.tanh(x * (3.2 if mute else 4.2))
        x = lp(x, 2100 if mute else 4300, 3)
        x = x + 0.5 * bp(x, 1700, 3200)
        r = max(1, int(0.03 * SR))
        x[-r:] *= np.linspace(1, 0, r)
        out.append(x)
    a, b = out
    return np.stack([a + 0.12 * b, b + 0.12 * a]) * 0.5


def bass(f, d):
    t = T(d + 0.03)
    k = np.arange(1, 24)
    x = S.osc(S.table(k ** -1.15), np.full(len(t), f)) + 0.9 * np.sin(2 * np.pi * f * t)
    x = np.tanh(x * 1.3) * np.exp(-t * 2.4) * np.minimum(1, t / 0.004)
    r = int(0.025 * SR)
    x[-r:] *= np.linspace(1, 0, r)
    return lp(x, 1500)


def stab(f, d=0.2):
    return choir(f, d, 'ah', 0.02, d * 0.6, 9, 1)


def spic(f, d, b=1.0):
    return strings(f, d, 0.008, d * 0.55, b, 5, 0)


# ---------- menu ----------
def menu(path):
    B = 60 / 66
    CH = [('D2', 'A2', 'D3', 'F3', 'A3'), ('C2', 'A2', 'D3', 'F3', 'A3'), ('Bb1', 'F2', 'Bb2', 'D3', 'F3'), ('G1', 'D2', 'Bb2', 'D3', 'G3'),
          ('D2', 'A2', 'D3', 'F3', 'A3'), ('F2', 'C3', 'F3', 'A3', 'C4'), ('Bb1', 'F2', 'D3', 'F3', 'Bb3'), ('A1', 'E2', 'C#3', 'E3', 'A3'),
          ('G1', 'D2', 'Bb2', 'D3', 'G3'), ('D2', 'A2', 'D3', 'F3', 'A3'), ('Eb2', 'Bb2', 'Eb3', 'G3', 'Bb3'), ('A1', 'E2', 'C#3', 'G3', 'A3')]
    m = Loop(len(CH) * 4 * B)
    for i, ch in enumerate(CH):
        t = i * 4 * B
        for k, f in enumerate(ch):
            m.put(strings(n(f), 4 * B + 1.0, 0.9, 1.1, 0.35, 6), t - 0.15, [0.2, 0.13, 0.1, 0.1, 0.09][k], send=0.45)
            if k > 1:
                m.put(choir(n(f), 4 * B + 0.8, 'oo', 1.0, 1.0, 8), t - 0.1, 0.085, send=0.65)
        # Arp: sekizlikler
        P = [ch[1], ch[2], ch[3], ch[4], ch[3], ch[2], ch[4], ch[3]]
        for k, f in enumerate(P):
            m.put(pluck(n(f) * 2, 2.4, 0.15), t + k * B / 2 + rng.uniform(0, 0.012), 0.22 if k else 0.3, 0.55 * np.sin(k * 0.8), 0.5)
    M = [('A4', 0, 2.5), ('D5', 2.5, 0.75), ('E5', 3.25, 0.75), ('F5', 4, 2.5), ('E5', 6.5, 0.75), ('C5', 7.25, 0.75), ('D5', 8, 3), ('C5', 11, 1), ('Bb4', 12, 2.5), ('A4', 14.5, 0.75), ('G4', 15.25, 0.75),
         ('A4', 16, 2), ('F5', 18, 1), ('E5', 19, 1), ('C5', 20, 3), ('A4', 23, 1), ('D5', 24, 1.5), ('F5', 25.5, 1.5), ('G5', 27, 1), ('E5', 28, 3.4),
         ('D5', 32, 1.5), ('Bb4', 33.5, 0.5), ('D5', 34, 1), ('G5', 35, 1), ('F5', 36, 2.5), ('E5', 38.5, 0.75), ('D5', 39.25, 0.75), ('Eb5', 40, 2.5), ('G5', 42.5, 1.5), ('E5', 44, 1.5), ('C#5', 45.5, 1), ('A4', 46.5, 1.2)]
    for f, b, l in M:
        m.put(choir(n(f), l * B + 0.35, 'ah', 0.16, 0.4, 5, 0.7), b * B, 0.135, 0.05, 0.6)
        m.put(strings(n(f), l * B + 0.3, 0.2, 0.35, 0.9, 5, 12), b * B, 0.13, -0.25, 0.5)
        m.put(strings(n(f) * 2, l * B + 0.3, 0.25, 0.4, 0.8, 4, 12), b * B, 0.04, 0.3, 0.6)
    for b, f, v in [(0, 'D3', 0.2), (16, 'D3', 0.16), (32, 'G2', 0.16)]:
        m.put(bell(n(f), 6), b * B, v, 0.2, 0.7)
    for b in range(0, 48, 8):
        m.put(boom(2.4, 50, 32), b * B, 0.2, 0, 0.4)
    m.put(S.wind(m.sec) * 1.0, 0, 0.05, send=0.1)
    master(m, path, bass=0.3, tight=0.5, air=0.7)


CHORD = {'Dm': ('D', 'F', 'A'), 'Bb': ('Bb', 'D', 'F'), 'F': ('F', 'A', 'C'), 'C': ('C', 'E', 'G'), 'Gm': ('G', 'Bb', 'D'), 'A': ('A', 'C#', 'E'), 'Eb': ('Eb', 'G', 'Bb')}
LOW = {'Dm': 'D2', 'Bb': 'Bb1', 'F': 'F2', 'C': 'C2', 'Gm': 'G1', 'A': 'A1', 'Eb': 'Eb2'}


def voice(ch, lo):
    """Akorun lo'dan (midi hz) baslayan en yakin uc sesi"""
    o = []
    for q in CHORD[ch]:
        f = n(q + '2')
        while f < lo * 0.97:
            f *= 2
        o.append(f)
    return sorted(o)


def drums(m, t, s16, style, fill=False, vol=1.0):
    K = {'a': [0, 6, 8, 11], 'b': [0, 3, 6, 8, 10, 14], 'd': [0, 2, 3, 6, 8, 10, 11, 14, 15]}[style]
    for k in K:
        m.put(m.c('k', kick), t + k * s16, 0.62 * vol, 0, 0.06)
    for k in (4, 12):
        if not (fill and k == 12):
            m.put(m.c('s', snare), t + k * s16, 0.5 * vol, 0.05, 0.28)
    for k in range(0, 16, 2 if style != 'd' else 1):
        m.put(m.c('h', hat), t + k * s16, (0.17 if k % 4 == 2 else 0.11) * vol, 0.4, 0.08)
    if style != 'a':
        m.put(m.c('ho', lambda: hat(True)), t + 14 * s16, 0.12 * vol, 0.4, 0.1)
    if fill:
        for j, k in enumerate([10, 11, 12, 13, 14, 15]):
            m.put(m.c('s', snare), t + k * s16, (0.3 + 0.05 * j) * vol, -0.3 + 0.12 * j, 0.25)
            m.put(m.c('tk%d' % (j % 3), lambda j=j: taiko(1.35 - 0.12 * (j % 3), 0.8)), t + k * s16, 0.4 * vol, 0.4 - 0.15 * j, 0.25)


THEME = [('D5', 0, 1.5), ('A4', 1.5, 0.5), ('D5', 2, 0.5), ('E5', 2.5, 0.5), ('F5', 3, 1), ('F5', 4, 1.5), ('E5', 5.5, 0.5), ('D5', 6, 1), ('Bb4', 7, 1), ('C5', 8, 1.5), ('A4', 9.5, 0.5), ('C5', 10, 0.5), ('D5', 10.5, 0.5), ('F5', 11, 1),
         ('E5', 12, 1.5), ('D5', 13.5, 0.5), ('C5', 14, 1), ('G4', 15, 1), ('A5', 16, 1.5), ('G5', 17.5, 0.5), ('F5', 18, 0.5), ('G5', 18.5, 0.5), ('A5', 19, 1), ('Bb5', 20, 1), ('A5', 21, 0.5), ('G5', 21.5, 0.5), ('F5', 22, 1), ('D5', 23, 1),
         ('G5', 24, 1.5), ('F5', 25.5, 0.5), ('E5', 26, 0.5), ('D5', 26.5, 0.5), ('Bb4', 27, 1), ('C#5', 28, 1), ('E5', 29, 1), ('A5', 30, 1.9)]
LIFT = [('D5', 0, 2), ('F5', 2, 2), ('E5', 4, 2), ('G5', 6, 2), ('A5', 8, 3), ('G5', 11, 1), ('F5', 12, 2), ('C5', 14, 2), ('D5', 16, 1), ('F5', 17, 1), ('Bb5', 18, 2), ('C6', 20, 2), ('G5', 22, 2), ('A5', 24, 3.8), ('C#5', 28, 1), ('E5', 29, 1), ('G5', 30, 1), ('A5', 31, 0.95)]


def lead(m, notes, t0, B, horns=0.3, vio=0.16, cho=0.12):
    for f, b, l in notes:
        d = l * B * 1.02
        t = t0 + b * B
        m.put(brass(n(f) / 2, d + 0.06, 0.025, 0.1, 5, 1.0), t, horns, -0.1, 0.32)
        m.put(brass(n(f), d + 0.06, 0.03, 0.1, 3, 0.7), t, horns * 0.36, 0.2, 0.35)
        m.put(strings(n(f), d + 0.1, 0.03, 0.14, 1.0, 6, 11), t, vio, 0.3, 0.35)
        m.put(strings(n(f) * 2, d + 0.1, 0.04, 0.14, 0.9, 5, 11), t, vio * 0.5, 0.35, 0.4)
        if cho:
            m.put(choir(n(f), d + 0.1, 'ah', 0.05, 0.15, 7, 0.8), t, cho, 0, 0.45)


def ostinato(m, ch, t, s16, vol, hi=1):
    v = voice(ch, n('A3') * hi)
    pat = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 0, 2, 1, 0, 1]
    for k, q in enumerate(pat):
        f = v[q]
        m.put(m.c(('o', round(f)), lambda f=f: spic(f, s16 * 1.5)), t + k * s16, vol * (1.25 if k % 4 == 0 else 0.85), 0.4, 0.2)
        g = f / 2
        m.put(m.c(('p', round(g)), lambda g=g: spic(g, s16 * 1.5, 0.9)), t + k * s16, vol * (1.2 if k % 4 == 0 else 0.8), -0.4, 0.2)


def gallop(m, ch, t, s16, vol=0.3, open_=False):
    f = n(LOW[ch])
    f = f * 2 if f < 50 else f
    if open_:
        m.put(m.c(('G', ch), lambda: guitar(f, s16 * 15.5)), t, vol, 0, 0.12)
    for k in (range(16) if not open_ else (4, 6, 7, 10, 11, 12, 14, 15)):
        if not open_ and k % 4 == 1:
            continue
        m.put(m.c(('g', ch), lambda: guitar(f, s16 * 1.1, True)), t + k * s16, vol * (0.95 if k % 4 == 0 else 0.7) * (0.75 if open_ else 1), 0, 0.06)


def lowline(m, ch, t, s16, vol=0.36):
    f = n(LOW[ch])
    for k in range(0, 16, 2):
        q = f * (2 if k in (6, 14) else 1)
        m.put(m.c(('b', round(q, 1)), lambda q=q: bass(q, s16 * 1.9), 1), t + k * s16, vol, 0, 0.03)


# ---------- kosu ----------
def run(path):
    BPM = 138
    B = 60 / BPM
    s16 = B / 4
    A = ['Dm', 'Dm', 'Bb', 'C'] * 2
    H = ['Dm', 'Bb', 'F', 'C', 'Dm', 'Bb', 'Gm', 'A']
    L = ['Bb', 'C', 'Dm', 'F', 'Bb', 'C', 'A', 'A']
    bars = A + H + L
    m = Loop(len(bars) * 4 * B)
    for i, ch in enumerate(bars):
        t = i * 4 * B
        part = i // 8
        j = i % 8
        ostinato(m, ch, t, s16, [0.2, 0.15, 0.17][part])
        gallop(m, ch, t, s16, [0.17, 0.2, 0.2][part], part > 0)
        lowline(m, ch, t, s16)
        drums(m, t, s16, 'abd'[part], fill=j in (3, 7) and not (part == 0 and j == 3))
        if j in (0, 4):
            m.put(m.c('cr', crash), t, 0.2 if part else 0.13, -0.2, 0.15)
            m.put(m.c('tkL', lambda: taiko(0.8, 1.2)), t, 0.55, 0, 0.25)
        for f in voice(ch, n('D3')):
            d = 4 * B
            if part == 0:
                # Koro kisa vuruslarla girer
                if j >= 2:
                    for k in (0, 3, 6):
                        m.put(stab(f * 2, 0.26), t + k * s16, 0.11, 0, 0.4)
                m.put(brass(f, 2.4 * B, 0.04, 0.5, 4, 0.7), t, 0.10, -0.2, 0.3)
            else:
                m.put(choir(f * 2, d + 0.2, 'ah', 0.08, 0.25, 7, 0.9), t, 0.085, 0, 0.5)
                m.put(strings(f, d + 0.15, 0.06, 0.2, 0.7, 5), t, 0.09, 0, 0.35)
    lead(m, THEME, 32 * B, B)
    lead(m, LIFT, 64 * B, B, 0.27, 0.19, 0.15)
    # A bolumunde ezginin basi uzaktan
    for f, b, l in [('D4', 0, 1.5), ('A3', 1.5, 0.5), ('D4', 2, 0.5), ('E4', 2.5, 0.5), ('F4', 3, 3), ('E4', 6, 1), ('C4', 7, 1), ('D4', 16, 1.5), ('A3', 17.5, 0.5), ('D4', 18, 0.5), ('E4', 18.5, 0.5), ('F4', 19, 1), ('A4', 20, 2), ('G4', 24, 2), ('F4', 26, 1), ('G4', 28, 3)]:
        m.put(brass(n(f), l * B + 0.08, 0.04, 0.14, 5, 0.8), b * B, 0.2, -0.15, 0.4)
    for b in (31, 63, 95):
        m.put(S.swell(B), b * B, 0.16, send=0.15)
    master(m, path)


# ---------- boss ----------
def boss(path):
    BPM = 158
    B = 60 / BPM
    s16 = B / 4
    m = Loop(28 * 4 * B)
    RIFF = [('D', 0), ('D', 2), ('Eb', 3), ('D', 4), ('D', 6), ('F', 7), ('Eb', 8), ('D', 10), ('C#', 11), ('D', 12), ('A', 14)]
    # A: 8 olcu saplanti
    for i in range(8):
        t = i * 4 * B
        up = 1 if i % 4 < 2 else 2 ** (1 / 12) if i % 4 == 2 else 2 ** (-1 / 12)
        for q, k in RIFF:
            f = n(q + ('2' if q not in ('A',) else '1')) * up
            m.put(m.c(('r', round(f, 1)), lambda f=f: guitar(f, s16 * 1.8, True, (1, 1.4983, 2))), t + k * s16, 0.27, 0, 0.08)
            m.put(m.c(('rb', round(f, 1)), lambda f=f: bass(f / 1, s16 * 1.7), 1), t + k * s16, 0.32, 0, 0.03)
            m.put(m.c(('rs', round(f, 1)), lambda f=f: spic(f * 4, s16 * 1.7)), t + k * s16, 0.2, 0.4, 0.2)
            m.put(m.c(('rt', round(f, 1)), lambda f=f: spic(f * 2, s16 * 1.7)), t + k * s16, 0.2, -0.4, 0.2)
        drums(m, t, s16, 'b' if i < 4 else 'd', fill=i in (3, 7))
        if i % 2 == 0:
            m.put(m.c('bm', lambda: braam(1.7, 'D1', 40)), t, 0.26, 0, 0.3)
            m.put(m.c('cr', crash), t, 0.15, 0.2, 0.15)
        if i >= 2:
            for f in ('D4', 'Eb4', 'A4'):
                for k in (0, 3, 6, 10, 12):
                    m.put(m.c(('st', f), lambda f=f: stab(n(f) * up, 0.19)), t + k * s16, 0.10, 0, 0.35)
    # B: 8 olcu buyuk koro
    P = ['Dm', 'Bb', 'Eb', 'A', 'Dm', 'F', 'Gm', 'A']
    for i, ch in enumerate(P):
        t = (32 + i * 4) * B
        ostinato(m, ch, t, s16, 0.17)
        gallop(m, ch, t, s16, 0.21, True)
        lowline(m, ch, t, s16)
        drums(m, t, s16, 'd', fill=i in (3, 7))
        if i % 2 == 0:
            m.put(m.c('cr', crash), t, 0.2, -0.2, 0.15)
        m.put(m.c('tkL', lambda: taiko(0.76, 1.2)), t, 0.6, 0, 0.25)
        for f in voice(ch, n('D3')):
            m.put(choir(f * 2, 4 * B + 0.2, 'ah', 0.06, 0.25, 9, 1), t, 0.12, 0, 0.5)
            m.put(brass(f, 4 * B, 0.03, 0.3, 4, 0.9), t, 0.11, 0, 0.3)
    MB = [('A5', 0, 3), ('F5', 3, 1), ('D5', 4, 2), ('F5', 6, 2), ('G5', 8, 3), ('Bb5', 11, 1), ('A5', 12, 2), ('C#5', 14, 2), ('D5', 16, 1.5), ('E5', 17.5, 0.5), ('F5', 18, 2), ('A5', 20, 2), ('C6', 22, 2), ('Bb5', 24, 2), ('G5', 26, 2), ('A5', 28, 1), ('G5', 29, 1), ('E5', 30, 1), ('C#5', 31, 0.95)]
    lead(m, MB, 32 * B, B, 0.27, 0.19, 0.17)
    # C: 12 olcu; davul ve nefes, sonra yukselis
    P = ['Dm', 'Dm', 'Eb', 'Dm', 'Dm', 'Dm', 'Eb', 'A', 'Bb', 'C', 'A', 'A']
    for i, ch in enumerate(P):
        t = (64 + i * 4) * B
        if i < 4:
            for k, v, p in [(0, 1, 0.8), (3, 0.5, 1.1), (6, 0.7, 1), (8, 0.9, 0.86), (11, 0.5, 1.1), (12, 0.75, 1), (14, 0.6, 1.2)]:
                m.put(m.c(('tk', p), lambda p=p: taiko(p, 1.0)), t + k * s16, 0.6 * v, (p - 0.95) * 1.5, 0.3)
            m.put(m.c('bm', lambda: braam(1.7, 'D1', 40)), t, 0.3, 0, 0.35)
            for f in voice(ch, n('D3')):
                m.put(choir(f, 4 * B + 0.2, 'oh', 0.2, 0.3, 8, 0.7), t, 0.13, 0, 0.55)
            m.put(strings(n('A5'), 4 * B + 0.1, 0.1, 0.1, 0.7, 5, trem=15), t, 0.05, 0.2, 0.4)
        else:
            ostinato(m, ch, t, s16, 0.13 + 0.008 * i, 1 if i < 8 else 2)
            gallop(m, ch, t, s16, 0.19, i >= 8)
            lowline(m, ch, t, s16)
            drums(m, t, s16, 'b' if i < 8 else 'd', fill=i in (7, 11))
            for f in voice(ch, n('D3')):
                m.put(choir(f * 2, 4 * B + 0.15, 'ah', 0.08, 0.2, 8, 0.9), t, 0.07 + 0.006 * i, 0, 0.5)
            if i in (4, 8):
                m.put(m.c('cr', crash), t, 0.2, 0.1, 0.15)
    for f, b, l in [('D5', 80, 1.5), ('A4', 81.5, 0.5), ('D5', 82, 0.5), ('E5', 82.5, 0.5), ('F5', 83, 1), ('A5', 84, 3), ('F5', 87, 1), ('G5', 88, 3), ('Eb5', 91, 1), ('E5', 92, 2), ('C#5', 94, 2), ('F5', 96, 2), ('Bb5', 98, 2), ('G5', 100, 2), ('C6', 102, 2), ('A5', 104, 4), ('C#6', 108, 2), ('A5', 110, 1), ('E5', 111, 0.95)]:
        lead(m, [(f, b, l)], 0, B, 0.26, 0.18, 0.13)
    m.put(S.swell(2 * B), 110 * B, 0.2, send=0.15)
    m.put(sweep(2 * B, 300, 6000, 1.2, shape='rise'), 110 * B, 0.25, 0, 0.2)
    master(m, path)


if __name__ == '__main__':
    {'menu': menu, 'run': run, 'boss': boss}[sys.argv[1]](sys.argv[2])
