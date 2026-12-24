import type { EventBuf } from '../../src/systems/Events';
import bossSong from './assets/music/boss.mp3?url';
import menuSong from './assets/music/menu.mp3?url';
import runSong from './assets/music/run.mp3?url';
import { ULT } from './config';
import { EV } from './sim/events';

/** Ses efektleri WebAudio ile kodla üretilir, müzik hazır dosyadır. İlk dokunuşla açılır. */
type Mood = 'off' | 'menu' | 'run' | 'boss';

let ctx: AudioContext | null = null;
let fxBus: GainNode;
let musBus: GainNode;
let noiseBuf: AudioBuffer;
let fxOn = true;
let musOn = true;
let mood: Mood = 'off';
const FX_VOL = 0.6;
const MUS_VOL = 0.42;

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
  tick: [0.4, () => tone('square', 880, 880, 0.07, 0.07)],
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
  goal: [0.4, () => [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.34, 0.13, i * 0.075))],
  // ---- ara sahneler ----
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
  [EV.LAST]: 'rush',
  [EV.REST]: 'revive',
  [EV.REVIVE]: 'revive',
  [EV.DEATH]: 'death',
  [EV.WALL]: 'wall',
  [EV.ULT]: 'ult',
  [EV.ULT_HIT]: 'ultHit',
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
};

export function playEvents(ev: EventBuf): void {
  if (!ctx || !fxOn) return;
  for (let i = 0; i < ev.count; i++) {
    const s = MAP[ev.kind[i]];
    if (s) play(s);
  }
}

// ---------- Müzik ----------
type Song = Exclude<Mood, 'off'>;
/**
 * Hazır döngüler (kaynak: tools/forge3d/score/loops.py) ve döngü boyları (sn). Dosyanın sonunda başının kopyası
 * durur: dikiş, mp3 kodlayıcının baştaki boşluğundan etkilenmez.
 */
const SONGS: Record<Song, { url: string; len: number; buf?: AudioBuffer; asked?: boolean }> = {
  menu: { url: menuSong, len: 43.6364 },
  run: { url: runSong, len: 41.7391 },
  boss: { url: bossSong, len: 42.5317 },
};
let playing: { song: Song; src: AudioBufferSourceNode; vol: GainNode } | null = null;

function ask(song: Song): void {
  const q = SONGS[song];
  if (q.asked || !ctx) return;
  q.asked = true;
  const c = ctx;
  fetch(q.url)
    .then((r) => r.arrayBuffer())
    .then((d) => c.decodeAudioData(d))
    .then((d) => void (q.buf = d))
    .catch(() => setTimeout(() => (q.asked = false), 15_000));
}

/** Çalan parçayı istenene yaklaştırır; sıradaki parça önceden iner. */
function tick(): void {
  if (!ctx || ctx.state !== 'running') return;
  const song = musOn && mood !== 'off' ? mood : null;
  const t = ctx.currentTime;
  if (playing && playing.song !== song) {
    playing.vol.gain.setTargetAtTime(0, t, 0.22);
    playing.src.stop(t + 1.4);
    playing = null;
  }
  if (!song) return;
  ask(song);
  const { buf, len } = SONGS[song];
  if (!buf) return;
  if (song !== 'boss') ask(song === 'menu' ? 'run' : 'boss');
  if (playing) return;
  const vol = ctx.createGain();
  vol.gain.setValueAtTime(0, t);
  vol.gain.linearRampToValueAtTime(1, t + (song === 'menu' ? 1.2 : 0.12));
  vol.connect(musBus);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.loopStart = 0.5;
  src.loopEnd = 0.5 + len;
  src.connect(vol);
  src.start(t);
  playing = { song, src, vol };
}

export function setMood(m: Mood): void {
  mood = m;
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
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    fxBus = ctx.createGain();
    fxBus.gain.value = FX_VOL;
    fxBus.connect(comp);
    musBus = ctx.createGain();
    musBus.gain.value = MUS_VOL;
    musBus.connect(ctx.destination);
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
const FILM_VOL = 0.85;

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
    this.vol.connect(ctx.destination);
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
