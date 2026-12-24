import Phaser from 'phaser';
import { buildAtlas } from '../art/atlas';
import { buildFilm } from '../art/film';
import { buildFont } from '../art/font';
import { keyArt, vistaArt } from '../art/gallery';
import { loadBosses, loadMobs } from '../art/mobs';
import { buildScenery } from '../art/scenery';
import { generateSlash } from '../art/slash';
import { CSS, VIEW } from '../config';
import { params } from '../params';
import { text } from '../ui/kit';
import { preloadHero } from '../ui/Hero3D';
import { uiCamera } from '../ui/view';

/** Efektler, simgeler ve fonlar açılışta kodla çizilir; üç boyutlu şövalye ve iblis kareleri iner. */
export class LoadScene extends Phaser.Scene {
  constructor() {
    super('Load');
  }

  create(): void {
    uiCamera(this);
    const cx = VIEW.w / 2;
    text(this, cx, 430, 'SHADOWFALL', 46, CSS.cyan, { title: true });
    text(this, cx, 474, 'ARENA', 22, CSS.dim, { title: true });
    const g = this.add.graphics();
    const bar = (k: number): void => {
      g.clear();
      g.fillStyle(0x12182c, 1).fillRect(cx - 110, 522, 220, 5);
      g.fillStyle(0x39cdf0, 1).fillRect(cx - 110, 522, 220 * k, 5);
    };
    bar(0);
    void this.work(bar).then(() => this.scene.start(params.bot ? 'Run' : 'Menu'));
  }

  private async work(bar: (k: number) => void): Promise<void> {
    const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    // Model çizimlerle aynı anda iner
    const model = Promise.all([preloadHero(), loadMobs(this)]);
    // Başlık yazı tipi hazır olmadan metin ölçülmesin
    await Promise.race([
      Promise.all(['600 24px Cinzel', '800 24px Cinzel'].map((f) => document.fonts.load(f, 'AĞŞİ'))),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => undefined);
    await buildAtlas(this, (k) => bar(k * 0.7));
    const rest = [
      ...buildScenery(this),
      ...buildFilm(this),
      () => generateSlash(this),
      () => buildFont(this),
      ...(params.bot ? [] : [...vistaArt(this, 'night'), ...keyArt(this)]),
    ];
    for (let i = 0; i < rest.length; i++) {
      rest[i]();
      bar(0.7 + (0.3 * (i + 1)) / rest.length);
      await pause();
    }
    await model;
    void loadBosses(this);
  }
}
