import Phaser from 'phaser';
import { CSS, FONT, VIEW } from '../config';
import { ATLAS, TEX, WALK_FRAMES } from '../art';
import { hasGeneral } from '../meta/general';
import { t } from '../i18n';
import { fmtTime, loadBest } from '../meta/bestTime';
import { makeButton, textStyle } from '../ui/Button';

export class MenuScene extends Phaser.Scene {
  private ground!: Phaser.GameObjects.TileSprite;
  private figures: { img: Phaser.GameObjects.Image; id: string; off: number }[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    this.ground = this.add.tileSprite(0, 0, VIEW.w, VIEW.h, TEX.ground).setOrigin(0);
    this.add.image(VIEW.w / 2, VIEW.h / 2, TEX.vignette).setDisplaySize(VIEW.w, VIEW.h);

    // Süs: muhafız ve etrafında gölge ordusu
    const cx = VIEW.w / 2;
    const cy = 560;
    this.figures = [];
    const boss = this.add
      .image(cx, cy - 150, ATLAS, 's_boss_0')
      .setScale(6)
      .setAlpha(0.55)
      .setDepth(2);
    this.tweens.add({
      targets: boss,
      y: boss.y - 8,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    const kinds = ['s_imp', 's_ghoul', 's_archer', 's_caster', 's_brute', 's_warlord'];
    // Arkadan öne: üç sıra asker, önde muhafız
    const rows = [
      { y: -10, n: 5, s: 2.6, gap: 92 },
      { y: 62, n: 6, s: 3, gap: 88 },
    ];
    let k = 0;
    rows.forEach((r, ri) => {
      for (let i = 0; i < r.n; i++) {
        const x = cx + (i - (r.n - 1) / 2) * r.gap;
        const id = kinds[(k * 5 + ri) % kinds.length];
        const big = id === 's_brute' || id === 's_warlord';
        const img = this.add
          .image(x, cy + r.y + (big ? -12 : 0), ATLAS, `${id}_0`)
          .setScale(r.s)
          .setDepth(3 + ri)
          .setFlipX(x > cx);
        this.figures.push({ img, id, off: k * 0.6 });
        k++;
      }
    });
    const hero = this.add
      .image(cx, cy + 118, ATLAS, 'hero_0')
      .setScale(5)
      .setDepth(6);
    this.figures.push({ img: hero, id: 'hero', off: 0 });
    this.add
      .image(cx, cy + 10, TEX.glow)
      .setScale(7)
      .setTint(0x8b5cf6)
      .setAlpha(0.45)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1);

    this.add
      .text(cx, 150, t('game.title'), {
        ...textStyle(54, CSS.gold, true),
        stroke: '#000000',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(10);
    this.add
      .text(cx, 235, t('game.subtitle'), {
        ...textStyle(18, CSS.shadowLight),
        fontStyle: '500',
        align: 'center',
        wordWrap: { width: VIEW.w - 80 },
      })
      .setOrigin(0.5)
      .setDepth(10);

    makeButton(this, cx, 800, t('menu.start'), () => this.start(), {
      w: 300,
      h: 68,
      fontSize: 28,
      depth: 10,
    });
    this.add
      .text(cx, 880, t('menu.hint'), {
        ...textStyle(14, CSS.inkDim),
        fontStyle: '500',
        align: 'center',
        wordWrap: { width: VIEW.w - 80 },
      })
      .setOrigin(0.5)
      .setDepth(10);
    if (hasGeneral()) {
      this.add
        .text(cx, 748, t('menu.general'), {
          ...textStyle(16, CSS.shadowLight),
          stroke: '#000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(10);
    }
    const best = loadBest();
    if (best > 0) {
      this.add
        .text(cx, 925, t('menu.best', { t: fmtTime(best) }), {
          ...textStyle(15, CSS.gold),
          fontFamily: FONT.body,
        })
        .setOrigin(0.5)
        .setDepth(10);
    }

    this.input.keyboard?.once('keydown-ENTER', () => this.start());
    this.input.keyboard?.once('keydown-SPACE', () => this.start());
  }

  private start(): void {
    this.scene.start('Run');
  }

  update(time: number, delta: number): void {
    for (const f of this.figures) {
      f.img.setFrame(`${f.id}_${Math.floor(time / 180 + f.off) % WALK_FRAMES}`);
    }
    this.ground.tilePositionX += delta * 0.01;
    this.ground.tilePositionY += delta * 0.006;
  }
}
