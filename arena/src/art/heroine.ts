import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Part, type Pt } from './pen';

/**
 * Ula'nın taşıyıcısı, anime oranlarında (~5,5 baş). İskelet pozlarıyla çizilir; sağa bakar, (0,0) ayak hizası.
 * Pelerin, uzun saç ve kılıç tutan kol burada YOK: onlar oyunda canlı fizikle ayrı çizilir.
 */
export interface Pose {
  /** Kalça */
  hip: Pt;
  /** Gövdenin öne eğimi (radyan) */
  lean: number;
  /** Yakın ve uzak ayak bileği + ayağın eğimi */
  near: readonly [number, number, number];
  far: readonly [number, number, number];
  /** Uzak kolun dirsek ve el açıları (radyan, 0 = sağ, artı = aşağı) */
  arm: Pt;
  head?: number;
  blink?: boolean;
  /** Önlük kumaşının sallanması */
  sway?: number;
  shout?: boolean;
}

const LINE = '#0c0f22';
const PLATE = { base: '#a9b9de', shade: '#4a587f', light: '#eef4ff' };
const PLATE_FAR = { base: '#64739c', shade: '#333e60', light: '#8596c0' };
const SUIT = { base: '#242c4e', shade: '#12162e', light: '#3b477a' };
const SUIT_FAR = { base: '#1a2040', shade: '#0d1026' };
const GOLD = { base: '#e8b552', shade: '#8f5c1d', light: '#fff2bd' };
const SKIN = { base: '#fbdcc4', shade: '#d99a86' };
export const HAIR = { base: '#dfe4f4', shade: '#8d97c0', light: '#ffffff' };

const rot = (x: number, y: number, a: number): Pt => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
];

/** İki kemikli uzuv: orta eklemin yeri. `dir` +1 öne, -1 arkaya bükülür. */
export function joint(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  l1: number,
  l2: number,
  dir: number,
): Pt {
  const dx = bx - ax;
  const dy = by - ay;
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, Math.hypot(dx, dy)));
  const a = Math.atan2(dy, dx);
  const c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  return [ax + Math.cos(a - c * dir) * l1, ay + Math.sin(a - c * dir) * l1];
}

const THIGH = 22;
const SHIN = 21;
/** Omuzun gövde eklemine göre yeri: kol oyunda buraya bağlanır */
export const SHOULDER: Pt = [-3.5, -23];

/** Pozdaki omuz ve ense noktaları (kol, saç, pelerin bağlantısı). */
export function anchors(p: Pose): { shoulder: Pt; nape: Pt; collar: Pt } {
  const at = (x: number, y: number): Pt => {
    const [a, b] = rot(x, y, p.lean);
    return [p.hip[0] + a, p.hip[1] + b];
  };
  return { shoulder: at(...SHOULDER), nape: at(-6.5 + p.lean * 6, -42), collar: at(-5, -25) };
}

function leg(ctx: Ctx, hx: number, hy: number, f: readonly [number, number, number], far: boolean): void {
  const [ax, ay, fr] = f;
  const [kx, ky] = joint(hx, hy, ax, ay, THIGH, SHIN, 1);
  const suit = far ? SUIT_FAR : SUIT;
  const plate = far ? PLATE_FAR : PLATE;
  const toe = (x: number, y: number): Pt => {
    const [a, b] = rot(x, y, fr);
    return [ax + a, ay + b];
  };
  const mid = (k: number, off = 0): Pt => {
    const a = Math.atan2(ky - hy, kx - hx) + Math.PI / 2;
    return [hx + (kx - hx) * k + Math.cos(a) * off, hy + (ky - hy) * k + Math.sin(a) * off];
  };
  const [m1x, m1y] = mid(0.24, far ? 0 : 0.6);
  const [m2x, m2y] = mid(0.72, 0.2);
  const parts: Part[] = [
    { path: limb(hx, hy, kx, ky, 5.2, 3.7), ...suit, off: [-1.2, -1] },
    { path: limb(m1x, m1y, m2x, m2y, 5.1, 4.1), ...plate, off: [-1.4, -0.9] },
    // Ayak ve baldır zırhı
    {
      path: blob(
        [toe(-3.2, -2), toe(-3.6, 3.2), toe(2, 3.8), toe(9.6, 3.8), toe(8.6, 1.2), toe(3, -2.4)],
        0.55,
      ),
      ...plate,
      off: [-0.8, -1.2],
    },
    { path: limb(kx, ky, ax, ay, 4.1, 2.7), ...plate, off: [-1.4, -0.8] },
  ];
  draw(ctx, parts, 1.25, LINE);
  // Dizlik: sivri, altın kenarlı
  const s = Math.atan2(ay - ky, ax - kx);
  const kp = (x: number, y: number): Pt => {
    const [a, b] = rot(x, y, s - Math.PI / 2);
    return [kx + a, ky + b];
  };
  draw(
    ctx,
    [
      {
        path: blob([kp(-3.6, -3), kp(1.5, -6.4), kp(5.2, -1), kp(3.4, 4.2), kp(-2.6, 3.4)], 0.5),
        ...(far ? PLATE_FAR : GOLD),
        off: [-0.9, -1],
      },
    ],
    1.1,
    LINE,
  );
  if (!far) {
    line(ctx, [kp(0.6, 5.6), kp(0.2, 15)], 0.8, '#5f7099');
    line(ctx, [toe(-3.4, -1.6), toe(3.2, -2)], 1.1, GOLD.base);
  }
}

export function heroine(ctx: Ctx, p: Pose): void {
  const [hx, hy] = p.hip;
  const L = p.lean;
  /** Gövde uzayından dünyaya */
  const g = (x: number, y: number): Pt => {
    const [a, b] = rot(x, y, L);
    return [hx + a, hy + b];
  };
  const G = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => g(x, y));
  const sway = p.sway ?? 0;

  // Uzak kol
  const [sx, sy] = g(6, -23.5);
  const ex = sx + Math.cos(p.arm[0]) * 11.5;
  const ey = sy + Math.sin(p.arm[0]) * 11.5;
  const wx = ex + Math.cos(p.arm[1]) * 10.5;
  const wy = ey + Math.sin(p.arm[1]) * 10.5;
  draw(
    ctx,
    [
      { path: limb(sx, sy, ex, ey, 2.9, 2.4), ...SUIT_FAR },
      { path: limb(ex, ey, wx, wy, 3.1, 2.5), ...PLATE_FAR },
      { path: oval(wx + Math.cos(p.arm[1]) * 2, wy + Math.sin(p.arm[1]) * 2, 2.6), ...PLATE_FAR },
      { path: oval(sx, sy + 0.6, 4.4, 4), ...PLATE_FAR },
    ],
    1.2,
    LINE,
  );
  leg(ctx, hx + 2.6, hy, p.far, true);

  // Uzak kalça zırhı
  draw(
    ctx,
    [
      {
        path: blob(
          G([
            [2, -8],
            [8, -7],
            [12, 4],
            [6, 7],
            [2, 3],
          ]),
          0.4,
        ),
        ...PLATE_FAR,
      },
    ],
    1.2,
    LINE,
  );
  leg(ctx, hx - 2.4, hy, p.near, false);

  // Önlük kumaşı
  draw(
    ctx,
    [
      {
        path: blob(
          [
            g(0, -6),
            g(6, -6),
            [hx + 8 + sway * 0.6, hy + 8],
            [hx + 8 + sway, hy + 20],
            [hx + 4 + sway, hy + 16],
            [hx + 1 + sway * 0.8, hy + 21],
            [hx + 0.4 + sway * 0.4, hy + 6],
          ],
          0.45,
        ),
        base: '#1c4f7c',
        shade: '#0d2745',
        light: '#2f7fb4',
        off: [-1, -1.6],
      },
    ],
    1.15,
    LINE,
  );
  // Gövde: ince bel, göğüs zırhı
  draw(
    ctx,
    [
      {
        path: blob(
          G([
            [-5.4, -12],
            [5, -12],
            [6.4, -4],
            [6, 1],
            [-6, 1],
            [-6.6, -4],
          ]),
          0.75,
        ),
        ...SUIT,
      },
      {
        path: blob(
          G([
            [-7, -24.5],
            [-2, -27],
            [4, -27],
            [8.4, -24],
            [9.8, -18.5],
            [7, -13.4],
            [4.4, -9.4],
            [-4.4, -9.4],
            [-7, -15],
          ]),
          0.7,
        ),
        ...PLATE,
        off: [-1.8, -2],
      },
    ],
    1.3,
    LINE,
  );
  line(
    ctx,
    G([
      [-6.4, -20],
      [0, -15.4],
      [3.4, -14.4],
      [8.6, -18],
    ]),
    0.9,
    '#4a587f',
  );
  line(
    ctx,
    G([
      [2, -26.6],
      [3.2, -14.6],
      [1.4, -9.6],
    ]),
    0.8,
    '#5f7099',
  );
  line(
    ctx,
    G([
      [-6.6, -24.4],
      [-1.6, -22],
      [3, -23],
      [8, -24],
    ]),
    1.3,
    GOLD.base,
  );
  line(
    ctx,
    G([
      [-4.6, -9.4],
      [4.6, -9.4],
    ]),
    1.7,
    GOLD.base,
  );
  glow(
    ctx,
    poly(
      G([
        [3, -22.4],
        [5.2, -19],
        [3.2, -15.6],
        [1, -19],
      ]),
    ),
    '#d9fdff',
    '#24d8ff',
    5,
  );
  // Yakın kalça zırhı: üst üste iki levha
  draw(
    ctx,
    [
      {
        path: blob(
          G([
            [-7.6, -7.4],
            [1, -8],
            [1.6, 3],
            [-3, 9.4],
            [-9.6, 6],
          ]),
          0.42,
        ),
        ...PLATE,
        off: [-1.4, -1.6],
      },
      {
        path: blob(
          G([
            [-7, -10],
            [2.6, -10],
            [2.4, -2.6],
            [-3.4, 1],
            [-9, -2.4],
          ]),
          0.42,
        ),
        ...PLATE,
        off: [-1.4, -1.6],
      },
    ],
    1.2,
    LINE,
  );
  line(
    ctx,
    G([
      [-8.8, -2.2],
      [-3.4, 1.2],
      [2.3, -2.4],
    ]),
    1.1,
    GOLD.base,
  );
  line(
    ctx,
    G([
      [-9.4, 6.2],
      [-3, 9.4],
      [1.5, 3.2],
    ]),
    1.1,
    GOLD.base,
  );

  // Boyun, yakalık
  draw(ctx, [{ path: limb(...g(0.6, -27), ...g(1.6, -32), 2.5, 2.2), ...SKIN }], 1.1, LINE);
  draw(
    ctx,
    [
      {
        path: blob(
          G([
            [-5.2, -28.6],
            [0, -26],
            [5.6, -28.2],
            [6.4, -25],
            [0.4, -23],
            [-6, -25.4],
          ]),
          0.6,
        ),
        ...GOLD,
      },
    ],
    1.05,
    LINE,
  );

  // Baş kendi eksenine göre döner
  const [nx, ny] = g(1.6, -31);
  ctx.save();
  ctx.translate(nx, ny);
  ctx.rotate(L * 0.45 + (p.head ?? 0));
  face(ctx, p.blink ?? false, p.shout ?? false);
  ctx.restore();
}

/** Baş: (0,0) çene altı. Yaklaşık 17 birim yüksek. */
function face(ctx: Ctx, blink: boolean, shout: boolean): void {
  // Yüz: ince çene
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-5.2, -10],
            [-3.6, -15],
            [2.4, -16.4],
            [7, -13.4],
            [7.8, -8.6],
            [6.8, -4.6],
            [3.9, -0.6],
            [1.4, -0.4],
            [-2.8, -3.6],
          ],
          0.72,
        ),
        ...SKIN,
        off: [1.2, -1.2],
      },
    ],
    1.1,
    LINE,
  );
  // Kulak
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-4.4, -8.6],
            [-6.2, -9.6],
            [-6, -5.8],
            [-4, -4.8],
          ],
          0.8,
        ),
        ...SKIN,
      },
    ],
    0.9,
    LINE,
  );
  // Gözler
  for (const [x, w] of [
    [1.5, 1.75],
    [6, 1.25],
  ]) {
    if (blink) {
      line(
        ctx,
        [
          [x - w, -7.2],
          [x, -6.8],
          [x + w, -7.3],
        ],
        0.8,
        '#231a34',
      );
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fill(oval(x, -7.5, w, 1.95));
    ctx.fillStyle = '#0c5f9c';
    ctx.fill(oval(x + 0.25, -7.4, w * 0.74, 1.8));
    ctx.fillStyle = '#4fe6ff';
    ctx.fill(oval(x + 0.25, -6.7, w * 0.5, 0.95));
    ctx.fillStyle = '#ffffff';
    ctx.fill(oval(x - 0.25, -8.3, 0.45, 0.55));
    line(
      ctx,
      [
        [x - w - 0.35, -8.5],
        [x - 0.1, -9.7],
        [x + w + 0.35, -8.9],
      ],
      0.95,
      '#1d1530',
    );
    // Kararlı kaş
    line(
      ctx,
      [
        [x - w - 0.2, -11.3],
        [x + w * 0.4, -10.7],
        [x + w + 0.4, -11],
      ],
      0.6,
      '#7a83ab',
    );
  }
  line(
    ctx,
    [
      [5, -5.2],
      [5.5, -4.7],
    ],
    0.5,
    '#c07a6c',
  );
  if (shout) {
    ctx.fillStyle = '#6a1f2c';
    ctx.fill(
      blob(
        [
          [3, -3.4],
          [5.8, -3.6],
          [5.2, -1.7],
          [3.6, -1.6],
        ],
        0.8,
      ),
    );
  } else
    line(
      ctx,
      [
        [3.4, -2.9],
        [5.4, -3],
      ],
      0.6,
      '#a95a55',
    );

  // Saç: önce arkada kalan yan tutam, sonra tepe ve kâkül
  const lock = blob(
    [
      [-6.4, -12],
      [-3.4, -10],
      [-3.2, -4],
      [-3.6, 2.4],
      [-5.4, 6.4],
      [-6.4, 0.6],
      [-7.8, -5],
    ],
    0.7,
  );
  draw(ctx, [{ path: lock, ...HAIR, off: [0.7, -1.2] }], 0.95, LINE);
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-7.4, -7.4],
            [-8.2, -13.6],
            [-5, -19.4],
            [1.6, -21.8],
            [7.4, -19],
            [9.6, -13.4],
            [8.9, -8.2],
            [7.4, -11.2],
            [5.2, -9],
            [3.9, -12],
            [1.2, -8.4],
            [-0.6, -11.6],
            [-3.4, -6.6],
            [-5, -9.6],
          ],
          0.62,
        ),
        ...HAIR,
        off: [0.8, -1.4],
      },
    ],
    0.85,
    LINE,
  );
  for (const [a, b, c] of [
    [
      [-1.6, -21],
      [-5.2, -15.6],
      [-4.6, -10],
    ],
    [
      [1.2, -21.4],
      [-0.8, -16.6],
      [-1.4, -11],
    ],
    [
      [3.6, -21],
      [3.6, -16.4],
      [2.6, -10.8],
    ],
    [
      [6, -19.6],
      [7, -15.6],
      [6, -10.6],
    ],
  ] as Pt[][]) {
    ctx.strokeStyle = 'rgba(112,124,170,0.75)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.quadraticCurveTo(...b, ...c);
    ctx.stroke();
  }
  // Saç parlaması: tepede kırık bir halka
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 1.1;
  for (const [x0, y0, x1, y1] of [
    [-5.6, -16.6, -3.6, -17.8],
    [-2.6, -18.4, 0.4, -19],
    [1.6, -19, 4.2, -18.4],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  // Alın tacı
  line(
    ctx,
    [
      [-7.4, -13],
      [-1, -15.4],
      [8.6, -13.6],
    ],
    1.5,
    '#7d4f17',
  );
  line(
    ctx,
    [
      [-7.4, -13.3],
      [-1, -15.7],
      [8.6, -13.9],
    ],
    0.9,
    GOLD.base,
  );
  glow(
    ctx,
    poly([
      [3.4, -18.2],
      [5, -15.6],
      [3.4, -13],
      [1.8, -15.6],
    ]),
    '#d9fdff',
    '#24d8ff',
    5,
  );
}

// ---------- Pozlar ----------
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const ease = (k: number): number => k * k * (3 - 2 * k);

/** Koşu döngüsündeki ayak: basış ve havada savrulma. */
function stride(p: number): readonly [number, number, number] {
  p -= Math.floor(p);
  if (p < 0.42) {
    const k = p / 0.42;
    return [
      lerp(15, -14, k),
      -3.8 - (k > 0.75 ? (k - 0.75) * 7 : 0),
      k > 0.6 ? (k - 0.6) * 1.5 : k < 0.15 ? -0.3 : 0,
    ];
  }
  const k = (p - 0.42) / 0.58;
  return [lerp(-14, 15, ease(k)), -5.6 - Math.sin(Math.PI * k) * 14.5, lerp(1.05, -0.32, ease(k))];
}

export function runPose(t: number): Pose {
  const a = t * TAU;
  const bob = Math.cos(a * 2) * 1.7;
  return {
    hip: [1, -43.5 + bob],
    lean: 0.27 + Math.sin(a * 2) * 0.02,
    near: stride(t),
    far: stride(t + 0.5),
    arm: [1.55 + Math.cos(a) * 0.85, 0.15 + Math.cos(a) * 0.85],
    head: -0.12,
    sway: -5 + Math.sin(a * 2) * 3,
  };
}

export function idlePose(t: number): Pose {
  const a = t * TAU;
  const b = Math.sin(a) * 0.7;
  return {
    hip: [0, -42.4 + b * 0.8],
    lean: 0.05 + b * 0.012,
    near: [-8.5, -3.8, 0],
    far: [9.5, -3.8, 0],
    arm: [1.75 + b * 0.03, 1.15 + b * 0.05],
    head: b * 0.015,
    sway: Math.sin(a + 0.8) * 1.4,
    blink: t > 0.86,
  };
}

/** Hamle: öne basıp savurur. `k` 0..1 */
export function lungePose(k: number): Pose {
  const e = ease(k);
  return {
    hip: [lerp(0, 5, e), lerp(-42, -36.5, e)],
    lean: lerp(0.02, 0.3, e),
    near: [lerp(-9, -16, e), -3.8, lerp(0, 0.35, e)],
    far: [lerp(9, 19, e), -3.8, 0],
    arm: [lerp(1.9, 2.75, e), lerp(1.4, 2.5, e)],
    head: -0.08,
    sway: lerp(0, -7, e),
    shout: true,
  };
}

/** Atılma: yere yakın, uzanmış. */
export function dashPose(k: number): Pose {
  return {
    hip: [2, -34 - k * 2],
    lean: 0.82,
    near: [-22, -9 - k * 3, 0.9],
    far: [18, -7 + k * 2, -0.25],
    arm: [2.7, 2.5],
    head: -0.55,
    sway: -10,
  };
}

/** Yere diz çöküş (ölüm) */
export function kneelPose(k: number): Pose {
  const e = ease(k);
  return {
    hip: [lerp(0, -3, e), lerp(-42, -21, e)],
    lean: lerp(0.05, 0.5, e),
    near: [lerp(-8, -20, e), -3.6, lerp(0, 1.1, e)],
    far: [lerp(9, 11, e), -3.8, 0],
    arm: [lerp(1.7, 1.2, e), lerp(1.1, 1.5, e)],
    head: lerp(0, 0.45, e),
    blink: k > 0.4,
  };
}

/** Kılıç göğe: ulti ve zafer duruşu */
export function risePose(k: number): Pose {
  const e = ease(k);
  return {
    hip: [0, lerp(-42, -43.6, e)],
    lean: lerp(0.05, -0.1, e),
    near: [-9, -3.8, 0],
    far: [10, -3.8, 0],
    arm: [lerp(1.7, 2.5, e), lerp(1.2, 1.9, e)],
    head: lerp(0, -0.2, e),
    sway: 3 * e,
    shout: k > 0.5,
  };
}

/** Oyunda kullanılan bütün kareler: ad → poz */
export const FRAMES = { run: 10, idle: 6, lunge: 4, dash: 2, kneel: 4, rise: 3 } as const;
export type Mode = keyof typeof FRAMES;
const POSES: Record<Mode, (t: number) => Pose> = {
  run: runPose,
  idle: idlePose,
  lunge: lungePose,
  dash: dashPose,
  kneel: kneelPose,
  rise: risePose,
};
/** Döngüsel olanlar 0..1 (1 hariç), geçişler 0..1 (1 dahil) örneklenir. */
export const poseOf = (m: Mode, i: number): Pose =>
  POSES[m](m === 'run' || m === 'idle' ? i / FRAMES[m] : i / (FRAMES[m] - 1));

// ---------- Kılıç kolu: oyunda iki parça hâlinde döner ----------
export const ARM = { upper: 12, fore: 11.5 } as const;
/** Üst kol + omuzluk. (0,0) omuz, +x dirseğe doğru. */
export function upperArm(ctx: Ctx): void {
  draw(ctx, [{ path: limb(0, 0, ARM.upper, 0, 3.2, 2.7), ...SUIT }], 1.2, LINE);
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-4.6, -4.6],
            [2, -6],
            [8, -3.4],
            [9, 1.6],
            [5, 4.6],
            [-3, 4.4],
          ],
          0.75,
        ),
        ...PLATE,
        off: [-1.2, -1.4],
      },
      {
        path: blob(
          [
            [-5.6, -3.6],
            [-1, -6.6],
            [4.6, -5.2],
            [5.4, 0.6],
            [1.6, 4],
            [-4.6, 3.4],
          ],
          0.8,
        ),
        ...PLATE,
        off: [-1.2, -1.4],
      },
    ],
    1.2,
    LINE,
  );
  line(
    ctx,
    [
      [5.2, -4.4],
      [5.8, 0.4],
      [2.2, 3.8],
    ],
    1.1,
    GOLD.base,
  );
}
/** Ön kol zırhı ve eldiven. (0,0) dirsek, el +x'te. */
export function foreArm(ctx: Ctx): void {
  draw(
    ctx,
    [
      { path: limb(0, 0, ARM.fore - 1.5, 0, 3.3, 2.6), ...PLATE, off: [-1, -1.4] },
      {
        path: blob(
          [
            [-2.6, -3.4],
            [2.4, -4.8],
            [3.6, 0],
            [2.4, 4],
            [-2.6, 3],
          ],
          0.6,
        ),
        ...GOLD,
        off: [-0.8, -1],
      },
      { path: oval(ARM.fore, 0, 3.2, 3), ...PLATE },
    ],
    1.15,
    LINE,
  );
  line(
    ctx,
    [
      [8.4, -2.8],
      [8.6, 2.8],
    ],
    1,
    GOLD.base,
  );
}

/** Pelerin dokusu: (0,0) sol üst; 40x66. Üstü dar, ucu yırtık; kıvrımları gölgeli. */
export const CAPE = { w: 40, h: 66 } as const;
export function cape(ctx: Ctx): void {
  const edge: Pt[] = [
    [13, 1],
    [27, 1],
    [31, 14],
    [35, 32],
    [38, 50],
    [35, 57],
    [33, 52],
    [30, 64],
    [26, 54],
    [23, 60],
    [20, 53],
    [16, 65],
    [13, 55],
    [9, 60],
    [6, 52],
    [2, 56],
    [4, 38],
    [8, 18],
  ];
  const path = blob(edge, 0.35);
  draw(ctx, [{ path, base: '#1d6590', shade: '#0b2743', light: '#3aa3cf', off: [-2.4, -2] }], 1.3, LINE);
  ctx.save();
  ctx.clip(path);
  // Kıvrımlar
  for (const [x0, x1, w, c] of [
    [16, 10, 3, 'rgba(8,26,50,0.55)'],
    [20, 19, 2.4, 'rgba(8,26,50,0.45)'],
    [24, 29, 3.4, 'rgba(8,26,50,0.55)'],
    [18, 14.5, 1.1, 'rgba(120,215,245,0.4)'],
    [22, 24, 1.1, 'rgba(120,215,245,0.35)'],
  ] as [number, number, number, string][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, -3);
    ctx.quadraticCurveTo((x0 + x1) / 2 + (x1 - x0) * 0.2, 30, x1, 68);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, 30, 0, 66);
  g.addColorStop(0, 'rgba(4,10,30,0)');
  g.addColorStop(1, 'rgba(4,10,30,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 30, 40, 36);
  ctx.restore();
}

/** Uzun saç dokusu: 22x58. Ensede toplanmış gibi dar başlar, ortada dolgunlaşır, uçta tutamlara ayrılır. */
export const MANE = { w: 22, h: 58 } as const;
export function mane(ctx: Ctx): void {
  const path = blob(
    [
      [8.6, 0.8],
      [13.4, 0.8],
      [15.4, 7],
      [17.4, 17],
      [18.4, 29],
      [17.2, 41],
      [18.6, 50],
      [14.8, 47],
      [13.4, 57],
      [11.2, 48],
      [8.6, 54],
      [7.6, 45],
      [4.4, 49],
      [4.6, 38],
      [3.4, 28],
      [4.8, 16],
      [6.8, 7],
    ],
    0.62,
  );
  draw(ctx, [{ path, ...HAIR, off: [-1.2, -1.6] }], 1.1, LINE);
  ctx.save();
  ctx.clip(path);
  for (const [x0, x1, c, w] of [
    [9.6, 5.6, 'rgba(104,116,166,0.8)', 0.8],
    [11, 10, 'rgba(104,116,166,0.7)', 0.7],
    [12.4, 15.6, 'rgba(104,116,166,0.8)', 0.8],
    [10.3, 7.6, 'rgba(255,255,255,0.9)', 1],
    [11.8, 12.8, 'rgba(255,255,255,0.8)', 0.8],
  ] as [number, number, string, number][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, -3);
    ctx.quadraticCurveTo(x0 + (x1 - x0) * 1.4, 28, x1, 58);
    ctx.stroke();
  }
  const g = ctx.createLinearGradient(0, 26, 0, 58);
  g.addColorStop(0, 'rgba(70,80,150,0)');
  g.addColorStop(1, 'rgba(70,86,160,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 26, 22, 32);
  ctx.restore();
}
