import Phaser from 'phaser';
import { boardOn } from '../board';
import { CSS, ENEMY_DEFS, ENEMY_INDEX, PALETTE, VIEW } from '../config';
import { ATLAS, groundKey, TEX, WALK_FRAMES } from '../art';
import { play, setMood } from '../audio';
import { t } from '../i18n';
import { CHAPTERS, SEALS } from '../meta/data';
import { badge } from '../meta/progress';
import { persist, save } from '../meta/save';
import { playtime } from '../portal';
import { tele } from '../telemetry';
import { fmtTime } from '../meta/time';
import { rankOf } from '../meta/tower';
import { fit, makeButton, onTap, textStyle, wrap } from '../ui/Button';
import { backdrop, isTouch, MAX_W, noTint } from '../ui/screen';
import { addDot, currencyBar, fitted, rankBadge, sealIcon, sealRow } from '../ui/widgets';
import type { MetaTab } from './Meta';

export class MenuScene extends Phaser.Scene {
  private ground!: Phaser.GameObjects.TileSprite;
  private figures: { img: Phaser.GameObjects.Image; id: string; off: number }[] = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    setMood('menu');
    playtime(false);
    this.ground = backdrop(this, groundKey(save.chapters.selected));

    // Süs: muhafız, etrafında gölge ordusu, arkada bölümün lordu
    const cx = VIEW.w / 2;
    const cy = 520;
    this.figures = [];
    const boss = this.add
      .image(cx, cy - 150, ATLAS, `s_${ENEMY_DEFS[ENEMY_INDEX[CHAPTERS[save.chapters.selected].boss]].spr}_0`)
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
    const rv = save.rival;
    const two = save.general && rv.floor > 0;
    if (save.general) label(two ? 700 : 716, t('menu.general'), CSS.shadowLight);
    if (rv.floor > 0) label(two ? 721 : 716, t('menu.rival', { name: rv.nick, n: rv.floor }), CSS.gold);

    // İlk koşuda tek büyük düğme; sonra yanında Sonsuz Kule
    const first = save.stats.runs === 0 && rv.floor === 0;
    const go = makeButton(this, first ? cx : 142, 772, t('menu.start'), () => this.start(), {
      w: first ? 320 : 250,
      h: 72,
      fontSize: 28,
      depth: 10,
    });
    if (!first) this.towerButton(398, 772);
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
      label(72, 'Bu cihaz sayılmıyor ✓', '#7bd88f');

    const now = Date.now();
    const nav: [string, string, boolean, () => void][] = (
      [
        ['talents', 'gem_big', badge.talents(save)],
        ['gear', 'armor', badge.gear(save)],
        ['rewards', 'chest', badge.rewards(save, now)],
      ] as [MetaTab, string, boolean][]
    ).map(([tab, icon, dot]) => [tab, icon, dot, () => void this.scene.start('Meta', { tab })]);
    if (boardOn) nav.push(['board', 'trophy', false, () => void this.scene.start('Board', { fresh: true })]);
    const w = nav.length > 3 ? 122 : 156;
    nav.forEach(([key, icon, dot, open], i) => {
      const x = cx + (i - (nav.length - 1) / 2) * (w + 10);
      const b = makeButton(this, x, 902, '', open, { w, h: 84, tone: 'dim', depth: 10 });
      b.add(this.add.image(0, -14, ATLAS, icon).setScale(3));
      b.add(fitted(this, 0, 25, t(`nav.${key}`), 16, CSS.ink, w - 14));
      if (dot) b.add(addDot(this, w / 2 - 10, -32));
    });

    this.input.keyboard?.once('keydown-ENTER', () => this.start());
    this.input.keyboard?.once('keydown-SPACE', () => this.start());
  }

  private towerButton(x: number, y: number): void {
    const best = save.tower.best;
    const b = makeButton(this, x, y, '', () => this.scene.start('Run', { tower: true }), {
      w: 250,
      h: 72,
      tone: 'shadow',
      depth: 10,
    });
    b.add(this.add.image(-94, 0, ATLAS, 'tower').setScale(3.4));
    b.add(fitted(this, 24, best > 0 ? -13 : 0, t('menu.tower'), 21, CSS.shadowLight, 176));
    if (best === 0) return;
    const s = fitted(this, 36, 16, t('tower.floorN', { n: best }), 16, CSS.gold, 130);
    b.add(s);
    b.add(rankBadge(this, 36 - s.displayWidth / 2 - 18, 16, rankOf(best), 23));
  }

  /** Mühür hedeflerini gösteren pencere. */
  private showSeals(): void {
    const cx = VIEW.w / 2;
    const i = save.chapters.selected;
    const goal = CHAPTERS[i].seal;
    const box = this.add.container(0, 0).setDepth(40);
    const close = (): void => box.destroy();
    const dim = this.add.rectangle(cx, VIEW.h / 2, MAX_W, VIEW.h, 0x07050b, 0.84).setInteractive();
    onTap(dim, close, { press: 1 });
    const g = this.add.graphics();
    g.fillStyle(PALETTE.panel, 1);
    g.fillRoundedRect(20, 270, VIEW.w - 40, 420, 16);
    g.lineStyle(2, PALETTE.gold, 1);
    g.strokeRoundedRect(20, 270, VIEW.w - 40, 420, 16);
    box.add([dim, g, fitted(this, cx, 306, t('seal.title'), 25, CSS.gold, VIEW.w - 80)]);
    box.add(fitted(this, cx, 338, t(`chapter.${CHAPTERS[i].id}`), 16, CSS.inkDim, VIEW.w - 80));
    SEALS.forEach((s, k) => {
      const y = 396 + k * 78;
      const has = ((save.seals[i] >> k) & 1) === 1;
      const im = this.add.image(68, y, ATLAS, sealIcon(k)).setScale(3.4);
      if (!has) im.setTint(0x4a4060).setAlpha(noTint(this) ? 0.3 : 1);
      const text = this.add
        .text(110, y - 13, t(`seal.${s.goal}`, { v: goal[s.goal] }), {
          ...textStyle(17, has ? CSS.ink : CSS.inkDim),
          wordWrap: wrap(340),
        })
        .setOrigin(0, 0.5);
      const bonus = this.add
        .text(110, y + 20, t(`talent.${s.bonus}.desc`, { v: s.per }), textStyle(15, CSS.shadowLight))
        .setOrigin(0, 0.5);
      box.add([im, text, bonus]);
      if (has) box.add(this.add.text(486, y, '✓', textStyle(28, '#7bd88f')).setOrigin(0.5));
    });
    box.add(
      this.add
        .text(cx, 646, t('seal.hint'), {
          ...textStyle(15, CSS.inkDim),
          align: 'center',
          wordWrap: wrap(VIEW.w - 70),
        })
        .setOrigin(0.5),
    );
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
    // Üç mühür: dokununca hedefleri gösterir (ilk koşudan sonra)
    if (save.stats.runs > 0) {
      for (const im of sealRow(this, cx, y + 50, save.seals[i], 1.8, 36)) im.setDepth(10);
      onTap(this.add.zone(cx, y + 50, 160, 44).setInteractive({ useHandCursor: true }), () => {
        play('click');
        this.showSeals();
      });
    }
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
          .text(
            cx,
            y + (save.stats.runs > 0 ? 80 : 44),
            t('menu.locked', { name: t(`chapter.${CHAPTERS[i].id}`) }),
            {
              ...textStyle(14, CSS.inkDim),
              ...outline,
              strokeThickness: 4,
            },
          )
          .setOrigin(0.5)
          .setDepth(10);
      }
    }
  }

  private start(): void {
    this.scene.start('Run', { tower: false });
  }

  update(time: number, delta: number): void {
    for (const f of this.figures) {
      f.img.setFrame(`${f.id}_${Math.floor(time / 180 + f.off) % WALK_FRAMES}`);
    }
    this.ground.tilePositionX += delta * 0.01;
    this.ground.tilePositionY += delta * 0.006;
  }
}
