import type { CardId } from '../config';
import { EVO_ICONS } from './hazards';
import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Pt } from './pen';

/** Ganimet, büyü parçaları ve kart simgeleri. (0,0) ortası. */

export function crystal(ctx: Ctx, big: boolean): void {
  const w = big ? 8 : 5;
  const h = big ? 13 : 8;
  const [halo, a, b, c, d] = big
    ? ['#a24bff', '#e9d2ff', '#b36bff', '#7a2fe0', '#4a1599']
    : ['#1f9bff', '#d9f6ff', '#56c4ff', '#1f7fe0', '#12479a'];
  const out = poly([
    [0, -h],
    [w, -h * 0.25],
    [0, h],
    [-w, -h * 0.25],
  ]);
  ctx.save();
  ctx.shadowColor = halo;
  ctx.shadowBlur = big ? 12 : 8;
  ctx.fillStyle = halo;
  ctx.fill(out);
  ctx.fill(out);
  ctx.restore();
  ctx.fillStyle = c;
  ctx.fill(out);
  ctx.fillStyle = b;
  ctx.fill(
    poly([
      [0, -h],
      [-w, -h * 0.25],
      [0, h * 0.1],
      [w, -h * 0.25],
    ]),
  );
  ctx.fillStyle = a;
  ctx.fill(
    poly([
      [0, -h],
      [-w, -h * 0.25],
      [-w * 0.1, h * 0.05],
      [0, -h * 0.4],
    ]),
  );
  ctx.fillStyle = d;
  ctx.fill(
    poly([
      [w, -h * 0.25],
      [0, h],
      [0, h * 0.1],
    ]),
  );
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.9;
  ctx.lineJoin = 'round';
  ctx.stroke(out);
}

export function healOrb(ctx: Ctx): void {
  const h = blob(
    [
      [0, 10],
      [-10, 0],
      [-9, -8],
      [-3, -9],
      [0, -5],
      [3, -9],
      [9, -8],
      [10, 0],
    ],
    0.85,
  );
  glow(ctx, h, '#ff4a5e', '#ff2a4a', 12);
  draw(ctx, [{ path: h, base: '#ff4a5e', shade: '#a3142c', light: '#ff9a9a' }], 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fill(oval(-4.5, -4.5, 2, 1.5, -0.6));
}

export function coin(ctx: Ctx): void {
  draw(ctx, [{ path: oval(0, 0, 7.5, 8), base: '#f2bf55', shade: '#94631f', light: '#fff0b4' }], 1.7);
  ctx.strokeStyle = '#94631f';
  ctx.lineWidth = 1.1;
  ctx.stroke(oval(0, 0, 4.8, 5.3));
  line(
    ctx,
    [
      [0, -3],
      [2.2, 0],
      [0, 3],
      [-2.2, 0],
      [0, -3],
    ],
    1.2,
    '#94631f',
  );
}

export function chest(ctx: Ctx): void {
  const WOOD = { base: '#5a3350', shade: '#2a1428', light: '#84507a' };
  const GOLD = { base: '#e9b64f', shade: '#94631f', light: '#fff0b4' };
  glow(ctx, oval(0, 2, 19, 13), 'rgba(80,220,255,0.35)', '#2be0ff', 18);
  draw(
    ctx,
    [
      {
        path: poly([
          [-20, -2],
          [20, -2],
          [18, 16],
          [-18, 16],
        ]),
        ...WOOD,
      },
      {
        path: blob(
          [
            [-21, -2],
            [-19, -13],
            [0, -18],
            [19, -13],
            [21, -2],
          ],
          0.6,
        ),
        ...WOOD,
      },
    ],
    2.2,
  );
  for (const x of [-14, 14])
    line(
      ctx,
      [
        [x, -14],
        [x, 15],
      ],
      4,
      GOLD.base,
    );
  line(
    ctx,
    [
      [-20, -2],
      [20, -2],
    ],
    3.4,
    GOLD.base,
  );
  line(
    ctx,
    [
      [-20, -1],
      [20, -1],
    ],
    1,
    GOLD.shade,
  );
  draw(
    ctx,
    [
      {
        path: poly([
          [-6, -7],
          [6, -7],
          [5, 5],
          [0, 8],
          [-5, 5],
        ]),
        ...GOLD,
      },
    ],
    1.7,
  );
  glow(
    ctx,
    poly([
      [0, -5],
      [3.4, 0],
      [0, 5],
      [-3.4, 0],
    ]),
    '#d9fdff',
    '#2be0ff',
    9,
  );
}

/** Rün kalkanının dönen parçası. */
export function shard(ctx: Ctx): void {
  const p = poly([
    [0, -15],
    [6.5, -4],
    [4, 13],
    [-4, 13],
    [-6.5, -4],
  ]);
  glow(ctx, p, '#1a9be0', '#1fd0ff', 11);
  draw(
    ctx,
    [{ path: p, base: '#8fe9ff', shade: '#1f76b8', light: '#f2feff', off: [-2, -2] }],
    1.4,
    '#0a2440',
  );
  line(
    ctx,
    [
      [-2, -5],
      [2, -1],
      [-2, 3],
      [2, 7],
    ],
    1.3,
    '#0f4f86',
  );
}

// ---------- Tek renkli efekt parçaları (tint ile boyanır) ----------
export function softDot(ctx: Ctx, r: number, stops: readonly [number, number][]): void {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
}

export function star(ctx: Ctx, r: number): void {
  softDot(ctx, r, [
    [0, 0.9],
    [0.3, 0.35],
    [1, 0],
  ]);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const l = i % 2 ? r * 0.55 : r * 0.98;
    ctx.fill(
      poly([
        [-l, 0],
        [0, -r * 0.09],
        [l, 0],
        [0, r * 0.09],
      ]),
    );
    ctx.restore();
  }
}

/** Yıldırım: alt ucu (0,0)'da, yukarı 330 birim. */
export function bolt(ctx: Ctx, v: number): void {
  let s = 17 + v * 31;
  const rnd = (): number => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const main: Pt[] = [];
  for (let i = 0; i <= 12; i++) main.push([i === 0 ? 0 : (rnd() - 0.5) * 34, -i * 27.5]);
  const fork = (i: number, d: number): Pt[] => [
    main[i],
    [main[i][0] + d * 13, main[i][1] + 14],
    [main[i][0] + d * 12, main[i][1] + 27],
    [main[i][0] + d * 24, main[i][1] + 44],
  ];
  const all = [main, fork(4, v ? -1 : 1), fork(7, v ? 1 : -1)];
  ctx.save();
  ctx.shadowColor = '#22b8ff';
  ctx.shadowBlur = 16;
  for (const l of all) line(ctx, l, 6, '#2aa8ff');
  ctx.restore();
  for (const l of all) line(ctx, l, 4, '#9fefff');
  line(ctx, main, 2, '#ffffff');
}

// ---------- Kart simgeleri: 64x64 ----------
const CY = '#7df3ff';
const STEEL = { base: '#a9bbdd', shade: '#4d5d83', light: '#f0f6ff' };
const GOLD = { base: '#e9b64f', shade: '#94631f', light: '#fff0b4' };

function blade(ctx: Ctx, len = 40, w = 5): void {
  draw(
    ctx,
    [
      {
        path: poly([
          [0, -w],
          [len - 8, -w * 0.9],
          [len, 0],
          [len - 8, w * 0.9],
          [0, w],
        ]),
        base: '#e4f6ff',
        shade: '#6fa6dc',
        off: [0, -w],
      },
    ],
    1.8,
  );
  draw(
    ctx,
    [
      { path: limb(-12, 0, -2, 0, 2.6, 2.6), base: '#7a4a2c', shade: '#40240f' },
      { path: limb(-1, -9, -1, 9, 2.4, 2.4), ...GOLD },
      { path: oval(-14, 0, 3.4), ...GOLD },
    ],
    1.7,
  );
}

function arcs(ctx: Ctx, list: [number, number, number, number, string][]): void {
  ctx.lineCap = 'round';
  for (const [r, a, b, w, c] of list) {
    ctx.save();
    ctx.shadowColor = '#22c8ff';
    ctx.shadowBlur = 7;
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, r, a, b);
    ctx.stroke();
    ctx.restore();
  }
}

const boot: Pt[] = [
  [-8, -18],
  [6, -18],
  [6, 0],
  [17, 6],
  [18, 14],
  [-9, 14],
];

export const ICONS: Record<CardId | 'heal' | 'chest' | 'ult' | 'boss' | 'clock', (ctx: Ctx) => void> = {
  // Boynuzlu, taçlı kafatası
  boss(ctx) {
    for (const s of [-1, 1]) {
      const horn = blob([
        [s * 9, -9],
        [s * 21, -13],
        [s * 27, -27],
        [s * 21, -20],
        [s * 11, -18],
      ]);
      draw(ctx, [{ path: horn, base: '#c9b48e', shade: '#7a5a44', off: [0, 3] }], 2);
    }
    const skull = blob([
      [0, -20],
      [15, -14],
      [18, 0],
      [11, 9],
      [9, 20],
      [-9, 20],
      [-11, 9],
      [-18, 0],
      [-15, -14],
    ]);
    draw(ctx, [{ path: skull, base: '#f4ead6', shade: '#b79f92', off: [0, 4] }], 2.2);
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#1a0710';
      ctx.fill(
        poly([
          [s * 3, 1],
          [s * 13, -6],
          [s * 13, 3],
          [s * 6, 6],
        ]),
      );
      glow(ctx, oval(s * 8.4, 0.4, 2.4, 2), '#ff6a3a', '#ff2a1a', 7);
    }
    ctx.fillStyle = '#1a0710';
    ctx.fill(
      poly([
        [0, 5],
        [3, 11],
        [-3, 11],
      ]),
    );
    for (const x of [-5, 0, 5]) ctx.fillRect(x - 0.7, 14, 1.4, 6);
    const crown = poly([
      [-14, -14],
      [-16, -26],
      [-8, -20],
      [0, -30],
      [8, -20],
      [16, -26],
      [14, -14],
    ]);
    draw(ctx, [{ path: crown, base: '#ffd45e', shade: '#c27a22', off: [0, 4] }], 2);
    glow(ctx, oval(0, -18, 2.6), '#ff5a4a', '#ff2a1a', 6);
  },
  // Kum saati
  clock(ctx) {
    const glass = blob(
      [
        [-14, -20],
        [14, -20],
        [11, -8],
        [2, 0],
        [11, 8],
        [14, 20],
        [-14, 20],
        [-11, 8],
        [-2, 0],
        [-11, -8],
      ],
      0.55,
    );
    draw(ctx, [{ path: glass, base: '#cfeaf6', shade: '#7fb3d0', off: [3, 2] }], 2);
    ctx.save();
    ctx.clip(glass);
    glow(
      ctx,
      poly([
        [-12, -11],
        [12, -11],
        [0, 1],
      ]),
      '#ff8a4a',
      '#ff5a2a',
      5,
    );
    glow(
      ctx,
      poly([
        [-14, 21],
        [0, 8],
        [14, 21],
      ]),
      '#ff8a4a',
      '#ff5a2a',
      5,
    );
    ctx.fillStyle = '#ff9a5a';
    ctx.fillRect(-0.8, 0, 1.6, 12);
    ctx.restore();
    for (const y of [-24, 24])
      draw(ctx, [{ path: limb(-15, y, 15, y, 3.6, 3.6), base: '#ffd45e', shade: '#c27a22', off: [0, 2] }], 2);
  },
  // Uyanan göz: ışınların ortasında dikey gözbebeği
  ult(ctx) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const l = i % 2 ? 29 : 24;
      const s = Math.sin(a);
      const c = Math.cos(a);
      glow(
        ctx,
        poly([
          [c * l, s * l],
          [c * 12 - s * 2.6, s * 12 + c * 2.6],
          [c * 12 + s * 2.6, s * 12 - c * 2.6],
        ]),
        '#7df3ff',
        CY,
        7,
      );
    }
    const lens = new Path2D('M-24 0 Q0 -19 24 0 Q0 19 -24 0 Z');
    draw(ctx, [{ path: lens, base: '#f2fbff', shade: '#a9c6e6', off: [0, 3] }], 2);
    ctx.save();
    ctx.clip(lens);
    ctx.fillStyle = '#06336a';
    ctx.fill(oval(0, 0, 10.5, 12));
    ctx.fillStyle = '#1fb4ee';
    ctx.fill(oval(0, 1, 8.4, 9.6));
    glow(ctx, oval(0, 4.4, 5, 4), '#a9fbff', CY, 6);
    ctx.fillStyle = '#020813';
    ctx.fill(oval(0, 0, 2.3, 8));
    ctx.fillStyle = '#fff';
    ctx.fill(oval(-3.6, -4, 2.3, 2.6));
    ctx.restore();
  },
  edge(ctx) {
    ctx.rotate(-Math.PI / 4);
    ctx.translate(-13, 0);
    blade(ctx, 42, 6);
    glow(ctx, oval(26, -9, 1.8), '#fff', CY, 6);
    line(
      ctx,
      [
        [34, -13],
        [34, -7],
      ],
      1.6,
      '#fff',
    );
    line(
      ctx,
      [
        [31, -10],
        [37, -10],
      ],
      1.6,
      '#fff',
    );
  },
  crit(ctx) {
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [-23, 0],
              [-10, -13],
              [10, -13],
              [23, 0],
              [10, 13],
              [-10, 13],
            ],
            0.7,
          ),
          base: '#ffe9d6',
          shade: '#c98a72',
        },
      ],
      2.2,
    );
    glow(ctx, oval(0, 0, 9.5), '#ff4a2e', '#ff2a10', 9);
    ctx.fillStyle = '#25040d';
    ctx.fill(
      poly([
        [0, -9],
        [3.4, 0],
        [0, 9],
        [-3.4, 0],
      ]),
    );
    ctx.fillStyle = '#fff';
    ctx.fill(oval(-3.4, -4, 1.8));
  },
  swift(ctx) {
    for (const [y, x, l] of [
      [-12, -23, 24],
      [0, -27, 20],
      [12, -23, 24],
    ])
      line(
        ctx,
        [
          [x, y],
          [x + l, y],
        ],
        3,
        'rgba(125,243,255,0.75)',
      );
    ctx.rotate(-0.22);
    ctx.translate(-2, 1);
    blade(ctx, 30, 5.4);
  },
  reach(ctx) {
    ctx.translate(-9, 13);
    arcs(ctx, [
      [34, -1.75, 0.15, 6, '#e8fdff'],
      [25, -1.6, 0, 4, CY],
      [17, -1.45, -0.1, 3, '#2b9be0'],
    ]);
    line(
      ctx,
      [
        [-6, 6],
        [13, -13],
      ],
      3,
      '#fff',
    );
    draw(
      ctx,
      [
        {
          path: poly([
            [17, -17],
            [15, -7],
            [7, -15],
          ]),
          base: '#ffffff',
          shade: '#9ac6e8',
        },
      ],
      1.4,
    );
  },
  twin(ctx) {
    for (const d of [1, -1]) {
      ctx.save();
      ctx.scale(d, 1);
      ctx.rotate(-Math.PI / 4);
      ctx.translate(-15, 0);
      blade(ctx, 38, 4.6);
      ctx.restore();
    }
  },
  whirl(ctx) {
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 3);
      arcs(ctx, [
        [22, -1.35, 0.35, 6.4, '#e8fdff'],
        [14.5, -1.2, 0.3, 3.6, '#38b6f0'],
      ]);
      ctx.restore();
    }
    glow(ctx, oval(0, 0, 4.4), '#fff', CY, 9);
  },
  wave(ctx) {
    ctx.translate(-22, 0);
    arcs(ctx, [
      [20, -0.8, 0.8, 3, '#1f74c0'],
      [30, -0.8, 0.8, 4.4, '#38b6f0'],
      [41, -0.82, 0.82, 7, '#e8fdff'],
    ]);
  },
  bolt(ctx) {
    const p = poly([
      [5, -25],
      [-15, 4],
      [-3, 4],
      [-7, 25],
      [15, -7],
      [2, -7],
    ]);
    glow(ctx, p, '#7fe6ff', '#22b8ff', 13);
    draw(ctx, [{ path: p, base: '#e8fdff', shade: '#55b8ee', light: '#ffffff' }], 1.9);
  },
  orbit(ctx) {
    ctx.strokeStyle = 'rgba(125,243,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke(oval(0, 0, 19));
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i * TAU) / 3);
      ctx.translate(0, -19);
      ctx.scale(0.68, 0.68);
      shard(ctx);
      ctx.restore();
    }
    draw(ctx, [{ path: oval(0, 0, 5), ...STEEL }], 1.7);
  },
  dash(ctx) {
    for (const [i, a] of [
      [-2, 0.3],
      [-1, 0.55],
      [0, 1],
    ] as Pt[]) {
      ctx.globalAlpha = a;
      ctx.save();
      ctx.translate(6 + i * 12, 0);
      draw(
        ctx,
        [
          {
            path: poly([
              [-8, -16],
              [2, -16],
              [14, 0],
              [2, 16],
              [-8, 16],
              [4, 0],
            ]),
            base: i === 0 ? '#e8fdff' : '#38b6f0',
            shade: '#1f74c0',
          },
        ],
        1.8,
      );
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },
  vigor(ctx) {
    ctx.scale(2, 2);
    healOrb(ctx);
  },
  regen(ctx) {
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [0, -23],
              [12, -3],
              [13, 9],
              [0, 20],
              [-13, 9],
              [-12, -3],
            ],
            0.75,
          ),
          base: '#e0303f',
          shade: '#7a0f22',
          light: '#ff8272',
        },
      ],
      2.2,
    );
    line(
      ctx,
      [
        [0, -1],
        [0, 13],
      ],
      4.4,
      '#fff',
    );
    line(
      ctx,
      [
        [-7, 6],
        [7, 6],
      ],
      4.4,
      '#fff',
    );
  },
  armor(ctx) {
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [0, -22],
              [18, -15],
              [17, 5],
              [0, 23],
              [-17, 5],
              [-18, -15],
            ],
            0.45,
          ),
          ...STEEL,
          off: [-3, -3],
        },
      ],
      2.3,
    );
    draw(
      ctx,
      [
        {
          path: blob(
            [
              [0, -13],
              [10, -9],
              [9.5, 3],
              [0, 13],
              [-9.5, 3],
              [-10, -9],
            ],
            0.45,
          ),
          ...GOLD,
        },
      ],
      1.6,
    );
    glow(
      ctx,
      poly([
        [0, -6],
        [4.6, 0],
        [0, 6],
        [-4.6, 0],
      ]),
      '#d9fdff',
      '#2be0ff',
      8,
    );
  },
  boots(ctx) {
    ctx.translate(-3, 2);
    draw(
      ctx,
      [
        {
          path: poly([
            [-9, -10],
            [-27, -17],
            [-21, -9],
            [-26, -6],
            [-19, -2],
            [-22, 3],
            [-9, 2],
          ]),
          base: '#f0f6ff',
          shade: '#8fa6cf',
        },
      ],
      1.8,
    );
    draw(ctx, [{ path: blob(boot, 0.4), ...STEEL }], 2.2);
    line(
      ctx,
      [
        [-8, -13],
        [6, -13],
      ],
      3.4,
      GOLD.base,
    );
    line(
      ctx,
      [
        [-9, 14],
        [18, 14],
      ],
      3.6,
      '#36425f',
    );
  },
  magnet(ctx) {
    ctx.save();
    ctx.translate(0, 6);
    crystal2(ctx, 0, 0, 1.1, true);
    ctx.restore();
    arcs(ctx, [
      [24, -2.7, -0.45, 3, '#c79bff'],
      [24, 0.45, 2.7, 3, '#c79bff'],
    ]);
    crystal2(ctx, -15, -13, 0.8, false);
    crystal2(ctx, 16, -11, 0.8, false);
  },
  ...EVO_ICONS,
  heal(ctx) {
    ctx.scale(2.1, 2.1);
    healOrb(ctx);
  },
  chest(ctx) {
    ctx.scale(1.25, 1.25);
    chest(ctx);
  },
};

function crystal2(ctx: Ctx, x: number, y: number, s: number, big: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  crystal(ctx, big);
  ctx.restore();
}

/** Demirhane simgeleri kartlarınkini paylaşır. */
