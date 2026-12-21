import Phaser from 'phaser';
import { CSS, FONT, VIEW } from '../config';
import { TEX } from '../art';
import { t } from '../i18n';
import { fmtTime, loadBest } from '../meta/bestTime';
import { makeButton, textStyle } from '../ui/Button';

export class MenuScene extends Phaser.Scene {
  private ground!: Phaser.GameObjects.TileSprite;
  private figures: Phaser.GameObjects.Image[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    this.ground = this.add.tileSprite(0, 0, VIEW.w, VIEW.h, TEX.ground).setOrigin(0);
    this.add.image(VIEW.w / 2, VIEW.h / 2, TEX.vignette).setScale(2);

    // Süs: muhafız ve etrafında gölge ordusu
    const cx = VIEW.w / 2;
    const cy = 560;
    this.figures = [];
    const hero = this.add.image(cx, cy, TEX.hero).setScale(2.2).setDepth(5);
    this.figures.push(hero);
    const kinds = [TEX.shadowSoldier, TEX.shadowArcher, TEX.shadowBrute];
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4;
      const r = 70 + Math.sqrt(i) * 38;
      const img = this.add
        .image(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7 + 10, kinds[i % 3])
        .setScale(1.4)
        .setDepth(4)
        .setFlipX(Math.cos(a) < 0);
      this.figures.push(img);
      this.tweens.add({
        targets: img,
        y: img.y - 6,
        duration: 900 + i * 60,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.inOut',
      });
    }
    this.tweens.add({ targets: hero, y: cy - 5, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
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

  update(_time: number, delta: number): void {
    this.ground.tilePositionX += delta * 0.01;
    this.ground.tilePositionY += delta * 0.006;
  }
}
