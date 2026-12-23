import type Phaser from 'phaser';
import { ATLAS } from '../art';
import { CSS, VIEW } from '../config';
import { SEALS, type GearSlot } from '../meta/data';
import { t } from '../i18n';
import { save } from '../meta/save';
import { shareChallenge } from './share';
import { RANKS } from '../meta/tower';
import { fit, makeButton, textStyle, wrap } from './Button';
import { safeTopGame } from './safeArea';
import { noTint } from './screen';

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

const hexColor = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Avcı rütbesi rozeti (E, D, C, B, A, S, SS). */
export function rankBadge(
  scene: Phaser.Scene,
  x: number,
  y: number,
  rank: number,
  size = 34,
): Phaser.GameObjects.Container {
  const r = RANKS[rank];
  const g = scene.add.graphics();
  g.fillStyle(0x0d0a14, 1);
  g.fillRoundedRect(-size / 2, -size / 2, size, size, size * 0.26);
  g.lineStyle(Math.max(2, size / 14), r.color, 1);
  g.strokeRoundedRect(-size / 2, -size / 2, size, size, size * 0.26);
  const s = scene.add
    .text(0, 0, r.id, textStyle(Math.round(size * (r.id.length > 1 ? 0.5 : 0.62)), hexColor(r.color), true))
    .setOrigin(0.5);
  return scene.add.container(x, y, [g, s]);
}

export const sealIcon = (i: number): string => `seal_${SEALS[i].id}`;

/** Bölümün üç mührü; kazanılmayanlar sönük. */
export function sealRow(
  scene: Phaser.Scene,
  x: number,
  y: number,
  mask: number,
  scale: number,
  gap: number,
): Phaser.GameObjects.Image[] {
  return SEALS.map((_, i) => {
    const im = scene.add.image(x + (i - 1) * gap, y, ATLAS, sealIcon(i)).setScale(scale);
    if (!((mask >> i) & 1)) im.setTint(0x3c3450).setAlpha(noTint(scene) ? 0.25 : 0.85);
    return im;
  });
}

/** Kısa bilgi yazısı: belirir, süzülüp kaybolur. */
export function toast(scene: Phaser.Scene, msg: string, y = 480): void {
  const o = scene.add
    .text(VIEW.w / 2, y, msg, {
      ...textStyle(22, CSS.gold),
      backgroundColor: '#0d0a14ee',
      padding: { x: 20, y: 12 },
      align: 'center',
      wordWrap: wrap(VIEW.w - 80),
    })
    .setOrigin(0.5)
    .setDepth(60);
  scene.tweens.add({
    targets: o,
    y: y - 40,
    alpha: 0,
    delay: 1300,
    duration: 500,
    onComplete: () => o.destroy(),
  });
}

/** "Meydan oku" düğmesi: linki paylaşır. */
export function challengeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  floor: number,
): Phaser.GameObjects.Container {
  return makeButton(
    scene,
    x,
    y,
    t('results.challenge'),
    () => {
      void shareChallenge(floor).then((r) => {
        if (r === 'copied' && scene.scene.isActive()) toast(scene, t('share.copied'));
      });
    },
    { w, h, fontSize: 19, tone: 'shadow' },
  );
}

/** Simge + yazı taşıyan düğme içeriği için: yazıyı sığdırır. */
export function fitted(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size: number,
  color: string,
  maxW: number,
): Phaser.GameObjects.Text {
  return fit(scene.add.text(x, y, s, textStyle(size, color)).setOrigin(0.5), maxW);
}
