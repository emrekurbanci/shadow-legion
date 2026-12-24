import type Phaser from 'phaser';
import binUrl from '../assets/hero.bin?url';
import texUrl from '../assets/hero.webp?url';
import { blend, cut, DASH, E, IAI, idle, KNEEL, RAISE, run, UPPER, whirl } from '../hero3d/act';
import { HeroModel, loadHero, type HeroFile } from '../hero3d/Model';
import type { Pose } from '../hero3d/rig';

let file: HeroFile | null = null;
/** Model hazır mı; değilse (eski tarayıcı) iki boyutlu şövalyeye dönülür. */
export const hero3dReady = (): boolean => file !== null;
export const heroFile = (): HeroFile | null => file;
export async function preloadHero(): Promise<void> {
  try {
    if (!document.createElement('canvas').getContext('webgl2')) return;
    file = await loadHero(binUrl, texUrl);
  } catch {
    file = null;
  }
}

/** Metre başına oyun birimi: şövalye ~130 birim boyunda */
const UPM = 80;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const KEY = 'hero3d';
const GHOSTS = 4;

export interface Slash {
  /** Savuruş başlayalı geçen süre, süresi, yönü (+1 saat yönü), hedef açı, namlunun şimdiki açısı */
  t: number;
  dur: number;
  dir: number;
  aim: number;
  blade: number;
  full: boolean;
  /** Sonraki savuruşa kalan (hedef yakındaysa) */
  soon: number;
}
export interface HeroInput {
  x: number;
  y: number;
  vx: number;
  vy: number;
  slash: Slash | null;
  /** Atılma ilerlemesi 0..1 ve açısı */
  dash: { k: number; a: number } | null;
  act: 'free' | 'dead' | 'raise' | 'iai';
  /** Özel hareketin ilerlemesi 0..1 */
  t: number;
  glow: number;
  hurt?: number;
}

/** Gerçek zamanlı 3B şövalye. Kendi küçük tuvaline çizilir, oyunda tek resim gibi durur. */
export class Hero3D {
  readonly model: HeroModel;
  readonly im: Phaser.GameObjects.Image;
  private readonly src: Phaser.Textures.TextureSource;
  private readonly px: number;
  private yaw = 0.6;
  private phase = 0;
  private time = 0;
  private go = 0;
  private cur: Pose = idle(0);
  private hot = 0;
  private readonly shots: { tex: Phaser.Textures.CanvasTexture; key: string }[] = [];
  private static serial = 0;
  private readonly key: string;

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number,
    px: number,
    /** Görünür büyütme: ara sahnelerde yakın plan */
    readonly k = 1,
  ) {
    this.px = px;
    this.model = new HeroModel(file!, px * k, UPM);
    const c = this.model.canvas;
    // Tek dokuyu paylaşan iki şövalye olmasın
    this.key = `${KEY}${Hero3D.serial++}`;
    const tex = scene.textures.create(this.key, c as unknown as HTMLImageElement, c.width, c.height)!;
    tex.add('__BASE', 0, 0, 0, c.width, c.height);
    this.src = tex.source[0];
    this.im = scene.add
      .image(0, 0, this.key)
      .setOrigin(this.model.ox, this.model.oy)
      .setScale(1 / px)
      .setDepth(depth);
  }

  /** Atılma gölgeleri için o anki görüntünün yarı boy kopyası. */
  ghost(i: number): string {
    const c = this.model.canvas;
    let s = this.shots[i % GHOSTS];
    if (!s) {
      const key = `${this.key}g${i % GHOSTS}`;
      s = { key, tex: this.scene.textures.createCanvas(key, c.width >> 1, c.height >> 1)! };
      this.shots[i % GHOSTS] = s;
    }
    const x = s.tex.getContext();
    x.clearRect(0, 0, c.width, c.height);
    x.drawImage(c, 0, 0, c.width >> 1, c.height >> 1);
    s.tex.refresh();
    return s.key;
  }
  /** Ultide kesik uçlarında bir görünüp kaybolan iki hazır duruş (sağa bakar). */
  poses(): string[] {
    const m = this.model;
    const list: [Pose, number][] = [
      [DASH, 1.45],
      [cut(-60, -1, 0.75), 1.2],
    ];
    const keys = list.map(([p, yaw], i) => {
      const key = `${this.key}p${i}`;
      m.reset();
      m.wind.set(-14, 2, 0);
      for (let k = 0; k < 24; k++) m.step(1 / 60, p, yaw, 0, 0);
      m.draw(this.px * 0.52);
      const c = m.canvas;
      const t = this.scene.textures.createCanvas(key, c.width >> 1, c.height >> 1)!;
      t.getContext().drawImage(c, 0, 0, c.width >> 1, c.height >> 1);
      t.refresh();
      return key;
    });
    m.reset();
    this.extra.push(...keys);
    return keys;
  }
  private readonly extra: string[] = [];
  get ghostScale(): number {
    return 2 / this.px;
  }

  setVisible(on: boolean): void {
    this.im.setVisible(on);
  }
  setDepth(d: number): void {
    this.im.setDepth(d);
  }
  face(yaw: number): void {
    this.yaw = yaw;
  }
  reset(): void {
    this.model.reset();
  }

  update(dt: number, s: HeroInput): void {
    this.im.setPosition(s.x, s.y);
    this.time += dt;
    const spd = Math.hypot(s.vx, s.vy);
    const moving = spd > 12;
    this.go += ((moving ? Math.min(1.25, spd / 172) : 0) - this.go) * Math.min(1, dt * 13);
    const mv = Math.atan2(s.vx, s.vy);
    const q = s.slash;
    const live = q !== null && q.t < q.dur;
    const near = q !== null && (q.t < q.dur + 0.2 || q.soon < 0.12);

    // Gövdenin baktığı yön
    let want = this.yaw;
    let rate = 13;
    const yawOf = (a: number): number => Math.atan2(Math.cos(a), Math.sin(a));
    if (s.dash) {
      want = yawOf(s.dash.a);
      rate = 60;
    } else if (q && near) {
      want = q.full && live ? yawOf(q.blade) - (52 * Math.PI) / 180 : yawOf(q.aim);
      rate = live ? 70 : 26;
    } else if (moving) want = mv;
    this.yaw += wrap(want - this.yaw) * (1 - Math.exp(-dt * rate));

    // Bacaklar: gittiği yöne koşar, gövde başka yere bakabilir
    let base: Pose;
    if (this.go > 0.02) {
      let d = wrap(mv - this.yaw);
      let back = false;
      if (Math.abs(d) > 1.85) {
        d = wrap(d + Math.PI);
        back = true;
      }
      if (!moving) d = 0;
      this.phase += ((back ? -1 : 1) * dt * spd) / UPM / 1.62;
      const r = turn(run(this.phase, back ? 0.05 : 0.5), d);
      base = this.go > 0.98 ? r : blend(idle(this.time), r, E.io(this.go));
    } else base = idle(this.time);

    let to = base;
    let snap = 26;
    if (s.act === 'dead') {
      to = blend(base, KNEEL, E.io(s.t));
      snap = 14;
    } else if (s.act === 'raise') {
      to = blend(base, RAISE, E.over(s.t));
      snap = 40;
    } else if (s.act === 'iai') {
      to = blend(IAI, base, E.io(s.t));
      snap = 60;
    } else if (s.dash) {
      to = DASH;
      snap = 60;
    } else if (q && (live || q.t < q.dur + 0.26 || q.soon < 0.12)) {
      let c: Pose;
      let w = 1;
      if (q.full && live) c = whirl(q.t / q.dur);
      else {
        // Namlunun hedefe göre açısı; + sol
        let deg = (-wrap(q.blade - q.aim) * 180) / Math.PI;
        let k = Math.min(1, q.t / q.dur);
        let dir = q.dir;
        if (!live && q.soon < 0.12) {
          // Gerilme: bir sonraki savuruşun başına çekilir
          dir = -q.dir;
          deg = dir * 84;
          k = 0;
          w = E.out(1 - q.soon / 0.12);
        } else if (!live) {
          deg = -q.dir * 86;
          w = 1 - E.io((q.t - q.dur - 0.06) / 0.2);
        }
        c = cut(deg * 1.2, dir, k);
      }
      snap = live ? 200 : 34;
      // Koşarken yalnız üst gövde savurur
      const legs = E.io(this.go * 1.4);
      const full = blend(base, c, w * (1 - legs));
      to = { ...full };
      for (const f of UPPER) to[f] = base[f].map((x, i) => x + (c[f][i] - x) * w);
    }
    if (s.hurt && s.hurt > 0) {
      const h = s.hurt;
      to = {
        ...to,
        chest: [to.chest[0] - 0.4 * h, to.chest[1], to.chest[2] + 0.2 * h],
        head: [to.head[0] - 0.3 * h, to.head[1], to.head[2]],
      };
    }
    this.cur = dt > 0 ? blend(this.cur, to, 1 - Math.exp(-dt * snap)) : this.cur;

    this.hot += ((live ? 1.1 : 0) - this.hot) * Math.min(1, dt * (live ? 40 : 7));
    const m = this.model;
    m.glow = s.glow + this.hot;
    // Koşarken pelerin arkaya uçar, durunca yana savrulur
    const g = Math.min(1, this.go);
    const u = Math.sin(this.time * 0.9);
    m.wind.set(
      (1 - g) * (8.5 + 3.5 * u) - g * Math.sin(mv) * 9,
      1.2 + 3.4 * g + 0.8 * u,
      -1.5 * (1 - g) - g * Math.cos(mv) * 9,
    );
    if (s.act === 'raise') m.wind.set(0, 15 * E.io(s.t), 0);
    m.step(dt, this.cur, this.yaw, s.x / UPM, s.y / UPM);
    m.draw(Math.max(0.8, this.px * this.k * 0.52));
    this.src.update();
  }

  destroy(): void {
    this.im.destroy();
    for (const g of this.shots) if (g) this.scene.textures.remove(g.key);
    for (const k of this.extra) this.scene.textures.remove(k);
    this.scene.textures.remove(this.key);
    this.model.destroy();
  }
}

/** Ayakları ve kalçayı `d` kadar döndürür: yana ve çapraz koşu. */
function turn(p: Pose, d: number): Pose {
  if (Math.abs(d) < 0.01) return p;
  const c = Math.cos(d);
  const n = Math.sin(d);
  const r = (f: number[]): number[] => [f[0] * c + f[2] * n, f[1], -f[0] * n + f[2] * c];
  return {
    ...p,
    RF: r(p.RF),
    LF: r(p.LF),
    RFr: [p.RFr[0], p.RFr[1] + d, 0],
    LFr: [p.LFr[0], p.LFr[1] + d, 0],
    hipR: [p.hipR[0] * c, p.hipR[1] + d * 0.55, p.hipR[2] - p.hipR[0] * n * 0.6],
    chest: [p.chest[0], p.chest[1] - d * 0.55, p.chest[2]],
  };
}
