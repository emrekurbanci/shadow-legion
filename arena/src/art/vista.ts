import { blob, glow, line, oval, poly, TAU, type Ctx, type Pt } from './pen';
import { taper } from './portrait';
import { seeded } from './stage';

/** Ara sahne arka planları: kan ayı, gotik şehir, dev arena. `night` ve final için `dawn`. */
export type Hour = 'night' | 'dawn';

interface Mood {
  sky: [number, string][];
  /** Uzaktan yakına siluet renkleri: [üst, alt] */
  far: [string, string];
  near: [string, string];
  win: string;
  halo: string;
  rim: string;
}
const MOOD: Record<Hour, Mood> = {
  night: {
    sky: [
      [0, '#05030e'],
      [0.3, '#170620'],
      [0.58, '#4a0b22'],
      [0.8, '#9a2320'],
      [1, '#d5582a'],
    ],
    far: ['#4b1230', '#8c2a2c'],
    near: ['#0b0514', '#230a1c'],
    win: '#ffb04a',
    halo: '#ff5a1a',
    rim: 'rgba(255,120,80,0.7)',
  },
  dawn: {
    sky: [
      [0, '#26366e'],
      [0.28, '#6a5a9c'],
      [0.52, '#d98a94'],
      [0.74, '#ffc27a'],
      [1, '#fff0c4'],
    ],
    far: ['#a06a8c', '#f0b088'],
    near: ['#2c2348', '#6b456a'],
    win: '#5a3a5c',
    halo: '#000000',
    rim: 'rgba(255,236,180,0.95)',
  },
};

export const sky = (ctx: Ctx, w: number, h: number, hour: Hour): void => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [k, c] of MOOD[hour].sky) g.addColorStop(k, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

/** Kan ayı; yarıçap 200, (0,0) ortası. */
export const MOON_R = 200;
export function moon(ctx: Ctx): void {
  const R = MOON_R;
  const halo = ctx.createRadialGradient(0, 0, R * 0.9, 0, 0, R * 1.7);
  halo.addColorStop(0, 'rgba(255,96,52,0.62)');
  halo.addColorStop(0.35, 'rgba(255,60,40,0.22)');
  halo.addColorStop(1, 'rgba(255,40,40,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-R * 1.7, -R * 1.7, R * 3.4, R * 3.4);
  const disc = oval(0, 0, R);
  const g = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R * 1.05);
  g.addColorStop(0, '#fff3cf');
  g.addColorStop(0.36, '#ffc27c');
  g.addColorStop(0.72, '#f4633c');
  g.addColorStop(1, '#b3202a');
  ctx.fillStyle = g;
  ctx.fill(disc);
  ctx.save();
  ctx.clip(disc);
  // Denizler: yumuşak, üst üste lekeler
  const rnd = seeded(21);
  for (const [x, y, r] of [
    [-60, -40, 62],
    [-10, -88, 44],
    [46, -30, 52],
    [78, 48, 40],
    [-30, 62, 56],
    [-112, 34, 34],
    [30, 112, 38],
  ]) {
    ctx.fillStyle = 'rgba(176,44,40,0.3)';
    const pts: Pt[] = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * TAU;
      const q = r * (0.72 + rnd() * 0.5);
      pts.push([x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q]);
    }
    ctx.fill(blob(pts, 1));
  }
  // Kraterler
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * R * 0.92;
    const r = 3 + rnd() * rnd() * 20;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    ctx.fillStyle = 'rgba(140,28,34,0.4)';
    ctx.fill(oval(x, y, r, r * 0.92));
    ctx.fillStyle = 'rgba(255,226,170,0.45)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.12, y + r * 0.12, r, r * 0.92, 0, 0.1, 1.9);
    ctx.ellipse(x - r * 0.05, y - r * 0.05, r, r * 0.92, 0, 1.9, 0.1, true);
    ctx.fill();
  }
  // Alt kenarda pus
  const f = ctx.createLinearGradient(0, 20, 0, R);
  f.addColorStop(0, 'rgba(120,14,34,0)');
  f.addColorStop(1, 'rgba(90,10,36,0.7)');
  ctx.fillStyle = f;
  ctx.fillRect(-R, 0, R * 2, R);
  ctx.restore();
}

/** Güneş: final şafağı. */
export function sun(ctx: Ctx): void {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 340);
  g.addColorStop(0, 'rgba(255,255,244,1)');
  g.addColorStop(0.16, 'rgba(255,250,214,1)');
  g.addColorStop(0.2, 'rgba(255,226,140,0.75)');
  g.addColorStop(0.5, 'rgba(255,190,120,0.26)');
  g.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = g;
  ctx.fillRect(-340, -340, 680, 680);
}

/** Yatayda dikişsiz bulut şeridi. */
export const CLOUD = { w: 1024, h: 260 } as const;
export function clouds(ctx: Ctx, hour: Hour): void {
  const { w, h } = CLOUD;
  const rnd = seeded(hour === 'night' ? 8 : 15);
  const [body, lit] = hour === 'night' ? ['38,8,30', '255,128,84'] : ['196,120,150', '255,240,206'];
  for (let i = 0; i < 13; i++) {
    const cx = rnd() * w;
    const cy = h * (0.22 + rnd() * 0.6);
    const len = 130 + rnd() * 230;
    const thick = 13 + rnd() * 24;
    const top: Pt[] = [];
    const n = 9;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      top.push([(u - 0.5) * len * 2, -Math.sin(u * Math.PI) * thick * (0.7 + rnd() * 0.8)]);
    }
    const shape: Pt[] = [...top, [len * 0.6, thick * 0.32], [0, thick * 0.4], [-len * 0.6, thick * 0.3]];
    for (const o of [-w, 0, w]) {
      if (cx + o + len < 0 || cx + o - len > w) continue;
      ctx.save();
      ctx.translate(cx + o, cy);
      const p = blob(shape, 1);
      const g = ctx.createLinearGradient(0, -thick * 1.3, 0, thick * 0.4);
      g.addColorStop(0, `rgba(${lit},0.72)`);
      g.addColorStop(0.32, `rgba(${body},0.86)`);
      g.addColorStop(1, `rgba(${body},0.2)`);
      ctx.fillStyle = g;
      ctx.fill(p);
      // Yalnız tepesi ışık alır
      ctx.save();
      ctx.clip(p);
      ctx.beginPath();
      ctx.rect(-len * 1.1, -thick * 3, len * 2.2, thick * 2.92);
      ctx.clip();
      ctx.strokeStyle = `rgba(${lit},0.85)`;
      ctx.lineWidth = 3.4;
      ctx.stroke(p);
      ctx.restore();
      ctx.restore();
    }
  }
}

function pointed(x: number, y: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.moveTo(x - w / 2, y);
  p.lineTo(x - w / 2, y - h * 0.55);
  p.quadraticCurveTo(x - w / 2, y - h * 0.85, x, y - h);
  p.quadraticCurveTo(x + w / 2, y - h * 0.85, x + w / 2, y - h * 0.55);
  p.lineTo(x + w / 2, y);
  p.closePath();
  return p;
}

/** Gotik kule: gövde, sivri çatı, yan kuleler, pencereler. (x, taban) */
function tower(
  ctx: Ctx,
  x: number,
  base: number,
  w: number,
  h: number,
  rnd: () => number,
  fill: CanvasGradient,
  m: Mood,
  lit: boolean,
  rim: number,
): void {
  const top = base - h;
  const roof = w * (1.6 + rnd() * 1.5);
  const broken = rnd() < 0.16;
  const p = new Path2D();
  p.moveTo(x - w / 2, base);
  p.lineTo(x - w / 2, top);
  if (broken) {
    for (let i = 1; i <= 5; i++)
      p.lineTo(x - w / 2 + (w * i) / 5, top + (i % 2 ? -1 : 1) * (4 + rnd() * w * 0.3));
  } else {
    p.lineTo(x - w * 0.62, top);
    p.lineTo(x - w * 0.56, top - w * 0.14);
    p.lineTo(x - 1.6, top - roof);
    p.lineTo(x - 1.6, top - roof - w * 0.34);
    p.lineTo(x + 1.6, top - roof - w * 0.34);
    p.lineTo(x + 1.6, top - roof);
    p.lineTo(x + w * 0.56, top - w * 0.14);
    p.lineTo(x + w * 0.62, top);
    p.lineTo(x + w / 2, top);
  }
  p.lineTo(x + w / 2, base);
  p.closePath();
  ctx.fillStyle = fill;
  ctx.fill(p);
  // Yan kulecikler
  if (w > 26)
    for (const d of [-1, 1]) {
      const q = w * 0.24;
      ctx.fill(
        poly([
          [x + d * w * 0.5 - q / 2, base],
          [x + d * w * 0.5 - q / 2, top + w * 0.5],
          [x + d * w * 0.5, top + w * 0.5 - q * 3.4],
          [x + d * w * 0.5 + q / 2, top + w * 0.5],
          [x + d * w * 0.5 + q / 2, base],
        ]),
      );
    }
  // Aydan gelen kenar ışığı
  if (rim > 0) {
    ctx.save();
    ctx.globalAlpha = rim;
    ctx.strokeStyle = m.rim;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 1, base);
    ctx.lineTo(x - w / 2 + 1, top);
    if (!broken) {
      ctx.moveTo(x - w * 0.54, top - w * 0.14);
      ctx.lineTo(x - 1.2, top - roof);
    }
    ctx.stroke();
    ctx.restore();
  }
  if (!lit) return;
  for (let y = top + w * 0.7; y < base - w * 0.3; y += w * 1.05) {
    if (rnd() < 0.42) continue;
    const q = pointed(x + (rnd() - 0.5) * w * 0.2, y + w * 0.34, w * 0.17, w * 0.5);
    ctx.save();
    ctx.shadowColor = m.halo;
    ctx.shadowBlur = m === MOOD.night ? 12 : 0;
    ctx.fillStyle = m.win;
    ctx.fill(q);
    ctx.restore();
  }
}

/** Yatayda dikişsiz şehir silueti. */
export const CITY = { w: 1024, far: 360, near: 430 } as const;
export function city(ctx: Ctx, near: boolean, hour: Hour): void {
  const m = MOOD[hour];
  const W = CITY.w;
  const H = near ? CITY.near : CITY.far;
  const rnd = seeded(near ? 5 : 3);
  const g = ctx.createLinearGradient(0, H * 0.1, 0, H);
  const [a, b] = near ? m.near : m.far;
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  const n = near ? 15 : 30;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.2 + rnd() * 0.6) / n) * W;
    const w = near ? 30 + rnd() * 40 : 14 + rnd() * 26;
    // Yakın şehrin ortası boş: arena görünsün
    const off = Math.abs(x / W - 0.5);
    if (near && off < 0.17) continue;
    const h = near ? 30 + Math.min(1, (off - 0.12) * 3.6) * (110 + rnd() * 150) : 60 + rnd() * 170;
    for (const o of [-W, 0, W]) {
      if (x + o < -90 || x + o > W + 90) continue;
      tower(ctx, x + o, H, w, h, seeded(100 + i * 7), g, m, near || i % 2 === 0, near ? 0.75 : 0.35);
    }
  }
  // Çatılar: kulelerin dibini dolduran sıra evler
  ctx.fillStyle = g;
  const roofs: Pt[] = [];
  const k = near ? 13 : 24;
  const hs = Array.from({ length: k }, () => (near ? 26 : 30) + rnd() * (near ? 40 : 46));
  for (let i = 0; i <= k; i++) {
    const x = (i / k) * W;
    const h = hs[i % k];
    roofs.push([x, H - h * 0.55], [x + (W / k) * 0.5, H - h * 1.25]);
  }
  ctx.fill(poly([[0, H], ...roofs.filter(([x]) => x <= W), [W, H - hs[0] * 0.55], [W, H]]));
  // Dipte pus
  const f = ctx.createLinearGradient(0, H * 0.55, 0, H);
  const fog = hour === 'night' ? (near ? '120,24,34' : '214,84,44') : near ? '240,170,140' : '255,224,170';
  f.addColorStop(0, `rgba(${fog},0)`);
  f.addColorStop(1, `rgba(${fog},${near ? 0.45 : 0.6})`);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = f;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Dev arena: kat kat kemerler, içinden kor ışığı sızar. (0,0) taban ortası, 800x330. */
export const COLOSSEUM = { w: 800, h: 360 } as const;
export function colosseum(ctx: Ctx, hour: Hour): void {
  const m = MOOD[hour];
  const night = hour === 'night';
  const R = 372;
  const tiers = [
    [0, 104],
    [104, 92],
    [196, 74],
  ];
  const X = (a: number): number => Math.sin(a) * R;
  // Üst çizgi içe bükük: silindirin önü
  const lift = (a: number): number => (1 - Math.cos(a)) * 34;
  const wall = new Path2D();
  const A = Math.PI / 2;
  // Sağ tarafı yıkık
  const crest = (a: number): number => (a > 0.62 ? 196 - (a - 0.62) * 96 + Math.sin(a * 31) * 9 : 270);
  wall.moveTo(X(-A), 0);
  for (let i = 0; i <= 60; i++) {
    const a = -A + (i / 60) * A * 2;
    wall.lineTo(X(a), -crest(a) + lift(a));
  }
  wall.lineTo(X(A), 0);
  wall.closePath();
  const g = ctx.createLinearGradient(-R, 0, R, 0);
  if (night) {
    g.addColorStop(0, '#3a1024');
    g.addColorStop(0.3, '#1c0a1c');
    g.addColorStop(1, '#0a0512');
  } else {
    g.addColorStop(0, '#f2b48a');
    g.addColorStop(0.35, '#a0668a');
    g.addColorStop(1, '#4a3560');
  }
  ctx.fillStyle = g;
  ctx.fill(wall);
  ctx.save();
  ctx.clip(wall);
  const N = 23;
  for (const [y0, h] of tiers) {
    for (let i = 0; i < N; i++) {
      const a = -A + ((i + 0.5) / N) * A * 2;
      const w = Math.cos(a) * (A * 2 * R) * (1 / N) * 0.6;
      if (w < 3) continue;
      const y = -y0 - 12 + lift(a) * ((y0 + h) / 270);
      const p = pointed(X(a), y, w, h * 0.72);
      ctx.save();
      if (night) {
        ctx.shadowColor = '#ff4a12';
        ctx.shadowBlur = 18;
        const q = ctx.createLinearGradient(0, y - h * 0.7, 0, y);
        q.addColorStop(0, '#6a1410');
        q.addColorStop(1, '#ffa040');
        ctx.fillStyle = q;
      } else ctx.fillStyle = '#3a2a50';
      ctx.fill(p);
      ctx.restore();
      ctx.strokeStyle = night ? 'rgba(255,150,90,0.35)' : 'rgba(255,230,190,0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke(p);
      // Kemerlerin arasında yarım sütun
      const ax = X(a + A / N);
      ctx.fillStyle = night ? 'rgba(255,120,80,0.16)' : 'rgba(255,240,210,0.45)';
      ctx.fillRect(ax - w * 0.1, y - h * 0.86, w * 0.16, h);
    }
    // Kat kornişi
    ctx.lineWidth = 7;
    ctx.strokeStyle = night ? '#0a0512' : '#5a3f6a';
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = -A + (i / 40) * A * 2;
      const y = -(y0 + h) + 2 + lift(a) * ((y0 + h) / 270);
      if (i) ctx.lineTo(X(a), y);
      else ctx.moveTo(X(a), y);
    }
    ctx.stroke();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = m.rim;
    ctx.stroke();
  }
  ctx.restore();
  // Tepede dikenler
  ctx.fillStyle = night ? '#12071a' : '#7a507a';
  for (let i = 0; i < 26; i++) {
    const a = -A * 0.96 + (i / 26) * (A * 0.96 + 0.6);
    const y = -270 + lift(a);
    const w = Math.max(1.4, Math.cos(a) * 6);
    ctx.fill(
      poly([
        [X(a) - w, y + 2],
        [X(a) + w, y + 2],
        [X(a), y - 26],
      ]),
    );
  }
  // Ana kapı
  const door = pointed(0, 0, 118, 176);
  ctx.save();
  if (night) {
    ctx.shadowColor = '#ff5a1a';
    ctx.shadowBlur = 50;
  }
  const dg = ctx.createLinearGradient(0, -176, 0, 0);
  dg.addColorStop(0, night ? '#7a1410' : '#4a3258');
  dg.addColorStop(1, night ? '#ffd27a' : '#2c2142');
  ctx.fillStyle = dg;
  ctx.fill(door);
  ctx.restore();
  ctx.strokeStyle = night ? '#1c0a1c' : '#8a5a80';
  ctx.lineWidth = 14;
  ctx.stroke(door);
  ctx.strokeStyle = m.rim;
  ctx.lineWidth = 2;
  ctx.stroke(pointed(0, 0, 134, 190));
  for (let i = -2; i <= 2; i++)
    line(
      ctx,
      [
        [i * 20, 0],
        [i * 20, -150 + Math.abs(i) * 18],
      ],
      4,
      night ? '#14060e' : '#2a1e40',
    );
  // Sancaklar
  for (const d of [-1, 1]) {
    const x = d * 104;
    ctx.fillStyle = night ? '#7a1018' : '#a03a4a';
    ctx.fill(
      poly([
        [x - 17, -186],
        [x + 17, -186],
        [x + 17, -74],
        [x, -92],
        [x - 17, -74],
      ]),
    );
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill(
      poly([
        [x + 3, -186],
        [x + 17, -186],
        [x + 17, -74],
        [x + 3, -89],
      ]),
    );
    taper(
      ctx,
      [
        [x - 8, -120],
        [x, -150],
        [x + 8, -120],
      ],
      1,
      5,
      1,
      '#e9b64f',
    );
    glow(ctx, oval(x, -128, 3.6), '#ffe0a0', night ? '#ff7a1a' : '#ffffff', 8);
  }
}

/** Ön plan: kırık kılıçlar ve mızraklar saplı tepe. (0,0) üst orta; 1100x220. */
export const HILL = { w: 1100, h: 240 } as const;
export function hill(ctx: Ctx, hour: Hour): void {
  const W = HILL.w / 2;
  const night = hour === 'night';
  const col = night ? '#050309' : '#2a2142';
  const rnd = seeded(17);
  const ground: Pt[] = [];
  for (let i = 0; i <= 22; i++) {
    const x = -W + (i / 22) * W * 2;
    ground.push([x, 96 + Math.pow(Math.abs(x) / W, 1.6) * -46 + Math.sin(i * 1.7) * 7 + rnd() * 8]);
  }
  const at = (x: number): number => {
    const f = ((x + W) / (W * 2)) * 22;
    const i = Math.max(0, Math.min(21, Math.floor(f)));
    return ground[i][1] + (ground[i + 1][1] - ground[i][1]) * (f - i);
  };
  ctx.fillStyle = col;
  const p = new Path2D();
  p.moveTo(-W, HILL.h);
  for (const [x, y] of ground) p.lineTo(x, y);
  p.lineTo(W, HILL.h);
  p.closePath();
  ctx.fill(p);
  for (let i = 0; i < 27; i++) {
    const x = -W + 24 + rnd() * (W * 2 - 48);
    if (Math.abs(x) < 90) continue;
    const y = at(x) + 8;
    const l = 46 + rnd() * 74;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rnd() - 0.5) * 0.9);
    ctx.fillStyle = col;
    if (rnd() < 0.55) {
      // Kılıç: kabza yukarıda
      ctx.fill(
        poly([
          [-3.4, 0],
          [3.4, 0],
          [3, -l],
          [-3, -l],
        ]),
      );
      ctx.fill(
        poly([
          [-15, -l],
          [15, -l],
          [13, -l - 5],
          [-13, -l - 5],
        ]),
      );
      ctx.fill(
        poly([
          [-2.4, -l],
          [2.4, -l],
          [2.4, -l - 22],
          [-2.4, -l - 22],
        ]),
      );
      ctx.fill(oval(0, -l - 24, 4.4));
    } else {
      ctx.fill(
        poly([
          [-2, 0],
          [2, 0],
          [1.6, -l * 1.5],
          [-1.6, -l * 1.5],
        ]),
      );
      if (rnd() < 0.6)
        ctx.fill(
          poly([
            [-6, -l * 1.5],
            [0, -l * 1.5 - 24],
            [6, -l * 1.5],
          ]),
        );
      else
        ctx.fill(
          poly([
            [1, -l * 1.5],
            [34, -l * 1.42],
            [22, -l * 1.32],
            [36, -l * 1.2],
            [1, -l * 1.14],
          ]),
        );
    }
    ctx.strokeStyle = MOOD[hour].rim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2.6, -4);
    ctx.lineTo(-2.4, -l);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = night ? 0.5 : 0.8;
  line(ctx, ground, 2, MOOD[hour].rim);
  ctx.restore();
}
