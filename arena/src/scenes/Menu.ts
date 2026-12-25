import Phaser from 'phaser';
import { loadLand } from '../art/lands';
import { loadArena } from '../art/pictures';
import { arenaNow } from '../arenas';
import { setMood } from '../audio';
import { CSS, FORGE, forgeCost, VIEW } from '../config';
import { armOf } from '../hero3d/arms';
import { t } from '../i18n';
import { makeItem, pickGear, rollRarity, SELL, stash, type Item } from '../gear';
import { biomeOf } from '../lands';
import { allyOf, trial } from '../meta/goals';
import { params } from '../params';
import { playtime, portal } from '../portal';
import { awayHaul, persist, save, tookHaul } from '../save';
import { suitNews } from '../suits';
import { Away } from '../ui/Away';
import { reveal } from '../ui/Gear';
import { button, fade, icon, plate, text, tile } from '../ui/kit';
import { Loom } from '../ui/Loom';
import { Motes, Night, Stand } from '../ui/Night';
import { Rng } from '../../../src/systems/Rng';
import { unarmed } from './Armory';
import { bagNews } from './Bag';
import { giftReady } from './Goals';
import { hasFilm, warmFilm } from './Story';
import { fmt, isTouch, safeSide, safeTop, uiCamera, view } from '../ui/view';

/** Alınabilecek kalıcı güç var mı (Demirhane düğmesindeki nokta). */
export const canForge = (): boolean =>
  FORGE.some((f, i) => save.forge[f.id] < f.max && save.gold >= forgeCost(i, save.forge[f.id]));

/** Sağ üstte altın. */
export function purse(scene: Phaser.Scene): Phaser.GameObjects.Text {
  const y = 34 + safeTop();
  const R = VIEW.wide ? view.right : VIEW.w;
  const g = scene.add.graphics();
  const tx = text(scene, R - 28, y, String(save.gold), 21, CSS.gold, { ox: 1 });
  const w = tx.width + 58;
  plate(g, R - 14 - w, y - 19, w, 38, 0x0b0f1e, 0x7a5a24, { cut: 9, alpha: 0.85 });
  icon(scene, R - w + 6, y, 'gem_3', 1.25);
  return tx;
}

/** Seçilen modun yeri: açık dünyada kalınan diyar, ötekilerde arena. İnerken kopan bağlantı beklenmez. */
export const prepare = (scene: Phaser.Scene, day = false): Promise<unknown> =>
  (!day && save.mode === 'hunt'
    ? loadLand(scene, biomeOf(save.hunt.at))
    : loadArena(scene, arenaNow(save))
  ).catch(() => undefined);

/** Koşuya başla. Hikâye ilk koşudan sonra, bir kez oynar: oyuncu önce dövüşü tadar. */
export function startRun(scene: Phaser.Scene, day = false): void {
  if (save.film || save.runs === 0 || !hasFilm('intro')) scene.scene.start('Run', { day });
  else scene.scene.start('Story', { kind: 'intro', next: 'Run', data: { day } });
}

export class MenuScene extends Phaser.Scene {
  private night!: Night;
  private hero!: Stand;
  /** Seçili gölge yoldaş, şövalyenin arkasında */
  private loom: Loom | null = null;
  private fire!: Motes;
  private away = false;
  /** Açık olan "sen yokken" kartı */
  private back: Away | null = null;

  constructor() {
    super('Menu');
  }

  create(): void {
    // İlk koşudan sonra önce silah seçilir
    this.away = unarmed();
    if (this.away) {
      this.scene.start('Armory', { to: 'Menu' });
      return;
    }
    setMood('menu');
    playtime(false);
    if (!save.film && save.runs > 0) warmFilm('intro');
    this.cameras.main.fadeIn(260, 4, 5, 11);
    const size = view.w * view.h;
    uiCamera(this, (w, h) => {
      // Manzara ekranın ölçüsüne göre kurulur: ekran dönünce baştan
      if (w * h !== size) this.scene.restart();
    });
    // İlk koşu doğrudan başlar; sonrasında yer ve mod seçilir
    const fight = (): void => {
      if (this.back) this.back.take();
      else if (save.runs === 0) startRun(this);
      else this.scene.start('Modes');
    };
    if (VIEW.wide) this.landscape(fight);
    else this.portrait(fight);
    const gold = purse(this);
    this.guest();
    this.welcome(gold);
    this.input.keyboard?.on('keydown-ENTER', fight);
    this.input.keyboard?.on('keydown-SPACE', fight);
  }

  /** Yokken gölgenin avladığı: altın keseye uçar, süre dolduysa bulduğu eşya açılır. */
  private welcome(purse: Phaser.GameObjects.Text): void {
    this.back = null;
    const haul = params.bot ? null : awayHaul();
    if (!haul) return;
    this.back = new Away(this, haul, allyOf(save)?.id, { x: purse.x, y: purse.y }, (gold) => {
      tookHaul();
      const was = save.gold;
      save.gold += gold;
      const it = haul.full ? this.trophy() : null;
      persist();
      const n = { v: was };
      this.tweens.add({
        targets: n,
        v: was + gold,
        duration: 500,
        onUpdate: () => purse.setText(String(Math.round(n.v))),
        onComplete: () => purse.setText(String(save.gold)),
      });
      if (it) reveal(this, 'chest', [it], save.gear.lv, () => void (this.back = null));
      else this.back = null;
    });
  }
  /** Gölgenin bulduğu eşya hemen çantaya girer. */
  private trophy(): Item {
    const rng = new Rng(Date.now() >>> 0);
    const it = makeItem(rng, rollRarity(rng, 'foe'), pickGear(rng, save.gear.seen));
    if (stash(save.gear, it) === 'sold') save.gold += SELL[it.r];
    // Boş yuvaya kuşanılan silah hemen elinde görünür
    this.hero.wield(armOf(save.gear.worn[0]));
    return it;
  }

  /** Dikte: başlık üstte, şövalye ortada, düğmeler altta. */
  private portrait(fight: () => void): void {
    const { cx } = VIEW;
    // Uzun ekranda alttaki grup aşağı iner, şövalye büyür
    const low = view.bottom - VIEW.h;
    this.night = new Night(this, -20);
    this.shadow(cx, 700 + low, 560 + low * 0.8, -128);
    this.hero = new Stand(this, cx, view.bottom - 2, 452 + low * 0.7, -10);
    this.fire = new Motes(this, 26, 0xff9a4a, 0, 42);

    const shade = this.add.graphics();
    fade(shade, cx - 1200, 560 + low, 2400, 190, 0x04050b, 0, 0.95);
    shade.fillStyle(0x04050b, 0.95).fillRect(cx - 1200, 750 + low, 2400, 240);
    fade(shade, cx - 1200, view.top - 10, 2400, 250, 0x04050b, 0.86, 0);
    this.logo(cx, 88 + safeTop(), 62, VIEW.w - 24);
    this.closet(VIEW.w - 52, 640 + low);
    this.lines(cx, 704 + low, 510);
    this.buttons(cx, 772 + low, fight);
  }

  /** Yatayda: solda başlık ve düğmeler, sağda ayın önünde şövalye. */
  private landscape(fight: () => void): void {
    const { cx } = VIEW;
    const x = Math.max(view.left + 270, cx - 252);
    const at = cx + 226;
    this.night = new Night(this, -20, at - cx);
    this.shadow(at, view.bottom + 6, 440 * (view.h / 540), 138);
    this.hero = new Stand(this, at, view.bottom + 128, 338 * (view.h / 540), -10, 0.12);
    this.fire = new Motes(this, 26, 0xff9a4a, 0, 26);
    const shade = this.add.graphics();
    if (this.game.renderer.type === Phaser.WEBGL)
      shade
        .fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0.86, 0, 0.86, 0)
        .fillRect(view.left - 4, view.top - 4, cx + 90 - view.left, view.h + 8);
    fade(shade, cx - 1200, view.bottom - 90, 2400, 100, 0x04050b, 0, 0.7);
    this.logo(x, 116, 66, 470);
    this.closet(view.right - safeSide() - 62, view.bottom - 58);
    this.lines(x, 236, 460);
    this.buttons(x, 330, fight);
  }

  private shadow(x: number, bottom: number, h: number, aside: number): void {
    const id = trial.ally || allyOf(save)?.id;
    this.loom = id ? new Loom(this, id, x, bottom, h, aside, -14) : null;
  }

  /** Kıyafet odasının kapısı, şövalyenin yanında */
  private closet(x: number, y: number): void {
    const open = (): void => void this.scene.start('Wardrobe', {});
    tile(this, x, y, 88, 80, 'g_cape', t('suit.title'), open, { tone: 'gold', dot: suitNews(save), k: 0.78 });
  }

  /** Portalda oturum açmış oyuncu: resmi ve adı sol üstte. */
  private guest(): void {
    const u = portal.user;
    if (!u) return;
    const x = (VIEW.wide ? view.left : 0) + 34;
    const y = 34 + safeTop();
    text(this, x + 26, y, u.name, 17, CSS.ink, { ox: 0, stroke: 5, max: 200 });
    const ring = this.add.graphics();
    ring.fillStyle(0x0b0f1e, 1).fillCircle(x, y, 19);
    ring.lineStyle(2, 0x39cdf0, 1).strokeCircle(x, y, 19);
    const show = (): void => void this.add.image(x, y, 'guest').setDisplaySize(35, 35);
    if (this.textures.exists('guest')) {
      show();
      return;
    }
    if (!u.pic) return;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      if (!this.scene.isActive() || this.textures.exists('guest')) return;
      const c = this.textures.createCanvas('guest', 96, 96)!;
      c.context.arc(48, 48, 48, 0, Math.PI * 2);
      c.context.clip();
      c.context.drawImage(im, 0, 0, 96, 96);
      c.refresh();
      show();
    };
    im.src = u.pic;
  }

  private logo(x: number, y: number, size: number, max: number): void {
    const title = text(this, x, y, 'SHADOWFALL', size, '#eafcff', { title: true, stroke: 9 });
    title.setShadow(0, 0, '#1fc8ff', 22, true, true);
    if (title.width > max) title.setScale(max / title.width);
    text(this, x, y + 50, 'A  R  E  N  A', 28, CSS.gold, { title: true, stroke: 7 });
  }

  /** Rekor satırı; ilk açılışta nasıl oynandığı. */
  private lines(x: number, y: number, max: number): void {
    const b = save.best;
    if (save.runs === 0) {
      text(this, x, y + 2, t(isTouch() ? 'menu.hintTouch' : 'menu.hintKeys'), 16, CSS.ink, {
        stroke: 5,
        max,
      });
      return;
    }
    text(this, x, y, t('menu.best', { t: fmt(b.t), k: b.kills }), 17, CSS.ink, { stroke: 5, max: 460 });
    if (save.champ > 0)
      text(this, x, y - 26, t('menu.champ', { n: save.champ }), 16, CSS.gold, { stroke: 5, max: 460 });
  }

  private buttons(x: number, y: number, fight: () => void): void {
    const go = button(this, x, y, 380, 84, t('menu.play'), fight, { size: 36 });
    this.tweens.add({ targets: go, scale: 1.035, duration: 720, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const to = (k: string) => (): void => void this.scene.start(k);
    const row = [
      ['g_bag', 'menu.bag', 'Bag', 'gold', bagNews()],
      ['ic_edge', 'menu.forge', 'Forge', 'gold', canForge()],
      ['ic_soul', 'menu.souls', 'Souls', 'cyan', false],
      ['ic_goal', 'menu.goals', 'Goals', 'cyan', save.runs > 0 && giftReady()],
      ['ic_gear', 'menu.settings', 'Settings', 'dim', false],
    ] as const;
    row.forEach(([ic, key, scene, tone, dot], i) =>
      tile(this, x + (i - 2) * 103, y + 108, 97, 78, ic, t(key), to(scene), { tone, dot }),
    );
  }

  update(time: number, ms: number): void {
    if (this.away) return;
    const s = time / 1000;
    const dt = Math.min(ms, 60) / 1000;
    this.night.update(s, 10 * Math.sin(s * 0.23));
    this.hero.update(dt);
    this.loom?.update(s, dt);
    this.fire.update(s, dt);
  }
}
