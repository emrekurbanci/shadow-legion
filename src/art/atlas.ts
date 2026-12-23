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

const luma = (c: number): number =>
  (((c >> 16) & 255) * 0.35 + ((c >> 8) & 255) * 0.5 + (c & 255) * 0.15) / 255;

function toShadow(g: Grid): Grid {
  // Açık renkli düşmanın (hortlak, çini) gölgesi de mor kalsın: ortalama parlaklık sınırlanır
  const all = g.flat().filter((c) => c >= 0);
  const mean = all.reduce((a, c) => a + luma(c), 0) / Math.max(1, all.length);
  const k = Math.min(1, 0.4 / mean);
  return g.map((row) =>
    row.map((c) => (c < 0 ? -1 : SHADOW_RAMP[Math.min(4, Math.floor(luma(c) * k * 5.4))])),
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
  const W = 1024;
  const H = 1024;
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

  let seed = 11;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  /** Kırık çizgi boyunca kalınlık t olan pikseller. */
  const zig = (pts: [number, number][], t: number, c: string): void => {
    ctx.fillStyle = c;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
      for (let k = 0; k <= n; k++) {
        const px = Math.round(ax + ((bx - ax) * k) / n);
        const py = Math.round(ay + ((by - ay) * k) / n);
        ctx.fillRect(px - (t >> 1), py - (t >> 1), t, t);
      }
    }
  };

  // Yıldırım: 40x170; alt ucu hedefe değer
  {
    const [bx, by] = alloc(FR.bolt, 40, 170);
    const main: [number, number][] = [];
    for (let k = 0; k <= 12; k++) {
      main.push([bx + 20 + (k === 12 ? 0 : (rnd() - 0.5) * 18), by + 3 + (k * 163) / 12]);
    }
    const fork = (i: number, dir: number): [number, number][] => [
      main[i],
      [main[i][0] + dir * 5, main[i][1] + 9],
      [main[i][0] + dir * 4, main[i][1] + 16],
      [main[i][0] + dir * 9, main[i][1] + 25],
    ];
    const lines = [main, fork(4, 1), fork(7, -1)];
    for (const l of lines) zig(l, 5, 'rgba(63,150,235,1)');
    for (const l of lines) zig(l, 3, '#9beaff');
    zig(main, 1, '#ffffff');
  }

  // Patlama: 48x48, turuncu-beyaz sivri yıldız
  {
    const [bx, by] = alloc(FR.blast, 52, 52);
    const star = (r: number, c: string, phase: number): void => {
      ctx.fillStyle = c;
      for (let j = 0; j < 52; j++)
        for (let i = 0; i < 52; i++) {
          const dx = i + 0.5 - 26;
          const dy = j + 0.5 - 26;
          const a = Math.atan2(dy, dx);
          if (Math.hypot(dx, dy) < r * (0.76 + 0.24 * Math.cos(a * 9 + phase)))
            ctx.fillRect(bx + i, by + j, 1, 1);
        }
    };
    star(25, '#7a3bd1', 0);
    star(21, '#ff7a2e', 0.6);
    star(15, '#ffd966', 0);
    star(9, '#ffffff', 0.6);
  }

  // Elektrik alanı: yarıçapı 48 sanat pikseli olan 3 kare
  for (const name of [FR.aura0, FR.aura1, FR.aura2]) {
    const S = 108;
    const [bx, by] = alloc(name, S, S);
    const c = S / 2;
    for (let j = 0; j < S; j++)
      for (let i = 0; i < S; i++) {
        const d = Math.hypot(i + 0.5 - c, j + 0.5 - c);
        if (d < 48) {
          ctx.fillStyle = `rgba(80,190,255,${d > 40 ? 0.2 : 0.09})`;
          ctx.fillRect(bx + i, by + j, 1, 1);
        }
      }
    const rim: [number, number][] = [];
    for (let k = 0; k <= 34; k++) {
      const a = (k / 34) * Math.PI * 2;
      const r = k === 34 ? 0 : 45 + rnd() * 6;
      rim.push(k === 34 ? rim[0] : [bx + c + Math.cos(a) * r, by + c + Math.sin(a) * r]);
    }
    zig(rim, 2, 'rgba(70,165,240,0.9)');
    zig(rim, 1, '#c9f6ff');
    for (let m = 0; m < 5; m++) {
      let a = rnd() * Math.PI * 2;
      const arc: [number, number][] = [];
      for (let r = 20; r <= 46; r += 6) {
        arc.push([bx + c + Math.cos(a) * r, by + c + Math.sin(a) * r]);
        a += (rnd() - 0.5) * 0.6;
      }
      zig(arc, 1, '#9beaff');
    }
  }

  // Yanan alan: 40x40 (yarıçap 20) közlü daire, üç titreşim karesi
  for (const name of [FR.fire0, FR.fire1, FR.fire2]) {
    const [bx, by] = alloc(name, 40, 40);
    for (let j = 0; j < 40; j++)
      for (let i = 0; i < 40; i++) {
        const d = Math.hypot(i + 0.5 - 20, j + 0.5 - 20);
        if (d > 19) continue;
        const k = rnd();
        if (d > 16 && k < 0.45) continue;
        ctx.fillStyle =
          k < 0.1 ? 'rgba(255,214,90,0.95)' : k < 0.3 ? 'rgba(255,120,40,0.85)' : 'rgba(150,34,16,0.5)';
        ctx.fillRect(bx + i, by + j, 1, 1);
      }
    // Birkaç dil alev
    for (let m = 0; m < 7; m++) {
      const fx = Math.round(20 + (rnd() - 0.5) * 24);
      const fy = Math.round(20 + (rnd() - 0.5) * 22);
      ctx.fillStyle = '#ff8a2a';
      ctx.fillRect(bx + fx - 1, by + fy - 3, 3, 4);
      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(bx + fx, by + fy - 5, 1, 5);
    }
  }

  // Bomba uyarısı: yarıçapı 30 kesik halka + soluk dolgu + ortada çini yıldız
  {
    const [bx, by] = alloc(FR.mark, 64, 64);
    for (let j = 0; j < 64; j++)
      for (let i = 0; i < 64; i++) {
        const dx = i + 0.5 - 32;
        const dy = j + 0.5 - 32;
        const d = Math.hypot(dx, dy);
        const seg = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 16) % 2 === 0;
        const m = Math.max(Math.abs(dx), Math.abs(dy));
        const q = Math.abs(dx) + Math.abs(dy);
        if (d > 30) continue;
        if (d > 27) ctx.fillStyle = seg ? 'rgba(255,255,255,1)' : 'rgba(255,255,255,0.45)';
        else if ((m < 9 && q < 14 && !(m < 7 && q < 10)) || q < 3) ctx.fillStyle = 'rgba(255,255,255,0.8)';
        else ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(bx + i, by + j, 1, 1);
      }
  }

  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
