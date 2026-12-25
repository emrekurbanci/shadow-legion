import type Phaser from 'phaser';
import binUrl from '../assets/hero.bin?url';
import texUrl from '../assets/hero.webp?url';
import { cut, DASH, E } from '../hero3d/act';
import { holdOf, type ArmId } from '../hero3d/arms';
import { HeroModel, loadHero, type HeroFile } from '../hero3d/Model';
import { breeze, Motion, UPM, type MotionInput } from '../hero3d/motion';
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

const KEY = 'hero3d';
/** Atılmanın dört gölgesi ve gölge ikizin duruşu */
const GHOSTS = 5;

export interface HeroInput extends MotionInput {
  x: number;
  y: number;
  glow: number;
}

/** Gerçek zamanlı 3B şövalye. Kendi küçük tuvaline çizilir, oyunda tek resim gibi durur. */
export class Hero3D {
  readonly model: HeroModel;
  readonly im: Phaser.GameObjects.Image;
  private readonly src: Phaser.Textures.TextureSource;
  private readonly px: number;
  private readonly motion = new Motion();
  private time = 0;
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
    /** Ayna Şövalye: gece renkleri */
    dark = false,
  ) {
    this.px = px;
    this.model = new HeroModel(file!, px * k, UPM);
    if (dark) {
      const m = this.model;
      m.dark = true;
      [m.rim1C[0], m.rim1C[1], m.rim1C[2]] = [1, 0.16, 0.42];
      [m.rim2C[0], m.rim2C[1], m.rim2C[2]] = [0.62, 0.3, 1];
    }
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

  /** Eldeki silahı değiştirir; null Ula'dır. Değiştiyse true. */
  wield(id: ArmId | null): boolean {
    if (this.model.arm === id) return false;
    this.model.arm = id;
    this.motion.hold = holdOf(id);
    return true;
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
      [cut(-70, -1, 0.8), 1.2],
    ];
    const keys = list.map(([p, yaw], i) => {
      const key = `${this.key}p${i}`;
      m.reset();
      m.roll = 0;
      m.wind.set(-14, 2, 0);
      for (let k = 0; k < 24; k++) m.step(1 / 60, p, yaw, 0, 0);
      m.draw(this.px * 0.52);
      const c = m.canvas;
      // Silah değişince aynı doku yeniden boyanır
      const { textures } = this.scene;
      const t = textures.exists(key)
        ? (textures.get(key) as Phaser.Textures.CanvasTexture)
        : textures.createCanvas(key, c.width >> 1, c.height >> 1)!;
      const x = t.getContext();
      x.clearRect(0, 0, c.width, c.height);
      x.drawImage(c, 0, 0, c.width >> 1, c.height >> 1);
      t.refresh();
      return key;
    });
    m.reset();
    for (const k of keys) if (!this.extra.includes(k)) this.extra.push(k);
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
    this.motion.face(yaw);
  }
  reset(): void {
    this.model.reset();
  }

  update(dt: number, s: HeroInput): void {
    this.im.setPosition(s.x, s.y);
    this.time += dt;
    const a = this.motion;
    a.update(dt, s);

    this.hot += ((a.live ? 1.1 : 0) - this.hot) * Math.min(1, dt * (a.live ? 40 : 7));
    const m = this.model;
    m.glow = s.glow + this.hot;
    breeze(m.wind, a.go, s.vx, s.vy, this.time);
    if (s.act === 'raise') m.wind.set(0, 15 * E.io(s.t), 0);
    m.roll = a.roll;
    m.step(dt, a.pose, a.yaw, s.x / UPM, s.y / UPM);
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
