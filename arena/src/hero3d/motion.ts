import {
  coil,
  cut,
  dive,
  E,
  flick,
  IAI,
  idle,
  KNEEL,
  LEAP,
  RAISE,
  run,
  runArms,
  skid,
  SLAM,
  STAGGER,
  stand,
  STRIDE,
  tether,
  TILT,
  turn,
  unwind,
  UPPER,
  whirl,
} from './act';
import type { Hold } from './arms';
import { carry, torso, type Pose } from './rig';

/** Metre başına oyun birimi: şövalye ~130 birim boyunda */
export const UPM = 80;
const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** Ekrandaki açı → kahramanın baktığı yön */
const yawOf = (a: number): number => Math.atan2(Math.cos(a), Math.sin(a));

export interface Slash {
  /** Savuruş başlayalı geçen süre, süresi, yönü (+1 saat yönü), hedef açı */
  t: number;
  dur: number;
  dir: number;
  aim: number;
  /** Yayın geçilen kısmı 0..1 */
  sweep: number;
  /** Kombodaki sırası: 0, 1, 2; 3 tam tur */
  n: number;
  /** Sonraki savuruşa kalan */
  soon: number;
}
export interface MotionInput {
  /** Hız (oyun birimi/sn) */
  vx: number;
  vy: number;
  slash: Slash | null;
  /** Atılma ilerlemesi 0..1 ve açısı */
  dash: { k: number; a: number } | null;
  /** Gölge zinciri: açısı, atılışı ve çekişi (0..1) */
  hook?: { a: number; k: number; pull: number } | null;
  /** `reap` durmadan döner (`t` tur sayısı), `leap` havada çekici gerer, `slam` yere gömer */
  act: 'free' | 'dead' | 'raise' | 'iai' | 'reap' | 'leap' | 'slam';
  /** Özel hareketin ilerlemesi 0..1 */
  t: number;
  hurt?: number;
  /** Savuruş menzilindeki en yakın düşmanın açısı */
  foe?: number | null;
  /** Özel duruşta baktığı yön (radyan; 0 kameraya) */
  yaw?: number;
}

/**
 * Pelerini iten rüzgâr. Koşarken arkaya uçar; ekrana doğru koşarken başın üstüne kalkmasın diye alçalır ve
 * iki yana dalgalanır. Dururken yana savrulur. `go` koşma oranı 0..1.
 */
export function breeze(
  out: { set(x: number, y: number, z: number): unknown },
  go: number,
  vx: number,
  vy: number,
  t: number,
): void {
  const g = Math.min(1, go);
  const u = Math.sin(t * 0.9);
  const spd = Math.hypot(vx, vy) || 1;
  const down = g * Math.max(0, vy / spd) ** 2;
  out.set(
    (1 - g) * (8.5 + 3.5 * u) - (g * vx * 9) / spd + down * 5.5 * Math.sin(t * 2.3),
    1.2 + 3.4 * g + 0.8 * u - 5.4 * down,
    -1.5 * (1 - g) - (g * vy * (9 - 8 * down)) / spd,
  );
}

type Key = keyof Pose;
/** Parçaların yayı [hız, sönüm]: önce ayak ve kalça oturur, sonra göğüs, kol ve kılıç; uçtakiler biraz aşar. */
const SPRING: Record<Key, [w: number, z: number, vmax: number]> = {
  hip: [24, 0.85, 2.4],
  hipR: [22, 0.8, 9],
  chest: [19, 0.66, 9],
  head: [16, 0.62, 9],
  RH: [21, 0.72, 4],
  blade: [20, 0.62, 18],
  edge: [20, 1, 0],
  elR: [22, 1, 0],
  LH: [15, 0.55, 3.4],
  elL: [18, 1, 0],
  RF: [25, 0.95, 3],
  RFr: [25, 0.95, 9],
  LF: [25, 0.95, 3],
  LFr: [25, 0.95, 9],
  grip: [22, 1, 0],
  toe: [26, 1, 0],
};
const KEYS = Object.keys(SPRING) as Key[];
/** Doğrudan toplanan alanlar; eller ve kılıç açıyla yürür */
const PLAIN = KEYS.filter((k) => !['blade', 'edge', 'RH', 'LH'].includes(k));
const copy = (p: Pose): Pose => {
  const o = {} as Pose;
  for (const k of KEYS) o[k] = [...p[k]];
  return o;
};
const zero = (p: Pose): Pose => {
  const o = {} as Pose;
  for (const k of KEYS) o[k] = p[k].map(() => 0);
  return o;
};

/**
 * Kılıcın duruşu: [yana açı (+ sol), yükseklik, kendi ekseninde dönüş]. Yana açı arkada kesilir: kılıç bir
 * yandan ötekine hep önden dolanır, sırttan geçmez. `phi` verilirse yana açı o kabul edilir (namlu dikken).
 */
function polar(blade: number[], edge: number[], phi?: number): number[] {
  const n = Math.hypot(blade[0], blade[1], blade[2]) || 1;
  const [x, y, z] = [blade[0] / n, blade[1] / n, blade[2] / n];
  const el = Math.asin(clamp(y, -1, 1));
  let az = phi ?? Math.atan2(x, z);
  if (az > 2.97) az -= TAU;
  // Yatay teğet ve ona dik eksen
  const [c, s] = [Math.cos(az), Math.sin(az)];
  const u = edge[0] * c - edge[2] * s;
  const v = -edge[0] * s * Math.sin(el) + edge[1] * Math.cos(el) - edge[2] * c * Math.sin(el);
  return [az, el, Math.atan2(v, u)];
}
function unpolar(p: number[]): { blade: number[]; edge: number[] } {
  const [c, s] = [Math.cos(p[0]), Math.sin(p[0])];
  const [ce, se] = [Math.cos(p[1]), Math.sin(p[1])];
  const [ct, st] = [Math.cos(p[2]), Math.sin(p[2])];
  return {
    blade: [s * ce, se, c * ce],
    edge: [c * ct - s * se * st, ce * st, -s * ct - c * se * st],
  };
}
/**
 * Elin gövde çevresindeki yeri: [yana açı, uzaklık, yükseklik]. Geçişte el gövdenin içinden değil önünden
 * dolanır; açı sırtta kesilir (`s` elin yanı: +1 sol, -1 sağ).
 */
function around(p: number[], s: number): number[] {
  let a = Math.atan2(p[0], p[2]);
  if (a * s < -2.6) a += TAU * s;
  return [a, Math.hypot(p[0], p[2]), p[1]];
}
const place = (c: number[]): number[] => [Math.sin(c[0]) * c[1], c[2], Math.cos(c[0]) * c[1]];
const HANDS = [
  ['RH', -1],
  ['LH', 1],
] as const;

/** Namlu neredeyse dik: yana açının anlamı yok */
const steep = (el: number): boolean => Math.abs(el) > 1.2;

const isRun = (key: string): boolean => key.startsWith('run');

interface Aim {
  pose: Pose;
  /** Hareketin adı: değişince eski pozla fark yaylara aktarılır, geçiş kesintisiz olur */
  key: string;
  /** Kökün yönü (radyan) */
  yaw: number;
  /** Yayların sertliği */
  stiff?: number;
  turnW?: number;
}

/**
 * Şövalyenin hareketi: girdiden poz üretir. Her hareket kendi eğrisini tam izler; biri bitip öteki başlarken
 * aradaki fark hızıyla birlikte yaylara geçer ve söner. Böylece hiçbir geçişte sıçrama olmaz, kol ve kılıç
 * vuruşun ardından kendi ağırlığıyla savrulur.
 */
export class Motion {
  pose: Pose = idle(0);
  yaw = 0.6;
  /** Koşma oranı 0..1 (pelerin ve rüzgâr için) */
  go = 0;
  live = false;
  /** Eldeki silahın tutuluşu */
  hold: Hold = 'sword';
  /** Silahın avuçta kendi ekseninde dönüşü (radyan): koşarken orak yere değil göğe bakar */
  roll = 0;
  private flip = 0;
  private time = 0;
  private phase = 0.42;
  private key = 'idle';
  private readonly x = zero(this.pose);
  private readonly v = zero(this.pose);
  private readonly pv = zero(this.pose);
  /** Kılıcın son duruşu (polar) */
  private arm = [0, 0, 0];
  private yx = 0;
  private yv = 0;
  private yp = 0;
  private slow = [0, 0];
  private wasHurt = false;
  private strikes = 0;
  private last = 99;
  private back = false;
  /** Bacakların gövdeye göre yönü; aniden değişince (`swerve`) ayaklar yeni yöne yaylanır */
  private side = 0;
  private swerve = false;
  /** Atılmadan sonra geçen süre */
  private slid = 9;
  /** Kılıcın taşındığı yan: -1 sağ kalça, +1 sol; son vuruşun bittiği yer */
  private hip = -1;
  /** Dövüşsüz, aynı yana koşarak geçen süre */
  private calmT = 0;

  face(yaw: number): void {
    this.yaw = yaw;
    this.yx = this.yv = this.yp = 0;
    this.home = yaw;
  }
  private home = 0.6;

  update(dt: number, s: MotionInput): void {
    if (dt <= 0) return;
    this.time += dt;
    const spd = Math.hypot(s.vx, s.vy);
    const moving = spd > 12 && s.act === 'free';
    this.go += ((moving ? Math.min(1.25, spd / 172) : 0) - this.go) * Math.min(1, dt * 11);
    this.slid = s.dash ? 0 : this.slid + dt;

    this.flip = 0;
    const to = this.aim(dt, s, spd, moving);
    const roll = this.hold === 'scythe' ? Math.PI * this.flip : 0;
    this.roll += (roll - this.roll) * (1 - Math.exp(-dt * 17));
    this.lean(dt, s, to);
    const swerve = this.swerve;
    this.swerve = false;
    const fresh = to.key !== this.key || swerve;
    // Koşu sürerken yalnız üst gövde hareket değiştirir: bacaklar kendi temposunda kalır
    const legs = swerve || !(isRun(this.key) && isRun(to.key));
    this.key = to.key;

    // Kök dönüşü
    const goal = this.near(to);
    if (fresh) {
      this.yx = this.yaw - goal;
      this.yv = clamp(this.yp, -26, 26);
    } else if (to.key !== 'whirl') {
      // Aynı hareket sürerken hedef kayarsa fark yine yaya geçer; tam turu birebir izler
      this.yx += this.home - goal;
    }
    this.home = goal;
    const stiff = to.stiff ?? 1;
    const p = this.pose;
    const n = Math.max(1, Math.ceil(dt * 240));
    const h = dt / n;
    const B = polar(to.pose.blade, to.pose.edge);
    if (fresh) this.rebase(to.pose, B, legs);
    this.flinch(s);
    const yw = to.turnW ?? 14;
    for (let i = 0; i < n; i++) {
      this.yv += (-yw * yw * this.yx - 2 * yw * this.yv) * h;
      this.yx += this.yv * h;
      for (const k of KEYS) {
        const [w0, z] = SPRING[k];
        const w = Math.min(w0 * stiff, 90);
        const [a, b] = [this.x[k], this.v[k]];
        for (let j = 0; j < a.length; j++) {
          b[j] += (-w * w * a[j] - 2 * z * w * b[j]) * h;
          a[j] += b[j] * h;
        }
      }
    }
    const yaw = goal + this.yx;
    this.yp = (yaw - this.yaw) / dt;
    this.yaw = yaw;

    const out = {} as Pose;
    for (const k of PLAIN) out[k] = to.pose[k].map((t, j) => t + this.x[k][j]);
    for (const [k, side] of HANDS) {
      const c = around(to.pose[k], side).map((t, j) => t + this.x[k][j]);
      c[1] = Math.max(0.06, c[1]);
      out[k] = place(c);
      const o = around(p[k], side);
      this.pv[k] = c.map((t, j) => (t - o[j]) / dt);
    }
    // Yer değiştiren ayak sürünmez, adım atar
    if (!isRun(to.key))
      for (const k of ['RF', 'LF'] as const)
        out[k][1] += Math.min(0.12, 0.5 * Math.hypot(this.x[k][0], this.x[k][2]));
    const now = B.map((t, j) => t + this.x.blade[j]);
    Object.assign(out, unpolar(now));
    for (const k of PLAIN) this.pv[k] = out[k].map((t, j) => (t - p[k][j]) / dt);
    this.pv.blade = now.map((t, j) => wrap(t - this.arm[j]) / dt);
    this.arm = now;
    this.pose = out;
  }

  /** Hedef yönün, dönüş yönünü bozmayan en yakın eşi. */
  private near(to: Aim): number {
    if (to.key === 'whirl') return to.yaw;
    let d = wrap(to.yaw - this.yaw);
    // Tam turun ardından aynı yöne dönerek durur
    if (this.yp > 7 && d < -0.6) d += TAU;
    if (this.yp < -7 && d > 0.6) d -= TAU;
    return this.yaw + d;
  }

  /** Yeni harekete geçiş: eski pozla fark ve hız yaylara aktarılır. */
  private rebase(to: Pose, B: number[], legs: boolean): void {
    for (const k of PLAIN) {
      if (!legs && !UPPER.includes(k)) continue;
      const m = SPRING[k][2];
      for (let j = 0; j < to[k].length; j++) {
        this.x[k][j] = this.pose[k][j] - to[k][j];
        this.v[k][j] = clamp(this.pv[k][j], -m, m);
      }
    }
    for (const [k, side] of HANDS) {
      const m = SPRING[k][2];
      const [a, b] = [around(this.pose[k], side), around(to[k], side)];
      for (let j = 0; j < 3; j++) {
        this.x[k][j] = a[j] - b[j];
        this.v[k][j] = clamp(this.pv[k][j], j ? -m : -m * 2.5, j ? m : m * 2.5);
      }
    }
    // Kılıç
    const was = this.pose;
    const old = polar(was.blade, was.edge);
    const flat = steep(old[1]) || steep(B[1]) ? polar(was.blade, was.edge, B[0]) : old;
    const x = this.x.blade;
    x[0] = flat[0] - B[0];
    x[1] = flat[1] - B[1];
    x[2] = wrap(flat[2] - B[2]);
    if (Math.abs(x[2]) > 1.7) {
      // Bilek iki yana da dönebilir: yumruğun gövdeden uzak kaldığı yön
      const alt = x[2] - Math.sign(x[2]) * TAU;
      const out = (d: number): number => {
        const e = unpolar([B[0], B[1], B[2] + d / 2]).edge;
        return e[0] * to.RH[0] + e[2] * to.RH[2] + e[1] * 0.06;
      };
      if (out(alt) > out(x[2])) x[2] = alt;
    }
    const m = SPRING.blade[2];
    for (let j = 0; j < 3; j++) this.v.blade[j] = clamp(this.pv.blade[j], -m, m);
  }

  /** Hızlanınca öne, durunca geriye, dönünce yana yatar. */
  private lean(dt: number, s: MotionInput, to: Aim): void {
    const free = s.act === 'free' && !s.dash;
    const v = [free ? s.vx / UPM : 0, free ? s.vy / UPM : 0];
    const c = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 2; i++) this.slow[i] += (v[i] - this.slow[i]) * c;
    const [ax, ay] = [v[0] - this.slow[0], v[1] - this.slow[1]];
    if (free) {
      const n = Math.sin(this.yaw);
      const m = Math.cos(this.yaw);
      const f = clamp(ax * n + ay * m, -2.4, 2.4);
      const l = clamp(ax * m - ay * n, -2.4, 2.4);
      const p = to.pose;
      const was = torso(p);
      p.hipR = [p.hipR[0] + 0.07 * f, p.hipR[1], p.hipR[2] - 0.075 * l];
      p.chest = [p.chest[0] + 0.075 * f, p.chest[1], p.chest[2] - 0.05 * l];
      p.hip = [p.hip[0] + 0.02 * l, p.hip[1], p.hip[2] + 0.025 * f];
      // Kollar yatan göğüsle birlikte gider
      const now = torso(p);
      p.RH = carry(p.RH, was, now);
      p.LH = carry(p.LH, was, now);
    }
  }

  /** Darbede gövde geri savrulur. */
  private flinch(s: MotionInput): void {
    const hurt = (s.hurt ?? 0) > 0.5;
    if (hurt && !this.wasHurt) {
      this.v.chest[0] -= 9;
      this.v.chest[2] += 4;
      this.v.head[0] -= 11;
      this.v.hip[2] -= 1.5;
      this.v.LH[1] += 2;
    }
    this.wasHurt = hurt;
  }

  private aim(dt: number, s: MotionInput, spd: number, moving: boolean): Aim {
    const mv = Math.atan2(s.vx, s.vy);
    this.live = false;
    if (s.act === 'dead')
      return s.t < 0.36
        ? { pose: copy(STAGGER), key: 'stagger', yaw: this.yaw, stiff: 1.5 }
        : { pose: copy(KNEEL), key: 'kneel', yaw: this.yaw, stiff: 0.62 };
    if (s.act === 'raise') return { pose: copy(RAISE), key: 'raise', yaw: s.yaw ?? 0.3, stiff: 1.1 };
    if (s.act === 'iai' && s.t < 0.3) return { pose: copy(IAI), key: 'iai', yaw: s.yaw ?? 0.95, stiff: 3 };
    if (s.act === 'reap') {
      this.live = true;
      const g = this.spin(this.yaw, s.t * TAU);
      return { pose: whirl(0.45, -64), key: 'whirl', yaw: g, stiff: 1.6, turnW: 60 };
    }
    if (s.act === 'leap') return { pose: copy(LEAP), key: 'leap', yaw: s.yaw ?? 0.55, stiff: 1.6 };
    if (s.act === 'slam') return { pose: copy(SLAM), key: 'slam', yaw: s.yaw ?? 0.55, stiff: 5 };
    if (s.dash) this.flip = 1;
    if (s.dash) return { pose: dive(this.hip), key: 'dash', yaw: yawOf(s.dash.a), stiff: 2.6, turnW: 60 };

    const q = s.slash;
    const foe = s.foe ?? null;
    // Zincir savuruşların arasına girer: süren savuruş yarım kalmaz
    if (s.hook && !(q && q.t < q.dur)) {
      const { a, k, pull } = s.hook;
      this.last = 0.3;
      return this.mix(dt, s, tether(k, pull), 'hook', yawOf(a), spd, moving, { stiff: 1.9, turnW: 34 });
    }
    if (q) {
      // Kılıcın hareket yönü: +1 sağdan sola
      const mvs = -q.dir;
      const rest = q.t - q.dur;
      const spin = q.n === 3;
      this.hip = spin ? 1 : mvs;
      if (rest < 0) {
        this.live = true;
        if (this.last > 0) this.strikes++;
        this.last = 0;
        const k = q.t / q.dur;
        if (spin) {
          const from = yawOf(q.aim) - 0.45 * mvs;
          const root = from + mvs * 5.24 * k * (1.35 - 0.35 * k);
          // Kök dönerken namlu hep aynı yere bakar: oyundaki yayın ucuna
          const rel = mvs * (-Math.PI + TAU * q.sweep) + 0.45 * mvs - (root - from);
          const g = this.spin(yawOf(q.aim), root - from);
          return { pose: whirl(k, (rel * 180) / Math.PI), key: 'whirl', yaw: g, stiff: 2.2, turnW: 60 };
        }
        const deg = mvs * (-106 + 192 * q.sweep);
        const c = cut(deg, mvs, k, TILT[q.n]);
        return this.mix(dt, s, c, `cut${q.n}`, yawOf(q.aim), spd, moving, { stiff: 2.4, turnW: 55 });
      }
      this.last += dt;
      if (foe !== null || rest < 0.2) {
        const next = (q.n + 1) % 4;
        const g =
          foe !== null ? rest / Math.max(0.001, rest + Math.max(0, q.soon)) : Math.min(0.5, rest / 0.4);
        const c = spin ? unwind(g, TILT[next]) : coil(mvs, g, TILT[q.n], TILT[next], next === 3);
        const twist = next === 3 ? 0.45 * mvs * E.io(g) : 0;
        const at = foe !== null ? yawOf(foe) : yawOf(q.aim);
        // Turdan inerken ayaklar bir an yere basar
        const land = spin && rest < 0.13;
        // Koşarken kollar iki vuruş arasında donmaz: kılıç vardığı yanda koşuya katılır, sonra yeniden gerilir.
        // Vuruşlar çok sıklaşınca araya koşu sığmaz, kılıç doğrudan ötekine geçer
        const soon = foe !== null ? Math.max(0, q.soon) : 1;
        const calm =
          E.io((rest - 0.03) / 0.13) * E.io((soon - 0.06) / 0.2) * E.io((rest + soon - 0.26) / 0.16);
        return this.mix(dt, s, c, `coil${q.n}`, at + twist * (1 - calm), spd, moving && !land, {
          stiff: spin ? 0.8 : 1,
          turnW: spin ? 12 : 16,
          hold: calm,
        });
      }
      if (!moving && this.strikes > 1 && this.last < 1.15) {
        const k = (this.last - 0.2) / 0.95;
        return {
          pose: flick(k),
          key: k < 0.3 ? 'flick0' : 'flick1',
          yaw: this.yaw,
          stiff: k < 0.3 ? 0.8 : 1.5,
        };
      }
    }
    if (this.last > 1.15) this.strikes = 0;
    // Dövüş yokken kılıç kameraya bakan kalçaya geçer: pelerinin ardında kalmaz
    const near = Math.sin(mv);
    this.calmT = moving && this.last > 0.8 && Math.abs(near) > 0.5 ? this.calmT + dt : 0;
    if (this.calmT > 0.16) this.hip = near > 0 ? -1 : 1;
    if (!moving && this.slid < 0.2) this.flip = 1;
    if (!moving && this.slid < 0.2) return { pose: skid(this.hip), key: 'skid', yaw: this.yaw, stiff: 1.4 };
    return this.mix(dt, s, null, 'free', moving ? mv : this.yaw, spd, moving, { turnW: moving ? 15 : 8 });
  }

  private spinHome = 0;
  /** Turun başındaki yönü sabit tutar. */
  private spin(from: number, turned: number): number {
    if (this.key !== 'whirl') this.spinHome = this.yaw + wrap(from - this.yaw);
    return this.spinHome + turned;
  }

  /** Bacaklar koşarken üst gövde savurur; dururken bütün gövde. */
  private mix(
    dt: number,
    s: MotionInput,
    c: Pose | null,
    key: string,
    yaw: number,
    spd: number,
    moving: boolean,
    /** `hold`: iki vuruş arasında kolların koşuya katılma oranı */
    o: { stiff?: number; turnW?: number; hold?: number },
  ): Aim {
    if (!moving) {
      const pose = c ?? stand(this.hold, this.time);
      if (!c && s.foe != null) pose.head[1] += clamp(wrap(yawOf(s.foe) - this.yaw), -0.9, 0.9);
      return { pose, key: c ? key : 'idle', yaw, ...o };
    }
    const mv = Math.atan2(s.vx, s.vy);
    let d = wrap(mv - this.yaw);
    // Geri geri koşmaya geçiş payı: sınırda gidip gelmesin
    const lim = this.back ? 1.6 : 2.05;
    const back = Math.abs(d) > lim;
    if (back) d = wrap(d + Math.PI);
    this.swerve = back !== this.back || Math.abs(d - this.side) > 0.35;
    this.back = back;
    this.side = d;
    if (!isRun(this.key)) {
      // Önde duran ayaktan başlar
      const f = this.pose.RF[2] - this.pose.LF[2];
      this.phase = f > 0 ? 0.92 : 0.42;
    }
    // Çubuk az itilince yürür, tam itilince koşar
    const g = E.io((spd - 78) / 62);
    this.phase += ((this.back ? -1 : 1) * dt * spd) / UPM / (STRIDE.walk + (STRIDE.run - STRIDE.walk) * g);
    const pose = turn(run(this.phase, this.back ? 0.05 : 0.5, g, this.hip), d);
    // Vuruş aralarında silah kalçaya döndükçe orak yukarı çevrilir
    this.flip = c ? (o.hold ?? 0) : 1;
    if (c) {
      const hips = c.hipR[1] + c.chest[1];
      const [chest, head] = [pose.chest, pose.head];
      for (const f of UPPER) pose[f] = [...c[f]];
      pose.chest[1] = clamp(hips - pose.hipR[1], -1.3, 1.3);
      pose.chest[0] += 0.06;
      const k = o.hold ?? 0;
      const near = (x: number[], y: number[]): number[] => x.map((v, i) => v + (y[i] - v) * k);
      pose.chest = near(pose.chest, chest);
      pose.head = near(pose.head, head);
      const [a, b] = [torso(c), torso(pose)];
      pose.RH = carry(c.RH, a, b);
      pose.LH = carry(c.LH, a, b);
      if (k > 0) {
        const go = runArms(this.phase, b, this.hip, g);
        for (const f of ['RH', 'LH', 'elR', 'elL', 'grip'] as const) pose[f] = near(pose[f], go[f]);
        const [p0, p1] = [polar(c.blade, c.edge), polar(go.blade, go.edge)];
        p1[2] = p0[2] + wrap(p1[2] - p0[2]);
        Object.assign(pose, unpolar(near(p0, p1)));
      }
    } else if (s.foe != null) pose.head[1] += clamp(wrap(yawOf(s.foe) - this.yaw), -0.9, 0.9);
    return { pose, key: `run${c ? key : this.hip}`, yaw, ...o };
  }
}
