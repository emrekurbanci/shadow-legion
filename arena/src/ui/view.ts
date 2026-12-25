import type Phaser from 'phaser';
import { VIEW } from '../config';
import { params } from '../params';
import { save } from '../save';

/**
 * Tuval ekranın gerçek piksellerine göre `k` kat büyük çizilir; kameralar aynı oranda yakınlaşır, böylece
 * çizgiler telefonda da keskin kalır.
 */
export const view = {
  /** Oyun birimi başına tuval pikseli */
  k: 1,
  w: VIEW.w,
  /** Uzun telefonlarda sahneden yüksektir; pay üste ve alta eşit bölünür: ekran `top`tan `bottom`a uzanır */
  h: VIEW.h,
  top: 0,
  bottom: VIEW.h,
  left: 0,
  right: VIEW.w,
  /** Ekran yüksekliği 960 sayılınca ölçek (en fazla 2) ve en: dünya kamerası yöne bakmadan aynı yeri gösterir */
  s: 1,
  span: VIEW.w,
};
const TALL = 1210;
/** Yan tutulan uzun telefon (20:9) ve geniş tablet ekranı tam doldurur */
const LONG = 1240;
/** Bundan geniş pencerede yatay sahne kullanılır */
const SPLIT = 1.15;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Pencere oranına göre oyun birimiyle en ve boy. */
export function logicalSize(w: number, h: number): { w: number; h: number; wide: boolean } {
  const r = Math.max(1, w) / Math.max(1, h);
  if (r > SPLIT)
    return {
      w: Math.round(clamp(540 * r, 960, LONG)),
      h: 2 * Math.round(clamp(960 / r, 540, 840) / 2),
      wide: true,
    };
  return {
    w: Math.round(Math.max(540, 960 * r)),
    h: 2 * Math.round(clamp(540 / r, 960, TALL) / 2),
    wide: false,
  };
}

export function measure(): void {
  const { w, h, wide } = logicalSize(innerWidth, innerHeight);
  Object.assign(VIEW, wide ? { w: 960, h: 540 } : { w: 540, h: 960 }, { wide });
  VIEW.cx = VIEW.w / 2;
  VIEW.cy = VIEW.h / 2;
  view.w = w;
  view.h = h;
  view.top = (VIEW.h - h) / 2;
  view.bottom = VIEW.h - view.top;
  view.left = VIEW.cx - w / 2;
  view.right = VIEW.cx + w / 2;
  // Yatayda ekranın boyu, dikte 960 birim ölçüdür
  const base = wide ? h : 960;
  const px = ((innerWidth * base) / w) * (devicePixelRatio || 1);
  const weak = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3;
  const cap = Math.min(save.maxK || 2, weak ? 1.5 : 2);
  view.s = params.k || clamp(Math.round((px / 960) * 8) / 8, 1, cap);
  view.k = (view.s * 960) / base;
  view.span = (w * 960) / base;
}

export function applySize(game: Phaser.Game): void {
  measure();
  const w = Math.round(view.w * view.k);
  const h = Math.round(view.h * view.k);
  if (game.scale.gameSize.width !== w || game.scale.gameSize.height !== h) game.scale.setGameSize(w, h);
}

/**
 * Arayüz sahneleri: ortalanmış sahne. `onSize` ekranın kenarına tutunan parçalar içindir. Ekran dönünce yerleşim
 * değişir: sahne aynı bilgilerle baştan kurulur.
 */
export function uiCamera(scene: Phaser.Scene, onSize?: (w: number, h: number) => void): void {
  const { wide } = VIEW;
  const apply = (): void => {
    if (VIEW.wide !== wide) {
      scene.scene.restart(scene.scene.settings.data);
      return;
    }
    const cam = scene.cameras.main;
    cam.setSize(scene.scale.gameSize.width, scene.scale.gameSize.height);
    cam.setZoom(view.k);
    cam.centerOn(VIEW.cx, VIEW.cy);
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

/** Yan tutulan telefonda çentiğin payı (oyun birimi): iki yanda da aynı bırakılır */
export function safeSide(): number {
  if (!VIEW.wide) return 0;
  const d = document.createElement('div');
  d.style.cssText =
    'position:fixed;top:0;padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px);visibility:hidden';
  document.body.appendChild(d);
  const st = getComputedStyle(d);
  const px = Math.max(parseFloat(st.paddingLeft) || 0, parseFloat(st.paddingRight) || 0);
  d.remove();
  return Math.min(60, px * 0.8 * (view.h / Math.max(1, innerHeight)));
}

/** Parmağa göre ölçüler: ekrandaki piksel cinsinden boyun oyun birimi karşılığı */
export const css = (px: number): number => (px * view.h) / Math.max(1, innerHeight);

/** Büyük sayılar kısalır: 12.4K, 3.1M */
export function short(v: number): string {
  if (v < 10_000) return String(Math.round(v));
  let i = -1;
  for (; v >= 1000 && i < 3; i++) v /= 1000;
  return `${v < 100 ? v.toFixed(1) : Math.round(v)}${'KMBT'[i]}`;
}

export const fmt = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
