import Phaser from 'phaser';
import { buildAtlas } from '../art/atlas';
import { buildFilm, loadBands } from '../art/film';
import { buildFont } from '../art/font';
import { loadLand } from '../art/lands';
import { loadMobs } from '../art/mobs';
import { loadArena, picture } from '../art/pictures';
import { arenaNow } from '../arenas';
import { buildScenery } from '../art/scenery';
import { loadSlash } from '../art/slash';
import { CSS, VIEW } from '../config';
import { biomeOf } from '../lands';
import { params } from '../params';
import { loaded } from '../portal';
import { save } from '../save';
import { text } from '../ui/kit';
import { loadGear } from '../ui/Gear';
import { hero3dReady, preloadHero } from '../ui/Hero3D';
import { uiCamera } from '../ui/view';

/** Efektler, simgeler ve fonlar açılışta kodla çizilir; üç boyutlu şövalye ve iblis kareleri iner. */
export class LoadScene extends Phaser.Scene {
  constructor() {
    super('Load');
  }

  create(): void {
    uiCamera(this);
    const { cx, cy } = VIEW;
    text(this, cx, cy - 50, 'SHADOWFALL', 46, CSS.cyan, { title: true });
    text(this, cx, cy - 6, 'ARENA', 22, CSS.dim, { title: true });
    const g = this.add.graphics();
    const bar = (k: number): void => {
      g.clear();
      g.fillStyle(0x12182c, 1).fillRect(cx - 110, cy + 42, 220, 5);
      g.fillStyle(0x39cdf0, 1).fillRect(cx - 110, cy + 42, 220 * k, 5);
    };
    bar(0);
    // İlk kez gelen doğrudan dövüşe girer: dünya ilk dokunuşu bekler
    const first = params.bot || (save.runs === 0 && !params.menu);
    void this.work(bar).then(() => {
      loaded();
      this.scene.start(first ? 'Run' : 'Menu', { day: false });
    });
  }

  private async work(bar: (k: number) => void): Promise<void> {
    const pause = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    // Model çizimlerle aynı anda iner
    const model = Promise.all([
      preloadHero(),
      loadMobs(this),
      loadArena(this, arenaNow(save)),
      picture(this, 'lamps'),
      loadSlash(this),
      loadBands(this),
      loadGear(this),
      picture(this, 'props'),
      ...(params.mode === 'hunt' ? [loadLand(this, biomeOf(save.hunt.at))] : []),
      ...['sky', 'city', 'cloud'].map((k) => picture(this, k)),
    ]);
    // Başlık yazı tipi hazır olmadan metin ölçülmesin
    await Promise.race([
      Promise.all(['600 24px Cinzel', '800 24px Cinzel'].map((f) => document.fonts.load(f, 'AĞŞİ'))),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => undefined);
    await model;
    await buildAtlas(this, !hero3dReady(), (k) => bar(0.6 + k * 0.3));
    const rest = [...buildScenery(this, !hero3dReady()), ...buildFilm(this), () => buildFont(this)];
    for (let i = 0; i < rest.length; i++) {
      rest[i]();
      bar(0.9 + (0.1 * (i + 1)) / rest.length);
      await pause();
    }
  }
}
