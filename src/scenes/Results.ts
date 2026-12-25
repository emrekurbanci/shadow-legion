import Phaser from 'phaser';
import { CSS, ENEMY_DEFS, ENEMY_INDEX, RUN, VIEW } from '../config';
import { ATLAS, groundKey, TEX } from '../art';
import { play, setMood } from '../audio';
import { boardOn, loadBoard, myEntry, setNick, submitBest, withMe } from '../board';
import { t } from '../i18n';
import { CHAPTERS, RARITY_COLORS } from '../meta/data';
import { badge, type RunReward } from '../meta/progress';
import { persist, save } from '../meta/save';
import { canReward, interlude, playtime, reward } from '../portal';
import { fmtTime } from '../meta/time';
import { rankOf, RANKS, sectionOf, TOWER } from '../meta/tower';
import { tele } from '../telemetry';
import { askNick } from '../ui/nickPrompt';
import { backdrop } from '../ui/screen';
import { addDot, challengeButton, rankBadge, sealRow, SLOT_ICON } from '../ui/widgets';
import { fit, makeButton, textStyle, videoButton, wrap } from '../ui/Button';

export interface ResultsData {
  tower: boolean;
  floor: number;
  /** Düşülen diyar (CHAPTERS indeksi) */
  theme: number;
  /** Bu koşuda geçilen rakibin adı (meydan okuma linki) */
  passed: string;
  chapter: number;
  time: number;
  kills: number;
  level: number;
  peakArmy: number;
  won: boolean;
  reward: RunReward | null;
}

export class ResultsScene extends Phaser.Scene {
  /** Ekrana kaçıncı giriş: geç gelen ağ cevabı sonraki ekrana çizilmesin */
  private visit = 0;

  constructor() {
    super('Results');
  }

  create(data: ResultsData): void {
    this.visit++;
    setMood('menu');
    backdrop(this, groundKey(data.theme), 0.55);
    if (data.tower) this.towerTop(data);
    else this.chapterTop(data);

    const cx = VIEW.w / 2;
    playtime(false);
    if (data.reward) {
      // Portalda altını ikiye katlayan video düğmesi çıkınca kart ona yer açar
      const twice = data.reward.gold >= 20 && canReward();
      this.rewards(data.reward, cx, twice ? 570 : 580, twice);
    }
    // Yeni koşudan önce portalın molası: reklam yoksa beklemeden başlar
    let busy = false;
    const again = (): void => {
      if (busy) return;
      busy = true;
      void interlude().then(() => {
        if (this.scene.isActive()) this.scene.start('Run', { tower: data.tower });
      });
    };
    makeButton(
      this,
      cx,
      800,
      t((data.reward?.unlocked ?? -1) >= 0 ? 'results.next' : 'results.again'),
      again,
      { w: 300, h: 66, fontSize: 26, wait: 0.5 },
    );
    this.input.keyboard?.once('keydown-ENTER', again);
    // Kulede menünün yanında "Meydan oku"
    const share = data.tower && boardOn;
    const menu = makeButton(this, share ? 146 : cx, 882, t('results.menu'), () => this.scene.start('Menu'), {
      w: share ? 224 : 300,
      h: 56,
      fontSize: 20,
      tone: 'dim',
      wait: 0.5,
    });
    if (share) challengeButton(this, 394, 882, 244, 56, save.tower.best);
    // Harcanacak bir şey varsa oyuncuyu menüye çağır
    if (badge.talents(save) || badge.gear(save)) menu.add(addDot(this, share ? 102 : 140, -20));
  }

  /** Süre, leş, seviye, ordu */
  private stats(data: ResultsData, y: number): void {
    const items: [string, string][] = [
      [fmtTime(data.time), t('results.time')],
      [String(data.kills), t('results.kills')],
      [String(data.level), t('results.level')],
      [String(data.peakArmy), t('results.army')],
    ];
    items.forEach(([val, label], i) => {
      const x = 90 + i * 120;
      this.add.text(x, y, val, textStyle(34, i === 3 ? CSS.shadowLight : CSS.gold, true)).setOrigin(0.5);
      fit(
        this.add.text(x, y + 38, label, { ...textStyle(15, CSS.inkDim), fontStyle: '500' }).setOrigin(0.5),
        112,
      );
    });
  }

  private line(y: number, s: string, color: string, size: number): Phaser.GameObjects.Text {
    return this.add
      .text(VIEW.w / 2, y, s, {
        ...textStyle(size, color),
        stroke: '#000',
        strokeThickness: 3,
        align: 'center',
        wordWrap: wrap(VIEW.w - 70),
      })
      .setOrigin(0.5);
  }

  private chapterTop(data: ResultsData): void {
    const cx = VIEW.w / 2;
    const ch = CHAPTERS[data.chapter];
    const best = save.chapters.best[data.chapter];
    const boss = t(`boss.final.${ch.id}`);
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
    this.stats(data, 205);
    this.add
      .text(cx, 283, t('results.best', { t: fmtTime(best) }), {
        ...textStyle(16, CSS.inkDim),
        fontStyle: '500',
      })
      .setOrigin(0.5);

    // Zafer: mühürler ve General; yenilgi: hedefe ne kadar kaldı
    if (data.won) {
      const fresh = data.reward?.seals ?? 0;
      const icons = sealRow(this, cx, 330, save.seals[data.chapter], 3, 62);
      icons.forEach((im, i) => {
        if (!((fresh >> i) & 1)) return;
        im.setScale(0);
        this.tweens.add({ targets: im, scale: 3, delay: 500 + i * 200, duration: 320, ease: 'Back.out' });
      });
      if (fresh) this.line(368, t('seal.new'), '#7fe6f7', 15);
      this.lordFigure(ch.boss, 425, 2.6);
    }
    const left = Math.max(0, RUN.bossAt - data.time);
    const msg = data.won
      ? t('results.general', { boss })
      : left > 0
        ? t('results.left', { boss, t: fmtTime(Math.ceil(left)) })
        : t('results.bossLeft', { boss });
    this.add
      .text(cx, data.won ? 493 : 370, msg, {
        ...textStyle(data.won ? 17 : 19, CSS.shadowLight),
        align: 'center',
        wordWrap: wrap(VIEW.w - 80),
      })
      .setOrigin(0.5);
  }

  /** Mor ışığın içinde salınan lord gölgesi */
  private lordFigure(boss: string, y: number, scale: number): void {
    const cx = VIEW.w / 2;
    const spr = ENEMY_DEFS[ENEMY_INDEX[boss]].spr;
    this.add
      .image(cx, y, TEX.glow)
      .setScale(scale * 1.3)
      .setTint(0x8b5cf6)
      .setAlpha(0.7);
    const g = this.add.image(cx, y + 3, ATLAS, `s_${spr}_0`).setScale(scale);
    this.tweens.add({ targets: g, y: y - 3, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private towerTop(data: ResultsData): void {
    const cx = VIEW.w / 2;
    const tw = save.tower;
    const title = this.add
      .text(cx + 34, 92, t('tower.floorN', { n: data.floor }), {
        ...textStyle(56, CSS.gold, true),
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    fit(title, VIEW.w - 150);
    rankBadge(this, cx + 34 - title.displayWidth / 2 - 44, 92, rankOf(data.floor), 58);
    const record = data.reward?.record ?? false;
    const rank = data.reward?.rank ?? -1;
    const s =
      rank > 0
        ? t('tower.rankUp', { r: RANKS[rank].id })
        : record
          ? t('tower.record')
          : t('tower.best', { n: tw.best });
    const o = this.line(146, s, record ? '#7fe6f7' : CSS.inkDim, record ? 24 : 17);
    if (record) this.tweens.add({ targets: o, scale: { from: 1.5, to: 1 }, duration: 350, ease: 'Back.out' });
    this.stats(data, 205);

    if (data.passed) this.line(286, t('hud.rival', { name: data.passed }), CSS.gold, 20);
    else {
      const next = (sectionOf(data.floor) + 1) * TOWER.section;
      const boss = t(`boss.final.${CHAPTERS[sectionOf(data.floor) % CHAPTERS.length].id}`);
      this.line(286, t('tower.lord', { boss, n: next }), CSS.shadowLight, 17);
    }
    if (boardOn) this.standing();
    else this.lordFigure(CHAPTERS[data.theme].boss, 420, 3.2);
  }

  /** Haftalık sıradaki yeri: bir üstteki, kendisi, bir alttaki. */
  private standing(): void {
    const visit = this.visit;
    const here = (): boolean => this.scene.isActive() && this.visit === visit;
    const cx = VIEW.w / 2;
    const y0 = 372;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const say = (s: string): void => void objs.push(this.line(420, s, CSS.inkDim, 17));
    const load = (): void => {
      say(t('board.loading'));
      // Koşu sonu sayaçları da aynı anda gidiyor: burada az sonuç okunur
      void submitBest()
        .then(() => loadBoard(5))
        .then((v) => {
          if (!here()) return;
          for (const o of objs.splice(0)) o.destroy();
          const { list, at } = withMe(v?.week ?? [], myEntry('week'));
          if (!v || at < 0) {
            say(t('board.offline'));
            return;
          }
          objs.push(this.line(y0 - 38, t('results.rank', { n: at + 1 }), CSS.gold, 20));
          const from = Math.max(0, Math.min(at - 1, list.length - 3));
          list.slice(from, from + 3).forEach((e, i) => {
            const mine = from + i === at;
            const y = y0 + i * 42;
            const g = this.add.graphics();
            g.fillStyle(mine ? 0x2c1a52 : 0x1a1424, 0.95);
            g.fillRoundedRect(60, y - 18, VIEW.w - 120, 37, 9);
            const c = mine ? CSS.shadowLight : CSS.inkDim;
            objs.push(
              g,
              this.add.text(84, y, `${from + i + 1}.`, textStyle(18, c)).setOrigin(0, 0.5),
              fit(this.add.text(130, y, e.nick || t('board.you'), textStyle(18, c)).setOrigin(0, 0.5), 190),
              fit(
                this.add
                  .text(VIEW.w - 80, y, t('tower.floorN', { n: e.floor }), textStyle(18, CSS.gold))
                  .setOrigin(1, 0.5),
                120,
              ),
            );
          });
        });
    };
    if (save.nick) {
      load();
      return;
    }
    // Ad yazılmadan tabloya hiçbir şey gönderilmez
    objs.push(this.line(362, t('board.nameNote'), CSS.inkDim, 15));
    objs.push(
      makeButton(
        this,
        cx,
        424,
        t('board.join'),
        () => {
          void askNick(this, '').then((n) => {
            if (n === null || !here() || !setNick(n)) return;
            tele.boardJoin();
            for (const o of objs.splice(0)) o.destroy();
            load();
          });
        },
        { w: 300, h: 62, fontSize: 22, tone: 'shadow' },
      ),
    );
  }

  private rewards(r: RunReward, cx: number, y: number, video: boolean): void {
    const bg = this.add.graphics();
    bg.fillStyle(0x1a1424, 0.92);
    bg.fillRoundedRect(40, y - 48, VIEW.w - 80, 186, 16);
    bg.lineStyle(2, 0x5b4630, 1);
    bg.strokeRoundedRect(40, y - 48, VIEW.w - 80, 186, 16);
    const opened =
      r.unlocked >= 0 ? t('results.unlocked', { name: t(`chapter.${CHAPTERS[r.unlocked].id}`) }) : '';
    const head = video && opened ? opened : t('results.earned');
    fit(
      this.add.text(cx, y - 24, head, textStyle(16, head === opened ? CSS.gold : CSS.inkDim)).setOrigin(0.5),
      VIEW.w - 110,
    );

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
      const gap = Math.min(140, 432 / r.items.length);
      const x = cx + (i - (r.items.length - 1) / 2) * gap;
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
        gap - 6,
      );
    });
    if (video) {
      const twice = videoButton(
        this,
        cx,
        y + 168,
        t('ad.double'),
        () => {
          void reward().then((ok) => {
            if (!ok || !twice.active) return;
            save.gold += r.gold;
            persist();
            play('coin');
            g.setText(`+${r.gold * 2}`);
            twice.destroy();
          });
        },
        { w: 280, h: 42, fontSize: 18, wait: 0.5 },
      );
    }
    if (opened && !video) {
      fit(
        this.add
          .text(cx, y + 160, opened, {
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
