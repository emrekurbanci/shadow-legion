import Phaser from 'phaser';
import { loadLand } from '../art/lands';
import { loadArena, picture } from '../art/pictures';
import { ARENAS, ARENA_IDS, arenaNow, lockOf, SKY_AT, type ArenaId } from '../arenas';
import { params } from '../params';
import { play, setMood } from '../audio';
import { CSS, MOON, VIEW } from '../config';
import { getLang, t } from '../i18n';
import { baseLevel, biomeOf } from '../lands';
import type { ModeId } from '../modes';
import { dayId, dayOf, turnDay, type Day } from '../meta/daily';
import { modeLock } from '../meta/goals';
import { moonMax, persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { backButton, button, fade, icon, onTap, plate, text, titled } from '../ui/kit';
import { goalN } from '../ui/Toast';
import { fmt, safeTop, view } from '../ui/view';
import { startRun } from './Menu';

/** Arena resmi ve mod satırları: dikte alt alta, yatayda satırlar solda, resim ve düğmeler sağda. */
const place = (): {
  px: number;
  py: number;
  pw: number;
  ph: number;
  x: number;
  y: number;
  w: number;
  h: number;
  gap: number;
} =>
  VIEW.wide
    ? { px: VIEW.cx + 246, py: 190, pw: 440, ph: 162, x: VIEW.cx - 232, y: 130, w: 470, h: 80, gap: 6 }
    : { px: VIEW.cx, py: 168, pw: 484, ph: 178, x: VIEW.cx, y: 312, w: 500, h: 84, gap: 7 };
/** Satırlar: dört mod ve Günün Savaşı */
type Row = ModeId | 'day';
const ROWS: readonly Row[] = ['hunt', 'war', 'day', 'boss', 'fury'];
const LOOK: Record<Row, [icon: string, edge: number, fill: number, ink: string]> = {
  hunt: ['ic_hunt', 0x5ae08a, 0x0d2a1c, '#b6ffce'],
  war: ['ic_edge', 0x39cdf0, 0x0b2232, '#9beeff'],
  day: ['ic_sun', 0xff5a8a, 0x33101f, '#ffc2d4'],
  boss: ['ic_boss', 0xe9b64f, 0x2a1d0f, '#ffdf9a'],
  fury: ['ic_clock', 0xff6a4a, 0x2c0f10, '#ffb9a6'],
};

/** Yüzdenin yazılışı: Türkçede işaret başta */
const pct = (n: number): string => (getLang() === 'tr' ? `%${n}` : `${n}%`);
const record = (m: Row): string => {
  const { best, rec } = save;
  if (m === 'hunt') return save.hunt.t > 0 ? t('hunt.nth', { n: save.hunt.top }) : t('lv.new');
  if (m === 'day') return save.day.best > 0 ? fmt(save.day.best) : '';
  if (m === 'war') return best.t > 0 ? fmt(best.t) : '';
  if (m === 'fury') return rec.fury > 0 ? String(rec.fury) : '';
  return rec.boss.n > 0 ? `${rec.boss.n} · ${fmt(rec.boss.t)}` : '';
};

/** Savaştan önce: nerede ve nasıl. */
export class ModesScene extends Phaser.Scene {
  private bg!: Backdrop;
  private at = 0;
  private mode: Row = 'war';
  private day!: Day;
  private pic!: Phaser.GameObjects.Image;
  private name$!: Phaser.GameObjects.Text;
  private lock$!: Phaser.GameObjects.Text;
  private shade!: Phaser.GameObjects.Rectangle;
  private dots!: Phaser.GameObjects.Graphics;
  private go!: Phaser.GameObjects.Container;
  private rows: { c: Phaser.GameObjects.Container; g: Phaser.GameObjects.Graphics; m: Row }[] = [];
  private busy = false;
  /** Yer değiştiren oklar */
  private steps: Phaser.GameObjects.Container[] = [];
  private at$ = place();

  constructor() {
    super('Modes');
  }

  create(): void {
    setMood('menu');
    this.busy = false;
    this.rows = [];
    turnDay(save);
    this.day = dayOf(dayId());

    // Açık Dünya'yı henüz denememiş olana o gösterilir
    this.mode = save.hunt.t === 0 ? 'hunt' : modeLock(save.mode, save) ? 'war' : save.mode;
    // İlk açılışta kaleyi zaten görmüş olan oyuncuya bahçe gösterilir
    this.at = ARENA_IDS.indexOf(save.arena === '' && !params.arena ? 'garden' : arenaNow(save));
    this.bg = backdrop(this, 0.6);
    this.cameras.main.fadeIn(180, 4, 5, 11);
    const L = (this.at$ = place());
    const { cx, wide } = VIEW;
    const PIC = { x: L.px, y: L.py, w: L.pw, h: L.ph };
    const top = wide ? 0 : Math.max(0, safeTop() + 14);
    text(this, cx, 38 + top * 0.4, t('modes.title'), 36, CSS.cyan, { title: true, stroke: 7, max: 480 });

    // Yer
    const f = this.add.graphics();
    plate(f, PIC.x - PIC.w / 2 - 6, PIC.y - PIC.h / 2 - 6, PIC.w + 12, PIC.h + 12, 0x0b0f1e, 0x4a5482, {
      cut: 14,
    });
    this.pic = this.add.image(PIC.x, PIC.y, '__DEFAULT').setVisible(false);
    this.shade = this.add.rectangle(PIC.x, PIC.y, PIC.w, PIC.h, 0x04050b, 0.66);
    const band = this.add.graphics();
    fade(band, PIC.x - PIC.w / 2, PIC.y + PIC.h / 2 - 84, PIC.w, 84, 0x04050b, 0, 0.9);
    this.name$ = text(this, PIC.x, PIC.y + PIC.h / 2 - 34, '', 27, '#ffffff', {
      title: true,
      stroke: 6,
      max: 400,
    });
    this.lock$ = text(this, PIC.x, PIC.y - 14, '', 19, CSS.gold, { stroke: 6, max: 440 });
    this.dots = this.add.graphics();
    const step = (d: number): void => {
      // Günün yeri ve avın diyarı değişmez
      if (this.fixed) return;
      this.at = (this.at + d + ARENA_IDS.length) % ARENA_IDS.length;
      this.show();
    };
    this.steps = [
      button(this, PIC.x - PIC.w / 2 + 28, PIC.y, 54, 66, '‹', () => step(-1), { size: 36 }),
      button(this, PIC.x + PIC.w / 2 - 28, PIC.y, 54, 66, '›', () => step(1), { size: 36 }),
    ];
    // Resmin üstünde kaydırmak da değiştirir
    const z = this.add.zone(PIC.x, PIC.y, PIC.w - 130, PIC.h).setInteractive();
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      const dx = (p.upX - p.downX) / view.k;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    });

    // Mod
    ROWS.forEach((m, i) => this.row(m, L.y + i * (L.h + L.gap)));

    this.go = button(this, L.px, wide ? 358 : 780, 380, 78, t('modes.go'), () => this.start(), { size: 33 });
    this.tweens.add({
      targets: this.go,
      scale: 1.03,
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
    backButton(this, t('set.back'), 868, () => this.scene.start('Menu'), { w: 220, h: 50, size: 20 });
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
    for (const id of [...ARENA_IDS.map((a) => ARENAS[a].mini), `hunt_${biomeOf(save.hunt.at)}`])
      void picture(this, id)
        .then(() => this.scene.isActive() && this.show())
        .catch(() => undefined);
  }

  private row(m: Row, y: number): void {
    const [ic, , , ink] = LOOK[m];
    const { x: at, w: W, h: H } = this.at$;
    const g = this.add.graphics();
    const x = -W / 2 + 104;
    const lock = m === 'day' ? null : modeLock(m, save);
    const moon = m === 'war' && moonMax(save) > 0;
    const sub = lock
      ? t('modes.locked', { goal: t(`goal.${lock.m}`, { n: goalN(lock) }) })
      : m === 'day'
        ? this.day.twists.map((q) => t(`twist.${q}`)).join('\n')
        : m === 'hunt' && save.hunt.t > 0
          ? `${t(`land.${biomeOf(save.hunt.at)}`)}  ·  ${t('hunt.lv', { n: baseLevel(save.hunt.at) })}\n${t('hunt.hero', { n: save.hunt.lv, k: save.hunt.kills })}`
          : t(`mode.${m}.d`);
    const c = this.add.container(at, y, [
      g,
      icon(this, -W / 2 + 50, 0, ic, 0.92),
      text(this, x, moon ? -17 : -24, t(`mode.${m}`), 21, ink, {
        title: true,
        ox: 0,
        max: record(m) ? 250 : 370,
      }),
    ]);
    // Kızıl Ay satırı açılınca açıklamaya yer kalmaz: modu çoktan tanıyor
    if (!moon) c.add(text(this, x, 12, sub, 14, lock ? CSS.gold : CSS.ink, { ox: 0, wrap: W - 122 }));
    if (lock) c.each((o: Phaser.GameObjects.Components.Alpha) => o.setAlpha(0.6));
    const r = record(m);
    if (r) c.add(text(this, W / 2 - 16, moon ? -18 : -25, r, 16, CSS.gold, { ox: 1, max: 130 }));
    c.setSize(W, H).setInteractive({ useHandCursor: true });
    onTap(
      c,
      () => {
        play('click');
        this.pick(m);
      },
      { press: 0.98 },
    );
    this.rows.push({ c, g, m });
    if (moon) this.moonRow(x, y + 17);
  }

  /** Kızıl Ay basamağı: Kral'ı deviren zorluğu kendi seçer. */
  private moonRow(x: number, y: number): void {
    const at = this.at$.x + x + 148;
    const n = text(this, at, y, '', 15, '#ff9a8a', { title: true, max: 190 });
    const show = (): void => {
      const { on } = save.moon;
      const s = on
        ? `${t('moon.name', { n: on })}  +${pct(Math.round(on * MOON.gold * 100))}`
        : t('moon.off');
      n.setText(titled(s)).setScale(1);
      n.setScale(Math.min(1, 200 / n.width)).setColor(on ? '#ff9a8a' : CSS.dim);
      plus.setAlpha(on < moonMax(save) ? 1 : 0.35);
      minus.setAlpha(on > 0 ? 1 : 0.35);
    };
    const step = (d: number): void => {
      save.moon.on = Math.max(0, Math.min(moonMax(save), save.moon.on + d));
      persist();
      this.pick('war');
      show();
    };
    const minus = button(this, at - 126, y, 44, 30, '‹', () => step(-1), { size: 20, tone: 'dim' });
    const plus = button(this, at + 126, y, 44, 30, '›', () => step(1), { size: 20, tone: 'dim' });
    show();
  }

  private turn(d: number): void {
    const i = ROWS.indexOf(this.mode);
    this.pick(ROWS[(i + d + ROWS.length) % ROWS.length]);
  }

  private pick(m: Row): void {
    const was = this.mode;
    this.mode = m;
    for (const r of this.rows) {
      const on = r.m === m;
      const [, edge, fill] = LOOK[r.m];
      const { w: W, h: H } = this.at$;
      r.g.clear();
      plate(r.g, -W / 2, -H / 2, W, H, on ? fill : 0x0b0f1e, on ? edge : 0x39406a, {
        cut: 13,
        line: on ? 3 : 1.5,
      });
      if (on) r.g.lineStyle(1, edge, 0.4).strokeRect(-W / 2 + 6, -H / 2 + 6, W - 12, H - 12);
      plate(r.g, -W / 2 + 15, -34, 70, 68, 0x070912, on ? edge : 0x39406a, { cut: 9 });
      r.c.setAlpha(on ? 1 : 0.74);
    }
    if (this.dots && was !== m && (this.fixed || was === 'day' || was === 'hunt')) this.show();
  }

  /** Yeri seçilemeyen satırlar */
  private get fixed(): boolean {
    return this.mode === 'day' || this.mode === 'hunt';
  }

  private get id(): ArenaId {
    return this.mode === 'day' ? this.day.arena : ARENA_IDS[this.at];
  }

  private show(): void {
    const a = ARENAS[this.id];
    const { px, py, pw, ph } = this.at$;
    const hunt = this.mode === 'hunt';
    const lock = this.fixed ? null : lockOf(a.id, save);
    const land = biomeOf(save.hunt.at);
    const mini = hunt ? `hunt_${land}` : a.mini;
    const ok = this.textures.exists(mini);
    this.pic.setVisible(ok);
    if (ok) this.pic.setTexture(mini).setDisplaySize(pw, ph);
    this.shade.setVisible(lock !== null || !ok);
    this.name$.setText(titled(t(hunt ? `land.${land}` : `arena.${a.id}`)));
    this.name$.setScale(Math.min(1, 400 / this.name$.width));
    this.lock$.setText(
      lock === 'time' ? t('modes.lockTime', { t: fmt(SKY_AT) }) : lock ? t('modes.lockKing') : '',
    );
    this.lock$.setScale(Math.min(1, 440 / Math.max(1, this.lock$.width)));
    this.go.setAlpha(lock ? 0.45 : 1);
    this.dots.clear();
    this.dots.setVisible(!this.fixed);
    for (const b of this.steps) b.setVisible(!this.fixed);
    ARENA_IDS.forEach((_, i) =>
      this.dots
        .fillStyle(i === this.at ? 0x7df3ff : 0x4a5482, 1)
        .fillCircle(px + (i - (ARENA_IDS.length - 1) / 2) * 20, py + ph / 2 - 10, i === this.at ? 5 : 3.5),
    );
  }

  /** Arenanın resmi inerken bekletir; bağlantı koparsa bellekteki yerde başlar. */
  private start(): void {
    if (this.busy) return;
    const day = this.mode === 'day';
    const shake = (o: Phaser.GameObjects.Components.Transform, x: number): void =>
      void this.tweens.add({ targets: o, x: x + 8, duration: 50, yoyo: true, repeat: 3 });
    if (this.mode !== 'day' && modeLock(this.mode, save)) {
      shake(this.rows.find((r) => r.m === this.mode)!.c, this.at$.x);
      return;
    }
    if (!this.fixed && lockOf(this.id, save)) {
      shake(this.lock$, this.at$.px);
      return;
    }
    this.busy = true;
    if (this.mode !== 'day') {
      save.mode = this.mode;
      if (this.mode !== 'hunt') save.arena = this.id;
      persist();
    }
    const wait = this.time.delayedCall(250, () => this.lock$.setText('...').setScale(1.6));
    void (this.mode === 'hunt' ? loadLand(this, biomeOf(save.hunt.at)) : loadArena(this, this.id))
      .catch(() => undefined)
      .then(() => {
        wait.remove();
        if (this.scene.isActive()) startRun(this, day);
      });
  }

  update(time: number): void {
    this.bg.update(time / 1000);
  }
}
