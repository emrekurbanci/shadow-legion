import { blob, glow, line, oval, poly, type Ctx, type Pt } from './pen';

/** Yakın çekimler: ulti kesmesi ve ara sahneler için büyük, ayrıntılı göz ve yüz çizimi. */

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Ortası kalın, iki ucu incelen fırça darbesi. */
export function taper(
  ctx: Ctx,
  pts: readonly Pt[],
  w0: number,
  w1: number,
  w2: number,
  color: string | CanvasGradient,
): void {
  const n = 18;
  const at = (k: number): Pt => {
    // İkinci derece eğri: üç nokta
    const [a, b, c] = pts;
    const u = 1 - k;
    return [u * u * a[0] + 2 * u * k * b[0] + k * k * c[0], u * u * a[1] + 2 * u * k * b[1] + k * k * c[1]];
  };
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const [x, y] = at(k);
    const [x2, y2] = at(Math.min(1, k + 0.01));
    const [x1, y1] = at(Math.max(0, k - 0.01));
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const w = (k < 0.5 ? lerp(w0, w1, k * 2) : lerp(w1, w2, k * 2 - 1)) / 2;
    const nx = (-(y2 - y1) / d) * w;
    const ny = ((x2 - x1) / d) * w;
    L.push([x + nx, y + ny]);
    R.push([x - nx, y - ny]);
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  ctx.fill();
}

/**
 * Tek göz; (0,0) ortası, 130 birim geniş. `d` +1: dış köşe sağda. `open` 0..1, `heat` 0..1 irisin parlaması.
 */
export function bigEye(ctx: Ctx, d: number, open: number, heat: number, look = 0): void {
  ctx.save();
  ctx.scale(d, 1);
  const o = Math.max(0, open);
  const inner: Pt = [-58, 13];
  const outer: Pt = [62, -10];
  const top = lerp(15, -40, o);
  const bot = lerp(17, 34, o);
  const lid = (): Path2D => {
    const p = new Path2D();
    p.moveTo(...inner);
    p.bezierCurveTo(-34, top - 4, 24, top - 12, outer[0], outer[1]);
    p.bezierCurveTo(44, bot - 2, -8, bot + 6, -40, lerp(17, 25, o));
    p.closePath();
    return p;
  };
  if (o > 0.03) {
    const white = lid();
    ctx.save();
    const g = ctx.createLinearGradient(0, -40, 0, 36);
    g.addColorStop(0, '#8fa6cf');
    g.addColorStop(0.4, '#f4f8ff');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.fill(white);
    ctx.clip(white);
    // İris
    const ix = 4 + look * d;
    const iy = -3;
    const ig = ctx.createLinearGradient(0, iy - 38, 0, iy + 38);
    ig.addColorStop(0, '#04142e');
    ig.addColorStop(0.38, '#0a4f94');
    ig.addColorStop(0.72, '#1fb4ee');
    ig.addColorStop(1, '#a9fbff');
    ctx.fillStyle = '#04102a';
    ctx.fill(oval(ix, iy, 33, 39));
    ctx.fillStyle = ig;
    ctx.fill(oval(ix, iy, 30, 36));
    // İrisin ışınsal çizgileri
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const r0 = 13 + (i % 3) * 2;
      line(
        ctx,
        [
          [ix + Math.cos(a) * r0, iy + Math.sin(a) * r0 * 1.2],
          [ix + Math.cos(a) * 27, iy + Math.sin(a) * 33],
        ],
        i % 2 ? 1 : 1.8,
        i % 3 ? 'rgba(160,245,255,0.35)' : 'rgba(4,30,70,0.5)',
      );
    }
    // Alt hilal parıltısı ve kızışınca yanan halka
    ctx.save();
    ctx.shadowColor = '#5ff6ff';
    ctx.shadowBlur = 16 + heat * 26;
    ctx.strokeStyle = `rgba(190,255,255,${0.55 + heat * 0.45})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(ix, iy, 23, 28, 0, 0.35, Math.PI - 0.35);
    ctx.stroke();
    if (heat > 0) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ix, iy, 16, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#020813';
    ctx.fill(oval(ix, iy - 1, lerp(12, 7, heat), 17));
    // Üst kapağın gölgesi
    const sh = ctx.createLinearGradient(0, top - 14, 0, top + 34);
    sh.addColorStop(0, 'rgba(6,8,34,0.75)');
    sh.addColorStop(1, 'rgba(6,8,34,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-70, top - 20, 140, 60);
    // Işık yansımaları (her iki gözde aynı yönden)
    ctx.fillStyle = '#ffffff';
    ctx.fill(oval(ix - 11 * d, iy - 15, 9, 11.5, -0.35 * d));
    ctx.fill(oval(ix + 12 * d, iy + 15, 4.4, 5));
    ctx.fill(oval(ix - 15 * d, iy + 4, 2.2, 2.8));
    ctx.restore();
  }
  // Kapak kıvrımı
  taper(
    ctx,
    [
      [-44, top - 5],
      [4, top - 34],
      [58, outer[1] - 17],
    ],
    0.6,
    2.6,
    0.6,
    'rgba(150,82,84,0.85)',
  );
  // Üst kirpik: kalın, dışa kanatlanan
  const LASH = '#120d1e';
  const up = new Path2D();
  up.moveTo(inner[0] - 3, inner[1] + 1);
  up.bezierCurveTo(-36, top - 11, 22, top - 24, outer[0] + 6, outer[1] - 9);
  up.lineTo(outer[0] + 24, outer[1] - 19);
  up.lineTo(outer[0] + 12, outer[1] - 3);
  up.lineTo(outer[0] + 17, outer[1] + 4);
  up.lineTo(outer[0], outer[1] + 3);
  up.bezierCurveTo(24, top - 6, -32, top + 3, inner[0] + 3, inner[1] + 3);
  up.closePath();
  ctx.fillStyle = LASH;
  ctx.fill(up);
  // Tek tek kirpikler kapağın eğrisine oturur
  const lidAt = (t: number): Pt => {
    const u = 1 - t;
    const f = (a: number, b: number, c: number, e: number): number =>
      u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
    return [f(inner[0], -34, 24, outer[0]), f(inner[1], top - 4, top - 12, outer[1])];
  };
  for (const [t, dx, dy] of [
    [0.6, 7, -17],
    [0.73, 13, -17],
    [0.85, 18, -15],
  ]) {
    const [x, y] = lidAt(t);
    ctx.fill(
      poly([
        [x - 8, y - 5],
        [x + dx, y + dy],
        [x + 7, y - 2],
      ]),
    );
  }
  // Alt kirpik
  taper(
    ctx,
    [
      [8, bot + 3],
      [40, bot + 1],
      [outer[0], outer[1] + 6],
    ],
    0.5,
    3,
    2,
    LASH,
  );
  for (const [x, y] of [
    [33, bot - 1],
    [44, bot - 7],
  ])
    ctx.fill(
      poly([
        [x - 4, y - 1],
        [x + 7, y + 9],
        [x + 4, y - 3],
      ]),
    );
  ctx.restore();
}

/** Kaş; anime geleneği: saçın üstünden de görünür. `angry` 0..1 içe çatılma. */
export function bigBrow(ctx: Ctx, d: number, open: number, angry: number): void {
  ctx.save();
  ctx.scale(d, 1);
  const y = lerp(-8, -62, open);
  const pts: Pt[] = [
    [-64, y + 6 + angry * 20],
    [0, y - 14 + angry * 6],
    [76, y - 10 - angry * 10],
  ];
  taper(ctx, pts, 10, 11.5, 1.2, '#626c9c');
  taper(
    ctx,
    pts.map(([a, b]) => [a + 1, b - 2] as Pt),
    4,
    5,
    0.6,
    '#b9c3e6',
  );
  ctx.restore();
}

export interface HairTone {
  root: string;
  mid: string;
  tip: string;
  line: string;
  ink: string;
}
export const SILVER: HairTone = {
  root: '#ffffff',
  mid: '#d5dcf2',
  tip: '#8b98c8',
  line: 'rgba(104,118,176,0.7)',
  ink: '#20264a',
};

/** Saç tutamı: kökten uca sivrilen, iki tonlu. */
export function strand(
  ctx: Ctx,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  w: number,
  tone: HairTone = SILVER,
): void {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, tone.root);
  g.addColorStop(0.55, tone.mid);
  g.addColorStop(1, tone.tip);
  const side = (s: number): Pt => [cx + s * w * 0.62, cy];
  const p = new Path2D();
  p.moveTo(x0 - w / 2, y0);
  p.quadraticCurveTo(...side(-1), x1, y1);
  p.quadraticCurveTo(...side(1), x0 + w / 2, y0);
  p.closePath();
  ctx.strokeStyle = tone.ink;
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  ctx.stroke(p);
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = tone.line;
  ctx.lineWidth = 1.6;
  for (const k of [-0.22, 0.12, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x0 + w * k, y0);
    ctx.quadraticCurveTo(cx + w * k * 1.2, cy, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Gözler bandı: 760x300 birim, (0,0) ortası. Ulti kesmesinde ekranı boydan boya geçer. */
export const EYES = { w: 760, h: 300 } as const;
export function eyesBand(ctx: Ctx, open = 1, heat = 0, angry = 1): void {
  const { w, h } = EYES;
  // Ten
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, '#ffe9dc');
  g.addColorStop(0.55, '#fbd2bd');
  g.addColorStop(1, '#d99a90');
  ctx.fillStyle = g;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  // Saçın alna düşen mavi gölgesi
  ctx.fillStyle = 'rgba(96,84,150,0.36)';
  ctx.fill(
    blob(
      [
        [-400, -170],
        [400, -170],
        [390, -20],
        [300, -70],
        [230, -14],
        [150, -74],
        [60, -34],
        [-20, -84],
        [-90, -28],
        [-170, -78],
        [-250, -10],
        [-330, -66],
        [-400, 0],
      ],
      0.35,
    ),
  );
  // Yanak kızarması ve burun
  for (const x of [-150, 150]) {
    const r = ctx.createRadialGradient(x, 92, 4, x, 92, 90);
    r.addColorStop(0, 'rgba(240,110,100,0.3)');
    r.addColorStop(1, 'rgba(240,110,100,0)');
    ctx.fillStyle = r;
    ctx.fillRect(x - 100, 10, 200, 160);
  }
  taper(
    ctx,
    [
      [6, 20],
      [16, 70],
      [10, 112],
    ],
    1,
    3,
    1,
    'rgba(190,110,96,0.65)',
  );
  ctx.fillStyle = 'rgba(204,126,110,0.5)';
  ctx.fill(
    blob(
      [
        [-6, 116],
        [8, 104],
        [20, 116],
        [8, 126],
      ],
      0.8,
    ),
  );
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * 142, 26);
    ctx.scale(1.12, 1.12);
    bigEye(ctx, d, open, heat);
    ctx.restore();
  }
  // Kenar saçları ve perçem
  for (const [a, b, c, d, e, f, k] of [
    [-372, -190, -392, 20, -318, 190, 120],
    [-300, -190, -330, -40, -262, 96, 74],
    [372, -190, 394, 10, 326, 190, 120],
    [306, -190, 330, -40, 270, 82, 70],
    [-206, -190, -236, -70, -196, 30, 84],
    [204, -190, 236, -80, 206, 18, 80],
    [-110, -190, -138, -90, -66, -6, 82],
    [112, -190, 128, -96, 78, -12, 84],
    [-20, -190, -34, -100, 14, 44, 88],
    [52, -190, 58, -110, 32, -24, 56],
  ])
    strand(ctx, a, b, c, d, e, f, k);
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * 142, 26);
    ctx.scale(1.12, 1.12);
    ctx.globalAlpha = 0.92;
    bigBrow(ctx, d, open, angry);
    ctx.restore();
  }
  // Alın tacı üst kenarda
  line(
    ctx,
    [
      [-380, -122],
      [0, -150],
      [380, -122],
    ],
    15,
    '#7d4f17',
  );
  line(
    ctx,
    [
      [-380, -125],
      [0, -153],
      [380, -125],
    ],
    9,
    '#e8b552',
  );
  line(
    ctx,
    [
      [-380, -128],
      [0, -156],
      [380, -128],
    ],
    2.4,
    '#fff2bd',
  );
}

/** Tacın taşı ayrı: üstte parlar. */
export function browGem(ctx: Ctx): void {
  glow(
    ctx,
    poly([
      [0, -44],
      [22, 0],
      [0, 44],
      [-22, 0],
    ]),
    '#bff9ff',
    '#1fd4ff',
    34,
  );
  ctx.fillStyle = '#ffffff';
  ctx.fill(
    poly([
      [0, -44],
      [-22, 0],
      [-4, 2],
    ]),
  );
  ctx.fillStyle = 'rgba(20,130,200,0.6)';
  ctx.fill(
    poly([
      [0, 44],
      [22, 0],
      [3, 2],
    ]),
  );
}
