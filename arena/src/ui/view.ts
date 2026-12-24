import type Phaser from 'phaser';
import { VIEW } from '../config';
import { params } from '../params';
import { save } from '../save';

/**
 * Oyun 540x960 birimle düşünülür; tuval ekranın gerçek piksellerine göre `k` kat büyük çizilir (en fazla 2).
 * Kameralar aynı oranda yakınlaşır, böylece çizgiler telefonda da keskin kalır.
 */
export const view = { k: 1, w: VIEW.w as number };

export const logicalWidth = (w: number, h: number): number =>
  Math.round(Math.max(VIEW.w, Math.min(1707, (VIEW.h * w) / Math.max(1, h))));

export function measure(): void {
  view.w = logicalWidth(innerWidth, innerHeight);
  const px = Math.min(innerHeight, (innerWidth * VIEW.h) / view.w) * (devicePixelRatio || 1);
  const weak = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
  const cap = Math.min(save.maxK || 2, weak ? 1.5 : 2);
  view.k = params.k || Math.max(1, Math.min(cap, Math.round((px / VIEW.h) * 8) / 8));
}

export function applySize(game: Phaser.Game): void {
  measure();
  const w = Math.round(view.w * view.k);
  const h = VIEW.h * view.k;
  if (game.scale.gameSize.width !== w || game.scale.gameSize.height !== h) game.scale.setGameSize(w, h);
}

/** Arayüz sahneleri: 540 birimlik ortalanmış sütun. `onWidth` geniş ekrana yayılan parçalar içindir. */
export function uiCamera(scene: Phaser.Scene, onWidth?: (w: number) => void): void {
  const apply = (): void => {
    const cam = scene.cameras.main;
    cam.setSize(scene.scale.gameSize.width, scene.scale.gameSize.height);
    cam.setZoom(view.k);
    cam.centerOn(VIEW.w / 2, VIEW.h / 2);
    onWidth?.(view.w);
  };
  apply();
  scene.scale.on('resize', apply);
  scene.events.once('shutdown', () => scene.scale.off('resize', apply));
}

/** WebGL yoksa Canvas'a düşülür; orada resimler renklendirilemez. */
export const noTint = (scene: Phaser.Scene): boolean => scene.game.renderer.type === 1;

export const isTouch = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** Çentik payı (oyun birimi). */
export function safeTop(): number {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden';
  document.body.appendChild(d);
  const px = parseFloat(getComputedStyle(d).paddingTop) || 0;
  d.remove();
  if (px <= 0) return 0;
  const s = Math.min(innerWidth / view.w, innerHeight / VIEW.h);
  return Math.max(0, (px - (innerHeight - VIEW.h * s) / 2) / s);
}

export const fmt = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
