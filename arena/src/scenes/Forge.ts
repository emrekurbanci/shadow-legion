import Phaser from 'phaser';
import { play } from '../audio';
import { CSS, FORGE, forgeCost, VIEW, type ForgeId } from '../config';
import { t } from '../i18n';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { backButton, icon, onTap, plate, text } from '../ui/kit';
import { purse } from './Menu';

const ICON: Record<ForgeId, string> = {
  hp: 'ic_vigor',
  dmg: 'ic_edge',
  crit: 'ic_crit',
  armor: 'ic_armor',
  spd: 'ic_boots',
  magnet: 'ic_magnet',
  gold: 'gem_3',
  revive: 'ic_oath',
};

/** Kalıcı güçler: altınla yükseltilir. */
export class ForgeScene extends Phaser.Scene {
  private bg!: Backdrop;

  constructor() {
    super('Forge');
  }

  create(): void {
    this.bg = backdrop(this, 0.72);
    purse(this);
    const { cx, wide } = VIEW;
    text(this, cx, wide ? 42 : 92, t('forge.title'), wide ? 38 : 44, CSS.gold, {
      title: true,
      stroke: 7,
      max: 360,
    });
    text(this, cx, wide ? 80 : 136, t('forge.sub'), 16, CSS.dim, { stroke: 4, max: 500 });
    // Dikte iki, yatayda dört sütun
    const cols = wide ? 4 : 2;
    const W = wide ? 228 : 250;
    const H = 158;
    FORGE.forEach((f, i) => {
      const x = cx + ((i % cols) - (cols - 1) / 2) * (W + 10);
      const y = (wide ? 206 : 246) + Math.floor(i / cols) * (H + (wide ? 18 : 10));
      const lv = save.forge[f.id];
      const full = lv >= f.max;
      const cost = forgeCost(i, lv);
      const ok = !full && save.gold >= cost;
      const g = this.add.graphics();
      plate(g, -W / 2, -H / 2, W, H, 0x0d1122, ok ? 0xe9b64f : 0x343d66, { cut: 12, alpha: 0.95 });
      const c = this.add.container(x, y, [
        g,
        icon(this, -W / 2 + 40, -34, ICON[f.id], f.id === 'gold' ? 2.6 : 0.92),
        text(this, -W / 2 + 78, -50, t(`forge.${f.id}.name`), 18, CSS.ink, {
          title: true,
          ox: 0,
          max: W - 90,
        }),
        text(this, -W / 2 + 78, -24, t(`forge.${f.id}.desc`, { v: f.per }), 14, CSS.cyan, {
          ox: 0,
          max: W - 90,
        }),
      ]);
      const pips = this.add.graphics();
      const step = Math.min(21, (W - 32) / f.max);
      for (let k = 0; k < f.max; k++) {
        pips.fillStyle(k < lv ? 0xe9b64f : 0x232a48, 1);
        pips.fillRect(-W / 2 + 17 + k * step, 6, step - 4, 8);
      }
      c.add(pips);
      const pg = this.add.graphics();
      plate(
        pg,
        -W / 2 + 14,
        26,
        W - 28,
        40,
        full ? 0x15301f : ok ? 0x33230f : 0x12162a,
        full ? 0x4fc37a : ok ? 0xe9b64f : 0x343d66,
        { cut: 8 },
      );
      c.add(pg);
      if (full) c.add(text(this, 0, 46, t('forge.max'), 17, '#8df0ae', { title: true }));
      else {
        const tx = text(this, 12, 46, String(cost), 20, ok ? CSS.gold : '#6f789c', { title: true });
        c.add([tx, icon(this, -tx.width / 2 - 6, 46, 'gem_3', 1.05).setAlpha(ok ? 1 : 0.4)]);
      }
      if (!ok) return;
      c.setSize(W, H).setInteractive({ useHandCursor: true });
      const buy = (): void => {
        save.gold -= cost;
        save.forge[f.id]++;
        persist();
        play('buy');
        this.scene.restart();
      };
      onTap(c, buy, { press: 0.97, drift: 40 });
    });
    backButton(this, t('set.back'), 890, () => this.scene.start('Menu'));
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
