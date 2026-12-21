import Phaser from 'phaser';
import { JOYSTICK, VIEW } from '../config';

/**
 * Yüzen joystick: ekranın alt %60'ında nereye dokunulursa orada belirir.
 * Klavye (WASD / oklar) de desteklenir. Çıkış: `x`, `y` ∈ [-1, 1].
 */
export class Joystick {
  active = false;
  ox = 0;
  oy = 0;
  px = 0;
  py = 0;
  x = 0;
  y = 0;
  /** Dokunuşla sürülen hareket (klavye hariç) */
  private id = -1;
  private keys: { [k: string]: Phaser.Input.Keyboard.Key } | null = null;
  private enabled = true;

  constructor(private scene: Phaser.Scene) {
    scene.input.addPointer(2);
    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    const kb = scene.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT') as { [k: string]: Phaser.Input.Keyboard.Key };
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.release();
  }

  private down(p: Phaser.Input.Pointer): void {
    if (!this.enabled || this.active) return;
    if (p.y < VIEW.h * (1 - JOYSTICK.zone)) return;
    this.active = true;
    this.id = p.id;
    this.ox = this.px = p.x;
    this.oy = this.py = p.y;
  }

  private move(p: Phaser.Input.Pointer): void {
    if (this.active && p.id === this.id) {
      this.px = p.x;
      this.py = p.y;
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

  /** Her karede çağrılır; x,y alanlarını günceller. */
  update(): void {
    let x = 0;
    let y = 0;
    if (this.active) {
      const dx = this.px - this.ox;
      const dy = this.py - this.oy;
      const m = Math.sqrt(dx * dx + dy * dy);
      if (m > JOYSTICK.deadzone) {
        const k = Math.min(m, JOYSTICK.radius) / JOYSTICK.radius;
        x = (dx / m) * k;
        y = (dy / m) * k;
      }
    }
    const k = this.keys;
    if (k && this.enabled) {
      x += (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      y += (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    }
    const m = Math.sqrt(x * x + y * y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    this.x = x;
    this.y = y;
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.down, this);
    this.scene.input.off('pointermove', this.move, this);
    this.scene.input.off('pointerup', this.up, this);
    this.scene.input.off('pointerupoutside', this.up, this);
  }
}
