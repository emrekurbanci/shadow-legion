import Phaser from 'phaser';
import { ATLAS } from '../art/atlas';
import { SLASH_KEY, SLASH_LEN, SLASH_R, slashFrame } from '../art/slash';
import { BOSS, SLASH } from '../config';
import { attackOf } from '../sim/bosses';
import type { Enemy } from '../sim/entities';
import type { World } from '../sim/World';
import type { ArmId } from '../hero3d/arms';
import { Hero3D } from './Hero3D';

type Img = Phaser.GameObjects.Image;
/** Gölge kopyalar: çizgi kesiklerin üstünde bir an görünür */
const CLONES = 5;
const TAU = Math.PI * 2;
/** Dalga savuruşunun süresi (sn) */
const CUT = 0.16;

/** Ayna Şövalye: oyuncunun kendi kalıbı, gece renkleriyle ve gerçek zamanlı. */
export class Twin {
  private readonly h: Hero3D;
  private readonly shade: Img;
  private readonly arc: Img;
  private readonly clones: Img[];
  private readonly poses: string[];
  private x = 0;
  private y = 0;
  private vx = 0;
  private vy = 0;
  private on = false;
  private swing = 0;
  private dir = 1;
  private cutT = 9;
  private aim = 0;

  constructor(
    scene: Phaser.Scene,
    private readonly d: { back: number; fore: number; shade: number; blade: number },
    px: number,
    /** Aynadaki silah şövalyeninkidir */
    arm: ArmId | null = null,
  ) {
    this.h = new Hero3D(scene, d.fore, px, 1, true);
    this.h.wield(arm);
    this.h.setVisible(false);
    this.poses = this.h.poses();
    this.shade = scene.add.image(0, 0, ATLAS, 'shade').setDepth(d.shade).setVisible(false);
    this.arc = scene.add.image(0, 0, SLASH_KEY, slashFrame(0)).setDepth(d.blade).setVisible(false);
    this.clones = Array.from({ length: CLONES }, () =>
      scene.add
        .image(0, 0, this.poses[0])
        .setOrigin(this.h.model.ox, this.h.model.oy)
        .setTint(0xc04dff)
        .setTintMode(Phaser.TintModes.FILL)
        .setDepth(d.blade + 0.05)
        .setVisible(false),
    );
  }

  /** Ölürken ikiye ayrılacak görüntüsü. */
  still(): { key: string; ox: number; oy: number; k: number } {
    return { key: this.h.ghost(0), ox: this.h.model.ox, oy: this.h.model.oy, k: this.h.ghostScale };
  }

  update(w: World, e: Enemy | null, t: number, real: number): void {
    this.drawClones(w, e);
    if (!e) {
      if (this.on) this.hide();
      return;
    }
    const p = w.p;
    if (!this.on) {
      this.on = true;
      [this.x, this.y, this.vx, this.vy, this.cutT] = [e.x, e.y, 0, 0, 9];
      this.h.reset();
      this.h.setVisible(true);
      this.shade.setVisible(true);
    }
    const dt = Math.min(real, 0.05);
    if (dt > 0) {
      const k = Math.min(1, dt * 12);
      this.vx += ((e.x - this.x) / dt - this.vx) * k;
      this.vy += ((e.y - this.y) / dt - this.vy) * k;
      [this.x, this.y] = [e.x, e.y];
      this.cutT += dt;
    }
    const atk = attackOf(e);
    const foe = Math.atan2(p.y - e.y, p.x - e.x);
    const yaw = (a: number): number => Math.PI / 2 - a;
    const busy = e.act > 0;
    // Dalgada her fırlatışta, girdapta bir kez savurur
    if (e.act === 2 && (atk === 'waves' || atk === 'whirl')) {
      const n = atk === 'waves' ? Math.floor((BOSS.waveN * 0.3 - e.actT) / 0.3) + 1 : 1;
      if (this.swing !== n) {
        this.swing = n;
        this.cutT = 0;
        this.dir = -this.dir;
        this.aim = foe;
      }
    } else this.swing = 0;
    const fin = atk === 'whirl' && busy;
    const dur = fin ? 0.3 : CUT;
    const u = Math.min(1, this.cutT / dur);
    const sweep = u * (2 - u);
    const cutting = this.cutT < 0.6 && !(e.act === 2 && atk === 'slashes');
    const act =
      e.act === 1 && (atk === 'slashes' || atk === 'whirl')
        ? 'iai'
        : busy && atk === 'clones'
          ? 'raise'
          : 'free';
    this.h.update(dt, {
      x: e.x,
      y: e.y,
      vx: busy ? 0 : this.vx,
      vy: busy ? 0 : this.vy,
      slash: cutting
        ? { t: this.cutT, dur, dir: this.dir, aim: this.aim, sweep, n: fin ? 3 : this.swing % 3, soon: 0.4 }
        : null,
      dash: e.act === 2 && atk === 'slashes' ? { k: 0.5, a: e.ang } : null,
      act,
      t: act === 'raise' ? Math.min(1, (0.9 - e.actT) / 0.3) : 0,
      yaw: act === 'iai' ? yaw(e.ang) : undefined,
      glow: 0.7 + 0.3 * Math.sin(t * 5),
      hurt: e.hit > 0.05 ? 0.4 : 0,
      foe,
    });
    const back = e.y <= p.y;
    this.h.setDepth(back ? this.d.back : this.d.fore);
    const im = this.h.im;
    const out = Math.max(0, 1 - e.enter * 1.2);
    im.setAlpha(e.enter > 0 ? 0.2 + 0.8 * out : 1);
    if (e.hit > 0.045) im.setTint(0x7a4a6a).setTintMode(Phaser.TintModes.ADD);
    else if (e.act === 1 && Math.floor(t * 16) % 2 === 0)
      im.setTint(0x8a1030).setTintMode(Phaser.TintModes.ADD);
    else im.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    this.shade.setPosition(e.x, e.y).setScale(0.86).setAlpha(im.alpha);

    // Kılıcın izi
    const T = this.cutT;
    const live = cutting && T < dur + SLASH.trail && e.act === 2;
    this.arc.setVisible(live);
    if (!live) return;
    const span = fin ? TAU : SLASH.arc;
    const at = (q: number): number => {
      const k = Math.max(0, Math.min(1, q / dur));
      return this.aim + this.dir * span * (k * (2 - k) - 0.5);
    };
    const [head, tail] = [at(T), at(T - SLASH.trail)];
    const deg = (Math.abs(head - tail) * 180) / Math.PI;
    let f = 0;
    while (f < SLASH_LEN.length - 1 && SLASH_LEN[f] < deg) f++;
    const k = ((fin ? BOSS.slamR : 104) + 8) / SLASH_R;
    this.arc
      .setFrame(slashFrame(f))
      .setPosition(e.x, e.y - 30)
      .setRotation(head)
      .setScale(k, k * this.dir)
      .setTint(0xff6ad8)
      .setAlpha(T > dur ? 1 - (T - dur) / SLASH.trail : 1);
  }

  /** Çizgi kesikler vururken üstlerinden bir gölge geçer. */
  private drawClones(w: World, e: Enemy | null): void {
    const zs = w.zones;
    let n = 0;
    for (let i = 0; e && i < zs.count && n < CLONES; i++) {
      const z = zs.items[i];
      if (z.kind !== 5 || z.wait > 0.05) continue;
      const u = 1 - Math.max(0, z.t) / 0.21;
      const left = Math.cos(z.a) < 0;
      const s = this.h.ghostScale;
      const r = z.len * (u * 2 - 1) * 0.8;
      this.clones[n++]
        .setTexture(this.poses[0])
        .setVisible(true)
        .setPosition(z.x + Math.cos(z.a) * r, z.y + Math.sin(z.a) * r + 20)
        .setScale(left ? -s : s, s)
        .setAlpha(0.85 * (1 - u * 0.7));
    }
    for (let i = n; i < CLONES && this.clones[i].visible; i++) this.clones[i].setVisible(false);
  }

  private hide(): void {
    this.on = false;
    this.h.setVisible(false);
    this.shade.setVisible(false);
    this.arc.setVisible(false);
  }

  destroy(): void {
    this.h.destroy();
  }
}
