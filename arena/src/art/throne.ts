import { blob, glow, line, oval, poly, TAU, type Ctx, type Pt } from './pen';
import { taper } from './portrait';
import { seeded } from './stage';

/** Taht salonu ve ara sahnelerin küçük aksesuarları. Ters ışık: siluet simsiyah, kenarları kor. */

/** Ters ışıklı siluet: koyu dolgu, içeriden yanan kenar. */
function lit(
  ctx: Ctx,
  path: Path2D,
  rim = '#ff6a35',
  w = 5,
  fill: string | CanvasGradient = '#0a0510',
): void {
  ctx.fillStyle = fill;
  ctx.fill(path);
  ctx.save();
  ctx.clip(path);
  ctx.strokeStyle = 'rgba(255,60,30,0.28)';
  ctx.lineWidth = w * 4;
  ctx.stroke(path);
  ctx.strokeStyle = rim;
  ctx.lineWidth = w;
  ctx.stroke(path);
  ctx.restore();
}

/** Yatayda dikişsiz salon duvarı: sütunlar ve kör kemerler. */
export const HALL = { w: 512, h: 960 } as const;
export function hall(ctx: Ctx): void {
  const { w, h } = HALL;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#09040e');
  g.addColorStop(0.5, '#1f0815');
  g.addColorStop(1, '#0a0409');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) {
    const x = i * 256 + 128;
    // Kör kemer
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    const p = new Path2D();
    p.moveTo(x - 78, 760);
    p.lineTo(x - 78, 300);
    p.quadraticCurveTo(x - 76, 190, x, 110);
    p.quadraticCurveTo(x + 76, 190, x + 78, 300);
    p.lineTo(x + 78, 760);
    p.closePath();
    ctx.fill(p);
    ctx.strokeStyle = 'rgba(255,90,60,0.2)';
    ctx.lineWidth = 3;
    ctx.stroke(p);
    // Sütun
    const s = i * 256;
    for (const o of [0, w]) {
      const c = ctx.createLinearGradient(s + o - 34, 0, s + o + 34, 0);
      c.addColorStop(0, '#0c0510');
      c.addColorStop(0.32, '#3a1220');
      c.addColorStop(0.6, '#1a0812');
      c.addColorStop(1, '#070309');
      ctx.fillStyle = c;
      ctx.fillRect(s + o - 32, 0, 64, h);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (const q of [-16, 0, 16]) ctx.fillRect(s + o + q - 2, 0, 3, h);
      ctx.fillStyle = '#12070f';
      ctx.fillRect(s + o - 42, 236, 84, 22);
      ctx.fillStyle = 'rgba(255,110,70,0.4)';
      ctx.fillRect(s + o - 42, 236, 84, 2.4);
    }
  }
  const f = ctx.createLinearGradient(0, 640, 0, h);
  f.addColorStop(0, 'rgba(120,20,20,0)');
  f.addColorStop(0.6, 'rgba(140,24,18,0.42)');
  f.addColorStop(1, 'rgba(20,4,8,0.9)');
  ctx.fillStyle = f;
  ctx.fillRect(0, 640, w, h - 640);
}

/** Gülpencere, taht ve oturan Kral. (0,0) oturağın ortası; 640x960, orta üst 560. */
export const SEAT = { w: 640, h: 940, ox: 320, oy: 590 } as const;
export function throne(ctx: Ctx): void {
  // Gülpencere
  ctx.save();
  ctx.translate(0, -360);
  const R = 196;
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, R);
  g.addColorStop(0, '#fff0c0');
  g.addColorStop(0.3, '#ff9a4a');
  g.addColorStop(0.75, '#d8281c');
  g.addColorStop(1, '#6a0c18');
  ctx.save();
  ctx.shadowColor = '#ff3a1a';
  ctx.shadowBlur = 70;
  ctx.fillStyle = g;
  ctx.fill(oval(0, 0, R));
  ctx.restore();
  const LEAD = '#0c0509';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    line(
      ctx,
      [
        [Math.cos(a) * 44, Math.sin(a) * 44],
        [Math.cos(a) * R, Math.sin(a) * R],
      ],
      7,
      LEAD,
    );
    ctx.strokeStyle = LEAD;
    ctx.lineWidth = 7;
    const b = a + TAU / 24;
    ctx.stroke(oval(Math.cos(b) * 146, Math.sin(b) * 146, 32));
    ctx.stroke(oval(Math.cos(b) * 82, Math.sin(b) * 82, 17));
  }
  ctx.lineWidth = 9;
  ctx.stroke(oval(0, 0, 44));
  ctx.stroke(oval(0, 0, 106));
  ctx.lineWidth = 18;
  ctx.stroke(oval(0, 0, R + 3));
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,140,90,0.7)';
  ctx.stroke(oval(0, 0, R + 12));
  glow(
    ctx,
    blob(
      [
        [-26, 0],
        [0, -15],
        [26, 0],
        [0, 15],
      ],
      0.8,
    ),
    '#fff6d8',
    '#ff7a1a',
    26,
  );
  ctx.fillStyle = LEAD;
  ctx.fill(oval(0, 0, 5, 14));
  ctx.restore();

  // Basamaklar
  for (let i = 0; i < 5; i++) {
    const w = 190 + i * 38;
    const y = 160 + i * 34;
    const s = poly([
      [-w, y],
      [w, y],
      [w + 18, y + 36],
      [-w - 18, y + 36],
    ]);
    const q = ctx.createLinearGradient(0, y, 0, y + 36);
    q.addColorStop(0, '#3c1118');
    q.addColorStop(0.18, '#1a080e');
    q.addColorStop(1, '#0a0408');
    ctx.fillStyle = q;
    ctx.fill(s);
    line(
      ctx,
      [
        [-w, y],
        [w, y],
      ],
      2.4,
      'rgba(255,110,70,0.75)',
    );
    // Kan kırmızısı halı
    ctx.fillStyle = i % 2 ? '#7a0f18' : '#8c1420';
    ctx.fill(
      poly([
        [-58 - i * 9, y],
        [58 + i * 9, y],
        [62 + i * 9, y + 36],
        [-62 - i * 9, y + 36],
      ]),
    );
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fill(
      poly([
        [-58 - i * 9, y + 8],
        [58 + i * 9, y + 8],
        [62 + i * 9, y + 36],
        [-62 - i * 9, y + 36],
      ]),
    );
  }

  // Tahtın arkası: yelpaze gibi açılan kara dikenler
  for (let i = -5; i <= 5; i++) {
    const a = (i / 5) * 0.92;
    const l = 390 - Math.abs(i) * 26 + (i & 1) * -34;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const b: Pt = [s * 60, -70];
    lit(
      ctx,
      poly([
        [b[0] - c * 21, b[1] - s * 21],
        [b[0] + s * l * 0.62 - c * 15, b[1] - c * l * 0.62 - s * 15],
        [b[0] + s * l, b[1] - c * l],
        [b[0] + s * l * 0.62 + c * 15, b[1] - c * l * 0.62 + s * 15],
        [b[0] + c * 21, b[1] + s * 21],
      ]),
      '#ff7a45',
      4,
      '#0d0612',
    );
  }
  const back = blob(
    [
      [-104, 40],
      [-112, -120],
      [-84, -232],
      [0, -272],
      [84, -232],
      [112, -120],
      [104, 40],
    ],
    0.5,
  );
  lit(ctx, back, '#d6452a', 5, '#12060f');
  // Kolçaklar ve oturak
  for (const d of [-1, 1]) {
    lit(
      ctx,
      blob(
        [
          [d * 78, -44],
          [d * 168, -52],
          [d * 184, -30],
          [d * 176, 160],
          [d * 96, 160],
          [d * 84, 0],
        ],
        0.3,
      ),
      '#ff6a35',
      4,
      '#0f0610',
    );
    // Kolçak başı: boynuzlu kafatası
    lit(
      ctx,
      blob(
        [
          [d * 128, -76],
          [d * 160, -90],
          [d * 192, -76],
          [d * 194, -44],
          [d * 172, -22],
          [d * 146, -24],
          [d * 126, -44],
        ],
        0.8,
      ),
      '#ff8a50',
      4,
      '#1a0a14',
    );
    glow(ctx, oval(d * 150, -56, 5.4, 6.4), '#ffb04a', '#ff4a10', 12);
    glow(ctx, oval(d * 172, -56, 4.4, 6), '#ffb04a', '#ff4a10', 12);
    taper(
      ctx,
      [
        [d * 134, -78],
        [d * 112, -112],
        [d * 132, -140],
      ],
      12,
      8,
      1,
      '#241018',
    );
    taper(
      ctx,
      [
        [d * 184, -78],
        [d * 214, -108],
        [d * 204, -142],
      ],
      12,
      8,
      1,
      '#241018',
    );
  }

  // Kralın pelerini: basamaklara dökülür
  lit(
    ctx,
    blob(
      [
        [-92, -150],
        [-150, -20],
        [-206, 150],
        [-250, 300],
        [-150, 270],
        [-96, 322],
        [-40, 262],
        [30, 300],
        [96, 262],
        [170, 316],
        [214, 250],
        [178, 120],
        [132, -20],
        [92, -150],
      ],
      0.55,
    ),
    '#c8281c',
    5,
    (() => {
      const q = ctx.createLinearGradient(0, -120, 0, 300);
      q.addColorStop(0, '#2c0812');
      q.addColorStop(1, '#5a0c16');
      return q;
    })(),
  );
  for (const [a, b, c] of [
    [
      [-84, -60],
      [-130, 100],
      [-176, 268],
    ],
    [
      [-50, 40],
      [-76, 160],
      [-92, 296],
    ],
    [
      [70, 60],
      [104, 170],
      [128, 286],
    ],
    [
      [102, -30],
      [150, 120],
      [182, 250],
    ],
  ] as Pt[][])
    taper(ctx, [a, b, c], 3, 13, 2, 'rgba(10,2,8,0.6)');
  // Bacaklar: zırhlı, açık oturuş
  for (const d of [-1, 1]) {
    lit(
      ctx,
      blob(
        [
          [d * 14, 6],
          [d * 66, -6],
          [d * 104, 60],
          [d * 92, 96],
          [d * 44, 84],
        ],
        0.6,
      ),
      '#ff6a35',
      4,
    );
    lit(
      ctx,
      blob(
        [
          [d * 56, 66],
          [d * 106, 62],
          [d * 104, 150],
          [d * 118, 232],
          [d * 58, 236],
          [d * 66, 150],
        ],
        0.5,
      ),
      '#ff7a45',
      4,
    );
    lit(
      ctx,
      poly([
        [d * 60, 58],
        [d * 84, 34],
        [d * 110, 58],
        [d * 86, 96],
      ]),
      '#ffa060',
      3.4,
      '#1a0a14',
    );
    lit(
      ctx,
      blob(
        [
          [d * 50, 228],
          [d * 120, 224],
          [d * 140, 258],
          [d * 46, 262],
        ],
        0.4,
      ),
      '#ff7a45',
      3.4,
    );
  }
  // Gövde
  lit(
    ctx,
    blob(
      [
        [-70, -146],
        [0, -164],
        [70, -146],
        [84, -84],
        [58, 14],
        [0, 34],
        [-58, 14],
        [-84, -84],
      ],
      0.6,
    ),
    '#ff6a35',
    5,
    '#110710',
  );
  for (const [y, w] of [
    [-92, 58],
    [-56, 48],
    [-22, 38],
  ])
    line(
      ctx,
      [
        [-w, y],
        [0, y + 17],
        [w, y],
      ],
      2.4,
      'rgba(255,110,64,0.55)',
    );
  glow(
    ctx,
    poly([
      [0, -120],
      [15, -96],
      [0, -70],
      [-15, -96],
    ]),
    '#ffd08a',
    '#ff3a10',
    26,
  );
  // Omuzlar: üç dişli
  for (const d of [-1, 1]) {
    for (const [x, y, l] of [
      [82, -152, 74],
      [112, -138, 62],
      [134, -112, 46],
    ])
      lit(
        ctx,
        poly([
          [d * (x - 16), y + 12],
          [d * (x + l * 0.55), y - l],
          [d * (x + 16), y + 18],
        ]),
        '#ff8a50',
        3.4,
        '#140810',
      );
    lit(
      ctx,
      blob(
        [
          [d * 50, -160],
          [d * 104, -168],
          [d * 148, -132],
          [d * 150, -88],
          [d * 104, -94],
          [d * 60, -112],
        ],
        0.7,
      ),
      '#ff7a45',
      5,
      '#150911',
    );
  }
  // Sol kol: kılıca dayanır; sağ kol: yumruğu yanağında
  lit(
    ctx,
    blob(
      [
        [-138, -112],
        [-98, -100],
        [-112, -20],
        [-150, 22],
        [-176, 4],
        [-160, -50],
      ],
      0.6,
    ),
    '#ff6a35',
    4,
  );
  lit(
    ctx,
    blob(
      [
        [138, -112],
        [98, -104],
        [118, -44],
        [150, -22],
        [176, -48],
        [166, -90],
      ],
      0.6,
    ),
    '#ff6a35',
    4,
  );
  lit(
    ctx,
    blob(
      [
        [176, -46],
        [146, -26],
        [74, -150],
        [62, -186],
        [90, -190],
      ],
      0.5,
    ),
    '#ff8a50',
    4,
  );
  // Yere saplı büyük kılıç
  lit(
    ctx,
    poly([
      [-178, 30],
      [-150, 30],
      [-146, 236],
      [-164, 274],
      [-182, 236],
    ]),
    '#ffb27a',
    3.4,
    '#1c0c16',
  );
  line(
    ctx,
    [
      [-164, 44],
      [-164, 240],
    ],
    3,
    '#ff4a1e',
  );
  lit(
    ctx,
    poly([
      [-222, 12],
      [-164, 22],
      [-106, 12],
      [-112, 34],
      [-164, 42],
      [-216, 34],
    ]),
    '#ff8a50',
    3,
    '#1a0a14',
  );
  lit(
    ctx,
    poly([
      [-171, -34],
      [-157, -34],
      [-156, 18],
      [-172, 18],
    ]),
    '#ff8a50',
    2.4,
    '#1a0a14',
  );
  lit(
    ctx,
    blob(
      [
        [-184, -14],
        [-146, -18],
        [-142, 10],
        [-180, 14],
      ],
      0.7,
    ),
    '#ff9a60',
    3,
    '#1a0a14',
  );
  glow(ctx, oval(-164, -42, 8), '#ffb04a', '#ff3a10', 14);

  // Baş: uzun saç, dikenli taç
  for (const d of [-1, 1])
    lit(
      ctx,
      blob(
        [
          [d * 8, -262],
          [d * 44, -244],
          [d * 62, -190],
          [d * 70, -120],
          [d * 56, -72],
          [d * 40, -120],
          [d * 34, -180],
        ],
        0.6,
      ),
      '#d6452a',
      3.4,
      '#0a040a',
    );
  lit(
    ctx,
    blob(
      [
        [0, -266],
        [34, -250],
        [42, -212],
        [30, -174],
        [0, -154],
        [-30, -174],
        [-42, -212],
        [-34, -250],
      ],
      0.8,
    ),
    '#7a2018',
    3,
    '#120810',
  );
  for (let i = -3; i <= 3; i++) {
    const x = i * 13;
    lit(
      ctx,
      poly([
        [x - 8, -240],
        [x + 8, -240],
        [x + i * 5, -302 + Math.abs(i) * 9],
      ]),
      '#ffb060',
      2.6,
      '#1a0c10',
    );
  }
  line(
    ctx,
    [
      [-42, -238],
      [0, -230],
      [42, -238],
    ],
    7,
    '#8a4a14',
  );
  line(
    ctx,
    [
      [-42, -240],
      [0, -232],
      [42, -240],
    ],
    3,
    '#ffcf72',
  );
}

/** Kralın yanan gözleri: ayrı parça, sonradan tutuşur. (0,0) iki gözün ortası. */
export function kingEyes(ctx: Ctx): void {
  for (const d of [-1, 1]) {
    glow(
      ctx,
      poly([
        [d * 6, 3],
        [d * 14, -4],
        [d * 27, -7],
        [d * 20, 3],
        [d * 12, 6],
      ]),
      '#fff0b0',
      '#ff3a08',
      20,
    );
    taper(
      ctx,
      [
        [d * 18, -4],
        [d * 34, -12],
        [d * 48, -30],
      ],
      5,
      4,
      0.4,
      'rgba(255,120,40,0.85)',
    );
  }
}

/** Kralın tacı: (0,0) taban ortası, 220 birim geniş. */
export function crown(ctx: Ctx, dead = false): void {
  for (const back of [true, false]) {
    const y = back ? -16 : 0;
    for (let i = -3; i <= 3; i++) {
      if (back && Math.abs(i) === 3) continue;
      const x = i * (back ? 27 : 30);
      const l = (back ? 74 : 98) - Math.abs(i) * 9;
      const p = poly([
        [x - 15, y - 20],
        [x + 15, y - 20],
        [x + i * 8, y - 20 - l],
      ]);
      ctx.fillStyle = back ? '#0a0610' : '#191022';
      ctx.fill(p);
      ctx.strokeStyle = back ? '#3a2030' : '#8a5a70';
      ctx.lineWidth = 2.4;
      ctx.stroke(p);
      if (!back)
        line(
          ctx,
          [
            [x - 9, y - 24],
            [x + i * 8 - 1, y - 20 - l + 10],
          ],
          2,
          'rgba(255,190,160,0.7)',
        );
    }
    const band = new Path2D();
    const r = back ? -18 : 18;
    band.moveTo(-100, y - 28);
    band.quadraticCurveTo(0, y - 28 + r * 1.5, 100, y - 28);
    band.lineTo(94, y);
    band.quadraticCurveTo(0, y + r * 1.5, -94, y);
    band.closePath();
    const g = ctx.createLinearGradient(-100, 0, 100, 0);
    if (back) {
      g.addColorStop(0, '#3a2208');
      g.addColorStop(1, '#1a0f04');
    } else {
      g.addColorStop(0, '#7d4a12');
      g.addColorStop(0.3, '#ffe09a');
      g.addColorStop(0.55, '#d69a3a');
      g.addColorStop(1, '#5a320a');
    }
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#140a04';
    ctx.stroke(band);
    ctx.fillStyle = g;
    ctx.fill(band);
  }
  for (const i of [-2, -1, 0, 1, 2]) {
    const x = i * 36;
    const y = -3 - Math.abs(i) * Math.abs(i) * 1.9;
    const p = oval(x, y, 9 - Math.abs(i), 11 - Math.abs(i));
    ctx.fillStyle = '#2a0a08';
    ctx.fill(oval(x, y, 12 - Math.abs(i), 14 - Math.abs(i)));
    if (dead) {
      ctx.fillStyle = '#4a1a20';
      ctx.fill(p);
    } else glow(ctx, p, '#ff5a3a', '#ff2a10', 18);
    ctx.fillStyle = dead ? 'rgba(255,220,210,0.4)' : '#ffe6d6';
    ctx.fill(oval(x - 2.6, y - 4, 2.2, 3));
  }
}

/** Karanlıkta açılan göz çifti. */
export function darkEyes(ctx: Ctx): void {
  for (const d of [-1, 1])
    glow(
      ctx,
      poly([
        [d * 5, 3],
        [d * 13, -5],
        [d * 24, -9],
        [d * 21, 2],
        [d * 12, 6],
      ]),
      '#ffe2a0',
      '#ff3a08',
      13,
    );
}

/** Yukarıdan inen ışık huzmesi (beyaz, tint'lenir). 300x900, üst orta. */
export function shaft(ctx: Ctx): void {
  const rnd = seeded(6);
  for (let i = 0; i < 44; i++) {
    const x = (rnd() + rnd() - 1) * 88;
    const w = 5 + rnd() * 34;
    const g = ctx.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, 'rgba(255,255,255,0.062)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.028)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fill(
      poly([
        [x - w * 0.4, 0],
        [x + w * 0.4, 0],
        [x * 1.9 + w, 900],
        [x * 1.9 - w, 900],
      ]),
    );
  }
}

/** Zeminde yayılan çatlak: taç düşünce belirir. */
export function crack(ctx: Ctx): void {
  const rnd = seeded(33);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rnd() * 0.4;
    let x = 0;
    let y = 0;
    const pts: Pt[] = [[0, 0]];
    for (let k = 0; k < 5; k++) {
      const q = a + (rnd() - 0.5) * 0.9;
      const l = 16 + rnd() * 22;
      x += Math.cos(q) * l;
      y += Math.sin(q) * l * 0.36;
      pts.push([x, y]);
    }
    line(ctx, pts, 5, 'rgba(0,0,0,0.9)');
    line(ctx, pts, 1.8, '#ff6a2a');
  }
}
