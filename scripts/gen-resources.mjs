/**
 * Android ikon/splash kaynak PNG'lerini KODLA üretir (dış asset yok).
 * Kullanım: node scripts/gen-resources.mjs   → resources/*.png (+ public/icon-512.png)
 * Sonra:    npx capacitor-assets generate --android
 * Chromium (Playwright) canvas'ı kullanılır.
 */
/* global window */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'resources');
mkdirSync(out, { recursive: true });
mkdirSync(resolve(root, 'public'), { recursive: true });

const drawCode = `
function q(ctx, x0, y0, cx, cy, x1, y1) { ctx.quadraticCurveTo(cx, cy, x1, y1); }
function hero(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 16, 13, 5, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#2b3a5c'; ctx.beginPath(); ctx.moveTo(-13, 14); ctx.quadraticCurveTo(-15, -4, 0, -18); ctx.quadraticCurveTo(15, -4, 13, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d527f'; ctx.beginPath(); ctx.moveTo(0, -18); ctx.quadraticCurveTo(12, -6, 9, 8); ctx.lineTo(3, 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0b0b14'; ctx.beginPath(); ctx.ellipse(2, -6, 7, 6, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#f6d36b'; ctx.fillRect(2, -8, 3, 2); ctx.fillRect(6, -8, 2, 2);
  ctx.fillStyle = '#e8b04a'; ctx.fillRect(-10, 6, 20, 2);
  ctx.restore();
}
function shade(ctx, x, y, s, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22); g.addColorStop(0, 'rgba(139,92,246,.55)'); g.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#6d3fd6'; ctx.beginPath(); ctx.moveTo(-10, 14); ctx.quadraticCurveTo(-12, -3, 0, -14); ctx.quadraticCurveTo(12, -3, 10, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8b5cf6'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(9, -5, 7, 12); ctx.lineTo(2, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a0f33'; ctx.beginPath(); ctx.ellipse(1, -5, 5.5, 5, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#e7dcff'; ctx.fillRect(1, -7, 3, 2); ctx.fillRect(5, -7, 2, 2);
  ctx.restore();
}
function bg(ctx, S) {
  const g = ctx.createRadialGradient(S / 2, S * 0.45, S * 0.05, S / 2, S / 2, S * 0.75);
  g.addColorStop(0, '#34195a'); g.addColorStop(0.55, '#1a1424'); g.addColorStop(1, '#0d0a14');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
}
function moon(ctx, S) {
  ctx.save(); ctx.strokeStyle = 'rgba(232,176,74,.9)'; ctx.lineWidth = S * 0.012;
  ctx.beginPath(); ctx.arc(S / 2, S * 0.5, S * 0.36, 0, 6.3); ctx.stroke();
  ctx.strokeStyle = 'rgba(232,176,74,.35)'; ctx.lineWidth = S * 0.006;
  ctx.beginPath(); ctx.arc(S / 2, S * 0.5, S * 0.395, 0, 6.3); ctx.stroke(); ctx.restore();
}
function legion(ctx, S, k) {
  // k: ölçek (1 = tam ikon, adaptive için küçültülmüş güvenli alan). Birim: 1024px tuvale göre.
  const u = (S / 1024) * k;
  const cx = S / 2, cy = S * 0.5;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 380 * u);
  glow.addColorStop(0, 'rgba(139,92,246,.6)'); glow.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 380 * u, 0, 6.3); ctx.fill();
  shade(ctx, cx - 230 * u, cy + 110 * u, 8 * u, 0.9);
  shade(ctx, cx + 230 * u, cy + 110 * u, 8 * u, 0.9);
  shade(ctx, cx - 140 * u, cy + 210 * u, 6.5 * u, 0.8);
  shade(ctx, cx + 140 * u, cy + 210 * u, 6.5 * u, 0.8);
  hero(ctx, cx, cy - 10 * u, 14 * u);
}
window.render = function (kind, S) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  if (kind === 'icon-only') { bg(ctx, S); moon(ctx, S); legion(ctx, S, 1); }
  else if (kind === 'icon-background') { bg(ctx, S); }
  else if (kind === 'icon-foreground') { legion(ctx, S, 0.78); }
  else if (kind === 'splash' || kind === 'splash-dark') {
    ctx.fillStyle = '#0d0a14'; ctx.fillRect(0, 0, S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.38);
    g.addColorStop(0, 'rgba(90,40,170,.45)'); g.addColorStop(1, 'rgba(13,10,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    legion(ctx, S, 0.55);
  }
  return c.toDataURL('image/png');
};
`;

const jobs = [
  ['icon-only', 1024],
  ['icon-foreground', 1024],
  ['icon-background', 1024],
  ['splash', 2732],
  ['splash-dark', 2732],
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: drawCode });
for (const [name, size] of jobs) {
  const url = await page.evaluate(([n, s]) => window.render(n, s), [name, size]);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(resolve(out, `${name}.png`), buf);
  if (name === 'icon-only') {
    // 512x512 web/Play ikonu
    const small = await page.evaluate(([n]) => window.render(n, 512), [name]);
    writeFileSync(resolve(root, 'public', 'icon-512.png'), Buffer.from(small.split(',')[1], 'base64'));
  }
  console.log('yazıldı:', name, size);
}
await browser.close();
