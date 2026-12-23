import Phaser from 'phaser';
import { CSS, RUN, VIEW } from '../config';
import { ATLAS, groundKey, TEX } from '../art';
import { play, setMood } from '../audio';
import { t } from '../i18n';
import { CHAPTERS, RARITY_COLORS } from '../meta/data';
import { badge, type RunReward } from '../meta/progress';
import { save } from '../meta/save';
import { fmtTime } from '../meta/time';
import { backdrop } from '../ui/screen';
import { addDot, SLOT_ICON } from '../ui/widgets';
import { fit, makeButton, textStyle, wrap } from '../ui/Button';

export interface ResultsData {
  chapter: number;
  time: number;
  kills: number;
  level: number;
  peakArmy: number;
  won: boolean;
  reward: RunReward | null;
}

export class ResultsScene extends Phaser.Scene {
  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    const best = save.chapters.best[data.chapter];
    const boss = t(`boss.final.${CHAPTERS[data.chapter].id}`);
    const cx = VIEW.w / 2;
    setMood('menu');
    backdrop(this, groundKey(data.chapter), 0.55);

    fit(
      this.add
        .text(cx, 105, t(data.won ? 'results.won' : 'results.title'), {
          ...textStyle(58, data.won ? CSS.gold : CSS.blood, true),
          stroke: '#000000',
          strokeThickness: 6,
        })
        .setOrigin(0.5),
      VIEW.w - 40,
    );

    const items: [string, string][] = [
      [fmtTime(data.time), t('results.time')],
      [String(data.kills), t('results.kills')],
      [String(data.level), t('results.level')],
      [String(data.peakArmy), t('results.army')],
    ];
    items.forEach(([val, label], i) => {
      const x = 90 + i * 120;
      this.add.text(x, 205, val, textStyle(34, i === 3 ? CSS.shadowLight : CSS.gold, true)).setOrigin(0.5);
      fit(
        this.add.text(x, 243, label, { ...textStyle(15, CSS.inkDim), fontStyle: '500' }).setOrigin(0.5),
        112,
      );
    });
    this.add
      .text(cx, 285, t('results.best', { t: fmtTime(best) }), {
        ...textStyle(16, CSS.inkDim),
        fontStyle: '500',
      })
      .setOrigin(0.5);

    // Zafer: General; yenilgi: hedefe ne kadar kaldı
    if (data.won) {
      this.add.image(cx, 385, TEX.glow).setScale(4).setTint(0x8b5cf6).setAlpha(0.7);
      const g = this.add.image(cx, 385, ATLAS, 's_boss_0').setScale(3);
      this.tweens.add({ targets: g, y: 378, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    const left = Math.max(0, RUN.bossAt - data.time);
    const msg = data.won
      ? t('results.general', { boss })
      : left > 0
        ? t('results.left', { boss, t: fmtTime(Math.ceil(left)) })
        : t('results.bossLeft', { boss });
    this.add
      .text(cx, data.won ? 490 : 370, msg, {
        ...textStyle(19, CSS.shadowLight),
        align: 'center',
        wordWrap: wrap(VIEW.w - 80),
      })
      .setOrigin(0.5);

    if (data.reward) this.rewards(data.reward, cx, 580);

    makeButton(
      this,
      cx,
      800,
      t((data.reward?.unlocked ?? -1) >= 0 ? 'results.next' : 'results.again'),
      () => this.scene.start('Run'),
      {
        w: 300,
        h: 66,
        fontSize: 26,
      },
    );
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Run'));
    const menu = makeButton(this, cx, 882, t('results.menu'), () => this.scene.start('Menu'), {
      w: 300,
      h: 56,
      fontSize: 20,
      tone: 'dim',
    });
    // Harcanacak bir şey varsa oyuncuyu menüye çağır
    if (badge.talents(save) || badge.gear(save)) menu.add(addDot(this, 140, -20));
  }

  private rewards(r: RunReward, cx: number, y: number): void {
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1424, 0.92);
    bg.fillRoundedRect(40, y - 48, VIEW.w - 80, 186, 16);
    bg.lineStyle(2, 0x5b4630, 1);
    bg.strokeRoundedRect(40, y - 48, VIEW.w - 80, 186, 16);
    this.add.text(cx, y - 24, t('results.earned'), textStyle(16, CSS.inkDim)).setOrigin(0.5);

    this.time.delayedCall(250, () => play('coin'));
    // Altın sayarak artar
    const row = r.souls > 0 ? [cx - 80, cx + 110] : [cx - 20];
    this.add.image(row[0] - 45, y + 18, ATLAS, 'coin').setScale(4);
    const g = this.add.text(row[0] - 18, y + 18, '+0', textStyle(32, CSS.gold)).setOrigin(0, 0.5);
    this.tweens.addCounter({
      from: 0,
      to: r.gold,
      duration: 900,
      ease: 'Cubic.out',
      onUpdate: (tw) => g.setText(`+${Math.round(tw.getValue() ?? 0)}`),
    });
    if (r.souls > 0) {
      this.add.image(row[1] - 35, y + 18, ATLAS, 'soulstone').setScale(3.5);
      this.add.text(row[1] - 10, y + 18, `+${r.souls}`, textStyle(28, CSS.shadowLight)).setOrigin(0, 0.5);
    }
    r.items.forEach((it, i) => {
      const x = cx + (i - (r.items.length - 1) / 2) * 140;
      const im = this.add.image(x, y + 72, ATLAS, SLOT_ICON[it.slot]).setScale(0);
      this.tweens.add({
        targets: im,
        scale: it.slot === 'weapon' ? 2.4 : 3.2,
        delay: 500 + i * 180,
        duration: 260,
        ease: 'Back.out',
      });
      const c = `#${RARITY_COLORS[it.rarity].toString(16)}`;
      fit(
        this.add
          .text(x, y + 118, `${t(`rarity.${it.rarity}`)} ${t(`gear.${it.slot}`)}`, textStyle(14, c))
          .setOrigin(0.5),
        134,
      );
    });
    if (r.unlocked >= 0) {
      fit(
        this.add
          .text(cx, y + 160, t('results.unlocked', { name: t(`chapter.${CHAPTERS[r.unlocked].id}`) }), {
            ...textStyle(17, CSS.gold),
            stroke: '#000',
            strokeThickness: 4,
          })
          .setOrigin(0.5),
        VIEW.w - 30,
      );
    }
  }
}
