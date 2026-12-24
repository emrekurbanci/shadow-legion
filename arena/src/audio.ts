import type { EventBuf } from '../../src/systems/Events';
import { ULT } from './config';
import { EV } from './sim/events';

/** Tüm sesler ve müzik WebAudio ile kodla üretilir; ses dosyası yok. İlk dokunuşla açılır. */
type Mood = 'off' | 'menu' | 'run' | 'boss';

let ctx: AudioContext | null = null;
let fxBus: GainNode;
let musBus: GainNode;
let noiseBuf: AudioBuffer;
let fxOn = true;
let musOn = true;
let mood: Mood = 'off';
const FX_VOL = 0.6;
const MUS_VOL = 0.34;

function tone(
  type: OscillatorType,
  f0: number,
  f1: number,
  dur: number,
  vol: number,
  at = 0,
  bus?: AudioNode,
): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus ?? fxBus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(
  dur: number,
  vol: number,
  f0: number,
  f1: number,
  type: BiquadFilterType = 'lowpass',
  at = 0,
  bus?: AudioNode,
  q = 1,
): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f)
    .connect(g)
    .connect(bus ?? fxBus);
  s.start(t, Math.random() * 0.6);
  s.stop(t + dur + 0.02);
}

/** Yavaş açılan, koro gibi yumuşak ses. */
function pad(f: number, dur: number, vol: number, at = 0, cut = 700): void {
  const c = ctx!;
  const t = c.currentTime + at;
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cut;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(musBus);
  for (const d of [-5, 5]) {
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = d;
    o.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

/** Savaş borusu. */
function horn(f: number, dur: number, vol: number, at = 0): void {
  tone('sawtooth', f, f * 1.01, dur, vol, at);
  tone('square', f / 2, f / 2, dur, vol * 0.5, at);
  tone('sawtooth', f * 1.5, f * 1.5, dur * 0.9, vol * 0.35, at + 0.03);
}

const vary = (f: number, k = 0.08): number => f * (1 - k + Math.random() * k * 2);
let gemStep = 0;
let gemAt = 0;
let side = 0;

/** [en az aralık (sn), çal] — kalabalıkta kulak tırmalamasın */
const FX = {
  slash: [
    0.05,
    () => {
      // Savuruşlar sırayla ince-kalın: kılıç gidip gelir
      side ^= 1;
      noise(0.13, 0.26, side ? 1500 : 1100, side ? 6200 : 4600, 'bandpass', 0, undefined, 1.3);
      tone('triangle', vary(side ? 1050 : 820), 260, 0.08, 0.05);
    },
  ],
  finish: [
    0.1,
    () => {
      noise(0.34, 0.34, 700, 6800, 'bandpass', 0, undefined, 0.9);
      tone('sine', 190, 60, 0.3, 0.26);
      tone('sawtooth', 330, 990, 0.24, 0.06);
      tone('sine', 1320, 1980, 0.32, 0.05, 0.05);
    },
  ],
  hit: [0.045, () => noise(0.06, 0.13, vary(2400), 480)],
  crit: [
    0.06,
    () => {
      noise(0.08, 0.18, 3600, 700);
      tone('triangle', vary(1500), 820, 0.12, 0.11);
    },
  ],
  kill: [
    0.055,
    () => {
      noise(0.13, 0.18, vary(1000), 130);
      tone('sine', vary(180), 48, 0.11, 0.15);
    },
  ],
  big: [
    0.12,
    () => {
      noise(0.42, 0.34, 1600, 90);
      tone('sawtooth', 150, 36, 0.42, 0.2);
      tone('sine', 90, 34, 0.4, 0.3);
    },
  ],
  hurt: [
    0.15,
    () => {
      tone('square', 210, 74, 0.2, 0.18);
      noise(0.16, 0.26, 1300, 180);
    },
  ],
  dash: [
    0.1,
    () => {
      noise(0.2, 0.3, 380, 4200, 'bandpass', 0, undefined, 0.8);
      tone('sine', 280, 920, 0.16, 0.1);
    },
  ],
  wave: [
    0.12,
    () => {
      noise(0.36, 0.2, 900, 3600, 'bandpass', 0, undefined, 2);
      tone('sine', 520, 1180, 0.32, 0.1);
      tone('triangle', 780, 1560, 0.26, 0.05, 0.03);
    },
  ],
  bolt: [
    0.09,
    () => {
      noise(0.1, 0.3, 7600, 1500, 'highpass');
      noise(0.46, 0.28, 1000, 60, 'lowpass', 0.02);
      tone('sawtooth', vary(980), 70, 0.13, 0.07);
    },
  ],
  gem: [
    0.04,
    () => {
      const now = ctx!.currentTime;
      gemStep = now - gemAt < 0.45 ? Math.min(gemStep + 1, 16) : 0;
      gemAt = now;
      const f = 587 * Math.pow(2, [0, 3, 5, 7, 10][gemStep % 5] / 12 + Math.floor(gemStep / 5) * 0.5);
      tone('sine', f, f * 1.01, 0.09, 0.07);
      tone('triangle', f * 2, f * 2, 0.05, 0.02);
    },
  ],
  heal: [0.1, () => [440, 554, 659, 880].forEach((f, i) => tone('sine', f, f, 0.22, 0.11, i * 0.05))],
  coin: [
    0.05,
    () => {
      tone('square', 1047, 1047, 0.06, 0.05);
      tone('square', 1568, 1568, 0.18, 0.05, 0.055);
    },
  ],
  chest: [
    0.3,
    () => [294, 440, 587, 698, 880, 1175].forEach((f, i) => tone('triangle', f, f, 0.4, 0.15, i * 0.07)),
  ],
  level: [
    0.2,
    () => [294, 349, 440, 587, 880].forEach((f, i) => tone('triangle', f, f, 0.3, 0.16, i * 0.055)),
  ],
  combo: [
    0.3,
    () => {
      noise(0.5, 0.3, 500, 7000, 'bandpass', 0, undefined, 0.7);
      [147, 220, 294].forEach((f) => tone('sawtooth', f, f * 2, 0.4, 0.09));
      tone('sine', 110, 36, 0.45, 0.32);
    },
  ],
  torch: [
    0.08,
    () => {
      noise(0.09, 0.26, 5200, 1700, 'highpass');
      noise(0.3, 0.2, 800, 120, 'lowpass', 0.03);
      [1900, 2600, 2200].forEach((f, i) => tone('sine', vary(f), f * 0.9, 0.09, 0.04, 0.02 + i * 0.03));
    },
  ],
  shoot: [0.1, () => noise(0.24, 0.15, 500, 1900, 'bandpass', 0, undefined, 1.4)],
  wind: [
    0.25,
    () => {
      tone('sawtooth', 62, 120, 0.6, 0.15);
      noise(0.55, 0.12, 160, 700);
    },
  ],
  leap: [0.12, () => noise(0.22, 0.18, 700, 2400, 'bandpass')],
  boom: [
    0.07,
    () => {
      noise(0.42, 0.36, 1400, 55);
      tone('sine', 130, 32, 0.36, 0.32);
    },
  ],
  slam: [
    0.2,
    () => {
      noise(0.7, 0.46, 900, 40);
      tone('sine', 96, 26, 0.7, 0.46);
      tone('sawtooth', 70, 30, 0.5, 0.14);
    },
  ],
  rush: [1, () => [147, 147, 220].forEach((f, i) => horn(f, i === 2 ? 0.95 : 0.24, 0.1, i * 0.27))],
  boss: [
    1.5,
    () => {
      horn(73, 1.6, 0.17);
      horn(110, 1.4, 0.1, 0.35);
      tone('sine', 60, 28, 1.2, 0.42);
      noise(1.6, 0.22, 300, 60);
    },
  ],
  champion: [1, () => [294, 370, 440, 587, 740, 880].forEach((f, i) => horn(f, 0.7, 0.085, i * 0.14))],
  revive: [
    0.5,
    () => {
      [220, 330, 440, 660, 880].forEach((f, i) => tone('sine', f, f * 1.01, 0.8, 0.13, i * 0.07));
      noise(0.7, 0.22, 300, 6000, 'bandpass');
    },
  ],
  death: [
    1,
    () => [294, 277, 220, 175, 147].forEach((f, i) => tone('triangle', f, f * 0.97, 0.6, 0.2, i * 0.18)),
  ],
  wall: [
    0.2,
    () => {
      noise(0.5, 0.42, 700, 50);
      tone('sine', 80, 30, 0.45, 0.4);
    },
  ],
  ultReady: [
    1,
    () => {
      [587, 880, 1175, 1760].forEach((f, i) => tone('sine', f, f * 1.005, 0.7 - i * 0.08, 0.09, i * 0.06));
      noise(0.5, 0.08, 2000, 9000, 'bandpass', 0.02, undefined, 2);
    },
  ],
  ult: [
    1,
    () => {
      // Kalp atışı, uğultu, gözün açılışı; sonra art arda kesikler
      tone('sine', 70, 34, 0.5, 0.55);
      tone('sine', 66, 32, 0.4, 0.4, 0.2);
      noise(0.9, 0.16, 200, 5200, 'bandpass', 0, undefined, 0.8);
      for (const f of [147, 220, 294, 349]) tone('sawtooth', f, f * 1.5, 0.95, 0.03);
      tone('sine', 1760, 2349, 0.6, 0.12, 0.4);
      tone('triangle', 3520, 3480, 0.5, 0.05, 0.4);
      for (let i = 0; i < ULT.cuts; i++) {
        const at = ULT.cutIn + (i * (ULT.hit - ULT.cutIn - 0.32)) / ULT.cuts;
        noise(0.09, 0.24, i % 2 ? 2600 : 3800, 9000, 'bandpass', at, undefined, 1.2);
        tone('triangle', vary(i % 2 ? 1500 : 2100), 700, 0.06, 0.06, at);
      }
      // Kılıç kınına girer, bir an sessizlik
      tone('sine', 2637, 2637, 0.3, 0.07, ULT.hit - 0.26);
    },
  ],
  ultHit: [
    0.5,
    () => {
      noise(1.3, 0.55, 2600, 40);
      noise(0.5, 0.3, 9000, 2500, 'highpass');
      tone('sine', 140, 24, 1.2, 0.6);
      tone('sawtooth', 98, 30, 0.8, 0.16);
      for (const f of [294, 440, 587, 880]) tone('triangle', f, f, 1.3, 0.07, 0.05);
      for (let i = 0; i < 7; i++) tone('sine', vary(2600, 0.3), 1800, 0.12, 0.035, 0.08 + i * 0.05);
    },
  ],
  // ---- ara sahneler ----
  sMoon: [
    1,
    () => {
      for (const f of [73.4, 110, 146.8, 174.6]) pad(f, 6.4, 0.12, 0, 520);
      noise(5.4, 0.07, 220, 520, 'bandpass', 0, undefined, 0.7);
      tone('sine', 55, 41, 2.6, 0.3, 0.2);
    },
  ],
  sBell: [
    0.5,
    () => {
      for (const [f, v] of [
        [220, 0.2],
        [441, 0.1],
        [607, 0.06],
        [908, 0.04],
      ])
        tone('sine', f, f * 0.998, 3.2, v);
    },
  ],
  sHorde: [
    1,
    () => {
      for (const at of [0, 0.28, 1.1, 1.38, 2.2, 2.48]) tone('sine', 62, 34, 0.32, 0.5, at);
      noise(3, 0.12, 120, 1400, 'bandpass', 0, undefined, 1.6);
      for (const f of [73.4, 77.8]) pad(f, 4.4, 0.13, 0, 380);
    },
  ],
  sThunder: [
    0.5,
    () => {
      noise(0.16, 0.5, 9000, 2000, 'highpass');
      noise(1.7, 0.6, 1600, 40, 'lowpass', 0.03);
      tone('sawtooth', 120, 34, 1.2, 0.18);
      tone('sine', 70, 24, 1.5, 0.5);
    },
  ],
  sKing: [
    1,
    () => {
      for (const f of [73.4, 87.3, 110, 146.8]) pad(f, 5, 0.12, 0, 600);
      [147, 175, 220].forEach((f, i) => horn(f / 2, 1.7, 0.05, i * 0.5));
    },
  ],
  sBraam: [
    0.5,
    () => {
      for (const f of [36.7, 55, 73.4, 110]) tone('sawtooth', f * 1.03, f, 1.9, 0.13);
      tone('square', 36.7, 36.2, 1.7, 0.09);
      noise(1.2, 0.3, 500, 50);
      tone('sine', 60, 24, 1.5, 0.5);
    },
  ],
  sUla: [
    1,
    () => {
      for (const f of [146.8, 220, 293.7]) pad(f, 6.4, 0.085, 0, 900);
      [587, 880, 698, 1047, 880, 1175].forEach((f, i) => {
        tone('sine', f, f, 1.5, 0.075, 0.5 + i * 0.46);
        tone('sine', f * 2, f * 2, 0.8, 0.02, 0.5 + i * 0.46);
      });
    },
  ],
  sRune: [
    0.5,
    () => {
      noise(1.1, 0.2, 300, 7000, 'bandpass', 0, undefined, 0.8);
      tone('sine', 82, 36, 1.1, 0.5);
      [294, 440, 587, 740, 880, 1175].forEach((f, i) => tone('triangle', f, f, 1.7, 0.09, i * 0.05));
      for (const f of [146.8, 185, 220, 293.7]) pad(f, 3, 0.11, 0, 1500);
    },
  ],
  sEyes: [
    0.4,
    () => {
      tone('sine', 1760, 2349, 0.7, 0.13);
      tone('triangle', 3520, 3480, 0.6, 0.05);
      noise(0.5, 0.18, 1800, 9000, 'bandpass', 0, undefined, 1.4);
      tone('sine', 74, 30, 0.7, 0.45);
    },
  ],
  sGrip: [
    0.3,
    () => {
      noise(0.07, 0.4, 5200, 1500, 'highpass');
      [1240, 1860, 2790].forEach((f, i) => tone('triangle', f, f * 0.985, 0.6 - i * 0.12, 0.08));
      tone('sine', 120, 44, 0.3, 0.4);
    },
  ],
  sDraw: [
    0.4,
    () => {
      // Kınından çıkan çelik
      noise(0.75, 0.42, 2200, 9500, 'bandpass', 0, undefined, 3);
      [2093, 3136, 4186].forEach((f, i) => tone('sine', f, f * 1.01, 1.6 - i * 0.3, 0.06, 0.05));
      tone('sine', 110, 30, 0.8, 0.5);
    },
  ],
  sTitle: [
    0.5,
    () => {
      noise(1.6, 0.5, 2400, 40);
      tone('sine', 98, 24, 1.6, 0.6);
      for (const f of [146.8, 220, 293.7, 349.2, 440]) pad(f, 4.2, 0.13, 0, 1700);
      [147, 220, 294].forEach((f) => horn(f, 1.5, 0.05));
    },
  ],
  sClang: [
    0.2,
    () => {
      [830, 1245, 1990, 2790].forEach((f, i) => tone('triangle', f, f * 0.99, 1.5 - i * 0.25, 0.11));
      noise(0.5, 0.45, 3000, 60);
      tone('sine', 90, 30, 0.7, 0.5);
    },
  ],
  sClink: [
    0.2,
    () => [1245, 1990, 3100].forEach((f, i) => tone('triangle', f, f * 0.99, 0.7 - i * 0.12, 0.06)),
  ],
  sDawn: [
    1,
    () => {
      for (const f of [146.8, 220, 277.2, 370, 440]) pad(f, 6.4, 0.1, 0, 1500);
      [294, 370, 440, 587, 740, 880, 1109, 1175].forEach((f, i) => {
        tone('sine', f, f, 1.7, 0.09, 0.3 + i * 0.34);
        tone('triangle', f * 2, f * 2, 0.9, 0.018, 0.3 + i * 0.34);
      });
    },
  ],
  click: [0.03, () => tone('triangle', 440, 660, 0.05, 0.12)],
  buy: [0.1, () => [392, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.24, 0.13, i * 0.05))],
} satisfies Record<string, [number, () => void]>;
export type Sfx = keyof typeof FX;

const lastAt = new Map<string, number>();
export function play(name: Sfx): void {
  if (!ctx || !fxOn || ctx.state !== 'running') return;
  const [gap, fn] = FX[name];
  const now = ctx.currentTime;
  if (now - (lastAt.get(name) ?? -9) < gap) return;
  lastAt.set(name, now);
  fn();
}

const MAP: Partial<Record<number, Sfx>> = {
  [EV.SLASH]: 'slash',
  [EV.FINISH]: 'finish',
  [EV.HIT]: 'hit',
  [EV.CRIT]: 'crit',
  [EV.KILL]: 'kill',
  [EV.KILL_BIG]: 'big',
  [EV.HURT]: 'hurt',
  [EV.DASH]: 'dash',
  [EV.WAVE]: 'wave',
  [EV.BOLT]: 'bolt',
  [EV.GEM]: 'gem',
  [EV.HEAL]: 'heal',
  [EV.COIN]: 'coin',
  [EV.CHEST]: 'chest',
  [EV.LEVEL]: 'level',
  [EV.COMBO]: 'combo',
  [EV.TORCH]: 'torch',
  [EV.SHOOT]: 'shoot',
  [EV.WIND]: 'wind',
  [EV.LEAP]: 'leap',
  [EV.BOOM]: 'boom',
  [EV.SLAM]: 'slam',
  [EV.RUSH]: 'rush',
  [EV.ELITE]: 'rush',
  [EV.BOSS]: 'boss',
  [EV.CHAMPION]: 'champion',
  [EV.REVIVE]: 'revive',
  [EV.DEATH]: 'death',
  [EV.WALL]: 'wall',
  [EV.ULT]: 'ult',
  [EV.ULT_HIT]: 'ultHit',
  [EV.ULT_READY]: 'ultReady',
};

export function playEvents(ev: EventBuf): void {
  if (!ctx || !fxOn) return;
  for (let i = 0; i < ev.count; i++) {
    const s = MAP[ev.kind[i]];
    if (s) play(s);
  }
}

// ---------- Müzik: re minör, savaş davulları ----------
const hz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
/** Dm – Bb – Gm – A: kök, akor sesleri */
const BARS = [
  [38, 57, 62, 65],
  [34, 58, 62, 65],
  [31, 55, 58, 62],
  [33, 57, 61, 64],
];
const BPM: Record<Mood, number> = { off: 0, menu: 72, run: 116, boss: 138 };
let step = 0;
let nextAt = 0;

function beat(when: number): void {
  const d = when - ctx!.currentTime;
  const bar = Math.floor(step / 16) % 4;
  const s = step % 16;
  const [root, a, b, c] = BARS[bar];
  const len = 60 / BPM[mood] / 4;
  const m = musBus;
  if (mood === 'menu') {
    if (s === 0) for (const n of [root + 12, a, b]) pad(hz(n), len * 17, 0.055, d, 620);
    if (s % 4 === 0) {
      const n = [c + 12, b + 12, a + 12, b + 12][(s / 4 + bar) % 4];
      tone('sine', hz(n), hz(n), len * 7, 0.1, d, m);
      tone('sine', hz(n) * 2, hz(n) * 2, len * 4, 0.025, d, m);
    }
    if (s === 0 || s === 10) tone('sine', 82, 38, 0.5, 0.34, d, m);
    return;
  }
  const boss = mood === 'boss';
  if (s === 0) for (const n of [a, b]) pad(hz(n), len * 16, boss ? 0.055 : 0.042, d, boss ? 1300 : 850);
  // Bas: dörtnala
  if (boss ? s % 2 === 0 || s % 8 === 3 : [0, 3, 4, 6, 8, 11, 12, 14].includes(s))
    tone('sawtooth', hz(root + (s === 14 ? 12 : 0)), hz(root), len * 1.5, 0.12, d, m);
  // Savaş davulu
  if (s === 0 || s === 8 || (boss && s % 4 === 0)) tone('sine', 128, 38, 0.2, 0.46, d, m);
  if ([3, 6, 11, 14].includes(s)) tone('sine', 168, 82, 0.14, 0.2, d, m);
  if (s === 4 || s === 12) noise(0.17, 0.2, 2600, 700, 'bandpass', d, m);
  if (s % 2 === 1 || boss) noise(0.035, 0.032, 9000, 7000, 'highpass', d, m);
  // Ezgi: seyrek, dört ölçüde bir değişir
  const lead = [
    [c, 0, 0, b, 0, 0, c, 0, a + 12, 0, 0, 0, c, 0, b, 0],
    [b, 0, 0, 0, c, 0, 0, 0, b, 0, a, 0, 0, 0, 0, 0],
  ][Math.floor(step / 64) % 2][s];
  if (lead && (boss || Math.floor(step / 128) % 2 === 1)) {
    tone('square', hz(lead + 12), hz(lead + 12), len * 2.4, 0.03, d, m);
    tone('triangle', hz(lead + 12), hz(lead + 12), len * 3, 0.05, d, m);
  }
}

function tick(): void {
  if (!ctx || ctx.state !== 'running' || mood === 'off' || !musOn) return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.3) {
    beat(nextAt);
    nextAt += 60 / BPM[mood] / 4;
    step++;
  }
}

export function setMood(m: Mood): void {
  if (m === mood) return;
  mood = m;
  step = 0;
}

export function setAudio(fx: boolean, music: boolean): void {
  fxOn = fx;
  musOn = music;
  if (ctx) musBus.gain.setTargetAtTime(music ? MUS_VOL : 0, ctx.currentTime, 0.05);
}

function unlock(): void {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return; // ses desteklenmiyor: oyun sessiz sürer
    }
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    fxBus = ctx.createGain();
    fxBus.gain.value = FX_VOL;
    fxBus.connect(comp);
    musBus = ctx.createGain();
    musBus.gain.value = musOn ? MUS_VOL : 0;
    musBus.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 80);
  }
  if (ctx.state !== 'running' && !document.hidden) void ctx.resume();
}

export function initAudio(fx: boolean, music: boolean): void {
  setAudio(fx, music);
  for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else void ctx.resume();
  });
}
