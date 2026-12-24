import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Part } from './pen';

/** Sürü. Hepsi sağa bakar, (0,0) gövdenin yere değdiği nokta; `t` 0..1 döngü. */

export const BONE = { base: '#ead9b6', shade: '#8f7452', light: '#fffbe8' };
const EYE = '#fff2a8';
const EMBER = '#ff5a1f';

/** Çatık, kor gibi yanan göz. */
export function eye(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  tilt: number,
  halo = EMBER,
  fill = EYE,
): void {
  const p = poly([
    [x - w, y - h * 0.2 - tilt],
    [x + w * 0.2, y - h * 0.5 + tilt * 0.4],
    [x + w, y + h * 0.1 + tilt],
    [x + w * 0.2, y + h * 0.7],
    [x - w * 0.8, y + h * 0.5],
  ]);
  glow(ctx, p, fill, halo, 7);
}

/** Kızıl iblis: iri baş, kıvrık boynuz, pençe, oklu kuyruk. ~46 birim. */
export function imp(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v - Math.abs(s) * 2.4;
  const RED = { base: '#c4232f', shade: '#5c0b22', light: '#ee5a45' };
  const FAR = { base: '#84182b', shade: '#460818' };
  // Kuyruk
  ctx.lineCap = 'round';
  const tx = -19 + s * 2;
  const ty = -20 - s * 4;
  for (const [w, c] of [
    [6.4, '#070912'],
    [3, '#a3202f'],
  ] as [number, string][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.quadraticCurveTo(-18, -8, tx, ty);
    ctx.stroke();
  }
  draw(
    ctx,
    [
      {
        path: poly([
          [tx - 5, ty - 1],
          [tx + 1, ty - 8],
          [tx + 4, ty + 1],
        ]),
        ...RED,
      },
    ],
    1.8,
  );
  const leg = (ph: number, m: typeof FAR): Part[] => {
    const f = Math.sin(a + ph);
    const lift = Math.max(0, Math.cos(a + ph)) * 4;
    return [
      { path: limb(f * 1.5, -11, f * 5, -3 - lift, 3.2, 2.6), ...m },
      { path: limb(f * 5, -2 - lift, f * 5 + 4, -1.6 - lift, 2.4, 1.6), ...m },
    ];
  };
  draw(ctx, leg(Math.PI, FAR), 2);
  draw(ctx, [{ path: limb(5, y(-19), 13 - s * 3, y(-13 + s * 2), 2.6, 2.2), ...FAR }], 2);
  draw(ctx, leg(0, RED), 2);
  // Gövde
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-7, y(-20)],
            [6, y(-21)],
            [7, y(-13)],
            [2, y(-8)],
            [-6, y(-9)],
          ],
          0.9,
        ),
        ...RED,
      },
    ],
    2,
  );
  // Boynuz (uzak)
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [8, y(-38)],
            [13, y(-46)],
            [20, y(-47)],
            [16, y(-42)],
            [13, y(-34)],
          ],
          0.8,
        ),
        ...BONE,
      },
    ],
    2,
  );
  // Kafa: sivri çene ve kulak
  draw(
    ctx,
    [
      {
        path: poly([
          [-9, y(-32)],
          [-20, y(-37)],
          [-11, y(-25)],
        ]),
        ...RED,
      },
      {
        path: blob(
          [
            [-11, y(-30)],
            [-6, y(-39)],
            [5, y(-41)],
            [14, y(-35)],
            [16, y(-26)],
            [10, y(-18)],
            [0, y(-16)],
            [-9, y(-21)],
          ],
          0.95,
        ),
        ...RED,
      },
    ],
    2,
  );
  // Boynuz (yakın)
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-7, y(-36)],
            [-10, y(-45)],
            [-5, y(-53)],
            [-4, y(-46)],
            [1, y(-40)],
          ],
          0.8,
        ),
        ...BONE,
      },
    ],
    2,
  );
  eye(ctx, 2, y(-29), 4, 5, 1.4);
  eye(ctx, 11, y(-29), 3, 5, -1.2);
  // Sırıtış
  const m = poly([
    [-1, y(-22.5)],
    [13, y(-23)],
    [9, y(-18.6)],
    [3, y(-18.4)],
  ]);
  ctx.fillStyle = '#25040d';
  ctx.fill(m);
  ctx.fillStyle = '#fff4dc';
  for (let i = 0; i < 4; i++)
    ctx.fill(
      poly([
        [0.5 + i * 3, y(-22.6)],
        [3 + i * 3, y(-22.7)],
        [1.8 + i * 3, y(-20.2)],
      ]),
    );
  // Ön kol ve pençe
  const hx = 12 + s * 3;
  const hy = y(-10 - s * 3);
  draw(ctx, [{ path: limb(-3, y(-18), hx, hy, 2.8, 2.4), ...RED }], 2);
  for (const d of [-0.5, 0.1, 0.7])
    line(
      ctx,
      [
        [hx, hy],
        [hx + Math.cos(d) * 5.5, hy + Math.sin(d) * 5.5],
      ],
      1.7,
      '#fff0cf',
    );
}

/** Gölge yarasası: küçük, hızlı; yalnızca gözleri ve kanat uçları seçilir. ~34 birim geniş. */
export function bat(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const f = Math.sin(a);
  const y = -20 + f * 3;
  const W = { base: '#5b2350', shade: '#2c0d2c', light: '#97407a' };
  const wing = (dir: number, far: boolean): Part => {
    const up = -f * 13;
    const x = (v: number): number => dir * v;
    return {
      path: blob(
        [
          [x(3), y - 3],
          [x(11), y - 9 + up * 0.7],
          [x(24), y - 7 + up],
          [x(21), y + 2 + up * 0.55],
          [x(16), y - 1 + up * 0.45],
          [x(13), y + 7 + up * 0.2],
          [x(9), y + 2 + up * 0.15],
          [x(4), y + 6],
        ],
        0.45,
      ),
      ...(far ? { base: '#421839', shade: '#1f0820' } : W),
    };
  };
  draw(ctx, [wing(1, true)], 1.9);
  draw(
    ctx,
    [
      {
        path: poly([
          [-6, y - 6],
          [-8, y - 15],
          [-1, y - 8],
        ]),
        ...W,
      },
      {
        path: poly([
          [2, y - 8],
          [7, y - 15],
          [7, y - 5],
        ]),
        ...W,
      },
      { path: oval(0.5, y, 8, 8.4), base: '#4a1d47', shade: '#210921', light: '#7a3568' },
    ],
    1.9,
  );
  draw(ctx, [wing(-1, false)], 1.9);
  eye(ctx, -1, y - 1.4, 2.6, 3.6, 1, '#ff2a3a', '#ffb3a0');
  eye(ctx, 5, y - 1.4, 2.2, 3.6, -0.9, '#ff2a3a', '#ffb3a0');
  ctx.fillStyle = '#fff4dc';
  ctx.fill(
    poly([
      [0, y + 3.2],
      [2, y + 3.2],
      [1, y + 6.4],
    ]),
  );
  ctx.fill(
    poly([
      [4, y + 3.2],
      [6, y + 3.2],
      [5, y + 6.2],
    ]),
  );
}

/** Pençeli gölge: kambur, uzun kollu; atılmadan önce büzülür. ~50 birim. */
export function claw(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v - Math.abs(s) * 2.2;
  const DARK = { base: '#2f2b54', shade: '#121026', light: '#4f4884' };
  const FAR = { base: '#221e40', shade: '#0e0c1e' };
  const leg = (ph: number, m: typeof FAR): Part[] => {
    const f = Math.sin(a + ph);
    const lift = Math.max(0, Math.cos(a + ph)) * 5;
    const kx = -4 + f * 3;
    return [
      { path: limb(-6, -17, kx + 5, -11 - lift * 0.6, 4, 2.8), ...m },
      { path: limb(kx + 5, -11 - lift * 0.6, -3 + f * 8, -3 - lift, 2.7, 2), ...m },
      { path: limb(-3 + f * 8, -2 - lift, 4 + f * 8, -1.6 - lift, 2.2, 1.3), ...m },
    ];
  };
  const arm = (dir: number, m: typeof FAR): void => {
    const hx = 21 + dir * s * 5;
    const hy = y(-9 + dir * s * 3);
    draw(
      ctx,
      [
        { path: limb(3, y(-28), 14 + dir * s * 2, y(-21), 3.8, 2.8), ...m },
        { path: limb(14 + dir * s * 2, y(-21), hx, hy, 2.7, 2.4), ...m },
      ],
      2,
    );
    for (const d of [-0.35, 0.05, 0.45, 0.85]) {
      const ex = hx + Math.cos(d) * 11;
      const ey = hy + Math.sin(d) * 11;
      line(
        ctx,
        [
          [hx, hy],
          [ex, ey],
        ],
        3.4,
        '#070912',
      );
      line(
        ctx,
        [
          [hx, hy],
          [ex, ey],
        ],
        1.8,
        m === FAR ? '#a5987c' : '#fff3d8',
      );
    }
  };
  draw(ctx, leg(Math.PI, FAR), 2);
  arm(-1, FAR);
  draw(ctx, leg(0, DARK), 2);
  // Sırt: dikenli yele
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-13, y(-12)],
            [-19, y(-22)],
            [-23, y(-31)],
            [-15, y(-30)],
            [-16, y(-41)],
            [-8, y(-36)],
            [-5, y(-47)],
            [2, y(-38)],
            [9, y(-34)],
            [8, y(-20)],
            [-2, y(-11)],
          ],
          0.4,
        ),
        ...DARK,
        off: [2, -2.4],
      },
    ],
    2.1,
  );
  // Kafa: öne uzanan çene
  draw(
    ctx,
    [
      {
        path: poly([
          [2, y(-41)],
          [0, y(-52)],
          [9, y(-43)],
        ]),
        ...DARK,
      },
      {
        path: blob(
          [
            [2, y(-34)],
            [6, y(-43)],
            [16, y(-43)],
            [25, y(-36)],
            [22, y(-30)],
            [10, y(-26)],
          ],
          0.8,
        ),
        ...DARK,
      },
    ],
    2,
  );
  eye(ctx, 11, y(-37), 3.4, 4, 1.1, '#ff2036', '#ffc0ac');
  eye(ctx, 19, y(-36.5), 2.5, 3.6, -0.6, '#ff2036', '#ffc0ac');
  ctx.fillStyle = '#fff4dc';
  for (let i = 0; i < 4; i++)
    ctx.fill(
      poly([
        [11 + i * 3, y(-31.6 + i * 0.2)],
        [13.6 + i * 3, y(-31.8 + i * 0.2)],
        [12.2 + i * 3, y(-28.4)],
      ]),
    );
  arm(1, DARK);
}

/** Boynuzlu büyücü: keçi kafatası, cüppe, elinde ateş. ~62 birim. */
export function horned(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v + s * 1.3;
  const ROBE = { base: '#6d1a3a', shade: '#2e0a20', light: '#a33358' };
  const sway = s * 2;
  // Cüppe
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-7, y(-40)],
            [6, y(-41)],
            [11, y(-28)],
            [15 + sway, -10],
            [17 + sway, -1],
            [11 + sway, -4],
            [6 + sway, 1],
            [0 + sway * 0.6, -4],
            [-6, 1],
            [-10, -4],
            [-17 + sway * 0.4, 0],
            [-13, -20],
          ],
          0.5,
        ),
        ...ROBE,
        off: [-2, -2],
      },
    ],
    2.1,
  );
  line(
    ctx,
    [
      [3, y(-34)],
      [5, y(-18)],
      [4 + sway, -7],
    ],
    1.2,
    '#2e0a20',
  );
  line(
    ctx,
    [
      [-4, y(-30)],
      [-6, y(-14)],
    ],
    1.2,
    '#2e0a20',
  );
  // Omuz kürkü
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-14, y(-32)],
            [-10, y(-42)],
            [0, y(-45)],
            [10, y(-42)],
            [14, y(-33)],
            [8, y(-35)],
            [3, y(-31)],
            [-2, y(-35)],
            [-8, y(-30)],
          ],
          0.5,
        ),
        base: '#3a2b45',
        shade: '#1a1222',
        light: '#5d4a70',
      },
    ],
    2,
  );
  // Boynuz (uzak) – kafatası – boynuz (yakın)
  const horn = (dir: number): Part => ({
    path: blob(
      dir > 0
        ? [
            [9, y(-54)],
            [18, y(-60)],
            [27, y(-56)],
            [27, y(-46)],
            [22, y(-42)],
            [23, y(-50)],
            [18, y(-54)],
            [12, y(-49)],
          ]
        : [
            [-3, y(-54)],
            [-12, y(-61)],
            [-22, y(-57)],
            [-23, y(-46)],
            [-17, y(-41)],
            [-18, y(-50)],
            [-12, y(-54)],
            [-6, y(-49)],
          ],
      0.85,
    ),
    base: '#7c6450',
    shade: '#3b2a22',
    light: '#b89a78',
  });
  draw(ctx, [horn(1)], 2);
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-6, y(-52)],
            [-1, y(-58)],
            [8, y(-58)],
            [13, y(-52)],
            [13, y(-45)],
            [16, y(-37)],
            [12, y(-34)],
            [7, y(-38)],
            [1, y(-41)],
            [-5, y(-45)],
          ],
          0.8,
        ),
        ...BONE,
      },
    ],
    2,
  );
  draw(ctx, [horn(-1)], 2);
  ctx.fillStyle = '#1a0a10';
  ctx.fill(oval(1, y(-49.5), 3.4, 3.2, 0.2));
  ctx.fill(oval(9.6, y(-49.5), 2.6, 3, -0.2));
  glow(ctx, oval(1.4, y(-49.3), 1.7), '#fff2a8', EMBER, 8);
  glow(ctx, oval(9.6, y(-49.3), 1.4), '#fff2a8', EMBER, 8);
  ctx.fill(oval(12.6, y(-39.6), 0.9, 1.4));
  // El ve ateş topu
  const hx = 19;
  const hy = y(-27 + s * 2);
  draw(
    ctx,
    [
      { path: limb(6, y(-33), hx - 3, hy + 3, 3.6, 2.6), ...ROBE },
      { path: oval(hx - 1, hy + 2, 2.8), ...BONE },
    ],
    2,
  );
  flame(ctx, hx + 1, hy - 3, 6.5, t);
}

/** Küçük alev: damla biçiminde, `r` taban yarıçapı. */
export function flame(ctx: Ctx, x: number, y: number, r: number, t: number): void {
  const w = Math.sin(t * TAU) * r * 0.25;
  const w2 = Math.sin(t * TAU * 2 + 1) * r * 0.18;
  ctx.save();
  ctx.shadowColor = '#ff6a1a';
  ctx.shadowBlur = r * 1.7;
  for (const [k, c] of [
    [1, '#ff5a1a'],
    [0.7, '#ffab2e'],
    [0.42, '#fff3b0'],
  ] as [number, string][]) {
    const q = r * k;
    ctx.fillStyle = c;
    ctx.fill(
      blob(
        [
          [x, y + q],
          [x - q, y + q * 0.2],
          [x - q * 0.55 + w2, y - q * 0.9],
          [x + w, y - q * (2.2 + 0.3 * Math.sin(t * TAU * 2))],
          [x + q * 0.5 + w2, y - q * 0.8],
          [x + q, y + q * 0.2],
        ],
        0.8,
      ),
    );
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

/** Zırhlı dev: demir levhalar, dikenli omuz, koca yumruk. ~86 birim. */
export function brute(ctx: Ctx, t: number): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const y = (v: number): number => v - Math.abs(s) * 2.6;
  const SKIN = { base: '#8a2433', shade: '#3c0a1c', light: '#c04a48' };
  const IRON = { base: '#3e445c', shade: '#1a1d2e', light: '#6b7494' };
  const FAR = { base: '#33374c', shade: '#15172a' };
  const leg = (ph: number, m: typeof FAR): Part[] => {
    const f = Math.sin(a + ph);
    const lift = Math.max(0, Math.cos(a + ph)) * 5;
    const hx = ph ? 9 : -9;
    return [
      { path: limb(hx, -24, hx + f * 5, -8 - lift, 8.5, 7), ...m },
      {
        path: blob(
          [
            [hx + f * 5 - 9, -1 - lift],
            [hx + f * 5 - 7, -9 - lift],
            [hx + f * 5 + 6, -9 - lift],
            [hx + f * 5 + 12, -2 - lift],
            [hx + f * 5 + 6, 1 - lift],
          ],
          0.7,
        ),
        ...m,
      },
    ];
  };
  const fist = (dir: number, m: typeof SKIN, far: boolean): void => {
    const sx = far ? 20 : -20;
    const hx = sx + (far ? 9 : -5) + s * 6 * dir;
    const hy = y(-23 + s * 3 * dir);
    draw(
      ctx,
      [
        { path: limb(sx, y(-52), hx, hy, 8.5, 8), ...m },
        { path: limb(hx - 1, hy - 7, hx + 1, hy + 1, 9.6, 10), ...(far ? FAR : IRON) },
      ],
      2.3,
    );
    for (let i = -1; i <= 1; i++)
      line(
        ctx,
        [
          [hx - 3 + i * 5, hy + 6],
          [hx - 2 + i * 5, hy + 10],
        ],
        1.6,
        '#070912',
      );
  };
  draw(ctx, leg(Math.PI, FAR), 2.3);
  fist(-1, { ...SKIN, base: '#5f1526', light: '#7c2030' }, true);
  draw(ctx, leg(0, IRON), 2.3);
  // Gövde: göbek ve göğüs zırhı
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-20, y(-46)],
            [0, y(-60)],
            [20, y(-46)],
            [21, y(-28)],
            [12, y(-17)],
            [-12, y(-17)],
            [-21, y(-28)],
          ],
          0.95,
        ),
        ...SKIN,
      },
      {
        path: blob(
          [
            [-21, y(-47)],
            [-10, y(-62)],
            [10, y(-62)],
            [21, y(-47)],
            [15, y(-34)],
            [0, y(-29)],
            [-15, y(-34)],
          ],
          0.7,
        ),
        ...IRON,
      },
      { path: limb(-17, y(-20), 17, y(-20), 3.6, 3.6), base: '#6a4326', shade: '#33200f', light: '#9c6a3e' },
    ],
    2.4,
  );
  line(
    ctx,
    [
      [0, y(-58)],
      [0, y(-31)],
    ],
    1.6,
    '#1d2032',
  );
  for (const [px, py] of [
    [-12, -50],
    [12, -50],
    [-9, -37],
    [9, -37],
  ]) {
    ctx.fillStyle = '#8d96b4';
    ctx.fill(oval(px, y(py), 1.7));
  }
  glow(
    ctx,
    poly([
      [0, y(-52)],
      [4, y(-46)],
      [0, y(-40)],
      [-4, y(-46)],
    ]),
    '#ffcf8a',
    '#ff4a1a',
    9,
  );
  draw(ctx, [{ path: oval(0, y(-20), 5, 4.6), base: '#e9b64f', shade: '#94631f', light: '#fff0b4' }], 1.8);
  // Kafa: miğfer, boynuzlar
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [11, y(-72)],
            [19, y(-77)],
            [24, y(-86)],
            [15, y(-83)],
            [7, y(-78)],
          ],
          0.7,
        ),
        ...BONE,
      },
      {
        path: blob(
          [
            [-9, y(-72)],
            [-17, y(-77)],
            [-23, y(-87)],
            [-13, y(-84)],
            [-5, y(-78)],
          ],
          0.7,
        ),
        ...BONE,
      },
      {
        path: blob(
          [
            [-10, y(-62)],
            [-11, y(-74)],
            [0, y(-81)],
            [12, y(-74)],
            [12, y(-62)],
            [2, y(-57)],
          ],
          0.85,
        ),
        ...IRON,
      },
    ],
    2.2,
  );
  ctx.fillStyle = '#10101c';
  ctx.fill(
    poly([
      [-7, y(-71)],
      [12, y(-71)],
      [11, y(-65)],
      [3, y(-64)],
      [2, y(-59)],
      [0, y(-64)],
      [-6, y(-65)],
    ]),
  );
  eye(ctx, -1.6, y(-68), 3, 3.4, 0.9);
  eye(ctx, 7.6, y(-68), 2.6, 3.4, -0.8);
  // Dikenli omuzluk
  draw(
    ctx,
    [
      {
        path: poly([
          [-34, y(-62)],
          [-24, y(-59)],
          [-28, y(-52)],
        ]),
        ...BONE,
      },
      {
        path: poly([
          [-24, y(-72)],
          [-18, y(-62)],
          [-26, y(-60)],
        ]),
        ...BONE,
      },
      {
        path: blob(
          [
            [-32, y(-50)],
            [-27, y(-61)],
            [-15, y(-61)],
            [-11, y(-51)],
            [-19, y(-44)],
          ],
          0.9,
        ),
        ...IRON,
      },
      {
        path: poly([
          [31, y(-63)],
          [21, y(-59)],
          [26, y(-52)],
        ]),
        ...BONE,
      },
      {
        path: blob(
          [
            [12, y(-52)],
            [16, y(-61)],
            [27, y(-60)],
            [30, y(-50)],
            [21, y(-45)],
          ],
          0.9,
        ),
        ...IRON,
      },
    ],
    2.2,
  );
  fist(1, SKIN, false);
}
