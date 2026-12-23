import Phaser from 'phaser';
import { groundKey } from '../art';
import { loadBoard, myEntry, setNick, submitBest, withMe, type BoardView } from '../board';
import type { Entry } from '../board/codec';
import { CSS, PALETTE, VIEW } from '../config';
import { t } from '../i18n';
import { CHAPTERS } from '../meta/data';
import { save } from '../meta/save';
import { fmtTime } from '../meta/time';
import { rankOf, sectionOf } from '../meta/tower';
import { tele } from '../telemetry';
import { fit, makeButton, textStyle, wrap } from '../ui/Button';
import { askNick } from '../ui/nickPrompt';
import { backdrop } from '../ui/screen';
import { challengeButton, rankBadge } from '../ui/widgets';

type Tab = 'week' | 'all';
const ROWS = 10;
const ROW_H = 49;
const LIST_Y = 232;
const MEDAL = ['#ffd966', '#d3dcec', '#d08a4e'];

/** Sonsuz Kule sıralaması: bu hafta ve tüm zamanlar. */
export class BoardScene extends Phaser.Scene {
  private tab: Tab = 'week';
  private view: BoardView | null = null;
  private failed = false;
  private rows: Phaser.GameObjects.GameObject[] = [];
  private visit = 0;
  /** Eksik kalan eski sonuçlar için kaç kez daha yüklenir */
  private extra = 0;
  private timer?: Phaser.Time.TimerEvent;

  constructor() {
    super('Board');
  }

  init(data: { fresh?: boolean }): void {
    if (!data.fresh) return;
    this.view = null;
    this.failed = false;
    this.extra = 6;
  }

  create(): void {
    const cx = VIEW.w / 2;
    this.rows = [];
    backdrop(this, groundKey(sectionOf(Math.max(1, save.tower.best)) % CHAPTERS.length), 0.62);
    fit(
      this.add
        .text(cx, 74, t('nav.board'), {
          ...textStyle(40, CSS.gold, true),
          stroke: '#000',
          strokeThickness: 5,
        })
        .setOrigin(0.5),
      VIEW.w - 60,
    );
    (['week', 'all'] as Tab[]).forEach((tab, i) => {
      makeButton(
        this,
        cx + (i === 0 ? -122 : 122),
        140,
        t(`board.${tab}`),
        () => {
          this.tab = tab;
          this.scene.restart({});
        },
        { w: 236, h: 56, fontSize: 19, tone: tab === this.tab ? 'shadow' : 'dim' },
      );
    });

    // Alt kısım: ad, meydan okuma, kuleye çıkış
    const best = save.tower.best;
    const nameLabel = save.nick ? `${save.nick} ✎` : t('board.join');
    const w = best > 0 ? 244 : 492;
    makeButton(this, best > 0 ? 136 : cx, 812, nameLabel, () => this.editNick(), {
      w,
      h: 60,
      fontSize: 19,
      tone: save.nick ? 'dim' : 'gold',
    });
    if (best > 0) challengeButton(this, 404, 812, 244, 60, best);
    makeButton(this, 56, 900, '‹', () => this.scene.start('Menu'), { w: 80, h: 70, fontSize: 36 });
    makeButton(this, 318, 900, t('board.play'), () => this.scene.start('Run', { tower: true }), {
      w: 416,
      h: 70,
      fontSize: 25,
    });
    this.input.keyboard?.once('keydown-ESC', () => this.scene.start('Menu'));
    // Enter: altın renkli düğme (ad yoksa ad yazma, varsa kule)
    this.input.keyboard?.once('keydown-ENTER', () => {
      if (save.nick) this.scene.start('Run', { tower: true });
      else this.editNick();
    });

    this.draw();
    if (this.view) this.fillGaps();
    else this.refresh();
  }

  private refresh(): void {
    const visit = ++this.visit;
    // Önce kendi rekorunu gönder, sonra tabloyu getir
    void submitBest()
      .then(() => loadBoard())
      .then((v) => {
        if (visit !== this.visit) return;
        this.view = v ?? this.view;
        this.failed = !this.view;
        if (!this.scene.isActive()) return;
        this.draw();
        this.fillGaps();
      });
  }

  /** Bir seferde okunamayan eski sonuçlar, servisin istek sınırına takılmadan arka planda tamamlanır. */
  private fillGaps(): void {
    this.timer?.remove();
    if (!this.view?.more || this.extra <= 0) return;
    this.timer = this.time.delayedCall(11_000, () => {
      this.extra--;
      this.refresh();
    });
  }

  private editNick(): void {
    const isNew = !save.nick;
    void askNick(this, save.nick).then((n) => {
      if (n === null || !this.scene.isActive()) return;
      if (setNick(n) && isNew) tele.boardJoin();
      this.scene.restart({ fresh: true });
    });
  }

  private note(s: string, y: number, color: string = CSS.inkDim, size = 18): void {
    this.rows.push(
      this.add
        .text(VIEW.w / 2, y, s, { ...textStyle(size, color), align: 'center', wordWrap: wrap(VIEW.w - 90) })
        .setOrigin(0.5),
    );
  }

  private draw(): void {
    for (const o of this.rows) o.destroy();
    this.rows = [];
    const champ = this.view?.prev[0];
    if (this.tab === 'week') {
      if (champ) this.note(t('board.prev', { name: champ.nick, n: champ.floor }), 190, CSS.gold, 15);
      else this.note(t('board.resets'), 190, CSS.inkDim, 15);
    }
    if (!this.view && !this.failed) {
      this.note(t('board.loading'), 460);
      return;
    }
    const me = myEntry(this.tab);
    const { list, at } = withMe(this.view?.[this.tab] ?? [], me);
    if (this.view?.more && this.extra > 0) this.note(t('board.loading'), 742, CSS.inkDim, 15);
    if (this.failed) this.note(t('board.offline'), me ? 640 : 460);
    if (list.length === 0) {
      if (this.view) this.note(t('board.empty'), 460, CSS.shadowLight, 22);
      return;
    }
    // İlk 10; oyuncu daha aşağıdaysa son satırda kendi sırası
    const low = at >= ROWS;
    list.slice(0, low ? ROWS - 1 : ROWS).forEach((e, i) => this.row(i, i, e, i === at));
    if (low) this.row(ROWS - 1, at, list[at], true);
  }

  private row(line: number, place: number, e: Entry, mine: boolean): void {
    const y = LIST_Y + line * ROW_H + (place > line ? 8 : 0);
    const g = this.add.graphics();
    g.fillStyle(mine ? 0x2c1a52 : PALETTE.panel, mine ? 1 : 0.92);
    g.fillRoundedRect(14, y - 21, VIEW.w - 28, 43, 10);
    if (mine) {
      g.lineStyle(2, PALETTE.shadow, 1);
      g.strokeRoundedRect(14, y - 21, VIEW.w - 28, 43, 10);
    }
    const num = this.add
      .text(48, y, String(place + 1), textStyle(place < 3 ? 23 : 18, MEDAL[place] ?? CSS.inkDim, place < 3))
      .setOrigin(0.5);
    const badge = rankBadge(this, 100, y, rankOf(e.floor), 32);
    const name = mine && !e.nick ? t('board.you') : e.nick;
    const nick = fit(
      this.add.text(130, y, name, textStyle(20, mine ? CSS.shadowLight : CSS.ink)).setOrigin(0, 0.5),
      190,
    );
    const floor = fit(
      this.add.text(436, y, t('tower.floorN', { n: e.floor }), textStyle(19, CSS.gold)).setOrigin(1, 0.5),
      105,
    );
    const time = this.add.text(512, y, fmtTime(e.sec), textStyle(15, CSS.inkDim)).setOrigin(1, 0.5);
    this.rows.push(g, num, badge, nick, floor, time);
  }
}
