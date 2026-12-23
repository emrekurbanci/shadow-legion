import Phaser from 'phaser';
import { play, type Sfx } from '../audio';
import { CSS, FONT, PALETTE } from '../config';
import { latin, noSpaces } from '../i18n';

export interface ButtonOpts {
  w?: number;
  h?: number;
  fontSize?: number;
  /** 'gold' (varsayılan) | 'dim' */
  tone?: 'gold' | 'dim' | 'shadow';
  depth?: number;
  sfx?: Sfx;
}

/** Satır kaydırma: Çince/Japoncada boşluk olmadığı için harf harf böler. */
export function wrap(width: number): Phaser.Types.GameObjects.Text.TextWordWrap {
  return { width, useAdvancedWrap: noSpaces() };
}

/** Çeviri uzun gelirse yazıyı sığacak kadar küçültür. */
export function fit<T extends Phaser.GameObjects.Text>(o: T, maxW: number): T {
  o.setScale(1);
  if (o.width > maxW) o.setScale(maxW / o.width);
  return o;
}

export function textStyle(
  size: number,
  color: string = CSS.ink,
  title = false,
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: title ? FONT.title : FONT.body,
    fontSize: `${size}px`,
    fontStyle: title ? '800' : '700',
    color,
    resolution: 2,
    // Latin dışı yazılarda üst/alt işaretler kesilmesin
    ...(latin() ? {} : { padding: { top: 4, bottom: 4 } }),
  } as Phaser.Types.GameObjects.Text.TextStyle;
}

/** Dokunmatik uyumlu (≥48px) buton. */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = opts.w ?? 280;
  const h = opts.h ?? 60;
  const tone = opts.tone ?? 'gold';
  const edge = tone === 'gold' ? PALETTE.gold : tone === 'shadow' ? PALETTE.shadow : 0x6b5b70;
  const fill = tone === 'gold' ? 0x2a1d10 : tone === 'shadow' ? 0x24143d : 0x1a1424;
  const txt = tone === 'gold' ? CSS.gold : tone === 'shadow' ? CSS.shadowLight : CSS.inkDim;

  const g = scene.add.graphics();
  g.fillStyle(fill, 1);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.lineStyle(2, edge, 1);
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  const t = fit(scene.add.text(0, 0, label, textStyle(opts.fontSize ?? 22, txt)).setOrigin(0.5), w - 18);
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.96));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    play(opts.sfx ?? 'click');
    onClick();
  });
  if (opts.depth !== undefined) c.setDepth(opts.depth);
  return c;
}
