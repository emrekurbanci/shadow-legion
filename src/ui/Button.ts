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
  /** Açıldıktan sonra bu kadar saniye dokunuş almaz */
  wait?: number;
}

/** Basılıp bırakılabilen nesne */
type Tappable = Phaser.GameObjects.GameObject & { setScale(k: number): unknown };

/**
 * Dokunuş: parmak bu nesnenin üstünde basmalı ve yine onun üstünde kalkmalı. Koşarken ekranı tutan parmak,
 * altında açılan bir kartın ya da düğmenin üstünde kalksa da sayılmaz.
 */
export function onTap(
  o: Tappable,
  fn: () => void,
  opts: {
    /** Basılıyken küçülme oranı */
    press?: number;
    /** Açıldıktan sonra bu kadar saniye dokunuş almaz */
    wait?: number;
    /** Parmak bundan çok kayarsa sayılmaz (oyun birimi) */
    drift?: number;
  } = {},
): void {
  const from = performance.now() + (opts.wait ?? 0) * 1000;
  let id = -1;
  const rest = (): void => {
    if (id === -1) return;
    id = -1;
    o.setScale(1);
  };
  o.on('pointerdown', (p: Phaser.Input.Pointer) => {
    if (performance.now() < from) return;
    id = p.id;
    o.setScale(opts.press ?? 0.96);
  });
  o.on('pointerout', rest);
  o.on('pointerup', (p: Phaser.Input.Pointer) => {
    const hit = p.id === id && p.getDistance() <= (opts.drift ?? 1e9);
    rest();
    if (hit) fn();
  });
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
/** Ödüllü video düğmesi: solunda oynat simgesi, mavi çerçeve (yalnız portalda çıkar). */
export function videoButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = opts.w ?? 300;
  const h = opts.h ?? 60;
  const c = makeButton(scene, x, y, '', onClick, { ...opts, w, h, tone: 'dim' });
  const t = fit(
    scene.add.text(0, 0, label, textStyle(opts.fontSize ?? 21, '#d8f4ff')).setOrigin(0.5),
    w - 76,
  );
  const left = -(t.displayWidth + 40) / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x0c2b3a, 1).fillRoundedRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 12);
  g.lineStyle(2, 0x39cdf0, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.fillStyle(0x39cdf0, 1).fillRoundedRect(left, -11, 30, 22, 5);
  g.fillStyle(0x07141c, 1).fillTriangle(left + 11, -6, left + 11, 6, left + 21, 0);
  t.setX(left + 40 + t.displayWidth / 2);
  c.add([g, t]);
  return c;
}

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
  const tap = (): void => {
    play(opts.sfx ?? 'click');
    onClick();
  };
  onTap(c, tap, { wait: opts.wait });
  if (opts.depth !== undefined) c.setDepth(opts.depth);
  return c;
}
