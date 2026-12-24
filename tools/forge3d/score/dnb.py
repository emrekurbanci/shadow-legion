"""Oyun ici muzik: karanlik, davullu elektronik (172 vurus). Hepsi kodla uretilir.

Her parca 32 olcu (44,65 sn) ve es uzunlukta katmanlara ayrilir; oyun katmanlari ayni anda baslatir, dovuse gore acar.
  run_drum, run_bass          her arena
  hook_keep, hook_garden, hook_sky   arenanin ezgisi
  boss_low, boss_high         yari hizda agir gorunum / ofkelenince ustune gelen katman
  menu                        ayni ezgi, yari hizda
kullanim: dnb.py <klasor> [parca,...]
"""
import ctypes
import os
import subprocess
import sys
import wave

import numpy as np

import score as S
from score import SR, T, bell, bp, choir, env, hp, lp, organ, pluck, strings, sweep, taiko, white

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'dsp.so')
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-shared', '-fPIC', os.path.join(HERE, 'dsp.c'), '-o', LIB, '-lm'], check=True)
C = ctypes.CDLL(LIB)
F = np.float32
fp = ctypes.POINTER(ctypes.c_float)
cf = ctypes.c_float
rng = np.random.default_rng(172)


def ptr(a):
    return a.ctypes.data_as(fp)


BARS = 32
N = int(round(BARS * 240 / 172 * SR))
STEP = N / (BARS * 16)  # ornek
S16 = STEP / SR
BAR = 16


def at(bar, step=0.0):
    return int(round((bar * BAR + step) * STEP)) % N


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


class Bus:
    """Basi sonuna baglanan stereo tampon"""

    def __init__(self):
        self.x = np.zeros((2, N))

    def put(self, y, i, vol=1.0, pan=0.0):
        if y.ndim == 1:
            a = (pan + 1) * np.pi / 4
            y = np.stack([y * np.cos(a), y * np.sin(a)]) * 1.414
        y = y[:, :N]
        i = int(i) % N
        k = min(y.shape[1], N - i)
        self.x[:, i:i + k] += y[:, :k] * vol
        if k < y.shape[1]:
            self.x[:, : y.shape[1] - k] += y[:, k:] * vol
        return self


def around(f, x):
    """Suzgeci dongu uzerinde calistirir: tampon iki kez gecer, ikinci tur alinir"""
    if x.ndim == 1:
        return f(np.concatenate([x, x]))[N:]
    return np.stack([around(f, c) for c in x])


def ladder(x, cut, res=0.2, drive=1.0):
    def one(c):
        y = np.concatenate([c, c]).astype(F)
        k = np.concatenate([cut, cut]).astype(F)
        C.ladder(ptr(y), len(y), ptr(k), cf(res), cf(drive), cf(SR))
        return y[len(c):].astype(np.float64)

    return np.stack([one(c) for c in x]) if x.ndim == 2 else one(x)


def svf(x, cut, q, mode):
    def one(c):
        y = np.concatenate([c, c]).astype(F)
        k = np.concatenate([cut, cut]).astype(F)
        C.svf(ptr(y), len(y), ptr(k), cf(q), mode, cf(SR))
        return y[len(c):].astype(np.float64)

    return np.stack([one(c) for c in x]) if x.ndim == 2 else one(x)


def saws(f, cents, pans, seed=1):
    f = np.asarray(f, F)
    L = np.zeros(len(f), F)
    R = np.zeros(len(f), F)
    c = np.asarray(cents, F)
    p = np.asarray(pans, F)
    C.saws(ptr(f), len(f), ptr(c), ptr(p), len(c), ctypes.c_uint(seed), cf(SR), ptr(L), ptr(R))
    return np.stack([L, R]).astype(np.float64)


def delay(x, steps, fb=0.42, damp=0.35):
    i = x.astype(F)
    o = np.zeros_like(i)
    C.pingpong(ptr(i[0]), ptr(i[1]), N, int(round(steps * STEP)), cf(fb), cf(damp), ptr(o[0]), ptr(o[1]))
    return o.astype(np.float64)


_ir = {}


def verb(x, rt=2.2, damp=6500, low=220):
    k = (rt, damp)
    if k not in _ir:
        L = int(rt * SR)
        t = np.arange(L) / SR
        a = []
        for _ in range(2):
            r = lp(rng.standard_normal(L), damp, 1) * np.exp(-6.9 * t / rt)
            r[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
            r = np.concatenate([np.zeros(int(0.018 * SR)), r])
            a.append(np.fft.rfft(r / np.sqrt(np.sum(r ** 2)), N))
        _ir[k] = a
    y = around(lambda c: hp(c, low), x)
    return np.stack([np.fft.irfft(np.fft.rfft(y[c]) * _ir[k][c], N) for c in range(2)])


# ---------- davullar ----------
def kick():
    t = T(0.32)
    f = 47 + 128 * np.exp(-t * 34) + 700 * np.exp(-t * 260)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.where(t < 0.05, 1, np.exp(-(t - 0.05) * 15))
    x = np.tanh(x * 2.6) * 0.92
    x += bp(white(0.32), 1800, 7500) * np.exp(-t * 320) * 0.9 + bp(white(0.32), 240, 1100) * np.exp(-t * 85) * 0.35
    x[-600:] *= np.linspace(1, 0, 600)
    return x


def snare(tune=1.0, tail=1.0):
    d = 0.42
    t = T(d)
    f = (186 + 90 * np.exp(-t * 70)) * tune
    b = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 17) + 0.55 * np.sin(2 * np.pi * 332 * tune * t) * np.exp(-t * 25)
    w = white(d)
    c = bp(w, 1400, 8800) * np.exp(-t * 15 / tail) * 0.75 + hp(w, 5200) * np.exp(-t * 26 / tail) * 0.45
    for k in range(3):
        i = int((0.004 + 0.009 * k) * SR)
        c[i:] += bp(white(d), 900, 4200)[: len(c) - i] * np.exp(-t[: len(c) - i] * 210) * 0.65
    x = np.tanh((b * 1.05 + c) * 1.9) * 0.9
    x[-900:] *= np.linspace(1, 0, 900)
    return x


def ghost():
    t = T(0.12)
    x = bp(white(0.12), 900, 5200) * np.exp(-t * 48) * 0.7 + np.sin(2 * np.pi * 215 * t) * np.exp(-t * 55) * 0.6
    return np.tanh(x * 1.6)


def hat(open_=0.0):
    d = 0.06 + 0.3 * open_
    t = T(d)
    x = hp(white(d), 7800, 3) * 0.8
    for q in (3170, 4210, 5290, 6410, 7630, 8870):
        x += 0.16 * np.sign(np.sin(2 * np.pi * q * t + rng.random() * 6))
    x = hp(x, 7000, 3) * np.exp(-t * (75 if not open_ else 11 / open_))
    x[-80:] *= np.linspace(1, 0, 80)
    return x


def ride():
    d = 0.9
    t = T(d)
    x = np.zeros(len(t))
    for q in (3310, 4070, 5230, 6170, 7410, 8690, 9930):
        x += np.sin(2 * np.pi * q * (1 + 0.001 * rng.normal()) * t + rng.random() * 6) * np.exp(-t * rng.uniform(4, 8))
    x = x * 0.12 + hp(white(d), 8600) * np.exp(-t * 26) * 0.5
    return hp(x, 3000)


def crash(d=2.6):
    t = T(d)
    o = []
    for _ in range(2):
        x = bp(white(d), 3000, 15000) * np.exp(-t * 2.1)
        for q in (3120, 4410, 5270, 6830, 8120, 9640):
            x += 0.1 * np.sin(2 * np.pi * q * t + rng.random() * 6) * np.exp(-t * 2.8)
        o.append(x)
    return np.stack(o)


def tom(m):
    t = T(0.5)
    f = hz(m) * (1 + 0.9 * np.exp(-t * 22))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 8) + bp(white(0.5), 300, 1800) * np.exp(-t * 45) * 0.5
    return np.tanh(x * 1.8) * 0.8


def riser(bars, lo=500, hi=9000):
    L = int(bars * BAR * STEP)
    u = np.linspace(0, 1, L)
    o = []
    for _ in range(2):
        w = rng.standard_normal(L).astype(F)
        cut = (lo * (hi / lo) ** u).astype(F)
        C.svf(ptr(w), L, ptr(cut), cf(2.2), 1, cf(SR))
        o.append(w * u ** 2.4)
    x = np.stack(o)
    p = np.sin(2 * np.pi * np.cumsum(160 * 8 ** u) / SR) * u ** 3 * 0.16
    x += p
    x[:, -int(0.012 * SR):] *= np.linspace(1, 0, int(0.012 * SR))
    return x


def impact():
    d = 3.0
    t = T(d)
    f = 30 + 62 * np.exp(-t * 5)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.9)
    x = np.tanh(x * 1.6) + lp(white(d), 900) * np.exp(-t * 7) * 0.9 + bp(white(d), 900, 5000) * np.exp(-t * 16) * 0.6
    return x * 0.8


_memo = {}


def one(key, make, var=4):
    """Ayni vurusun birkac cesidi sirayla calinir: makine gibi tinlamasin"""
    k = (key, int(rng.integers(var)))
    if k not in _memo:
        _memo[k] = make()
    return _memo[k]


class Kit:
    def __init__(self):
        self.k, self.s, self.h, self.br, self.fx = Bus(), Bus(), Bus(), Bus(), Bus()
        self.kicks, self.snares = [], []

    def kick(self, b, st, v=1.0):
        i = at(b, st)
        self.k.put(one('k', kick, 2), i, v)
        self.br.put(one('k', kick, 2), i, v * 0.5)
        self.kicks.append((i, v))

    def snare(self, b, st, v=1.0, tune=1.0, tail=1.0):
        i = at(b, st)
        self.s.put(one(('s', tune, tail), lambda: snare(tune, tail), 3), i, v)
        self.br.put(one(('s', tune, tail), lambda: snare(tune, tail), 3), i, v * 0.6)
        self.snares.append((i, v))

    def ghost(self, b, st, v=0.25):
        g = one('g', ghost, 5)
        self.s.put(g, at(b, st), v, rng.uniform(-0.25, 0.25))
        self.br.put(g, at(b, st), v * 1.7)

    def hat(self, b, st, v=0.3, op=0.0, pan=0.25):
        self.h.put(one(('h', op), lambda: hat(op), 5), at(b, st + rng.uniform(-0.04, 0.05)), v * rng.uniform(0.86, 1.1), pan + rng.uniform(-0.12, 0.12))

    def ride(self, b, st, v=0.3):
        self.h.put(one('r', ride, 3), at(b, st), v, -0.35)

    def out(self, room=0.2, brk=0.55):
        """Kirik davul katmani: darlastirilmis, ezilmis kopya; altta suruklenen doku"""
        b = around(lambda c: bp(c, 420, 7200), self.br.x)
        b = np.tanh(b * 5.5) * 0.24
        s = self.s.x + verb(self.s.x, 0.5, 8000, 300) * room
        d = self.k.x * 0.98 + s * 0.9 + self.h.x * 0.62 + b * brk
        d = np.tanh(d * 1.35) / np.tanh(1.35) * 0.92
        return d + self.fx.x

    def duck(self, kd=9.0, sd=5.0, rel=0.085):
        """Bas ve ezgi, vurus aninda geri cekilir"""
        g = np.zeros(N)
        L = int(0.34 * SR)
        t = np.arange(L) / SR
        shape = np.minimum(1, t / 0.004) * np.where(t < 0.03, 1, np.exp(-(t - 0.03) / rel))
        for lst, db in ((self.kicks, kd), (self.snares, sd)):
            for i, v in lst:
                idx = (np.arange(L) + i) % N
                g[idx] = np.maximum(g[idx], shape * db * min(1, v))
        return 10 ** (-g / 20)


# ---------- ses parcalari ----------
def notes(events, glide=0.012):
    """[(bar, step, uzunluk, midi, tepe)] -> frekans, kapi, vurgu egrileri"""
    f = np.zeros(N)
    gate = np.zeros(N)
    acc = np.zeros(N)
    last = None
    for b, st, ln, m, a in sorted(events, key=lambda e: e[0] * BAR + e[1]):
        i, j = int((b * BAR + st) * STEP), int((b * BAR + st + ln) * STEP)
        j = min(j, N)
        f[i:] = hz(m)
        if last is not None and glide:
            g = min(int(glide * SR), j - i)
            f[i:i + g] = np.geomspace(hz(last), hz(m), g)
        L = j - i
        e = np.ones(L)
        na, nr = min(L, int(0.004 * SR)), min(L, int(0.016 * SR))
        e[:na] *= np.linspace(0, 1, na)
        e[-nr:] *= np.linspace(1, 0, nr)
        gate[i:j] = np.maximum(gate[i:j], e)
        u = np.arange(L) / SR
        acc[i:j] = a * np.exp(-u * 7.5) + a * 0.22
        last = m
    f[f == 0] = hz(events[0][3])
    return f, gate, acc


def sub(f, gate, drive=1.5):
    """Saf alcak: ince doygunluk, kucuk hoparlorde de izi kalsin"""
    x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    x = np.tanh(x * drive) / np.tanh(drive)
    return x * gate


def reese(f, gate, cut, res=0.22, drive=2.2, wide=0.7, seed=3, cents=(-15, -6, 5, 14), dirt=0.5):
    x = saws(f, cents, [-wide, wide * 0.4, -wide * 0.4, wide], seed)
    x += 0.55 * saws(f * 2, [-9, 8], [-wide * 0.6, wide * 0.6], seed + 9)
    y = ladder(x, cut, res, 1.1)
    y = np.tanh(y * drive * 1.7)
    # Kirli ust kat: telefonda basi bu tasir
    z = np.tanh(svf(x, np.clip(cut * 2.1, 500, 5200), 1.6, 1) * 6)
    z = around(lambda c: bp(c, 520, 5200), z)
    y = around(lambda c: hp(c, 95, 3), y + z * dirt)
    return y * gate


def growl(f, gate, lfo, seed=5):
    """Konusan bas: iki bicimlendirici suzgec, ritme bagli acilip kapanir"""
    x = saws(f, (-11, 0, 11), (-0.3, 0, 0.3), seed) + 0.6 * saws(f * 1.5, (-7, 7), (-0.5, 0.5), seed + 2)
    x = np.tanh(x * 3)
    a = svf(x, 260 + 780 * lfo, 5.5, 1)
    b = svf(x, 900 + 1900 * lfo, 6.5, 1)
    y = np.tanh((a * 1.25 + b * 0.9 + ladder(x, 160 + 240 * lfo, 0.1, 1.0) * 0.7) * 2.2)
    return around(lambda c: hp(c, 95, 3), y) * gate


def supersaw(f, d, bright=1.0, a=0.004, r=0.12, dec=5.0, seed=11):
    t = T(d)
    n = len(t)
    x = saws(np.full(n, f), (-19, -12, -5, 0, 6, 13, 20), (-0.9, 0.6, -0.4, 0, 0.4, -0.6, 0.9), seed + int(rng.integers(999)))
    cut = (300 + (900 + 6200 * bright) * np.exp(-t * dec)).astype(F)
    o = []
    for c in x:
        y = c.astype(F)
        C.ladder(ptr(y), n, ptr(cut), cf(0.12), cf(1.0), cf(SR))
        o.append(y)
    return np.stack(o).astype(np.float64) * env(d, a, r)


def chop(f, d, v='ah'):
    """Koro kirpigi: kisa, one yaslanmis, hafif ezik"""
    x = choir(f, d + 0.09, v, 0.012, 0.07, 9, 1.0)
    x = x + 0.35 * np.stack([np.interp(np.arange(x.shape[1]) * 1.0, np.arange(x.shape[1]), c) for c in choir(f * 2, d + 0.09, 'oh', 0.012, 0.07, 5, 1.0)])
    x = np.stack([hp(c, 260) for c in x])
    return np.tanh(x * 2.0) * 0.55


def koto(f, d=1.4):
    """Gergin tel: parlak ilk darbe, hizli sonen harmonikler, hafif tiz kayma"""
    t = T(d)
    x = np.zeros(len(t))
    bend = 1 + 0.012 * np.exp(-t * 55)
    ph = 2 * np.pi * np.cumsum(f * bend) / SR
    for k in range(1, 22):
        q = k * np.sqrt(1 + 0.00022 * k * k)
        if f * q > 14000:
            break
        x += np.sin(ph * q + rng.random()) * np.exp(-t * (1.7 + 0.62 * k)) * abs(np.sin(np.pi * k * 0.19)) * k ** -0.55
    x += bp(white(d), 1800, 8000) * np.exp(-t * 170) * 0.5
    return x * np.minimum(1, t / 0.0015) * 0.62


def glass(f, d=2.4):
    t = T(d)
    x = sum(g * np.sin(2 * np.pi * f * r * t + 1.4 * np.exp(-t * 6) * np.sin(2 * np.pi * f * 3.01 * t)) * np.exp(-t * k) for r, g, k in [(1, 1, 2.2), (2, 0.5, 3.4), (3.98, 0.28, 5.5), (6.1, 0.12, 8)])
    return x * np.minimum(1, t / 0.002) * 0.42


def soft(x, k=1.0):
    return np.tanh(x * k) / np.tanh(k)


# ---------- ezgi: fa minor ----------
FM = {'Fm': (41, 53, 56, 60), 'Db': (37, 49, 53, 56), 'Eb': (39, 51, 55, 58), 'Ab': (44, 51, 56, 60), 'Cm': (36, 48, 51, 55), 'C': (36, 48, 52, 55), 'Gb': (42, 49, 54, 58), 'Bbm': (46, 53, 58, 61)}
PROG = {
    'A': ['Fm', 'Fm', 'Fm', 'Gb', 'Fm', 'Fm', 'Db', 'C'],
    'B': ['Fm', 'Fm', 'Db', 'Eb', 'Fm', 'Fm', 'Db', 'C'],
    'C': ['Db', 'Eb', 'Fm', 'Ab', 'Db', 'Eb', 'C', 'C'],
    'D': ['Fm', 'Fm', 'Db', 'Eb', 'Fm', 'Ab', 'Db', 'C'],
}
CH = PROG['A'] + PROG['B'] + PROG['C'] + PROG['D']
ROOT = {'Fm': 29, 'Db': 25, 'Eb': 27, 'Ab': 32, 'Cm': 24, 'C': 24, 'Gb': 30, 'Bbm': 34}


def low(ch):
    """Alt ses 40-62 Hz arasinda kalsin"""
    m = ROOT[ch]
    while hz(m) < 38:
        m += 12
    return m


# Iki olculuk cengel: [adim, uzunluk, nota]
HOOK = [(0, 2, 65), (3, 2, 65), (6, 3, 68), (10, 2, 67), (13, 2, 60), (16, 2, 65), (19, 2, 65), (22, 4, 72), (27, 2, 70), (29, 2, 68), (31, 1, 67)]
HOOK2 = [(0, 2, 65), (3, 2, 65), (6, 3, 68), (10, 2, 70), (13, 2, 68), (16, 3, 73), (20, 2, 72), (22, 3, 70), (26, 2, 68), (28, 4, 67)]
HOOKC = [(0, 2, 65), (3, 2, 68), (6, 3, 73), (10, 2, 72), (13, 3, 68), (16, 3, 72), (20, 2, 70), (22, 3, 67), (26, 2, 63), (28, 4, 67)]
THEME = [(0, 0, 10, 77), (0, 10, 6, 80), (1, 0, 10, 79), (1, 10, 6, 75), (2, 0, 12, 77), (2, 12, 4, 72), (3, 0, 16, 75), (4, 0, 10, 77), (4, 10, 6, 80), (5, 0, 8, 82), (5, 8, 8, 79), (6, 0, 14, 84), (7, 0, 8, 82), (7, 8, 5, 79)]


def fill(k, b):
    for j, (st, v) in enumerate([(8, 0.55), (10, 0.65), (11, 0.7), (12, 0.8), (13, 0.75), (14, 0.9), (15, 1.0)]):
        k.snare(b, st, v, 1.0 + 0.03 * j, 0.6)


def run_kit():
    k = Kit()
    for b in range(32):
        sec = 'ABCD'[b // 8]
        last = b % 8 == 7
        if sec == 'C':
            # Nefes: yari hizda, agir
            if b < 22:
                k.kick(b, 0)
                k.kick(b, 6 if b % 2 else 10, 0.8)
                k.snare(b, 8, 1.0, 0.94, 1.5)
                for s in range(0, 16, 2):
                    k.hat(b, s, 0.16 if s % 4 else 0.24)
                if b % 2:
                    for s in (13, 13.67, 14.33, 15):
                        k.hat(b, s, 0.2)
            else:
                # Yukselis: trampet siklasir, son vurus sessiz
                n = 4 if b == 22 else 8
                for j in range(n):
                    st = j * 16 / n
                    if b == 23 and st >= 14:
                        continue
                    k.snare(b, st, 0.3 + 0.5 * ((b - 22) * 16 + st) / 32, 1 + 0.12 * ((b - 22) * 16 + st) / 32, 0.7)
            continue
        kicks = [0, 10] if b % 2 == 0 else [0, 7, 10] if sec != 'A' else [0, 10, 11]
        for s in kicks:
            if not (last and s > 7):
                k.kick(b, s, 1.0 if s in (0, 10) else 0.75)
        k.snare(b, 4)
        if last:
            fill(k, b)
        else:
            k.snare(b, 12)
            for s, v in ((7, 0.2), (9, 0.27), (15, 0.22)) if b % 2 == 0 else ((2, 0.16), (9, 0.26), (14, 0.2), (15, 0.28)):
                k.ghost(b, s, v)
        for s in range(16):
            off = s % 4 == 2
            k.hat(b, s, 0.36 if off else 0.2 if s % 2 == 0 else 0.1)
        if sec in 'BD':
            for s in (2, 6, 10, 14):
                k.hat(b, s, 0.2, 0.5 if s != 14 else 0.9, -0.2)
        if sec == 'D':
            for s in (0, 4, 8, 12):
                k.ride(b, s, 0.42)
    for b, v in ((0, 0.5), (8, 0.62), (24, 0.9)):
        k.fx.put(crash(), at(b), 0.2 * v / 0.5)
    k.fx.put(impact(), at(24), 0.75)
    k.fx.put(impact(), at(16), 0.5)
    r = riser(2)
    k.fx.put(r, at(22), 0.5)
    k.fx.put(riser(1), at(7), 0.22)
    return k


def run_bass(duck):
    P = {
        0: [(0, 3, 0, 0.55), (3, 2, 0, 0.8), (6, 3, 0, 0.62), (10, 2, 0, 1.0), (13, 2, 12, 0.7)],
        1: [(0, 3, 0, 0.7), (4, 1, 0, 0.45), (6, 4, 0, 1.0), (11, 2, 12, 0.8), (14, 2, 7, 0.9)],
        2: [(0, 2, 0, 0.6), (3, 2, 0, 0.9), (6, 2, 12, 0.8), (8, 3, 0, 1.0), (12, 1, 0, 0.6), (14, 2, 10, 1.0)],
        3: [(0, 4, 0, 1.0), (6, 2, 0, 0.7), (8, 2, 7, 0.8), (10, 3, 0, 1.0), (14, 1, 12, 0.8), (15, 1, 10, 0.9)],
    }
    lowE, midE = [], []
    for b in range(32):
        m = low(CH[b])
        if 16 <= b < 24:
            if b == 23:
                lowE.append((b, 0, 12, m, 0.5))
                midE.append((b, 0, 13, m + 12, 0.9))
            else:
                lowE.append((b, 0, 15.5, m, 0.5))
                midE.append((b, 0, 15.5, m + 12, 0.42 + 0.05 * (b - 16)))
            continue
        pat = P[b % 4 if b >= 8 else (0 if b % 2 == 0 else 1)]
        for st, ln, up, a in pat:
            lowE.append((b, st, ln, m if up >= 12 else m + (up if hz(m + up) < 75 else 0), a))
            midE.append((b, st, ln * 0.96, m + 12 + up, a))
    f, g, _ = notes(lowE)
    s = sub(f, g) * duck
    f, g, a = notes(midE)
    t = np.arange(N) / SR
    slow = 0.5 + 0.5 * np.sin(2 * np.pi * t / (4 * 16 * S16) - 1.2)
    cut = 260 + 3400 * a * (0.55 + 0.6 * slow)
    r = reese(f, g, cut, 0.24, 2.6, 0.95, dirt=0.95)
    # Olcu 16-24: uzun, genis ve kapali
    m = np.tanh(r * 0.9) * duck
    # Son bolum: iki olcude bir konusan bas cevap verir
    gv = [(b, st, ln, low(CH[b]) + 12 + up, 1.0) for b in range(25, 32, 2) if b != 31 for st, ln, up in ((8, 2, 0), (10, 1.5, 12), (12, 1.5, 0), (13.5, 2.3, 10))]
    fg, gg, ag = notes(gv, 0.03)
    u = np.arange(N) / STEP
    w = growl(fg, gg, np.clip(0.5 - 0.5 * np.cos(2 * np.pi * u / 1.5) + 0.15, 0, 1.1))
    m = m * (1 - 0.55 * np.clip(gg, 0, 1)) + w * 0.62 * duck
    x = np.stack([s, s]) * 0.56 + m * 0.42
    return x


def pad(chords, duck, vol=1.0, bright=0.4, v='oo', bars=None):
    p = Bus()
    for b, ch in enumerate(chords):
        if bars is not None and b not in bars:
            continue
        for j, m in enumerate(FM[ch][1:]):
            d = BAR * S16 * 1.12
            p.put(strings(hz(m + 12), d, 0.12, 0.35, bright, 6), at(b, -0.4), 0.13)
            p.put(choir(hz(m + 12), d, v, 0.12, 0.35, 7), at(b, -0.4), 0.12)
    return p.x * vol * (0.25 + 0.75 * duck)


def hook(kind, duck):
    """Cengel: koro kirpigi + arenanin kendi calgisi; nefes bolumunde uzun ezgi"""
    ch, pl, ld, fx = Bus(), Bus(), Bus(), Bus()
    voice = {'keep': lambda f, d: organ(f, d + 0.12, 0.006, 0.1) * 0.8, 'garden': lambda f, d: koto(f, 1.3), 'sky': lambda f, d: glass(f, 1.8)}[kind]
    up = {'keep': 0, 'garden': 12, 'sky': 12}[kind]
    phr = {8: HOOK, 10: HOOKC, 12: HOOK, 14: HOOK2, 24: HOOK, 26: HOOKC, 28: HOOK, 30: HOOK2}
    for b0, ph in phr.items():
        for st, ln, m in ph:
            if b0 == 14 and st >= 28:
                ln = 2
            d = ln * S16
            i = at(b0, st)
            ch.put(one(('c', m, ln), lambda: chop(hz(m), d, 'ah'), 2), i, 0.62)
            pl.put(one(('v', kind, m, ln), lambda: voice(hz(m + up), d), 2), i, 0.42 if kind != 'keep' else 0.3, 0.22)
            if b0 >= 24:
                ld.put(one(('w', m, ln), lambda: supersaw(hz(m + 12), d + 0.08, 0.8), 2), i, 0.2)
    # Giris: cengelin ilk uc notasi uzaktan duyulur
    for b in (2, 6):
        for st, ln, m in HOOK[:3] if b == 2 else HOOK[:5]:
            pl.put(voice(hz(m + up), ln * S16), at(b, st), 0.3, -0.3)
    for b, ln in ((3, 10), (7, 12)):
        ch.put(choir(hz(68 if b == 3 else 72), ln * S16, 'oh', 0.25, 0.5, 9), at(b, 2), 0.16)
    # Dondurulmus arp: onaltilik, akorun notalari
    for b in list(range(8, 16)) + list(range(24, 32)):
        t = FM[CH[b]][1:]
        seq = [t[0], t[1], t[2], t[1] + 12, t[2], t[0] + 12, t[1], t[2]]
        for s in range(16):
            if s % 4 == 0 and b < 24:
                continue
            m = seq[s % 8] + 12 + (12 if kind == 'sky' else 0)
            g = one(('a', kind, m), lambda: supersaw(hz(m), 0.16, 0.45, dec=22) if kind != 'garden' else koto(hz(m), 0.5) * 0.8, 2)
            pl.put(g, at(b, s), (0.075 if b < 24 else 0.11) * (1.25 if s % 4 == 2 else 0.9), 0.75 * np.sin(s * 2.4))
    # Nefes bolumu: kahramanin ezgisi, genis
    for b, st, ln, m in THEME:
        d = ln * S16
        i = at(16 + b, st)
        ld.put(strings(hz(m - 12), d + 0.2, 0.05, 0.25, 0.9, 7, 10), i, 0.2, -0.2)
        ld.put(choir(hz(m - 12), d + 0.2, 'ah', 0.07, 0.25, 9, 0.9), i, 0.24, 0.1)
        ld.put(voice(hz(m), d), i, 0.26, 0.25)
        ld.put(supersaw(hz(m - 12), d + 0.1, 0.35, 0.03, 0.15, 1.2), i, 0.15)
    pd = pad(CH, duck, 0.55, 0.35, bars=set(range(0, 8))) + pad(CH, duck, 0.95, 0.75, 'ah', bars=set(range(16, 23))) + pad(CH, duck, 0.5, 0.5, bars=set(range(8, 16)) | set(range(24, 32)))
    dry = ch.x + pl.x + ld.x
    e = delay(ch.x * 0.75 + pl.x + ld.x * 0.4, 3, 0.4, 0.4)
    r = verb(dry + e * 0.4, 2.0, 7000, 280)
    y = dry + e * 0.36 + r * 0.3
    y = y * (0.42 + 0.58 * duck) + pd
    y = around(lambda c: hp(c, 180, 2), y)
    # Yukselisin son vurusu bos: patlama oncesi nefes
    m = np.ones(N)
    i, j = at(23, 13.5), at(24)
    m[i:j] = np.linspace(1, 0, j - i) ** 0.5
    return y * m


# ---------- boss: fa diyez frig, yari hizda ----------
BC = ['F#', 'F#', 'F#', 'G', 'F#', 'F#', 'D', 'G', 'F#', 'F#', 'E', 'G', 'F#', 'F#', 'D', 'C#']
BR = {'F#': 30, 'G': 31, 'E': 28, 'D': 38, 'C#': 37}
BT = {'F#': (54, 57, 61), 'G': (55, 59, 62), 'E': (52, 55, 59), 'D': (50, 54, 57), 'C#': (49, 53, 56)}


def boss_kit():
    k = Kit()
    for b in range(32):
        k.kick(b, 0)
        for s in ((3, 10) if b % 2 == 0 else (6, 10, 11)):
            k.kick(b, s, 0.82)
        k.snare(b, 8, 1.0, 0.9, 1.7)
        if b % 4 == 3:
            for j, s in enumerate((12, 13, 14, 15)):
                k.fx.put(one(('t', j), lambda: tom(50 - 3 * j), 1), at(b, s), 0.5, 0.5 - 0.33 * j)
        for s in range(0, 16, 2):
            k.hat(b, s, 0.3 if s % 4 == 2 else 0.18)
        if b % 2:
            for s in (12, 12.67, 13.33, 14, 14.5, 15, 15.5):
                k.hat(b, s, 0.17, 0, -0.2)
        for s, v in ((11, 0.4), (14, 0.5)) if b % 2 == 0 else ((5, 0.35), (13, 0.45)):
            k.fx.put(one('tk', lambda: taiko(1.0, 1.0), 3), at(b, s), v * 0.7, -0.25)
    for b in (0, 16):
        k.fx.put(crash(), at(b), 0.34)
        k.fx.put(impact(), at(b), 0.8)
    for b in (8, 24):
        k.fx.put(crash(), at(b), 0.22)
    k.fx.put(riser(1), at(15), 0.3)
    k.fx.put(riser(1), at(31), 0.3)
    return k


def boss_low(k):
    duck = k.duck()
    ev, mv = [], []
    for b in range(32):
        m = BR[BC[b % 16]]
        for st, ln, up, a in ([(0, 3, 0, 0.9), (3, 3, 0, 0.7), (6, 2, 1, 1.0), (10, 4, 0, 0.9), (14, 2, 12, 0.8)] if b % 2 == 0 else [(0, 6, 0, 1.0), (6, 2, 0, 0.7), (9, 2, 3, 0.9), (11, 3, 1, 1.0), (14, 2, 0, 0.8)]):
            ev.append((b, st, ln, m, a))
            mv.append((b, st, ln * 0.97, m + 12 + up, a))
    f, g, _ = notes(ev)
    s = sub(f, g, 1.8) * duck
    f, g, a = notes(mv, 0.03)
    # Suzgecin salinimi her olcude baska hizda: ucleme, sekizlik, onaltilik
    t = np.arange(N) / (STEP * 16)
    rate = np.array([3, 4, 6, 8, 3, 6, 12, 4])[(t.astype(int)) % 8]
    lfo = 0.5 - 0.5 * np.cos(2 * np.pi * (t % 1) * rate)
    gr = growl(f, g, np.clip(lfo * 0.75 + a * 0.35, 0, 1.1))
    rs = reese(f, g, 180 + 1500 * a, 0.2, 2.0, 0.8, 21, dirt=0.3)
    x = np.stack([s, s]) * 0.62 + (gr * 0.27 + rs * 0.2) * duck
    # Koro vuruslari ve yayli kosturmasi
    ch, st_ = Bus(), Bus()
    for b in range(32):
        tr = BT[BC[b % 16]]
        if b % 4 == 0:
            for m in tr:
                ch.put(chop(hz(m + 12), 5 * S16, 'ah'), at(b), 0.34)
                ch.put(chop(hz(m), 5 * S16, 'oh'), at(b), 0.3)
        if b % 4 == 2:
            for s in (0, 3, 6):
                for m in tr:
                    ch.put(one(('bc', m), lambda: chop(hz(m + 12), 1.6 * S16, 'ah'), 2), at(b, s), 0.26)
        for s in range(16):
            m = (tr[0], tr[0], tr[1], tr[0], tr[2], tr[0], tr[1], tr[0])[s % 8] + 12
            st_.put(one(('sp', m), lambda: strings(hz(m), S16 * 1.5, 0.006, S16 * 0.8, 1.0, 5, 0), 3), at(b, s), 0.17 if s % 4 == 0 else 0.11, 0.35)
    e = ch.x + delay(ch.x, 3, 0.35, 0.4) * 0.4
    e = e + verb(e, 2.6, 6000, 260) * 0.42 + st_.x + verb(st_.x, 1.0) * 0.2
    return x + around(lambda c: hp(c, 190, 2), e) * (0.35 + 0.65 * duck), duck


BH = [(0, 2, 78), (3, 2, 78), (6, 2, 79), (8, 3, 78), (12, 2, 73), (14, 2, 76), (16, 2, 78), (19, 2, 78), (22, 2, 81), (24, 3, 79), (28, 2, 78), (30, 2, 76)]
BH2 = [(0, 2, 78), (3, 2, 81), (6, 2, 85), (8, 3, 83), (12, 2, 81), (14, 2, 79), (16, 2, 78), (19, 2, 79), (22, 2, 78), (24, 6, 73)]


def boss_high(duck):
    """Ofke: tam hizda davul, kirik ritim, cigirtkan ezgi"""
    k = Kit()
    for b in range(32):
        for s in (2, 7, 10) if b % 2 else (5, 10, 13):
            k.kick(b, s, 0.7)
        k.snare(b, 4, 0.95)
        k.snare(b, 12, 0.95)
        for s in (1, 7, 9, 15):
            k.ghost(b, s, 0.3)
        for s in range(16):
            k.hat(b, s, 0.32 if s % 4 == 2 else 0.16, 0, -0.25)
        for s in (2, 6, 10, 14):
            k.hat(b, s, 0.22, 0.6, 0.25)
        for s in (0, 4, 8, 12):
            k.ride(b, s, 0.4)
        if b % 8 == 7:
            fill(k, b)
    d2 = duck * k.duck(5, 4)
    ld, ar = Bus(), Bus()
    for b0 in range(0, 32, 2):
        ph = BH if b0 % 8 != 6 else BH2
        if b0 % 16 >= 8 and b0 % 4 == 0:
            continue
        for st, ln, m in ph:
            d = ln * S16
            ld.put(one(('bl', m, ln), lambda: np.tanh(supersaw(hz(m - 12), d + 0.05, 1.0, dec=3.0) * 2.2) * 0.5 + np.tanh(supersaw(hz(m), d + 0.05, 0.9, dec=4.0) * 1.8) * 0.3, 2), at(b0, st), 0.4)
            ld.put(one(('bv', m, ln), lambda: chop(hz(m - 12), d, 'ah'), 2), at(b0, st), 0.36)
    for b in range(32):
        tr = BT[BC[b % 16]]
        for s in range(16):
            m = tr[(s * 2) % 3] + 24
            ar.put(one(('ba', m), lambda: supersaw(hz(m), 0.13, 0.5, dec=26), 2), at(b, s), 0.1, 0.8 * np.sin(s * 1.9))
    x = ld.x + ar.x
    x = x + delay(x, 3, 0.36, 0.42) * 0.3
    x = x + verb(x, 1.5, 7000, 320) * 0.24
    return k.out(0.18, 0.75) * 0.72 + around(lambda c: hp(c, 240, 2), x) * (0.35 + 0.65 * d2)


# ---------- menu: ayni ezgi, yari hizda ----------
def menu():
    k = Kit()
    prog = ['Fm', 'Db', 'Ab', 'Eb', 'Fm', 'Db', 'Bbm', 'C'] * 2
    ev = []
    pd, pl, ld = Bus(), Bus(), Bus()
    for b2, ch in enumerate(prog):
        b = b2 * 2
        beat = b >= 8
        if beat:
            k.kick(b, 0, 0.8)
            k.kick(b + 1, 6 if b2 % 2 else 4, 0.6)
            k.snare(b + 1, 0, 0.55, 0.92, 1.8)
            for s in range(0, 32, 4):
                k.hat(b, s, 0.2 if s % 8 == 4 else 0.12)
            if b2 % 4 == 3:
                for s in (24, 25.33, 26.67, 28, 30):
                    k.hat(b, s, 0.16)
        ev.append((b, 0, 30, low(ch), 0.5))
        for m in FM[ch][1:]:
            d = 32 * S16 * 1.1
            pd.put(strings(hz(m + 12), d, 0.7, 0.9, 0.55, 7), at(b, -1), 0.17)
            pd.put(choir(hz(m + 12), d, 'oo', 0.7, 0.9, 9), at(b, -1), 0.13)
        t = FM[ch][1:]
        for j, q in enumerate([t[0], t[2], t[1] + 12, t[2], t[0] + 12, t[2], t[1] + 12, t[2]]):
            pl.put(one(('mp', q), lambda: koto(hz(q + 12), 2.2), 2), at(b, j * 4), 0.24 if j else 0.32, 0.5 * np.sin(j * 1.7))
    # Cengel, iki kat yavas; ikinci yarida koro da katilir
    for b0, ph in ((0, HOOK), (4, HOOKC), (8, HOOK), (12, HOOK2), (16, HOOK), (20, HOOKC), (24, HOOK), (28, HOOK2)):
        for st, ln, m in ph:
            i = at(b0, st * 2)
            d = ln * 2 * S16
            ld.put(one(('mg', m), lambda: glass(hz(m + 12), 2.8), 2), i, 0.24, 0.2)
            if b0 >= 8:
                ld.put(one(('mc', m, ln), lambda: choir(hz(m), d + 0.25, 'ah', 0.05, 0.25, 9, 0.8), 2), i, 0.2, -0.1)
            if b0 >= 16:
                ld.put(one(('ms', m, ln), lambda: strings(hz(m + 12), d + 0.2, 0.05, 0.2, 0.9, 6, 9), 2), i, 0.13, 0.3)
    f, g, a = notes(ev, 0.05)
    duck = k.duck(6, 3, 0.16)
    s = sub(f, g, 1.6)
    t = np.arange(N) / SR
    r = reese(f * 2, g, 200 + 420 * (0.5 + 0.5 * np.sin(2 * np.pi * t / (8 * BAR * S16))), 0.15, 1.4, 0.9, 31, dirt=0.18)
    wet = pl.x + ld.x
    e = delay(wet, 6, 0.45, 0.35)
    y = wet + e * 0.42 + pd.x
    y = y + verb(y, 3.2, 6200, 240) * 0.5
    return np.stack([s, s]) * 0.34 * duck + r * 0.1 * duck + around(lambda c: hp(c, 170), y) * (0.5 + 0.5 * duck) + k.out(0.5, 0.3) * 0.55


# ---------- cikis ----------
def lufs(path):
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = o[o.rindex('Summary:'):]
    g = lambda k: float(tail.split(k)[1].split()[0])
    return g('I:'), g('Peak:')


def write(path, x):
    d = (np.clip(x, -1, 1).T * 32767).astype('<i2')
    with wave.open(path, 'wb') as f:
        f.setnchannels(x.shape[0])
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes(np.ascontiguousarray(d).tobytes())


def limit(x, ceil):
    a = np.ascontiguousarray(x[0].astype(F))
    b = np.ascontiguousarray(x[1].astype(F))
    g = np.zeros(N, F)
    C.limiter(ptr(a), ptr(b), N, cf(ceil), cf(0.09), int(0.0025 * SR), cf(SR), ptr(g))
    return g.astype(np.float64)


def finish(stems, out, target=-14.0, ref=None):
    """Katmanlar birlikte hedef gurluge getirilir; sinirlayicinin egrisi hepsine ayni uygulanir"""
    names = ref or list(stems)
    tot = sum(stems[k] for k in names)
    tot = np.stack([around(lambda c: hp(c, 30, 2), tot[i]) for i in range(2)])
    tmp = os.path.join(out, '_t.wav')
    k = 0.5 / np.percentile(np.abs(tot), 99.5)
    for _ in range(4):
        g = limit(tot * k, 0.78)
        write(tmp, tot * k * g)
        i, _p = lufs(tmp)
        k *= 10 ** ((target - i) / 20)
    g = limit(tot * k, 0.78)
    for n_, x in stems.items():
        y = np.stack([around(lambda c: hp(c, 30, 2), x[i]) for i in range(2)]) * k * g
        # Sonuna bas kismi eklenir: calarken dongu noktasi kodlayici boslugundan etkilenmez
        write(os.path.join(out, n_ + '.wav'), np.concatenate([y, y[:, : int(1.2 * SR)]], axis=1))
    write(tmp, tot * k * g)
    print(names, 'LUFS %.1f tepe %.1f' % lufs(tmp), 'dongu', N / SR)
    os.remove(tmp)


if __name__ == '__main__':
    out = sys.argv[1]
    want = sys.argv[2].split(',') if len(sys.argv) > 2 else ['run', 'boss', 'menu']
    os.makedirs(out, exist_ok=True)
    if 'run' in want:
        kit = run_kit()
        duck = kit.duck()
        st = {'run_drum': kit.out(), 'run_bass': run_bass(duck)}
        for q in ('keep', 'garden', 'sky'):
            st['hook_' + q] = hook(q, duck) * 0.72
        finish(st, out, ref=['run_drum', 'run_bass', 'hook_keep'])
    if 'boss' in want:
        kit = boss_kit()
        lo, duck = boss_low(kit)
        finish({'boss_low': kit.out(0.35, 0.4) + lo, 'boss_high': boss_high(duck) * 0.9}, out)
    if 'menu' in want:
        finish({'menu': menu()}, out, -16)
