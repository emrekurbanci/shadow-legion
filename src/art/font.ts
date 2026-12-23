import type Phaser from 'phaser';
import { FONT_KEY } from './keys';

const CHARS = " 0123456789:/+-%×!?.,'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÇĞİÖŞÜçğıöşüÂâ";
const SIZE = 44; // 2x çözünürlük; ekranda ~20 px kullanılır

/**
 * HUD ve hasar sayıları için bitmap font: harfler açılışta BİR kez çizilir.
 * Phaser.Text her değişiklikte canvas çizip GPU'ya yükler; bu yazılar her karede değiştiği için pahalıydı.
 */
export function generateFont(scene: Phaser.Scene): void {
  const W = 1024;
  const H = 512;
  const tex = scene.textures.createCanvas(FONT_KEY, W, H);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.font = `800 ${SIZE}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#000';
  ctx.fillStyle = '#fff';
  const ch = 64;
  const pad = 5;
  const chars: Record<number, object> = {};
  let x = 0;
  let y = 0;
  for (const c of CHARS) {
    const adv = Math.ceil(ctx.measureText(c).width);
    const w = adv + pad * 2;
    if (x + w > W) {
      x = 0;
      y += ch;
    }
    ctx.strokeText(c, x + pad, y + 48);
    ctx.fillText(c, x + pad, y + 48);
    chars[c.charCodeAt(0)] = {
      x,
      y,
      width: w,
      height: ch,
      centerX: Math.floor(w / 2),
      centerY: ch / 2,
      xOffset: -pad,
      yOffset: 0,
      xAdvance: adv + 2,
      data: {},
      kerning: {},
      u0: x / W,
      v0: 1 - y / H,
      u1: (x + w) / W,
      v1: 1 - (y + ch) / H,
    };
    x += w;
  }
  tex.refresh();
  scene.cache.bitmapFont.add(FONT_KEY, {
    data: { retroFont: false, font: FONT_KEY, size: SIZE, lineHeight: ch, chars },
    texture: FONT_KEY,
    frame: null,
  });
}
