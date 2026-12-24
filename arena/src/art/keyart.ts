import { blob, glow, line, oval, poly, type Ctx, type Pt } from './pen';
import { bigBrow, bigEye, taper } from './portrait';
import { seeded } from './stage';

/**
 * Büyük kapak çizimi: Ula'yı yüzünün yanında tutan şövalye.
 * (0,0) iki gözün ortası; yüz ~150 birim geniş. Parçalar ayrı ayrı çizilir ki saç ve kılıç ayrı canlansın.
 */
export const KEY = { w: 680, h: 940, ox: 330, oy: 352 } as const;

const INKY = '#141830';
/** Yakın plan göz çiziminin yüzdeki ölçeği */
const EYE = 0.335;

interface Tone {
  base: string;
  shade: string;
  light: string;
  ink: string;
}
const HAIR_F: Tone = { base: '#e6eafa', shade: '#a3b0dc', light: '#ffffff', ink: '#39406c' };
const HAIR_M: Tone = { base: '#ccd4f0', shade: '#8494cc', light: '#f4f7ff', ink: '#2c3360' };
const HAIR_B: Tone = { base: '#93a2d6', shade: '#5a69a8', light: '#c0ccf2', ink: '#1f2650' };
const CLOTH: Tone = { base: '#174f78', shade: '#0a2340', light: '#3c9fd0', ink: '#060f20' };

const bez = (p: readonly Pt[], t: number): Pt => {
  const u = 1 - t;
  const [a, b, c, d] = p;
  const f = (i: 0 | 1): number =>
    u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
  return [f(0), f(1)];
};

/** Kökten uca sivrilen kurdele. `o` merkez çizgisini yana kaydırır (genişliğin oranı), `k` genişlik çarpanı. */
function ribbon(p: readonly Pt[], w: number, root: number, o = 0, k = 1, t0 = 0, t1 = 1): Path2D {
  const n = 26;
  const L: Pt[] = [];
  const R: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + ((t1 - t0) * i) / n;
    const [x, y] = bez(p, t);
    const [ax, ay] = bez(p, Math.max(0, t - 0.01));
    const [bx, by] = bez(p, Math.min(1, t + 0.01));
    const d = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / d;
    const ny = (bx - ax) / d;
    const full = w * (root + (1 - root) * Math.min(1, t * 3.4)) * Math.pow(1 - t, 0.62);
    const edge = t0 > 0 || t1 < 1 ? Math.sin((i / n) * Math.PI) : 1;
    const h = (full * k * edge) / 2;
    const c = full * o;
    L.push([x + nx * (c + h), y + ny * (c + h)]);
    R.push([x + nx * (c - h), y + ny * (c - h)]);
  }
  return poly([...L, ...R.reverse()]);
}

/** Saç lülesi: tek dış çizgi, yanında gölge şeridi, ortasında ışık. */
function lock(ctx: Ctx, p: readonly Pt[], w: number, t: Tone, root = 0.5, side = 1): void {
  const path = ribbon(p, w, root);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = 3;
  ctx.stroke(path);
  ctx.fillStyle = t.base;
  ctx.fill(path);
  ctx.fillStyle = t.shade;
  ctx.fill(ribbon(p, w, root, 0.3 * side, 0.4));
  ctx.globalAlpha = 0.6;
  ctx.fill(ribbon(p, w, root, -0.06 * side, 0.07, 0.12, 0.96));
  ctx.globalAlpha = 1;
  ctx.fillStyle = t.light;
  ctx.fill(ribbon(p, w, root, -0.26 * side, 0.17, 0.06, 0.72));
  ctx.fill(ribbon(p, w, root, 0.06 * side, 0.06, 0.2, 0.8));
}

/** Çizilmiş parçanın üstüne renkli ışık: solda kan ayı, sağda kılıcın neonu. */
function grade(ctx: Ctx, warm: number, cool: number, floor = 0): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const { w, h, ox, oy } = KEY;
  const l = ctx.createLinearGradient(-ox, 0, -40, 40);
  l.addColorStop(0, `rgba(255,70,40,${warm})`);
  l.addColorStop(1, 'rgba(120,20,60,0)');
  ctx.fillStyle = l;
  ctx.fillRect(-ox, -oy, w, h);
  const r = ctx.createRadialGradient(130, 40, 10, 130, 60, 320);
  r.addColorStop(0, `rgba(120,240,255,${cool})`);
  r.addColorStop(1, 'rgba(20,120,220,0)');
  ctx.fillStyle = r;
  ctx.fillRect(-ox, -oy, w, h);
  if (floor > 0) {
    const g = ctx.createLinearGradient(0, h - oy - 420, 0, h - oy - 40);
    g.addColorStop(0, 'rgba(5,7,20,0)');
    g.addColorStop(1, `rgba(5,7,20,${floor})`);
    ctx.fillStyle = g;
    ctx.fillRect(-ox, -oy, w, h);
  }
  ctx.restore();
}

/** Arka saç: rüzgârla sola savrulan uzun kütle. */
export function keyHairBack(ctx: Ctx): void {
  const back: [Pt, Pt, Pt, Pt, number, number][] = [
    [[10, -96], [-150, -110], [-250, 40], [-322, 236], 92, 1],
    [[0, -90], [-130, -60], [-220, 120], [-292, 372], 108, 1],
    [[20, -80], [-80, 0], [-170, 210], [-214, 470], 110, 1],
    [[40, -80], [130, -40], [140, 130], [196, 330], 96, -1],
    [[30, -70], [104, 40], [96, 220], [136, 440], 96, -1],
    [[0, -60], [-60, 60], [-110, 260], [-130, 520], 104, 1],
    [[-20, -100], [-180, -150], [-276, -60], [-330, 96], 56, 1],
  ];
  for (const [a, b, c, d, w, s] of back) lock(ctx, [a, b, c, d], w, HAIR_B, 0.6, s);
  for (const [a, b, c, d, w, s] of [
    [[-30, -90], [-140, -70], [-206, 90], [-262, 300], 58, 1],
    [[-20, -70], [-104, 0], [-166, 180], [-196, 410], 62, 1],
    [[50, -70], [110, 0], [112, 170], [158, 372], 52, -1],
    [[-40, -104], [-170, -120], [-232, -10], [-300, 168], 40, 1],
  ] as [Pt, Pt, Pt, Pt, number, number][])
    lock(ctx, [a, b, c, d], w, HAIR_M, 0.6, s);
  grade(ctx, 0.5, 0.3, 0.75);
}

const steel = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number, far = false): CanvasGradient => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  const c = far
    ? ['#98a6cc', '#6472a0', '#3a4470', '#232a4c', '#4e5c8c']
    : ['#ffffff', '#cdd8f2', '#8f9fca', '#515f92', '#a9bbe6'];
  [0, 0.28, 0.56, 0.82, 1].forEach((k, i) => g.addColorStop(k, c[i]));
  return g;
};

function piece(ctx: Ctx, path: Path2D, fill: string | CanvasGradient, w = 4, ink = INKY): void {
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = w * 2;
  ctx.stroke(path);
  ctx.fillStyle = fill;
  ctx.fill(path);
}

/** Altın şerit: koyu alt, sarı üst, ince ışık. */
function gold(ctx: Ctx, pts: readonly Pt[], w: number): void {
  line(ctx, pts, w + 4, '#3a1f08');
  line(ctx, pts, w, '#b57a26');
  line(
    ctx,
    pts.map(([x, y]) => [x - 0.6, y - w * 0.18] as Pt),
    w * 0.55,
    '#f2c766',
  );
  line(
    ctx,
    pts.map(([x, y]) => [x - 1, y - w * 0.3] as Pt),
    Math.max(1, w * 0.16),
    '#fff6cf',
  );
}

function gem(ctx: Ctx, x: number, y: number, r: number, core = '#bff9ff', halo = '#1fd4ff'): void {
  const p = poly([
    [x, y - r * 1.5],
    [x + r, y],
    [x, y + r * 1.5],
    [x - r, y],
  ]);
  ctx.strokeStyle = '#3a1f08';
  ctx.lineWidth = 7;
  ctx.stroke(p);
  ctx.strokeStyle = '#f2c766';
  ctx.lineWidth = 3.4;
  ctx.stroke(p);
  glow(ctx, p, core, halo, r * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill(
    poly([
      [x, y - r * 1.4],
      [x - r * 0.9, y],
      [x - r * 0.1, y],
    ]),
  );
  ctx.fillStyle = 'rgba(10,110,190,0.55)';
  ctx.fill(
    poly([
      [x, y + r * 1.4],
      [x + r * 0.9, y],
      [x + r * 0.1, y],
    ]),
  );
}

/** Omuz zırhı: üst üste binen üç plaka. `d` +1 sağ. */
function pauldron(ctx: Ctx, d: number): void {
  ctx.save();
  ctx.scale(d, 1);
  const far = d > 0;
  for (const [y, k] of [
    [78, 0.92],
    [40, 1.02],
  ]) {
    const p = blob(
      [
        [96 * k, 178 + y],
        [170 * k, 176 + y],
        [232 * k, 214 + y],
        [246 * k, 268 + y],
        [196 * k, 250 + y],
        [120 * k, 244 + y],
      ],
      0.6,
    );
    piece(ctx, p, steel(ctx, 100, 180 + y, 230, 280 + y, far));
    gold(
      ctx,
      [
        [246 * k, 266 + y],
        [198 * k, 247 + y],
        [122 * k, 241 + y],
      ],
      6,
    );
  }
  const top = blob(
    [
      [70, 172],
      [116, 142],
      [178, 148],
      [232, 188],
      [250, 246],
      [206, 250],
      [146, 232],
      [88, 226],
    ],
    0.7,
  );
  piece(ctx, top, steel(ctx, 80, 140, 240, 250, far));
  ctx.save();
  ctx.clip(top);
  ctx.fillStyle = far ? 'rgba(20,26,60,0.45)' : 'rgba(60,72,130,0.35)';
  ctx.fill(
    blob(
      [
        [60, 250],
        [150, 214],
        [250, 196],
        [270, 280],
        [80, 280],
      ],
      0.8,
    ),
  );
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill(
    blob(
      [
        [104, 160],
        [150, 152],
        [196, 170],
        [150, 166],
      ],
      0.9,
    ),
  );
  ctx.restore();
  gold(
    ctx,
    [
      [250, 244],
      [206, 248],
      [146, 230],
      [88, 224],
    ],
    8,
  );
  gold(
    ctx,
    [
      [74, 172],
      [118, 146],
      [178, 151],
      [230, 190],
    ],
    5,
  );
  // Omuzdaki kanat kabartması
  for (const [a, b, c] of [
    [
      [118, 206],
      [158, 176],
      [214, 196],
    ],
    [
      [126, 218],
      [164, 194],
      [216, 214],
    ],
  ] as Pt[][])
    taper(ctx, [a, b, c], 1, 5, 1, far ? '#8a5c1e' : '#e0ac4c');
  gem(ctx, 112, 196, 9);
  ctx.restore();
}

/** Gövde: pelerin, zırh, boyun, yüz. Gözler açık. `heat` irisin parlaması. */
export function keyBody(ctx: Ctx, open = 1, heat = 0): void {
  // Pelerin omuzların arkasından sola uçar
  for (const [p, w] of [
    [
      [
        [-70, 190],
        [-220, 210],
        [-300, 330],
        [-352, 470],
      ],
      190,
    ],
    [
      [
        [-60, 230],
        [-180, 330],
        [-230, 470],
        [-270, 640],
      ],
      210,
    ],
    [
      [
        [90, 210],
        [190, 300],
        [210, 450],
        [250, 640],
      ],
      170,
    ],
  ] as [Pt[], number][])
    lock(ctx, p, w, CLOTH, 0.8, 1);
  // Göğüs zırhı
  const chest = blob(
    [
      [-104, 190],
      [-60, 168],
      [0, 176],
      [60, 168],
      [104, 190],
      [132, 262],
      [112, 372],
      [74, 470],
      [66, 620],
      [-66, 620],
      [-74, 470],
      [-112, 372],
      [-132, 262],
    ],
    0.7,
  );
  piece(ctx, chest, steel(ctx, -120, 180, 130, 480));
  ctx.save();
  ctx.clip(chest);
  // Sağ yan gölgede
  ctx.fillStyle = 'rgba(24,30,74,0.62)';
  ctx.fill(
    blob(
      [
        [18, 150],
        [180, 150],
        [180, 640],
        [30, 640],
        [44, 460],
        [22, 380],
        [64, 300],
      ],
      0.5,
    ),
  );
  ctx.fillStyle = 'rgba(30,38,86,0.5)';
  ctx.fill(
    blob(
      [
        [-130, 330],
        [-60, 372],
        [0, 350],
        [60, 372],
        [130, 330],
        [120, 420],
        [-120, 420],
      ],
      0.7,
    ),
  );
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill(
    blob(
      [
        [-96, 226],
        [-62, 208],
        [-36, 230],
        [-48, 280],
        [-82, 286],
      ],
      0.9,
    ),
  );
  ctx.restore();
  for (const d of [-1, 1]) {
    gold(
      ctx,
      [
        [0, 352],
        [d * 46, 366],
        [d * 96, 336],
        [d * 126, 286],
      ],
      6,
    );
    gold(
      ctx,
      [
        [0, 236],
        [d * 30, 222],
        [d * 66, 226],
        [d * 102, 204],
      ],
      5,
    );
    taper(
      ctx,
      [
        [d * 10, 262],
        [d * 44, 250],
        [d * 88, 276],
      ],
      1,
      4.5,
      1,
      '#c99638',
    );
    taper(
      ctx,
      [
        [d * 12, 292],
        [d * 42, 288],
        [d * 76, 312],
      ],
      1,
      4,
      1,
      '#c99638',
    );
    gold(
      ctx,
      [
        [0, 470],
        [d * 38, 452],
        [d * 78, 452],
      ],
      6,
    );
  }
  line(
    ctx,
    [
      [0, 366],
      [0, 460],
    ],
    4,
    '#2a3158',
  );
  gem(ctx, 0, 292, 19);
  // Boyun
  const neck = blob(
    [
      [-30, 66],
      [30, 66],
      [34, 128],
      [48, 160],
      [-48, 160],
      [-34, 128],
    ],
    0.5,
  );
  piece(ctx, neck, '#f0b9a4', 3, '#5a2c34');
  ctx.save();
  ctx.clip(neck);
  ctx.fillStyle = 'rgba(120,56,92,0.62)';
  ctx.fill(
    blob(
      [
        [-50, 60],
        [50, 60],
        [44, 112],
        [8, 134],
        [-30, 112],
      ],
      0.6,
    ),
  );
  ctx.restore();
  // Boğazlık
  const gor = blob(
    [
      [-62, 124],
      [-34, 140],
      [0, 148],
      [34, 140],
      [62, 124],
      [84, 176],
      [44, 204],
      [0, 214],
      [-44, 204],
      [-84, 176],
    ],
    0.5,
  );
  piece(ctx, gor, steel(ctx, -70, 120, 80, 200));
  ctx.save();
  ctx.clip(gor);
  ctx.fillStyle = 'rgba(24,30,74,0.55)';
  ctx.fill(
    blob(
      [
        [14, 130],
        [90, 110],
        [100, 210],
        [8, 220],
        [26, 176],
      ],
      0.5,
    ),
  );
  ctx.restore();
  gold(
    ctx,
    [
      [-62, 125],
      [-34, 141],
      [0, 149],
      [34, 141],
      [62, 125],
    ],
    7,
  );
  gold(
    ctx,
    [
      [-82, 176],
      [-44, 201],
      [0, 211],
      [44, 201],
      [82, 176],
    ],
    6,
  );
  gem(ctx, 0, 178, 9, '#ffd9d0', '#ff3d4f');
  pauldron(ctx, 1);
  pauldron(ctx, -1);
  // Işık yalnız zırha ve pelerine: yüzün rengi temiz kalsın
  grade(ctx, 0.36, 0.2, 0.86);

  // Kafanın arkası
  ctx.fillStyle = '#7383bd';
  ctx.strokeStyle = HAIR_B.ink;
  ctx.lineWidth = 6;
  const skull = blob(
    [
      [0, -142],
      [62, -124],
      [96, -70],
      [96, 0],
      [80, 60],
      [-80, 60],
      [-96, 0],
      [-96, -70],
      [-62, -124],
    ],
    0.95,
  );
  ctx.stroke(skull);
  ctx.fill(skull);
  // Yüz
  const face = new Path2D();
  face.moveTo(-76, -40);
  face.bezierCurveTo(-80, 6, -72, 40, -50, 66);
  face.bezierCurveTo(-34, 84, -14, 98, 0, 102);
  face.bezierCurveTo(14, 98, 34, 84, 50, 66);
  face.bezierCurveTo(72, 40, 80, 6, 76, -40);
  face.bezierCurveTo(60, -110, -60, -110, -76, -40);
  face.closePath();
  const skin = ctx.createLinearGradient(-76, -60, 70, 90);
  skin.addColorStop(0, '#fff0e6');
  skin.addColorStop(0.6, '#fddcc9');
  skin.addColorStop(1, '#eab49f');
  piece(ctx, face, skin, 2.4, '#5a2c34');
  ctx.save();
  ctx.clip(face);
  // Perçem gölgesi
  ctx.fillStyle = 'rgba(128,96,164,0.38)';
  ctx.fill(
    blob(
      [
        [-90, -120],
        [90, -120],
        [88, 8],
        [64, -16],
        [46, 6],
        [30, -20],
        [8, -4],
        [-10, -26],
        [-34, -2],
        [-52, -22],
        [-72, 14],
        [-90, 6],
      ],
      0.35,
    ),
  );
  // Sağ yanakta kılıcın soğuk ışığı, solda sıcak gölge
  const cold = ctx.createLinearGradient(80, 0, 26, 10);
  cold.addColorStop(0, 'rgba(90,220,255,0.6)');
  cold.addColorStop(1, 'rgba(90,220,255,0)');
  ctx.fillStyle = cold;
  ctx.fillRect(10, -60, 80, 170);
  const warm = ctx.createLinearGradient(-80, 20, -40, 26);
  warm.addColorStop(0, 'rgba(255,90,70,0.42)');
  warm.addColorStop(1, 'rgba(255,90,70,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(-90, -60, 70, 170);
  for (const d of [-1, 1]) {
    const b = ctx.createRadialGradient(d * 44, 40, 1, d * 44, 40, 22);
    b.addColorStop(0, 'rgba(244,110,104,0.34)');
    b.addColorStop(1, 'rgba(244,110,104,0)');
    ctx.fillStyle = b;
    ctx.fillRect(d * 44 - 24, 16, 48, 48);
  }
  ctx.restore();
  // Burun, ağız
  taper(
    ctx,
    [
      [3, 18],
      [7, 34],
      [3, 44],
    ],
    0.4,
    1.7,
    0.5,
    'rgba(176,92,86,0.75)',
  );
  ctx.fillStyle = 'rgba(196,112,100,0.65)';
  ctx.fill(
    blob(
      [
        [-3, 46],
        [3, 43],
        [7, 46],
        [2, 49],
      ],
      0.9,
    ),
  );
  taper(
    ctx,
    [
      [-14, 68],
      [0, 71.5],
      [15, 67],
    ],
    0.6,
    2.4,
    0.6,
    '#8a3a44',
  );
  taper(
    ctx,
    [
      [-8, 76],
      [0, 78],
      [9, 75.5],
    ],
    0.3,
    1.6,
    0.3,
    'rgba(214,120,112,0.7)',
  );
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * 38, 6);
    ctx.scale(EYE, EYE * 1.06);
    bigEye(ctx, d, open, heat);
    ctx.restore();
  }
}

/** Göz kırpma karesi: yalnız göz bölgesi. */
export function keyLids(ctx: Ctx): void {
  for (const d of [-1, 1]) {
    ctx.fillStyle = d > 0 ? '#eed4cd' : '#f9d9cc';
    ctx.fill(oval(d * 39, 3, 27, 17));
    ctx.save();
    ctx.translate(d * 38, 6);
    ctx.scale(EYE, EYE * 1.06);
    bigEye(ctx, d, 0, 0);
    ctx.restore();
  }
}

/** Ön saç: perçem, yüzü çerçeveleyen lüleler, taç. */
export function keyHairFront(ctx: Ctx, angry = 0.6): void {
  // Kaşlar saçın altından belli belirsiz görünür
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * 38, 6);
    ctx.scale(EYE, EYE * 1.06);
    bigBrow(ctx, d, 1, angry);
    ctx.restore();
  }
  const T = -146;
  const front: [Pt, Pt, Pt, Pt, number, number][] = [
    // Yanlar: göğse kadar iner, rüzgârla sola yatar
    [[-52, T + 26], [-112, -84], [-100, 60], [-142, 232], 62, 1],
    [[56, T + 26], [108, -80], [92, 60], [78, 224], 56, -1],
    [[-62, T + 40], [-124, -50], [-122, 70], [-186, 176], 40, 1],
    [[64, T + 40], [116, -40], [104, 40], [116, 140], 34, -1],
    // Perçem
    [[-34, T + 6], [-92, -112], [-84, -40], [-66, 22], 46, 1],
    [[36, T + 6], [88, -112], [82, -46], [66, 14], 42, -1],
    [[-20, T], [-64, -108], [-56, -40], [-36, 4], 44, 1],
    [[24, T], [60, -112], [54, -52], [38, -8], 40, -1],
    [[-6, T - 2], [-26, -104], [-22, -40], [2, 14], 42, 1],
    [[8, T], [28, -108], [26, -58], [16, -20], 26, -1],
  ];
  for (const [a, b, c, d, w, s] of front) lock(ctx, [a, b, c, d], w, HAIR_F, 0.62, s);
  // Tepe: saçın köklerini toplayan düzgün kubbe
  const dome = new Path2D();
  dome.moveTo(-88, -72);
  dome.bezierCurveTo(-94, -128, -52, -160, 0, -160);
  dome.bezierCurveTo(52, -160, 94, -128, 88, -72);
  dome.bezierCurveTo(60, -92, 30, -88, 0, -84);
  dome.bezierCurveTo(-30, -88, -60, -92, -88, -72);
  dome.closePath();
  const dg = ctx.createLinearGradient(-80, -150, 80, -80);
  dg.addColorStop(0, '#f6f8ff');
  dg.addColorStop(0.55, '#dbe2f6');
  dg.addColorStop(1, '#9aa8d8');
  piece(ctx, dome, dg, 1.7, HAIR_F.ink);
  ctx.save();
  ctx.clip(dome);
  for (let i = -6; i <= 6; i++) {
    if (i === 0) continue;
    const x = i * 14;
    taper(
      ctx,
      [
        [i * 2, -158],
        [x * 0.92, -142],
        [x * 1.08, -80],
      ],
      0.6,
      i % 2 ? 3.4 : 2,
      0.8,
      i > 0 ? 'rgba(98,112,176,0.75)' : 'rgba(126,140,200,0.6)',
    );
  }
  taper(
    ctx,
    [
      [1, -160],
      [-3, -130],
      [0, -96],
    ],
    1.4,
    2.6,
    1,
    'rgba(70,82,140,0.8)',
  );
  // Işık halkası: saç tellerini izleyen, uçları incelen parlama
  for (let i = -5; i <= 5; i++) {
    const x = i * 13.5;
    const y = -129 + i * i * 0.95;
    const l = 15 + (i & 1) * 9 - Math.abs(i);
    taper(
      ctx,
      [
        [x * 0.95, y - 5],
        [x, y + l * 0.4],
        [x * 1.05, y + l],
      ],
      1,
      6.5,
      0.6,
      'rgba(255,255,255,0.85)',
    );
  }
  ctx.restore();
  // Taç
  gold(
    ctx,
    [
      [-88, -74],
      [-46, -90],
      [0, -84],
      [46, -90],
      [88, -74],
    ],
    6.5,
  );
  taper(
    ctx,
    [
      [-48, -92],
      [-26, -122],
      [0, -128],
    ],
    1,
    5,
    1.4,
    '#e8b552',
  );
  taper(
    ctx,
    [
      [48, -92],
      [26, -122],
      [0, -128],
    ],
    1,
    5,
    1.4,
    '#b57a26',
  );
  gem(ctx, 0, -98, 11);
  // Havada kopuk teller
  const rnd = seeded(9);
  for (let i = 0; i < 9; i++) {
    const y = -120 + rnd() * 120;
    taper(
      ctx,
      [
        [-70, y],
        [-150 - rnd() * 40, y - 20 + rnd() * 50],
        [-190 - rnd() * 90, y + 40 + rnd() * 90],
      ],
      0.8,
      2,
      0.4,
      '#e6eafa',
    );
  }
  grade(ctx, 0.34, 0.24, 0.3);
}

const RUNES: Pt[][][] = [
  [
    [
      [-6, -8],
      [6, 0],
      [-6, 8],
    ],
    [
      [-6, -8],
      [-6, 8],
    ],
  ],
  [
    [
      [0, -9],
      [0, 9],
    ],
    [
      [-6, -4],
      [0, -9],
      [6, -4],
    ],
  ],
  [
    [
      [-5, -8],
      [5, 8],
    ],
    [
      [5, -8],
      [-5, 8],
    ],
  ],
  [
    [
      [-5, 8],
      [-5, -8],
      [5, -2],
      [-5, 3],
    ],
  ],
  [
    [
      [-5, -8],
      [-5, 8],
    ],
    [
      [5, -8],
      [5, 8],
    ],
    [
      [-5, -3],
      [5, 3],
    ],
  ],
  [
    [
      [0, -9],
      [6, 0],
      [0, 9],
      [-6, 0],
      [0, -9],
    ],
  ],
];

/**
 * Ula'nın büyük çizimi: (0,0) balçağın ortası, namlu yukarı (−y). Namlu 430, kabza 96 birim.
 * `lit` 0..1 rünlerin parlaması.
 */
export function ulaBig(ctx: Ctx, lit = 1): void {
  const L = 430;
  const blade = poly([
    [-23, -10],
    [-25, -80],
    [-20, -L + 74],
    [0, -L],
    [20, -L + 74],
    [25, -80],
    [23, -10],
  ]);
  if (lit > 0) {
    ctx.save();
    ctx.shadowColor = '#22c8ff';
    ctx.shadowBlur = 46 * lit;
    ctx.fillStyle = '#22c8ff';
    ctx.fill(blade);
    ctx.fill(blade);
    ctx.restore();
  }
  piece(ctx, blade, '#e4f4ff', 3.4, '#0c1734');
  ctx.save();
  ctx.clip(blade);
  // Pah: sol yüz ışıkta, sağ yüz gölgede
  const g = ctx.createLinearGradient(0, -L, 0, 0);
  g.addColorStop(0, '#a9d8ff');
  g.addColorStop(0.5, '#6f9cd8');
  g.addColorStop(1, '#4d6cab');
  ctx.fillStyle = g;
  ctx.fillRect(0, -L, 40, L);
  ctx.fillStyle = '#ffffff';
  ctx.fill(
    poly([
      [-25, -80],
      [-20, -L + 74],
      [0, -L],
      [-13, -L + 74],
      [-17, -80],
      [-15, 0],
      [-25, 0],
    ]),
  );
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill(
    poly([
      [25, -80],
      [20, -L + 74],
      [0, -L],
      [16, -L + 80],
      [20, -80],
    ]),
  );
  // Yivin içi koyu: rünler burada yanar
  const full = poly([
    [-9, -26],
    [-9.5, -90],
    [-7, -L + 120],
    [0, -L + 92],
    [7, -L + 120],
    [9.5, -90],
    [9, -26],
  ]);
  ctx.fillStyle = '#12305e';
  ctx.fill(full);
  ctx.strokeStyle = 'rgba(190,232,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.stroke(full);
  ctx.restore();
  for (let i = 0; i < 9; i++) {
    const y = -48 - i * 32;
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(0.86, 0.95);
    if (lit > 0) {
      ctx.shadowColor = '#19d2ff';
      ctx.shadowBlur = 14 * lit;
    }
    for (const s of RUNES[i % RUNES.length]) {
      line(ctx, s, 3.2, lit > 0 ? `rgba(90,232,255,${0.35 + 0.65 * lit})` : '#2f5e96');
      if (lit > 0.4) line(ctx, s, 1.3, '#ffffff');
    }
    ctx.restore();
  }
  // Kabza: deri sargı
  const grip = poly([
    [-9, 10],
    [9, 10],
    [8, 90],
    [-8, 90],
  ]);
  const lg = ctx.createLinearGradient(-9, 0, 9, 0);
  lg.addColorStop(0, '#a4663a');
  lg.addColorStop(0.5, '#6e3d20');
  lg.addColorStop(1, '#2e160a');
  piece(ctx, grip, lg, 3.4, '#170a06');
  for (let y = 18; y < 90; y += 10)
    line(
      ctx,
      [
        [-9, y],
        [9, y - 7],
      ],
      2.6,
      'rgba(24,10,4,0.75)',
    );
  // Ejder başlı kabza ucu
  const drake = blob(
    [
      [-10, 88],
      [10, 88],
      [16, 100],
      [24, 104],
      [30, 114],
      [18, 120],
      [6, 122],
      [-8, 118],
      [-16, 106],
    ],
    0.6,
  );
  const gg = ctx.createLinearGradient(-14, 86, 26, 122);
  gg.addColorStop(0, '#fff0b4');
  gg.addColorStop(0.4, '#e9b64f');
  gg.addColorStop(1, '#7d4a12');
  piece(ctx, drake, gg, 3.4, '#2a1406');
  for (const [x, y] of [
    [-14, 96],
    [-17, 106],
    [-11, 116],
  ])
    piece(
      ctx,
      poly([
        [x + 3, y - 4],
        [x - 11, y - 5],
        [x + 3, y + 5],
      ]),
      '#c78f34',
      1.6,
      '#2a1406',
    );
  line(
    ctx,
    [
      [14, 114],
      [28, 113],
    ],
    2,
    '#2a1406',
  );
  glow(ctx, oval(9, 104, 3.6), '#ffd9d0', '#ff2a3f', 12);
  // Balçak: iki yana açılan ejder kanadı
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    const wing = blob(
      [
        [8, -20],
        [34, -16],
        [58, -30],
        [88, -62],
        [84, -34],
        [98, -30],
        [80, -14],
        [86, -2],
        [62, 2],
        [38, 14],
        [8, 16],
      ],
      0.5,
    );
    const wg = ctx.createLinearGradient(6, -50, 84, 16);
    wg.addColorStop(0, d < 0 ? '#fff0b4' : '#e9b64f');
    wg.addColorStop(0.45, d < 0 ? '#e9b64f' : '#a96f20');
    wg.addColorStop(1, '#6b3e0e');
    piece(ctx, wing, wg, 3.4, '#2a1406');
    taper(
      ctx,
      [
        [14, -4],
        [48, -6],
        [82, -50],
      ],
      1,
      4,
      0.6,
      d < 0 ? '#fff8dc' : '#ffdf96',
    );
    taper(
      ctx,
      [
        [20, 6],
        [50, 2],
        [78, -18],
      ],
      1,
      3,
      0.6,
      'rgba(70,34,6,0.8)',
    );
    glow(ctx, oval(56, -8, 4.6), '#c8fbff', '#19c8ff', 12);
    ctx.restore();
  }
  gem(ctx, 0, -2, 12.5, '#ffd9d0', '#ff3d4f');
}

/** Zırhlı yumruk ve ön kol: kabzayı kavrar. Kılıçla aynı eksende, (0,0) balçak. */
export function keyFist(ctx: Ctx): void {
  // Ön kol: dirsek sağ aşağıda, kadrajın dışında
  const arm = blob(
    [
      [-22, 58],
      [16, 52],
      [44, 96],
      [116, 240],
      [178, 420],
      [70, 440],
      [22, 280],
      [-20, 132],
    ],
    0.4,
  );
  piece(ctx, arm, steel(ctx, -20, 110, 90, 90));
  ctx.save();
  ctx.clip(arm);
  ctx.fillStyle = 'rgba(24,30,74,0.55)';
  ctx.fill(
    blob(
      [
        [24, 60],
        [60, 90],
        [140, 240],
        [200, 430],
        [130, 430],
        [70, 250],
        [26, 140],
      ],
      0.5,
    ),
  );
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill(
    blob(
      [
        [-12, 118],
        [2, 116],
        [34, 222],
        [26, 236],
      ],
      0.6,
    ),
  );
  ctx.restore();
  gold(
    ctx,
    [
      [-19, 100],
      [10, 112],
      [38, 88],
    ],
    7,
  );
  gold(
    ctx,
    [
      [-16, 128],
      [18, 138],
      [54, 116],
    ],
    4.5,
  );
  gold(
    ctx,
    [
      [18, 262],
      [64, 262],
      [120, 236],
    ],
    6,
  );
  gem(ctx, 26, 176, 10);
  // Parmak plakaları
  for (let i = 3; i >= 0; i--) {
    const y = 24 + i * 15;
    const f = blob(
      [
        [-20, y - 6],
        [6, y - 8],
        [19, y - 2],
        [18, y + 7],
        [2, y + 9],
        [-20, y + 7],
      ],
      0.6,
    );
    piece(ctx, f, steel(ctx, -18, y - 6, 18, y + 10), 2.8);
    line(
      ctx,
      [
        [-14, y - 2],
        [6, y - 4],
      ],
      1.8,
      'rgba(255,255,255,0.9)',
    );
    line(
      ctx,
      [
        [0, y - 7],
        [2, y + 8],
      ],
      1.6,
      '#2a3158',
    );
  }
  // Başparmak ve el sırtı
  const back = blob(
    [
      [-28, 12],
      [-12, 14],
      [-9, 40],
      [-12, 74],
      [-30, 80],
      [-42, 58],
      [-40, 28],
    ],
    0.7,
  );
  piece(ctx, back, steel(ctx, -40, 14, -8, 78), 2.8);
  gold(
    ctx,
    [
      [-34, 26],
      [-20, 24],
      [-14, 30],
    ],
    3.4,
  );
  gem(ctx, -26, 50, 6);
}
