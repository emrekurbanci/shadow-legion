import * as THREE from 'three';
import { BOSSES, KINDS } from './boss';
import type { Fiend } from './fiend';
import { BEASTS } from './beasts';
import { KINDS2 } from './horde2';
const ALL = [...KINDS, ...BOSSES, ...KINDS2, ...(BEASTS as any[])] as (typeof KINDS)[number][];
import { G, ShadowPass } from './toon';

const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
document.body.append(r.domElement);
const scene = new THREE.Scene();
const shadow = new ShadowPass(1024);
const W = window as any;
const made: Record<string, Fiend> = {};
W.made = made;
G.uL.value.set(-0.42, 0.78, 0.5).normalize();
G.uR1.value.set(0.85, 0.35, -0.55).normalize();
G.uR1C.value.setRGB(1, 0.42, 0.16, THREE.LinearSRGBColorSpace);
G.uR2.value.set(-0.85, 0.2, -0.5).normalize();
G.uR2C.value.setRGB(0.9, 0.16, 0.3, THREE.LinearSRGBColorSpace);
W.kinds = ALL.map((k) => k.id);
W.make = async (id: string): Promise<void> => {
  const k = ALL.find((q) => q.id === id)!;
  made[id] = await k.make();
};
/** Golge hâlinde dis kenara parlak cizgi ve hafif isik. `u`: 1 oyun birimi kac piksel. */
function halo(src: HTMLCanvasElement, u: number): HTMLCanvasElement {
  if (G.uShade.value <= 0) return src;
  const mk = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    return [c, c.getContext('2d', { willReadFrequently: true })!];
  };
  const [s, q] = mk();
  q.drawImage(src, 0, 0);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = '#5ad0ff';
  q.fillRect(0, 0, s.width, s.height);
  const [o, x] = mk();
  x.globalAlpha = 0.55;
  x.filter = `blur(${3.4 * u}px)`;
  x.drawImage(s, 0, 0);
  x.filter = 'none';
  x.globalAlpha = 1;
  const r = 0.95 * u;
  for (let i = 0; i < 12; i++) x.drawImage(s, Math.cos((i * Math.PI) / 6) * r, Math.sin((i * Math.PI) / 6) * r);
  x.drawImage(src, 0, 0);
  return o;
}
/** Tek kare: donus, boyut (metre), olcek (px/m), super ornekleme. */
W.snap = (id: string, what: string, t: number, yaw: number, box: number[], ppm: number, ss: number, pitch = 0.56, bg = ''): string => {
  const k = ALL.find((q) => q.id === id)!;
  const f = made[id];
  for (const o of Object.values(made)) scene.remove(o.root);
  scene.add(f.root);
  const p = anims(k, 16, 6, 8)[what][2](t);
  f.pose(p, t * 0.6, 0, 0, yaw);
  if ('settle' in f && what !== 'run') (f as any).settle();
  const [w, up, down] = box;
  const pw = Math.round(w * ppm * ss);
  const ph = Math.round((up + down) * ppm * ss);
  r.setPixelRatio(1);
  r.setSize(pw, ph, false);
  G.uRes.value.set(pw, ph);
  G.uLine.value = ss * 1.05;
  scene.updateMatrixWorld(true);
  shadow.cam.left = shadow.cam.bottom = -w / 1.6;
  shadow.cam.right = shadow.cam.top = w / 1.6;
  shadow.cam.updateProjectionMatrix();
  shadow.render(r, scene, new THREE.Vector3(0, up * 0.5, 0));
  const c = new THREE.OrthographicCamera(-w / 2, w / 2, up, -down, -20, 20);
  c.position.set(0, Math.sin(pitch) * 5, Math.cos(pitch) * 5);
  c.lookAt(0, 0, 0);
  r.setClearColor(0x000000, 0);
  r.render(scene, c);
  const o = document.createElement('canvas');
  o.width = Math.round(w * ppm);
  o.height = Math.round((up + down) * ppm);
  const q = o.getContext('2d')!;
  if (bg) {
    q.fillStyle = bg;
    q.fillRect(0, 0, o.width, o.height);
  }
  q.imageSmoothingQuality = 'high';
  const t0 = document.createElement('canvas');
  t0.width = o.width;
  t0.height = o.height;
  const tq = t0.getContext('2d')!;
  tq.imageSmoothingQuality = 'high';
  tq.drawImage(r.domElement, 0, 0, o.width, o.height);
  q.drawImage(halo(t0, ppm / k.upm), 0, 0);
  return o.toDataURL('image/png');
};
/** Boss'un golge hâli: koyu govde, parlak kenar. */
W.shade = (v: number): void => void (G.uShade.value = v);
W.ready = true;

// ---------- Kare baskisi ----------
import { anims, CYCLE } from './horde';
import { King } from './boss';
export interface Shot {
  k: string;
  a: string;
  v: number;
  i: number;
  c: HTMLCanvasElement;
  w: number;
  h: number;
  ax: number;
  ay: number;
}
const shots: Shot[] = [];
W.shots = shots;
const VIEWS = [0.5, 1.42, 2.52];
W.viewsOf = (id: string): number => (ALL.find((q) => q.id === id)!.views ?? VIEWS).length;
W.plan = (id: string, n: number[]): [string, number][] => Object.entries(anims(ALL.find((q) => q.id === id)!, n[0], n[1], n[2])).map(([a, [c]]) => [a, c]);
/** Bir hareketin bir yondeki butun kareleri. `px`: oyun birimi basina piksel. */
W.bake = (id: string, a: string, v: number, n: number[], px: number, ss: number, line: number, R = 1.9, most = 99): number => {
  const k = ALL.find((q) => q.id === id)!;
  const f = made[id];
  for (const o of Object.values(made)) scene.remove(o.root);
  scene.add(f.root);
  const [full, loop, P] = anims(k, n[0], n[1], n[2])[a];
  const cnt = Math.min(full, most);
  const yaw = (k.views ?? VIEWS)[v];
  const ppm = k.upm * px;
  const size = Math.ceil(R * 2 * ppm);
  r.setPixelRatio(1);
  r.setSize(size * ss, size * ss, false);
  G.uRes.value.set(size * ss, size * ss);
  G.uLine.value = ss * line;
  shadow.cam.left = shadow.cam.bottom = -R;
  shadow.cam.right = shadow.cam.top = R;
  shadow.cam.updateProjectionMatrix();
  const pitch = 0.56;
  const c = new THREE.OrthographicCamera(-R, R, R, -R, -20, 20);
  const up = R * 0.42;
  c.position.set(0, Math.sin(pitch) * 5, Math.cos(pitch) * 5);
  c.lookAt(0, 0, 0);
  c.position.add(new THREE.Vector3(0, up, 0).applyQuaternion(c.quaternion));
  r.setClearColor(0x000000, 0);
  const one = (u: number, t: number): void => {
    f.pose(P(u), t, 0, 0, yaw);
    scene.updateMatrixWorld(true);
    shadow.render(r, scene, new THREE.Vector3(0, 0.9, 0));
    r.render(scene, c);
  };
  for (const q of Object.values(made)) if (q !== f) q.root.visible = false;
  f.root.visible = true;
  if (f instanceof King) {
    const back = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    f.wind.copy(back).multiplyScalar(a === 'dash' ? 13 : a === 'run' ? 4.5 : a === 'cast' ? 1.5 : 2.5);
    if (a === 'cast') f.wind.y = 5;
    if (loop) f.warm(P, a === 'dash' ? 1.2 : 2.4, yaw);
    else {
      f.warm(() => P(0), 1.2, yaw);
    }
  }
  for (let i = 0; i < cnt; i++) {
    const u = loop ? i / cnt : cnt > 1 ? i / (cnt - 1) : 1;
    if (f instanceof King && i > 0) {
      // Kareler arasi pelerin gercek zamanda yurusun
      const m = loop ? Math.round((CYCLE / cnt) * 60) : 6;
      const u0 = loop ? (i - 1) / cnt : (i - 1) / (cnt - 1);
      for (let j = 1; j < m; j++) f.pose(P(u0 + ((u - u0) * j) / m), 0, 0, 0, yaw);
    }
    one(u, (loop ? u : 0.2) * CYCLE);
    let o = document.createElement('canvas');
    o.width = o.height = size;
    let x = o.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingQuality = 'high';
    x.drawImage(r.domElement, 0, 0, size, size);
    o = halo(o, px);
    x = o.getContext('2d', { willReadFrequently: true })!;
    const d = x.getImageData(0, 0, size, size).data;
    let [x0, y0, x1, y1] = [size, size, 0, 0];
    for (let yy = 0; yy < size; yy++)
      for (let xx = 0; xx < size; xx++)
        if (d[(yy * size + xx) * 4 + 3] > 10) {
          if (xx < x0) x0 = xx;
          if (xx > x1) x1 = xx;
          if (yy < y0) y0 = yy;
          if (yy > y1) y1 = yy;
        }
    if (x0 <= 0 || y0 <= 0 || x1 >= size - 1 || y1 >= size - 1) console.log('TASTI', id, a, v, i, x0, y0, x1, y1, size);
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const q = document.createElement('canvas');
    q.width = w;
    q.height = h;
    q.getContext('2d')!.drawImage(o, -x0, -y0);
    const gx = size / 2;
    const gy = size / 2 + up * ppm;
    shots.push({ k: id, a, v, i, c: q, w, h, ax: gx - x0, ay: gy - y0 });
  }
  return cnt;
};
/** Birkac sayfa eni ve yerlestirme kuraliyla dener, ekran kartinda en az yer tutani secer. */
W.pack = (S: number, q: number): unknown => {
  let best: ReturnType<typeof packTry> | null = null;
  for (const w of S > 1024 ? [1024, 1536, S] : [S]) for (const h of [0, 1]) {
    const r = packTry(w, S, h === 1);
    // Az sayfa yegdir: her sayfa ayri indirme ve cizimdir
    if (r && (!best || r.area * (1 + 0.1 * r.pages) < best.area * (1 + 0.1 * best.pages))) best = r;
  }
  return best!.out(q);
};
function packTry(S: number, H: number, low: boolean): { area: number; pages: number; out: (q: number) => { pages: string[]; frames: Record<string, Record<string, number[][][]>>; fill: number } } | null {
  const list = [...shots].sort((a, b) => b.h - a.h || b.w - a.w);
  type Rect = { x: number; y: number; w: number; h: number };
  const pages: { c: HTMLCanvasElement; free: Rect[]; low: number }[] = [];
  if (list.some((s) => s.w + 2 > S || s.h + 2 > H)) return null;
  const put: [number, HTMLCanvasElement, number, number][] = [];
  const add = (): void => void pages.push({ c: null as unknown as HTMLCanvasElement, free: [{ x: 0, y: 0, w: S, h: H }], low: 0 });
  add();
  const frames: Record<string, Record<string, number[][][]>> = {};
  let area = 0;
  for (const s of list) {
    const [w, h] = [s.w + 2, s.h + 2];
    let best: [number, number, number, number, number] | null = null;
    for (let tries = 0; tries < 2 && !best; tries++) {
      pages.forEach((p, pi) => {
        for (const f of p.free) if (f.w >= w && f.h >= h) {
          const sc = low ? f.y + h : Math.min(f.w - w, f.h - h);
          const s2 = low ? f.x : Math.max(f.w - w, f.h - h);
          if (!best || pi < best[0] || (pi === best[0] && (sc < best[3] || (sc === best[3] && s2 < best[4])))) best = [pi, f.x, f.y, sc, s2];
        }
      });
      if (!best) add();
    }
    const [pi, x, y] = best!;
    const p = pages[pi];
    put.push([pi, s.c, x + 1, y + 1]);
    p.low = Math.max(p.low, y + h);
    area += w * h;
    const U: Rect[] = [];
    for (const f of p.free) {
      if (x >= f.x + f.w || x + w <= f.x || y >= f.y + f.h || y + h <= f.y) {
        U.push(f);
        continue;
      }
      if (x > f.x) U.push({ x: f.x, y: f.y, w: x - f.x, h: f.h });
      if (x + w < f.x + f.w) U.push({ x: x + w, y: f.y, w: f.x + f.w - x - w, h: f.h });
      if (y > f.y) U.push({ x: f.x, y: f.y, w: f.w, h: y - f.y });
      if (y + h < f.y + f.h) U.push({ x: f.x, y: y + h, w: f.w, h: f.y + f.h - y - h });
    }
    p.free = U.filter((a, i) => !U.some((b, j) => i !== j && b.x <= a.x && b.y <= a.y && b.x + b.w >= a.x + a.w && b.y + b.h >= a.y + a.h && (j < i || b.w * b.h > a.w * a.h)));
    const o = ((frames[s.k] ??= {})[s.a] ??= [[], [], []]);
    o[s.v][s.i] = [pi, x + 1, y + 1, s.w, s.h, Math.round(s.ax * 10) / 10, Math.round(s.ay * 10) / 10];
  }
  const size = pages.map((p) => [S, Math.min(H, Math.ceil(p.low / 4) * 4)]);
  const total = size.reduce((a, [w, h]) => a + w * h, 0);
  return {
    area: total,
    pages: pages.length,
    out: (q) => {
      const cs = size.map(([w, h]) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return c;
      });
      for (const [pi, c, x, y] of put) cs[pi].getContext('2d')!.drawImage(c, x, y);
      return { pages: cs.map((c) => c.toDataURL('image/webp', q)), frames, fill: area / total };
    },
  };
}
