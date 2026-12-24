import { strand, taper, type HairTone } from './portrait';
import { blob, glow, line, oval, poly, type Ctx, type Pt } from './pen';
import { seeded } from './stage';

/** Boss yakın planları: 760x250 birimlik bantlar, (0,0) ortası. Alttan vuran kor ışığı, ağır siyah gölgeler. */
export const VILLAIN = { w: 760, h: 250 } as const;

const clip = (ctx: Ctx): void => {
  ctx.beginPath();
  ctx.rect(-VILLAIN.w / 2, -VILLAIN.h / 2, VILLAIN.w, VILLAIN.h);
  ctx.clip();
};

function back(ctx: Ctx, inner: string, mid: string): void {
  const g = ctx.createRadialGradient(0, 130, 20, 0, 40, 430);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, '#040208');
  ctx.fillStyle = g;
  ctx.fillRect(-380, -125, 760, 250);
}

/** Yanan göz: kor çekirdek, dışa savrulan alev kuyruğu. `d` +1 sağ göz. */
function fireEye(
  ctx: Ctx,
  x: number,
  y: number,
  d: number,
  k: number,
  core: string,
  mid: string,
  halo: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(d * k, k);
  ctx.globalCompositeOperation = 'lighter';
  const h = ctx.createRadialGradient(0, 0, 2, 0, 0, 92);
  h.addColorStop(0, halo);
  h.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = h;
  ctx.fillRect(-100, -100, 200, 200);
  ctx.globalCompositeOperation = 'source-over';
  // Alev kuyruğu dış köşeden yukarı kaçar
  for (const [dx, dy, w] of [
    [96, -46, 17],
    [80, -22, 12],
    [66, -62, 9],
  ])
    taper(
      ctx,
      [
        [14, 0],
        [dx * 0.55, dy * 0.12],
        [dx, dy],
      ],
      w,
      w * 0.55,
      0.4,
      mid,
    );
  glow(
    ctx,
    poly([
      [-36, 12],
      [-20, -5],
      [8, -13],
      [42, -17],
      [31, 4],
      [6, 14],
      [-16, 16],
    ]),
    mid,
    halo,
    26,
  );
  glow(
    ctx,
    poly([
      [-27, 10],
      [-12, -2],
      [10, -8],
      [32, -12],
      [22, 3],
      [4, 10],
      [-14, 12],
    ]),
    core,
    mid,
    12,
  );
  ctx.fillStyle = 'rgba(60,4,0,0.85)';
  ctx.fill(oval(6, 0, 2.6, 9.5, 0.2));
  ctx.restore();
}

function chain(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, k: number): void {
  const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / (30 * k));
  const a = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 0; i <= n; i++) {
    ctx.save();
    ctx.translate(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + Math.sin((i / n) * Math.PI) * 26);
    ctx.rotate(a);
    const flat = i % 2 === 0;
    const link = oval(0, 0, 22 * k, (flat ? 13 : 5) * k);
    ctx.lineWidth = 13 * k;
    ctx.strokeStyle = '#05040a';
    ctx.stroke(link);
    ctx.lineWidth = 8.5 * k;
    ctx.strokeStyle = '#3d4258';
    ctx.stroke(link);
    ctx.lineWidth = 2.6 * k;
    ctx.strokeStyle = '#a9b4d2';
    ctx.beginPath();
    ctx.ellipse(0, -1.5 * k, 22 * k, (flat ? 13 : 5) * k, 0, Math.PI * 1.08, Math.PI * 1.8);
    ctx.stroke();
    ctx.strokeStyle = '#ff7a35';
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.ellipse(0, 2 * k, 23 * k, (flat ? 14 : 6) * k, 0, 0.3, Math.PI * 0.75);
    ctx.stroke();
    ctx.restore();
  }
}

/** Zincirkıran: kırık boynuzlu ağır miğfer, vizörün içinde yanan gözler. */
function jailer(ctx: Ctx): void {
  back(ctx, '#a02c10', '#2c0a10');
  // Boynuzlar
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    const horn =
      d < 0
        ? blob(
            [
              [148, -60],
              [196, -84],
              [250, -92],
              [262, -78],
              [248, -70],
              [255, -56],
              [206, -34],
              [160, -10],
            ],
            0.4,
          )
        : blob(
            [
              [148, -60],
              [210, -92],
              [278, -132],
              [320, -180],
              [352, -190],
              [338, -120],
              [282, -58],
              [214, -20],
              [160, -6],
            ],
            0.9,
          );
    const g = ctx.createLinearGradient(150, -20, 300, -140);
    g.addColorStop(0, '#5b3a2c');
    g.addColorStop(0.5, '#c9a987');
    g.addColorStop(1, '#fff1d8');
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#05040a';
    ctx.lineJoin = 'round';
    ctx.stroke(horn);
    ctx.fillStyle = g;
    ctx.fill(horn);
    ctx.save();
    ctx.clip(horn);
    ctx.strokeStyle = 'rgba(40,14,10,0.55)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.arc(120, 40, 78 + i * 26, -1.5, 0.1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  // Miğfer
  const helm = blob(
    [
      [-176, 140],
      [-186, 20],
      [-164, -70],
      [-104, -132],
      [0, -156],
      [104, -132],
      [164, -70],
      [186, 20],
      [176, 140],
    ],
    0.8,
  );
  const steel = ctx.createLinearGradient(-190, -80, 190, 120);
  steel.addColorStop(0, '#8f9bbd');
  steel.addColorStop(0.32, '#4a5270');
  steel.addColorStop(0.62, '#232842');
  steel.addColorStop(1, '#5a2a26');
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#05040a';
  ctx.stroke(helm);
  ctx.fillStyle = steel;
  ctx.fill(helm);
  ctx.save();
  ctx.clip(helm);
  // Sert gölge: sağ yarı neredeyse siyah
  ctx.fillStyle = 'rgba(6,5,18,0.72)';
  ctx.fill(
    poly([
      [26, -170],
      [200, -170],
      [200, 150],
      [96, 150],
      [60, 60],
      [44, -20],
    ]),
  );
  // Alttan kor
  const em = ctx.createLinearGradient(0, 130, 0, 20);
  em.addColorStop(0, 'rgba(255,110,40,0.75)');
  em.addColorStop(1, 'rgba(255,80,30,0)');
  ctx.fillStyle = em;
  ctx.fillRect(-200, 20, 400, 120);
  // Alın sırtı
  const ridge = poly([
    [-17, -170],
    [17, -170],
    [13, -34],
    [0, -12],
    [-13, -34],
  ]);
  ctx.fillStyle = '#aab6d6';
  ctx.fill(ridge);
  ctx.fillStyle = '#2b3150';
  ctx.fill(
    poly([
      [2, -170],
      [17, -170],
      [13, -34],
      [0, -12],
    ]),
  );
  ctx.strokeStyle = '#05040a';
  ctx.lineWidth = 4;
  ctx.stroke(ridge);
  // Çizikler ve perçinler
  for (const [x0, y0, x1, y1] of [
    [-150, -58, -92, -104],
    [-134, -46, -104, -70],
    [-70, -122, -48, -86],
    [70, -96, 118, -62],
  ]) {
    line(
      ctx,
      [
        [x0, y0],
        [x1, y1],
      ],
      4,
      '#070714',
    );
    line(
      ctx,
      [
        [x0 + 1, y0 + 3],
        [x1 + 1, y1 + 3],
      ],
      1.4,
      'rgba(200,214,245,0.8)',
    );
  }
  for (let i = 0; i < 7; i++)
    for (const d of [-1, 1]) {
      const x = d * (60 + i * 18);
      const y = -52 + i * i * 1.5;
      ctx.fillStyle = '#05040a';
      ctx.fill(oval(x, y, 6));
      ctx.fillStyle = d < 0 ? '#b7c3e2' : '#59628a';
      ctx.fill(oval(x - 1, y - 1.2, 4));
    }
  // Vizör
  const slit = blob(
    [
      [-150, 4],
      [-120, -26],
      [-40, -10],
      [0, 8],
      [40, -10],
      [120, -26],
      [150, 4],
      [116, 36],
      [44, 34],
      [0, 26],
      [-44, 34],
      [-116, 36],
    ],
    0.3,
  );
  ctx.fillStyle = '#020104';
  ctx.fill(slit);
  ctx.strokeStyle = '#c2cdea';
  ctx.lineWidth = 3;
  ctx.stroke(slit);
  // Ağız ızgarası: aralarından kor sızar
  for (let i = -5; i <= 5; i++) {
    const x = i * 21;
    const bar = poly([
      [x - 6, 64 - Math.abs(i) * 2],
      [x + 6, 64 - Math.abs(i) * 2],
      [x + 5, 140],
      [x - 5, 140],
    ]);
    glow(ctx, bar, '#ff9a3c', '#ff4a12', 18);
    ctx.fillStyle = 'rgba(255,240,190,0.9)';
    ctx.fill(
      poly([
        [x - 2, 82],
        [x + 2, 82],
        [x + 2, 140],
        [x - 2, 140],
      ]),
    );
  }
  ctx.restore();
  fireEye(ctx, -76, 8, -1, 0.92, '#fffbd2', '#ffab2e', 'rgba(255,110,20,0.75)');
  fireEye(ctx, 76, 8, 1, 0.92, '#fffbd2', '#ffab2e', 'rgba(255,110,20,0.75)');
  chain(ctx, -400, -96, -196, 132, 1.25);
  chain(ctx, 410, -40, 190, 140, 1.25);
}

/** Kanatlı Dehşet: dört gözlü, dişleri açık gece canavarı. */
function horror(ctx: Ctx): void {
  back(ctx, '#7a1560', '#1e0630');
  // Kanat zarı
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    ctx.fillStyle = '#2a0a3e';
    ctx.fill(
      poly([
        [90, -130],
        [400, -150],
        [400, 130],
        [330, 60],
        [270, 132],
        [220, 50],
        [150, 120],
      ]),
    );
    for (const [x, y] of [
      [400, -60],
      [330, 66],
      [222, 54],
    ])
      taper(
        ctx,
        [
          [96, -140],
          [(96 + x) / 2 + 30, -90],
          [x, y],
        ],
        11,
        6,
        2,
        '#7a2a86',
      );
    ctx.restore();
  }
  // Kulaklar ve kafa
  const FUR = '#2b1040';
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    const ear = blob(
      [
        [88, -66],
        [150, -128],
        [236, -190],
        [214, -96],
        [176, -16],
        [128, 10],
      ],
      0.5,
    );
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#05020c';
    ctx.stroke(ear);
    ctx.fillStyle = d < 0 ? '#5a2a78' : '#3a1652';
    ctx.fill(ear);
    ctx.fillStyle = d < 0 ? '#c04a98' : '#7a2468';
    ctx.fill(
      blob(
        [
          [112, -58],
          [156, -108],
          [206, -152],
          [190, -88],
          [160, -26],
          [134, -14],
        ],
        0.5,
      ),
    );
    ctx.restore();
  }
  const rnd = seeded(12);
  const jag: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const a = Math.PI * 1.06 + (i / 40) * Math.PI * 0.88;
    const r = i % 2 ? 1 : 1.12 + rnd() * 0.07;
    jag.push([Math.cos(a) * 166 * r, 34 + Math.sin(a) * 146 * r]);
  }
  const head = poly([
    ...jag,
    [172, 52],
    [186, 74],
    [160, 80],
    [168, 106],
    [142, 108],
    [146, 150],
    [-146, 150],
    [-142, 108],
    [-168, 106],
    [-160, 80],
    [-186, 74],
    [-172, 52],
  ]);
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#05020c';
  ctx.stroke(head);
  const hg = ctx.createLinearGradient(-170, -110, 150, 120);
  hg.addColorStop(0, '#8a4aa8');
  hg.addColorStop(0.35, '#4a1f66');
  hg.addColorStop(1, FUR);
  ctx.fillStyle = hg;
  ctx.fill(head);
  ctx.save();
  ctx.clip(head);
  ctx.fillStyle = 'rgba(8,2,18,0.6)';
  ctx.fill(
    poly([
      [34, -140],
      [200, -140],
      [200, 160],
      [110, 160],
      [72, 40],
    ]),
  );
  // Tüy çizgileri
  for (let i = 0; i < 46; i++) {
    const a = Math.PI * 1.08 + rnd() * Math.PI * 0.84;
    const r = 96 + rnd() * 60;
    const x = Math.cos(a) * r * 1.08;
    const y = 34 + Math.sin(a) * r * 0.92;
    line(
      ctx,
      [
        [x, y],
        [x + Math.cos(a) * 17, y + Math.sin(a) * 15],
      ],
      2,
      i % 3 ? 'rgba(10,2,20,0.6)' : 'rgba(220,150,240,0.45)',
    );
  }
  // Burun yaprağı
  const nose = blob(
    [
      [0, -52],
      [18, -12],
      [30, 22],
      [15, 40],
      [0, 33],
      [-15, 40],
      [-30, 22],
      [-18, -12],
    ],
    0.6,
  );
  ctx.fillStyle = '#170526';
  ctx.fill(nose);
  ctx.strokeStyle = '#a8569c';
  ctx.lineWidth = 3;
  ctx.stroke(nose);
  ctx.fillStyle = '#050109';
  for (const d of [-1, 1]) ctx.fill(oval(d * 11, 26, 5, 8, d * 0.4));
  // Ağız
  const maw = blob(
    [
      [-112, 62],
      [-60, 56],
      [0, 66],
      [60, 56],
      [112, 62],
      [96, 150],
      [-96, 150],
    ],
    0.4,
  );
  glow(ctx, maw, '#4a0218', '#ff2a6a', 26);
  ctx.save();
  ctx.clip(maw);
  const throat = ctx.createRadialGradient(0, 140, 6, 0, 128, 104);
  throat.addColorStop(0, '#ff6a9a');
  throat.addColorStop(1, 'rgba(90,0,40,0)');
  ctx.fillStyle = throat;
  ctx.fillRect(-120, 50, 240, 100);
  ctx.restore();
  for (const [x, l, w] of [
    [-88, 44, 13],
    [-62, 74, 17],
    [-36, 34, 11],
    [-14, 24, 9],
    [14, 24, 9],
    [36, 34, 11],
    [62, 74, 17],
    [88, 44, 13],
  ]) {
    const y = 60 - Math.abs(x) * 0.02;
    const f = poly([
      [x - w, y - 4],
      [x + w, y - 4],
      [x + (x > 0 ? -3 : 3), y + l],
    ]);
    ctx.fillStyle = '#05020c';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#05020c';
    ctx.stroke(f);
    ctx.fillStyle = '#fff3e4';
    ctx.fill(f);
    ctx.fillStyle = 'rgba(150,60,120,0.55)';
    ctx.fill(
      poly([
        [x + 1, y - 4],
        [x + w, y - 4],
        [x + (x > 0 ? -3 : 3), y + l],
      ]),
    );
  }
  ctx.restore();
  const eye = (x: number, y: number, d: number, k: number): void =>
    fireEye(ctx, x, y, d, k, '#ffe9ff', '#ff4ac0', 'rgba(255,40,170,0.7)');
  eye(-84, 2, -1, 1.02);
  eye(84, 2, 1, 1.02);
  eye(-52, -58, -1, 0.5);
  eye(52, -58, 1, 0.5);
}

const RAVEN: HairTone = {
  root: '#1a1020',
  mid: '#2a1626',
  tip: '#7a1c1c',
  line: 'rgba(190,60,50,0.4)',
  ink: '#040206',
};

/** Kızıl Kral: dikenli taç, kül rengi yüz, çatlaklarından kor sızan ten. */
function tyrant(ctx: Ctx): void {
  back(ctx, '#b8321a', '#3a0810');
  // Yüz
  const face = blob(
    [
      [-190, -140],
      [190, -140],
      [182, 10],
      [150, 96],
      [104, 150],
      [-104, 150],
      [-150, 96],
      [-182, 10],
    ],
    0.6,
  );
  const g = ctx.createLinearGradient(-180, -60, 180, 110);
  g.addColorStop(0, '#d9bfc2');
  g.addColorStop(0.42, '#a4848f');
  g.addColorStop(1, '#5a3044');
  ctx.fillStyle = g;
  ctx.fill(face);
  ctx.save();
  ctx.clip(face);
  // Yüzün bir yanı karanlıkta
  ctx.fillStyle = 'rgba(16,4,18,0.72)';
  ctx.fill(
    blob(
      [
        [22, -150],
        [210, -150],
        [210, 160],
        [76, 160],
        [62, 96],
        [30, 70],
        [40, 20],
        [14, -30],
      ],
      0.25,
    ),
  );
  const em = ctx.createLinearGradient(0, 130, 0, 30);
  em.addColorStop(0, 'rgba(255,90,40,0.5)');
  em.addColorStop(1, 'rgba(255,70,30,0)');
  ctx.fillStyle = em;
  ctx.fillRect(-200, 30, 400, 100);
  // Göz çukurları
  for (const d of [-1, 1]) {
    const s = ctx.createRadialGradient(d * 92, 6, 8, d * 92, 2, 84);
    s.addColorStop(0, 'rgba(12,2,12,0.95)');
    s.addColorStop(0.55, 'rgba(24,4,18,0.6)');
    s.addColorStop(1, 'rgba(24,4,18,0)');
    ctx.fillStyle = s;
    ctx.fillRect(d * 92 - 90, -90, 180, 180);
  }
  // Burun ve elmacık
  taper(
    ctx,
    [
      [-14, -34],
      [-22, 30],
      [-20, 74],
    ],
    2,
    5,
    1,
    'rgba(46,14,30,0.85)',
  );
  ctx.fillStyle = 'rgba(28,6,20,0.9)';
  ctx.fill(
    blob(
      [
        [-20, 78],
        [-4, 70],
        [12, 78],
        [4, 87],
        [-12, 87],
      ],
      0.7,
    ),
  );
  taper(
    ctx,
    [
      [-168, 52],
      [-118, 74],
      [-84, 122],
    ],
    1,
    6,
    1,
    'rgba(60,20,36,0.7)',
  );
  // Ağız: dişleri görünen ince sırıtış
  taper(
    ctx,
    [
      [-66, 108],
      [-4, 122],
      [72, 98],
    ],
    1,
    6,
    1,
    '#1a0410',
  );
  for (const [x, y] of [
    [-34, 113],
    [30, 113],
  ]) {
    ctx.fillStyle = '#fff1e0';
    ctx.fill(
      poly([
        [x - 5, y],
        [x + 5, y],
        [x, y + 15],
      ]),
    );
  }
  // Kor çatlakları
  for (const pts of [
    [
      [-182, -8],
      [-158, 6],
      [-150, 28],
      [-130, 40],
      [-126, 60],
    ],
    [
      [-150, 28],
      [-168, 44],
    ],
    [
      [60, 132],
      [74, 104],
      [96, 92],
      [104, 66],
      [128, 54],
    ],
    [
      [96, 92],
      [122, 98],
    ],
    [
      [-54, -76],
      [-46, -52],
      [-56, -36],
    ],
  ] as Pt[][]) {
    ctx.save();
    ctx.shadowColor = '#ff4a12';
    ctx.shadowBlur = 16;
    line(ctx, pts, 4.4, '#ff5a1e');
    line(ctx, pts, 1.6, '#ffe6a0');
    ctx.restore();
  }
  ctx.restore();
  // Kaşlar: sert, içe çökük
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d, 1);
    taper(
      ctx,
      [
        [22, -10],
        [84, -52],
        [166, -56],
      ],
      17,
      17,
      2,
      '#0a0408',
    );
    ctx.restore();
  }
  fireEye(ctx, -92, 8, -1, 1.05, '#fff6c8', '#ff6a1e', 'rgba(255,60,10,0.8)');
  fireEye(ctx, 92, 8, 1, 1.05, '#fff6c8', '#ff6a1e', 'rgba(255,60,10,0.8)');
  // Saç
  for (const [a, b, c, d, e, f, k] of [
    [-330, -150, -350, 30, -300, 180, 130],
    [-236, -150, -258, 0, -204, 156, 96],
    [330, -150, 352, 30, 296, 180, 130],
    [238, -150, 262, 0, 200, 150, 96],
    [-150, -150, -196, -40, -166, 66, 66],
    [156, -150, 200, -50, 172, 58, 66],
    [-74, -150, -112, -80, -64, -4, 54],
    [40, -150, 66, -84, 30, -2, 50],
  ])
    strand(ctx, a, b, c, d, e, f, k, RAVEN);
  // Dikenli taç
  const band = blob(
    [
      [-262, -104],
      [-120, -84],
      [0, -78],
      [120, -84],
      [262, -104],
      [262, -150],
      [-262, -150],
    ],
    0.2,
  );
  ctx.fillStyle = '#09060e';
  ctx.fill(band);
  line(
    ctx,
    [
      [-262, -103],
      [-120, -84],
      [0, -78],
      [120, -84],
      [262, -103],
    ],
    7,
    '#7d4a12',
  );
  line(
    ctx,
    [
      [-262, -106],
      [-120, -87],
      [0, -81],
      [120, -87],
      [262, -106],
    ],
    3,
    '#ffcf72',
  );
  for (let i = -4; i <= 4; i++) {
    const x = i * 52;
    const y = -80 - i * i * 1.5;
    ctx.fillStyle = '#05040a';
    ctx.fill(
      poly([
        [x - 17, y - 2],
        [x + 17, y - 2],
        [x + i * 3, y - 90],
      ]),
    );
    if (i % 2 === 0) {
      glow(ctx, oval(x, y - 16, 8, 10), '#ff4a2e', '#ff2a10', 18);
      ctx.fillStyle = '#ffe2c8';
      ctx.fill(oval(x - 2.4, y - 20, 2.4, 3));
    }
  }
}

const LIST = [jailer, horror, tyrant];

export function villain(ctx: Ctx, i: number): void {
  ctx.save();
  clip(ctx);
  LIST[i](ctx);
  // Savrulan közler
  const rnd = seeded(40 + i);
  for (let k = 0; k < 34; k++) {
    const x = (rnd() - 0.5) * 760;
    const y = (rnd() - 0.5) * 250;
    const r = 1 + rnd() * 2.8;
    glow(
      ctx,
      oval(x, y, r * 1.7, r, -0.5),
      i === 1 ? '#ffb0f0' : '#ffd08a',
      i === 1 ? '#ff3ac0' : '#ff5a1a',
      9,
    );
  }
  ctx.restore();
}
