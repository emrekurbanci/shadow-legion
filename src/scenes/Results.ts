import Phaser from 'phaser';
import { CSS, RUN, VIEW } from '../config';
import { ATLAS, TEX } from '../art';
import { t } from '../i18n';
import { fmtTime, saveBest } from '../meta/bestTime';
import { makeButton, textStyle } from '../ui/Button';

export interface ResultsData {
  time: number;
  kills: number;
  level: number;
  peakArmy: number;
  won: boolean;
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    const best = saveBest(data.time);
    const cx = VIEW.w / 2;
    this.add.tileSprite(0, 0, VIEW.w, VIEW.h, TEX.ground).setOrigin(0);
    this.add.image(cx, VIEW.h / 2, TEX.vignette).setDisplaySize(VIEW.w, VIEW.h);
    this.add.rectangle(cx, VIEW.h / 2, VIEW.w, VIEW.h, 0x07050b, 0.55);

    this.add
      .text(cx, 190, t(data.won ? 'results.won' : 'results.title'), {
        ...textStyle(58, data.won ? CSS.gold : CSS.blood, true),
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const items: [string, string][] = [
      [fmtTime(data.time), t('results.time')],
      [String(data.kills), t('results.kills')],
      [String(data.level), t('results.level')],
      [String(data.peakArmy), t('results.army')],
    ];
    items.forEach(([val, label], i) => {
      const x = 90 + i * 120;
      this.add.text(x, 360, val, textStyle(34, i === 3 ? CSS.shadowLight : CSS.gold, true)).setOrigin(0.5);
      this.add.text(x, 400, label, { ...textStyle(15, CSS.inkDim), fontStyle: '500' }).setOrigin(0.5);
    });
    this.add
      .text(cx, 470, t('results.best', { t: fmtTime(best) }), {
        ...textStyle(16, CSS.inkDim),
        fontStyle: '500',
      })
      .setOrigin(0.5);

    // Zafer: General; yenilgi: hedefe ne kadar kaldı
    if (data.won) {
      this.add.image(cx, 545, TEX.glow).setScale(4).setTint(0x8b5cf6).setAlpha(0.7);
      const g = this.add.image(cx, 545, ATLAS, 's_boss_0').setScale(3);
      this.tweens.add({ targets: g, y: 538, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const left = Math.max(0, RUN.bossAt - data.time);
    const msg = data.won
      ? t('results.general')
      : left > 0
        ? t('results.left', { t: fmtTime(Math.ceil(left)) })
        : t('results.bossLeft');
    this.add
      .text(cx, data.won ? 640 : 550, msg, {
        ...textStyle(19, CSS.shadowLight),
        align: 'center',
        wordWrap: { width: VIEW.w - 80 },
      })
      .setOrigin(0.5);

    makeButton(this, cx, 730, t('results.again'), () => this.scene.start('Run'), {
      w: 300,
      h: 66,
      fontSize: 26,
    });
    makeButton(this, cx, 815, t('results.menu'), () => this.scene.start('Menu'), {
      w: 300,
      h: 56,
      fontSize: 20,
      tone: 'dim',
    });
  }
}
