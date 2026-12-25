import type Phaser from 'phaser';
import { VIEW } from '../config';
import { keyOf } from './keys';
import { css, view } from './view';

/** Çubuğun yarıçapı (oyun birimi): yatayda ekranın gerçek ölçüsüne göre */
export const stick = (): number => (VIEW.wide ? css(44) : 58);
const DEAD = 5;
const ARROWS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];

/** Yüzen joystick (ekranın alt üçte ikisi) + WASD / oklar. Çıkış: x, y ∈ [-1, 1]. */
export class Joystick {
  x = 0;
  y = 0;
  active = false;
  /** Oyun biriminde, ekranın sol üstüne göre */
  ox = 0;
  oy = 0;
  px = 0;
  py = 0;
  private id = -1;
  private on = true;
  /** Basılı tuşlar */
  private readonly held = new Set<string>();

  constructor(private readonly scene: Phaser.Scene) {
    const i = scene.input;
    i.on('pointerdown', this.down, this);
    i.on('pointermove', this.move, this);
    i.on('pointerup', this.up, this);
    i.on('pointerupoutside', this.up, this);
    addEventListener('keydown', this.press);
    addEventListener('keyup', this.lift);
    addEventListener('blur', this.drop);
  }

  private press = (e: KeyboardEvent): void => {
    const k = keyOf(e);
    this.held.add(k);
    // Oklar ve boşluk sayfayı kaydırmasın
    if (ARROWS.includes(k)) e.preventDefault();
  };
  private lift = (e: KeyboardEvent): void => void this.held.delete(keyOf(e));
  private drop = (): void => this.held.clear();

  enable(on: boolean): void {
    this.on = on;
    if (!on) this.release();
  }

  private down(p: Phaser.Input.Pointer): void {
    const y = p.y / view.k;
    if (!this.on || this.active || y < view.h * 0.3) return;
    this.active = true;
    this.id = p.id;
    this.ox = this.px = p.x / view.k;
    this.oy = this.py = y;
  }

  private move(p: Phaser.Input.Pointer): void {
    if (!this.active || p.id !== this.id) return;
    this.px = p.x / view.k;
    this.py = p.y / view.k;
    // Parmak uzaklaşınca taban peşinden gelir: yön değiştirmek için geri dönmek gerekmez
    const dx = this.px - this.ox;
    const dy = this.py - this.oy;
    const m = Math.hypot(dx, dy);
    const R = stick();
    if (m > R * 1.5) {
      const k = (m - R * 1.5) / m;
      this.ox += dx * k;
      this.oy += dy * k;
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    if (p.id === this.id) this.release();
  }

  private release(): void {
    this.active = false;
    this.id = -1;
    this.x = this.y = 0;
  }

  /** Topuzun tabana göre yeri (çizim için). */
  knob(): { dx: number; dy: number } {
    const dx = this.px - this.ox;
    const dy = this.py - this.oy;
    const m = Math.hypot(dx, dy);
    const k = Math.min(1, stick() / Math.max(1, m));
    return { dx: dx * k, dy: dy * k };
  }

  update(): void {
    let x = 0;
    let y = 0;
    if (this.active) {
      const dx = this.px - this.ox;
      const dy = this.py - this.oy;
      const m = Math.hypot(dx, dy);
      if (m > DEAD) {
        // Yarım itişte tam hız: yavaş yürüyüş yalnız çubuğun ucunda kalır
        const k = Math.min(1, m / (stick() * 0.5));
        x = (dx / m) * k;
        y = (dy / m) * k;
      }
    }
    if (this.on && this.held.size) {
      const down = (a: string, b: string): number => Number(this.held.has(a) || this.held.has(b));
      x += down('d', 'arrowright') - down('a', 'arrowleft');
      y += down('s', 'arrowdown') - down('w', 'arrowup');
    }
    const m = Math.hypot(x, y);
    this.x = m > 1 ? x / m : x;
    this.y = m > 1 ? y / m : y;
  }

  destroy(): void {
    const i = this.scene.input;
    i.off('pointerdown', this.down, this);
    i.off('pointermove', this.move, this);
    i.off('pointerup', this.up, this);
    i.off('pointerupoutside', this.up, this);
    removeEventListener('keydown', this.press);
    removeEventListener('keyup', this.lift);
    removeEventListener('blur', this.drop);
  }
}
