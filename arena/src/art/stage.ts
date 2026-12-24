import { flame } from './fiends';
import { blob, draw, glow, line, oval, poly, TAU, type Ctx, type Pt } from './pen';

/** Gotik arena parçaları. Hepsi dünya biriminde çizilir (doku 2 kat büyük üretilir). */

export type Rnd = () => number;
export function seeded(seed: number): Rnd {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Basit rün işaretleri: 0..1 karede çizgiler. */
const RUNES: Pt[][][] = [
  [
    [
      [0.3, 1],
      [0.3, 0],
      [0.8, 0.3],
      [0.3, 0.6],
    ],
  ],
  [
    [
      [0.2, 1],
      [0.5, 0],
      [0.8, 1],
    ],
    [
      [0.35, 0.6],
      [0.65, 0.6],
    ],
  ],
  [
    [
      [0.5, 1],
      [0.5, 0],
    ],
    [
      [0.15, 0.35],
      [0.5, 0.05],
      [0.85, 0.35],
    ],
  ],
  [
    [
      [0.25, 0],
      [0.25, 1],
    ],
    [
      [0.75, 0],
      [0.75, 1],
    ],
    [
      [0.25, 0.3],
      [0.75, 0.7],
    ],
  ],
  [
    [
      [0.3, 0],
      [0.7, 0.35],
      [0.3, 0.65],
      [0.7, 1],
    ],
  ],
  [
    [
      [0.5, 0],
      [0.85, 0.5],
      [0.5, 1],
      [0.15, 0.5],
      [0.5, 0],
    ],
  ],
  [
    [
      [0.25, 1],
      [0.25, 0],
      [0.75, 0.35],
    ],
    [
      [0.25, 0.35],
      [0.75, 0.7],
    ],
  ],
  [
    [
      [0.2, 0],
      [0.8, 1],
    ],
    [
      [0.8, 0],
      [0.2, 1],
    ],
  ],
];

export function rune(ctx: Ctx, i: number, x: number, y: number, s: number, w: number, color: string): void {
  for (const l of RUNES[i % RUNES.length])
    line(
      ctx,
      l.map(([a, b]) => [x + (a - 0.5) * s * 0.7, y + (b - 0.5) * s] as Pt),
      w,
      color,
    );
}

/** Dikişsiz döşeme: 512 birim. Düzensiz levhalar, çatlaklar, tek tük oyulmuş rün. */
export const FLOOR = 512;
export function floor(ctx: Ctx): void {
  const N = FLOOR;
  const rnd = seeded(91);
  ctx.fillStyle = '#0a0c17';
  ctx.fillRect(0, 0, N, N);
  const TONES = ['#1d2138', '#20243d', '#1a1e33', '#232846', '#1b1f36'];
  const rows = [70, 58, 66, 54, 72, 62, 66, 64];
  let y = 0;
  rows.forEach((h, ri) => {
    const ws: number[] = [];
    let left = N;
    while (left > 150) {
      const w = 66 + rnd() * 62;
      ws.push(w);
      left -= w;
    }
    ws.push(left);
    let x = ri % 2 ? 34 : 0;
    for (const w of ws) {
      const tone = TONES[Math.floor(rnd() * TONES.length)];
      const j = (): number => (rnd() - 0.5) * 3;
      const p: Pt[] = [
        [x + 2 + j(), y + 2 + j()],
        [x + w - 2 + j(), y + 2 + j()],
        [x + w - 2 + j(), y + h - 2 + j()],
        [x + 2 + j(), y + h - 2 + j()],
      ];
      const cracks: Pt[][] = [];
      if (rnd() < 0.34) {
        let cx = x + w * (0.2 + rnd() * 0.6);
        const c: Pt[] = [];
        for (let k = 0; k <= 5; k++) {
          c.push([cx, y + 3 + ((h - 6) * k) / 5]);
          cx += (rnd() - 0.5) * 20;
        }
        cracks.push(c);
        if (rnd() < 0.6) cracks.push([c[2], [c[2][0] + 12 + rnd() * 10, c[2][1] + 7]]);
      }
      const hasRune = rnd() < 0.1;
      const ri2 = Math.floor(rnd() * RUNES.length);
      const specks = Array.from({ length: 9 }, () => [rnd(), rnd(), rnd()]);
      // Kenarı aşan levha iki kez çizilir: doku yatayda dikişsiz
      for (const ox of x + w > N ? [0, -N] : [0]) {
        ctx.save();
        ctx.translate(ox, 0);
        const path = poly(p);
        ctx.fillStyle = tone;
        ctx.fill(path);
        ctx.save();
        ctx.clip(path);
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, 'rgba(120,135,190,0.13)');
        g.addColorStop(0.4, 'rgba(120,135,190,0)');
        g.addColorStop(1, 'rgba(0,0,8,0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        for (const [a, b, c] of specks) {
          ctx.fillStyle = c < 0.5 ? 'rgba(150,165,215,0.1)' : 'rgba(0,0,8,0.26)';
          ctx.fill(oval(x + a * w, y + b * h, 1.5 + c * 5, 1 + c * 2.4));
        }
        line(
          ctx,
          [p[3], p[0], p[1]].map(([a, b]) => [a + 1, b + 1] as Pt),
          1.6,
          'rgba(128,145,205,0.3)',
        );
        line(
          ctx,
          [p[1], p[2], p[3]].map(([a, b]) => [a - 1, b - 1] as Pt),
          2,
          'rgba(2,3,12,0.5)',
        );
        for (const c of cracks) {
          line(ctx, c, 2.2, '#080a14');
          line(
            ctx,
            c.map(([a, b]) => [a + 1.4, b + 0.8] as Pt),
            0.8,
            'rgba(140,155,210,0.3)',
          );
        }
        if (hasRune) {
          rune(ctx, ri2, x + w / 2 + 0.8, y + h / 2 + 1, h * 0.5, 2.6, '#070914');
          rune(ctx, ri2, x + w / 2, y + h / 2, h * 0.5, 1.3, 'rgba(64,190,226,0.5)');
        }
        ctx.restore();
        ctx.restore();
      }
      x += w;
    }
    y += h;
  });
}

/** Ortadaki kadim rün çemberi. `R` dış yarıçap. */
export const SIGIL_R = 176;
export function sigil(ctx: Ctx, bright: boolean): void {
  const R = SIGIL_R;
  const c = bright ? '#8ef4ff' : '#1d4a63';
  const w = bright ? 1.7 : 3.4;
  ctx.save();
  if (bright) {
    ctx.shadowColor = '#14c4ff';
    ctx.shadowBlur = 13;
  }
  const circle = (r: number, lw: number): void => {
    ctx.strokeStyle = c;
    ctx.lineWidth = lw;
    ctx.stroke(oval(0, 0, r));
  };
  circle(R, w * 1.5);
  circle(R - 8, w * 0.7);
  circle(R - 40, w);
  circle(R - 46, w * 0.6);
  circle(62, w);
  circle(26, w * 1.2);
  // Sekiz kollu yıldız: iki kare
  for (const o of [0, Math.PI / 4]) {
    const p: Pt[] = [];
    for (let i = 0; i <= 4; i++)
      p.push([Math.cos(o + (i * TAU) / 4) * (R - 46), Math.sin(o + (i * TAU) / 4) * (R - 46)]);
    line(ctx, p, w, c);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + TAU / 16;
    line(
      ctx,
      [
        [Math.cos(a) * 26, Math.sin(a) * 26],
        [Math.cos(a) * 62, Math.sin(a) * 62],
      ],
      w * 0.8,
      c,
    );
  }
  for (let i = 0; i < 20; i++) {
    const a = (i * TAU) / 20;
    ctx.save();
    ctx.rotate(a);
    ctx.translate(0, -(R - 24));
    rune(ctx, (i * 5 + 3) % 8, 0, 0, 19, w * 1.05, c);
    ctx.restore();
  }
  // Ortada göz biçimli mühür
  line(
    ctx,
    [
      [-17, 0],
      [0, -11],
      [17, 0],
      [0, 11],
      [-17, 0],
    ],
    w * 1.2,
    c,
  );
  circle(5, w * 1.3);
  ctx.restore();
}

const STONE = ['#262b44', '#22273e', '#2b3150', '#1f2338'];

/** Taş bloklarla duvar yüzeyi. */
function blocks(ctx: Ctx, x0: number, y0: number, w: number, h: number, bh: number, rnd: Rnd): void {
  ctx.fillStyle = '#0b0d18';
  ctx.fillRect(x0, y0, w, h);
  for (let r = 0, y = y0; y < y0 + h; r++, y += bh) {
    let x = x0 - (r % 2 ? 16 : 0);
    while (x < x0 + w) {
      const bw = 32;
      ctx.fillStyle = STONE[Math.floor(rnd() * STONE.length)];
      ctx.fillRect(x + 1, y + 1, bw - 2, bh - 2);
      ctx.fillStyle = 'rgba(140,155,215,0.2)';
      ctx.fillRect(x + 1, y + 1, bw - 2, 1.4);
      ctx.fillStyle = 'rgba(0,0,8,0.4)';
      ctx.fillRect(x + 1, y + bh - 3, bw - 2, 2);
      x += bw;
    }
  }
}

function archPath(cx: number, base: number, w: number, h: number): Path2D {
  const p = new Path2D();
  const top = base - h;
  p.moveTo(cx - w / 2, base);
  p.lineTo(cx - w / 2, top + w * 0.62);
  // Sivri gotik kemer
  p.quadraticCurveTo(cx - w / 2, top + w * 0.16, cx, top);
  p.quadraticCurveTo(cx + w / 2, top + w * 0.16, cx + w / 2, top + w * 0.62);
  p.lineTo(cx + w / 2, base);
  p.closePath();
  return p;
}

/** Kafes arkasında kıpırdamadan izleyen gözler. */
function watchers(ctx: Ctx, x0: number, y0: number, w: number, h: number, n: number, rnd: Rnd): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + (w * (i + 0.5)) / n + (rnd() - 0.5) * 7;
    const y = y0 + rnd() * h;
    ctx.fillStyle = '#0b0913';
    ctx.fill(oval(x, y + 4, 9, 11));
    ctx.fill(
      poly([
        [x - 8, y - 2],
        [x - 10, y - 13],
        [x - 2, y - 6],
      ]),
    );
    ctx.fill(
      poly([
        [x + 8, y - 2],
        [x + 10, y - 13],
        [x + 2, y - 6],
      ]),
    );
    const c = rnd() < 0.75 ? ['#ffb08a', '#ff2a1a'] : ['#ffe9a0', '#ff8a1a'];
    glow(ctx, oval(x - 3, y + 1, 1.5, 1.1), c[0], c[1], 5);
    glow(ctx, oval(x + 3, y + 1, 1.5, 1.1), c[0], c[1], 5);
  }
}

/** Üst duvar parçası: 320x230, yatayda dikişsiz. Alt kenarı arenanın içine değer. */
export const WALL = { w: 320, h: 230, side: 120, bottom: 110 } as const;
export function wallTop(ctx: Ctx): void {
  const rnd = seeded(7);
  const { w, h } = WALL;
  // Tribün: karanlıkta sıra sıra seyirci
  const g = ctx.createLinearGradient(0, 0, 0, 92);
  g.addColorStop(0, '#05060c');
  g.addColorStop(1, '#10121f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, 92);
  for (let r = 0; r < 3; r++) {
    const y = 26 + r * 22;
    ctx.fillStyle = `rgba(34,39,62,${0.35 + r * 0.22})`;
    ctx.fillRect(0, y + 12, w, 5);
    for (let i = 0; i < 13; i++) {
      const x = ((i + 0.5) * w) / 13 + (rnd() - 0.5) * 9;
      const hh = 12 + rnd() * 5;
      ctx.fillStyle = `rgba(9,9,18,${0.8 + r * 0.06})`;
      ctx.fill(oval(x, y + 6, 8, hh * 0.8));
      if (rnd() < 0.62) {
        const e = `rgba(255,${70 + rnd() * 90},60,${0.35 + r * 0.25})`;
        ctx.fillStyle = e;
        ctx.fillRect(x - 3.4, y + 1, 2.2, 1.6);
        ctx.fillRect(x + 1.4, y + 1, 2.2, 1.6);
      }
    }
  }
  // Korkuluk
  blocks(ctx, 0, 88, w, 20, 20, rnd);
  ctx.fillStyle = 'rgba(150,168,230,0.3)';
  ctx.fillRect(0, 87, w, 2);
  ctx.fillStyle = 'rgba(0,0,8,0.6)';
  ctx.fillRect(0, 107, w, 4);
  // Duvar yüzü
  blocks(ctx, 0, 110, w, h - 110, 24, rnd);
  // İki kafesli kemer
  for (const cx of [80, 240]) {
    ctx.fillStyle = '#0a0c16';
    ctx.fill(archPath(cx, h - 26, 96, 92));
    ctx.fillStyle = '#343b5c';
    ctx.fill(archPath(cx, h - 26, 90, 88));
    ctx.save();
    const inner = archPath(cx, h - 26, 76, 80);
    ctx.fillStyle = '#04040a';
    ctx.fill(inner);
    ctx.clip(inner);
    const rg = ctx.createRadialGradient(cx, h - 30, 4, cx, h - 40, 60);
    rg.addColorStop(0, 'rgba(120,20,24,0.5)');
    rg.addColorStop(1, 'rgba(60,6,14,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(cx - 50, h - 120, 100, 100);
    watchers(ctx, cx - 36, h - 64, 72, 14, 3, rnd);
    for (let i = -3; i <= 3; i++) {
      line(
        ctx,
        [
          [cx + i * 11.5, h - 110],
          [cx + i * 11.5, h - 20],
        ],
        4.4,
        '#05060c',
      );
      line(
        ctx,
        [
          [cx + i * 11.5 - 0.7, h - 110],
          [cx + i * 11.5 - 0.7, h - 20],
        ],
        1.8,
        '#525b80',
      );
    }
    for (const yy of [h - 82, h - 50]) {
      line(
        ctx,
        [
          [cx - 40, yy],
          [cx + 40, yy],
        ],
        4.4,
        '#05060c',
      );
      line(
        ctx,
        [
          [cx - 40, yy - 0.7],
          [cx + 40, yy - 0.7],
        ],
        1.8,
        '#525b80',
      );
    }
    ctx.restore();
  }
  // Payanda sütunlar (0/320 ve 160)
  for (const cx of [0, 160, 320]) {
    ctx.fillStyle = '#080a13';
    ctx.fillRect(cx - 21, 78, 42, h - 78);
    ctx.fillStyle = '#2d3353';
    ctx.fillRect(cx - 18, 82, 36, h - 84);
    ctx.fillStyle = '#3d4570';
    ctx.fillRect(cx - 18, 82, 10, h - 84);
    ctx.fillStyle = '#191d31';
    ctx.fillRect(cx + 9, 82, 9, h - 84);
    for (const [yy, hh, ww] of [
      [74, 12, 48],
      [104, 7, 42],
      [h - 24, 24, 50],
    ]) {
      ctx.fillStyle = '#080a13';
      ctx.fillRect(cx - ww / 2 - 2, yy - 2, ww + 4, hh + 4);
      ctx.fillStyle = '#39416a';
      ctx.fillRect(cx - ww / 2, yy, ww, hh);
      ctx.fillStyle = 'rgba(170,186,240,0.4)';
      ctx.fillRect(cx - ww / 2, yy, ww, 2);
    }
    // Flama
    const f = poly([
      [cx - 11, 116],
      [cx + 11, 116],
      [cx + 11, 166],
      [cx, 178],
      [cx - 11, 166],
    ]);
    ctx.fillStyle = '#05060c';
    ctx.fill(
      poly([
        [cx - 13, 114],
        [cx + 13, 114],
        [cx + 13, 167],
        [cx, 181],
        [cx - 13, 167],
      ]),
    );
    ctx.fillStyle = '#6d1022';
    ctx.fill(f);
    ctx.fillStyle = '#8f1a2c';
    ctx.fillRect(cx - 11, 116, 8, 50);
    line(
      ctx,
      [
        [cx - 11, 118],
        [cx + 11, 118],
      ],
      2,
      '#e9b64f',
    );
    // Boynuzlu alev arması
    ctx.fillStyle = '#f0c76a';
    ctx.fill(
      blob(
        [
          [cx, 128],
          [cx + 5, 142],
          [cx, 154],
          [cx - 5, 142],
        ],
        0.7,
      ),
    );
    ctx.fillStyle = '#6d1022';
    ctx.fill(
      blob(
        [
          [cx, 137],
          [cx + 2.2, 144],
          [cx, 150],
          [cx - 2.2, 144],
        ],
        0.7,
      ),
    );
    line(
      ctx,
      [
        [cx - 8, 131],
        [cx - 7, 139],
        [cx - 3.6, 143],
      ],
      1.6,
      '#f0c76a',
    );
    line(
      ctx,
      [
        [cx + 8, 131],
        [cx + 7, 139],
        [cx + 3.6, 143],
      ],
      1.6,
      '#f0c76a',
    );
  }
  // Sarkan zincirler
  for (const [a, b] of [
    [20, 140],
    [180, 300],
  ]) {
    for (let i = 0; i <= 14; i++) {
      const k = i / 14;
      const x = a + (b - a) * k;
      const y = 104 + Math.sin(k * Math.PI) * 26;
      ctx.strokeStyle = '#05060c';
      ctx.lineWidth = 3.6;
      ctx.stroke(oval(x, y, i % 2 ? 1.4 : 3.4, 3.2));
      ctx.strokeStyle = '#5f688e';
      ctx.lineWidth = 1.5;
      ctx.stroke(oval(x, y, i % 2 ? 1.4 : 3.4, 3.2));
    }
  }
  // Dip gölgesi
  const s = ctx.createLinearGradient(0, h - 34, 0, h);
  s.addColorStop(0, 'rgba(0,0,8,0)');
  s.addColorStop(1, 'rgba(0,0,8,0.55)');
  ctx.fillStyle = s;
  ctx.fillRect(0, h - 34, w, 34);
}

/** Yan duvar: 120x320, dikeyde dikişsiz; sağ kenarı arenaya bakar (sağ duvar için aynalanır). */
export function wallSide(ctx: Ctx): void {
  const rnd = seeded(23);
  const W = WALL.side;
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#04050a');
  g.addColorStop(0.5, '#0d0f1b');
  g.addColorStop(1, '#171a2b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 320);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 13; i++) {
      const x = 22 + r * 26 + (rnd() - 0.5) * 6;
      const y = ((i + 0.5) * 320) / 13;
      ctx.fillStyle = '#08080f';
      ctx.fill(oval(x, y, 8, 9));
      if (rnd() < 0.6) {
        ctx.fillStyle = `rgba(255,${70 + rnd() * 90},60,${0.3 + r * 0.25})`;
        ctx.fillRect(x + 1, y - 2, 2, 1.6);
        ctx.fillRect(x + 5, y - 2, 2, 1.6);
      }
    }
  // Duvarın üstü: iki sıra taş
  for (let y = 0; y < 320; y += 32) {
    for (const [x, w] of [
      [70, 20],
      [91, 27],
    ]) {
      const o = x === 91 ? 16 : 0;
      for (const yy of [y + o, ...(y + o + 32 > 320 ? [y + o - 320] : [])]) {
        ctx.fillStyle = STONE[Math.floor(rnd() * STONE.length)];
        ctx.fillRect(x + 1, yy + 1, w - 2, 30);
        ctx.fillStyle = 'rgba(150,168,230,0.18)';
        ctx.fillRect(x + 1, yy + 1, w - 2, 1.5);
        ctx.fillStyle = 'rgba(0,0,8,0.45)';
        ctx.fillRect(x + 1, yy + 28, w - 2, 3);
      }
    }
  }
  ctx.fillStyle = 'rgba(160,178,240,0.25)';
  ctx.fillRect(W - 2, 0, 2, 320);
  // Demir dikenler
  for (let y = 16; y < 320; y += 40)
    draw(
      ctx,
      [
        {
          path: poly([
            [W - 8, y - 5],
            [W + 9, y],
            [W - 8, y + 5],
          ]),
          base: '#4b536f',
          shade: '#1d2032',
          light: '#8d96b4',
        },
      ],
      1.6,
    );
}

/** Alt duvar: 320x110, üst kenarı arenaya değer; kameraya yakın olduğu için oyuncunun önündedir. */
export function wallBottom(ctx: Ctx): void {
  const rnd = seeded(41);
  const { w, bottom: h } = WALL;
  blocks(ctx, 0, 10, w, 40, 20, rnd);
  ctx.fillStyle = 'rgba(160,178,240,0.35)';
  ctx.fillRect(0, 10, w, 2);
  // Mazgallar
  for (let x = 0; x < w; x += 40) {
    ctx.fillStyle = '#070912';
    ctx.fillRect(x + 3, -1, 26, 14);
    ctx.fillStyle = '#343b5e';
    ctx.fillRect(x + 5, 1, 22, 12);
    ctx.fillStyle = 'rgba(170,186,240,0.45)';
    ctx.fillRect(x + 5, 1, 22, 2);
  }
  const g = ctx.createLinearGradient(0, 46, 0, h);
  g.addColorStop(0, '#0d0f1a');
  g.addColorStop(1, '#030409');
  ctx.fillStyle = g;
  ctx.fillRect(0, 48, w, h - 48);
  for (let i = 0; i < 13; i++) {
    const x = ((i + 0.5) * w) / 13 + (rnd() - 0.5) * 8;
    ctx.fillStyle = '#05050b';
    ctx.fill(oval(x, 66, 9, 13));
  }
}

/** Sürünün çıktığı kapı: 150x176; alt kenarı arenanın sınırında. */
export const GATE = { w: 150, h: 176 } as const;
export function gate(ctx: Ctx): void {
  const { w, h } = GATE;
  const cx = w / 2;
  ctx.fillStyle = '#070912';
  ctx.fill(archPath(cx, h, 142, 168));
  ctx.fillStyle = '#3a4166';
  ctx.fill(archPath(cx, h, 136, 164));
  ctx.fillStyle = '#232843';
  ctx.fill(archPath(cx, h, 118, 152));
  // Kemer taşları
  for (let i = -4; i <= 4; i++) {
    const a = -Math.PI / 2 + i * 0.3;
    line(
      ctx,
      [
        [cx + Math.cos(a) * 58, h - 96 + Math.sin(a) * 52],
        [cx + Math.cos(a) * 69, h - 96 + Math.sin(a) * 66],
      ],
      2,
      '#0a0c16',
    );
  }
  const inner = archPath(cx, h, 100, 138);
  ctx.save();
  ctx.fillStyle = '#030308';
  ctx.fill(inner);
  ctx.clip(inner);
  const g = ctx.createRadialGradient(cx, h + 6, 6, cx, h - 10, 118);
  g.addColorStop(0, 'rgba(255,70,34,0.75)');
  g.addColorStop(0.45, 'rgba(150,14,26,0.45)');
  g.addColorStop(1, 'rgba(40,0,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Yukarı kaldırılmış demir kapı
  for (let i = -4; i <= 4; i++) {
    const x = cx + i * 12;
    line(
      ctx,
      [
        [x, 30],
        [x, h - 88],
      ],
      5,
      '#05060c',
    );
    line(
      ctx,
      [
        [x - 0.8, 30],
        [x - 0.8, h - 90],
      ],
      2,
      '#5b648a',
    );
    draw(
      ctx,
      [
        {
          path: poly([
            [x - 4, h - 90],
            [x + 4, h - 90],
            [x, h - 76],
          ]),
          base: '#5b648a',
          shade: '#262b40',
        },
      ],
      1.4,
    );
  }
  for (const yy of [h - 104, h - 128]) {
    line(
      ctx,
      [
        [cx - 52, yy],
        [cx + 52, yy],
      ],
      5,
      '#05060c',
    );
    line(
      ctx,
      [
        [cx - 52, yy - 0.8],
        [cx + 52, yy - 0.8],
      ],
      2,
      '#5b648a',
    );
  }
  ctx.restore();
  // Kilit taşında kafatası
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [cx - 10, 22],
            [cx - 9, 10],
            [cx, 5],
            [cx + 9, 10],
            [cx + 10, 22],
            [cx + 5, 26],
            [cx + 4, 32],
            [cx - 4, 32],
            [cx - 5, 26],
          ],
          0.8,
        ),
        base: '#ead9b6',
        shade: '#8f7452',
        light: '#fffbe8',
      },
    ],
    2,
  );
  glow(ctx, oval(cx - 4, 18, 2.6), '#ffcf8a', '#ff2a10', 6);
  glow(ctx, oval(cx + 4, 18, 2.6), '#ffcf8a', '#ff2a10', 6);
}

/** Yan duvardaki geçit (130x132): sağ kenarı arenaya açılır. */
export function hole(ctx: Ctx): void {
  const mouth = (o: number): Path2D => {
    const p = new Path2D();
    p.moveTo(130, 10 + o);
    p.lineTo(62, 10 + o);
    p.quadraticCurveTo(18 + o, 14 + o, 18 + o, 66);
    p.quadraticCurveTo(18 + o, 118 - o, 62, 122 - o);
    p.lineTo(130, 122 - o);
    p.closePath();
    return p;
  };
  ctx.fillStyle = '#070912';
  ctx.fill(mouth(-10));
  ctx.fillStyle = '#3a4166';
  ctx.fill(mouth(-7));
  ctx.fillStyle = '#232843';
  ctx.fill(mouth(1));
  // Kemer taşları
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 8;
    line(
      ctx,
      [
        [66 + Math.cos(a) * 45, 66 + Math.sin(a) * 52],
        [66 + Math.cos(a) * 55, 66 + Math.sin(a) * 63],
      ],
      2,
      '#0a0c16',
    );
  }
  for (const y of [6, 126])
    for (const x of [84, 106])
      line(
        ctx,
        [
          [x, y - 4],
          [x, y + 4],
        ],
        2,
        '#0a0c16',
      );
  ctx.save();
  const m = mouth(8);
  ctx.fillStyle = '#030308';
  ctx.fill(m);
  ctx.clip(m);
  const g = ctx.createRadialGradient(140, 66, 6, 128, 66, 108);
  g.addColorStop(0, 'rgba(255,84,40,0.8)');
  g.addColorStop(0.42, 'rgba(150,14,26,0.45)');
  g.addColorStop(1, 'rgba(40,0,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 130, 132);
  // Açılmış parmaklığın dişleri
  for (let y = 24; y <= 108; y += 14) {
    line(
      ctx,
      [
        [24, y],
        [52, y],
      ],
      5,
      '#05060c',
    );
    line(
      ctx,
      [
        [24, y - 0.8],
        [50, y - 0.8],
      ],
      2,
      '#5b648a',
    );
    draw(
      ctx,
      [
        {
          path: poly([
            [50, y - 4],
            [50, y + 4],
            [62, y],
          ]),
          base: '#5b648a',
          shade: '#262b40',
        },
      ],
      1.4,
    );
  }
  ctx.restore();
}

/** Meşale ayağı (alevsiz). (0,0) yere değdiği nokta, kase üstü y=-34. */
export function brazier(ctx: Ctx, broken: boolean): void {
  const IRON = { base: '#4a5170', shade: '#1b1e30', light: '#8f99bb' };
  if (broken) {
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [-13, -3],
              [-15, -11],
              [-4, -8],
              [2, -13],
              [13, -9],
              [12, -2],
              [0, 1],
            ],
            0.5,
          ),
          ...IRON,
        },
      ],
      2,
    );
    ctx.fillStyle = '#1a0f12';
    ctx.fill(oval(1, -7, 7, 2.4));
    return;
  }
  draw(
    ctx,
    [
      {
        path: poly([
          [-2.4, -26],
          [2.4, -26],
          [2, -2],
          [-2, -2],
        ]),
        ...IRON,
      },
      {
        path: poly([
          [-3, -10],
          [-12, 1],
          [-8.6, 1],
          [-1, -6],
        ]),
        ...IRON,
      },
      {
        path: poly([
          [3, -10],
          [12, 1],
          [8.6, 1],
          [1, -6],
        ]),
        ...IRON,
      },
      {
        path: blob(
          [
            [-14, -36],
            [14, -36],
            [9, -25],
            [0, -22],
            [-9, -25],
          ],
          0.7,
        ),
        ...IRON,
      },
    ],
    2.1,
  );
  ctx.fillStyle = '#2a0f0a';
  ctx.fill(oval(0, -36, 12, 3.4));
  glow(ctx, oval(0, -36, 9, 2.2), '#ffb45a', '#ff5a1a', 8);
  line(
    ctx,
    [
      [-13, -33],
      [13, -33],
    ],
    1.6,
    '#e9b64f',
  );
}

export function torchFlame(ctx: Ctx, t: number): void {
  flame(ctx, 0, 0, 11, t);
  for (let i = 0; i < 3; i++) {
    const k = (t + i / 3) % 1;
    glow(ctx, oval(Math.sin((k + i) * 9) * 7, -18 - k * 22, 1.5 * (1 - k)), '#ffe08a', '#ff6a1a', 4);
  }
}

/** Yerdeki süsler: kemik, kırık kılıç, zincir, moloz. */
export const DECALS = 5;
export function decal(ctx: Ctx, i: number): void {
  if (i === 0) {
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [-9, 2],
              [-9, -7],
              [0, -12],
              [9, -7],
              [9, 2],
              [4, 4],
              [3, 9],
              [-4, 9],
              [-5, 4],
            ],
            0.85,
          ),
          base: '#b3a68c',
          shade: '#5a4d40',
          light: '#dcd0b4',
        },
      ],
      1.8,
    );
    ctx.fillStyle = '#14101a';
    ctx.fill(oval(-3.6, -2, 2.4, 2.8));
    ctx.fill(oval(3.8, -2, 2.4, 2.8));
    for (const [x, y, r] of [
      [-20, 6, 0.4],
      [18, 9, -0.7],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r);
      draw(
        ctx,
        [
          {
            path: blob(
              [
                [-10, -3],
                [-7, -1.2],
                [7, -1.2],
                [10, -3],
                [11, 0],
                [10, 3],
                [7, 1.2],
                [-7, 1.2],
                [-10, 3],
                [-11, 0],
              ],
              0.7,
            ),
            base: '#a3967e',
            shade: '#5a4d40',
          },
        ],
        1.5,
      );
      ctx.restore();
    }
  } else if (i === 1) {
    ctx.save();
    ctx.rotate(-0.5);
    draw(
      ctx,
      [
        {
          path: poly([
            [-6, -3],
            [22, -2.6],
            [26, 1],
            [20, 1.4],
            [23, 3],
            [-6, 3],
          ]),
          base: '#6d7899',
          shade: '#2d3350',
          light: '#a4b0d2',
        },
        {
          path: poly([
            [-9, -9],
            [-5, -9],
            [-5, 9],
            [-9, 9],
          ]),
          base: '#8a6a34',
          shade: '#493412',
        },
        {
          path: poly([
            [-20, -1.8],
            [-9, -1.8],
            [-9, 1.8],
            [-20, 1.8],
          ]),
          base: '#50342a',
          shade: '#251510',
        },
      ],
      1.6,
    );
    ctx.restore();
  } else if (i === 2) {
    for (let k = 0; k < 9; k++) {
      const x = -30 + k * 7.4;
      const y = Math.sin(k * 0.9) * 7;
      for (const [w, c] of [
        [4.4, '#05060c'],
        [2, '#5a6286'],
      ] as [number, string][]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.stroke(oval(x, y, 4.6, k % 2 ? 1.6 : 3.2, Math.cos(k * 0.9) * 0.7));
      }
    }
  } else if (i === 3) {
    for (const [x, y, s] of [
      [0, 0, 11],
      [-15, 5, 7],
      [13, 6, 8],
      [4, -9, 6],
      [-6, 10, 5],
    ])
      draw(
        ctx,
        [
          {
            path: blob(
              [
                [x - s, y + s * 0.4],
                [x - s * 0.7, y - s * 0.6],
                [x + s * 0.2, y - s * 0.8],
                [x + s, y - s * 0.1],
                [x + s * 0.6, y + s * 0.7],
              ],
              0.3,
            ),
            base: '#2d3352',
            shade: '#121527',
            light: '#454d78',
          },
        ],
        1.5,
      );
  } else {
    // Yanık izi
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
    g.addColorStop(0, 'rgba(2,2,8,0.75)');
    g.addColorStop(0.6, 'rgba(2,2,8,0.4)');
    g.addColorStop(1, 'rgba(2,2,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-40, -40, 80, 80);
  }
}
