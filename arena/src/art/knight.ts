import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Part, type Pt } from './pen';

/**
 * Ula'nın taşıyıcısı: ağır zırhlı, hırpalanmış pelerinli kadın şövalye. Sağa bakar; (0,0) ayaklarının arası.
 * `t` 0..1 adım döngüsü; `run` false ise yerinde nefes alır. Kılıç ayrı çizilir (kabzasından döner).
 */
export function knight(ctx: Ctx, t: number, run: boolean): void {
  const a = t * TAU;
  const s = Math.sin(a);
  const bob = run ? -Math.abs(s) * 2.6 : Math.sin(a) * 0.7;
  const lean = run ? 3 : 0;
  const y = (v: number): number => v + bob;
  const STEEL = { base: '#6f83ad', shade: '#36425f', light: '#c9d8f2' };
  const DARK = { base: '#2b3350', shade: '#171c30' };
  const GOLD = { base: '#e9b64f', shade: '#94631f', light: '#fff0b4' };
  const HAIR = { base: '#ece0cf', shade: '#a98f86', light: '#fffdf6' };
  const CAPE = { base: '#1f6c8d', shade: '#0e3148', light: '#37a5c4' };

  // Pelerin: omuzdan geriye savrulur, ucu yırtık
  const wv = (k: number): number => Math.sin(a - k * 2.2) * (run ? 3.4 : 1.6) * k;
  const back = run ? 13 : 5;
  const cape: Pt[] = [
    [4 + lean, y(-47)],
    [-7 + lean, y(-48)],
    [-14 - back * 0.45, y(-34) + wv(0.5)],
    [-18 - back * 0.9, y(-18) + wv(0.9)],
    [-21 - back, -7 + wv(1.1)],
    [-15 - back * 0.8, -10 + wv(1)],
    [-14 - back * 0.7, -2 + wv(1.2)],
    [-9 - back * 0.5, -8 + wv(0.9)],
    [-5 - back * 0.4, -1 + wv(1)],
    [-1 - back * 0.2, -9 + wv(0.8)],
    [5, -12],
    [8, y(-30)],
  ];
  draw(ctx, [{ path: blob(cape, 0.55), ...CAPE, off: [2.5, -3] }]);

  // Arka saç
  const hw = (k: number): number => Math.sin(a - 0.6 - k * 2) * (run ? 2.8 : 1.2) * k;
  const hb = run ? 9 : 2;
  draw(ctx, [
    {
      path: blob(
        [
          [4 + lean, y(-74)],
          [-9 + lean, y(-70)],
          [-14 + lean, y(-58)],
          [-15 - hb * 0.6, y(-44) + hw(0.6)],
          [-20 - hb, y(-31) + hw(1)],
          [-13 - hb * 0.7, y(-33) + hw(0.9)],
          [-12 - hb * 0.6, y(-26) + hw(1.1)],
          [-6 - hb * 0.3, y(-36) + hw(0.6)],
          [2 + lean, y(-46)],
          [8 + lean, y(-60)],
        ],
        0.9,
      ),
      ...HAIR,
      off: [2, -2.5],
    },
  ]);

  // Bacaklar: diz zırhı, çizme
  const leg = (ph: number, far: boolean): Part[] => {
    const f = Math.sin(a + ph);
    const lift = Math.max(0, Math.cos(a + ph));
    const hx = far ? 4 : -3;
    const fx = run ? hx + f * 10 : hx + (far ? 2 : -1);
    const fy = run ? -3 - lift * 7 : -3;
    const kx = (hx + fx) / 2 + (run ? 3 : 1);
    const ky = run ? -15 - lift * 3 : -15;
    const m = far ? { base: '#4d5d83', shade: '#28314a' } : STEEL;
    return [
      { path: limb(hx, y(-26), kx, ky, 5, 4), ...DARK },
      { path: limb(kx, ky, fx, fy, 4.2, 3.6), ...m },
      { path: limb(fx - 1, fy + 0.6, fx + 5, fy + 1.2, 3.2, 2.4), ...m },
      { path: oval(kx + 0.5, ky, 3.4, 3), ...(far ? m : GOLD) },
    ];
  };
  draw(ctx, leg(Math.PI, true));
  // Uzak kol
  const sw = run ? s * 7 : 1;
  draw(ctx, [
    {
      path: limb(9 + lean, y(-43), 12 + lean - sw * 0.6, y(-32), 3.6, 3.2),
      base: '#4d5d83',
      shade: '#28314a',
    },
  ]);
  draw(ctx, leg(0, false));

  // Gövde: etek zırhı, göğüs, kemer
  const L = lean;
  draw(ctx, [
    {
      path: blob(
        [
          [-9 + L * 0.4, y(-31)],
          [9 + L * 0.4, y(-31)],
          [13, y(-20)],
          [7, y(-17)],
          [1, y(-20)],
          [-6, y(-16)],
          [-12, y(-20)],
        ],
        0.4,
      ),
      ...STEEL,
    },
    {
      path: blob(
        [
          [-9 + L, y(-47)],
          [9 + L, y(-47)],
          [10 + L, y(-39)],
          [6 + L * 0.6, y(-30)],
          [-6 + L * 0.6, y(-30)],
          [-10 + L, y(-39)],
        ],
        0.75,
      ),
      ...STEEL,
    },
    { path: limb(-7 + L * 0.5, y(-30), 8 + L * 0.5, y(-30), 1.9, 1.9), ...GOLD },
  ]);
  line(
    ctx,
    [
      [-6 + L, y(-45)],
      [1 + L, y(-37)],
      [8 + L, y(-45)],
    ],
    1.5,
    GOLD.base,
  );
  line(
    ctx,
    [
      [1 + L * 0.8, y(-37)],
      [1 + L * 0.5, y(-32)],
    ],
    1.3,
    '#28314a',
  );
  glow(
    ctx,
    poly([
      [1 + L, y(-42)],
      [4 + L, y(-38.5)],
      [1 + L, y(-35)],
      [-2 + L, y(-38.5)],
    ]),
    '#d9fdff',
    '#2be0ff',
    9,
  );

  // Omuzluk (yakın)
  draw(ctx, [
    {
      path: blob(
        [
          [-14 + L, y(-46)],
          [-8 + L, y(-51)],
          [-2 + L, y(-47)],
          [-4 + L, y(-40)],
          [-13 + L, y(-39)],
        ],
        0.8,
      ),
      ...STEEL,
    },
    {
      path: blob(
        [
          [6 + L, y(-47)],
          [11 + L, y(-49)],
          [15 + L, y(-44)],
          [13 + L, y(-39)],
          [7 + L, y(-41)],
        ],
        0.8,
      ),
      ...STEEL,
    },
  ]);
  line(
    ctx,
    [
      [-13 + L, y(-40)],
      [-8 + L, y(-39)],
      [-4 + L, y(-41)],
    ],
    1.8,
    GOLD.base,
  );
  line(
    ctx,
    [
      [8 + L, y(-41)],
      [13 + L, y(-40)],
    ],
    1.6,
    GOLD.base,
  );

  // Baş: yüz
  const hx = 3 + L * 1.3;
  draw(ctx, [
    {
      path: blob(
        [
          [hx - 9, y(-66)],
          [hx + 1, y(-71)],
          [hx + 10, y(-66)],
          [hx + 11, y(-58)],
          [hx + 5, y(-50)],
          [hx - 3, y(-50)],
          [hx - 9, y(-57)],
        ],
        0.95,
      ),
      base: '#f8d6b8',
      shade: '#d59a7c',
      off: [1.6, -1.8],
    },
  ]);
  // Gözler: iri, anime
  const blink = !run && t > 0.88;
  for (const [ex, w] of [
    [hx + 0.5, 2.5],
    [hx + 8, 2.1],
  ]) {
    if (blink) {
      line(
        ctx,
        [
          [ex - w, y(-58.4)],
          [ex + w, y(-58.4)],
        ],
        1.4,
        '#3a2440',
      );
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fill(oval(ex, y(-58.8), w, 3.5));
    ctx.fillStyle = '#0f6fa8';
    ctx.fill(oval(ex + 0.4, y(-58.5), w * 0.8, 3.1));
    ctx.fillStyle = '#5ff0ff';
    ctx.fill(oval(ex + 0.4, y(-57.2), w * 0.55, 1.5));
    ctx.fillStyle = '#ffffff';
    ctx.fill(oval(ex - 0.4, y(-60.2), 0.8, 1));
    line(
      ctx,
      [
        [ex - w - 0.4, y(-61.4)],
        [ex + 0.3, y(-62.6)],
        [ex + w + 0.4, y(-61.4)],
      ],
      1.5,
      '#2c1a38',
    );
  }
  line(
    ctx,
    [
      [hx + 3.6, y(-53.4)],
      [hx + 6, y(-53.6)],
    ],
    1,
    '#a65a52',
  );

  // Ön saç: perçem ve yan tutam
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [hx - 11, y(-55)],
            [hx - 13, y(-66)],
            [hx - 7, y(-76)],
            [hx + 3, y(-79)],
            [hx + 12, y(-74)],
            [hx + 14, y(-64)],
            [hx + 12, y(-59)],
            [hx + 10, y(-66)],
            [hx + 6, y(-62)],
            [hx + 4, y(-68)],
            [hx - 1, y(-62)],
            [hx - 3, y(-68)],
            [hx - 6, y(-61)],
            [hx - 7, y(-50)],
            [hx - 10, y(-47)],
          ],
          0.62,
        ),
        ...HAIR,
        off: [1.6, -2.2],
      },
    ],
    2.2,
  );
  // Saç telleri: tepeden perçeme
  for (const [x1, y1, x2, y2, x3, y3] of [
    [-3, -77, -8, -70, -9, -60],
    [1, -78, -3, -72, -4, -67],
    [5, -78, 5, -72, 4, -67],
    [8, -76, 10, -70, 9.5, -65],
  ]) {
    ctx.strokeStyle = 'rgba(150,122,116,0.75)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(hx + x1, y(y1));
    ctx.quadraticCurveTo(hx + x2, y(y2), hx + x3, y(y3));
    ctx.stroke();
  }
  // Alın tacı
  line(
    ctx,
    [
      [hx - 10, y(-67)],
      [hx - 1, y(-70.5)],
      [hx + 12, y(-68)],
    ],
    2.2,
    '#8a5a1a',
  );
  line(
    ctx,
    [
      [hx - 10, y(-67.4)],
      [hx - 1, y(-71)],
      [hx + 12, y(-68.4)],
    ],
    1.4,
    GOLD.base,
  );
  glow(
    ctx,
    poly([
      [hx + 3, y(-74)],
      [hx + 5.4, y(-70.6)],
      [hx + 3, y(-67.4)],
      [hx + 0.6, y(-70.6)],
    ]),
    '#d9fdff',
    '#2be0ff',
    8,
  );
}

/** Ula: ejder başlı kabza, altın balçak, rünlü namlu. Sağa uzanır; (0,0) tutan el (dönme noktası). */
export function ula(ctx: Ctx): void {
  // Ejder kabza ucu
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [-9, -2],
            [-14, -5],
            [-19, -3],
            [-20, 2],
            [-16, 5],
            [-12, 3],
            [-14, 0],
            [-10, 2],
          ],
          0.9,
        ),
        base: '#e9b64f',
        shade: '#94631f',
        light: '#fff0b4',
      },
      { path: limb(-9, 0, 8, 0, 2.4, 2.4), base: '#7a4a2c', shade: '#40240f' },
    ],
    1.8,
  );
  for (let i = -7; i < 7; i += 3.4)
    line(
      ctx,
      [
        [i, -2.2],
        [i + 1.8, 2.2],
      ],
      0.9,
      '#d09a5e',
    );
  glow(ctx, oval(-16.4, -1, 1.5), '#ffd9d0', '#ff3d4f', 5);
  // Namlu
  const blade = poly([
    [10, -4.4],
    [52, -3.6],
    [66, 0],
    [52, 3.6],
    [10, 4.4],
  ]);
  ctx.save();
  ctx.shadowColor = '#22c8ff';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#22c8ff';
  ctx.fill(blade);
  ctx.restore();
  draw(ctx, [{ path: blade, base: '#e9f8ff', shade: '#7fb4e4', off: [0, -4.2] }], 1.7);
  line(
    ctx,
    [
      [13, 0],
      [58, 0],
    ],
    1,
    '#5f93cf',
  );
  for (let i = 0; i < 6; i++) {
    const x = 16 + i * 6.6;
    glow(
      ctx,
      poly([
        [x, -1.9],
        [x + 2, 0],
        [x, 1.9],
        [x - 1.2, 0],
      ]),
      '#aef6ff',
      '#10c8ff',
      4,
    );
  }
  // Balçak: iki kanat ve taş
  draw(
    ctx,
    [
      {
        path: blob(
          [
            [7, -3],
            [10, -9],
            [7, -15],
            [13, -12],
            [14.5, -5],
            [14.5, 5],
            [13, 12],
            [7, 15],
            [10, 9],
            [7, 3],
          ],
          0.7,
        ),
        base: '#e9b64f',
        shade: '#94631f',
        light: '#fff0b4',
      },
    ],
    1.8,
  );
  glow(ctx, oval(11, 0, 2.5), '#ffe0dc', '#ff3048', 7);
  // Zırhlı el
  draw(ctx, [{ path: oval(0.5, 0, 4.6, 4.2), base: '#6f83ad', shade: '#36425f', light: '#c9d8f2' }], 1.8);
  line(
    ctx,
    [
      [-1.5, -3.6],
      [-1, 3.6],
    ],
    1,
    '#e9b64f',
  );
}
