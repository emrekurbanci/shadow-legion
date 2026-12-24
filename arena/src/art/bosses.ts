import { BONE, eye, flame } from './fiends';
import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Part, type Pt } from './pen';

/** Boss'lar. Sağa bakar, (0,0) yere değdiği nokta; `t` 0..1 döngü. */

const GOLD = { base: '#e9b64f', shade: '#94631f', light: '#fff0b4' };

/** Kor çatlağı: ince, parlayan kırık çizgi. */
function crack(ctx: Ctx, pts: readonly Pt[], w = 1.8): void {
  ctx.save();
  ctx.shadowColor = '#ff4a12';
  ctx.shadowBlur = 8;
  line(ctx, pts, w, '#ff7a2a');
  ctx.shadowBlur = 0;
  line(ctx, pts, w * 0.45, '#ffe9a0');
  ctx.restore();
}

/** Zincirkıran: demir maskeli dev, kopmuş zincirler. ~150 birim. */
export function chainbreaker(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v - Math.abs(s) * 3;
  const SKIN = { base: '#7c1c2c', shade: '#2f0716', light: '#a9353a' };
  const FAR = { base: '#4d1020', shade: '#22050f' };
  const IRON = { base: '#454b63', shade: '#1b1e30', light: '#7d86a6' };
  const chain = (x0: number, y0: number, n: number, dir: number, ph: number): void => {
    for (let i = 0; i < n; i++) {
      const sw = Math.sin(a + ph - i * 0.45) * (i * 0.9);
      const x = x0 + dir * i * 1.4 + sw;
      const yy = y0 + i * 7.4;
      ctx.save();
      ctx.translate(x, yy);
      ctx.rotate(i % 2 ? 0.25 : -0.2);
      for (const [w, c] of [
        [5, '#070912'],
        [2.4, i % 2 ? '#8b93b0' : '#646c8a'],
      ] as [number, string][]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        ctx.stroke(oval(0, 0, i % 2 ? 1.6 : 3.4, 4.8));
      }
      ctx.restore();
    }
  };
  const leg = (ph: number, far: boolean): Part[] => {
    const f = Math.sin(a + ph) * 5;
    const lift = Math.max(0, Math.cos(a + ph)) * 5;
    const hx = far ? 17 : -17;
    const m = far ? FAR : SKIN;
    return [
      { path: limb(hx, -46, hx + f, -14 - lift, 16, 12), ...m },
      {
        path: limb(hx + f, -22 - lift, hx + f, -13 - lift, 13.4, 13),
        ...(far ? { base: '#2a2e42', shade: '#121424' } : IRON),
      },
      {
        path: blob(
          [
            [hx + f - 15, -1 - lift],
            [hx + f - 11, -13 - lift],
            [hx + f + 10, -13 - lift],
            [hx + f + 20, -3 - lift],
            [hx + f + 12, 1 - lift],
          ],
          0.8,
        ),
        ...m,
      },
    ];
  };
  const arm = (far: boolean): void => {
    const d = far ? -1 : 1;
    const sx = far ? 38 : -38;
    const ex = sx + (far ? 16 : -14) + s * 4 * d;
    const hx = ex + (far ? 2 : 6) + s * 7 * d;
    const hy = y(-36 + s * 5 * d);
    const m = far ? FAR : SKIN;
    draw(
      ctx,
      [
        { path: limb(sx, y(-94), ex, y(-66), 15, 12), ...m },
        { path: limb(ex, y(-66), hx, hy, 12.5, 14), ...m },
        {
          path: limb(ex + (hx - ex) * 0.5, y(-52), ex + (hx - ex) * 0.72, y(-45), 14.6, 14.6),
          ...(far ? { base: '#2a2e42', shade: '#121424' } : IRON),
        },
        { path: oval(hx + 1, hy + 4, 15, 13), ...m },
      ],
      3,
    );
    for (let i = -1; i <= 2; i++)
      line(
        ctx,
        [
          [hx - 5 + i * 6, hy + 8],
          [hx - 4 + i * 6, hy + 15],
        ],
        2,
        '#070912',
      );
    chain(hx - 10 * d, y(-44), 6, -d * 0.6, far ? 1.4 : 0);
  };
  draw(ctx, leg(Math.PI, true), 3);
  arm(true);
  draw(ctx, leg(0, false), 3);
  // Gövde
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-38, y(-92)],
            [-14, y(-110)],
            [16, y(-110)],
            [40, y(-92)],
            [36, y(-64)],
            [22, y(-42)],
            [-22, y(-42)],
            [-35, y(-64)],
          ],
          0.9,
        ),
        ...SKIN,
        off: [-3, -4],
      },
      {
        path: blob(
          [
            [-24, y(-44)],
            [24, y(-44)],
            [20, y(-24)],
            [8, y(-14)],
            [0, y(-26)],
            [-9, y(-12)],
            [-20, y(-24)],
          ],
          0.45,
        ),
        base: '#4a2b22',
        shade: '#20100c',
        light: '#74483a',
      },
      { path: limb(-26, y(-46), 26, y(-46), 5.4, 5.4), ...IRON },
    ],
    3,
  );
  draw(ctx, [{ path: oval(1, y(-46), 8, 7.4), ...GOLD }], 2.4);
  // Kaslar ve kor çatlakları
  line(
    ctx,
    [
      [-22, y(-82)],
      [-8, y(-76)],
      [1, y(-80)],
      [11, y(-76)],
      [25, y(-82)],
    ],
    2.4,
    '#2f0716',
  );
  line(
    ctx,
    [
      [1, y(-80)],
      [1, y(-54)],
    ],
    2,
    '#2f0716',
  );
  crack(ctx, [
    [-27, y(-99)],
    [-20, y(-92)],
    [-23, y(-86)],
    [-14, y(-80)],
  ]);
  crack(ctx, [
    [12, y(-68)],
    [19, y(-64)],
    [16, y(-58)],
    [24, y(-54)],
  ]);
  crack(ctx, [
    [22, y(-102)],
    [27, y(-94)],
    [24, y(-88)],
  ]);
  crack(ctx, [
    [-12, y(-70)],
    [-18, y(-62)],
    [-15, y(-56)],
  ]);
  // Göğse çapraz zincir
  for (let i = 0; i < 9; i++) {
    const k = i / 8;
    const x = -30 + k * 54;
    const yy = y(-103 + k * 48 + Math.sin(k * Math.PI) * 5);
    ctx.save();
    ctx.translate(x, yy);
    ctx.rotate(0.72);
    for (const [w, c] of [
      [5.4, '#070912'],
      [2.6, i % 2 ? '#8b93b0' : '#646c8a'],
    ] as [number, string][]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.stroke(oval(0, 0, 5, i % 2 ? 1.8 : 3.6));
    }
    ctx.restore();
  }
  // Boynuzlar (biri kırık) ve maske
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [14, y(-126)],
            [26, y(-132)],
            [36, y(-146)],
            [40, y(-160)],
            [28, y(-152)],
            [17, y(-142)],
            [8, y(-134)],
          ],
          0.8,
        ),
        ...BONE,
      },
      {
        path: blob(
          [
            [-12, y(-126)],
            [-24, y(-131)],
            [-31, y(-141)],
            [-26, y(-144)],
            [-20, y(-140)],
            [-17, y(-144)],
            [-6, y(-134)],
          ],
          0.5,
        ),
        ...BONE,
      },
    ],
    2.8,
  );
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-17, y(-108)],
            [-19, y(-126)],
            [0, y(-138)],
            [20, y(-126)],
            [20, y(-108)],
            [12, y(-97)],
            [-8, y(-97)],
          ],
          0.85,
        ),
        ...IRON,
        off: [-2.4, -3],
      },
    ],
    2.8,
  );
  ctx.fillStyle = '#0d0a14';
  ctx.fill(
    poly([
      [-13, y(-121)],
      [17, y(-121)],
      [15, y(-112)],
      [5, y(-110)],
      [2, y(-104)],
      [-1, y(-110)],
      [-11, y(-112)],
    ]),
  );
  eye(ctx, -4.6, y(-116), 5, 5, 1.6);
  eye(ctx, 10, y(-116), 4.6, 5, -1.5);
  for (let i = 0; i < 4; i++)
    line(
      ctx,
      [
        [-6 + i * 5.4, y(-105)],
        [-5.6 + i * 5.2, y(-99)],
      ],
      2,
      '#0d0a14',
    );
  line(
    ctx,
    [
      [1, y(-137)],
      [1, y(-123)],
    ],
    2.2,
    '#1b1e30',
  );
  // Omuzluklar
  for (const d of [-1, 1]) {
    draw(
      ctx,
      [
        {
          path: poly([
            [d * 50, y(-118)],
            [d * 44, y(-104)],
            [d * 34, y(-108)],
          ]),
          ...BONE,
        },
        {
          path: poly([
            [d * 62, y(-100)],
            [d * 50, y(-100)],
            [d * 50, y(-90)],
          ]),
          ...BONE,
        },
        {
          path: blob(
            [
              [d * 28, y(-94)],
              [d * 32, y(-110)],
              [d * 46, y(-112)],
              [d * 56, y(-100)],
              [d * 54, y(-86)],
              [d * 40, y(-82)],
            ],
            0.9,
          ),
          ...IRON,
          off: [-2.4, -3],
        },
      ],
      2.8,
    );
  }
  arm(false);
}

/** Kanatlı Dehşet: havada süzülen gölge ejderi. ~150 birim yüksek, ~250 geniş. */
export function terror(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const f = Math.sin(a);
  const y = (v: number): number => v + f * 5;
  const BODY = { base: '#3a1f55', shade: '#150a26', light: '#5f3a86' };
  const MEM = { base: '#6a1c44', shade: '#2c0a22', light: '#93305a' };
  const wing = (d: number, far: boolean): void => {
    const up = -f * 26;
    const X = (v: number): number => d * v;
    const tip: Pt = [X(118), y(-112) + up];
    const mid: Pt = [X(62), y(-138) + up * 0.6];
    const m = far ? { base: '#451230', shade: '#1f0718' } : MEM;
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [X(12), y(-92)],
              mid,
              tip,
              [X(108), y(-78) + up * 0.85],
              [X(92), y(-88) + up * 0.7],
              [X(82), y(-56) + up * 0.55],
              [X(62), y(-72) + up * 0.4],
              [X(48), y(-42) + up * 0.25],
              [X(32), y(-62) + up * 0.15],
              [X(14), y(-58)],
            ],
            0.42,
          ),
          ...m,
          off: [-d * 2, -4],
        },
      ],
      2.8,
    );
    const bone = far ? '#2a1640' : BODY.base;
    for (const [p, q] of [
      [mid, tip],
      [mid, [X(94), y(-86) + up * 0.7] as Pt],
      [mid, [X(63), y(-70) + up * 0.4] as Pt],
      [mid, [X(33), y(-62) + up * 0.15] as Pt],
    ]) {
      line(ctx, [p, q], 6, '#070912');
      line(ctx, [p, q], 3, bone);
    }
    line(ctx, [[X(12), y(-92)], mid], 9, '#070912');
    line(ctx, [[X(12), y(-92)], mid], 5.4, bone);
    draw(
      ctx,
      [
        {
          path: poly([
            [mid[0] - X(4), mid[1] + 2],
            [mid[0] + X(2), mid[1] - 15],
            [mid[0] + X(6), mid[1] + 2],
          ]),
          ...BONE,
        },
      ],
      2.2,
    );
  };
  wing(1, true);
  // Kuyruk
  const tail: Pt[] = [];
  for (let i = 0; i <= 8; i++)
    tail.push([-4 - i * 8 + Math.sin(a - i * 0.5) * i, y(-40) + i * 4.6 - (i > 5 ? (i - 5) * 9 : 0)]);
  line(ctx, tail, 17, '#070912');
  line(ctx, tail, 11.5, BODY.base);
  const te = tail[8];
  draw(
    ctx,
    [
      {
        path: poly([
          [te[0] + 4, te[1] + 7],
          [te[0] - 18, te[1] - 8],
          [te[0] - 2, te[1] - 14],
        ]),
        ...BONE,
      },
    ],
    2.4,
  );
  // Gövde
  draw(
    ctx,
    [
      { path: limb(12, y(-48), 18 + f * 3, y(-22), 8, 5), ...BODY },
      { path: limb(-9, y(-46), -6 + f * 3, y(-18), 8.6, 5.4), ...BODY },
      {
        path: blob(
          [
            [-20, y(-88)],
            [-4, y(-104)],
            [18, y(-100)],
            [28, y(-80)],
            [22, y(-54)],
            [4, y(-38)],
            [-14, y(-46)],
            [-24, y(-66)],
          ],
          0.95,
        ),
        ...BODY,
        off: [-3, -4],
      },
    ],
    2.8,
  );
  for (const [fx, fy] of [
    [18 + f * 3, -22],
    [-6 + f * 3, -18],
  ] as Pt[])
    for (const d of [0.3, 0.9, 1.5, 2.1]) {
      line(
        ctx,
        [
          [fx, y(fy)],
          [fx + Math.cos(d) * 11, y(fy) + Math.sin(d) * 11],
        ],
        4.6,
        '#070912',
      );
      line(
        ctx,
        [
          [fx, y(fy)],
          [fx + Math.cos(d) * 11, y(fy) + Math.sin(d) * 11],
        ],
        2.4,
        '#fff3d8',
      );
    }
  // Göğüste çekirdek ve kaburga
  for (let i = 0; i < 4; i++)
    line(
      ctx,
      [
        [-10 + i * 1.5, y(-82 + i * 9)],
        [6, y(-78 + i * 9)],
        [20 - i * 1.5, y(-83 + i * 9)],
      ],
      2,
      '#150a26',
    );
  glow(ctx, oval(6, y(-72), 8 + f * 1.2, 9.4 + f * 1.2), '#ff8ad0', '#ff1f8a', 22);
  glow(ctx, oval(6, y(-72), 4), '#fff0fa', '#ff8ad0', 8);
  wing(-1, false);
  // Boyun ve kafa
  draw(ctx, [{ path: limb(10, y(-98), 24, y(-122), 11, 9), ...BODY }], 2.8);
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [18, y(-136)],
            [8, y(-150)],
            [-8, y(-158)],
            [2, y(-144)],
            [12, y(-130)],
          ],
          0.8,
        ),
        ...BONE,
      },
      {
        path: blob(
          [
            [30, y(-138)],
            [28, y(-154)],
            [18, y(-168)],
            [36, y(-158)],
            [40, y(-140)],
          ],
          0.8,
        ),
        ...BONE,
      },
      {
        path: blob(
          [
            [10, y(-124)],
            [16, y(-138)],
            [32, y(-142)],
            [48, y(-134)],
            [66, y(-122)],
            [62, y(-114)],
            [44, y(-112)],
            [24, y(-110)],
          ],
          0.8,
        ),
        ...BODY,
        off: [-2, -3.4],
      },
    ],
    2.8,
  );
  eye(ctx, 32, y(-128), 6, 6.4, 2, '#ff1f6a', '#ffd0e4');
  eye(ctx, 45, y(-128), 4, 5, -0.8, '#ff1f6a', '#ffd0e4');
  glow(ctx, oval(22, y(-132), 2.2), '#ffd0e4', '#ff1f6a', 6);
  ctx.fillStyle = '#fff4dc';
  for (let i = 0; i < 6; i++)
    ctx.fill(
      poly([
        [28 + i * 5.6, y(-113.4 - i * 0.5)],
        [32.4 + i * 5.6, y(-113.6 - i * 0.5)],
        [30 + i * 5.6, y(-106 - i * 0.4)],
      ]),
    );
}

/** Kızıl Kral: boynuz taçlı zırhlı hükümdar, alevli büyük kılıç. ~175 birim. */
export function king(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v - Math.abs(s) * 2.4;
  const PLATE = { base: '#5d1322', shade: '#220610', light: '#8d2636' };
  const BLACK = { base: '#2b2636', shade: '#100d18', light: '#4b4460' };
  const FAR = { base: '#1c1826', shade: '#0b0912' };
  // Pelerin
  const w = (k: number): number => Math.sin(a - k * 2) * 4 * k;
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-24, y(-124)],
            [22, y(-124)],
            [34, y(-80)],
            [40 + w(0.6), -24],
            [34 + w(1), -2],
            [22 + w(0.8), -14],
            [10 + w(1), 0],
            [-4 + w(0.9), -12],
            [-18 + w(1.1), 1],
            [-30 + w(0.9), -12],
            [-46 + w(1.2), -2],
            [-44 + w(0.7), -40],
            [-34, y(-90)],
          ],
          0.5,
        ),
        base: '#8c1420',
        shade: '#3a0610',
        light: '#c42a28',
        off: [3, -4],
      },
    ],
    2.8,
  );
  const leg = (ph: number, far: boolean): Part[] => {
    const f = Math.sin(a + ph) * 6;
    const lift = Math.max(0, Math.cos(a + ph)) * 5;
    const hx = far ? 13 : -12;
    const m = far ? FAR : BLACK;
    return [
      { path: limb(hx, -62, hx + f * 0.5, -36 - lift, 12, 9.4), ...m },
      { path: limb(hx + f * 0.5, -36 - lift, hx + f, -9 - lift, 9.6, 8), ...(far ? FAR : PLATE) },
      { path: oval(hx + f * 0.5 + 1, -37 - lift, 8, 7.4), ...(far ? BLACK : GOLD) },
      {
        path: blob(
          [
            [hx + f - 10, 0 - lift],
            [hx + f - 8, -10 - lift],
            [hx + f + 8, -10 - lift],
            [hx + f + 18, -2 - lift],
            [hx + f + 8, 1 - lift],
          ],
          0.7,
        ),
        ...m,
      },
    ];
  };
  draw(ctx, leg(Math.PI, true), 2.8);
  // Uzak el ve büyük kılıç
  const hx = 46 + s * 3;
  const hy = y(-74 + s * 2);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-1.22 + s * 0.04);
  ctx.save();
  ctx.shadowColor = '#ff4a12';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#ff5a1a';
  ctx.fill(
    blob(
      [
        [14, -9],
        [50, -12],
        [92, -8],
        [112, 0],
        [92, 8],
        [50, 12],
        [14, 9],
      ],
      0.6,
    ),
  );
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.translate(26 + i * 17, -9 + Math.sin(a + i) * 1.5);
    ctx.rotate(1.22);
    flame(ctx, 0, 0, 6.4 - i * 0.5, (t + i * 0.23) % 1);
    ctx.restore();
  }
  draw(
    ctx,
    [
      {
        path: poly([
          [12, -7],
          [92, -6.4],
          [110, 0],
          [92, 6.4],
          [12, 7],
        ]),
        base: '#ffcf7a',
        shade: '#e0561c',
        light: '#fff6d0',
        off: [0, -5],
      },
    ],
    2.2,
  );
  line(
    ctx,
    [
      [16, 0],
      [96, 0],
    ],
    2,
    '#b3310f',
  );
  draw(
    ctx,
    [
      { path: limb(-18, 0, 10, 0, 3.6, 3.6), base: '#3a2630', shade: '#170d14' },
      {
        path: blob(
          [
            [8, -4],
            [5, -20],
            [13, -15],
            [15, 0],
            [13, 15],
            [5, 20],
            [8, 4],
          ],
          0.6,
        ),
        ...GOLD,
      },
      { path: oval(-20, 0, 5), ...GOLD },
    ],
    2.4,
  );
  ctx.restore();
  draw(
    ctx,
    [
      { path: limb(28, y(-112), 42, y(-92), 10, 8.4), ...FAR },
      { path: limb(42, y(-92), hx, hy, 8.4, 8), ...BLACK },
      { path: oval(hx, hy, 9), ...PLATE },
    ],
    2.8,
  );
  draw(ctx, leg(0, false), 2.8);
  // Gövde
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-20, y(-74)],
            [20, y(-74)],
            [28, y(-50)],
            [14, y(-42)],
            [2, y(-52)],
            [-12, y(-40)],
            [-27, y(-50)],
          ],
          0.4,
        ),
        ...PLATE,
      },
      {
        path: blob(
          [
            [-28, y(-114)],
            [-12, y(-128)],
            [14, y(-128)],
            [30, y(-114)],
            [26, y(-92)],
            [17, y(-74)],
            [-17, y(-74)],
            [-26, y(-92)],
          ],
          0.8,
        ),
        ...PLATE,
        off: [-3, -4],
      },
      { path: limb(-19, y(-73), 19, y(-73), 4.6, 4.6), ...GOLD },
    ],
    2.8,
  );
  line(
    ctx,
    [
      [-22, y(-112)],
      [0, y(-98)],
      [24, y(-112)],
    ],
    3.2,
    GOLD.base,
  );
  line(
    ctx,
    [
      [0, y(-98)],
      [0, y(-78)],
    ],
    2,
    '#220610',
  );
  line(
    ctx,
    [
      [-14, y(-86)],
      [0, y(-82)],
      [15, y(-86)],
    ],
    2,
    '#220610',
  );
  glow(
    ctx,
    poly([
      [1, y(-110)],
      [8, y(-100)],
      [1, y(-90)],
      [-6, y(-100)],
    ]),
    '#ffe2a0',
    '#ff3a10',
    16,
  );
  // Baş: miğfer, boynuz taç
  const horn = (d: number): Part => ({
    path: blob(
      [
        [d * 11 + 2, y(-148)],
        [d * 24 + 2, y(-154)],
        [d * 33 + 2, y(-168)],
        [d * 30 + 2, y(-184)],
        [d * 25 + 2, y(-170)],
        [d * 16 + 2, y(-161)],
        [d * 6 + 2, y(-157)],
      ],
      0.85,
    ),
    ...BONE,
  });
  draw(ctx, [horn(1), horn(-1)], 2.6);
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-13, y(-130)],
            [-15, y(-146)],
            [2, y(-158)],
            [19, y(-146)],
            [18, y(-130)],
            [10, y(-121)],
            [-5, y(-121)],
          ],
          0.85,
        ),
        ...BLACK,
        off: [-2.4, -3],
      },
    ],
    2.6,
  );
  // Altın taç
  draw(
    ctx,
    [
      {
        path: poly([
          [-15, y(-147)],
          [-16, y(-160)],
          [-8, y(-153)],
          [2, y(-168)],
          [12, y(-153)],
          [20, y(-160)],
          [19, y(-147)],
          [2, y(-151)],
        ]),
        ...GOLD,
      },
    ],
    2.4,
  );
  glow(ctx, oval(2, y(-155), 2.8), '#ffd9d0', '#ff2030', 8);
  ctx.fillStyle = '#08060d';
  ctx.fill(
    poly([
      [-10, y(-142)],
      [17, y(-142)],
      [15, y(-134)],
      [6, y(-132)],
      [4, y(-123)],
      [1, y(-132)],
      [-8, y(-134)],
    ]),
  );
  eye(ctx, -2.4, y(-138), 4.6, 4.4, 1.5, '#ff2a10', '#ffe08a');
  eye(ctx, 10.6, y(-138), 4.2, 4.4, -1.4, '#ff2a10', '#ffe08a');
  // Omuzluklar ve yakın kol
  for (const d of [1, -1]) {
    draw(
      ctx,
      [
        {
          path: poly([
            [d * 36, y(-136)],
            [d * 33, y(-122)],
            [d * 23, y(-126)],
          ]),
          ...GOLD,
        },
        {
          path: poly([
            [d * 49, y(-126)],
            [d * 41, y(-117)],
            [d * 34, y(-124)],
          ]),
          ...GOLD,
        },
        {
          path: blob(
            [
              [d * 18, y(-116)],
              [d * 22, y(-128)],
              [d * 36, y(-127)],
              [d * 44, y(-114)],
              [d * 38, y(-103)],
              [d * 24, y(-104)],
            ],
            0.9,
          ),
          ...PLATE,
          off: [-2, -3],
        },
      ],
      2.6,
    );
    line(
      ctx,
      [
        [d * 40, y(-105)],
        [d * 31, y(-103)],
        [d * 23, y(-106)],
      ],
      2.6,
      GOLD.base,
    );
  }
  draw(
    ctx,
    [
      { path: limb(-32, y(-104), -40 - s * 2, y(-84), 9, 8), ...BLACK },
      { path: limb(-40 - s * 2, y(-84), -35 - s * 5, y(-62), 8, 7.4), ...PLATE },
      { path: oval(-34 - s * 5, y(-58), 8), ...BLACK },
    ],
    2.8,
  );
}
