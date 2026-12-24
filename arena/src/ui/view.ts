import type Phaser from 'phaser';
import { VIEW } from '../config';
import { params } from '../params';
import { save } from '../save';

/**
 * Oyun 540x960 birimle düşünülür; tuval ekranın gerçek piksellerine göre `k` kat büyük çizilir (en fazla 2).
 * Kameralar aynı oranda yakınlaşır, böylece çizgiler telefonda da keskin kalır.
 */
export const view = {
  k: 1,
  w: VIEW.w as number,
  /** Uzun telefonlarda 960'tan yüksektir; pay üste ve alta eşit bölünür: ekran `top`tan `bottom`a uzanır */
  h: VIEW.h as number,
  top: 0,
  bottom: VIEW.h as number,
};
const TALL = 1210;
/** Yan tutulan uzun telefon (20:9) ve geniş tablet ekranı tam doldurur */
const WIDE = 2200;

/** Pencere oranına göre oyun birimiyle en ve boy. */
export function logicalSize(w: number, h: number): { w: number; h: number } {
  const r = Math.max(1, w) / Math.max(1, h);
  return {
    w: Math.round(Math.max(VIEW.w, Math.min(WIDE, VIEW.h * r))),
    h: 2 * Math.round(Math.max(VIEW.h, Math.min(TALL, VIEW.w / r)) / 2),
  };
}

export function measure(): void {
  Object.assign(view, logicalSize(innerWidth, innerHeight));
  view.top = (VIEW.h - view.h) / 2;
  view.bottom = VIEW.h - view.top;
  const px = ((innerWidth * VIEW.h) / view.w) * (devicePixelRatio || 1);
  const weak = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
  const cap = Math.min(save.maxK || 2, weak ? 1.5 : 2);
  view.k = params.k || Math.max(1, Math.min(cap, Math.round((px / VIEW.h) * 8) / 8));
}

export function applySize(game: Phaser.Game): void {
  measure();
  const w = Math.round(view.w * view.k);
  const h = Math.round(view.h * view.k);
  if (game.scale.gameSize.width !== w || game.scale.gameSize.height !== h) game.scale.setGameSize(w, h);
}

/** Arayüz sahneleri: 540x960 birimlik ortalanmış alan. `onSize` ekranın kenarına tutunan parçalar içindir. */
export function uiCamera(scene: Phaser.Scene, onSize?: (w: number, h: number) => void): void {
  const apply = (): void => {
    const cam = scene.cameras.main;
    cam.setSize(scene.scale.gameSize.width, scene.scale.gameSize.height);
    cam.setZoom(view.k);
    cam.centerOn(VIEW.w / 2, VIEW.h / 2);
    onSize?.(view.w, view.h);
  };
  apply();
  scene.scale.on('resize', apply);
  scene.events.once('shutdown', () => scene.scale.off('resize', apply));
}

/** WebGL yoksa Canvas'a düşülür; orada resimler renklendirilemez. */
export const noTint = (scene: Phaser.Scene): boolean => scene.game.renderer.type === 1;

export const isTouch = (): boolean =>
  typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** Üst kenara tutunan parçaların başladığı yer: çentiğin hemen altı (oyun birimi). */
export function safeTop(): number {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden';
  document.body.appendChild(d);
  const px = parseFloat(getComputedStyle(d).paddingTop) || 0;
  d.remove();
  if (px <= 0) return view.top;
  const s = Math.min(innerWidth / view.w, innerHeight / view.h);
  return view.top + Math.max(0, (px - (innerHeight - view.h * s) / 2) / s);
}

/** Büyük sayılar kısalır: 12.4K, 3.1M */
export function short(v: number): string {
  if (v < 10_000) return String(Math.round(v));
  let i = -1;
  for (; v >= 1000 && i < 3; i++) v /= 1000;
  return `${v < 100 ? v.toFixed(1) : Math.round(v)}${'KMBT'[i]}`;
}

export const fmt = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
