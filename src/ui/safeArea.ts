import { VIEW } from '../config';

/**
 * Çentik/kamera boşluğu (safe-area-inset-top) kadar oyun biriminde üst boşluk.
 * Tarayıcıda çoğunlukla 0 döner; Android tam ekranda (viewport-fit=cover) çentik varsa > 0 olur.
 */
export function safeTopGame(): number {
  if (typeof document === 'undefined' || !document.body) return 0;
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;top:0;left:0;padding-top:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  if (px <= 0) return 0;
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  const canvasTop = (window.innerHeight - VIEW.h * scale) / 2;
  return Math.max(0, (px - canvasTop) / scale);
}
