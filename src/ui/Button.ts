import Phaser from 'phaser';
import { CSS, FONT, PALETTE } from '../config';

export interface ButtonOpts {
  w?: number;
  h?: number;
  fontSize?: number;
  /** 'gold' (varsayılan) | 'dim' */
  tone?: 'gold' | 'dim' | 'shadow';
  depth?: number;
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
  const t = scene.add.text(0, 0, label, textStyle(opts.fontSize ?? 22, txt)).setOrigin(0.5);
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => c.setScale(0.96));
  c.on('pointerout', () => c.setScale(1));
  c.on('pointerup', () => {
    c.setScale(1);
    onClick();
  });
  if (opts.depth !== undefined) c.setDepth(opts.depth);
  return c;
}
