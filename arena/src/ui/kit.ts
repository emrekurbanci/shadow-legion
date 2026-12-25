import Phaser from 'phaser';
import { ATLAS, HOME, SCALE } from '../art/atlas';
import { play } from '../audio';
import { CSS, VIEW } from '../config';
import { getLang, latin, noSpaces } from '../i18n';
import { view } from './view';

export const TITLE = 'Cinzel, serif';
const BODY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

type Style = Phaser.Types.GameObjects.Text.TextStyle;
export function style(size: number, color: string = CSS.ink, title = false): Style {
  return {
    fontFamily: title ? TITLE : BODY,
    fontSize: `${size}px`,
    fontStyle: title ? '800' : '700',
    color,
    resolution: Math.max(2, Math.ceil(view.k)),
    // Latin dışı yazılarda işaretler kesilmesin
    ...(latin() ? {} : { padding: { top: 4, bottom: 4 } }),
  } as Style;
}

export const wrap = (w: number): Phaser.Types.GameObjects.Text.TextWordWrap => ({
  width: w,
  useAdvancedWrap: noSpaces(),
});

/** Çeviri uzun gelirse sığacak kadar küçültür. */
export function fit<T extends Phaser.GameObjects.Text>(o: T, max: number): T {
  o.setScale(1);
  if (o.width > max) o.setScale(max / o.width);
  return o;
}

/** Başlık yazı tipinin küçük "i"si noktasızdır: Türkçede her şey doğru büyük harfle yazılır (BİR, ŞAMPİYON). */
export const titled = (s: string): string => (getLang() === 'tr' ? s.toLocaleUpperCase('tr') : s);
const titleSize = (size: number): number => (getLang() === 'tr' ? Math.round(size * 0.84) : size);

export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  s: string,
  size: number,
  color: string = CSS.ink,
  o: { title?: boolean; max?: number; stroke?: number; ox?: number; wrap?: number } = {},
): Phaser.GameObjects.Text {
  if (o.title) {
    s = titled(s);
    size = titleSize(size);
  }
  const st: Style = { ...style(size, color, o.title) };
  if (o.stroke) Object.assign(st, { stroke: '#05060c', strokeThickness: o.stroke });
  if (o.wrap) Object.assign(st, { align: o.ox === 0 ? 'left' : 'center', wordWrap: wrap(o.wrap) });
  const t = scene.add.text(x, y, s, st).setOrigin(o.ox ?? 0.5, 0.5);
  return o.max ? fit(t, o.max) : t;
}

/** Dikey geçişli dolgu. Canvas çiziciye düşen tarayıcıda geçiş yoktur: şeritlerle kurulur. */
export function fade(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  from: number,
  to: number,
): void {
  if (g.scene.game.renderer.type === Phaser.WEBGL) {
    g.fillGradientStyle(color, color, color, color, from, from, to, to).fillRect(x, y, w, h);
    return;
  }
  const n = Math.ceil(h / 6);
  for (let i = 0; i < n; i++)
    g.fillStyle(color, from + ((to - from) * (i + 0.5)) / n).fillRect(x, y + (h * i) / n, w, h / n);
}

/** Köşeleri kesik gotik levha. */
export function plate(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number,
  edge: number,
  o: { cut?: number; alpha?: number; line?: number } = {},
): void {
  const c = o.cut ?? 12;
  const p = [
    [x + c, y],
    [x + w - c, y],
    [x + w, y + c],
    [x + w, y + h - c],
    [x + w - c, y + h],
    [x + c, y + h],
    [x, y + h - c],
    [x, y + c],
  ].map(([a, b]) => new Phaser.Math.Vector2(a, b));
  g.fillStyle(fill, o.alpha ?? 1);
  g.fillPoints(p, true);
  g.lineStyle(o.line ?? 2, edge, 1);
  g.strokePoints(p, true, true);
}

export type Tone = 'cyan' | 'gold' | 'dim' | 'video';
const TONES: Record<Tone, [fill: number, edge: number, ink: string]> = {
  cyan: [0x0d2a3c, 0x39cdf0, '#c8f8ff'],
  gold: [0x33230f, 0xe9b64f, '#ffe6a8'],
  dim: [0x12162a, 0x4a5482, '#c3cbea'],
  video: [0x10291f, 0x4fd08a, '#c8ffdf'],
};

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
    const hit = p.id === id && p.getDistance() <= (opts.drift ?? 1e9) * view.k;
    rest();
    if (hit) fn();
  });
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  o: { tone?: Tone; size?: number; icon?: string; iconScale?: number; wait?: number } = {},
): Phaser.GameObjects.Container {
  const [fill, edge, ink] = TONES[o.tone ?? 'cyan'];
  const g = scene.add.graphics();
  plate(g, -w / 2, -h / 2, w, h, fill, edge);
  g.lineStyle(1, edge, 0.35);
  g.strokeRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
  const c = scene.add.container(x, y, [g]);
  const size = o.size ?? 24;
  if (o.icon) {
    const k = (o.iconScale ?? 1) * SCALE[o.icon];
    const im = scene.add.image(0, 0, HOME[o.icon] ?? ATLAS, o.icon).setScale(k);
    c.add(im);
    if (label) {
      const t = text(scene, 0, 0, label, size, ink, { title: true, max: w - im.displayWidth - 34 });
      const tot = im.displayWidth + 8 + t.displayWidth;
      im.x = -tot / 2 + im.displayWidth / 2;
      t.x = tot / 2 - t.displayWidth / 2;
      c.add(t);
    }
  } else c.add(text(scene, 0, 0, label, size, ink, { title: true, max: w - 26 }));
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  const tap = (): void => {
    play('click');
    onClick();
  };
  onTap(c, tap, { wait: o.wait });
  return c;
}

/** Ödüllü video düğmesi: başında oynat işareti, ne olacağı baştan belli. */
export function videoButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onClick: () => void,
  size = 20,
  wait = 0,
): Phaser.GameObjects.Container {
  const c = button(scene, x, y, w, h, '', onClick, { tone: 'video', wait });
  const tx = text(scene, 0, 0, label, size, TONES.video[2], { title: true, max: w - 74 });
  const left = -(tx.displayWidth + 40) / 2;
  const g = scene.add.graphics();
  g.fillStyle(TONES.video[1], 1).fillRoundedRect(left, -11, 30, 22, 5);
  g.fillStyle(TONES.video[0], 1).fillTriangle(left + 11, -6.5, left + 11, 6.5, left + 22, 0);
  tx.setX(left + 40 + tx.displayWidth / 2);
  c.add([g, tx]);
  return c;
}

/** Menüden çıkış: dikte altta ortada, yatayda sol üst köşede. */
export function backButton(
  scene: Phaser.Scene,
  label: string,
  y: number,
  onClick: () => void,
  o: { w?: number; h?: number; size?: number; tone?: Tone } = {},
): Phaser.GameObjects.Container {
  if (VIEW.wide)
    return button(scene, view.left + 84, view.top + 40, 132, 44, `‹  ${label}`, onClick, {
      tone: 'dim',
      size: 17,
    });
  return button(scene, VIEW.cx, y, o.w ?? 300, o.h ?? 62, label, onClick, {
    tone: o.tone ?? 'dim',
    size: o.size ?? 22,
  });
}

/** Atlas resmi, dünya biriminde boyutla. */
export function icon(
  scene: Phaser.Scene,
  x: number,
  y: number,
  name: string,
  scale = 1,
): Phaser.GameObjects.Image {
  return scene.add.image(x, y, HOME[name] ?? ATLAS, name).setScale(SCALE[name] * scale);
}

/** Küçük menü karosu: üstte simge, altta ad; `dot` yeni bir şey var demektir. */
export function tile(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  ic: string,
  label: string,
  onClick: () => void,
  o: { tone?: Tone; dot?: boolean; k?: number } = {},
): Phaser.GameObjects.Container {
  const [fill, edge, ink] = TONES[o.tone ?? 'dim'];
  const g = scene.add.graphics();
  plate(g, -w / 2, -h / 2, w, h, fill, edge, { cut: 10, alpha: 0.95 });
  const c = scene.add.container(x, y, [
    g,
    icon(scene, 0, -11, ic, o.k ?? 0.72),
    text(scene, 0, h / 2 - 15, label, 14.5, ink, { title: true, max: w - 12 }),
  ]);
  if (o.dot) c.add(scene.add.circle(w / 2 - 6, -h / 2 + 6, 8, 0xff3d4e).setStrokeStyle(2, 0xffffff));
  c.setSize(w, h).setInteractive({ useHandCursor: true });
  onTap(c, () => {
    play('click');
    onClick();
  });
  return c;
}

/** İlerleme çubuğu */
export function meter(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  k: number,
  color: number,
): void {
  g.fillStyle(0x05060c, 0.95).fillRect(x - 2, y - 2, w + 4, h + 4);
  g.fillStyle(0x1b2140, 1).fillRect(x, y, w, h);
  const f = Math.max(0, Math.min(1, k)) * w;
  if (f < 0.5) return;
  g.fillStyle(color, 1).fillRect(x, y, f, h);
  g.fillStyle(0xffffff, 0.28).fillRect(x, y, f, h * 0.36);
}
