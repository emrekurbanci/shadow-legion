import Phaser from 'phaser';
import { play } from '../audio';
import { CSS, VIEW } from '../config';
import { t } from '../i18n';
import { persist, save } from '../save';
import { getSuit, owned, progress, SUIT_IDS, suitOf, within, type SuitId } from '../suits';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { backButton, button, icon, meter, onTap, text } from '../ui/kit';
import { Motes, Stand } from '../ui/Night';
import { safeTop, view } from '../ui/view';
import { purse } from './Menu';

const rgb = (c: readonly number[]): number =>
  c.reduce((a, v) => (a << 8) | Math.round(255 * Math.min(1, v)), 0);
/** Kıyafetin pelerin, çelik ve saç rengi (varsayılanın kendi renkleri) */
function tones(id: SuitId): [cloth: number, steel: number, hair: number] {
  const l = suitOf(id).look;
  return l ? [rgb(l.cloth[1]), rgb(l.steel[1]), rgb(l.hair[1])] : [0x2a6ac8, 0xe8eeff, 0xcfdcff];
}

/** Giyinme odası: şövalye kendi ekseninde döner, altında kıyafetler; altınla ya da başarıyla açılır. */
export class WardrobeScene extends Phaser.Scene {
  private bg: Backdrop | null = null;
  private hero!: Stand;
  private motes!: Motes;
  private at = 0;
  private back: 'Menu' | 'Bag' = 'Menu';
  private parts: Phaser.GameObjects.GameObject[] = [];
  private glow!: Phaser.GameObjects.Image;
  private spin = 0;

  constructor() {
    super('Wardrobe');
  }

  init(d: { back?: 'Menu' | 'Bag' }): void {
    this.back = d.back ?? 'Menu';
  }

  create(): void {
    this.parts = [];
    this.spin = 0;
    this.at = SUIT_IDS.indexOf(save.suit);
    this.bg = backdrop(this, 0.62);
    const { cx, wide } = VIEW;
    const x = wide ? cx - 214 : cx;
    const foot = wide ? view.bottom - 26 : view.bottom - 330;
    // Şövalye boş yere sığdığı kadar büyür
    const tall = foot - (wide ? 40 : safeTop() + 78);
    this.glow = icon(this, x, foot - tall * 0.5, 'light', tall / 130).setBlendMode(Phaser.BlendModes.ADD);
    icon(this, x, foot, 'shade', tall / 92);
    this.motes = new Motes(this, 18, 0xffffff, 0, 14);
    this.hero = new Stand(this, x, foot, tall / 1.86, 1, 0.25);
    this.hero.soft();
    text(this, wide ? cx : 24, wide ? 40 : safeTop() + 38, t('suit.title'), 34, CSS.gold, {
      title: true,
      stroke: 7,
      ox: wide ? 0.5 : 0,
      max: 300,
    });
    const go = (d: number): void => {
      this.at = (this.at + d + SUIT_IDS.length) % SUIT_IDS.length;
      play('click');
      this.refresh();
    };
    const mid = foot - tall * 0.46;
    const dx = wide ? 196 : 222;
    button(this, x - dx, mid, 58, 84, '‹', () => go(-1), { size: 38 }).setDepth(3);
    button(this, x + dx, mid, 58, 84, '›', () => go(1), { size: 38 }).setDepth(3);
    // Parmakla sağa sola: şövalye döner
    const z = this.add.zone(x, mid, dx * 2 - 70, tall).setInteractive();
    z.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.hero.yaw += ((p.x - p.prevPosition.x) / view.k) * 0.012;
    });
    backButton(this, t('set.back'), view.bottom - 44, () => this.leave(), { w: 240, h: 54, size: 20 });
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => go(-1));
    kb?.on('keydown-RIGHT', () => go(1));
    kb?.on('keydown-ENTER', () => this.act());
    kb?.on('keydown-ESC', () => this.leave());
    this.refresh();
  }

  private leave(): void {
    this.scene.start(this.back, {});
  }

  private refresh(): void {
    this.tweens.killTweensOf(this.parts);
    for (const o of this.parts) o.destroy();
    const from = this.children.length;
    purse(this);
    const { cx, wide } = VIEW;
    const id = SUIT_IDS[this.at];
    const suit = suitOf(id);
    const mine = owned(save, id);
    const [cloth] = tones(id);
    this.hero.dress(id);
    this.glow.setTint(cloth).setAlpha(0.75);
    // Dikte şövalyenin altında, yatayda sağında
    const x = wide ? cx + 214 : cx;
    const y = wide ? 150 : view.bottom - 290;
    const W = wide ? 420 : 500;
    text(this, x, y, t(`suit.${id}`), wide ? 38 : 36, '#ffffff', { title: true, stroke: 8, max: W });

    const step = wide ? 58 : 66;
    SUIT_IDS.forEach((s, i) => this.dot(s, x + (i - (SUIT_IDS.length - 1) / 2) * step, y + 62, step * 0.4));

    const by = y + 142;
    if (save.suit === id) {
      text(this, x, by, `✓  ${t('suit.on')}`, 23, '#8df0ae', { title: true, stroke: 5, max: W });
    } else if (mine) button(this, x, by, 330, 66, t('suit.wear'), () => this.act(), { size: 27 });
    else if (suit.cost) {
      const ok = within(save, suit);
      const b = button(this, x, by, 330, 66, '', () => this.act(), { tone: ok ? 'gold' : 'dim' });
      const p = text(this, 20, 0, String(suit.cost), 27, ok ? CSS.gold : '#6f789c', { title: true });
      b.add([p, icon(this, 20 - p.displayWidth / 2 - 24, 0, 'gem_3', 1.6).setAlpha(ok ? 1 : 0.4)]);
      if (ok) this.beat(b);
    } else {
      const { v, n } = progress(save, suit);
      if (v >= n)
        this.beat(button(this, x, by, 330, 66, t('suit.open'), () => this.act(), { size: 27, tone: 'gold' }));
      else {
        icon(this, x - W / 2 + 60, by, 'g_lock', 0.8);
        text(this, x - W / 2 + 100, by - 12, t(`goal.${suit.need!.m}`, { n }), 19, CSS.ink, {
          ox: 0,
          stroke: 5,
          max: W - 190,
        });
        text(this, x + W / 2 - 30, by - 12, `${v} / ${n}`, 17, CSS.gold, { ox: 1, stroke: 4 });
        meter(this.add.graphics(), x - W / 2 + 100, by + 10, W - 130, 9, v / n, 0xe9b64f);
      }
    }
    text(this, x, by + 58, t('suit.gift'), 14.5, CSS.dim, { stroke: 4, max: W });
    this.parts = this.children.list.slice(from);
    for (const o of this.parts as Phaser.GameObjects.Image[]) o.setDepth(3);
  }

  private beat(o: Phaser.GameObjects.Container): void {
    this.tweens.add({ targets: o, scale: 1.04, duration: 520, yoyo: true, repeat: -1 });
  }

  /** Kıyafetin küçük rengi: dışı pelerin, içi çelik ve saç; kilitliyse soluk. */
  private dot(id: SuitId, x: number, y: number, r: number): void {
    const [cloth, steel, hair] = tones(id);
    const on = SUIT_IDS[this.at] === id;
    const mine = owned(save, id);
    const g = this.add.graphics();
    g.fillStyle(0x05060c, 1).fillCircle(0, 0, r + 4);
    if (on) g.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, r + 5);
    g.fillStyle(cloth, 1).fillCircle(0, 0, r);
    g.fillStyle(steel, 1)
      .slice(0, 0, r * 0.62, Math.PI * 0.5, Math.PI * 1.5)
      .fillPath();
    g.fillStyle(hair, 1)
      .slice(0, 0, r * 0.62, -Math.PI * 0.5, Math.PI * 0.5)
      .fillPath();
    const c = this.add.container(x, y, [g]);
    if (!mine) c.add(icon(this, r * 0.72, r * 0.72, 'g_lock', 0.34));
    if (save.suit === id) c.add(text(this, r * 0.75, r * 0.75, '✓', 18, '#8df0ae', { stroke: 5 }));
    if (within(save, suitOf(id)))
      c.add(this.add.circle(r * 0.8, -r * 0.8, 7, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    c.setSize(r * 2 + 12, r * 2 + 16).setInteractive({ useHandCursor: true });
    onTap(c, () => {
      this.at = SUIT_IDS.indexOf(id);
      play('click');
      this.refresh();
    });
  }

  /** Giyer; yoksa alır ya da açar. */
  private act(): void {
    const id = SUIT_IDS[this.at];
    if (save.suit === id) return;
    if (owned(save, id)) {
      save.suit = id;
      play('goal');
    } else {
      if (!getSuit(save, id)) {
        play('block');
        this.cameras.main.shake(120, 0.004);
        return;
      }
      play('evo');
      this.cameras.main.flash(320, 255, 240, 205);
      this.spin = 1;
    }
    persist();
    this.refresh();
  }

  update(time: number, ms: number): void {
    const dt = Math.min(ms, 60) / 1000;
    this.bg?.update(time / 1000);
    this.motes.update(time / 1000, dt);
    if (this.spin > 0) {
      // Yeni kıyafet: kendi çevresinde bir tur
      const was = this.spin;
      this.spin = Math.max(0, this.spin - dt / 0.9);
      const e = (k: number): number => 1 - (1 - k) ** 3;
      this.hero.yaw += (e(1 - this.spin) - e(1 - was)) * Math.PI * 2;
    }
    this.hero.update(dt);
  }
}
