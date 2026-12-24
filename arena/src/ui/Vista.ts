import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { ART, PIC, vistaKey } from '../art/gallery';
import { CITY, CLOUD, type Hour } from '../art/vista';
import { VIEW } from '../config';
import { icon } from './kit';
import { view } from './view';

type Img = Phaser.GameObjects.Image;
const cx = VIEW.w / 2;

/** Yatayda döşenen şerit: ekran ne kadar geniş olursa olsun dolar, resmin ortası ortada kalır. */
export function strip(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  scale = 1,
): Phaser.GameObjects.TileSprite {
  const W = view.w + 120;
  const k = ART[key] ?? 1;
  const o = scene.add.tileSprite(cx, 0, W, h * scale, key).setTileScale(scale / k);
  o.tilePositionX = ((w * scale) / 2 - W / 2) * (k / scale);
  return o;
}

/** Kan ayı (ya da şafak), bulutlar, gotik şehir ve dev arena: katman katman, derinlikli. */
export class Vista {
  readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly sky: Img;
  private readonly orb: Img;
  private readonly c1: Phaser.GameObjects.TileSprite;
  private readonly c2: Phaser.GameObjects.TileSprite;
  private readonly far: Phaser.GameObjects.TileSprite;
  private readonly arena: Img;
  private readonly near: Phaser.GameObjects.TileSprite;
  private readonly hill: Img;
  private readonly mist: Img[];
  private readonly ak: number;

  constructor(
    scene: Phaser.Scene,
    private readonly hour: Hour,
    /** Katmanlar depth..depth+7 arasına dizilir */
    depth = 0,
  ) {
    const V = (p: Parameters<typeof vistaKey>[0]): string => vistaKey(p, hour);
    const put = <T extends Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite>(o: T, d: number): T => {
      this.parts.push(o);
      o.setDepth(depth + d);
      return o;
    };
    const im = (key: string, x: number, d: number, s = 1): Img =>
      put(scene.add.image(x, 0, key).setScale(s / ART[key]), d);
    this.ak = ART[V('arena')];
    this.sky = im(V('sky'), cx, 0).setDisplaySize(view.w + 60, 1160);
    this.orb = im(hour === 'night' ? PIC.moon : PIC.sun, cx + 22, 1, 1.16);
    this.c1 = put(strip(scene, V('cloud'), CLOUD.w, CLOUD.h), 2);
    this.c2 = put(strip(scene, V('cloud'), CLOUD.w, CLOUD.h, 1.5), 2.1).setAlpha(0.85);
    this.far = put(strip(scene, V('far'), CITY.w, CITY.far), 3);
    this.arena = im(V('arena'), cx, 4, 0.74).setOrigin(0.5, 340 / 360);
    this.near = put(strip(scene, V('near'), CITY.w, CITY.near, 1.05), 5);
    this.mist = [-1, 1].map((d) =>
      put(icon(scene, cx + d * 190, 0, 'light'), 6)
        .setTint(hour === 'night' ? 0xc23a1a : 0xffd090)
        .setAlpha(0.34)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(SCALE.light * 5, SCALE.light * 1.6),
    );
    this.hill = im(V('hill'), cx, 7, Math.max(1, (view.w + 60) / 1100)).setOrigin(0.5, 0);
  }

  /** `tilt`: kameranın yukarı bakış payı (px), `drop`: şehrin aşağı kaydırılması. */
  update(t: number, dt: number, tilt = 0, zoom = 1, drop = 0): void {
    this.sky.y = 470 - tilt * 0.1;
    this.orb.y = (this.hour === 'night' ? 330 : 470) + tilt * 0.3;
    this.c1.y = 380 + tilt * 0.42 + drop * 0.4;
    this.c2.y = 520 + tilt * 0.55 + drop * 0.5;
    this.c1.tilePositionX += dt * 9;
    this.c2.tilePositionX += dt * 17;
    this.far.y = 704 - CITY.far / 2 + tilt * 0.8 + drop;
    this.arena.setPosition(cx, 738 + tilt * 0.95 + drop).setScale((0.74 * zoom) / this.ak);
    this.near.y = 806 - (CITY.near * 1.05) / 2 + tilt * 1.15 + drop;
    this.hill.y = 690 + tilt * 1.4 + drop;
    this.mist.forEach((m, i) =>
      m.setPosition(cx + (i ? 190 : -190) + Math.sin(t * 0.5 + i) * 40, 742 + tilt + drop),
    );
  }

  /** Ay ya da güneşin yeri (menüde başlığın arkasına alınır). */
  orbAt(x: number, y: number, s: number): void {
    this.orb.setPosition(x, y).setScale(s);
  }

  destroy(): void {
    for (const p of this.parts) p.destroy();
  }
}

/** Havada süzülen közler ya da ışık tozları. */
export class Motes {
  private readonly list: { im: Img; x: number; y: number; s: number; ph: number }[];

  constructor(
    scene: Phaser.Scene,
    n: number,
    tint: number,
    depth: number,
    private readonly up: number,
    size = 1,
  ) {
    this.list = Array.from({ length: Math.round(n * Math.min(2, view.w / VIEW.w)) }, () => ({
      im: icon(scene, 0, 0, 'light', 0.03).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth),
      x: (Math.random() - 0.5) * (view.w + 80),
      y: Math.random() * VIEW.h,
      s: (0.35 + Math.random()) * size,
      ph: Math.random() * 7,
    }));
  }

  update(t: number, dt: number): void {
    const { up } = this;
    for (const p of this.list) {
      p.y -= up * (0.4 + p.s) * dt;
      p.x += Math.sin(t * 0.9 + p.ph) * 16 * dt + up * 0.12 * dt;
      if (p.y < -10) {
        p.y = VIEW.h + 10;
        p.x = (Math.random() - 0.5) * (view.w + 80);
      }
      p.im
        .setPosition(cx + p.x, p.y)
        .setScale(SCALE.light * 0.075 * p.s)
        .setAlpha(0.55 + 0.45 * Math.sin(t * 5 + p.ph * 3));
    }
  }

  destroy(): void {
    for (const p of this.list) p.im.destroy();
  }
}
