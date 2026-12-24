import type Phaser from 'phaser';

/** Sayılar için bitmap yazı: harfler açılışta bir kez çizilir, her karede değişmesi bedavadır. */
export const FONT = 'sfa_font';
const CHARS = ' 0123456789:/+-x%.,!KMBT';
const SIZE = 48;

export function buildFont(scene: Phaser.Scene): void {
  const W = 1024;
  const H = 72;
  const tex = scene.textures.createCanvas(FONT, W, H);
  if (!tex) return;
  const c = tex.getContext();
  c.font = `italic 900 ${SIZE}px "Arial Black", "Segoe UI Black", Roboto, system-ui, sans-serif`;
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  c.lineWidth = 11;
  c.strokeStyle = '#070912';
  const pad = 9;
  const chars: Record<number, object> = {};
  let x = 0;
  for (const ch of CHARS) {
    const adv = Math.ceil(c.measureText(ch).width);
    const w = adv + pad * 2;
    c.strokeText(ch, x + pad, 53);
    c.fillStyle = '#fff';
    c.fillText(ch, x + pad, 53);
    chars[ch.charCodeAt(0)] = {
      x,
      y: 0,
      width: w,
      height: H,
      centerX: Math.floor(w / 2),
      centerY: H / 2,
      xOffset: -pad,
      yOffset: 0,
      xAdvance: adv - 2,
      data: {},
      kerning: {},
      u0: x / W,
      v0: 1,
      u1: (x + w) / W,
      v1: 0,
    };
    x += w;
  }
  tex.refresh();
  scene.cache.bitmapFont.add(FONT, {
    data: { retroFont: false, font: FONT, size: SIZE, lineHeight: H, chars },
    texture: FONT,
    frame: null,
  });
}
