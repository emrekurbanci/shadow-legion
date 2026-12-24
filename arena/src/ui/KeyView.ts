import type Phaser from 'phaser';
import { ART, PIC } from '../art/gallery';
import { KEY } from '../art/keyart';

type Img = Phaser.GameObjects.Image;

/** Resmi ince şeritlere böler; şeritler uca doğru artan bir dalgayla kayar. Saç rüzgârda böyle uçuşur. */
class Wave {
  private readonly parts: { im: Img; at: number }[] = [];

  constructor(
    scene: Phaser.Scene,
    private readonly box: Phaser.GameObjects.Container,
    key: string,
    private readonly axis: 'x' | 'y',
    n: number,
    /** Yerinden oynamayan bölge ve genlik */
    private readonly still: (at: number) => number,
  ) {
    const k = ART[key];
    const tex = scene.textures.get(key);
    const full = axis === 'x' ? KEY.w : KEY.h;
    const step = full / n;
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * step * k);
      // Bir piksel bindirme: aralarda çizgi görünmesin
      const size = Math.min(Math.ceil(step * k) + 1, Math.floor(full * k) - a);
      const f = `${axis}${i}`;
      if (!tex.has(f))
        if (axis === 'x') tex.add(f, 0, a, 0, size, Math.floor(KEY.h * k));
        else tex.add(f, 0, 0, a, Math.floor(KEY.w * k), size);
      const im = scene.add
        .image(axis === 'x' ? a / k - KEY.ox : -KEY.ox, axis === 'x' ? -KEY.oy : a / k - KEY.oy, key, f)
        .setOrigin(0)
        .setScale(1 / k);
      this.box.add(im);
      this.parts.push({ im, at: (i + 0.5) * step - (axis === 'x' ? KEY.ox : KEY.oy) });
    }
  }

  update(t: number, wind: number): void {
    for (const { im, at } of this.parts) {
      const amp = this.still(at) * wind;
      const v = amp * (Math.sin(t * 2.1 + at * 0.017) * 0.7 + Math.sin(t * 3.7 + at * 0.031) * 0.3);
      if (this.axis === 'x') im.y = -KEY.oy + v;
      else im.x = -KEY.ox + v;
    }
  }
}

/** Kapaktaki şövalye: saçı uçuşur, gözünü kırpar, nefes alır, kılıcı parlar. */
export class KeyView {
  readonly box: Phaser.GameObjects.Container;
  private readonly back: Wave;
  private readonly front: Wave;
  private readonly lids: Img;
  private readonly sword: Img;
  private readonly base: number;

  constructor(scene: Phaser.Scene, x: number, y: number, scale: number) {
    this.base = scale;
    this.box = scene.add.container(x, y).setScale(scale);
    const im = (key: string, ox: number, oy: number): Img => {
      const o = scene.add
        .image(-ox, -oy, key)
        .setOrigin(0)
        .setScale(1 / ART[key]);
      this.box.add(o);
      return o;
    };
    this.back = new Wave(
      scene,
      this.box,
      PIC.back,
      'x',
      34,
      (at) => Math.pow(Math.max(0, -at - 40) / 290, 1.4) * 15,
    );
    im(PIC.body, KEY.ox, KEY.oy);
    this.lids = im(PIC.lids, 80, 30).setVisible(false);
    this.front = new Wave(
      scene,
      this.box,
      PIC.front,
      'y',
      34,
      (at) => Math.pow(Math.max(0, at - 30) / 200, 1.3) * 7,
    );
    this.sword = im(PIC.sword, KEY.ox, KEY.oy);
  }

  /** `blink` verilmezse kendiliğinden kırpar. */
  update(t: number, wind = 1, blink?: boolean): void {
    this.back.update(t, wind);
    this.front.update(t + 0.6, wind);
    const c = t % 4.7;
    this.lids.setVisible(blink ?? (c < 0.11 || (c > 0.24 && c < 0.32 && Math.floor(t / 4.7) % 3 === 0)));
    const b = Math.sin(t * 1.35);
    this.box.setScale(this.base * (1 + b * 0.0035));
    this.sword.y = -KEY.oy + b * 1.4;
  }
}
