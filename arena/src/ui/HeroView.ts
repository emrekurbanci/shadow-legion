import Phaser from 'phaser';
import type { ArmId } from '../hero3d/arms';
import { ATLAS, SCALE } from '../art/atlas';
import { ARM, anchors, CAPE, FRAMES, joint, MANE, poseOf, type Mode } from '../art/heroine';
import { TEX } from '../art/scenery';
import { noTint } from './view';

/** Kumaş/saç: uçları serbest bir nokta zinciri (verlet). Dünya biriminde yaşar, bu yüzden koşarken arkada savrulur. */
class Strand {
  readonly x: Float32Array;
  readonly y: Float32Array;
  private readonly px: Float32Array;
  private readonly py: Float32Array;
  private fresh = true;

  constructor(
    readonly n: number,
    readonly seg: number,
  ) {
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.px = new Float32Array(n);
    this.py = new Float32Array(n);
  }

  /** `back`: gövdenin arkası (-1/+1), `cx`: gövdenin ortası; `wind` yatay itiş. */
  step(
    dt: number,
    ax: number,
    ay: number,
    back: number,
    cx: number,
    wind: number,
    grav: number,
    stiff: number,
    /** Arkaya açılma: pelerin geniş, saç sırta yakın durur */
    lift: number,
  ): void {
    const { x, y, px, py, n, seg } = this;
    // Işınlanma ya da ilk kare: zinciri sakince asılı kur
    if (this.fresh || Math.hypot(ax - x[0], ay - y[0]) > 220) {
      this.fresh = false;
      for (let i = 0; i < n; i++) {
        x[i] = px[i] = ax + back * i * seg * 0.35;
        y[i] = py[i] = ay + i * seg * 0.93;
      }
    }
    const damp = Math.pow(0.055, dt);
    const g = grav * dt * dt;
    for (let i = 1; i < n; i++) {
      const vx = (x[i] - px[i]) * damp;
      const vy = (y[i] - py[i]) * damp;
      px[i] = x[i];
      py[i] = y[i];
      x[i] += vx + (wind + back * 340 * lift) * dt * dt * (0.5 + i / n);
      y[i] += vy + g;
    }
    x[0] = px[0] = ax;
    y[0] = py[0] = ay;
    for (let it = 0; it < 5; it++) {
      for (let i = 1; i < n; i++) {
        const dx = x[i] - x[i - 1];
        const dy = y[i] - y[i - 1];
        const d = Math.hypot(dx, dy) || 0.001;
        const k = (d - seg) / d;
        if (i === 1) {
          x[i] -= dx * k;
          y[i] -= dy * k;
        } else {
          x[i] -= dx * k * 0.6;
          y[i] -= dy * k * 0.6;
          x[i - 1] += dx * k * 0.4;
          y[i - 1] += dy * k * 0.4;
        }
      }
      // Dibi gövdenin arkasına yatık durur
      x[1] += (ax + back * seg * lift - x[1]) * stiff;
      y[1] += (ay + seg * 0.86 - y[1]) * stiff;
      x[0] = ax;
      y[0] = ay;
    }
    // Gövdenin önüne geçmesin
    for (let i = 1; i < n; i++) {
      const over = (x[i] - cx) * -back - 1;
      if (over > 0) x[i] += back * over * 0.35;
    }
  }
}

export interface HeroState {
  x: number;
  y: number;
  face: number;
  mode: Mode;
  /** Döngüsel pozlarda faz, geçiş pozlarında 0..1 ilerleme */
  t: number;
  /** Kılıcın dünya açısı ve savruluyor mu */
  blade: number;
  live: boolean;
  /** Savuruşun yönü: tek ağızlı silahın ağzı o yana bakar */
  turn?: number;
  alpha?: number;
  tint?: number;
  add?: boolean;
  wind?: number;
}

type Rope = Phaser.GameObjects.Rope;

/** Şövalye: gövde karesi + canlı pelerin ve saç + kılıcı tutan kol. */
export class HeroView {
  private readonly body: Phaser.GameObjects.Image;
  private readonly upper: Phaser.GameObjects.Image;
  private readonly fore: Phaser.GameObjects.Image;
  readonly sword: Phaser.GameObjects.Image;
  private readonly ropes: { r: Rope; s: Strand; tex: number }[] = [];
  private readonly parts: (Phaser.GameObjects.Image | Rope)[];
  private readonly anch = new Map<string, ReturnType<typeof anchors>>();
  private hx = 8;
  private hy = -46;
  private wobble = 0;
  private tint = 0xffffff;

  constructor(
    scene: Phaser.Scene,
    private depth: number,
    /** Dünyadaki büyüklük */
    private readonly k = 1,
  ) {
    const im = (f: string, d: number): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, ATLAS, f).setDepth(depth + d);
    if (!noTint(scene)) {
      for (const [tex, size, d] of [
        [TEX.cape, CAPE, 0.02],
        [TEX.mane, MANE, 0.04],
      ] as const) {
        const n = 8;
        const pts = Array.from({ length: n }, (_, i) => new Phaser.Math.Vector2(0, i * 10));
        const r = scene.add.rope(0, 0, tex, undefined, pts, false).setDepth(depth + d);
        this.ropes.push({ r, s: new Strand(n, ((size.h - 3) * k) / (n - 1)), tex: 2 });
      }
    }
    this.body = im('idle_0', 0.06);
    this.upper = im('arm_u', 0.08);
    this.sword = im('ula', 0.1);
    this.fore = im('arm_f', 0.12);
    this.parts = [...this.ropes.map((q) => q.r), this.body, this.upper, this.sword, this.fore];
    for (const m of Object.keys(FRAMES) as Mode[])
      for (let i = 0; i < FRAMES[m]; i++) this.anch.set(`${m}_${i}`, anchors(poseOf(m, i)));
  }

  /** Eldeki silahın karesi */
  private held = 'ula';
  wield(id: ArmId | null): boolean {
    const f = id ? `arm_${id}` : 'ula';
    if (f === this.held) return false;
    this.held = f;
    this.sword.setFrame(f);
    return true;
  }

  setVisible(on: boolean): void {
    for (const p of this.parts) p.setVisible(on);
  }

  destroy(): void {
    for (const p of this.parts) p.destroy();
  }

  setDepth(d: number): void {
    if (d === this.depth) return;
    const by = d - this.depth;
    this.depth = d;
    for (const p of this.parts) p.setDepth(p.depth + by);
  }

  /** Gövde karesinin adı (atılma gölgesi için). */
  frame = 'idle_0';

  update(dt: number, s: HeroState): void {
    const { k, depth } = this;
    const f = s.face < 0 ? -1 : 1;
    const n = FRAMES[s.mode];
    const loop = s.mode === 'run' || s.mode === 'idle';
    const i = loop ? Math.floor((s.t - Math.floor(s.t)) * n) % n : Math.min(n - 1, Math.round(s.t * (n - 1)));
    this.frame = `${s.mode}_${i}`;
    const a = this.anch.get(this.frame)!;
    const q = SCALE.idle_0 * k;
    this.body
      .setFrame(this.frame)
      .setPosition(s.x, s.y)
      .setScale(q * f, q);

    // Kol: savururken kılıcı izler, boştayken yanda taşır
    const [sx, sy] = a.shoulder;
    const la = Math.atan2(Math.sin(s.blade), Math.cos(s.blade) * f);
    this.wobble += dt;
    let tx: number;
    let ty: number;
    if (s.live) {
      tx = 3 + Math.cos(la) * 17;
      ty = sy + 12 + Math.sin(la) * 19;
    } else if (s.mode === 'dash') {
      tx = sx - 20;
      ty = sy + 8;
    } else {
      const sw = s.mode === 'run' ? Math.sin(s.t * Math.PI * 2) * 3 : Math.sin(this.wobble * 2) * 0.6;
      tx = sx + (s.mode === 'run' ? -7 : 9) + sw;
      ty = sy + 19;
    }
    // Savuruşta anında, dönüşte yumuşak
    const ease = s.live ? 1 : Math.min(1, dt * 14);
    this.hx += (tx - this.hx) * ease;
    this.hy += (ty - this.hy) * ease;
    const reach = ARM.upper + ARM.fore - 0.4;
    let dx = this.hx - sx;
    let dy = this.hy - sy;
    const d = Math.hypot(dx, dy) || 1;
    if (d > reach) {
      dx *= reach / d;
      dy *= reach / d;
    }
    const [ex, ey] = joint(sx, sy, sx + dx, sy + dy, ARM.upper, ARM.fore, -1);
    const put = (
      im: Phaser.GameObjects.Image,
      x: number,
      y: number,
      r: number,
      name: string,
      z = 1,
    ): void => {
      const w = SCALE[name] * k * z;
      im.setPosition(s.x + x * k * f, s.y + y * k)
        .setRotation(r * f)
        .setScale(w * f, w);
    };
    put(this.upper, sx, sy, Math.atan2(ey - sy, ex - sx), 'arm_u');
    put(this.fore, ex, ey, Math.atan2(sy + dy - ey, sx + dx - ex), 'arm_f');
    put(this.sword, sx + dx, sy + dy, la, this.held, 0.94);
    this.sword.setFlipY((s.turn ?? 1) * f < 0);
    // Kılıç yukarı/arkaya uzanınca kol ve kılıç gövdenin arkasında kalır
    const behind = s.live ? Math.sin(la) < -0.55 || Math.cos(la) < -0.75 : s.mode === 'dash';
    this.upper.setDepth(depth + (behind ? 0.05 : 0.08));
    this.sword.setDepth(depth + (behind ? 0.03 : 0.1));
    this.fore.setDepth(depth + (behind ? 0.045 : 0.12));

    // Pelerin ve saç
    const h = Math.min(dt, 1 / 30);
    const gust = (s.wind ?? 0) + Math.sin(this.wobble * 2.3) * 60 + Math.sin(this.wobble * 5.1 + 1) * 35;
    this.ropes.forEach(({ r, s: st }, j) => {
      const [ax, ay] = j === 0 ? a.collar : a.nape;
      if (h > 0)
        st.step(
          h,
          s.x + ax * k * f,
          s.y + (ay + (j ? 1 : 0)) * k,
          -f,
          s.x + (j ? -2 : -1) * k * f,
          -f * gust * k,
          (j ? 640 : 760) * k,
          j ? 0.3 : 0.2,
          j ? 0.2 : 0.5,
        );
      r.setPosition(s.x, s.y).setScale(k / 2);
      const p = r.points as Phaser.Math.Vector2[];
      for (let m = 0; m < p.length; m++) p[m].set(((st.x[m] - s.x) * 2) / k, ((st.y[m] - s.y) * 2) / k);
      r.setDirty();
      if (r.flipX !== f > 0) r.setFlipX(f > 0);
    });

    const al = s.alpha ?? 1;
    const tint = s.tint ?? 0xffffff;
    const mode = s.add ? Phaser.TintModes.ADD : Phaser.TintModes.MULTIPLY;
    for (const im of [this.body, this.upper, this.sword, this.fore])
      im.setAlpha(al).setTint(tint).setTintMode(mode);
    for (const { r } of this.ropes) r.setAlpha(al).setTintMode(mode);
    if (tint !== this.tint) {
      this.tint = tint;
      for (const { r } of this.ropes) r.setColors(tint);
    }
  }
}
