import type Phaser from 'phaser';
import type { AllyId } from '../config';

const URL = import.meta.glob<string>('../assets/allies/big_*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** Boyu ve şövalyeye göre yeri: iri olanlar tam arkasında, insan biçimliler yanında durur */
const FIT: Record<AllyId, readonly [size: number, side: number, up: number]> = {
  chainbreaker: [1.06, 1, 0],
  golem: [1.02, 0.12, 0],
  brood: [1, 0.1, 0],
  terror: [1.02, 0.06, 0.05],
  witch: [1.08, 1, 0],
  cerberus: [0.98, 0.5, 0],
  king: [1.1, 1, 0],
};

/** Gölgenin büyük resmi inince `show` çağrılır; ekran kapandıysa çağrılmaz. */
export function allyPicture(scene: Phaser.Scene, id: AllyId, show: (key: string) => void): void {
  const key = `loom_${id}`;
  if (scene.textures.exists(key)) {
    show(key);
    return;
  }
  let open = true;
  scene.events.once('shutdown', () => (open = false));
  const im = new Image();
  im.onload = () => {
    if (!scene.textures.exists(key)) scene.textures.addImage(key, im);
    if (open) show(key);
  };
  im.src = URL[`../assets/allies/big_${id}.webp`];
}

/** Seçili gölge yoldaş, şövalyenin arkasında: ayakları sise karışır, ağır ağır soluk alır. */
export class Loom {
  private im: Phaser.GameObjects.Image | null = null;
  private k = 1;
  private a = 0;
  private readonly y: number;

  constructor(
    scene: Phaser.Scene,
    id: AllyId,
    x: number,
    bottom: number,
    h: number,
    /** Yanda duranların merkezden uzaklığı */
    aside: number,
    depth: number,
  ) {
    const [size, side, up] = FIT[id];
    this.y = bottom - up * h;
    allyPicture(scene, id, (key) => {
      const im = scene.add
        .image(x + aside * side, this.y, key)
        .setOrigin(0.5, 1)
        .setAlpha(0)
        .setDepth(depth);
      this.k = (h * size) / im.height;
      this.im = im;
    });
  }

  update(t: number, dt: number): void {
    const { im } = this;
    if (!im?.scene) return;
    this.a = Math.min(1, this.a + dt * 1.1);
    im.setAlpha(this.a * (0.9 + 0.06 * Math.sin(t * 1.9)))
      .setScale(this.k * (1 + 0.006 * Math.sin(t * 1.25)), this.k * (1 + 0.012 * Math.sin(t * 1.25)))
      .setY(this.y + 26 * (1 - this.a) ** 2);
  }
}
