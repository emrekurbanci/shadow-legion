import type Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { play } from '../audio';
import { CARDS, CSS, VIEW } from '../config';
import { t } from '../i18n';
import { icon, plate, text } from './kit';

/** İkramiyeli sandığın açılışı: sandık sarsılır, patlar, kartlar tek tek döner. */
export class Prize {
  readonly parts: Phaser.GameObjects.GameObject[] = [];
  private t = 0;
  private readonly box: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly rays: Phaser.GameObjects.Image;
  private readonly title: Phaser.GameObjects.Text;
  private readonly tip: Phaser.GameObjects.Text;
  private readonly rows: Phaser.GameObjects.Container[] = [];
  private shown = 0;
  private done = false;

  constructor(
    scene: Phaser.Scene,
    private readonly got: readonly number[],
    levels: readonly number[],
    private readonly kinds: Record<string, readonly [number, number, string]>,
    private readonly close: () => void,
  ) {
    const n = got.length;
    const { cx, cy, wide } = VIEW;
    const x = wide ? cx - 270 : cx;
    const TOP = wide ? 290 : 210;
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.parts.push(o);
      return o;
    };
    const dim = keep(scene.add.rectangle(cx, cy, 2400, 1240, 0x04050b, 0.8).setInteractive());
    dim.on('pointerdown', () => this.tap());
    this.rays = keep(icon(scene, x, TOP, 'star', 9).setTint(0xffc83a).setAlpha(0));
    this.glow = keep(icon(scene, x, TOP, 'light', 1.6).setTint(0xffb03a).setAlpha(0.7));
    this.box = keep(icon(scene, x, TOP, 'gem_4', 2.6));
    this.title = keep(
      text(scene, x, wide ? 116 : 98, t(n >= 5 ? 'prize.five' : 'prize.three'), 38, CSS.gold, {
        title: true,
        stroke: 7,
        max: wide ? 400 : 500,
      }).setAlpha(0),
    );
    const H = n >= 5 ? 84 : 104;
    const W = 448;
    const rx = wide ? cx + 226 : cx;
    const y0 = wide ? cy - ((n - 1) * (H + 10)) / 2 : 366;
    got.forEach((ci, i) => {
      const c = ci >= 0 ? CARDS[ci] : null;
      const id = c?.id ?? 'heal';
      const [edge, fill, ink] = this.kinds[c?.kind ?? 'body'];
      const g = scene.add.graphics();
      plate(g, -W / 2, -H / 2, W, H, fill, edge, { cut: 14, line: 3 });
      const lv = levels[i];
      const row = scene.add.container(rx, y0 + i * (H + 10), [
        g,
        icon(scene, -W / 2 + 50, 0, `ic_${id}`, n >= 5 ? 0.95 : 1.12),
        text(scene, -W / 2 + 102, -14, t(`card.${id}.name`), 22, ink, { title: true, ox: 0, max: W - 200 }),
        text(scene, -W / 2 + 102, 15, t(`card.${id}.desc`, { v: c?.show ?? 0 }), 14, CSS.ink, {
          ox: 0,
          max: W - 118,
        }),
        text(
          scene,
          W / 2 - 16,
          -H / 2 + 18,
          c?.from ? t('lv.evo') : lv <= 1 ? t('lv.new') : t('lv.level', { n: lv }),
          15,
          c?.from || lv <= 1 ? CSS.gold : CSS.dim,
          { ox: 1 },
        ),
      ]);
      this.rows.push(keep(row.setAlpha(0)));
    });
    this.tip = keep(
      text(scene, x, wide ? 470 : y0 + n * (H + 10) + 6, t('prize.tap'), 17, CSS.dim, { stroke: 4 }),
    ).setAlpha(0);
  }

  /** Dokunuş önce açılışı hızlandırır, sonra kapatır. */
  tap(): void {
    if (this.done) return;
    if (this.shown < this.got.length) {
      this.t = Math.max(this.t, 0.75 + this.got.length * 0.34);
      return;
    }
    if (this.t < this.end() + 0.35) return;
    this.done = true;
    this.close();
  }
  private end(): number {
    return 0.75 + this.got.length * 0.34;
  }

  update(dt: number): void {
    if (this.done) return;
    this.t += dt;
    const T = this.t;
    const open = T > 0.7;
    const wob = open ? 0 : Math.sin(T * 48) * 0.13 * Math.min(1, T * 2);
    this.box
      .setRotation(wob)
      .setScale(SCALE.gem_4 * (open ? 2.6 + Math.max(0, 0.95 - T) * 4 : 2.3 + T * 0.5));
    this.glow.setAlpha(0.55 + 0.35 * Math.min(1, T)).setScale(SCALE.light * (1.6 + 1.4 * Math.min(1, T)));
    this.rays.setAlpha(open ? 0.75 : 0).setRotation(T * 0.5);
    this.title.setAlpha(open ? 1 : 0);
    const n = Math.min(this.got.length, Math.floor(Math.max(0, T - 0.75) / 0.34) + (open ? 1 : 0));
    while (this.shown < n) {
      play(this.shown === 0 ? 'chest' : 'buy');
      this.shown++;
    }
    this.rows.forEach((r, i) => {
      const k = Math.max(0, Math.min(1, (T - 0.75 - i * 0.34) / 0.2));
      r.setAlpha(k).setScale(1 + 0.25 * (1 - k), k);
    });
    if (T > this.end() + 0.3) this.tip.setAlpha(0.6 + 0.4 * Math.sin(T * 5));
  }
}
