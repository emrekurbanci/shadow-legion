import { EV, type EventBuf } from './systems/Events';

/**
 * Tüm ses ve müzik WebAudio ile kodla üretilir; ses dosyası yoktur.
 * Tarayıcı kuralı gereği ilk dokunuş/tuşla başlar.
 */
type Mood = 'off' | 'menu' | 'run' | 'boss';
export type Sfx = keyof typeof SFX;

let ctx: AudioContext | null = null;
let sfxBus: GainNode;
let musBus: GainNode;
let noiseBuf: AudioBuffer;
let sfxOn = true;
let musicOn = true;
let mood: Mood = 'off';
const MUSIC_VOL = 0.32;
const SFX_VOL = 0.55;

function tone(
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  delay = 0,
  bus?: AudioNode,
): void {
  const c = ctx!;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(bus ?? sfxBus);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(
  dur: number,
  vol: number,
  f0: number,
  f1: number,
  delay = 0,
  type: BiquadFilterType = 'lowpass',
  bus?: AudioNode,
): void {
  const c = ctx!;
  const t0 = c.currentTime + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f)
    .connect(g)
    .connect(bus ?? sfxBus);
  s.start(t0, Math.random() * 0.5);
  s.stop(t0 + dur + 0.02);
}

const vary = (f: number, k = 0.08): number => f * (1 - k + Math.random() * k * 2);
let gemStep = 0;
let gemAt = 0;

/** [aynı sesin en az aralığı (sn), çalan fonksiyon] — kalabalıkta kulak tırmalamasın */
const SFX = {
  hit: [0.06, () => noise(0.05, 0.12, vary(2600), 700)],
  kill: [
    0.07,
    () => {
      tone('square', vary(210), 60, 0.09, 0.07);
      noise(0.08, 0.13, 1500, 250);
    },
  ],
  elite: [
    0.15,
    () => {
      tone('sawtooth', 170, 40, 0.4, 0.22);
      noise(0.35, 0.3, 1800, 120);
    },
  ],
  rise: [
    0.12,
    () => {
      tone('sine', vary(190), 520, 0.28, 0.13);
      noise(0.26, 0.06, 400, 2400, 0, 'bandpass');
    },
  ],
  soul: [0.12, () => tone('triangle', vary(620), 240, 0.3, 0.1)],
  gem: [
    0.045,
    () => {
      // Art arda toplandıkça tizleşen dizi
      const now = ctx!.currentTime;
      gemStep = now - gemAt < 0.5 ? Math.min(gemStep + 1, 14) : 0;
      gemAt = now;
      const f = 620 * Math.pow(2, [0, 2, 4, 7, 9][gemStep % 5] / 12 + Math.floor(gemStep / 5) * 0.5);
      tone('sine', f, f * 1.02, 0.08, 0.075);
    },
  ],
  heal: [0.1, () => [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.2, 0.12, i * 0.06))],
  level: [
    0.2,
    () => [392, 523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.26, 0.17, i * 0.06)),
  ],
  throw: [0.09, () => noise(0.07, 0.05, 1800, 5200, 0, 'bandpass')],
  bolt: [
    0.09,
    () => {
      noise(0.12, 0.3, 7000, 1200, 0, 'highpass');
      noise(0.4, 0.26, 900, 70, 0.02);
      tone('sawtooth', vary(900), 70, 0.14, 0.08);
    },
  ],
  boom: [
    0.08,
    () => {
      noise(0.4, 0.36, 1300, 60);
      tone('sine', 130, 34, 0.35, 0.32);
    },
  ],
  nova: [
    0.2,
    () => {
      tone('sine', 260, 1040, 0.4, 0.13);
      noise(0.4, 0.1, 700, 5000, 0, 'bandpass');
    },
  ],
  hurt: [
    0.15,
    () => {
      tone('square', 190, 70, 0.18, 0.2);
      noise(0.14, 0.24, 1000, 200);
    },
  ],
  bossIn: [
    1,
    () => {
      tone('sawtooth', 58, 41, 1.8, 0.34);
      tone('sawtooth', 61, 43, 1.8, 0.28);
      noise(1.6, 0.22, 300, 60);
    },
  ],
  charge: [0.4, () => tone('sawtooth', 70, 240, 0.75, 0.16)],
  floor: [0.1, () => [523, 698].forEach((f, i) => tone('triangle', f, f, 0.16, 0.12, i * 0.07))],
  bomb: [0.3, () => tone('sine', 1250, 260, 0.9, 0.12)],
  blink: [
    0.2,
    () => {
      tone('sine', 180, 900, 0.22, 0.12);
      tone('sine', 900, 240, 0.3, 0.1, 0.16);
    },
  ],
  legion: [0.5, () => [220, 277, 330, 440].forEach((f, i) => tone('sawtooth', f, f, 0.5, 0.08, i * 0.07))],
  victory: [
    1,
    () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.7, 0.2, i * 0.13)),
  ],
  death: [
    1,
    () => [330, 294, 247, 196, 147].forEach((f, i) => tone('triangle', f, f * 0.98, 0.55, 0.2, i * 0.17)),
  ],
  click: [0.03, () => tone('triangle', 520, 700, 0.05, 0.13)],
  coin: [
    0.05,
    () => {
      tone('square', 988, 988, 0.07, 0.07);
      tone('square', 1319, 1319, 0.22, 0.07, 0.07);
    },
  ],
  merge: [0.1, () => [523, 784, 1047, 1568].forEach((f, i) => tone('triangle', f, f, 0.3, 0.14, i * 0.05))],
} satisfies Record<string, [number, () => void]>;

const lastAt = new Map<string, number>();

export function play(name: Sfx): void {
  if (!ctx || !sfxOn || ctx.state !== 'running') return;
  const [gap, fn] = SFX[name];
  const now = ctx.currentTime;
  if (now - (lastAt.get(name) ?? -9) < gap) return;
  lastAt.set(name, now);
  fn();
}

const EV_SFX: Partial<Record<number, Sfx>> = {
  [EV.HIT]: 'hit',
  [EV.HIT_ELITE]: 'hit',
  [EV.KILL]: 'kill',
  [EV.KILL_ELITE]: 'elite',
  [EV.PLAYER_HIT]: 'hurt',
  [EV.RESURRECT]: 'rise',
  [EV.SHADOW_DEATH]: 'soul',
  [EV.GEM]: 'gem',
  [EV.LEVELUP]: 'level',
  [EV.LEGION]: 'legion',
  [EV.NOVA]: 'nova',
  [EV.EXPLODE]: 'boom',
  [EV.SHOOT]: 'throw',
  [EV.HEAL]: 'heal',
  [EV.DEATH]: 'death',
  [EV.BOSS_SPAWN]: 'bossIn',
  [EV.BOSS_CHARGE]: 'charge',
  [EV.VICTORY]: 'victory',
  [EV.LIGHTNING]: 'bolt',
  [EV.FLOOR]: 'floor',
  [EV.BOMB]: 'bomb',
  [EV.BLINK]: 'blink',
};

/** Simülasyonun bu karedeki olaylarını seslendirir. */
export function playEvents(ev: EventBuf): void {
  if (!ctx || !sfxOn) return;
  for (let i = 0; i < ev.count; i++) {
    const s = EV_SFX[ev.kind[i]];
    if (s) play(s);
  }
}

// ---------- Müzik ----------
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
/** La minör: Am – F – Dm – E (kök, üçlü, beşli) */
const CHORDS = [
  [45, 60, 64],
  [41, 57, 60],
  [38, 57, 62],
  [40, 56, 59],
];
const BPM: Record<Mood, number> = { off: 0, menu: 76, run: 108, boss: 132 };
let step = 0;
let nextAt = 0;

function musicStep(when: number): void {
  const d = when - ctx!.currentTime;
  const bar = Math.floor(step / 16) % 4;
  const s = step % 16;
  const [root, third, fifth] = CHORDS[bar];
  const len = 60 / BPM[mood] / 4;
  if (s === 0)
    for (const n of [root + 12, third, fifth]) tone('triangle', hz(n), hz(n), len * 16, 0.07, d, musBus);
  if (mood === 'menu') {
    if (s % 4 === 0) {
      const n = [root + 24, third + 12, fifth + 12, third + 12][s / 4];
      tone('sine', hz(n), hz(n), len * 6, 0.12, d, musBus);
    }
    if (s === 0) tone('sine', hz(root), hz(root), len * 14, 0.24, d, musBus);
    return;
  }
  const boss = mood === 'boss';
  if (boss ? s % 2 === 0 : s % 4 === 0 || s === 6 || s === 14) {
    tone('sawtooth', hz(root - (boss && s % 4 === 2 ? 0 : 12) + 12), hz(root), len * 1.7, 0.1, d, musBus);
  }
  if (s % 4 === 0) tone('sine', 120, 42, 0.16, boss ? 0.4 : 0.3, d, musBus); // davul
  if (s % 8 === 4) noise(0.12, 0.12, 3000, 900, d, 'bandpass', musBus);
  if (boss || s % 2 === 0) noise(0.03, 0.035, 9000, 7000, d, 'highpass', musBus);
  const arp = [root + 24, third + 12, fifth + 12, third + 24, fifth + 12, third + 12];
  if (s % 2 === 0 || boss) {
    const n = arp[(step + bar) % arp.length];
    tone('square', hz(n), hz(n), len * 1.4, 0.028, d, musBus);
  }
}

function tick(): void {
  if (!ctx || ctx.state !== 'running' || mood === 'off' || !musicOn) return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.3) {
    musicStep(nextAt);
    nextAt += 60 / BPM[mood] / 4;
    step++;
  }
}

export function setMood(m: Mood): void {
  if (m === mood) return;
  mood = m;
  step = 0;
}

export function setAudio(sfx: boolean, music: boolean): void {
  sfxOn = sfx;
  musicOn = music;
  if (ctx) musBus.gain.setTargetAtTime(music ? MUSIC_VOL : 0, ctx.currentTime, 0.05);
}

/** Portalın sessiz ayarı ya da süren reklam: biri bile açıksa oyun susar */
const silent = { site: false, ad: false };
let master: GainNode | null = null;
export function hush(why: 'site' | 'ad', on: boolean): void {
  silent[why] = on;
  if (ctx && master) master.gain.setTargetAtTime(silent.site || silent.ad ? 0 : 1, ctx.currentTime, 0.02);
}

function unlock(): void {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return; // ses desteklenmiyor: oyun sessiz devam eder
    }
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = silent.site || silent.ad ? 0 : 1;
    comp.connect(master).connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_VOL;
    sfxBus.connect(comp);
    musBus = ctx.createGain();
    musBus.gain.value = musicOn ? MUSIC_VOL : 0;
    musBus.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 80);
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume();
}

/** Bir kez, oyun açılışında. */
export function initAudio(): void {
  if (typeof window === 'undefined') return;
  for (const e of ['pointerup', 'touchend', 'keydown']) window.addEventListener(e, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}
