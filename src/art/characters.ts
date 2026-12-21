import Phaser from 'phaser';
import { bake, glowDisc, groundShadow, newGraphics, poly, quad, shift, type G } from './draw';
import { TEX } from './keys';

/** Kukuletalı muhafız (sağa bakar). Merkez: (24, 30). */
function hero(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 24;
  const cy = 30;
  groundShadow(g, cx, cy + 16, 13, 5);
  // pelerin
  const cloak = [-13, 14, ...quad(-13, 14, -15, -4, 0, -18), ...quad(0, -18, 15, -4, 13, 14)];
  poly(g, shift(cloak, cx, cy), 0x2b3a5c);
  const lit = [0, -18, ...quad(0, -18, 12, -6, 9, 8), 3, 10];
  poly(g, shift(lit, cx, cy), 0x3d527f);
  // kukuleta gölgesi + gözler
  g.fillStyle(0x0b0b14, 1);
  g.fillEllipse(cx + 2, cy - 6, 14, 12);
  g.fillStyle(0xf6d36b, 1);
  g.fillRect(cx + 2, cy - 8, 3, 2);
  g.fillRect(cx + 6, cy - 8, 2, 2);
  // kemer
  g.fillStyle(0xe8b04a, 1);
  g.fillRect(cx - 10, cy + 6, 20, 2);
  g.fillStyle(0xfff0b0, 1);
  g.fillRect(cx - 1, cy + 5, 3, 4);
  bake(g, TEX.hero, 48, 52);
}

/** İmp (koşucu): boynuzlu kırmızı küre. Merkez (20,22). */
function imp(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 20;
  const cy = 22;
  groundShadow(g, cx, cy + 9, 9, 3);
  g.fillStyle(0xb0303f, 1);
  g.fillCircle(cx, cy, 10);
  g.fillStyle(0x8a2030, 1);
  g.fillCircle(cx - 3, cy + 4, 6);
  g.fillStyle(0xb0303f, 1);
  g.fillTriangle(cx - 7, cy - 6, cx - 10, cy - 15, cx - 3, cy - 8);
  g.fillTriangle(cx + 7, cy - 6, cx + 10, cy - 15, cx + 3, cy - 8);
  g.fillStyle(0xffd34d, 1);
  g.fillRect(cx - 5, cy - 3, 3, 3);
  g.fillRect(cx + 2, cy - 3, 3, 3);
  g.fillStyle(0x3a0a12, 1);
  g.fillRect(cx - 3, cy + 3, 6, 2);
  bake(g, TEX.imp, 40, 40);
}

/** Gul (bölünen). Merkez (22,28). */
function ghoul(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 22;
  const cy = 28;
  groundShadow(g, cx, cy + 13, 12, 4);
  g.fillStyle(0x6f8a54, 1);
  g.fillRoundedRect(cx - 11, cy - 14, 22, 28, 6);
  g.fillStyle(0x4d6339, 1);
  g.fillRect(cx - 11, cy + 2, 22, 4);
  g.fillStyle(0x8fa86a, 1);
  g.fillRect(cx - 11, cy - 14, 22, 3);
  g.fillStyle(0xd8f0a0, 1);
  g.fillRect(cx - 6, cy - 6, 4, 4);
  g.fillRect(cx + 2, cy - 6, 4, 4);
  g.fillStyle(0x1a1a1a, 1);
  g.fillRect(cx - 4, cy + 3, 8, 2);
  bake(g, TEX.ghoul, 44, 56);
}

/** Yarasa (kamikaze). Merkez (22,16). */
function bat(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 22;
  const cy = 16;
  const wings = [0, 0, -14, -6, -8, 2, -4, 0, 4, 0, 8, 2, 14, -6];
  poly(g, shift(wings, cx, cy), 0x6a4b8a);
  poly(g, shift([0, 0, -10, -3, -6, 3, 0, 2, 6, 3, 10, -3], cx, cy + 1), 0x56396f, 0.8);
  g.fillStyle(0x6a4b8a, 1);
  g.fillCircle(cx, cy - 1, 5);
  g.fillStyle(0xff4d5e, 1);
  g.fillRect(cx - 3, cy - 3, 2, 2);
  g.fillRect(cx + 1, cy - 3, 2, 2);
  g.fillStyle(0xe9e0f0, 1);
  g.fillTriangle(cx - 2, cy + 2, cx - 1, cy + 5, cx, cy + 2);
  bake(g, TEX.bat, 44, 32);
}

/** Tank (brute). Merkez (36,38). */
function brute(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 36;
  const cy = 38;
  groundShadow(g, cx, cy + 22, 22, 7);
  g.fillStyle(0x8a5a2f, 1);
  g.fillCircle(cx, cy, 24);
  g.fillStyle(0x6e451f, 1);
  g.fillCircle(cx - 4, cy + 8, 16);
  g.fillStyle(0x5e3b1d, 1);
  g.fillTriangle(cx - 17, cy - 12, cx - 26, cy - 31, cx - 5, cy - 19);
  g.fillTriangle(cx + 17, cy - 12, cx + 26, cy - 31, cx + 5, cy - 19);
  // zırh bandı
  g.fillStyle(0x4a2f17, 1);
  g.fillRect(cx - 22, cy + 6, 44, 6);
  g.fillStyle(0xb88a4a, 1);
  g.fillRect(cx - 3, cy + 6, 6, 6);
  g.fillStyle(0xff8a3d, 1);
  g.fillCircle(cx - 8, cy - 4, 3.5);
  g.fillCircle(cx + 8, cy - 4, 3.5);
  bake(g, TEX.brute, 72, 76);
}

/** Büyücü (menzilli). Merkez (20,26). */
function caster(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 20;
  const cy = 26;
  groundShadow(g, cx, cy + 14, 11, 4);
  poly(g, shift([0, -14, 11, 14, -11, 14], cx, cy), 0x4a3a7a);
  poly(g, shift([0, -14, 11, 14, 3, 14], cx, cy), 0x5f4c96);
  g.fillStyle(0x15101f, 1);
  g.fillCircle(cx, cy - 9, 7);
  g.fillStyle(0xb7f35a, 1);
  g.fillRect(cx - 4, cy - 10, 3, 2);
  g.fillRect(cx + 1, cy - 10, 3, 2);
  // asa + küre
  g.fillStyle(0x6b4a2a, 1);
  g.fillRect(cx + 9, cy - 8, 2, 24);
  glowDisc(g, cx + 10, cy - 11, 7, 0xb7f35a, 0.55);
  g.fillStyle(0xe8ffb0, 1);
  g.fillCircle(cx + 10, cy - 11, 2.5);
  bake(g, TEX.caster, 40, 52);
}

/** Savaş ağası (elit). Merkez (40,42). */
function warlord(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 40;
  const cy = 42;
  groundShadow(g, cx, cy + 25, 25, 8);
  glowDisc(g, cx, cy, 36, 0xe8b04a, 0.12);
  g.fillStyle(0x4a3a5a, 1);
  g.fillCircle(cx, cy, 26);
  g.fillStyle(0x362a44, 1);
  g.fillCircle(cx - 4, cy + 9, 17);
  g.fillStyle(0xe8b04a, 1);
  g.fillTriangle(cx - 18, cy - 14, cx - 28, cy - 36, cx - 6, cy - 22);
  g.fillTriangle(cx + 18, cy - 14, cx + 28, cy - 36, cx + 6, cy - 22);
  g.lineStyle(3, 0xe8b04a, 1);
  g.strokeCircle(cx, cy, 25);
  g.fillStyle(0x2a2036, 1);
  g.fillRect(cx - 24, cy + 6, 48, 7);
  g.fillStyle(0xe8b04a, 1);
  g.fillRect(cx - 4, cy + 5, 8, 9);
  g.fillStyle(0xff4d5e, 1);
  g.fillCircle(cx - 9, cy - 4, 4);
  g.fillCircle(cx + 9, cy - 4, 4);
  bake(g, TEX.warlord, 80, 84);
}

/** Gece Lordu (boss). Merkez (60,64). */
function boss(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 60;
  const cy = 64;
  groundShadow(g, cx, cy + 38, 38, 12);
  glowDisc(g, cx, cy, 56, 0xc8283c, 0.15);
  g.fillStyle(0x3a0f2a, 1);
  g.fillCircle(cx, cy, 38);
  g.fillStyle(0x290a1d, 1);
  g.fillCircle(cx - 6, cy + 12, 26);
  g.fillStyle(0x6b1a4a, 1);
  g.fillTriangle(cx - 27, cy - 19, cx - 41, cy - 50, cx - 8, cy - 30);
  g.fillTriangle(cx + 27, cy - 19, cx + 41, cy - 50, cx + 8, cy - 30);
  g.lineStyle(4, 0xe8b04a, 1);
  g.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -2.4 + i * 0.45;
    const px = cx + Math.cos(a) * 40;
    const py = cy + Math.sin(a) * 40 - 6;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.strokePath();
  g.fillStyle(0xff2e63, 1);
  g.fillCircle(cx - 13, cy - 6, 5);
  g.fillCircle(cx + 13, cy - 6, 5);
  g.fillStyle(0x15060f, 1);
  g.fillRect(cx - 14, cy + 12, 28, 4);
  bake(g, TEX.boss, 120, 128);
}

function shadowGlow(g: G, cx: number, cy: number, r: number): void {
  glowDisc(g, cx, cy, r, 0x8b5cf6, 0.5, 6);
}

/** Gölge asker. Merkez (20,26). */
function shadowSoldier(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 20;
  const cy = 26;
  shadowGlow(g, cx, cy, 20);
  const body = [-10, 14, ...quad(-10, 14, -12, -3, 0, -14), ...quad(0, -14, 12, -3, 10, 14)];
  poly(g, shift(body, cx, cy), 0x6d3fd6);
  poly(g, shift([0, -14, ...quad(0, -14, 9, -5, 7, 12), 2, 13], cx, cy), 0x8b5cf6);
  g.fillStyle(0x1a0f33, 1);
  g.fillEllipse(cx + 1, cy - 5, 11, 10);
  g.fillStyle(0xe7dcff, 1);
  g.fillRect(cx + 1, cy - 7, 3, 2);
  g.fillRect(cx + 5, cy - 7, 2, 2);
  g.lineStyle(1.5, 0xc4a8ff, 0.7);
  g.strokeCircle(cx, cy + 2, 14);
  bake(g, TEX.shadowSoldier, 40, 48);
}

/** Gölge okçu. Merkez (20,26). */
function shadowArcher(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 20;
  const cy = 26;
  shadowGlow(g, cx, cy, 18);
  poly(g, shift([0, -13, 9, 13, -9, 13], cx, cy), 0x6d3fd6);
  poly(g, shift([0, -13, 9, 13, 3, 13], cx, cy), 0x8b5cf6);
  g.fillStyle(0x1a0f33, 1);
  g.fillCircle(cx, cy - 8, 6);
  g.fillStyle(0xe7dcff, 1);
  g.fillRect(cx - 3, cy - 9, 2, 2);
  g.fillRect(cx + 1, cy - 9, 2, 2);
  // yay
  g.lineStyle(2, 0xc4a8ff, 1);
  g.beginPath();
  g.arc(cx + 9, cy, 11, -1.1, 1.1);
  g.strokePath();
  g.lineStyle(1, 0xe7dcff, 0.9);
  g.lineBetween(
    cx + 9 + Math.cos(-1.1) * 11,
    cy + Math.sin(-1.1) * 11,
    cx + 9 + Math.cos(1.1) * 11,
    cy + Math.sin(1.1) * 11,
  );
  bake(g, TEX.shadowArcher, 40, 48);
}

/** Gölge muhafız (brute). Merkez (28,34). */
function shadowBrute(scene: Phaser.Scene): void {
  const g = newGraphics(scene);
  const cx = 28;
  const cy = 34;
  shadowGlow(g, cx, cy, 28);
  g.fillStyle(0x5a30b8, 1);
  g.fillCircle(cx, cy, 17);
  g.fillStyle(0x6d3fd6, 1);
  g.fillCircle(cx - 3, cy + 5, 11);
  g.fillStyle(0x8b5cf6, 1);
  g.fillTriangle(cx - 12, cy - 9, cx - 18, cy - 24, cx - 3, cy - 14);
  g.fillTriangle(cx + 12, cy - 9, cx + 18, cy - 24, cx + 3, cy - 14);
  g.lineStyle(2, 0xc4a8ff, 0.8);
  g.strokeCircle(cx, cy, 16);
  g.fillStyle(0xe7dcff, 1);
  g.fillCircle(cx - 6, cy - 3, 2.5);
  g.fillCircle(cx + 6, cy - 3, 2.5);
  g.fillStyle(0x2a1660, 1);
  g.fillRect(cx - 15, cy + 5, 30, 4);
  bake(g, TEX.shadowBrute, 56, 64);
}

export function generateCharacters(scene: Phaser.Scene): void {
  hero(scene);
  imp(scene);
  ghoul(scene);
  bat(scene);
  brute(scene);
  caster(scene);
  warlord(scene);
  boss(scene);
  shadowSoldier(scene);
  shadowArcher(scene);
  shadowBrute(scene);
}
