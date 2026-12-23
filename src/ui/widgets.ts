import type Phaser from 'phaser';
import { ATLAS } from '../art';
import { CSS, VIEW } from '../config';
import type { GearSlot } from '../meta/data';
import { save } from '../meta/save';
import { textStyle } from './Button';
import { safeTopGame } from './safeArea';

export const SLOT_ICON: Record<GearSlot, string> = { weapon: 'sword', armor: 'armor', ring: 'ringitem' };

/** Üstte altın ve ruh taşı. */
export function currencyBar(scene: Phaser.Scene): void {
  const y = 34 + safeTopGame();
  const g = scene.add.graphics().setDepth(20);
  g.fillStyle(0x0d0a14, 0.8);
  g.fillRoundedRect(14, y - 20, 150, 40, 12);
  g.fillRoundedRect(VIEW.w - 124, y - 20, 110, 40, 12);
  scene.add.image(36, y, ATLAS, 'coin').setScale(2.6).setDepth(20);
  scene.add.text(58, y, String(save.gold), textStyle(20, CSS.gold)).setOrigin(0, 0.5).setDepth(20);
  scene.add
    .image(VIEW.w - 102, y, ATLAS, 'soulstone')
    .setScale(2.4)
    .setDepth(20);
  scene.add
    .text(VIEW.w - 80, y, String(save.souls), textStyle(20, CSS.shadowLight))
    .setOrigin(0, 0.5)
    .setDepth(20);
}

/** "Burada yapılacak bir şey var" noktası. */
export function addDot(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Arc {
  return scene.add.circle(x, y, 8, 0xff3d5a).setStrokeStyle(2, 0xffffff);
}
