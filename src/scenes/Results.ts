import Phaser from 'phaser';
import { CSS, VIEW } from '../config';
import { TEX } from '../art';
import { t } from '../i18n';
import { fmtTime, saveBest } from '../meta/bestTime';
import { makeButton, textStyle } from '../ui/Button';

export interface ResultsData {
  time: number;
  kills: number;
  level: number;
  peakArmy: number;
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    const best = saveBest(data.time);
    const cx = VIEW.w / 2;
    this.add.tileSprite(0, 0, VIEW.w, VIEW.h, TEX.ground).setOrigin(0);
    this.add.image(cx, VIEW.h / 2, TEX.vignette).setScale(2);
    this.add.rectangle(cx, VIEW.h / 2, VIEW.w, VIEW.h, 0x07050b, 0.55);

    this.add
      .text(cx, 190, t('results.title'), {
        ...textStyle(58, CSS.blood, true),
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

    makeButton(this, cx, 640, t('results.again'), () => this.scene.start('Run'), {
      w: 300,
      h: 66,
      fontSize: 26,
    });
    makeButton(this, cx, 730, t('results.menu'), () => this.scene.start('Menu'), {
      w: 300,
      h: 56,
      fontSize: 20,
      tone: 'dim',
    });
  }
}
