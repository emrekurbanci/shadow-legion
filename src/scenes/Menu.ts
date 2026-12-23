import Phaser from 'phaser';
import { CSS, VIEW } from '../config';
import { ATLAS, groundKey, TEX, WALK_FRAMES } from '../art';
import { setMood } from '../audio';
import { t } from '../i18n';
import { CHAPTERS } from '../meta/data';
import { badge } from '../meta/progress';
import { persist, save } from '../meta/save';
import { tele } from '../telemetry';
import { fmtTime } from '../meta/time';
import { fit, makeButton, textStyle, wrap } from '../ui/Button';
import { backdrop, isTouch } from '../ui/screen';
import { addDot, currencyBar } from '../ui/widgets';
import type { MetaTab } from './Meta';

export class MenuScene extends Phaser.Scene {
  private ground!: Phaser.GameObjects.TileSprite;
  private figures: { img: Phaser.GameObjects.Image; id: string; off: number }[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    setMood('menu');
    this.ground = backdrop(this, groundKey(save.chapters.selected));

    // Süs: muhafız ve etrafında gölge ordusu
    const cx = VIEW.w / 2;
    const cy = 530;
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

    currencyBar(this);
    makeButton(this, cx, 34, t('set.title'), () => this.scene.start('Settings'), {
      w: 130,
      h: 48,
      fontSize: 17,
      tone: 'dim',
      depth: 20,
    });
    fit(
      this.add
        .text(cx, 128, t('game.title'), {
          ...textStyle(52, CSS.gold, true),
          stroke: '#000000',
          strokeThickness: 6,
          align: 'center',
        })
        .setOrigin(0.5)
        .setDepth(10),
      VIEW.w - 30,
    );

    this.chapterPicker(cx, 212);

    const label = (y: number, s: string, color: string): Phaser.GameObjects.Text =>
      this.add
        .text(cx, y, s, {
          ...textStyle(16, color),
          stroke: '#000',
          strokeThickness: 4,
          align: 'center',
          wordWrap: wrap(VIEW.w - 60),
        })
        .setOrigin(0.5)
        .setDepth(10);
    if (save.general) label(718, t('menu.general'), CSS.shadowLight);

    const go = makeButton(this, cx, 772, t('menu.start'), () => this.start(), {
      w: 320,
      h: 70,
      fontSize: 30,
      depth: 10,
    });
    this.tweens.add({ targets: go, scale: 1.03, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Yeni oyuncuya kontrol, eskisine rekor
    const best = save.chapters.best[save.chapters.selected];
    label(
      832,
      save.stats.runs === 0 || best === 0
        ? t(isTouch() ? 'menu.hint' : 'menu.hintKeys')
        : t('menu.best', { t: fmtTime(best) }),
      CSS.inkDim,
    );

    // Yalnızca geliştiricinin ?ben=1 linkinde görünür (oyuncular görmez, bu yüzden çevrilmez)
    if (tele.status === 'owner' && location.search.includes('ben=1'))
      label(166, 'Bu cihaz sayılmıyor ✓', '#7bd88f');

    const now = Date.now();
    const nav: [MetaTab, string, boolean][] = [
      ['talents', 'gem_big', badge.talents(save)],
      ['gear', 'armor', badge.gear(save)],
      ['rewards', 'chest', badge.rewards(save, now)],
    ];
    nav.forEach(([tab, icon, dot], i) => {
      const x = cx + (i - 1) * 168;
      const b = makeButton(this, x, 902, '', () => this.scene.start('Meta', { tab }), {
        w: 156,
        h: 84,
        tone: 'dim',
        depth: 10,
      });
      b.add(this.add.image(0, -14, ATLAS, icon).setScale(3));
      b.add(fit(this.add.text(0, 25, t(`nav.${tab}`), textStyle(16, CSS.ink)).setOrigin(0.5), 140));
      if (dot) b.add(addDot(this, 68, -32));
    });

    this.input.keyboard?.once('keydown-ENTER', () => this.start());
    this.input.keyboard?.once('keydown-SPACE', () => this.start());
  }

  private chapterPicker(cx: number, y: number): void {
    const c = save.chapters;
    const i = c.selected;
    const outline = { stroke: '#000000', strokeThickness: 5 };
    this.add
      .text(cx, y - 14, t('menu.chapter', { n: i + 1 }), { ...textStyle(16, CSS.inkDim), ...outline })
      .setOrigin(0.5)
      .setDepth(10);
    fit(
      this.add
        .text(cx, y + 14, t(`chapter.${CHAPTERS[i].id}`), { ...textStyle(26, CSS.ink, true), ...outline })
        .setOrigin(0.5)
        .setDepth(10),
      350,
    );
    const step = (d: number): void => {
      c.selected = i + d;
      persist();
      this.scene.restart();
    };
    if (i > 0) makeButton(this, 50, y, '‹', () => step(-1), { w: 60, h: 60, fontSize: 34, depth: 10 });
    if (i + 1 < CHAPTERS.length) {
      const open = i + 1 < c.unlocked;
      const b = makeButton(this, VIEW.w - 50, y, '›', () => open && step(1), {
        w: 60,
        h: 60,
        fontSize: 34,
        depth: 10,
        tone: open ? 'gold' : 'dim',
      });
      if (!open) {
        b.setAlpha(0.45);
        this.add
          .text(cx, y + 44, t('menu.locked', { name: t(`chapter.${CHAPTERS[i].id}`) }), {
            ...textStyle(14, CSS.inkDim),
            ...outline,
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(10);
      }
    }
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
