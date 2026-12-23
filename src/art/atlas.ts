import Phaser from 'phaser';
import { ATLAS, FR, WALK_FRAMES } from './keys';
import { ITEMS, SPRITES, type SpriteDef } from './sprites';

type Grid = (number | -1)[][];

const OUTLINE = 0x120a1a;
/** Gölge askerlerin mor tonları (koyudan açığa). */
const SHADOW_RAMP = [0x24104f, 0x43208f, 0x6a3bd1, 0x9164f2, 0xc9adff];

function parse(rows: string[], pal: Record<string, number>, mirror = false): Grid {
  return rows.map((r) => {
    const half = [...r].map((c) => (c === '.' ? -1 : (pal[c] ?? 0xff00ff)));
    return mirror ? [...half, ...half.slice().reverse()] : half;
  });
}

function toShadow(g: Grid): Grid {
  return g.map((row) =>
    row.map((c) => {
      if (c < 0) return -1;
      const l = (((c >> 16) & 255) * 0.35 + ((c >> 8) & 255) * 0.5 + (c & 255) * 0.15) / 255;
      return SHADOW_RAMP[Math.min(4, Math.floor(l * 5.4))];
    }),
  );
}

const at = (g: Grid, x: number, y: number): number => g[y]?.[x] ?? -1;

/** 2 px pay bırakarak dış çizgisiyle birlikte çizer. */
function paint(
  ctx: CanvasRenderingContext2D,
  g: Grid,
  ox: number,
  oy: number,
  outline: number,
  glow: number | null,
): void {
  const h = g.length;
  const w = Math.max(...g.map((r) => r.length));
  const css = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
  const near = (x: number, y: number, d: number): boolean => {
    for (let j = -d; j <= d; j++)
      for (let i = -d; i <= d; i++)
        if (Math.abs(i) + Math.abs(j) <= d && at(g, x + i, y + j) >= 0) return true;
    return false;
  };
  for (let y = -2; y < h + 2; y++) {
    for (let x = -2; x < w + 2; x++) {
      const c = at(g, x, y);
      if (c >= 0) ctx.fillStyle = css(c);
      else if (near(x, y, 1)) ctx.fillStyle = css(outline);
      else if (glow !== null && near(x, y, 2)) ctx.fillStyle = css(glow, 0.35);
      else continue;
      ctx.fillRect(ox + x + 2, oy + y + 2, 1, 1);
    }
  }
}

function framesOf(def: SpriteDef): Grid[] {
  if (def.frames) return def.frames.map((f) => parse(f, def.pal, def.mirror));
  const out: Grid[] = [];
  for (let i = 0; i < WALK_FRAMES; i++) {
    out.push(parse([...def.body, ...(def.legs?.[i] ?? [])], def.pal, def.mirror));
  }
  return out;
}

/** Tüm oyun dünyası sprite'ları TEK dokuda: 300+ karakter tek çizim çağrısında birleşir. */
export function generateAtlas(scene: Phaser.Scene): void {
  const W = 512;
  const H = 512;
  const tex = scene.textures.createCanvas(ATLAS, W, H);
  if (!tex) return;
  const ctx = tex.getContext();
  let cx = 1;
  let cy = 1;
  let rowH = 0;
  const alloc = (name: string, w: number, h: number): [number, number] => {
    if (cx + w + 1 > W) {
      cx = 1;
      cy += rowH + 1;
      rowH = 0;
    }
    if (cy + h > H) throw new Error('Atlas doldu');
    const p: [number, number] = [cx, cy];
    tex.add(name, 0, cx, cy, w, h);
    cx += w + 1;
    rowH = Math.max(rowH, h);
    return p;
  };
  const put = (name: string, g: Grid, outline: number, glow: number | null): void => {
    const w = Math.max(...g.map((r) => r.length)) + 4;
    const [x, y] = alloc(name, w, g.length + 4);
    paint(ctx, g, x, y, outline, glow);
  };

  for (const [id, def] of Object.entries(SPRITES) as [string, SpriteDef][]) {
    framesOf(def).forEach((g, i) => {
      put(`${id}_${i}`, g, OUTLINE, null);
      if (id !== 'hero') put(`s_${id}_${i}`, toShadow(g), 0x150833, 0xa77bff);
    });
  }
  for (const [id, it] of Object.entries(ITEMS)) put(id, parse(it.rows, it.pal), it.outline ?? OUTLINE, null);

  // Efektler (beyaz; tint ile renklenir)
  ctx.fillStyle = '#fff';
  let [x, y] = alloc(FR.spark, 2, 2);
  ctx.fillRect(x, y, 2, 2);
  [x, y] = alloc(FR.px, 4, 4);
  ctx.fillRect(x, y, 4, 4);
  const disc = (name: string, r: number, inner: number): void => {
    const s = r * 2;
    const [dx, dy] = alloc(name, s, s);
    for (let j = 0; j < s; j++)
      for (let i = 0; i < s; i++) {
        const d = Math.hypot(i + 0.5 - r, j + 0.5 - r);
        if (d <= r && d >= inner) ctx.fillRect(dx + i, dy + j, 1, 1);
      }
  };
  disc(FR.puff, 7, 0);
  disc(FR.ring, 32, 29.5);

  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
