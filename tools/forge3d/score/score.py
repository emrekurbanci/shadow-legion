"""Ara sahne muzigi: her sey kodla uretilir (re minor). kullanim: score.py intro|end cikti.wav"""
import sys
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
N = 4096


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def n(s):
    """'D3', 'Bb2', 'C#4' -> Hz"""
    k = NOTE[s[0]]
    i = 1
    while s[i] in '#b':
        k += 1 if s[i] == '#' else -1
        i += 1
    return hz(12 * (int(s[i:]) + 1) + k)


class Mix:
    def __init__(self, sec):
        self.n = int(sec * SR)
        self.dry = np.zeros((2, self.n), np.float64)
        self.wet = np.zeros((2, self.n), np.float64)

    def put(self, x, t, vol=1.0, pan=0.0, send=0.3):
        """x: (n,) ya da (2,n). pan -1..1. send: yankiya giden pay"""
        i = int(t * SR)
        if x.ndim == 1:
            a = (pan + 1) * np.pi / 4
            x = np.stack([x * np.cos(a), x * np.sin(a)]) * 1.2
        if i < 0:
            x = x[:, -i:]
            i = 0
        m = min(x.shape[1], self.n - i)
        if m <= 0:
            return
        self.dry[:, i:i + m] += x[:, :m] * vol * (1 - send * 0.5)
        self.wet[:, i:i + m] += x[:, :m] * vol * send


def T(d):
    return np.arange(int(d * SR)) / SR


def env(d, a, r, curve=1.6):
    """yumusak giris-cikis"""
    x = np.ones(int(d * SR))
    na = max(1, min(len(x), int(a * SR)))
    nr = max(1, min(len(x), int(r * SR)))
    x[:na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** curve
    x[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** curve
    return x


def table(amps):
    """harmonik genliklerinden bir periyot"""
    s = np.zeros(N // 2 + 1, complex)
    k = min(len(amps), N // 2)
    ph = rng.uniform(0, 2 * np.pi, k)
    s[1:k + 1] = amps[:k] * np.exp(1j * ph)
    w = np.fft.irfft(s) * N / 2
    w /= np.sqrt(np.mean(w ** 2)) + 1e-9
    return np.append(w, w[0])


def osc(tab, f, ph=None):
    p = np.cumsum(f) / SR + (rng.random() if ph is None else ph)
    return np.interp((p % 1.0) * N, np.arange(N + 1), tab)


def lp(x, f, o=2):
    return sosfilt(butter(o, min(f, SR * 0.45), 'low', fs=SR, output='sos'), x)


def hp(x, f, o=2):
    return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)


def bp(x, a, b, o=2):
    return sosfilt(butter(o, [a, min(b, SR * 0.45)], 'band', fs=SR, output='sos'), x)


def white(d):
    return rng.standard_normal(int(d * SR))


def ensemble(tab, f, d, voices, cents, vib=5.4, vdep=7, width=0.8, glide=None):
    """akort farkli sesler, her biri baska yerde"""
    t = T(d)
    out = np.zeros((2, len(t)))
    for v in range(voices):
        det = rng.normal(0, cents)
        r = vib * rng.uniform(0.88, 1.12)
        on = np.clip((t - 0.25) / 0.6, 0, 1)
        c = det + vdep * on * np.sin(2 * np.pi * r * t + rng.random() * 6.28)
        c += 3 * np.sin(2 * np.pi * 0.31 * t + rng.random() * 6.28)
        fq = f * 2 ** (c / 1200)
        if glide is not None:
            fq = fq * glide
        x = osc(tab, fq)
        a = (rng.uniform(-width, width) + 1) * np.pi / 4
        out[0] += x * np.cos(a)
        out[1] += x * np.sin(a)
    return out / np.sqrt(voices)


def res(h, peaks):
    """govde rezonansi: [(Hz, genlik, bant)]"""
    return sum(g * np.exp(-((h - f) / b) ** 2) for f, g, b in peaks)


def strings(f, d, a=0.5, r=0.8, bright=1.0, voices=7, vdep=8, trem=0, glide=None):
    h = np.arange(1, 60) * f
    h = h[h < 14000]
    k = np.arange(1, len(h) + 1)
    am = k ** (-1.05 - 0.55 * (1 - bright)) * (0.4 + res(h, [(290, 1, 110), (520, 0.8, 160), (1100, 0.7, 400), (2600, 0.6 * bright, 900)])) * np.exp(-h / (2600 + 4200 * bright))
    x = ensemble(table(am), f, d, voices, 7, vdep=vdep, glide=glide)
    e = env(d, a, r)
    if trem:
        t = T(d)
        e = e * (0.45 + 0.55 * np.abs(np.sin(np.pi * trem * t + 0.3 * np.sin(2.1 * t))))
    return x * e


VOWEL = {'ah': [(800, 1, 110), (1180, 0.62, 130), (2850, 0.24, 260), (3600, 0.12, 300)], 'oo': [(330, 1, 90), (820, 0.2, 120), (2500, 0.05, 260)], 'oh': [(520, 1, 100), (880, 0.55, 120), (2650, 0.12, 260)]}


def choir(f, d, v='ah', a=0.6, r=1.0, voices=11, power=0.5):
    h = np.arange(1, 70) * f
    h = h[h < 9000]
    k = np.arange(1, len(h) + 1)
    am = k ** (-1.25 + 0.4 * power) * (0.05 + res(h, VOWEL[v]))
    am[0] += 0.12
    x = ensemble(table(am), f, d, voices, 10, vib=5.6, vdep=14, width=0.95)
    b = white(d)
    br = sum(g * bp(b, fc - w, fc + w) for fc, g, w in VOWEL[v][:3]) * 0.35
    return (x + br * 0.5) * env(d, a, r)


def brass(f, d, a=0.06, r=0.35, voices=5, power=1.0, drop=0):
    """genligi arttikca parlayan bakir nefesli"""
    h = np.arange(1, 80) * f
    h = h[h < 12000]
    k = np.arange(1, len(h) + 1)
    dark = table(k ** -1.7 * np.exp(-h / 700))
    brt = table(k ** -0.8 * np.exp(-h / (2300 + 2200 * power)) * (0.5 + res(h, [(1200, 0.8, 600), (2200, 0.5, 800)])))
    t = T(d)
    e = env(d, a, r) * (0.78 + 0.22 * np.exp(-t * 3))
    g = 2 ** (-drop * np.clip((t - d * 0.55) / (d * 0.45), 0, 1) ** 2 / 1200) if drop else None
    m = np.clip(e, 0, 1) ** 1.5 * power
    out = np.zeros((2, len(t)))
    for v in range(voices):
        det = rng.normal(0, 6)
        c = det + 5 * np.sin(2 * np.pi * rng.uniform(4.6, 5.4) * t + rng.random() * 6) * np.clip(t - 0.3, 0, 1)
        fq = f * 2 ** (c / 1200) * (g if g is not None else 1)
        ph = rng.random()
        x = osc(dark, fq, ph) * (1 - 0.75 * m) + osc(brt, fq, ph) * m
        p = (rng.uniform(-0.6, 0.6) + 1) * np.pi / 4
        out[0] += x * np.cos(p)
        out[1] += x * np.sin(p)
    return np.tanh(out / np.sqrt(voices) * e * 1.1)


def braam(d=2.2, root='D1', drop=60):
    x = sum(brass(n(root) * m, d, 0.035, d * 0.7, 6, 1.0, drop) * g for m, g in [(1, 1), (2, 1), (3, 0.5), (4, 0.6)])
    s = np.sin(2 * np.pi * n(root) * T(d)) * env(d, 0.02, d * 0.8) * 1.2
    return np.tanh((x + s) * 0.9)


def taiko(p=1.0, d=1.3, hit=1.0):
    t = T(d)
    f = (52 + 78 * np.exp(-t * 26)) * p
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t * 4.6) + 0.42 * np.sin(ph * 1.59) * np.exp(-t * 9) + 0.22 * np.sin(ph * 2.31) * np.exp(-t * 14)
    # Telefon hoparlorunde de duyulsun: orta frekansta tok vurus
    k = 2 * np.pi * np.cumsum((205 + 190 * np.exp(-t * 34)) * p) / SR
    x += 0.62 * np.sin(k) * np.exp(-t * 15) + 0.3 * np.sin(k * 2.17) * np.exp(-t * 24)
    x += lp(white(d), 3400) * np.exp(-t * 62) * 1.1 * hit + bp(white(d), 240, 900) * np.exp(-t * 15) * 0.7
    return np.tanh(x * 1.5) * 0.8


def boom(d=3.2, f0=78, f1=27):
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t * 3.4)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.5)
    x += lp(white(d), 150, 2) * np.exp(-t * 2.2) * 1.2 + lp(white(d), 3600) * np.exp(-t * 20) * 1.0
    x += bp(white(d), 180, 1100) * np.exp(-t * 6.5) * 1.0
    return np.tanh(x * 1.7) * 0.9


def bell(f, d=6.0):
    t = T(d)
    x = np.zeros(len(t))
    for r, g, k in [(0.5, 0.5, 0.55), (1, 1, 0.8), (1.19, 0.7, 1.0), (1.5, 0.4, 1.2), (2, 0.75, 1.3), (2.51, 0.4, 1.9), (2.66, 0.35, 2.0), (3.01, 0.35, 2.4), (4.12, 0.25, 3.4), (5.4, 0.18, 4.6)]:
        for s in (-1, 1):
            x += g * np.sin(2 * np.pi * f * r * (1 + s * 0.0007) * t + rng.random() * 6.28) * np.exp(-t * k)
    x += bp(white(d), 1500, 6000) * np.exp(-t * 60) * 0.5
    return x / 3.2


def metal(parts, d, k0, noise=0.6):
    """ [oran Hz], sonum """
    t = T(d)
    x = np.zeros(len(t))
    for i, f in enumerate(parts):
        for s in (-1, 1):
            x += np.sin(2 * np.pi * f * (1 + s * 0.0011 * rng.uniform(0.5, 1.5)) * t + rng.random() * 6.28) * np.exp(-t * (k0 + 0.55 * i)) / (1 + 0.35 * i)
    x += hp(white(d), 4200) * np.exp(-t * 55) * noise
    return x / 3


def shing(d=2.2):
    x = metal([2093, 3137, 4180, 5240, 6720, 8210], d, 2.0, 0.9)
    return x + sweep(0.32, 2600, 9800, 1.1, len(x)) * 0.8


def sweep(d, f0, f1, q=1.0, total=None, shape='bell'):
    """bant kaydirarak savrulan hava"""
    L = int(d * SR)
    t = np.linspace(0, 1, L)
    w = rng.standard_normal(L + 2048)
    bands = 14
    out = np.zeros(L)
    fs = np.geomspace(f0, f1, bands)
    for i, fc in enumerate(fs):
        b = bp(w, fc / 2 ** (0.32 * q), fc * 2 ** (0.32 * q))[2048:]
        c = i / (bands - 1)
        out += b * np.exp(-(((t - c) / 0.13) ** 2))
    e = np.sin(np.pi * t) ** 0.8 if shape == 'bell' else t ** 2.2
    if shape == 'rise':
        e = e * np.where(t > 0.985, (1 - t) / 0.015, 1)
    out *= e
    if total:
        o = np.zeros(total)
        m = min(total, L)
        o[:m] = out[:m]
        return o
    return out


def swell(d, f=2800):
    """ters zil"""
    t = np.linspace(0, 1, int(d * SR))
    x = hp(white(d), f) * t ** 3.2 + bp(white(d), 700, 2400) * t ** 4 * 0.5
    x *= np.where(t > 0.99, (1 - t) / 0.01, 1)
    return np.stack([x, np.roll(x, 311)])


def pluck(f, d=2.6, soft=0.0):
    t = T(d)
    x = np.zeros(len(t))
    for k in range(1, 15):
        fk = f * k * np.sqrt(1 + 0.00035 * k * k)
        if fk > 13000:
            break
        x += np.sin(2 * np.pi * fk * t + rng.random() * 0.4) * np.exp(-t * (1.1 + (0.42 + 0.5 * soft) * k + f / 900)) * k ** (-1.15 - soft)
    return x * np.minimum(1, t / 0.003) * 0.7


def organ(f, d, a=0.05, r=0.4):
    t = T(d)
    out = np.zeros((2, len(t)))
    for m, g in [(0.5, 0.7), (1, 1), (2, 0.75), (3, 0.42), (4, 0.5), (6, 0.22), (8, 0.26), (10, 0.1), (12, 0.1), (16, 0.08)]:
        if f * m > 11000:
            continue
        for c in range(2):
            out[c] += g * np.sin(2 * np.pi * f * m * (1 + rng.normal(0, 0.0007)) * t + rng.random() * 6.28 + 0.12 * np.sin(2 * np.pi * 5.6 * t + c))
    return out / 2.4 * env(d, a, r)


def growl(d, f=58, open_=1.0):
    t = T(d)
    wob = lp(white(d), 9, 1)
    wob = wob / (np.std(wob) + 1e-9)
    fq = f * (1 + 0.05 * wob + 0.35 * np.exp(-((t - d * 0.3) / (d * 0.22)) ** 2))
    k = np.arange(1, 90)
    x = osc(table(k ** -0.55 * np.exp(-k / 60)), fq) + 0.7 * osc(table(k ** -0.6 * np.exp(-k / 50)), fq * 1.034)
    am = 0.5 + 0.5 * np.abs(lp(white(d), 34, 1) / 0.03)
    x *= np.clip(am, 0, 1.8)
    x += white(d) * 0.55
    y = bp(x, 260, 620) * 1.1 + bp(x, 700, 1500) * 0.8 * open_ + bp(x, 2000, 3400) * 0.35 * open_ + lp(x, 180) * 0.9
    e = np.minimum(1, t / 0.09) * np.where(t > d * 0.55, np.exp(-(t - d * 0.55) * 3.2 / d), 1)
    return np.tanh(y * 1.5) * e


def wind(d, lo=220, hi=900):
    t = T(d)
    g = lambda s: 0.55 + 0.45 * np.sin(2 * np.pi * (0.13 + 0.05 * s) * t + s * 1.7) * np.sin(2 * np.pi * 0.071 * t + s)
    L = bp(white(d), lo, lo * 2.2) * g(0) + bp(white(d), hi, hi * 1.9) * g(1) * 0.45
    R = bp(white(d), lo, lo * 2.2) * g(2) + bp(white(d), hi, hi * 1.9) * g(3) * 0.45
    return np.stack([L, R])


def crackle(d, rate=13):
    x = np.zeros(int(d * SR))
    for _ in range(int(d * rate)):
        i = rng.integers(0, max(1, len(x) - 900))
        L = int(rng.uniform(60, 420))
        x[i:i + L] += rng.standard_normal(L)[: len(x[i:i + L])] * np.exp(-np.linspace(0, 6, L))[: len(x[i:i + L])] * rng.uniform(0.15, 1) ** 2
    return bp(x, 900, 7000) * 1.6 + lp(white(d), 170) * 0.5


def fwip(d=0.55):
    """alevin birden tutusmasi"""
    t = T(d)
    return (sweep(d, 260, 2600, 1.4) * 1.2 + lp(white(d), 520) * np.exp(-((t - 0.09) / 0.12) ** 2) * 1.1) * np.minimum(1, t / 0.01)


def heart(d=0.9):
    t = T(d)
    g = lambda s, a: np.where(t > s, np.sin(2 * np.pi * (46 + 26 * np.exp(-(t - s) * 40)) * (t - s)) * np.exp(-np.clip(t - s, 0, 9) * 15), 0) * a
    return np.tanh((g(0.0, 1) + g(0.24, 0.72)) * 1.6)


def reverb(x, rt=3.0, pre=0.028, damp=5200):
    L = int(rt * SR * 1.1)
    t = np.arange(L) / SR
    o = []
    for c in range(2):
        ir = rng.standard_normal(L)
        ir = lp(ir, damp, 1) * np.exp(-6.9 * t / rt) + 0.35 * lp(rng.standard_normal(L), 900, 1) * np.exp(-6.9 * t / (rt * 1.35))
        ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        for k in range(9):
            ir[int(rng.uniform(0.009, 0.075) * SR)] += rng.uniform(4, 10) * (-1) ** k
        ir /= np.sqrt(np.sum(ir ** 2))
        y = fftconvolve(hp(x[c], 90), ir)[: x.shape[1]]
        p = int(pre * SR)
        o.append(np.concatenate([np.zeros(p), y[: x.shape[1] - p]]))
    return np.stack(o)


def finish(m, path, gate=(), curve=()):
    x = m.dry.copy()
    w = m.wet.copy()
    # Bolumlerin gurlugu (sn, dB): sessizlik ile patlama arasinda gercek fark olsun
    if curve:
        g = 10 ** (np.interp(np.arange(m.n) / SR, [c[0] for c in curve], [c[1] for c in curve]) / 20)
        x *= g
        w *= g
    # Darbe karesi: her sey bir an susar
    for a, b, g in gate:
        i, j = int(a * SR), int(b * SR)
        r = int(0.006 * SR)
        e = np.full(j - i, g)
        e[:r] = np.linspace(1, g, r)
        x[:, i:j] *= e
        w[:, i:j] *= e
    y = x + reverb(w) * 0.95
    # Alt basi kis, tizi ac: kucuk hoparlorde de dolu duyulsun
    y = np.stack([hp(c, 34) for c in y])
    y = np.stack([c - 0.46 * lp(c, 105, 1) + 0.55 * hp(c, 1500, 1) + 0.35 * hp(c, 5000, 1) for c in y])
    y /= np.percentile(np.abs(y), 99.9) + 1e-9
    p = lp(np.max(np.abs(y), axis=0), 5, 1)
    y = y / np.maximum(1, p / 0.34) ** 0.34
    y = y / (np.percentile(np.abs(y), 99.92) + 1e-9) * 0.9
    y = np.tanh(y * 1.12) / np.tanh(1.12) * 0.93
    import wave
    d = (np.clip(y, -1, 1).T * 32767).astype('<i2')
    with wave.open(path, 'wb') as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(d.tobytes())


# ================= ACILIS (26.6 sn film + baslik) =================
def intro(path):
    m = Mix(31.5)
    # ---- 0-5.2 kizil ay
    m.put(strings(n('D1'), 10.0, 2.6, 0.2, 0.5, 6), 0, 0.20, send=0.25)
    m.put(strings(n('A1'), 10.0, 3.0, 0.2, 0.55, 6), 0, 0.18, send=0.3)
    m.put(wind(5.8) * env(5.8, 1.2, 0.9), 0, 0.30, send=0.2)
    for f, t, d, v in [('D3', 0.5, 5.0, 0.13), ('A3', 0.7, 4.8, 0.12), ('D4', 1.0, 4.5, 0.12), ('F4', 2.6, 2.9, 0.12), ('E4', 4.3, 1.2, 0.06)]:
        m.put(choir(n(f), d, 'oo', 1.3, 0.7), t, v, send=0.65)
    m.put(bell(n('D3')), 2.3, 0.34, 0.15, 0.6)
    m.put(bell(n('A3'), 5), 4.4, 0.10, -0.3, 0.7)
    # ---- 5.2-10 golge yukselir
    for t, v in [(5.3, 0.62), (5.95, 0.5), (6.45, 0.62), (6.8, 0.7), (7.02, 0.78)]:
        m.put(taiko(0.86), t, v, 0, 0.35)
    for f, v in [('D2', 0.2), ('A2', 0.16), ('D3', 0.16), ('Eb3', 0.13)]:
        x = strings(n(f), 2.15, 1.5, 0.04, 0.8, 7, trem=11.5)
        m.put(x * np.linspace(0.25, 1.25, x.shape[1]), 5.15, v, send=0.3)
    L = int(1.15 * SR)
    m.put(strings(n('A4'), 1.15, 0.7, 0.03, 0.8, 7, glide=np.geomspace(0.72, 1.42, L)), 6.1, 0.12, send=0.45)
    m.put(sweep(1.2, 200, 5200, 1.3, shape='rise'), 6.05, 0.5, send=0.35)
    m.put(fwip(0.6), 6.72, 0.55, 0, 0.35)
    # Kukreme
    m.put(boom(), 7.25, 0.85, 0, 0.3)
    m.put(braam(2.6), 7.25, 0.50, send=0.35)
    m.put(growl(1.7, 62), 7.28, 0.40, 0.05, 0.4)
    m.put(growl(1.5, 81, 1.3), 7.33, 0.16, -0.4, 0.5)
    for f, v in [('D2', 0.2), ('D3', 0.2), ('F3', 0.15), ('A3', 0.15), ('Eb4', 0.08)]:
        m.put(choir(n(f), 2.75, 'ah', 0.1, 0.35, power=1), 7.27, v, send=0.45)
    for i, d in enumerate([7.62, 7.81, 8.0, 8.1, 8.19, 8.34, 8.38, 8.48]):
        m.put(fwip(0.42), d - 0.05, 0.2, [-0.7, 0.75, -0.4, 0.4, -0.85, 0.8, 0.0, -0.55][i], 0.4)
    for t, p, v in [(7.75, 1, 0.55), (8.0, 1.25, 0.4), (8.25, 0.86, 0.7), (8.5, 1.25, 0.36), (8.75, 1, 0.55), (9.0, 1.25, 0.42), (9.25, 0.86, 0.78), (9.5, 1, 0.55), (9.625, 1.25, 0.42), (9.75, 1, 0.6), (9.875, 1.25, 0.5)]:
        m.put(taiko(p), t, v, 0.25 * (p - 1) * 4, 0.3)
    for f, t in [('D2', 8.25), ('F2', 8.75), ('Eb2', 9.25)]:
        m.put(brass(n(f), 0.62, 0.03, 0.3), t, 0.30, send=0.35)
        m.put(brass(n(f) * 2, 0.62, 0.03, 0.3), t, 0.16, send=0.35)
    # ---- 10-14.4 taht ve kral
    m.put(boom(2.6, 60, 30), 10.0, 0.6, 0, 0.35)
    for f, v in [('Bb1', 0.2), ('F2', 0.14), ('Bb2', 0.13), ('D3', 0.12), ('F3', 0.1), ('Bb3', 0.06)]:
        m.put(organ(n(f), 1.55, 0.05, 0.12), 10.0, v, send=0.5)
    for f, v in [('A1', 0.22), ('E2', 0.15), ('A2', 0.14), ('C#3', 0.13), ('E3', 0.1), ('G3', 0.09), ('A3', 0.06)]:
        m.put(organ(n(f), 1.32, 0.05, 0.1), 11.45, v, send=0.5)
    m.put(crackle(4.4) * env(4.4, 0.2, 0.3), 10.0, 0.13, 0.4, 0.15)
    m.put(crackle(4.4) * env(4.4, 0.2, 0.3), 10.0, 0.13, -0.5, 0.15)
    m.put(heart(), 12.62, 0.75, 0, 0.12)
    m.put(strings(n('A5'), 1.75, 0.5, 0.25, 0.6, 5, trem=13), 12.7, 0.05, 0.2, 0.5)
    m.put(strings(n('Bb5'), 1.75, 0.6, 0.25, 0.6, 5, trem=12), 12.7, 0.045, -0.2, 0.5)
    # Gozler tutusur
    m.put(boom(2.4, 64, 28), 13.26, 0.72, 0, 0.35)
    m.put(shing(1.8), 13.24, 0.16, 0.1, 0.55)
    m.put(fwip(0.7), 13.18, 0.5, 0, 0.4)
    for f, v in [('D2', 0.24), ('A2', 0.16), ('Eb3', 0.13), ('F#3', 0.10)]:
        m.put(choir(n(f), 1.25, 'ah', 0.05, 0.6, power=1), 13.26, v, send=0.55)
        m.put(brass(n(f), 1.1, 0.03, 0.7), 13.26, v * 0.7, send=0.4)
    # ---- 14.4-19.9 Ula
    for ch, t, d in [(['F2', 'C3', 'A3', 'C4'], 14.4, 1.75), (['Bb1', 'F3', 'Bb3', 'D4'], 15.95, 1.45), (['C2', 'G3', 'C4', 'E4'], 17.2, 1.35), (['A1', 'E3', 'A3', 'C#4'], 18.4, 1.55)]:
        for i, f in enumerate(ch):
            m.put(strings(n(f), d, 0.4, 0.35, 0.45, 7), t, [0.2, 0.12, 0.11, 0.10][i], send=0.5)
    for f, t, d, v in [('A4', 14.7, 1.5, 0.10), ('C5', 15.0, 1.1, 0.08), ('D5', 15.95, 1.35, 0.11), ('F5', 16.2, 1.1, 0.07), ('E5', 17.2, 1.3, 0.12), ('G5', 17.4, 1.1, 0.07), ('E5', 18.4, 1.5, 0.12), ('A5', 18.7, 1.2, 0.08)]:
        m.put(choir(n(f), d, 'ah', 0.35, 0.45, 9, 0.2), t, v, send=0.7)
    for i, f in enumerate(['F4', 'A4', 'C5', 'F5', 'A5', 'C6', 'A5', 'F5', 'D5', 'F5', 'Bb5', 'D6', 'F6', 'D6', 'Bb5', 'F5', 'E5', 'G5', 'C6', 'E6', 'G6']):
        m.put(pluck(n(f)), 14.65 + i * 0.178, 0.17, 0.5 * np.sin(i * 0.9), 0.5)
    # Her run bir cinlama
    for i in range(10):
        m.put(metal([n('A6') * 2 ** (i / 12 * (1 if i % 2 else 1.6)), 3520 + 210 * i, 5200 + 300 * i], 1.6, 3.0, 0.08), 15.25 + i * 0.165, 0.05, -0.5 + i * 0.11, 0.7)
    m.put(boom(3.0, 52, 30), 16.35, 0.34, 0, 0.5)
    # Kabza
    m.put(sweep(0.62, 300, 3800, 1.2, shape='rise'), 18.4, 0.34, -0.2, 0.35)
    m.put(metal([1240, 1862, 2790, 4120], 1.7, 2.4, 1.0), 19.02, 0.24, 0, 0.45)
    m.put(taiko(0.9), 19.02, 0.7, 0, 0.35)
    m.put(boom(2.0, 70, 32), 19.02, 0.45, 0, 0.35)
    m.put(swell(0.95), 18.98, 0.24, send=0.3)
    L = int(1.0 * SR)
    m.put(strings(n('A4'), 1.0, 0.5, 0.03, 0.9, 7, trem=14, glide=np.linspace(1, 1.335, L)), 18.95, 0.13, send=0.4)
    # ---- 19.9-23.3 kapi: ana ezgi (120 vurus)
    B = 0.4857
    t0 = 19.9
    m.put(boom(3.4), t0, 0.85, 0, 0.3)
    m.put(lp(white(2.0), 120) * env(2.0, 0.1, 0.9), t0, 1.5, 0, 0.2)
    m.put(growl(1.5, 38, 0.3), t0 + 0.15, 0.16, 0.3, 0.5)
    CH = [('D', ['D2', 'A2', 'D3', 'F3'], 0, 2), ('Bb', ['Bb1', 'F2', 'D3', 'F3'], 2, 2), ('F', ['F2', 'C3', 'F3', 'A3'], 4, 1), ('C', ['C2', 'G2', 'E3', 'G3'], 5, 2)]
    for _, ch, b, l in CH:
        for i, f in enumerate(ch):
            m.put(brass(n(f), l * B * 0.98, 0.05, 0.16, 5, 0.7), t0 + b * B, [0.26, 0.19, 0.16, 0.15][i], send=0.32)
            m.put(choir(n(f) * 2, l * B * 1.02, 'ah', 0.1, 0.2, 9, 1), t0 + b * B, [0.12, 0.10, 0.11, 0.11][i], send=0.5)
        r = n(ch[0])
        for k in range(l * 4):
            f = r * [2, 2, 3, 2][k % 4]
            m.put(strings(f, B / 4 * 1.05, 0.012, 0.05, 1.0, 5, 0), t0 + (b + k / 4) * B, 0.30 if k % 4 == 0 else 0.2, 0.3, 0.2)
    for f, b, l in [('D4', 0, 1.5), ('A3', 1.5, 0.5), ('D4', 2, 0.5), ('E4', 2.5, 0.5), ('F4', 3, 1), ('A4', 4, 1), ('G4', 5, 0.5), ('F4', 5.5, 0.25), ('G4', 5.75, 1.2)]:
        m.put(brass(n(f), l * B * 1.02, 0.03, 0.12, 6, 1.0), t0 + b * B, 0.32, send=0.35)
        m.put(brass(n(f) * 2, l * B * 1.02, 0.03, 0.12, 4, 0.8), t0 + b * B, 0.10, send=0.4)
    for k in range(28):
        s = [1, 0, 0, 0.55, 0, 0, 0.8, 0][k % 8]
        if s:
            m.put(taiko(0.86 if k % 8 == 0 else 1.12), t0 + k * B / 4, 0.72 * s, 0.2 if k % 8 else 0, 0.28)
        m.put(hp(white(0.09), 6000) * np.exp(-T(0.09) * 60), t0 + k * B / 4, 0.09 if k % 2 else 0.05, 0.45, 0.15)
    # ---- 23.3-24.45 gozler
    m.put(heart(), 23.33, 0.7, 0, 0.1)
    m.put(shing(2.4), 23.60, 0.24, 0, 0.6)
    m.put(boom(1.6, 60, 30), 23.62, 0.42, 0, 0.35)
    for f, v in [('D5', 0.07), ('A5', 0.08), ('E6', 0.05)]:
        m.put(choir(n(f), 1.0, 'oo', 0.1, 0.25, 8, 0.2), 23.6, v, send=0.6)
    m.put(swell(0.88), 23.58, 0.34, send=0.25)
    # ---- 24.45-26.6 atilis
    for k in range(10):
        t = 24.45 + k * 0.119
        m.put(taiko([0.86, 1.2, 1.0, 1.2][k % 4]), t, 0.5 + 0.035 * k, 0.3 * (-1) ** k, 0.25)
    for i, (f, g) in enumerate([('D3', 0.16), ('A3', 0.15), ('D4', 0.15), ('F4', 0.12)]):
        L = int(1.2 * SR)
        m.put(strings(n(f), 1.2, 0.05, 0.02, 1.0, 7, trem=16, glide=np.geomspace(1, 1.5, L)), 24.45, g, send=0.3)
    m.put(brass(n('D2'), 1.2, 0.03, 0.06), 24.45, 0.3, send=0.3)
    m.put(choir(n('D4'), 1.2, 'ah', 0.3, 0.03, power=1), 24.45, 0.14, send=0.4)
    m.put(choir(n('A4'), 1.2, 'ah', 0.4, 0.03, power=1), 24.45, 0.13, send=0.4)
    m.put(sweep(0.36, 500, 7000, 1.2), 25.38, 0.75, 0, 0.2)
    # Darbe karesi: yalniz celigin cinlamasi (gate disi, ayrica eklenir)
    m.put(shing(2.6), 25.77, 0.34, 0, 0.6)
    m.put(boom(3.6, 92, 26), 25.77, 1.05, 0, 0.3)
    m.put(taiko(0.7), 25.77, 0.9, 0, 0.3)
    m.put(sweep(0.9, 9000, 300, 1.4), 25.75, 0.55, 0, 0.4)
    m.put(braam(1.0, 'D1', 20), 25.77, 0.3, send=0.3)
    m.put(swell(0.84), 25.77, 0.42, send=0.25)
    # ---- 26.6 baslik
    t0 = 26.6
    m.put(boom(4.2), t0, 1.0, 0, 0.35)
    m.put(taiko(0.8), t0, 0.95, 0, 0.3)
    m.put(bell(n('D3'), 5), t0, 0.32, 0, 0.6)
    for f, v in [('D1', 0.34), ('D2', 0.32), ('A2', 0.24), ('D3', 0.24), ('F#3', 0.2), ('A3', 0.18), ('D4', 0.16)]:
        m.put(brass(n(f), 3.0, 0.035, 1.6, 6, 0.95), t0, v, send=0.4)
    for f, v in [('D3', 0.18), ('A3', 0.17), ('D4', 0.17), ('F#4', 0.15), ('A4', 0.13), ('D5', 0.1)]:
        m.put(choir(n(f), 3.4, 'ah', 0.06, 1.9, 11, 1), t0, v, send=0.55)
        m.put(strings(n(f), 3.4, 0.05, 1.8, 0.9, 7, trem=0), t0, v * 0.75, send=0.45)
    m.put(shing(3.0), t0 + 0.02, 0.12, 0.2, 0.7)
    for i, f in enumerate(['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6']):
        m.put(pluck(n(f)), t0 + 0.35 + i * 0.11, 0.12, -0.4 + i * 0.16, 0.6)
    finish(m, path, gate=[(25.64, 25.765, 0.03)], curve=[(0, -7), (5.2, -7), (6.2, -5), (7.2, -1), (7.25, 1), (9.98, 0), (10.0, -4), (12.6, -5), (12.7, -9), (13.2, -10), (13.24, 0), (14.35, -5), (14.4, -5), (16.4, -3), (18.3, -5), (18.98, -5), (19.0, -1), (19.88, 0), (19.9, 1.5), (23.28, 1), (23.32, -9), (23.58, -9), (23.6, -4), (24.42, -3), (24.45, -1.5), (25.6, 1), (25.77, 3), (26.4, 0), (26.6, 2.5), (31, 1)])


# ================= FINAL (14.1 sn film) =================
def end(path):
    m = Mix(18.0)
    # ---- tac duser
    m.put(strings(n('D1'), 3.5, 0.5, 0.25, 0.2, 5), 0, 0.26, send=0.3)
    m.put(crackle(3.4) * env(3.4, 0.05, 0.2), 0, 0.17, 0.4, 0.15)
    m.put(wind(3.4, 160, 600) * env(3.4, 0.2, 0.3), 0, 0.2, send=0.2)
    P = [622, 1408, 2347, 3590, 4980]
    for t, v, k in [(0.79, 0.62, 1.7), (1.25, 0.36, 2.4), (1.44, 0.2, 3.2), (1.53, 0.12, 4)]:
        m.put(metal([p * rng.uniform(0.996, 1.004) for p in P], 2.4, k, 1.1), t, v, 0.05, 0.4)
    m.put(boom(1.8, 74, 34), 0.79, 0.45, 0, 0.35)
    # Kenari ustunde donerek oturur: siklasan tikirti
    t, g = 1.62, 0.13
    while t < 2.75 and g < 9:
        m.put(metal([p * rng.uniform(0.99, 1.01) for p in P[1:]], 0.5, 9, 0.6), t, 0.13 * (1 - (t - 1.62) / 1.5), 0.1 * np.sin(t * 9), 0.3)
        g = max(0.032, g * 0.9)
        t += g
    m.put(swell(0.62), 2.7, 0.2, send=0.3)
    # ---- safak: re major
    CH = [(['D2', 'A2', 'D3', 'F#3', 'A3'], 3.3, 1.6), (['G1', 'D3', 'G3', 'B3', 'D4'], 4.75, 1.35), (['A1', 'E3', 'A3', 'C#4', 'E4'], 5.95, 1.15), (['D2', 'A2', 'D3', 'F#3', 'A3'], 7.0, 1.7), (['B1', 'F#3', 'B3', 'D4', 'F#4'], 8.5, 1.05), (['G1', 'D3', 'G3', 'B3', 'D4'], 9.4, 1.12)]
    for ch, t, d in CH:
        for i, f in enumerate(ch):
            m.put(strings(n(f), d + 0.25, 0.35, 0.35, 0.6, 7), t, [0.22, 0.13, 0.12, 0.12, 0.1][i], send=0.5)
            if i > 1:
                m.put(choir(n(f) * 2, d + 0.25, 'oh', 0.4, 0.4, 9, 0.25), t, 0.075, send=0.65)
    m.put(boom(2.6, 50, 30), 3.3, 0.36, 0, 0.5)
    for f, t, d in [('F#4', 3.45, 1.2), ('A4', 4.6, 1.15), ('B4', 5.7, 0.6), ('A4', 6.25, 0.55), ('D5', 6.75, 1.9), ('C#5', 8.5, 0.5), ('D5', 8.95, 0.55), ('B4', 9.4, 1.1)]:
        m.put(strings(n(f), d + 0.12, 0.12, 0.18, 0.85, 4, 13), t, 0.2, 0.15, 0.5)
        m.put(brass(n(f) / 2, d + 0.12, 0.1, 0.2, 4, 0.35), t, 0.12, -0.2, 0.45)
    for i, f in enumerate(['D4', 'F#4', 'A4', 'D5', 'F#5', 'A5', 'D6', 'A5', 'G4', 'B4', 'D5', 'G5', 'B5', 'D6', 'A4', 'C#5', 'E5', 'A5', 'C#6', 'E6']):
        m.put(pluck(n(f), 2.4, 0.2), 3.42 + i * 0.178, 0.14, 0.5 * np.sin(i), 0.5)
    for f, t in [('A5', 7.6), ('F#5', 8.05), ('D5', 8.5), ('F#5', 8.95), ('G5', 9.4), ('D5', 9.85)]:
        m.put(pluck(n(f), 2.6, 0.6), t, 0.26, 0.2, 0.55)
    m.put(wind(7.2, 400, 1500) * env(7.2, 1.0, 0.25), 3.3, 0.11, send=0.2)
    # ---- golge
    for f, v in [('D1', 0.36), ('Eb1', 0.24), ('A1', 0.15)]:
        m.put(strings(n(f), 3.5, 0.08, 0.12, 0.35, 6), 10.5, v, send=0.35)
    m.put(boom(2.6, 58, 28), 10.5, 0.5, 0, 0.4)
    m.put(wind(3.5, 140, 420) * env(3.5, 0.2, 0.15), 10.5, 0.26, send=0.3)
    for t in (10.75, 11.55, 12.25):
        m.put(heart(), t, 0.62, 0, 0.12)
    m.put(growl(1.5, 44, 0.35), 11.0, 0.15, -0.15, 0.5)
    # Pence taca kapanir
    for i in range(7):
        m.put(metal([2100 + 260 * i, 3300 + 190 * i, 5100], 0.7, 7, 0.9), 12.18 + i * 0.045, 0.07, -0.2 + 0.07 * i, 0.4)
    m.put(sweep(0.62, 250, 3600, 1.2, shape='rise'), 12.0, 0.3, 0, 0.35)
    m.put(fwip(0.7), 12.56, 0.55, 0, 0.4)
    m.put(boom(3.4), 12.62, 0.9, 0, 0.35)
    m.put(braam(1.9, 'D1', 90), 12.62, 0.44, send=0.4)
    m.put(growl(1.5, 60), 12.7, 0.26, 0.1, 0.45)
    for f, v in [('D2', 0.22), ('A2', 0.16), ('Eb3', 0.14), ('D4', 0.08)]:
        m.put(choir(n(f), 1.35, 'ah', 0.05, 0.3, power=1), 12.62, v, send=0.55)
    m.put(taiko(0.75), 13.9, 1.0, 0, 0.6)
    m.put(boom(3.0, 60, 25), 13.9, 0.8, 0, 0.5)
    finish(m, path, curve=[(0, -7), (0.76, -7), (0.79, -1), (2.6, -6), (3.28, -4), (3.3, -4), (5.9, -1.5), (7.2, 0), (9.6, -3), (10.45, -7), (10.5, -5), (12.5, -8), (12.6, 2), (13.6, 0), (13.9, 2.5), (17, 1)])


if __name__ == '__main__':
    (intro if sys.argv[1] == 'intro' else end)(sys.argv[2])
