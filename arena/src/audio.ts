import type { EventBuf } from '../../src/systems/Events';
import type { ArenaId } from './arenas';
import bossHigh from './assets/music/boss_high.mp3?url';
import bossLow from './assets/music/boss_low.mp3?url';
import hookGarden from './assets/music/hook_garden.mp3?url';
import hookKeep from './assets/music/hook_keep.mp3?url';
import hookSky from './assets/music/hook_sky.mp3?url';
import menuSong from './assets/music/menu.mp3?url';
import runBass from './assets/music/run_bass.mp3?url';
import runDrum from './assets/music/run_drum.mp3?url';
import { ULT } from './config';
import { EV } from './sim/events';

/** Ses efektleri WebAudio ile kodla üretilir, müzik hazır dosyadır. İlk dokunuşla açılır. */
type Mood = 'off' | 'menu' | 'run' | 'boss';

let ctx: AudioContext | null = null;
/** Her şeyin geçtiği son kapı: portal ya da reklam sustururken kapanır */
let gate: GainNode;
const mutes = new Set<string>();
let fxBus: GainNode;
let musBus: GainNode;
/** Müziğin ortak süzgeci: kart ekranında, ultide ve can azalınca boğuklaşır */
let veil: BiquadFilterNode;
let noiseBuf: AudioBuffer;
let fxOn = true;
let musOn = true;
let mood: Mood = 'off';
const FX_VOL = 0.6;
const MUS_VOL = 0.84;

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

/** Ultinin açılışı: kalp atışı, uğultu, gözün açılışı */
function omen(): void {
  tone('sine', 70, 34, 0.5, 0.55);
  tone('sine', 66, 32, 0.4, 0.4, 0.2);
  noise(0.9, 0.16, 200, 5200, 'bandpass', 0, undefined, 0.8);
  for (const f of [147, 220, 294, 349]) tone('sawtooth', f, f * 1.5, 0.95, 0.03);
  tone('sine', 1760, 2349, 0.6, 0.12, 0.4);
  tone('triangle', 3520, 3480, 0.5, 0.05, 0.4);
}
/** Art arda `n` kesik; sonunda kılıç kınına girer, bir an sessizlik. */
function cuts(n: number, pitch: number): void {
  for (let i = 0; i < n; i++) {
    const at = ULT.cutIn + (i * (ULT.hit - ULT.cutIn - 0.32)) / n;
    noise(0.09, 0.24, (i % 2 ? 2600 : 3800) * pitch, 9000, 'bandpass', at, undefined, 1.2);
    tone('triangle', vary(i % 2 ? 1500 : 2100) * pitch, 700 * pitch, 0.06, 0.06, at);
  }
  tone('sine', 2637, 2637, 0.3, 0.07, ULT.hit - 0.26);
}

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
  // Katana: ince ve kısa
  swift: [
    0.04,
    () => {
      side ^= 1;
      noise(0.09, 0.22, side ? 2700 : 2100, side ? 8800 : 7000, 'bandpass', 0, undefined, 1.8);
      tone('triangle', vary(side ? 1700 : 1400), 900, 0.06, 0.035);
    },
  ],
  // Tırpan: uzun, havayı süpürür
  scythe: [
    0.08,
    () => {
      noise(0.27, 0.3, 480, 3300, 'bandpass', 0, undefined, 1.1);
      tone('sine', 420, 170, 0.22, 0.06);
      tone('triangle', vary(980), 520, 0.14, 0.03, 0.05);
    },
  ],
  // Çekiç: ağır savruluş
  heave: [
    0.1,
    () => {
      noise(0.24, 0.32, 260, 1500, 'bandpass', 0, undefined, 0.8);
      tone('sine', 130, 72, 0.22, 0.12);
    },
  ],
  pound: [
    0.12,
    () => {
      noise(0.34, 0.36, 1100, 55);
      tone('sine', 118, 34, 0.36, 0.36);
      tone('triangle', 240, 90, 0.12, 0.1);
    },
  ],
  reap: [
    0.07,
    () => {
      noise(0.16, 0.12, 2600, 6400, 'bandpass', 0, undefined, 2);
      tone('sine', vary(760), 1520, 0.2, 0.06);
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
  tick: [0.4, () => tone('square', 880, 880, 0.07, 0.07)],
  champion: [1, () => [294, 370, 440, 587, 740, 880].forEach((f, i) => horn(f, 0.7, 0.085, i * 0.14))],
  fall: [
    0.5,
    () => {
      tone('sine', 150, 38, 0.9, 0.5);
      tone('triangle', 330, 82, 0.6, 0.16);
      noise(0.5, 0.2, 900, 120, 'lowpass');
    },
  ],
  revive: [
    0.5,
    () => {
      [220, 330, 440, 660, 880, 1320].forEach((f, i) => tone('sine', f, f * 1.01, 1.1, 0.13, i * 0.05));
      tone('sine', 120, 42, 0.8, 0.5);
      noise(0.9, 0.26, 300, 7000, 'bandpass');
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
      omen();
      cuts(ULT.cuts, 1);
    },
  ],
  // Bin Yaprak: iki kat sık, ince kesikler ve çınlayan yapraklar
  ultSwift: [
    1,
    () => {
      omen();
      cuts(22, 1.35);
      for (let i = 0; i < 9; i++) tone('sine', vary(2400, 0.4), 1900, 0.26, 0.03, ULT.cutIn + i * 0.075);
    },
  ],
  // Ruh Hasadı: giderek hızlanan üç tur, altında uğuldayan koro
  ultReap: [
    1,
    () => {
      omen();
      const len = ULT.hit - ULT.cutIn;
      [0.34, 0.56, 0.71, 0.83, 0.92].forEach((k, i) => {
        noise(
          0.34 - i * 0.04,
          0.26 + i * 0.03,
          320 + i * 90,
          3200,
          'bandpass',
          ULT.cutIn + k * len - 0.2,
          undefined,
          1.1,
        );
        tone('sine', 300 + i * 40, 130, 0.26, 0.09, ULT.cutIn + k * len - 0.14);
      });
      for (const f of [220, 261.6, 329.6]) {
        tone('triangle', f, f * 1.03, 1.25, 0.05, ULT.cutIn);
        tone('sine', f * 2, f * 2.05, 1.2, 0.03, ULT.cutIn + 0.05);
      }
    },
  ],
  // Dağ Yıkan: sıçrayış, bir an sessizlik, üstüne inen ıslık
  ultHeave: [
    1,
    () => {
      omen();
      // Güç toplar, sonra sıçrar
      noise(0.42, 0.2, 90, 420, 'lowpass', ULT.cutIn);
      tone('sawtooth', 48, 96, 0.42, 0.1, ULT.cutIn);
      noise(0.34, 0.34, 240, 3600, 'bandpass', ULT.cutIn + 0.42, undefined, 0.8);
      tone('sine', 110, 520, 0.3, 0.2, ULT.cutIn + 0.42);
      noise(0.5, 0.2, 6200, 500, 'bandpass', ULT.hit - 0.5, undefined, 1.6);
      tone('sine', 1900, 240, 0.48, 0.12, ULT.hit - 0.48);
      tone('sine', 46, 40, 0.8, 0.3, ULT.cutIn + 0.2);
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
  // Biçilen ruhlar yükselir
  ultHitReap: [
    0.5,
    () => {
      FX.ultHit[1]();
      [440, 523, 659, 880, 1047, 1319].forEach((f, i) =>
        tone('sine', f, f * 1.04, 0.6, 0.06, 0.12 + i * 0.08),
      );
      noise(0.8, 0.12, 1200, 6800, 'bandpass', 0.1, undefined, 2);
    },
  ],
  // Dağ çöker: dipten gelen gümbürtü, ardından yuvarlanan taşlar
  ultHitHeave: [
    0.5,
    () => {
      noise(1.7, 0.7, 1300, 28);
      noise(0.3, 0.34, 5200, 900, 'highpass');
      tone('sine', 104, 19, 1.7, 0.85);
      tone('sawtooth', 72, 24, 1, 0.2);
      tone('triangle', 196, 60, 0.5, 0.2);
      for (let i = 0; i < 9; i++)
        noise(0.12, 0.2 - i * 0.015, vary(700, 0.4), 120, 'lowpass', 0.22 + i * 0.085 + Math.random() * 0.04);
    },
  ],
  // ---- yeni canavarlar, ruhlar, evrimler ----
  block: [
    0.08,
    () => {
      tone('square', vary(1850), 1500, 0.07, 0.05);
      tone('triangle', vary(2700), 2300, 0.16, 0.06);
      noise(0.05, 0.16, 5200, 2600, 'highpass');
    },
  ],
  cleave: [
    0.09,
    () => {
      noise(0.26, 0.34, 1200, 7200, 'bandpass', 0, undefined, 1.1);
      tone('sawtooth', 420, 110, 0.2, 0.08);
      tone('sine', 120, 44, 0.24, 0.24);
    },
  ],
  beam: [
    0.6,
    () => {
      tone('sawtooth', 92, 88, 2.2, 0.1);
      tone('sawtooth', 139, 131, 2.2, 0.07);
      tone('sine', 740, 700, 2.1, 0.05);
      noise(2.2, 0.16, 1200, 2600, 'bandpass', 0, undefined, 1.6);
    },
  ],
  hatch: [
    0.1,
    () => {
      noise(0.12, 0.26, 2400, 500);
      noise(0.26, 0.2, 700, 160, 'lowpass', 0.05);
      tone('sine', 300, 90, 0.2, 0.12, 0.04);
    },
  ],
  pulse: [
    0.3,
    () => {
      tone('sine', 74, 52, 0.5, 0.26);
      tone('sine', 70, 48, 0.4, 0.2, 0.17);
    },
  ],
  goldIn: [0.6, () => [1319, 1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, 0.3, 0.07, i * 0.055))],
  rift: [
    0.15,
    () => {
      noise(0.3, 0.26, 3000, 9000, 'bandpass', 0, undefined, 1.2);
      tone('sine', 1500, 300, 0.24, 0.07);
    },
  ],
  soul: [
    1,
    () => {
      for (const [f, at] of [
        [185, 0],
        [277, 0.1],
        [370, 0.2],
        [554, 0.3],
        [740, 0.42],
      ])
        tone('triangle', f, f * 1.01, 1.1 - at, 0.12, at);
      noise(1.1, 0.14, 300, 5200, 'bandpass', 0, undefined, 1.4);
      tone('sine', 62, 40, 0.9, 0.3);
    },
  ],
  evo: [
    1,
    () => {
      for (const f of [175, 262, 349]) tone('sawtooth', f, f * 2, 0.5, 0.06);
      [698, 880, 1047, 1397, 1760].forEach((f, i) => tone('sine', f, f, 0.6, 0.09, 0.34 + i * 0.05));
      noise(0.55, 0.26, 400, 8000, 'bandpass', 0, undefined, 0.8);
      tone('sine', 130, 34, 0.7, 0.44, 0.36);
    },
  ],
  // ---- Açık Dünya ----
  chain: [
    0.2,
    () => {
      noise(0.24, 0.28, 900, 5200, 'bandpass', 0, undefined, 1.2);
      for (let i = 0; i < 6; i++) tone('square', vary(2100, 0.2), 1500, 0.035, 0.035, i * 0.032);
      tone('sawtooth', 260, 620, 0.16, 0.05);
    },
  ],
  hook: [
    0.05,
    () => {
      tone('triangle', vary(1700), 900, 0.09, 0.09);
      noise(0.07, 0.24, 3400, 900);
      tone('sine', 150, 60, 0.12, 0.2);
    },
  ],
  eat: [
    0.05,
    () => {
      tone('sine', vary(320), 70, 0.17, 0.3);
      tone('triangle', vary(520), 120, 0.12, 0.08, 0.03);
      noise(0.14, 0.18, 1400, 160, 'lowpass', 0.02);
    },
  ],
  ess: [
    0.07,
    () => {
      const f = vary(980, 0.16);
      tone('sine', f, f * 1.5, 0.08, 0.035);
    },
  ],
  grow: [
    0.12,
    () => {
      [392, 587, 784, 1175].forEach((f, i) => tone('triangle', f, f * 1.01, 0.26, 0.1, i * 0.04));
      tone('sine', 98, 60, 0.3, 0.2);
    },
  ],
  seal: [
    0.6,
    () => {
      noise(0.9, 0.42, 3200, 60);
      tone('sine', 120, 28, 0.9, 0.5);
      for (const f of [277, 415, 554, 831]) tone('triangle', f, f * 0.98, 1.1, 0.08, 0.12);
      for (let i = 0; i < 6; i++) tone('sine', vary(2400, 0.3), 1700, 0.12, 0.04, 0.05 + i * 0.05);
    },
  ],
  portal: [
    0.6,
    () => {
      noise(1.2, 0.24, 300, 5200, 'bandpass', 0, undefined, 1.6);
      for (const [f, at] of [
        [220, 0],
        [330, 0.12],
        [494, 0.24],
        [740, 0.36],
      ])
        tone('sine', f, f * 2, 0.9, 0.1, at);
      tone('sine', 60, 140, 0.9, 0.26);
    },
  ],
  // Göktaşı: tepeden inen ıslık; çarpması `slam`
  meteor: [
    1,
    () => {
      tone('sine', 2300, 340, 1.15, 0.09);
      tone('triangle', 3400, 520, 1.05, 0.03);
      noise(1.2, 0.14, 6200, 600, 'bandpass', 0, undefined, 1.4);
      noise(0.6, 0.26, 2400, 300, 'bandpass', 0.6, undefined, 0.9);
    },
  ],
  // Gölge yükselir: dipten gelen uğultu, sonra açılan koro
  arise: [
    1,
    () => {
      noise(1.5, 0.3, 90, 2600, 'bandpass', 0, undefined, 0.8);
      tone('sine', 40, 92, 1.3, 0.5);
      for (const [f, at] of [
        [98, 0.1],
        [147, 0.24],
        [196, 0.4],
        [294, 0.58],
        [440, 0.78],
      ])
        tone('sawtooth', f, f * 1.01, 1.6 - at, 0.045, at);
      tone('triangle', 587, 880, 0.9, 0.07, 0.7);
    },
  ],
  gloom: [
    0.12,
    () => {
      noise(0.34, 0.2, 1000, 70);
      tone('sine', 112, 36, 0.34, 0.22);
    },
  ],
  // Lanet: birbirine sürtünen kalın sesler
  curse: [
    1,
    () => {
      for (const f of [98, 104, 147, 156]) tone('sawtooth', f, f * 0.96, 1.5, 0.05);
      tone('sine', 58, 36, 1.4, 0.42);
      noise(1.3, 0.24, 240, 2600, 'bandpass', 0, undefined, 1.6);
      tone('triangle', 622, 587, 1.1, 0.05, 0.2);
    },
  ],
  won: [
    0.8,
    () => {
      [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone('triangle', f, f, 0.55, 0.12, i * 0.06));
      tone('sine', 131, 62, 0.5, 0.34);
      noise(0.7, 0.12, 3000, 9000, 'bandpass', 0.08, undefined, 1.5);
    },
  ],
  dusk: [
    2,
    () => {
      [294, 220, 175, 147].forEach((f, i) => tone('sine', f, f * 0.995, 1.7, 0.11, i * 0.32));
      noise(2.2, 0.07, 260, 900, 'bandpass', 0, undefined, 1.2);
    },
  ],
  dawn: [
    2,
    () => {
      [440, 554, 659, 880, 1109].forEach((f, i) => tone('sine', f, f * 1.004, 1.2, 0.08, i * 0.16));
      noise(1.6, 0.05, 2400, 7000, 'bandpass', 0.2, undefined, 1.6);
    },
  ],
  alert: [0.5, () => tone('square', 660, 990, 0.09, 0.035)],
  goal: [0.4, () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.34, 0.13, i * 0.075))],
  // ---- ara sahneler ----
  // ---- eşyalar ----
  drop: [
    0.15,
    () => {
      [1175, 1568, 2349].forEach((f, i) => tone('sine', f, f * 1.01, 0.5 - i * 0.08, 0.07, i * 0.07));
      noise(0.4, 0.09, 2500, 9000, 'bandpass', 0, undefined, 1.8);
    },
  ],
  item: [
    0.15,
    () => {
      [392, 523, 659, 988].forEach((f, i) => tone('triangle', f, f, 0.32, 0.13, i * 0.045));
      tone('sine', 150, 70, 0.14, 0.2);
      noise(0.08, 0.14, 4200, 1800, 'highpass');
    },
  ],
  guard: [
    0.2,
    () => {
      tone('triangle', 1320, 1240, 0.5, 0.12);
      tone('sine', 660, 620, 0.55, 0.12);
      noise(0.12, 0.3, 5200, 1400, 'highpass');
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
  [EV.POUND]: 'pound',
  [EV.REAP]: 'reap',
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
  [EV.CHAIN]: 'chain',
  [EV.HOOK]: 'hook',
  [EV.EAT]: 'eat',
  [EV.ESS]: 'ess',
  [EV.GROW]: 'grow',
  [EV.SEAL]: 'seal',
  [EV.LAND]: 'evo',
  [EV.LOOT]: 'chest',
  [EV.ALERT]: 'alert',
  [EV.BOOM]: 'boom',
  [EV.SLAM]: 'slam',
  [EV.RUSH]: 'rush',
  [EV.ELITE]: 'rush',
  [EV.BOSS]: 'boss',
  [EV.CHAMPION]: 'champion',
  [EV.LAST]: 'rush',
  [EV.REST]: 'revive',
  [EV.REVIVE]: 'revive',
  [EV.FALL]: 'fall',
  [EV.DEATH]: 'death',
  [EV.WALL]: 'wall',
  [EV.ULT_READY]: 'ultReady',
  [EV.CLEAVE]: 'cleave',
  [EV.BEAM]: 'beam',
  [EV.BLOCK]: 'block',
  [EV.GOLD_IN]: 'goldIn',
  [EV.SOUL]: 'soul',
  [EV.EVO]: 'evo',
  [EV.PULSE]: 'pulse',
  [EV.HATCH]: 'hatch',
  [EV.RIFT]: 'rift',
  [EV.FALLEN]: 'drop',
  [EV.ITEM]: 'item',
  [EV.GUARD]: 'guard',
  [EV.SLIP]: 'leap',
  [EV.MEND]: 'revive',
  [EV.CURSED]: 'curse',
  [EV.WON]: 'won',
  [EV.DUSK]: 'dusk',
  [EV.DAWN]: 'dawn',
};

/** `FORM_IDS` sırasıyla */
const SWING: readonly Sfx[] = ['slash', 'swift', 'scythe', 'heave'];
const CAST: readonly Sfx[] = ['ult', 'ultSwift', 'ultReap', 'ultHeave'];
const BLOW: readonly Sfx[] = ['ultHit', 'ultHit', 'ultHitReap', 'ultHitHeave'];
/** Sesi silaha göre değişen olaylar (v = duruş) */
const BY_ARM: Record<number, readonly Sfx[]> = { [EV.SLASH]: SWING, [EV.ULT]: CAST, [EV.ULT_HIT]: BLOW };

export function playEvents(ev: EventBuf): void {
  if (!ctx || !fxOn) return;
  for (let i = 0; i < ev.count; i++) {
    const k = ev.kind[i];
    const s = BY_ARM[k]?.[ev.v[i]] ?? MAP[k];
    if (s) play(s);
  }
}

// ---------- Müzik ----------
type Song = Exclude<Mood, 'off'>;
/**
 * Hepsi 172 vuruş, 32 ölçü ve eş uzunlukta (kaynak: tools/forge3d/score/dnb.py). Katmanlar aynı saatte döner:
 * oyun birini açıp kapatınca parça bozulmaz. Dosyanın sonunda başının kopyası durur: dikiş, mp3 kodlayıcının
 * baştaki boşluğundan etkilenmez.
 */
const LEN = 1969116 / 44100;
const SEAM = 0.5;
const MEASURE = LEN / 32;
const OPEN = 20_000;
interface Layer {
  url: string;
  raw?: ArrayBuffer;
  buf?: AudioBuffer;
  asked?: boolean;
}
const layer = (url: string): Layer => ({ url });
const HOOKS: Record<ArenaId, Layer> = (() => {
  const keep = layer(hookKeep);
  return { keep, dawn: keep, garden: layer(hookGarden), sky: layer(hookSky) };
})();
const DRUM = layer(runDrum);
const BASS = layer(runBass);
const LOW = layer(bossLow);
const HIGH = layer(bossHigh);
const MENU = layer(menuSong);
let place: ArenaId = 'keep';
const layersOf = (s: Song): Layer[] =>
  s === 'menu' ? [MENU] : s === 'run' ? [DRUM, BASS, HOOKS[place]] : [LOW, HIGH];

interface Voice {
  l: Layer;
  src: AudioBufferSourceNode;
  vol: GainNode;
  want: number;
}
let playing: { song: Song; out: GainNode; at: number; from: number; rate: number; voices: Voice[] } | null =
  null;
/** Dövüşün müziğe yansıyan hâli */
const mix = { heat: 0, muffle: 0, rate: 1 };
/** Bir sonraki koşu müziği doruktan başlasın (boss devrilince) */
let drop = false;
let quiet = 0;
/** Koşu başında müzik uzaktan gelir: süzgecin açılmaya başladığı an (yoksa -1) */
let rise = -1;
let veilHz = OPEN;

/** Dosyayı indirir, çözer. Çözülmüş hâli büyüktür: kullanılmayınca atılır, indirilmişi kalır. */
function ask(l: Layer): void {
  if (l.asked || l.buf || !ctx) return;
  l.asked = true;
  const c = ctx;
  const raw = l.raw
    ? Promise.resolve(l.raw)
    : fetch(l.url).then((r) => {
        if (!r.ok) throw new Error(`müzik ${r.status}`);
        return r.arrayBuffer();
      });
  raw
    .then((d) => {
      l.raw = d;
      return c.decodeAudioData(d.slice(0));
    })
    .then((d) => {
      l.buf = d;
      l.asked = false;
    })
    .catch(() => setTimeout(() => (l.asked = false), 15_000));
}

/** Katmanın o andaki ses düzeyi */
function levelOf(l: Layer): number {
  return l === HIGH ? mix.heat : l === HOOKS[place] ? 0.88 + 0.3 * mix.heat : 1;
}

/** Süzgeci o anki hâle götürür: koşu başında yavaşça açılır, `muffle` kapatır. */
function shade(t: number): void {
  const k = rise < 0 ? 1 : Math.min(1, (t - rise) / (5 * MEASURE));
  const open = 700 * Math.pow(OPEN / 700, k);
  const shut = mix.muffle > 0 ? 9000 * Math.pow(0.028, mix.muffle) : OPEN;
  const f = Math.min(open, shut);
  if (Math.abs(f - veilHz) < veilHz * 0.03) return;
  veil.frequency.setTargetAtTime(f, t, 0.09);
  veilHz = f;
}

/** İstenen parçayı çalar; katmanlar indikçe aynı saate oturarak katılır. */
function tick(): void {
  if (!ctx || ctx.state !== 'running') return;
  const song = musOn && mood !== 'off' ? mood : null;
  const t = ctx.currentTime;
  if (playing && playing.song !== song) {
    const p = playing;
    const sec = song === 'run' ? 0.5 : 0.16;
    p.out.gain.setTargetAtTime(0, t, sec);
    for (const v of p.voices) v.src.stop(t + sec * 6);
    playing = null;
    if (p.song === 'boss' && song === 'run') {
      // Boss devrildi: kısa bir sessizlik, sonra doruk
      drop = true;
      quiet = t + 1.35;
    }
  }
  shade(t);
  if (!song) return;
  const want = layersOf(song);
  for (const l of want) ask(l);
  if (!playing) {
    if (!want[0].buf || t < quiet) return;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + (song === 'menu' ? 1.4 : 0.02));
    out.connect(veil);
    const from = song === 'run' && drop ? 24 * MEASURE : 0;
    playing = { song, out, at: t + 0.04, from, rate: 1, voices: [] };
    rise = song === 'run' && !drop ? t : -1;
    drop = false;
    shade(t);
  }
  const p = playing;
  const now = Math.max(t + 0.03, p.at);
  if (p.rate !== mix.rate) {
    // Saat hız değişince kaymasın: başlangıç yeniden hesaplanır
    p.from = (p.from + (t - p.at) * p.rate) % LEN;
    p.at = t;
    p.rate = mix.rate;
    for (const v of p.voices) v.src.playbackRate.setValueAtTime(mix.rate, t);
  }
  for (const l of want) {
    const v = p.voices.find((x) => x.l === l);
    const k = levelOf(l);
    if (v) {
      if (Math.abs(v.want - k) > 0.02) {
        v.want = k;
        v.vol.gain.setTargetAtTime(k, t, k > 0.5 ? 0.05 : 0.6);
      }
      continue;
    }
    if (!l.buf) continue;
    const vol = ctx.createGain();
    const late = now > p.at + 0.2;
    vol.gain.setValueAtTime(late ? 0 : k, now);
    if (late) vol.gain.linearRampToValueAtTime(k, now + 0.6);
    vol.connect(p.out);
    const src = ctx.createBufferSource();
    src.buffer = l.buf;
    src.loop = true;
    src.loopStart = SEAM;
    src.loopEnd = SEAM + LEN;
    src.playbackRate.value = p.rate;
    src.connect(vol);
    src.start(now, SEAM + ((p.from + (now - p.at) * p.rate) % LEN));
    p.voices.push({ l, src, vol, want: k });
  }
  // Sıradaki parça önceden iner; işi bitenin çözülmüş hâli atılır
  if (song === 'menu') for (const l of layersOf('run')) if (!l.raw && !l.asked) void warm(l);
  if (song === 'run' && t - p.at > 20) for (const l of layersOf('boss')) ask(l);
  if (song !== 'menu') MENU.buf = undefined;
  else for (const l of [DRUM, BASS, LOW, HIGH, ...Object.values(HOOKS)]) l.buf = undefined;
}
/** Yalnız indirir, çözmez. */
async function warm(l: Layer): Promise<void> {
  l.asked = true;
  try {
    const r = await fetch(l.url);
    if (r.ok) l.raw = await r.arrayBuffer();
  } catch {
    /* sırası gelince yeniden denenir */
  }
  l.asked = false;
}

export function setMood(m: Mood): void {
  mood = m;
}
/** Koşunun ezgisi arenaya göre değişir. */
export function setPlace(a: ArenaId): void {
  place = a;
}
/**
 * Dövüşün gidişi: `heat` 0..1 (kombo sürüyor ya da boss öfkeli), `muffle` 0..1 boğukluk, `rate` hız.
 */
export function setMix(heat: number, muffle: number, rate = 1): void {
  mix.heat = heat;
  mix.muffle = muffle;
  mix.rate = rate;
}

/** Portalın ayarı ve reklam: ikisi de bitmeden ses açılmaz. */
export function silence(why: string, on: boolean): void {
  if (on) mutes.add(why);
  else mutes.delete(why);
  if (ctx) gate.gain.setTargetAtTime(mutes.size ? 0 : 1, ctx.currentTime, 0.02);
}

export function setAudio(fx: boolean, music: boolean): void {
  fxOn = fx;
  musOn = music;
}

function unlock(): void {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return; // ses desteklenmiyor: oyun sessiz sürer
    }
    gate = ctx.createGain();
    gate.gain.value = mutes.size ? 0 : 1;
    gate.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.connect(gate);
    fxBus = ctx.createGain();
    fxBus.gain.value = FX_VOL;
    fxBus.connect(comp);
    musBus = ctx.createGain();
    musBus.gain.value = MUS_VOL;
    musBus.connect(gate);
    veil = ctx.createBiquadFilter();
    veil.type = 'lowpass';
    veil.Q.value = 0.8;
    veil.frequency.value = OPEN;
    veil.connect(musBus);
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

// ---------- Ara sahne müziği ----------
const FILM_VOL = 0.74;

/**
 * Filmin hazır müziği (kaynak: tools/forge3d/score). Tarayıcı sesli videoyu dokunuşsuz başlatmaz;
 * bu yüzden film sessizdir, müzik buradan filmin saatine göre çalar.
 */
export class Score {
  private raw: ArrayBuffer | null = null;
  private buf: AudioBuffer | null = null;
  private src: AudioBufferSourceNode | null = null;
  private vol: GainNode | null = null;
  /** ses saati - film saati */
  private from = 0;
  private late = 0;
  private last = -1;
  private still = 0;

  constructor(url: string) {
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => void (this.raw = b))
      .catch(() => undefined);
  }

  /** Her karede filmin anıyla çağrılır: başlatır, kayarsa yeniden hizalar, film takılırsa susar. */
  sync(t: number): void {
    if (!ctx || (!fxOn && !musOn)) return;
    if (this.raw && !this.buf) {
      const b = this.raw;
      this.raw = null;
      ctx.decodeAudioData(b).then(
        (d) => void (this.buf = d),
        () => undefined,
      );
    }
    if (!this.buf || ctx.state !== 'running') return;
    this.still = t === this.last ? this.still + 1 : 0;
    this.last = t;
    if (this.still > 20) {
      this.stop(0.08);
      return;
    }
    const off = this.src ? Math.abs(ctx.currentTime - this.from - t) : 9;
    this.late = off < 0.14 ? 0 : this.late + 1;
    if (off < 0.14 || (off < 0.6 && this.late < 12)) return;
    this.stop(0.05);
    if (this.still > 0 || t >= this.buf.duration) return;
    this.late = 0;
    const now = ctx.currentTime;
    this.vol = ctx.createGain();
    this.vol.gain.setValueAtTime(0, now);
    this.vol.gain.linearRampToValueAtTime(FILM_VOL, now + 0.03);
    this.vol.connect(gate);
    this.src = ctx.createBufferSource();
    this.src.buffer = this.buf;
    this.src.connect(this.vol);
    this.src.start(now, t);
    this.from = now - t;
  }

  stop(sec = 0.4): void {
    if (!ctx || !this.src || !this.vol) return;
    const now = ctx.currentTime;
    this.vol.gain.cancelScheduledValues(now);
    this.vol.gain.setTargetAtTime(0, now, sec / 4);
    this.src.stop(now + sec);
    this.src = this.vol = null;
  }
}
