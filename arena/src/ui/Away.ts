import Phaser from 'phaser';
import { play } from '../audio';
import { CSS, VIEW, type AllyId } from '../config';
import { t } from '../i18n';
import { AWAY, type Haul } from '../meta/away';
import { canReward, reward } from '../portal';
import { button, icon, meter, plate, text, videoButton } from './kit';
import { allyPicture } from './Loom';

const BLUE = 0x39cdf0;
const W = 448;
const H = 322;
/** Kartın üstünden bakan gölgenin görünen boyu */
const TALL = 200;

/** Geçen süre: "5 sa 20 dk" ya da "45 dk" */
export function spanText(hours: number): string {
  const all = Math.floor(hours * 60);
  const [h, m] = [Math.floor(all / 60), all % 60];
  if (!m) return t('away.h', { h });
  return h ? t('away.hm', { h, m }) : t('away.m', { m });
}

/**
 * Oyuncu dönünce: yokken gölgesinin avladığı altın, süre dolduysa bir de sandık. Alınana dek arkadaki menü
 * kapalıdır. `done` alınan altınla çağrılır (video izlendiyse iki katı); altınlar `to` noktasına uçar.
 */
export class Away {
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly buttons: Phaser.GameObjects.Container[] = [];
  private readonly num: Phaser.GameObjects.Text;
  private readonly at: { x: number; y: number };
  private open = true;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly haul: Haul,
    /** Seçili gölge yoldaş; yoksa ruh simgesi */
    ally: AllyId | undefined,
    private readonly to: { x: number; y: number },
    private readonly done: (gold: number) => void,
  ) {
    const { cx, cy } = VIEW;
    const top = cy - (H - TALL) / 2;
    const put = <T extends Phaser.GameObjects.GameObject>(o: T, depth = 20): T => {
      this.parts.push(o);
      (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(depth);
      return o;
    };
    put(scene.add.rectangle(cx, cy, 2600, 2600, 0x04050b, 0.8).setInteractive());
    // Gölge kartın ardından yükselir
    const glow = put(icon(scene, cx, top - 60, 'light', 3.4), 20.1);
    glow.setTint(BLUE).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.5);
    const rise = (im: Phaser.GameObjects.Image, y: number): void => {
      if (!this.open) return void im.destroy();
      put(im, 20.2)
        .setAlpha(0)
        .setY(y + 46);
      scene.tweens.add({ targets: im, y, alpha: 1, duration: 520, ease: 'Cubic.out' });
    };
    if (ally)
      allyPicture(scene, ally, (key) => {
        const im = scene.add.image(cx, top, key).setOrigin(0.5, 0);
        rise(im.setScale((TALL * 1.85) / im.height), top - TALL);
      });
    else rise(icon(scene, cx, top, 'ic_soul', 2.6), top - 84);

    const from = this.parts.length;
    const g = put(scene.add.graphics(), 20.3);
    plate(g, cx - W / 2, top, W, H, 0x0a1226, BLUE, { cut: 20, line: 3, alpha: 1 });
    const line = (y: number, s: string, size: number, color: string, title = false): void =>
      void put(text(scene, cx, top + y, s, size, color, { title, stroke: title ? 7 : 4, max: W - 44 }), 20.4);
    line(40, t('away.title'), 33, CSS.gold, true);
    line(78, t('away.hunt', { t: spanText(haul.hours) }), 18, '#ffffff');
    // Altın ve sandık yan yana, ortalı
    this.num = put(
      text(scene, 0, top + 132, String(haul.gold), 50, CSS.gold, { title: true, ox: 0, stroke: 8 }),
      20.4,
    );
    const wide = 58 + this.num.width + (haul.full ? 86 : 0);
    const x0 = cx - wide / 2;
    this.num.setX(x0 + 58);
    this.at = { x: x0 + 24, y: top + 132 };
    put(icon(scene, this.at.x, this.at.y, 'gem_3', 2.5), 20.4);
    if (haul.full) {
      const box = put(icon(scene, x0 + wide - 34, top + 130, 'gem_4', 1.45), 20.4);
      scene.tweens.add({
        targets: box,
        angle: { from: -6, to: 6 },
        duration: 110,
        yoyo: true,
        repeat: -1,
        repeatDelay: 420,
      });
    }
    const bar = put(scene.add.graphics(), 20.4);
    const bw = W - 72;
    const k = { v: 0 };
    const fill = (): void => {
      bar.clear();
      meter(bar, cx - bw / 2, top + 184, bw, 11, (haul.hours / AWAY.full) * k.v, haul.full ? 0xffc83a : BLUE);
      this.num.setText(String(Math.round(haul.gold * k.v)));
    };
    fill();
    line(211, t('away.full', { h: AWAY.full }), 14.5, CSS.dim);
    scene.tweens.add({
      targets: k,
      v: 1,
      delay: 260,
      duration: 900,
      ease: 'Cubic.out',
      onUpdate: fill,
      onComplete: () => {
        fill();
        play('coin');
      },
    });
    const by = top + H - 54;
    const collect = (x: number, w: number): void => {
      const o = { tone: 'gold', size: 25, wait: 0.4 } as const;
      this.buttons.push(
        put(
          button(scene, x, by, w, 68, t('away.take'), () => this.take(), o),
          20.4,
        ),
      );
    };
    if (canReward()) {
      collect(cx + 111, 198);
      const v = put(
        videoButton(scene, cx - 106, by, 210, 68, t('ad.double'), () => this.watch(v), 19, 0.4),
        20.4,
      );
      this.buttons.push(v);
    } else collect(cx, 300);
    play('click');
    // Kart karanlıktan belirir
    const card = this.parts.slice(from) as unknown as Phaser.GameObjects.Image[];
    for (const o of card) o.setAlpha(0);
    scene.tweens.add({ targets: card, alpha: 1, duration: 240 });
  }

  private watch(v: Phaser.GameObjects.Container): void {
    if (!this.open) return;
    void reward().then((ok) => {
      if (!this.scene.scene.isActive() || !this.open) return;
      if (ok) {
        this.take(2);
        return;
      }
      const no = text(this.scene, v.x, v.y, t('ad.none'), 14, CSS.gold, { max: v.width }).setDepth(20.4);
      this.parts.push(no);
      v.destroy();
    });
  }

  /** Enter ve "Topla" */
  take(times = 1): void {
    if (!this.open) return;
    this.open = false;
    const { scene, at, to } = this;
    const gold = this.haul.gold * times;
    this.num.setText(String(gold));
    play('chest');
    const n = 9 + times * 5;
    for (let i = 0; i < n; i++) {
      const c = icon(scene, at.x, at.y, 'gem_3', 1.2).setDepth(24);
      scene.tweens.add({
        targets: c,
        x: at.x + (Math.random() - 0.5) * 130,
        y: at.y + (Math.random() - 0.5) * 100,
        duration: 170,
        ease: 'Cubic.out',
        onComplete: () =>
          scene.tweens.add({
            targets: c,
            x: to.x,
            y: to.y,
            delay: i * 26,
            duration: 380,
            ease: 'Cubic.in',
            onComplete: () => {
              if (i % 3 === 0) play('coin');
              c.destroy();
            },
          }),
      });
    }
    for (const b of this.buttons) if (b.scene) b.disableInteractive();
    const left = this.parts.filter((o) => o.scene);
    scene.tweens.add({
      targets: left,
      alpha: 0,
      delay: 260,
      duration: 260,
      onComplete: () => {
        for (const o of left) o.destroy();
      },
    });
    scene.time.delayedCall(260 + n * 26 + 200, () => this.done(gold));
  }
}
