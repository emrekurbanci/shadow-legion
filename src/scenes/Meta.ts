import Phaser from 'phaser';
import { ATLAS, groundKey } from '../art';
import { play, type Sfx } from '../audio';
import { CSS, PALETTE, VIEW } from '../config';
import { t } from '../i18n';
import {
  AFK,
  GEAR_BONUS,
  GEAR_SLOTS,
  LOGIN,
  MERGE_N,
  QUESTS,
  RARITY_COLORS,
  SOUL_CHEST,
  TALENTS,
  talentCost,
} from '../meta/data';
import {
  afkGold,
  badge,
  buyTalent,
  canBuyTalent,
  canMerge,
  claimAfk,
  claimLogin,
  claimQuest,
  equipped,
  loginReady,
  merge,
  openSoulChest,
  questReady,
  rollQuestDay,
  type Item,
} from '../meta/progress';
import { persist, save } from '../meta/save';
import { fit, makeButton, textStyle, wrap } from '../ui/Button';
import { backdrop } from '../ui/screen';
import { addDot, currencyBar, SLOT_ICON } from '../ui/widgets';

export type MetaTab = 'talents' | 'gear' | 'rewards';
const TABS: MetaTab[] = ['talents', 'gear', 'rewards'];
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Kalıcı ilerleme ekranı: yetenekler, ekipman, ödüller. Her işlemden sonra kaydeder ve yeniden çizer. */
export class MetaScene extends Phaser.Scene {
  private tab: MetaTab = 'talents';
  private toast: string | null = null;

  constructor() {
    super('Meta');
  }

  init(data: { tab?: MetaTab; toast?: string }): void {
    this.tab = data.tab ?? 'talents';
    this.toast = data.toast ?? null;
  }

  create(): void {
    const cx = VIEW.w / 2;
    backdrop(this, groundKey(save.chapters.selected), 0.62);
    currencyBar(this);
    const now = Date.now();
    rollQuestDay(save, now);

    this.add
      .text(cx, 100, t(`nav.${this.tab}`), {
        ...textStyle(38, CSS.gold, true),
        stroke: '#000',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    if (this.tab === 'talents') this.talents();
    else if (this.tab === 'gear') this.gear();
    else this.rewards(now);

    // Alt çubuk: geri + sekmeler
    makeButton(this, 56, 905, '‹', () => this.scene.start('Menu'), { w: 80, h: 70, fontSize: 36 });
    TABS.forEach((tab, i) => {
      const b = makeButton(this, 174 + i * 144, 905, t(`nav.${tab}`), () => this.scene.restart({ tab }), {
        w: 134,
        h: 70,
        fontSize: 18,
        tone: tab === this.tab ? 'shadow' : 'dim',
      });
      const dot = tab === 'rewards' ? badge.rewards(save, now) : badge[tab](save);
      if (dot && tab !== this.tab) b.add(addDot(this, 58, -26));
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));

    if (this.toast) {
      const o = this.add
        .text(cx, 480, this.toast, {
          ...textStyle(26, CSS.gold),
          backgroundColor: '#0d0a14ee',
          padding: { x: 22, y: 14 },
          align: 'center',
        })
        .setOrigin(0.5)
        .setDepth(50);
      this.tweens.add({
        targets: o,
        y: 440,
        alpha: 0,
        delay: 900,
        duration: 500,
        onComplete: () => o.destroy(),
      });
    }
  }

  private done(toast?: string, sfx: Sfx = 'coin'): void {
    play(sfx);
    persist();
    this.scene.restart({ tab: this.tab, toast });
  }

  private itemName(it: Item): string {
    return `${t(`rarity.${it.rarity}`)} ${t(`gear.${it.slot}`)}`;
  }

  private panel(x: number, y: number, w: number, h: number, edge: number = PALETTE.panelEdge): void {
    const g = this.add.graphics();
    g.fillStyle(PALETTE.panel, 0.95);
    g.fillRoundedRect(x, y, w, h, 14);
    g.lineStyle(2, edge, 1);
    g.strokeRoundedRect(x, y, w, h, 14);
  }

  // ---------- Yetenekler ----------
  private talents(): void {
    const w = 248;
    const h = 166;
    TALENTS.forEach((d, i) => {
      const x = 14 + (i % 2) * (w + 16);
      const y = 140 + Math.floor(i / 2) * (h + 10);
      const lv = save.talents[d.id];
      const max = lv >= d.max;
      this.panel(x, y, w, h, max ? PALETTE.gold : PALETTE.panelEdge);
      this.add.text(x + 30, y + 30, d.icon, textStyle(30, CSS.gold)).setOrigin(0.5);
      fit(this.add.text(x + 56, y + 14, t(`talent.${d.id}.name`), textStyle(18, CSS.ink)), w - 66);
      fit(
        this.add.text(
          x + 56,
          y + 40,
          t(`talent.${d.id}.desc`, { v: lv * d.per }),
          textStyle(15, CSS.shadowLight),
        ),
        w - 66,
      );
      const g = this.add.graphics();
      for (let k = 0; k < d.max; k++) {
        g.fillStyle(k < lv ? PALETTE.gold : 0x3a2f48, 1);
        g.fillRect(x + 16 + k * 22, y + 74, 18, 6);
      }
      if (max) {
        this.add.text(x + w / 2, y + 124, t('talent.max'), textStyle(18, CSS.gold)).setOrigin(0.5);
        return;
      }
      const ok = canBuyTalent(save, d.id);
      const b = makeButton(
        this,
        x + w / 2,
        y + 124,
        '',
        () => {
          if (buyTalent(save, d.id)) this.done(undefined, 'merge');
        },
        { w: w - 32, h: 54, tone: ok ? 'gold' : 'dim' },
      );
      b.add(this.add.image(-32, 0, ATLAS, 'coin').setScale(2.6));
      b.add(
        this.add
          .text(-12, 0, String(talentCost(lv)), textStyle(20, ok ? CSS.gold : CSS.inkDim))
          .setOrigin(0, 0.5),
      );
      if (!ok) b.setAlpha(0.6);
    });
  }

  // ---------- Ekipman ----------
  private gear(): void {
    this.add
      .text(VIEW.w / 2, 150, t('gear.hint'), {
        ...textStyle(15, CSS.inkDim),
        align: 'center',
        wordWrap: wrap(VIEW.w - 50),
      })
      .setOrigin(0.5);
    GEAR_SLOTS.forEach((slot, si) => {
      const y = 186 + si * 186;
      const best = equipped(save, slot);
      this.panel(14, y, VIEW.w - 28, 176, best >= 0 ? RARITY_COLORS[best] : PALETTE.panelEdge);
      this.add.image(52, y + 40, ATLAS, SLOT_ICON[slot]).setScale(slot === 'weapon' ? 3 : 4);
      this.add.text(92, y + 14, t(`gear.${slot}`), textStyle(20, CSS.ink));
      fit(
        this.add.text(
          92,
          y + 40,
          best < 0
            ? t('gear.none')
            : `${t(`rarity.${best}`)} · ${t(`gear.${slot}.v`, { v: GEAR_BONUS[slot][best] })}`,
          textStyle(16, best < 0 ? CSS.inkDim : hex(RARITY_COLORS[best])),
        ),
        410,
      );
      RARITY_COLORS.forEach((c, r) => {
        const n = save.gear[slot][r];
        const x = 66 + r * 102;
        const can = canMerge(save, slot, r);
        const cell = this.add.graphics();
        cell.fillStyle(0x0d0a14, 1);
        cell.fillRoundedRect(x - 44, y + 74, 88, 90, 10);
        cell.lineStyle(can ? 3 : 2, c, n > 0 ? 1 : 0.3);
        cell.strokeRoundedRect(x - 44, y + 74, 88, 90, 10);
        fit(this.add.text(x, y + 90, t(`rarity.${r}`), textStyle(13, hex(c))).setOrigin(0.5), 82);
        this.add
          .text(
            x,
            y + 114,
            r < RARITY_COLORS.length - 1 ? `${n}/${MERGE_N}` : `${n}`,
            textStyle(18, n > 0 ? CSS.ink : '#5c5068'),
          )
          .setOrigin(0.5);
        if (!can) return;
        fit(this.add.text(x, y + 145, t('gear.merge'), textStyle(14, CSS.gold)).setOrigin(0.5), 82);
        this.add
          .zone(x, y + 119, 96, 94)
          .setInteractive({ useHandCursor: true })
          .on('pointerup', () => {
            if (merge(save, slot, r)) this.done(this.itemName({ slot, rarity: r + 1 }), 'merge');
          });
      });
    });
    const y = 752;
    this.panel(14, y, VIEW.w - 28, 92, PALETTE.shadow);
    this.add.image(56, y + 46, ATLAS, 'chest').setScale(4);
    fit(this.add.text(98, y + 18, t('gear.soulChest'), textStyle(19, CSS.ink)), 270);
    this.add.text(98, y + 46, t('gear.soulDesc', { n: SOUL_CHEST.cost }), {
      ...textStyle(14, CSS.inkDim),
      wordWrap: wrap(270),
    });
    const ok = save.souls >= SOUL_CHEST.cost;
    const b = makeButton(
      this,
      VIEW.w - 82,
      y + 46,
      t('gear.open'),
      () => {
        const it = openSoulChest(save);
        if (it) this.done(this.itemName(it), 'merge');
      },
      { w: 112, h: 60, tone: ok ? 'shadow' : 'dim' },
    );
    if (!ok) b.setAlpha(0.5);
  }

  // ---------- Ödüller ----------
  private rewards(now: number): void {
    // 7 günlük giriş
    this.panel(14, 136, VIEW.w - 28, 250);
    this.add.text(32, 150, t('rew.login'), textStyle(20, CSS.ink));
    const ready = loginReady(save, now);
    // Bugünkü alındıysa sıra yarının ödülünde
    const cur = save.daily.streak % LOGIN.length;
    LOGIN.forEach((r, i) => {
      const x = 60 + i * 70;
      const got = i < cur || (!ready && cur === 0);
      const today = i === cur && ready;
      const g = this.add.graphics();
      g.fillStyle(today ? 0x3a2a12 : 0x0d0a14, 1);
      g.fillRoundedRect(x - 32, 188, 64, 108, 10);
      g.lineStyle(today ? 3 : 2, today ? PALETTE.gold : 0x3a2f48, 1);
      g.strokeRoundedRect(x - 32, 188, 64, 108, 10);
      fit(this.add.text(x, 203, t('rew.day', { n: i + 1 }), textStyle(12, CSS.inkDim)).setOrigin(0.5), 58);
      const icon = r.gold ? 'coin' : r.souls ? 'soulstone' : 'armor';
      const im = this.add.image(x, 238, ATLAS, icon).setScale(3.4);
      const label = r.gold ? String(r.gold) : r.souls ? `×${r.souls}` : t(`rarity.${r.rarity}`);
      const tx = fit(this.add.text(x, 278, label, textStyle(14, CSS.gold)).setOrigin(0.5), 58);
      if (got) {
        im.setAlpha(0.25);
        tx.setText('✓').setColor('#7bd88f');
      }
    });
    const lb = makeButton(
      this,
      VIEW.w / 2,
      343,
      t(ready ? 'rew.claim' : 'rew.tomorrow'),
      () => {
        if (!loginReady(save, Date.now())) return;
        const r = LOGIN[save.daily.streak % LOGIN.length];
        const it = claimLogin(save, Date.now());
        this.done(it ? this.itemName(it) : r.gold ? `+${r.gold}` : `+${r.souls}`);
      },
      { w: 240, h: 56, tone: ready ? 'gold' : 'dim' },
    );
    if (!ready) lb.setAlpha(0.6);

    // Günlük görevler
    this.panel(14, 400, VIEW.w - 28, 288);
    this.add.text(32, 414, t('rew.quests'), textStyle(20, CSS.ink));
    QUESTS.forEach((q, i) => {
      const y = 452 + i * 76;
      const p = Math.min(q.n, save.daily.progress[q.stat]);
      const claimed = save.daily.claimed[i];
      const can = questReady(save, i);
      fit(
        this.add.text(32, y, t(`rew.q.${q.stat}`, { n: q.n }), textStyle(16, claimed ? CSS.inkDim : CSS.ink)),
        375,
      );
      const g = this.add.graphics();
      g.fillStyle(0x3a2f48, 1);
      g.fillRect(32, y + 30, 300, 12);
      g.fillStyle(PALETTE.shadow, 1);
      g.fillRect(32, y + 30, (300 * p) / q.n, 12);
      this.add.text(340, y + 36, `${p}/${q.n}`, textStyle(12, CSS.inkDim)).setOrigin(0, 0.5);
      const b = makeButton(
        this,
        VIEW.w - 78,
        y + 26,
        claimed ? t('rew.done') : `+${q.gold}`,
        () => {
          if (claimQuest(save, i)) this.done(`+${q.gold}`);
        },
        { w: 104, h: 54, fontSize: 18, tone: can ? 'gold' : 'dim' },
      );
      if (!can) b.setAlpha(0.6);
    });

    // AFK
    this.panel(14, 702, VIEW.w - 28, 140, PALETTE.gold);
    this.add.image(66, 772, ATLAS, 'chest').setScale(5);
    fit(this.add.text(116, 720, t('rew.afk'), textStyle(20, CSS.ink)), 250);
    this.add.text(116, 750, t('rew.afkDesc', { n: AFK.maxHours }), {
      ...textStyle(14, CSS.inkDim),
      wordWrap: wrap(250),
    });
    const gold = afkGold(save, now);
    if (gold === 0) this.add.text(116, 806, t('rew.afkEmpty'), textStyle(13, CSS.shadowLight));
    const ab = makeButton(
      this,
      VIEW.w - 86,
      772,
      `+${gold}`,
      () => {
        const n = claimAfk(save, Date.now());
        if (n > 0) this.done(`+${n}`);
      },
      { w: 120, h: 64, tone: gold > 0 ? 'gold' : 'dim' },
    );
    if (gold === 0) ab.setAlpha(0.6);
  }
}
