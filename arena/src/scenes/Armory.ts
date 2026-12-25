import Phaser from 'phaser';
import { play, setMood } from '../audio';
import { CSS, VIEW } from '../config';
import { arm, formOf, makeItem, powerOf, RARE, type GearId } from '../gear';
import { ARM_LIGHT, type ArmId } from '../hero3d/arms';
import { t } from '../i18n';
import { playtime } from '../portal';
import { persist, save } from '../save';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { gearTile, ultLine } from '../ui/Gear';
import { button, icon, onTap, text } from '../ui/kit';
import { Motes, Stand } from '../ui/Night';
import { safeTop, uiCamera, view } from '../ui/view';
import { Rng } from '../../../src/systems/Rng';
import { startRun } from './Menu';

/** Her biri başka savrulan üç silah ve eline alınca çıkan ses */
const CHOICE = [
  ['petal', 'swift'],
  ['reap', 'scythe'],
  ['maul', 'pound'],
] as const satisfies readonly (readonly [GearId & ArmId, Parameters<typeof play>[0]])[];

export interface Onward {
  to: 'Menu' | 'Run';
  day?: boolean;
}
/** İlk koşudan sonra bir kez: silah seçilmeden devam edilmez. */
export const unarmed = (): boolean => save.runs > 0 && !save.gear.armed;

/** Silah seçimi: şövalye seçileni eline alır; onaylanınca kuşanılır ve yola devam edilir. */
export class ArmoryScene extends Phaser.Scene {
  private bg: Backdrop | null = null;
  private hero!: Stand;
  private motes!: Motes;
  private glow!: Phaser.GameObjects.Image;
  private next: Onward = { to: 'Menu' };
  private at = 0;
  private done = false;
  private spin = 0;
  private parts: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('Armory');
  }

  init(d: Partial<Onward>): void {
    this.next = { to: d.to ?? 'Menu', day: d.day };
  }

  create(): void {
    this.parts = [];
    this.done = false;
    this.spin = 0;
    this.at = 0;
    setMood('menu');
    playtime(false);
    uiCamera(this);
    this.cameras.main.fadeIn(260, 4, 5, 11);
    this.bg = backdrop(this, 0.66);
    const { cx, wide } = VIEW;
    const x = wide ? cx - 214 : cx;
    const foot = wide ? view.bottom - 26 : view.bottom - 366;
    const tall = foot - (wide ? 66 : safeTop() + 116);
    this.glow = icon(this, x, foot - tall * 0.5, 'light', tall / 118).setBlendMode(Phaser.BlendModes.ADD);
    icon(this, x, foot, 'shade', tall / 92);
    this.motes = new Motes(this, 22, 0xffffff, 0, 16);
    this.hero = new Stand(this, x, foot, tall / 2.02, 1, 0.2);
    this.hero.soft();
    text(this, cx, wide ? 40 : safeTop() + 44, t('pick.title'), wide ? 36 : 38, CSS.gold, {
      title: true,
      stroke: 8,
      max: wide ? 700 : 500,
    });
    text(this, cx, wide ? 72 : safeTop() + 84, t('pick.hint'), 15, CSS.dim, {
      stroke: 4,
      max: wide ? 700 : 500,
    });
    const go = (d: number): void => this.show((this.at + d + CHOICE.length) % CHOICE.length);
    const kb = this.input.keyboard;
    kb?.on('keydown-LEFT', () => go(-1));
    kb?.on('keydown-RIGHT', () => go(1));
    // Önceki ekrandan basılı kalan tuş seçmesin
    this.time.delayedCall(700, () => kb?.on('keydown-ENTER', () => this.take()));
    this.refresh();
  }

  private get rarity(): number {
    // Elindekinden zayıf bir silah vermez
    return Phaser.Math.Clamp(save.gear.worn[0]?.r ?? 1, 1, 3);
  }

  private show(i: number): void {
    if (this.done || i === this.at) return;
    this.at = i;
    this.spin = 1;
    play(CHOICE[i][1]);
    this.refresh();
  }

  private refresh(): void {
    this.tweens.killTweensOf(this.parts);
    for (const o of this.parts) o.destroy();
    const from = this.children.length;
    const { cx, wide } = VIEW;
    const x = wide ? cx + 206 : cx;
    const y = wide ? 158 : view.bottom - 292;
    const W = wide ? 440 : 510;
    const [id] = CHOICE[this.at];
    const r = this.rarity;
    this.hero.wield(id);
    this.glow.setTint(ARM_LIGHT[id]).setAlpha(0.8);
    const S = wide ? 104 : 112;
    CHOICE.forEach(([k], i) => {
      const on = i === this.at;
      const c = gearTile(this, x + (i - 1) * (S + 24), y, S, { id: k, r, a: [] });
      if (on) {
        const ring = this.add.graphics();
        ring.lineStyle(4, 0xffffff, 1).strokeRect(-S / 2 - 6, -S / 2 - 6, S + 12, S + 12);
        c.addAt(ring, 0);
        c.setScale(1.06);
      } else c.setAlpha(0.72);
      c.setInteractive({ useHandCursor: true });
      onTap(c, () => this.show(i), { press: 0.95 });
    });
    const it = { id, r, a: [] };
    text(this, x, y + 90, t(`gear.${id}`), 33, '#ffffff', { title: true, stroke: 8, max: W });
    text(this, x, y + 122, t(`form.${formOf(it)}`), 17.5, RARE[r].ink, { stroke: 5, max: W });
    text(this, x, y + 147, t(`gear.${id}.d`, { v: powerOf(it) }), 17, CSS.cyan, { stroke: 5, max: W });
    text(this, x, y + 172, ultLine(formOf(it)), 15.5, '#ffd9a0', { stroke: 5, max: W });
    const b = button(this, x, y + 232, 360, 72, t('pick.take'), () => this.take(), {
      size: 28,
      tone: 'gold',
      wait: 0.5,
    });
    this.tweens.add({ targets: b, scale: 1.035, duration: 560, yoyo: true, repeat: -1 });
    this.parts = this.children.list.slice(from);
    for (const o of this.parts as Phaser.GameObjects.Image[]) o.setDepth(3);
  }

  private take(): void {
    if (this.done) return;
    this.done = true;
    const [id] = CHOICE[this.at];
    arm(save.gear, makeItem(new Rng(Date.now() >>> 0), this.rarity, id));
    persist();
    play('evo');
    this.spin = 1;
    this.cameras.main.flash(360, 255, 240, 205);
    this.time.delayedCall(950, () => {
      if (this.next.to === 'Run') startRun(this, this.next.day === true);
      else this.scene.start('Menu');
    });
  }

  update(time: number, ms: number): void {
    const dt = Math.min(ms, 60) / 1000;
    this.bg?.update(time / 1000);
    this.motes.update(time / 1000, dt);
    if (this.spin > 0) {
      const was = this.spin;
      this.spin = Math.max(0, this.spin - dt / 0.8);
      const e = (k: number): number => 1 - (1 - k) ** 3;
      this.hero.yaw += (e(1 - this.spin) - e(1 - was)) * Math.PI * 2;
    }
    this.hero.update(dt);
  }
}
