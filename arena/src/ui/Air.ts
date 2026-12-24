import Phaser from 'phaser';
import { ATLAS, SCALE } from '../art/atlas';
import type { ArenaDef } from '../arenas';

type Img = Phaser.GameObjects.Image;
const wrap = (v: number, r: number): number => ((((v + r) % (2 * r)) + 2 * r) % (2 * r)) - r;

/** Arenanın havası: uçuşan yapraklar, tozlar ya da közler; gündüz yerde süzülen bulut gölgeleri. */
export class Air {
  private readonly bits: { im: Img; x: number; y: number; vx: number; vy: number; s: number; ph: number }[] =
    [];
  private readonly clouds: { im: Img; x: number; y: number; s: number }[] = [];
  private kind: ArenaDef['air'] = 'ember';

  constructor(
    private readonly scene: Phaser.Scene,
    a: ArenaDef,
    private readonly top: number,
    private readonly floor: number,
    /** Zayıf cihazda azalır */
    private readonly k = 1,
  ) {
    this.set(a);
  }

  /** Yer değişince (şafak sökünce) havayı yeniden kurar. */
  set(a: ArenaDef): void {
    for (const b of [...this.bits, ...this.clouds]) b.im.destroy();
    this.bits.length = this.clouds.length = 0;
    this.kind = a.air;
    const petal = a.air === 'petal';
    const n = Math.round((petal ? 34 : a.air === 'dust' ? 26 : 20) * this.k);
    for (let i = 0; i < n; i++) {
      const im = this.scene.add.image(0, 0, ATLAS, petal ? 'petal' : 'light').setDepth(this.top);
      if (!petal) im.setTint(a.air === 'dust' ? 0xfff2c0 : 0xff8a3a).setBlendMode(Phaser.BlendModes.ADD);
      const r = Math.random;
      this.bits.push({
        im,
        x: (r() - 0.5) * 2400,
        y: (r() - 0.5) * 2400,
        vx: petal ? 34 + 42 * r() : (r() - 0.5) * 14,
        vy: petal ? 30 + 34 * r() : a.air === 'dust' ? -5 - 9 * r() : -16 - 26 * r(),
        s: petal ? 0.75 + 0.75 * r() : a.air === 'dust' ? 0.03 + 0.03 * r() : 0.022 + 0.03 * r(),
        ph: r() * 9,
      });
    }
    if (!a.bright) return;
    for (let i = 0; i < 3; i++)
      this.clouds.push({
        im: this.scene.add.image(0, 0, ATLAS, 'light').setTint(0x123052).setAlpha(0.24).setDepth(this.floor),
        x: (i - 1) * 620 + 90,
        y: (i % 2 ? 1 : -1) * 340,
        s: 5.5 + i * 1.4,
      });
  }

  update(t: number, dt: number, cx: number, cy: number, hw: number, hh: number): void {
    const [rw, rh] = [hw + 40, hh + 40];
    for (const b of this.bits) {
      const sway = Math.sin(t * 1.7 + b.ph);
      b.x += (b.vx + sway * 18) * dt;
      b.y += (b.vy + Math.cos(t * 1.3 + b.ph) * 8) * dt;
      b.im.setPosition(cx + wrap(b.x - cx, rw), cy + wrap(b.y - cy, rh));
      const s = SCALE[this.kind === 'petal' ? 'petal' : 'light'] * b.s;
      if (this.kind === 'petal')
        // Takla atarak düşer
        b.im
          .setScale(s, s * (0.25 + 0.75 * Math.abs(Math.sin(t * 2.6 + b.ph))))
          .setRotation(t * 0.8 + b.ph * 2 + sway);
      else b.im.setScale(s).setAlpha(0.45 + 0.4 * Math.sin(t * 2.2 + b.ph * 3));
    }
    for (const c of this.clouds) {
      c.x += 15 * dt;
      c.y += 5 * dt;
      c.im.setPosition(wrap(c.x, 1050), wrap(c.y, 900)).setScale(SCALE.light * c.s, SCALE.light * c.s * 0.7);
    }
  }
}
