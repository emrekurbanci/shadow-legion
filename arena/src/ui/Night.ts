import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { VIEW } from '../config';
import { save } from '../save';
import { dye, type SuitId } from '../suits';
import { VIGIL } from '../hero3d/act';
import { armOf, holdOf, type ArmId, type Hold } from '../hero3d/arms';
import { HeroModel, type HeroFile } from '../hero3d/Model';
import { heroFile } from './Hero3D';
import { icon } from './kit';
import { view } from './view';

type Img = Phaser.GameObjects.Image;

/** WebGL2'siz aygıtta duran şövalyenin hazır resimleri; yalnız gerekince iner */
const STILL = import.meta.glob<string>('../assets/stand/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});

/** Kızıl aylı gök, gotik şehir ve kayan bulutlar (boyalı resimler: forge3d/arena/sky.c). */
export class Night {
  private readonly sky: Img;
  private readonly city: Img;
  private readonly far: Phaser.GameObjects.TileSprite;
  private readonly near: Phaser.GameObjects.TileSprite;

  constructor(
    scene: Phaser.Scene,
    depth: number,
    /** Ay ekranın ortasından bu kadar sağda durur */
    private readonly shift = 0,
  ) {
    // Resimler 1600x1000 birimlik ekrana göre; daha geniş ya da uzun ekranda büyütülür
    const { cx, cy: mid, wide } = VIEW;
    const z = view.h / (wide ? 960 : VIEW.h);
    const k = Math.max(z, (view.w + 40 + shift * 2) / 1600);
    this.sky = scene.add
      .image(cx, 0, 'sky')
      .setOrigin(0.5, 0.33)
      .setScale(k / 1.2)
      .setPosition(cx + shift, view.top + 330 * z * (wide ? 1.32 : 1))
      .setDepth(depth);
    const u = wide ? z : 1;
    const strip = (y: number, a: number, d: number, s: number): Phaser.GameObjects.TileSprite =>
      scene.add
        .tileSprite(cx, wide ? view.top + y * z : mid + (y - mid) * z, view.w + 40, 300 * u, 'cloud')
        .setAlpha(a)
        .setTileScale(s * u, u)
        .setDepth(depth + d);
    this.far = strip(610, 0.75, 0.1, 1);
    this.city = scene.add
      .image(cx, view.bottom + 50 * u, 'city')
      .setOrigin(0.5, 1)
      .setScale(Math.max(z, (view.w + 40) / 1600) / 1.2)
      .setDepth(depth + 0.2);
    this.near = strip(800, 0.8, 0.3, 1.25);
  }

  /** `drift`: ağır kamera salınımı (birim). */
  update(t: number, drift = 0): void {
    this.sky.x = VIEW.cx + this.shift + drift * 0.15;
    this.city.x = VIEW.cx + drift * 0.5;
    this.far.tilePositionX = t * 7 - drift * 0.3;
    this.near.tilePositionX = t * 19 - drift;
  }
}

/** Menüde duran üç boyutlu şövalye: saçı ve pelerini rüzgârda. Kendi tuvaline çizilir. */
export class Stand {
  readonly im: Img | null = null;
  private readonly model: HeroModel | null = null;
  private readonly src: Phaser.Textures.TextureSource | null = null;
  private readonly line: number = 1;
  private t = 0;
  private skip = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    /** Metre başına birim */
    upm: number,
    depth: number,
    /** Bakış açısı; giyinme odasında parmakla döner */
    public yaw = 0.2,
  ) {
    const f: HeroFile | null = heroFile();
    if (!f) {
      // Yüklenene dek boş kare; metresi 593 piksel
      this.im = scene.add
        .image(x, y, '__DEFAULT')
        .setOrigin(0.46, 0.9235)
        .setScale(upm / 593)
        .setDepth(depth)
        .setVisible(false);
      this.wield(armOf(save.gear.worn[0]));
      return;
    }
    const px = Math.min((1.5 * view.k) / view.s, view.k * 0.75);
    this.line = px;
    const m = new HeroModel(f, px, upm, 0.07, { w: 2.6, up: 2.02, down: 0.32 });
    this.model = m;
    m.suit = dye(save.suit);
    this.wield(armOf(save.gear.worn[0]));
    // Ay arkada: gövdenin yarısı gölgede, kenarları kızıl parlar
    m.light.set(-0.72, 0.5, 0.42).normalize();
    m.rim1.set(0.8, 0.35, -0.5).normalize();
    m.rim1C[0] = 1.15;
    m.rim1C[1] = 0.42;
    m.rim1C[2] = 0.2;
    m.rim2.set(-0.8, 0.3, -0.5).normalize();
    m.rim2C[0] = 0.35;
    m.rim2C[1] = 0.12;
    m.rim2C[2] = 0.3;
    const c = m.canvas;
    const key = 'stand3d';
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const tex = scene.textures.create(key, c as unknown as HTMLImageElement, c.width, c.height)!;
    tex.add('__BASE', 0, 0, 0, c.width, c.height);
    this.src = tex.source[0];
    this.im = scene.add
      .image(x, y, key)
      .setOrigin(m.ox, m.oy)
      .setScale(1 / px)
      .setDepth(depth);
    // Pelerin ve saç yerleşmiş başlasın
    for (let i = 0; i < 90; i++) this.step(1 / 60);
    this.draw();
    scene.events.once('shutdown', () => this.destroy());
  }

  private want = '';
  /** WebGL2 yoksa aynı duruşun hazır resmi: silah başına bir tane. */
  private picture(id: ArmId | null): void {
    const { scene } = this;
    const name = id ?? 'ula';
    const key = `stand_${name}`;
    this.want = key;
    // Ekran kapandıysa ya da bu arada başka silah seçildiyse gösterme
    const show = (): void => {
      if (this.want === key && this.im?.scene) this.im.setTexture(key).setVisible(true);
    };
    if (scene.textures.exists(key)) {
      show();
      return;
    }
    const { textures } = scene;
    const im = new Image();
    im.onload = () => {
      if (!textures.exists(key)) textures.addImage(key, im);
      show();
    };
    im.src = STILL[`../assets/stand/${name}.webp`];
  }

  private hold: Hold = 'sword';
  /** Eldeki silah; null Ula. Tırpanın sapı yere dayanır, çekiç başına yakın tutulur. */
  wield(id: ArmId | null): void {
    const m = this.model;
    if (!m) {
      this.picture(id);
      return;
    }
    m.arm = id;
    this.hold = holdOf(id);
    m.slide = this.hold === 'scythe' ? -0.36 : this.hold === 'hammer' ? -0.28 : 0;
    // Önüne diktiği kılıcın ucu yere değer, içine girmez
    m.long = this.hold === 'sword' ? 0.87 : 1;
  }
  /** Kıyafet değiştirir; sahne ışığı `soft` ise kızıl ay yerine düz ışık kullanır. */
  dress(id: SuitId): void {
    if (this.model) this.model.suit = dye(id);
  }
  soft(): void {
    const m = this.model;
    if (!m) return;
    m.light.set(-0.42, 0.62, 0.66).normalize();
    [m.rim1C[0], m.rim1C[1], m.rim1C[2]] = [0.5, 0.45, 0.6];
    [m.rim2C[0], m.rim2C[1], m.rim2C[2]] = [0.25, 0.45, 0.7];
  }

  private step(dt: number): void {
    this.t += dt;
    const { t } = this;
    const m = this.model!;
    m.wind.set(8.5 + 3 * Math.sin(t * 0.8) + 2 * Math.sin(t * 2.3), 1.4 + Math.sin(t * 1.3), -1.2);
    m.glow = 0.45 + 0.3 * Math.sin(t * 1.7);
    m.step(dt, VIGIL(t, this.hold), this.yaw, 0, 0);
  }
  private draw(): void {
    this.model!.draw(this.line);
    this.src!.update();
  }
  update(dt: number): void {
    if (!this.model) return;
    this.step(Math.min(dt, 1 / 30));
    // Büyük tuval: zayıf cihazda iki karede bir
    if (view.s < 1.6 && this.skip++ % 2) return;
    this.draw();
  }
  destroy(): void {
    this.model?.destroy();
    if (this.scene.textures.exists('stand3d')) this.scene.textures.remove('stand3d');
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
    this.list = Array.from({ length: Math.round(n * Math.min(2, view.span / 540)) }, () => ({
      im: icon(scene, 0, 0, 'light', 0.03).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth),
      x: (Math.random() - 0.5) * (view.w + 80),
      y: view.top + Math.random() * view.h,
      s: (0.35 + Math.random()) * size,
      ph: Math.random() * 7,
    }));
  }

  update(t: number, dt: number): void {
    const { up } = this;
    for (const p of this.list) {
      p.y -= up * (0.4 + p.s) * dt;
      p.x += Math.sin(t * 0.9 + p.ph) * 16 * dt + up * 0.12 * dt;
      if (p.y < view.top - 10) {
        p.y = view.bottom + 10;
        p.x = (Math.random() - 0.5) * (view.w + 80);
      }
      p.im
        .setPosition(VIEW.cx + p.x, p.y)
        .setScale(SCALE.light * 0.075 * p.s)
        .setAlpha(0.55 + 0.45 * Math.sin(t * 5 + p.ph * 3));
    }
  }

  destroy(): void {
    for (const p of this.list) p.im.destroy();
  }
}
