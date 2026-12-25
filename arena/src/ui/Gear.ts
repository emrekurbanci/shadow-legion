import Phaser from 'phaser';
import { HOME, SCALE } from '../art/atlas';
import { picture } from '../art/pictures';
import { play } from '../audio';
import { CSS, ULT_ARM, VIEW } from '../config';
import {
  AFFIX,
  GEAR,
  mainOf,
  MAIN_TEXT,
  powerOf,
  RARE,
  scoreOf,
  SLOTS,
  slotOf,
  type FormId,
  type Item,
  formOf,
} from '../gear';
import { t } from '../i18n';
import { icon, plate, style, text, wrap } from './kit';

/** Eşya resimleri: üç boyutlu kurulup tek sayfaya basıldı (kod: tools/forge3d/src/gear.ts). */
const SHEET = 'gear';
const CELL = 192;
const COLS = 9;
const NAMES = [...GEAR.map((g) => g.id), 'bag', 'fuse', 'cape', 'lock', 'star'];
type Box = Phaser.GameObjects.Container;
type Obj = Phaser.GameObjects.GameObject;

/** Kareler atlastakiler gibi `icon` ile çizilir: 1 ölçek 66 birim. */
export async function loadGear(scene: Phaser.Scene): Promise<void> {
  await picture(scene, SHEET);
  const tex = scene.textures.get(SHEET);
  NAMES.forEach((n, i) => {
    const k = `g_${n}`;
    if (!tex.has(k)) tex.add(k, 0, (i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL);
    SCALE[k] = 66 / CELL;
    HOME[k] = SHEET;
  });
}
export const gearFrame = (it: Item): string => `g_${it.id}`;

/** Nadirliğin koyu zemini */
const dark = (c: number, k = 0.2): number => {
  const ch = (s: number, base: number): number => Math.round(((c >> s) & 255) * k + base) << s;
  return ch(16, 8) | ch(8, 10) | ch(0, 20);
};

export interface TileOpts {
  /** Boş yuvada hangi yuvanın karaltısı duracağı */
  slot?: number;
  /** Yeni gelen: kırmızı nokta */
  dot?: boolean;
  /** Yuva seviyesi */
  lv?: number;
}
/** Eşya karosu: nadirliğin renginde çerçeve ve ışık; altında basamağı kadar taş. */
export function gearTile(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  it: Item | null,
  o: TileOpts = {},
): Box {
  const h = size / 2;
  const g = scene.add.graphics();
  const c = scene.add.container(x, y, [g]);
  if (!it) {
    plate(g, -h, -h, size, size, 0x0b0f1e, 0x343d66, { cut: size * 0.12, alpha: 0.94 });
    const first = GEAR.find((q) => q.slot === o.slot);
    if (first)
      c.add(
        icon(scene, 0, 0, `g_${first.id}`, (size / 66) * 0.74)
          .setTint(0x1c2444)
          .setTintMode(Phaser.TintModes.FILL)
          .setAlpha(0.8),
      );
  } else {
    const { color } = RARE[it.r];
    plate(g, -h, -h, size, size, dark(color), color, {
      cut: size * 0.12,
      line: it.r >= 4 ? 3.5 : 2.5,
      alpha: 0.97,
    });
    c.add(
      icon(scene, 0, 0, 'light', size / 215)
        .setTint(color)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.16 + it.r * 0.09),
    );
    c.add(icon(scene, 0, -size * 0.03, gearFrame(it), (size / 66) * 0.86));
    const pips = scene.add.graphics();
    const r = size * 0.026;
    for (let i = 0; i <= it.r; i++) {
      const px = (i - it.r / 2) * r * 3.1;
      pips.fillStyle(0x05060c, 1).fillCircle(px, h - r * 3, r * 1.7);
      pips.fillStyle(color, 1).fillCircle(px, h - r * 3, r);
    }
    c.add(pips);
  }
  if (o.lv)
    c.add(
      text(scene, h - 6, -h + 11, t('hunt.lv', { n: o.lv }), 13, CSS.gold, {
        ox: 1,
        stroke: 4,
        max: size - 14,
      }),
    );
  if (o.dot) c.add(scene.add.circle(h - 5, -h + 5, 7, 0xff3d4e).setStrokeStyle(2, 0xffffff));
  return c.setSize(size, size);
}

/** Eşyanın yazıları: ana değer, kendi gücü, ek özellikler */
export const linesOf = (it: Item, lv: number): { main: string; own: string; more: string[] } => ({
  main: t(MAIN_TEXT[slotOf(it)], { v: mainOf(it, lv) }),
  own: t(`gear.${it.id}.d`, { v: powerOf(it) }),
  more: it.a.map((a) => t(AFFIX[a].text, { v: AFFIX[a].v[it.r] })),
});
export const rareName = (r: number): string => t(`rare.${RARE[r].id}`);
/** Silahın ultisi: adı ve ne işe yaradığı */
export const ultName = (f: FormId): string => t(f === 'sword' ? 'ult.name' : `ult.${f}`);
export const ultLine = (f: FormId): string =>
  `${t('ult.of', { name: ultName(f) })}  ·  ${t(`ult.${f}.d`, { v: f === 'katana' ? ULT_ARM.rage : ULT_ARM.daze })}`;

/** Eşyanın adı ve bütün özellikleri; dönen değer kapladığı boy. Üst kenarı `y`. */
export function gearSheet(
  scene: Phaser.Scene,
  put: (o: Obj) => void,
  x: number,
  y: number,
  w: number,
  it: Item,
  lv: number,
  /** Karşılaştırılan (kuşanılmış) eşya */
  than: Item | null = null,
): number {
  const { ink } = RARE[it.r];
  const s = slotOf(it);
  const L = linesOf(it, lv);
  const S = 112;
  put(gearTile(scene, x + S / 2, y + S / 2, S, it));
  const tx = x + S + 16;
  const max = w - S - 16;
  put(text(scene, tx, y + 15, t(`gear.${it.id}`), 23, ink, { title: true, ox: 0, max }));
  put(
    // Silahta yuvanın adı yerine nasıl savrulduğu yazar
    text(
      scene,
      tx,
      y + 42,
      `${rareName(it.r)}  ·  ${s ? t(`slot.${SLOTS[s]}`) : t(`form.${formOf(it)}`)}`,
      14.5,
      CSS.dim,
      {
        ox: 0,
        max,
      },
    ),
  );
  put(text(scene, tx, y + 71, L.main, 20, '#ffffff', { ox: 0, max }));
  // Puan ve kuşanılana göre farkı
  const own = scoreOf(it, lv);
  const p = text(scene, tx, y + 98, `${t('bag.power')} ${own}`, 15.5, CSS.gold, { ox: 0, max: max * 0.6 });
  put(p);
  const d = than && than !== it ? own - scoreOf(than, lv) : 0;
  if (d)
    put(
      text(
        scene,
        tx + p.displayWidth + 12,
        y + 98,
        `${d > 0 ? '▲' : '▼'} ${Math.abs(d)}`,
        15.5,
        d > 0 ? '#8df0ae' : CSS.blood,
        { ox: 0 },
      ),
    );
  let yy = y + S + 14;
  const own$ = scene.add.text(x, yy, L.own, { ...style(16.5, CSS.cyan), wordWrap: wrap(w) }).setOrigin(0, 0);
  put(own$);
  yy += own$.height + 9;
  if (!s) {
    put(text(scene, x, yy + 7, ultLine(formOf(it)), 14.5, '#ffd9a0', { ox: 0, max: w }));
    yy += 24;
  }
  L.more.forEach((m, i) => {
    // İki sütun: dört özellik iki satıra sığar
    put(
      text(scene, x + (i % 2) * (w / 2), yy + 10 + Math.floor(i / 2) * 25, `◆ ${m}`, 15, ink, {
        ox: 0,
        max: w / 2 - 10,
      }),
    );
  });
  return yy + Math.ceil(L.more.length / 2) * 25 + 2 - y;
}

/** Arkada dönen ışık huzmeleri */
function rays(
  scene: Phaser.Scene,
  x: number,
  y: number,
  r: number,
  color: number,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setPosition(x, y).setBlendMode(Phaser.BlendModes.ADD);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const w = i % 2 ? 0.07 : 0.13;
    for (const [k, al] of [
      [1, 0.07],
      [0.72, 0.09],
      [0.45, 0.12],
    ])
      g.fillStyle(color, al).fillTriangle(
        0,
        0,
        Math.cos(a - w) * r * k,
        Math.sin(a - w) * r * k,
        Math.cos(a + w) * r * k,
        Math.sin(a + w) * r * k,
      );
  }
  scene.tweens.add({ targets: g, rotation: Math.PI * 2, duration: 16000, repeat: -1 });
  return g;
}

/**
 * Eşyanın gösterildiği an: sandık açılır ya da üç eşya birleşir, ışık patlar, çıkan ortada belirir. Birden çok
 * eşya aynı ekranda tek tek parlar. Dokununca kapanır.
 */
export function reveal(
  scene: Phaser.Scene,
  how: 'chest' | 'fuse',
  items: readonly Item[],
  lvs: readonly number[],
  done: () => void,
): void {
  const { cx, cy, wide } = VIEW;
  const parts: Obj[] = [];
  const put = <T extends Obj>(o: T): T => {
    parts.push(o);
    (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(10);
    return o;
  };
  const best = items.reduce((a, b) => (b.r > a.r ? b : a));
  const { color } = RARE[best.r];
  const shade = put(scene.add.rectangle(cx, cy, 2400, 1240, 0x04050b, 0.6).setInteractive());
  scene.tweens.add({ targets: shade, fillAlpha: 0.9, duration: 160 });
  const one = items.length === 1;
  const Y = cy - (one ? (wide ? 96 : 120) : 0);
  let ready = false;
  shade.on('pointerup', () => {
    if (!ready) return;
    scene.tweens.killTweensOf(parts);
    for (const o of parts) o.destroy();
    done();
  });

  const burst = (): void => {
    play(best.r >= 3 ? 'evo' : 'chest');
    const R = rays(scene, cx, Y, wide ? 420 : 520, color);
    put(R.setAlpha(0));
    scene.tweens.add({ targets: R, alpha: 0.4 + best.r * 0.14, duration: 300 });
    const flash = put(icon(scene, cx, Y, 'light', 1).setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD));
    const k = flash.scale;
    scene.tweens.add({ targets: flash, scale: k * 5, alpha: 0, duration: 420, ease: 'Cubic.out' });
    if (one) card();
    else many();
    scene.time.delayedCall(one ? 450 : 350 + items.length * 90, () => (ready = true));
  };

  /** Tek eşya: büyük karo, altında yazıları */
  const card = (): void => {
    const it = items[0];
    const lv = lvs[slotOf(it)];
    const { ink } = RARE[it.r];
    const S = wide ? 150 : 190;
    const tile = put(gearTile(scene, cx, Y, S, it).setScale(0.2));
    scene.tweens.add({ targets: tile, scale: 1, duration: 420, ease: 'Back.out' });
    const L = linesOf(it, lv);
    let y = Y + S / 2 + 30;
    const line = (o: Phaser.GameObjects.Text, step: number): void => {
      put(o.setAlpha(0));
      scene.tweens.add({ targets: o, alpha: 1, delay: 220, duration: 240 });
      y += step;
    };
    const how = slotOf(it) ? '' : `  ·  ${t(`form.${formOf(it)}`)}`;
    line(text(scene, cx, y, rareName(it.r) + how, 17, ink, { title: true, stroke: 5, max: 480 }), 32);
    line(text(scene, cx, y, t(`gear.${it.id}`), 34, '#ffffff', { title: true, stroke: 7, max: 480 }), 36);
    line(text(scene, cx, y, L.main, 20, CSS.gold, { stroke: 5, max: 480 }), 30);
    line(text(scene, cx, y, L.own, 16.5, CSS.cyan, { stroke: 5, max: wide ? 760 : 500 }), 28);
    for (let i = 0; i < L.more.length; i += 2)
      line(
        text(scene, cx, y, L.more.slice(i, i + 2).join('   ·   '), 15.5, ink, { stroke: 4, max: 500 }),
        25,
      );
  };
  /** Birden çok: karolar sırayla */
  const many = (): void => {
    const cols = Math.min(items.length, wide ? 7 : 4);
    const rows = Math.ceil(items.length / cols);
    const S = Math.min(112, (wide ? 340 : 620) / rows - 26);
    items.forEach((it, i) => {
      const row = Math.min(cols, items.length - Math.floor(i / cols) * cols);
      const x = cx + ((i % cols) - (row - 1) / 2) * (S + 14);
      const y = cy + (Math.floor(i / cols) - (rows - 1) / 2) * (S + 30);
      const c = put(gearTile(scene, x, y, S, it).setScale(0));
      c.add(text(scene, 0, S / 2 + 13, t(`gear.${it.id}`), 13.5, RARE[it.r].ink, { max: S + 8, stroke: 4 }));
      scene.tweens.add({
        targets: c,
        scale: 1,
        delay: 120 + i * 90,
        duration: 300,
        ease: 'Back.out',
        onStart: () => play('coin'),
      });
    });
  };

  if (how === 'chest') {
    const box = put(icon(scene, cx, Y, 'gem_4', 3.2));
    const k = box.scale;
    box.setScale(k * 0.3);
    scene.tweens.add({ targets: box, scale: k, duration: 260, ease: 'Back.out' });
    scene.tweens.add({ targets: box, angle: 5, duration: 55, yoyo: true, repeat: 5, delay: 280 });
    scene.time.delayedCall(700, () => {
      box.setVisible(false);
      burst();
    });
    return;
  }
  // Üç ışık ortada buluşur
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
    const o = put(
      icon(
        scene,
        cx + Math.cos(a) * 190,
        Y + Math.sin(a) * 190,
        one ? gearFrame(best) : 'orb',
        one ? 1.3 : 2,
      ),
    );
    scene.tweens.add({
      targets: o,
      x: cx,
      y: Y,
      scale: o.scale * 0.4,
      duration: 420,
      ease: 'Cubic.in',
      onComplete: () => o.setVisible(false),
    });
  }
  play('rift');
  scene.time.delayedCall(430, burst);
}
