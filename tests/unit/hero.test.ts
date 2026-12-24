import { readFileSync } from 'node:fs';
import { Quaternion } from 'three/src/math/Quaternion.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import { describe, expect, it } from 'vitest';
import * as act from '../../arena/src/hero3d/act';
import { Motion, type MotionInput } from '../../arena/src/hero3d/motion';
import { Rig, type Pose } from '../../arena/src/hero3d/rig';

const DT = 1 / 60;

/** Oyundaki modelin iskeleti: pozdan eklem yerlerini hesaplar. */
class Bones {
  private readonly names: string[];
  private readonly parent: number[];
  private readonly off: Vector3[];
  readonly wp: Vector3[];
  readonly wq: Quaternion[];
  private readonly lq: Quaternion[];
  private readonly hip = new Vector3();
  private readonly rig: Rig;

  constructor() {
    const b = readFileSync('arena/src/assets/hero.bin');
    const head = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as {
      bones: [string, number, number, number, number][];
    };
    this.names = head.bones.map((x) => x[0]);
    this.parent = head.bones.map((x) => x[1]);
    const rest = head.bones.map((x) => new Vector3(x[2], x[3], x[4]));
    this.off = rest.map((r, i) => (this.parent[i] < 0 ? new Vector3() : r.clone().sub(rest[this.parent[i]])));
    this.wp = rest.map(() => new Vector3());
    this.wq = rest.map(() => new Quaternion());
    this.lq = rest.map(() => new Quaternion());
    const side = (n: string): string =>
      n.startsWith('left')
        ? `L_${n.slice(4)}`
        : n.startsWith('right')
          ? `R_${n.slice(5)}`
          : `C_${n[0].toUpperCase()}${n.slice(1)}`;
    this.rig = new Rig(
      (n, q) => {
        const i = this.id(side(n));
        if (i >= 0) this.lq[i].copy(q);
      },
      (p, q) => {
        this.hip.copy(p);
        this.lq[0].copy(q);
      },
    );
  }
  id(n: string): number {
    return this.names.indexOf(`J_Bip_${n}`);
  }
  at(n: string): Vector3 {
    return this.wp[this.id(n)];
  }
  apply(p: Pose): void {
    this.rig.apply(p);
    for (let i = 0; i < this.wp.length; i++) {
      const q = this.parent[i];
      if (q < 0) {
        this.wq[i].copy(this.lq[i]);
        this.wp[i].copy(this.hip);
        continue;
      }
      this.wq[i].copy(this.wq[q]).multiply(this.lq[i]);
      this.wp[i].copy(this.off[i]).applyQuaternion(this.wq[q]).add(this.wp[q]);
    }
  }
  /** Kolların göğüs ve karna göre en yakın yeri: 1'den küçükse zırhın içinde. */
  clear(): number {
    let m = 9;
    for (const s of ['L', 'R']) {
      const [a, e, h] = ['UpperArm', 'LowerArm', 'Hand'].map((n) => this.at(`${s}_${n}`));
      const pts = [a.clone().lerp(e, 0.75), e, e.clone().lerp(h, 0.5), h];
      for (const [bone, c, r] of [
        ['C_UpperChest', [0, 0.005, -0.012], [0.13, 0.15, 0.14]],
        ['C_Chest', [0, 0, -0.014], [0.108, 0.14, 0.11]],
      ] as const) {
        const i = this.id(bone);
        const inv = this.wq[i].clone().invert();
        for (const p of pts) {
          const l = p.clone().sub(this.wp[i]).applyQuaternion(inv);
          m = Math.min(m, Math.hypot((l.x - c[0]) / r[0], (l.y - c[1]) / r[1], (l.z - c[2]) / r[2]));
        }
      }
    }
    return m;
  }
}

/** Rastgele dövüş: oyunun savuruş temposuyla girdi üretir. */
function* fight(seed: number, sec: number): Generator<MotionInput> {
  let s = seed;
  const rnd = (): number => (s = (s * 16807) % 2147483647) / 2147483647;
  let [v, foe, until]: [number[], number | null, number] = [[0, 0], null, 0];
  let [cd, st, combo, dir, aim, dash, da, hurt] = [0, 99, 0, -1, 0, 0, 0, 0];
  for (let t = 0; t < sec; t += DT) {
    if (t >= until) {
      const a = rnd() * 6.283;
      v = rnd() < 0.7 ? [Math.cos(a) * 172, Math.sin(a) * 172] : [0, 0];
      foe = rnd() < 0.75 ? rnd() * 6.283 : null;
      if (rnd() < 0.3) [dash, da] = [0.15, rnd() * 6.283];
      if (rnd() < 0.2) hurt = 0.2;
      until = t + 0.15 + rnd() * 1.4;
    }
    dash -= DT;
    hurt -= DT;
    cd -= DT;
    const dur = combo === 0 ? 0.24 : 0.15;
    if (cd <= 0 && foe !== null) {
      combo = (combo + 1) % 4;
      dir = -dir;
      [aim, st, cd] = [foe, 0, 0.3 + rnd() * 0.36];
    }
    st += DT;
    const k = Math.min(1, st / dur);
    yield {
      vx: v[0],
      vy: v[1],
      slash: { t: st, dur, dir, aim, sweep: k * (2 - k), n: (combo + 3) % 4, soon: cd },
      dash: dash > 0 ? { k: 1 - dash / 0.15, a: da } : null,
      act: 'free',
      t: 0,
      hurt: Math.max(0, hurt / 0.2),
      foe,
    };
  }
}

describe('Şövalyenin hareketi', () => {
  const b = new Bones();

  it('duran pozlarda kollar gövdenin dışında', () => {
    const list: [string, Pose][] = [
      ['idle', act.idle(1)],
      ['run', act.run(0.2)],
      ['dash', act.DASH],
      ['skid', act.SKID],
      ['kneel', act.KNEEL],
      ['iai', act.IAI],
      ['raise', act.RAISE],
      ['salute', act.SALUTE],
      ['vigil', act.VIGIL(1)],
    ];
    for (const [n, p] of list) {
      b.apply(p);
      expect(b.clear(), n).toBeGreaterThan(0.95);
    }
  });

  it('rastgele dövüşte kol gövdeye girmez, hiçbir geçişte sıçramaz', () => {
    let low = 9;
    let jump = 0;
    for (const seed of [11, 29, 53]) {
      const m = new Motion();
      let prev: Vector3[] | null = null;
      for (const s of fight(seed, 25)) {
        m.update(DT, s);
        b.apply(m.pose);
        low = Math.min(low, b.clear());
        const now = ['C_Head', 'L_Hand', 'L_LowerArm', 'R_LowerArm'].map((n) => b.at(n).clone());
        if (prev) now.forEach((p, i) => (jump = Math.max(jump, p.distanceTo(prev![i]))));
        prev = now;
        expect(Object.values(m.pose).flat().every(Number.isFinite)).toBe(true);
      }
    }
    expect(low).toBeGreaterThan(0.85);
    // Karede en çok ~50 cm (atılmadan tam tura geçen kol); ışınlanma yok
    expect(jump).toBeLessThan(0.55);
  });

  it('iki el kabzadan ayrılmaz: koşarken, savururken, dönerken, atılırken', () => {
    const gap: number[] = [];
    for (const seed of [7, 19, 41]) {
      const m = new Motion();
      let since = 0;
      for (const s of fight(seed, 25)) {
        m.update(DT, s);
        b.apply(m.pose);
        // Kılıçtan kanı silkelerken tek el
        const flick = (m as unknown as { key: string }).key.startsWith('flick');
        since = flick ? 0 : since + DT;
        if (since < 0.35) continue;
        expect(m.pose.grip[0]).toBeGreaterThan(0.9);
        gap.push(b.at('L_Hand').distanceTo(b.at('R_Hand')));
      }
    }
    // Yumruklar kabzada yan yana: bilekler arası ~12 cm. Hızlı dönüşte sol el bir an geride kalabilir
    gap.sort((x, y) => x - y);
    expect(gap[gap.length >> 1]).toBeLessThan(0.17);
    expect(gap[Math.floor(gap.length * 0.98)]).toBeLessThan(0.25);
  });

  it('koşarken iki vuruş arasında kollar donmaz', () => {
    const m = new Motion();
    m.face(0);
    let still = 0;
    let worst = 0;
    let was: number[] | null = null;
    const cd = 0.66;
    for (let t = 0; t < 5; t += DT) {
      const st = t % cd;
      const n = Math.floor(t / cd);
      const dur = n % 4 === 3 ? 0.24 : 0.15;
      const k = Math.min(1, st / dur);
      m.update(DT, {
        vx: 0,
        vy: 172,
        slash: {
          t: st,
          dur,
          dir: n % 2 ? 1 : -1,
          aim: Math.PI / 2,
          sweep: k * (2 - k),
          n: n % 4,
          soon: cd - st,
        },
        dash: null,
        act: 'free',
        t: 0,
        foe: Math.PI / 2,
      });
      const p = [...m.pose.RH, ...m.pose.LH];
      const d = was ? Math.hypot(...p.map((x, i) => x - was![i])) / DT : 9;
      was = p;
      still = d < 0.12 ? still + DT : 0;
      if (t > 1) worst = Math.max(worst, still);
    }
    expect(worst).toBeLessThan(0.08);
  });

  it('kombonun son turu tam döner ve hedefe bakarak durur', () => {
    const m = new Motion();
    m.face(0);
    const slash = { dur: 0.24, dir: -1, aim: Math.PI / 2, n: 3, soon: 0.42 };
    const free = { vx: 0, vy: 0, dash: null, act: 'free' as const, t: 0, foe: Math.PI / 2 };
    for (let t = DT; t < 0.7; t += DT) {
      const k = Math.min(1, t / 0.24);
      m.update(DT, { ...free, slash: { ...slash, t, sweep: k * (2 - k), soon: 0.66 - t } });
    }
    expect(m.yaw).toBeGreaterThan(5.6);
    expect(Math.abs(Math.atan2(Math.sin(m.yaw), Math.cos(m.yaw)))).toBeLessThan(0.3);
  });
});
