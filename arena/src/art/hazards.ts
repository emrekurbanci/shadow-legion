import type { EvoId } from '../config';
import { blob, draw, glow, limb, line, oval, poly, TAU, type Ctx, type Pt } from './pen';

/** Boss saldırılarının yerdeki ve havadaki parçaları; (0,0) tutunma noktası. */

/** Örümcek ağı: yarıçapı 100 birim, beyaz (tint ile boyanır). */
export function web(c: Ctx): void {
  const n = 13;
  const at = (i: number, r: number): Pt => {
    const a = (i / n) * TAU + Math.sin(i * 2.3) * 0.09;
    const k = r * (0.93 + 0.07 * Math.cos(i * 3.7));
    return [Math.cos(a) * k, Math.sin(a) * k];
  };
  const g = c.createRadialGradient(0, 0, 4, 0, 0, 100);
  g.addColorStop(0, 'rgba(255,255,255,0.34)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(-100, -100, 200, 200);
  for (let i = 0; i < n; i++) line(c, [[0, 0], at(i, 98)], 2.1, 'rgba(255,255,255,0.95)');
  c.lineCap = 'round';
  for (const [r, w] of [
    [16, 1.6],
    [31, 1.7],
    [47, 1.8],
    [64, 2],
    [82, 2.2],
  ]) {
    c.strokeStyle = 'rgba(255,255,255,0.86)';
    c.lineWidth = w;
    c.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = at(i % n, r);
      const b = at((i + 1) % n, r);
      if (i === 0) c.moveTo(a[0], a[1]);
      if (i === n) break;
      // İpler içe sarkar
      c.quadraticCurveTo((a[0] + b[0]) * 0.415, (a[1] + b[1]) * 0.415, b[0], b[1]);
    }
    c.stroke();
  }
  for (let i = 0; i < n; i += 2) {
    const [x, y] = at(i, 82);
    c.fillStyle = '#fff';
    c.fill(oval(x, y, 2.6));
  }
}

/** Zincirin iki halkası: sola dayalı 24 birim, uç uca dizilir. */
export function link(c: Ctx): void {
  const steel = { base: '#b79bff', shade: '#5a3ab0', light: '#ece2ff' };
  const face = new Path2D();
  face.ellipse(7, 0, 8.6, 5.6, 0, 0, TAU);
  face.ellipse(7, 0, 4.6, 2.2, 0, 0, TAU, true);
  draw(c, [{ path: limb(14, 0, 23, 0, 2.2, 2.2), ...steel }], 1.3, '#1c0f3a');
  draw(c, [{ path: face, ...steel }], 1.3, '#1c0f3a');
}
/** Zincirin ucu: sağa bakan çift tırnaklı kanca. */
export function hook(c: Ctx): void {
  const steel = { base: '#d3bfff', shade: '#6a4ac8', light: '#ffffff' };
  const parts = [1, -1].map((s) => ({
    path: blob(
      [
        [-8, 0],
        [2, s * 3],
        [6, s * 12],
        [17, s * 14],
        [27, s * 5],
        [21, s * 19],
        [8, s * 22],
        [-3, s * 13],
      ],
      0.7,
    ),
    ...steel,
  }));
  for (const p of parts) glow(c, p.path, '#8a5aff', '#a06aff', 9);
  draw(c, [...parts, { path: oval(-4, 0, 6.5), ...steel }], 1.8, '#1c0f3a');
  glow(c, oval(-4, 0, 2.6), '#ffffff', '#c79bff', 6);
}

/** Kan ışını: sola dayalı 128 birimlik parça; çekirdeği ak, kenarı kızıl. */
export function beam(c: Ctx): void {
  const g = c.createLinearGradient(0, -26, 0, 26);
  for (const [o, v] of [
    [0, 'rgba(255,10,60,0)'],
    [0.2, 'rgba(255,16,60,0.26)'],
    [0.34, 'rgba(255,40,80,0.85)'],
    [0.42, 'rgba(255,190,205,1)'],
    [0.5, 'rgba(255,255,255,1)'],
    [0.58, 'rgba(255,190,205,1)'],
    [0.66, 'rgba(255,40,80,0.85)'],
    [0.8, 'rgba(255,16,60,0.26)'],
    [1, 'rgba(255,10,60,0)'],
  ] as const)
    g.addColorStop(o, v);
  c.fillStyle = g;
  c.fillRect(0, -26, 128, 52);
}

/** Cadının kan küresi. */
export function orb(c: Ctx): void {
  glow(c, oval(0, 0, 11), '#c0102e', '#ff1a44', 14);
  const g = c.createRadialGradient(-3, -4, 1, 0, 0, 12);
  g.addColorStop(0, '#ffd3da');
  g.addColorStop(0.28, '#ff3a5c');
  g.addColorStop(0.72, '#8c0620');
  g.addColorStop(1, '#2a0009');
  c.fillStyle = g;
  c.fill(oval(0, 0, 11.5));
  c.strokeStyle = 'rgba(255,170,185,0.9)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(0, 0, 10.4, 2.6, 4.9);
  c.stroke();
  for (const a of [0.5, 2.4, 4.4]) {
    c.fillStyle = '#ff5a76';
    c.fill(oval(Math.cos(a) * 15.5, Math.sin(a) * 15.5, 2));
  }
}

/** Taş Muhafız'ın fırlattığı kaya. */
export function rock(c: Ctx): void {
  const out: Pt[] = [
    [-30, -12],
    [-17, -30],
    [6, -34],
    [27, -21],
    [33, 3],
    [22, 24],
    [-3, 31],
    [-25, 21],
    [-34, 4],
  ];
  draw(c, [{ path: poly(out), base: '#7a86a6', shade: '#3a4260', light: '#aab6d4', off: [-5, -7] }], 3);
  c.save();
  c.clip(poly(out));
  for (const l of [
    [
      [-17, -30],
      [-8, -8],
      [6, -34],
    ],
    [
      [-8, -8],
      [22, 24],
    ],
    [
      [-8, -8],
      [-34, 4],
    ],
    [
      [27, -21],
      [8, 2],
      [33, 3],
    ],
  ] as Pt[][])
    line(c, l, 2, 'rgba(20,24,44,0.6)');
  c.restore();
  // Rün çatlağı
  const cr: Pt[] = [
    [-14, 8],
    [-6, 13],
    [0, 6],
    [9, 14],
    [15, 8],
  ];
  c.save();
  c.shadowColor = '#4ae8ff';
  c.shadowBlur = 9;
  line(c, cr, 3.6, '#5af0ff');
  c.restore();
  line(c, cr, 1.6, '#ffffff');
}

/** Çizgi kesiğin uyarısı ve kendisi: yatay, 256 birim, ortası kalın. */
export function slit(c: Ctx): void {
  const lens = (h: number, a: number): void => {
    const g = c.createLinearGradient(-128, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.12, `rgba(255,255,255,${a})`);
    g.addColorStop(0.88, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-128, 0);
    c.quadraticCurveTo(0, -h, 128, 0);
    c.quadraticCurveTo(0, h, -128, 0);
    c.fill();
  };
  lens(18, 0.28);
  lens(9, 0.55);
  lens(3.4, 1);
}

/** Çekicin indiği yerde yarılan zemin: ortadan saçılan sivri çatlaklar (beyaz; oyunda renklenir). */
export function crack(c: Ctx): void {
  const r = (i: number): number => {
    const x = Math.sin(i * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  c.fillStyle = '#fff';
  const ray = (a: number, from: number, to: number, w: number, id: number): Pt[] => {
    const mid: Pt[] = [];
    let off = 0;
    for (let k = 0; k <= 5; k++) {
      const q = from + ((to - from) * k) / 5;
      off += k ? (r(id * 7 + k) - 0.5) * 0.17 * to : 0;
      mid.push([Math.cos(a) * q - Math.sin(a) * off, Math.sin(a) * q + Math.cos(a) * off]);
    }
    const side = (s: number): Pt[] =>
      mid.map(([x, y], k): Pt => {
        const h = s * w * (1 - k / 5);
        return [x - Math.sin(a) * h, y + Math.cos(a) * h];
      });
    c.fill(poly([...side(1), ...side(-1).reverse()]));
    return mid;
  };
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.7 * (r(i) - 0.5)) / n) * TAU;
    const L = 58 + 42 * r(i + 40);
    const mid = ray(a, 6, L, 3.4 + 3.6 * r(i + 80), i);
    if (i % 2) continue;
    // Yan kol
    c.save();
    c.translate(mid[2][0], mid[2][1]);
    ray(a + (r(i + 9) > 0.5 ? 0.75 : -0.75), 0, L * 0.42, 2.6, i + 30);
    c.restore();
  }
  c.fill(
    poly(
      Array.from({ length: 14 }, (_, i): Pt => {
        const q = 11 + 7 * r(i + 200);
        return [Math.cos((i / 14) * TAU) * q, Math.sin((i / 14) * TAU) * q];
      }),
    ),
  );
}

/** Kırmızısı ile mavisi yer değiştirmiş alev: oyuncunun ateş izi mavi yanar. */
export function cold(im: CanvasImageSource, w: number, h: number): HTMLCanvasElement {
  const o = document.createElement('canvas');
  o.width = w;
  o.height = h;
  const c = o.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(im, 0, 0, w, h, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const r = d.data[i];
    d.data[i] = d.data[i + 2];
    d.data[i + 2] = r;
  }
  c.putImageData(d, 0, 0);
  return o;
}

// ---------- Menü simgeleri (64x64) ----------
const GOLD = { base: '#e9b64f', shade: '#94631f', light: '#fff0b4' };
const STEEL = { base: '#a9bbdd', shade: '#4d5d83', light: '#f0f6ff' };
export const MENU_ICONS = {
  /** Yemin: kanatlı altın kalp, ortasında rün taşı */
  oath(c: Ctx): void {
    for (const s of [-1, 1]) {
      const wing: Pt[] = [
        [s * 7, -4],
        [s * 17, -20],
        [s * 31, -22],
        [s * 26, -14],
        [s * 31, -10],
        [s * 24, -4],
        [s * 27, 1],
        [s * 18, 5],
        [s * 9, 9],
      ];
      draw(c, [{ path: poly(wing), base: '#fff4d2', shade: '#c98f3c', light: '#ffffff', off: [0, -3] }], 2);
    }
    const heart = blob(
      [
        [0, 25],
        [-15, 9],
        [-17, -4],
        [-9, -13],
        [0, -7],
        [9, -13],
        [17, -4],
        [15, 9],
      ],
      0.75,
    );
    glow(c, heart, '#ffb02a', '#ffd76a', 9);
    draw(c, [{ path: heart, ...GOLD }], 2.2);
    const gem = poly([
      [0, -5],
      [7, 4],
      [0, 15],
      [-7, 4],
    ]);
    glow(c, gem, '#39cdf0', '#8ff4ff', 5);
    draw(c, [{ path: gem, base: '#5fe0f5', shade: '#1a6f9a', light: '#e8ffff', off: [-2, -3] }], 1.6);
  },
  /** Ruh alevi: içinden bakan iki göz */
  soul(c: Ctx): void {
    const flame = blob(
      [
        [0, 25],
        [-15, 19],
        [-19, 4],
        [-12, -8],
        [-13, -19],
        [-4, -13],
        [1, -29],
        [9, -14],
        [15, -19],
        [15, -5],
        [20, 6],
        [14, 20],
      ],
      0.8,
    );
    glow(c, flame, '#7a3bff', '#b05aff', 13);
    draw(c, [{ path: flame, base: '#b98aff', shade: '#5a22c8', light: '#ead9ff', off: [-3, -4] }], 2);
    for (const s of [-1, 1]) glow(c, oval(s * 6.4, 5, 3, 4.6, s * 0.3), '#ffffff', '#ffffff', 6);
  },
  /** Hedef: iç içe halkalar, ortada ok */
  goal(c: Ctx): void {
    for (const [r, col] of [
      [25, '#ff5a4e'],
      [18.5, '#fff2e4'],
      [12, '#ff5a4e'],
      [5.6, '#fff2e4'],
    ] as const)
      draw(c, [{ path: oval(-2, 3, r), base: col }], r > 20 ? 2.2 : 0);
    line(
      c,
      [
        [-2, 3],
        [19, -18],
      ],
      6,
      '#070912',
    );
    line(
      c,
      [
        [-2, 3],
        [19, -18],
      ],
      3,
      GOLD.base,
    );
    const tail: Pt[] = [
      [15, -14],
      [17, -25],
      [27, -31],
      [26, -23],
      [33, -22],
      [27, -12],
    ];
    draw(c, [{ path: poly(tail), ...GOLD }], 1.8);
  },
  gear(c: Ctx): void {
    const p: Pt[] = [];
    for (let i = 0; i < 8; i++)
      for (const [o, r] of [
        [-0.2, 20],
        [-0.13, 27.5],
        [0.13, 27.5],
        [0.2, 20],
      ])
        p.push([Math.cos((i * TAU) / 8 + o) * r, Math.sin((i * TAU) / 8 + o) * r]);
    draw(c, [{ path: poly(p), ...STEEL }], 2.2);
    draw(c, [{ path: oval(0, 0, 9), base: '#141a30' }], 1.8);
  },
  /** Kapı: açılan yer ve ana menü */
  gate(c: Ctx): void {
    const out = new Path2D('M-22 25 V-4 A22 22 0 0 1 22 -4 V25 Z');
    draw(c, [{ path: out, ...STEEL }], 2.2);
    const hole = new Path2D('M-14 25 V-3 A14 14 0 0 1 14 -3 V25 Z');
    glow(c, hole, '#ffb04a', '#ff8a2a', 9);
    c.save();
    c.clip(hole);
    c.fillStyle = '#ffe6a8';
    c.fill(oval(0, 25, 9, 22));
    c.restore();
    draw(c, [{ path: limb(-25, 26, 25, 26, 3.2, 3.2), ...GOLD }], 1.6);
  },
  /** Gölge zinciri: halkalar ve ucundaki kanca */
  chain(c: Ctx): void {
    const steel = { base: '#c9b4ff', shade: '#6a4ac0', light: '#f2eaff' };
    for (const [x, y, a] of [
      [-21, 20, -0.75],
      [-9, 8, -0.75],
    ]) {
      const ringPath = new Path2D();
      ringPath.ellipse(x, y, 11, 7, a, 0, TAU);
      ringPath.ellipse(x, y, 6, 2.8, a, 0, TAU, true);
      draw(c, [{ path: ringPath, ...steel }], 1.8);
    }
    const claw = blob(
      [
        [-3, 3],
        [4, -4],
        [14, -9],
        [15, -19],
        [5, -23],
        [-7, -16],
        [-4, -28],
        [10, -33],
        [25, -26],
        [27, -10],
        [17, 1],
        [8, 4],
        [2, 10],
      ],
      0.75,
    );
    glow(c, claw, '#7a4ae0', '#a06aff', 10);
    draw(c, [{ path: claw, ...steel }], 2.2);
  },
  /** Açık Dünya: katlanmış harita, üstünde yol ve hedef */
  hunt(c: Ctx): void {
    const w = 18;
    for (const [i, base, shade] of [
      [-1, '#ffe8b0', '#d8a860'],
      [0, '#e8c888', '#b98a48'],
      [1, '#ffe8b0', '#d8a860'],
    ] as const) {
      const [a, b] = [i % 2 ? 4 : -3, i % 2 ? -3 : 4];
      const [l, r] = [i <= 0 ? a : b, i < 0 ? b : i === 0 ? b : a];
      const p = poly([
        [i * w - w / 2, -19 + l],
        [i * w + w / 2, -19 + r],
        [i * w + w / 2, 23 + r],
        [i * w - w / 2, 23 + l],
      ]);
      draw(c, [{ path: p, base, shade }], 2);
    }
    c.setLineDash([5, 4]);
    line(
      c,
      [
        [-21, 17],
        [-12, 6],
        [0, 10],
        [8, -2],
      ],
      3,
      '#a8362a',
    );
    c.setLineDash([]);
    // Hedef: kızıl iğne
    const pin = blob(
      [
        [13, 4],
        [4, -14],
        [6, -25],
        [13, -29],
        [20, -25],
        [22, -14],
      ],
      0.8,
    );
    draw(c, [{ path: pin, base: '#ff4a52', shade: '#a81432', light: '#ff9a90' }], 2.2);
    draw(c, [{ path: oval(13, -19, 4.4), base: '#ffffff' }], 1.2);
  },
  /** Kamp ateşi */
  home(c: Ctx): void {
    for (const s of [-1, 1])
      draw(c, [{ path: limb(s * -20, 25, s * 16, 15, 4.4, 4), base: '#a8683c', shade: '#6a3a26' }], 2);
    const fire: Pt[] = [
      [0, 17],
      [-15, 10],
      [-16, -4],
      [-7, -12],
      [-6, -28],
      [5, -18],
      [9, -8],
      [16, -6],
      [15, 9],
    ];
    glow(c, blob(fire, 0.8), '#ff8a2a', '#ff6a1a', 12);
    draw(c, [{ path: blob(fire, 0.8), base: '#ff9a3a', shade: '#e0481c' }], 2);
    c.fillStyle = '#ffe9a0';
    c.fill(
      blob(
        [
          [0, 15],
          [-8, 8],
          [-3, -6],
          [3, -1],
          [8, 8],
        ],
        0.8,
      ),
    );
  },
  /** Güneş: her gün değişen savaş */
  sun(c: Ctx): void {
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      const l = i % 2 ? 25 : 30;
      const ray = poly([
        [x * l, y * l],
        [x * 15 - y * 5, y * 15 + x * 5],
        [x * 15 + y * 5, y * 15 - x * 5],
      ]);
      draw(c, [{ path: ray, base: '#ff8a5a', shade: '#c03a3a' }], 1.6);
    }
    draw(
      c,
      [{ path: oval(0, 0, 16), base: '#ffd45e', shade: '#f08a3a', light: '#fff4c4', off: [-3, -4] }],
      2,
    );
  },
};

// ---------- Evrim simgeleri (64x64) ----------
const crescent = (c: Ctx, r: number, w: number, a: number, col: string): void => {
  c.save();
  c.rotate(a);
  c.shadowColor = '#22c8ff';
  c.shadowBlur = 8;
  c.fillStyle = col;
  c.beginPath();
  c.arc(0, 0, r, -0.46, 0.46);
  c.quadraticCurveTo(r - w, 0, Math.cos(0.46) * r, -Math.sin(0.46) * r);
  c.fill();
  c.restore();
};

export const EVO_ICONS: Record<EvoId, (c: Ctx) => void> = {
  // Sekiz yöne açılan hilaller
  storm(c) {
    for (let i = 0; i < 6; i++) crescent(c, 29, 13, (i * TAU) / 6 + 0.3, '#eafdff');
    for (let i = 0; i < 6; i++) crescent(c, 18, 9, (i * TAU) / 6 + 0.82, '#4fd2f6');
    glow(c, oval(0, 0, 6), '#ffffff', '#ffd45e', 12);
  },
  // Taçlı yıldırım
  judge(c) {
    c.strokeStyle = '#ffd45e';
    c.lineWidth = 3;
    c.stroke(oval(0, -21, 17, 5));
    const z: Pt[] = [
      [7, -26],
      [-13, 4],
      [-2, 4],
      [-8, 28],
      [15, -6],
      [3, -6],
    ];
    glow(c, poly(z), '#3ab8ff', '#22b8ff', 12);
    draw(c, [{ path: poly(z), base: '#f4fdff', shade: '#7fdcff', off: [-2, -1] }], 2);
    for (const s of [-1, 1])
      line(
        c,
        [
          [s * 16, 2],
          [s * 22, 9],
          [s * 18, 12],
          [s * 26, 22],
        ],
        2.4,
        '#9fefff',
      );
  },
  // İç içe iki taş halka
  bastion(c) {
    const ring = (r: number, n: number, off: number, k: number): void => {
      for (let i = 0; i < n; i++) {
        c.save();
        c.rotate((i * TAU) / n + off);
        c.translate(0, -r);
        c.scale(k, k);
        const p = poly([
          [0, -7],
          [4.4, -1],
          [2.6, 7],
          [-2.6, 7],
          [-4.4, -1],
        ]);
        glow(c, p, '#1a9be0', '#1fd0ff', 6);
        draw(c, [{ path: p, base: '#9fecff', shade: '#1f76b8', light: '#f2feff' }], 1.2, '#0a2440');
        c.restore();
      }
    };
    ring(24, 7, 0, 1);
    ring(12, 4, 0.4, 0.9);
    glow(c, oval(0, 0, 3.4), '#fff', '#ffd45e', 8);
  },
  // Hortum
  cyclone(c) {
    c.lineCap = 'round';
    for (const [y, r, w, col] of [
      [-20, 25, 6, '#e8fdff'],
      [-9, 20, 5.4, '#8ff0ff'],
      [1, 15, 4.8, '#4fd2f6'],
      [11, 10, 4.2, '#8ff0ff'],
      [20, 5.5, 3.6, '#e8fdff'],
    ] as const) {
      c.save();
      c.shadowColor = '#22c8ff';
      c.shadowBlur = 7;
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.ellipse(y * 0.12, y, r, r * 0.3, 0, 0.5, 5.7);
      c.stroke();
      c.restore();
    }
  },
  // Üst üste kesikler
  thousand(c) {
    for (const [a, o, col] of [
      [0.7, 0, '#ffffff'],
      [-0.7, 0, '#ffffff'],
      [0.25, -12, '#7df3ff'],
      [-0.3, 11, '#7df3ff'],
      [1.35, 9, '#7df3ff'],
      [-1.3, -9, '#7df3ff'],
    ] as const) {
      c.save();
      c.rotate(a);
      c.translate(0, o);
      const p = new Path2D('M-29 0 Q0 -4.6 29 0 Q0 4.6 -29 0 Z');
      glow(c, p, col, '#22c8ff', 8);
      c.restore();
    }
  },
  // Ardında yarık bırakan gölge
  phantom(c) {
    for (const [x, a] of [
      [-18, 0.28],
      [-8, 0.5],
      [6, 1],
    ]) {
      c.save();
      c.translate(x, 0);
      c.globalAlpha = a;
      const body = blob(
        [
          [3, -24],
          [10, -18],
          [6, -10],
          [15, 2],
          [4, 6],
          [10, 24],
          [0, 12],
          [-12, 24],
          [-5, 5],
          [-9, -8],
          [-2, -14],
        ],
        0.35,
      );
      if (a === 1) glow(c, body, '#7df3ff', '#22c8ff', 9);
      c.fillStyle = a === 1 ? '#eafcff' : '#3fc4ea';
      c.fill(body);
      c.restore();
    }
    line(
      c,
      [
        [-30, 25],
        [28, 25],
      ],
      2.4,
      '#ff5a8a',
    );
  },
};
