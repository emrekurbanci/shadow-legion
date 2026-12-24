import Phaser from 'phaser';
import { loadArena, picture } from '../art/pictures';
import { ARENAS, ARENA_IDS, arenaNow, lockOf, SKY_AT, type ArenaId } from '../arenas';
import { params } from '../params';
import { play, setMood } from '../audio';
import { CSS, VIEW } from '../config';
import { t } from '../i18n';
import { MODE_IDS, type ModeId } from '../modes';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { button, icon, onTap, plate, text, titled } from '../ui/kit';
import { fmt, safeTop, view } from '../ui/view';
import { startRun } from './Menu';

const cx = VIEW.w / 2;
/** Arena resmi */
const PIC = { y: 214, w: 484, h: 230 } as const;
const CARD = { y: 414, h: 104, gap: 13, w: 500 } as const;
const LOOK: Record<ModeId, [icon: string, edge: number, fill: number, ink: string]> = {
  war: ['ic_edge', 0x39cdf0, 0x0b2232, '#9beeff'],
  boss: ['ic_boss', 0xe9b64f, 0x2a1d0f, '#ffdf9a'],
  fury: ['ic_clock', 0xff6a4a, 0x2c0f10, '#ffb9a6'],
};

const record = (m: ModeId): string => {
  const { best, rec } = save;
  if (m === 'war') return best.t > 0 ? fmt(best.t) : '';
  if (m === 'fury') return rec.fury > 0 ? String(rec.fury) : '';
  return rec.boss.n > 0 ? `${rec.boss.n} · ${fmt(rec.boss.t)}` : '';
};

/** Savaştan önce: nerede ve nasıl. */
export class ModesScene extends Phaser.Scene {
  private bg!: Backdrop;
  private at = 0;
  private mode: ModeId = 'war';
  private pic!: Phaser.GameObjects.Image;
  private name$!: Phaser.GameObjects.Text;
  private lock$!: Phaser.GameObjects.Text;
  private shade!: Phaser.GameObjects.Rectangle;
  private dots!: Phaser.GameObjects.Graphics;
  private go!: Phaser.GameObjects.Container;
  private rows: { c: Phaser.GameObjects.Container; g: Phaser.GameObjects.Graphics; m: ModeId }[] = [];
  private busy = false;

  constructor() {
    super('Modes');
  }

  create(): void {
    setMood('menu');
    this.busy = false;
    this.rows = [];
    this.mode = save.mode;
    // İlk açılışta kaleyi zaten görmüş olan oyuncuya bahçe gösterilir
    this.at = ARENA_IDS.indexOf(save.arena === '' && !params.arena ? 'garden' : arenaNow(save));
    this.bg = backdrop(this, 0.6);
    this.cameras.main.fadeIn(180, 4, 5, 11);
    const top = Math.max(0, safeTop() + 14);
    text(this, cx, 52 + top * 0.4, t('modes.title'), 38, CSS.cyan, { title: true, stroke: 7, max: 480 });

    // Yer
    const f = this.add.graphics();
    plate(f, cx - PIC.w / 2 - 6, PIC.y - PIC.h / 2 - 6, PIC.w + 12, PIC.h + 12, 0x0b0f1e, 0x4a5482, {
      cut: 14,
    });
    this.pic = this.add.image(cx, PIC.y, '__DEFAULT').setVisible(false);
    this.shade = this.add.rectangle(cx, PIC.y, PIC.w, PIC.h, 0x04050b, 0.66);
    const band = this.add.graphics();
    band.fillGradientStyle(0x04050b, 0x04050b, 0x04050b, 0x04050b, 0, 0, 0.9, 0.9);
    band.fillRect(cx - PIC.w / 2, PIC.y + PIC.h / 2 - 84, PIC.w, 84);
    this.name$ = text(this, cx, PIC.y + PIC.h / 2 - 34, '', 27, '#ffffff', {
      title: true,
      stroke: 6,
      max: 400,
    });
    this.lock$ = text(this, cx, PIC.y - 14, '', 19, CSS.gold, { stroke: 6, max: 440 });
    this.dots = this.add.graphics();
    const step = (d: number): void => {
      this.at = (this.at + d + ARENA_IDS.length) % ARENA_IDS.length;
      this.show();
    };
    button(this, cx - PIC.w / 2 + 28, PIC.y, 54, 66, '‹', () => step(-1), { size: 36 });
    button(this, cx + PIC.w / 2 - 28, PIC.y, 54, 66, '›', () => step(1), { size: 36 });
    // Resmin üstünde kaydırmak da değiştirir
    const z = this.add.zone(cx, PIC.y, PIC.w - 130, PIC.h).setInteractive();
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      const dx = (p.upX - p.downX) / view.k;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    });

    // Mod
    MODE_IDS.forEach((m, i) => this.row(m, CARD.y + i * (CARD.h + CARD.gap)));

    this.go = button(this, cx, 800, 380, 82, t('modes.go'), () => this.start(), { size: 33 });
    this.tweens.add({
      targets: this.go,
      scale: 1.03,
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    button(this, cx, 894, 220, 54, t('set.back'), () => this.scene.start('Menu'), { tone: 'dim', size: 20 });
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => step(-1));
    kb?.on('keydown-RIGHT', () => step(1));
    kb?.on('keydown-UP', () => this.turn(-1));
    kb?.on('keydown-DOWN', () => this.turn(1));
    kb?.once('keydown-ESC', () => this.scene.start('Menu'));
    kb?.on('keydown-ENTER', () => this.start());
    kb?.on('keydown-SPACE', () => this.start());
    this.pick(this.mode);
    this.show();
    for (const id of ARENA_IDS)
      void picture(this, ARENAS[id].mini)
        .then(() => this.scene.isActive() && this.show())
        .catch(() => undefined);
  }

  private row(m: ModeId, y: number): void {
    const [ic, , , ink] = LOOK[m];
    const W = CARD.w;
    const g = this.add.graphics();
    const x = -W / 2 + 112;
    const c = this.add.container(cx, y, [
      g,
      icon(this, -W / 2 + 56, 0, ic, 1.1),
      text(this, x, -28, t(`mode.${m}`), 23, ink, { title: true, ox: 0, max: record(m) ? 250 : 370 }),
      text(this, x, 14, t(`mode.${m}.d`), 15, CSS.ink, { ox: 0, wrap: W - 134 }),
    ]);
    const r = record(m);
    if (r) c.add(text(this, W / 2 - 18, -28, r, 17, CSS.gold, { ox: 1, max: 130 }));
    c.setSize(W, CARD.h).setInteractive({ useHandCursor: true });
    onTap(
      c,
      () => {
        play('click');
        this.pick(m);
      },
      { press: 0.98 },
    );
    this.rows.push({ c, g, m });
  }

  private turn(d: number): void {
    const i = MODE_IDS.indexOf(this.mode);
    this.pick(MODE_IDS[(i + d + MODE_IDS.length) % MODE_IDS.length]);
  }

  private pick(m: ModeId): void {
    this.mode = m;
    for (const r of this.rows) {
      const on = r.m === m;
      const [, edge, fill] = LOOK[r.m];
      const [W, H] = [CARD.w, CARD.h];
      r.g.clear();
      plate(r.g, -W / 2, -H / 2, W, H, on ? fill : 0x0b0f1e, on ? edge : 0x39406a, {
        cut: 14,
        line: on ? 3 : 1.5,
      });
      if (on) r.g.lineStyle(1, edge, 0.4).strokeRect(-W / 2 + 7, -H / 2 + 7, W - 14, H - 14);
      plate(r.g, -W / 2 + 16, -40, 80, 80, 0x070912, on ? edge : 0x39406a, { cut: 10 });
      r.c.setAlpha(on ? 1 : 0.72);
    }
  }

  private get id(): ArenaId {
    return ARENA_IDS[this.at];
  }

  private show(): void {
    const a = ARENAS[this.id];
    const lock = lockOf(a.id, save);
    const ok = this.textures.exists(a.mini);
    this.pic.setVisible(ok);
    if (ok) this.pic.setTexture(a.mini).setDisplaySize(PIC.w, PIC.h);
    this.shade.setVisible(lock !== null || !ok);
    this.name$.setText(titled(t(`arena.${a.id}`)));
    this.name$.setScale(Math.min(1, 400 / this.name$.width));
    this.lock$.setText(
      lock === 'time' ? t('modes.lockTime', { t: fmt(SKY_AT) }) : lock ? t('modes.lockKing') : '',
    );
    this.lock$.setScale(Math.min(1, 440 / Math.max(1, this.lock$.width)));
    this.go.setAlpha(lock ? 0.45 : 1);
    this.dots.clear();
    ARENA_IDS.forEach((_, i) =>
      this.dots
        .fillStyle(i === this.at ? 0x7df3ff : 0x4a5482, 1)
        .fillCircle(
          cx + (i - (ARENA_IDS.length - 1) / 2) * 20,
          PIC.y + PIC.h / 2 - 10,
          i === this.at ? 5 : 3.5,
        ),
    );
  }

  /** Arenanın resmi inerken bekletir; bağlantı koparsa bellekteki yerde başlar. */
  private start(): void {
    if (this.busy) return;
    if (lockOf(this.id, save)) {
      this.tweens.add({ targets: this.lock$, x: cx + 8, duration: 50, yoyo: true, repeat: 3 });
      return;
    }
    this.busy = true;
    save.mode = this.mode;
    save.arena = this.id;
    persist();
    const wait = this.time.delayedCall(250, () => this.lock$.setText('...').setScale(1.6));
    void loadArena(this, this.id)
      .catch(() => undefined)
      .then(() => {
        wait.remove();
        if (this.scene.isActive()) startRun(this);
      });
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
