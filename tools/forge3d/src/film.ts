import * as THREE from 'three';
import { BOSSES, Fallen, King, KINDS, Wing } from './boss';
import { add, blade as plainBlade, crown, gold, iron, lathe, skull, tube } from './build';
import { Actor } from './core';
import type { Fiend } from './fiend';
import { Sparks } from './fx';
import * as MV from './moves';
import { Post } from './post';
import { blend, E, pose, type Pose } from './rig';
import { arena, Fires, glow, ground, layer, tex, U, un } from './sets';
import { Ula } from './sword';
import { G, outline, ShadowPass, toon } from './toon';

const Q = new URLSearchParams(location.search);
const Wd = Number(Q.get('w') ?? 720);
const Ht = Number(Q.get('h') ?? 1280);
const SS = Number(Q.get('ss') ?? 1.5);
const FILM = Q.get('film') ?? 'intro';
const TALL = Ht > Wd;
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
r.setPixelRatio(1);
r.setSize(Wd, Ht, false);
document.body.append(r.domElement);
const cam = new THREE.PerspectiveCamera(28, Wd / Ht, 0.03, 1500);
const post = new Post(r, Wd, Ht, SS);
post.u.uGrain.value = 0.014;
const shadow = new ShadowPass(3072);
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
G.uRes.value.set(Wd * SS, Ht * SS);
const LINE = ((Math.max(Ht, Wd) * SS) / 1280) * (TALL ? 1.35 : 1.15);
const lerp = (x: number, y: number, k: number): number => x + (y - x) * k;
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 => a.clone().lerp(b, k);
/** Dikey / yatay kadraj icin ayri deger */
const ar = <T,>(a: T, b: T): T => (TALL ? a : b);
let seed = 1;
const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const setLight = (l: number[], lc: number[], amb: number[], r1: number[], c1: number[], r2: number[], c2: number[]): void => {
  G.uL.value.set(l[0], l[1], l[2]).normalize();
  G.uLC.value.setRGB(lc[0], lc[1], lc[2], THREE.LinearSRGBColorSpace);
  G.uAmb.value.setRGB(amb[0], amb[1], amb[2], THREE.LinearSRGBColorSpace);
  G.uR1.value.set(r1[0], r1[1], r1[2]).normalize();
  G.uR1C.value.setRGB(c1[0], c1[1], c1[2], THREE.LinearSRGBColorSpace);
  G.uR2.value.set(r2[0], r2[1], r2[2]).normalize();
  G.uR2C.value.setRGB(c2[0], c2[1], c2[2], THREE.LinearSRGBColorSpace);
};

interface Cam {
  p: THREE.Vector3;
  l: THREE.Vector3;
  fov: number;
  roll?: number;
}
interface Cut {
  id: string;
  len: number;
  scene: THREE.Scene;
  /** Kesme basinda bir kez */
  start: () => void;
  tick: (t: number, dt: number) => void;
  cam: (t: number) => Cam;
  /** Golge kutusu: merkez ve yaricap */
  shadow?: () => [THREE.Vector3, number];
  bg?: number;
}

// ---------- oyuncular ----------
const heroStage = new THREE.Scene();
const a = new Actor();
interface Act {
  p: Pose;
  at?: THREE.Vector3;
  yaw?: number;
  blink?: number;
  angry?: number;
  happy?: number;
  slash?: boolean;
  rune?: number;
}
const O = V();
let shake = 0;
/** Kesik izinin uzunluk carpani */
let reach = 1;
function hero(f: (t: number) => Act, t: number, dt: number): void {
  const s = f(t);
  a.face({ blink: s.blink ?? 0, angry: s.angry ?? 0, relaxed: s.happy ?? 0 });
  a.ula.blade.uniforms.uEmi.value.setScalar(0.12 + 1.15 * (s.rune ?? 1));
  const N = s.slash ? 6 : 1;
  for (let k = 1; k <= N; k++) {
    const q = f(t - dt + (dt * k) / N);
    a.trail.on = !!q.slash;
    a.advance(dt / N, q.p, q.at ?? O, q.yaw ?? 0);
    a.trail.push(a.ula.at(1.04 * reach), a.ula.at(0.12 + 0.35 * (reach - 1)), dt / N);
  }
}
/** Sovalyeyi bu sahneye alir. */
const enter = (s: THREE.Scene): void => {
  s.add(heroStage);
  heroStage.visible = true;
  a.ula.root.visible = true;
};
/** Kesme basinda sac ve pelerin yerlessin. */
function settle(f: (t: number) => Act, n = 50): void {
  const s = f(0);
  a.cape.reset();
  for (let k = 0; k < n; k++) a.advance(1 / 60, s.p, s.at ?? O, s.yaw ?? 0);
  a.trail.clear();
  a.trail.on = false;
}
/** Kilicin run yazisi asagidan yukari yanar: k 0..1. */
class RuneReveal {
  private readonly c = document.createElement('canvas');
  private readonly x: CanvasRenderingContext2D;
  private readonly t: THREE.CanvasTexture;
  constructor(
    m: THREE.ShaderMaterial,
    private readonly dir: 1 | -1 = 1,
  ) {
    const im = m.uniforms.uEmiMap.value.image as HTMLCanvasElement;
    this.src = im;
    this.c.width = im.width;
    this.c.height = im.height;
    this.x = this.c.getContext('2d')!;
    this.t = new THREE.CanvasTexture(this.c);
    this.t.flipY = m.uniforms.uEmiMap.value.flipY;
    this.t.colorSpace = THREE.NoColorSpace;
    m.uniforms.uEmiMap.value = this.t;
  }
  private readonly src: HTMLCanvasElement;
  set(k: number): void {
    const { c, x } = this;
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(this.src, 0, 0);
    x.globalCompositeOperation = 'multiply';
    const vert = c.height >= c.width;
    const L = vert ? c.height : c.width;
    const q = k * 1.12 - 0.06;
    const g = vert ? x.createLinearGradient(0, this.dir > 0 ? 0 : L, 0, this.dir > 0 ? L : 0) : x.createLinearGradient(this.dir > 0 ? 0 : L, 0, this.dir > 0 ? L : 0, 0);
    const cl = (v: number): number => Math.max(0, Math.min(1, v));
    g.addColorStop(cl(q - 0.05), '#fff');
    g.addColorStop(cl(q + 0.05), '#000');
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
    this.t.needsUpdate = true;
  }
}

/** Kameraya donuk duzlemde dev yelpaze kesik: sag alttan basin ustunden sol alta. */
function fan(t: number): Pose {
  const S = { u: [-1, -0.12, 0.3], v: [0.06, 1, 0.22], a: -48, b: 214, r: 0.36, c: [0, 1.22, 0.2] };
  const A = pose({ hip: [-0.04, 0.8, -0.04], hipR: [0.1, -0.7, 0.04], chest: [0.16, -0.72, 0.1], head: [0.03, 0.1, 0], LH: [0.22, 1.1, 0.34], elL: [0.8, -0.5, 0], RF: [-0.18, 0.141, -0.26], RFr: [0, -0.85, 0], LF: [0.12, 0.141, 0.24], LFr: [0, 0.05, 0], elR: [-0.8, -0.3, -0.5] });
  const B = pose({ hip: [0.06, 0.78, 0.16], hipR: [0.2, 0.5, -0.06], chest: [0.2, 0.78, -0.12], head: [0, 0.1, 0], LH: [0.4, 1.0, -0.32], elL: [0.6, 0.2, -0.8], RF: [-0.14, 0.18, -0.4], RFr: [0.4, -0.5, 0], LF: [0.14, 0.141, 0.4], LFr: [0, 0.1, 0], elR: [-0.4, -0.7, 0.4] });
  const wind = 0.1;
  const hit = 0.17;
  if (t < wind) return blend(MV.run(0.1, 0.6), { ...A, ...MV.swing(S, 0, -40) }, E.out(t / wind));
  const k = E.lin((t - wind) / hit);
  if (k < 1) {
    const e = 1 - Math.pow(1 - k, 1.6);
    return { ...blend(A, B, E.out(k)), ...MV.swing(S, e, -40 + 74 * e) };
  }
  return { ...B, ...MV.swing(S, 1 + 0.03 * E.out((t - wind - hit) / 0.3), 34) };
}

const cuts: Cut[] = [];
const fire = (s: THREE.Scene, n = 200): Sparks => new Sparks(s, n);
const embers = (s: Sparks, n: number, box: number[], at: THREE.Vector3, c = 0xff7a30, up = 0.3, size = 0.018): void => {
  for (let i = 0; i < n; i++) s.add(at.clone().add(V((rnd() - 0.5) * box[0], rnd() * box[1], (rnd() - 0.5) * box[2])), V(-0.1 - rnd() * 0.3, up * (0.4 + rnd()), 0), 9, size * (0.5 + rnd()), c, true);
};

// ---------- 1: kizil ay ve arena ----------
async function cutCity(dawn = false): Promise<Cut> {
  const scene = new THREE.Scene();
  const m = dawn ? 'dawn' : 'night';
  const [sk, c0, c1, c2, cl, co] = await Promise.all(['sky', 'city0', 'city1', 'city2', 'cloud', 'col'].map((n) => tex(`${n}_${m}.png`)));
  // Kompozisyon 1500x1000 piksel, dikey gorus 40 derece
  const px = (2 * Math.tan((20 * Math.PI) / 180)) / 1000;
  const put = (t: THREE.Texture, x: number, y: number, w: number, h: number, d: number, o: Parameters<typeof layer>[3] = {}): THREE.Mesh => {
    const k = px * d;
    const p = layer(t, w * k, h * k, o);
    p.position.set((x + w / 2 - 750) * k, (500 - y - h / 2) * k, -d);
    p.renderOrder = -d;
    scene.add(p);
    return p;
  };
  // Resmin ust satiri yukari dogru uzar: kamera aya bakarken bosluk gorunmez
  const S = put(sk, -250, -230 - 900, 2000, 1250 + 900, 1000, { gain: dawn ? 1 : 0.92 });
  const uv = S.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) if (uv.getY(i) > 0.5) uv.setY(i, 2150 / 1250);
  const hz: [number, number, number, number] = dawn ? [1, 0.72, 0.5, 0] : [0.42, 0.07, 0.08, 0];
  const cA = put(cl, -500, 330, 2500, 260, 700, { a: 0.7, fog: [hz[0], hz[1], hz[2], 0.1] });
  put(c0, -450, 330, 2400, 840, 420, { bias: 0.3, gain: 0.85 });
  const cB = put(cl, -600, 560, 2700, 200, 330, { a: 0.5, gain: 0.8 });
  put(co, ar(435, 350), ar(505, 470), ar(630, 800), ar(239, 304), 260, { gain: 1.05 });
  const heat = glow(1100 * px * 262, 420 * px * 262, dawn ? [0.16, 0.1, 0.05] : [0.17, 0.045, 0.01]);
  heat.position.set(0, (500 - 640) * px * 262, -258);
  scene.add(heat);
  const cC = put(cl, -700, 660, 3000, 220, 200, { a: 0.6, gain: 0.8 });
  put(c1, -760, 520, 3000, 1050, 150, { gain: 0.62 });
  put(c2, -1050, ar(470, 540), 3600, 1260, 84, { gain: 0.95 });
  const cD = put(cl, -500, 860, 2500, 360, 60, { a: 0.75, gain: 0.8 });
  // Yarasalar: siluet
  const bats: { g: THREE.Group; w: Wing[]; p: THREE.Vector3; v: THREE.Vector3; f: number }[] = [];
  if (!dawn)
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const w = [-1, 1].map((s) => new Wing(s, 1, 0x1a0410, 0x080206));
      w.forEach((q) => g.add(q.root));
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8).scale(0.8, 1.25, 0.8), w[0].root.children[0] instanceof THREE.Mesh ? (w[0].root.children[0] as THREE.Mesh).material : undefined);
      b.geometry.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(b.geometry.getAttribute('position').count), 1));
      g.add(b);
      const k = 1.5 + rnd() * 1.3;
      g.scale.setScalar(k);
      scene.add(g);
      bats.push({ g, w, p: V(-22 - rnd() * 18, 3 + rnd() * 11, -62 - rnd() * 30), v: V(9 + rnd() * 4, 0.6 + rnd(), 1), f: rnd() * 6 });
    }
  const sp = fire(scene, 90);
  embers(sp, 80, [16, 16, 20], V(0, -8, -18), dawn ? 0xffe0a0 : 0xff7a30, 0.7, 0.07);
  return {
    id: 'sehir',
    len: 5.2,
    scene,
    start: () => {
      setLight([0.2, 0.5, -0.8], [1, 0.8, 0.8], [0.5, 0.4, 0.5], [0, 0.4, -1], [1.2, 0.35, 0.15], [0.6, 0.6, -0.8], [0.9, 0.3, 0.2]);
      G.uSil.value = 1;
      post.u.uVig.value = 0.55;
      post.u.uBloom.value = 0.42;
    },
    bg: dawn ? 0x1a2858 : 0x08061a,
    tick: (t, dt) => {
      un(cA).o.value = t * 0.004;
      un(cB).o.value = t * 0.007;
      un(cC).o.value = t * 0.011;
      un(cD).o.value = t * 0.02;
      for (const b of bats) {
        b.p.addScaledVector(b.v, dt);
        b.g.position.copy(b.p);
        b.g.rotation.set(0.35, 0.5, 0.12);
        b.w.forEach((w) => w.step(t * 13 + b.f));
      }
      sp.step(dt, cam, t);
      post.u.uFade.value = Math.max(0, 1 - t / 0.9);
    },
    cam: (t) => {
      const k = E.io(t / 5.0);
      return { p: V(lerp(-4, 0, k), lerp(9, 0, k), lerp(0, -20, k)), l: V(lerp(-10, 0, k), lerp(ar(150, 165), ar(76, 6), k), -600), fov: ar(lerp(40, 52, k), lerp(26, 33, k)), roll: lerp(-0.05, 0, k) };
    },
  };
}

/** Iblisin catlak ve goz parlakligi. */
const demonGlow = (f: Fiend, k: number): void => {
  f.root.traverse((o: any) => {
    const u = o.material?.uniforms;
    if (!u) return;
    if (o.material.defines?.DEMON !== undefined) {
      const d = o.material.userData;
      d.c0 ??= u.uCrk.value.clone();
      u.uCrk.value.copy(d.c0).multiplyScalar(0.05 + k);
    } else if (u.uEmi && u.uEmiMap && u.uEmi.value.x + u.uEmi.value.y > 0.001) {
      const d = o.material.userData;
      d.e0 ??= u.uEmi.value.clone();
      u.uEmi.value.copy(d.e0).multiplyScalar(0.001 + k * 1.25);
    }
  });
};

// ---------- 2: golge yukselir ----------
async function cutRise(): Promise<Cut> {
  const scene = new THREE.Scene();
  const A = await arena({ gain: 0.55, wallZ: -9 });
  scene.add(A.root);
  un(A.wall).g.value = 0.55;
  // Onde dusen savascinin kilici ve kafatasi
  const sw = plainBlade();
  sw.position.set(-0.62, 0.62, 0.75);
  sw.rotation.set(0.1, 0.5, Math.PI - 0.28);
  scene.add(sw);
  const sk = skull(1.05);
  sk.position.set(0.66, 0.09, 0.95);
  sk.rotation.set(-0.3, -0.7, 0.35);
  scene.add(sk);
  const find = (id: string) => KINDS.find((k) => k.id === id)!;
  const M = await Fallen.make();
  scene.add(M.root);
  const others: { f: Fiend; k: (typeof KINDS)[number]; x: number; z: number; d: number; yaw: number }[] = [];
  for (const [id, x, z, d] of [['claw', -1.75, -1.6, 0.55], ['brute', 1.95, -2.2, 0.75], ['imp', -0.95, -2.7, 0.95], ['claw', 0.95, -3.4, 1.05], ['horned', -2.7, -3.6, 1.15], ['imp', 2.6, -3.9, 1.3], ['imp', 0.1, -4.4, 1.35], ['brute', -1.5, -5.4, 1.45]] as [string, number, number, number][]) {
    const k = find(id);
    const f = await k.make();
    scene.add(f.root);
    others.push({ f, k, x, z, d, yaw: -x * 0.13 });
  }
  const back = glow(9, 6, [0.55, 0.12, 0.05]);
  back.position.set(0, 1.8, -7);
  scene.add(back);
  const fog = glow(14, 2.6, [0.10, 0.05, 0.14], 'fog');
  fog.position.set(0, 0.9, -1.2);
  scene.add(fog);
  const fog2 = glow(9, 1.5, [0.07, 0.03, 0.1], 'fog');
  fog2.position.set(0, 0.45, 1.4);
  scene.add(fog2);
  const sp = fire(scene, 160);
  embers(sp, 90, [7, 3, 6], V(0, 0, -1), 0xff6a24, 0.5);
  // Bas onde, omuzlar cokuk; sonra gogus acilir, basi arkaya atip kukrer
  const bow = pose({ hip: [0, 0.82, -0.02], hipR: [0.16, 0.1, 0], chest: [0.42, 0.06, 0.04], head: [0.5, 0.05, 0.1], RH: [-0.36, 0.72, 0.16], LH: [0.36, 0.74, 0.22], blade: [0.35, 0.1, 0.5], edge: [0.1, -0.8, 0.3], elR: [-1, 0.3, -0.5], elL: [1, 0.3, -0.5], RF: [-0.2, 0.141, -0.1], LF: [0.21, 0.141, 0.12], RFr: [0, -0.4, 0], LFr: [0, 0.35, 0], grip: [0, 0.1, 0.3], toe: [0, 0] });
  const howl = pose({ hip: [0, 0.8, 0.02], hipR: [0.04, -0.12, 0], chest: [-0.16, -0.08, 0.02], head: [-0.16, 0.05, 0.03], RH: [-0.52, 0.86, 0.2], LH: [0.5, 1.02, 0.26], blade: [0.5, 0.15, 0.6], edge: [0.5, -0.5, 0.6], elR: [-1, 0.35, -0.4], elL: [1, 0.15, -0.45], RF: [-0.29, 0.141, -0.2], LF: [0.27, 0.141, 0.2], RFr: [0, -0.55, 0], LFr: [0, 0.35, 0], grip: [0, 0.25, 0.2], toe: [0, 0] });
  const claws = pose({ hip: [0, 0.84, -0.04], hipR: [0.1, 0, 0], chest: [0.25, 0, 0], head: [0.55, 0, 0], RH: [-0.42, 0.78, 0.2], LH: [0.42, 0.78, 0.2], blade: [0.6, 0.2, 0.4], edge: [0.1, -0.7, 0.6], elR: [-1, 0.2, -0.3], elL: [1, 0.2, -0.3], RF: [-0.2, 0.141, -0.06], LF: [0.2, 0.141, 0.08], RFr: [0, -0.35, 0], LFr: [0, 0.3, 0], grip: [0, 0.1, 0.1], toe: [0, 0] });
  return {
    id: 'golge',
    len: 4.8,
    scene,
    start: () => {
      setLight([-0.35, 0.8, 0.45], [0.62, 0.6, 0.85], [0.42, 0.38, 0.62], [0.8, 0.4, -0.7], [1.5, 0.42, 0.14], [-0.85, 0.3, -0.6], [1.2, 0.22, 0.3]);
      post.u.uVig.value = 0.75;
      M.pose(bow, 0, 0, 0, 0.2, -2.05);
      M.settle();
    },
    tick: (t, dt) => {
      const k = E.io((t - 0.5) / 1.5);
      const fg = un(A.floor);
      const pool = E.out(t / 1.1);
      fg.pool.value.set(0, 0, 0.05 + 0.95 * pool, 1);
      fg.warm.value.set(0, 0.2, 2.6, 0.55 * E.io((t - 1.6) / 0.6));
      const u = E.io((t - 2.05) / 0.45);
      const heave = 0.016 * Math.sin(t * 9) * u;
      M.wind.set(-1.2 + 5 * u, 1.5 + 5.5 * u, -2 * u);
      M.pose({ ...blend(bow, howl, u), hip: [0, lerp(0.82, 0.8, u) + heave * 0.4, 0.02 * u] }, t, 0, 0, 0.2 - 0.2 * u, -2.05 * (1 - k));
      M.capeStep(1 / 60);
      const lit = E.io((t - 1.55) / 0.35) * (1 + 0.5 * Math.max(0, 1 - Math.abs(t - 2.15) / 0.3));
      demonGlow(M, lit);
      if (t > 0.5 && t < 2.1) for (let i = 0; i < 2; i++) sp.add(V((rnd() - 0.5) * 1.1, 0.05, (rnd() - 0.5) * 0.8), V((rnd() - 0.5) * 0.8, 1.2 + rnd() * 1.8, (rnd() - 0.5) * 0.6), 0.9, 0.02 + rnd() * 0.02, 0xff5a20);
      others.forEach((o, i) => {
        const s = t - 1.9 - o.d * 0.95;
        o.f.root.visible = true;
        const q = E.out((t - 1.2 - o.d * 0.9) / 0.9);
        o.f.pose(blend(claws, o.k.run(0.1 + i * 0.13), 0.35 + 0.05 * Math.sin(t * 3 + i)), t + i * 0.2, o.x, o.z, o.yaw);
        o.f.root.position.y = -2.7 * (1 - q);
        demonGlow(o.f, 0.85 * E.io(s / 0.16));
      });
      A.fires.step(t, cam);
      sp.step(dt, cam, t, V(-0.1, 0.1, 0));
      if (t > 2.1 && t < 2.45) shake = 0.05;
      post.u.uLines.value = t > 2.1 ? Math.max(0, 0.5 - (t - 2.1) * 0.9) : 0;
      post.u.uLinesC.value.set(0.5, 0.56);
      post.u.uFlash.value.set(1, 0.5, 0.25, t > 2.06 ? Math.max(0, 0.32 - (t - 2.06) * 1.6) : 0);
    },
    cam: (t) => {
      const k = E.io(t / 2.0);
      const q = E.io((t - 2.5) / 2.2);
      return { p: V(lerp(lerp(0.75, 0.32, k), 0, q), lerp(lerp(0.32, 0.5, k), 1.35, q), lerp(lerp(3.5, 3.05, k), ar(5.3, 4.4), q)), l: V(lerp(0, 0, k), lerp(lerp(ar(0.42, 0.5), ar(1.02, 1.36), k), ar(0.95, 1.02), q), lerp(0, -1.2, q)), fov: ar(38, 28), roll: lerp(0.05, -0.03, k) };
    },
    shadow: () => [V(0, 0.6, -0.8), 2.6],
  };
}

// ---------- 3: tahttaki kral ----------
let king: King;
const kingStage = new THREE.Group();
/** One egilmis oturur: iki eli dizlerinin arasina dikili kilicin ustunde. */
const SIT = (t: number): Pose =>
  pose({
    hip: [0, 0.6, -0.08],
    hipR: [0.06, 0, 0],
    chest: [0.16 + 0.012 * Math.sin(t * 1.6), 0, 0],
    head: [0.12, 0, 0],
    RH: [-0.035, 0.73, 0.46],
    blade: [0, -0.998, 0.06],
    edge: [1, 0, 0],
    elR: [-1, -0.05, -0.2],
    LH: [0.05, 0.78, 0.47],
    elL: [1, -0.05, -0.2],
    RF: [-0.32, 0.141, 0.36],
    RFr: [0, -0.5, 0],
    LF: [0.32, 0.141, 0.36],
    LFr: [0, 0.5, 0],
    grip: [0, 0.03, 0.9],
    toe: [0, 0],
  });
function throne(): THREE.Group {
  const g = new THREE.Group();
  const stone = toon({ color: 0x5a4f6e, s1: [0.6, 0.54, 0.7], s2: [0.32, 0.27, 0.44], rim: 0.7, line: 2, ink: [0.03, 0.02, 0.05], side: THREE.DoubleSide });
  const cloth = toon({ color: 0x8a1626, s1: [0.58, 0.46, 0.6], s2: [0.3, 0.2, 0.36], rim: 0.5, line: 1.4, ink: [0.05, 0.01, 0.03], side: THREE.DoubleSide });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.ShaderMaterial): void => void add(g, new THREE.BoxGeometry(w, h, d).translate(x, y, z), m);
  // Basamaklar
  for (let i = 0; i < 4; i++) box(2.7 + i * 0.9, 0.19, 2.1 + i * 0.85, 0, -0.095 - i * 0.19, -0.2 + i * 0.21, stone);
  box(1.06, 0.46, 0.8, 0, 0.23, -0.2, stone);
  box(0.84, 0.09, 0.68, 0, 0.5, -0.18, cloth);
  for (const s of [-1, 1]) {
    box(0.17, 0.42, 0.8, s * 0.54, 0.66, -0.2, stone);
    add(g, tube([[s * 0.54, 0.9, -0.6], [s * 0.54, 0.9, 0.1], [s * 0.54, 0.86, 0.24], [s * 0.54, 0.76, 0.24]], 0.062), gold);
    const k = skull(1.1);
    k.position.set(s * 0.54, 0.9, 0.27);
    k.rotation.x = -0.1;
    g.add(k);
    // Yan kuleler
    const p = lathe([[0.1, 0], [0.13, 0.1], [0.085, 0.2], [0.085, 1.85], [0.13, 1.95], [0.1, 2.05], [0.02, 2.72], [0, 2.75]], 8);
    p.translate(s * 0.66, 0, -0.62);
    add(g, p, iron);
    add(g, new THREE.TorusGeometry(0.1, 0.022, 6, 16).rotateX(Math.PI / 2).translate(s * 0.66, 1.95, -0.62), gold);
  }
  // Arkalik: sivri kemer, dikenli tac
  const sh = new THREE.Shape();
  sh.moveTo(-0.6, 0.4);
  sh.lineTo(-0.6, 1.75);
  sh.quadraticCurveTo(-0.52, 2.35, 0, 2.95);
  sh.quadraticCurveTo(0.52, 2.35, 0.6, 1.75);
  sh.lineTo(0.6, 0.4);
  add(g, new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, -0.74), stone);
  const c = new THREE.Shape();
  c.moveTo(-0.43, 0.5);
  c.lineTo(-0.43, 1.65);
  c.quadraticCurveTo(-0.36, 2.1, 0, 2.5);
  c.quadraticCurveTo(0.36, 2.1, 0.43, 1.65);
  c.lineTo(0.43, 0.5);
  add(g, new THREE.ExtrudeGeometry(c, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -0.61), cloth);
  add(g, tube([[-0.5, 0.5, -0.55], [-0.5, 1.7, -0.55], [-0.3, 2.28, -0.55], [0, 2.68, -0.55], [0.3, 2.28, -0.55], [0.5, 1.7, -0.55], [0.5, 0.5, -0.55]], 0.032, 60), gold);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.2;
    const y = 2.95 - Math.abs(x) * 1.55;
    add(g, tube([[x, y - 0.1, -0.68], [x * 1.12, y + 0.3, -0.68], [x * 1.3, y + (i === 0 ? 0.95 : 0.62), -0.7]], 0.026, 10), iron);
  }
  add(g, new THREE.OctahedronGeometry(0.1, 0).scale(0.8, 1.3, 0.5).translate(0, 2.62, -0.52), toon({ color: 0xff3a24, emi: [1.4, 0.2, 0.05], rim: 0.2, line: 1.2, ink: [0.2, 0.02, 0.01] }));
  return g;
}
async function hall(): Promise<{ scene: THREE.Scene; fires: Fires; sp: Sparks; fogs: THREE.Mesh[] }> {
  const scene = new THREE.Scene();
  const A = await arena({ wall: 'fhall', wallZ: -5.4, W: 1 / 26, gain: 0.42, sky: false });
  un(A.wall).g.value = 0.62;
  scene.add(A.root);
  A.root.position.y = -0.76;
  const T = throne();
  scene.add(T);
  // Kirmizi hali
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 9), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; void main(){ float e = abs(vUv.x-.5)*2.; vec3 c = mix(vec3(.30,.03,.06), vec3(.62,.36,.12), step(.84,e)*step(e,.93)); c *= .7 + .3*sin(vUv.y*180.)*.1 + .3*smoothstep(0.,1.,vUv.y); gl_FragColor = vec4(c,1.); }' }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, -0.745, 5.2);
  rug.userData.noShadow = true;
  scene.add(rug);
  // Sutunlar
  const col = toon({ color: 0x4a4258, s1: [0.56, 0.5, 0.68], s2: [0.28, 0.23, 0.4], rim: 0.9, line: 2, ink: [0.02, 0.01, 0.04] });
  for (const s of [-1, 1])
    for (const z of [-2.4, 1.2]) {
      add(scene, lathe([[0.62, -0.76], [0.62, -0.5], [0.5, -0.36], [0.4, -0.2], [0.4, 5], [0.6, 5.4], [0.7, 6]], 10).translate(s * ar(2.35, 3.3), 0, z), col);
    }
  const fires = A.fires;
  const { brazier } = await import('./build');
  for (const s of [-1, 1]) {
    const b = brazier(true);
    b.scale.setScalar(1.5);
    b.position.set(s * 1.55, -0.76, 0.75);
    scene.add(b);
    fires.add(V(s * 1.55, 0.76 + 1.17, 0.75), 1.5);
    const l = glow(5, 5, [0.5, 0.17, 0.04]);
    l.position.set(s * 1.55, 0.9, 0.5);
    scene.add(l);
  }
  const beam = glow(2.6, 8, [0.42, 0.06, 0.09], 'beam');
  beam.position.set(0, 3.2, -0.9);
  scene.add(beam);
  const f1 = glow(12, 2.2, [0.12, 0.03, 0.06], 'fog');
  f1.position.set(0, 0.1, 1.6);
  scene.add(f1);
  const sp = fire(scene, 160);
  embers(sp, 130, [6, 5, 7], V(0, -0.7, 1), 0xff7a30, 0.35, 0.02);
  return { scene, fires, sp, fogs: [f1] };
}
async function cutThrone(): Promise<Cut[]> {
  const H = await hall();
  H.scene.add(kingStage);
  const eyes = (k: number): void => {
    king.root.traverse((o: any) => {
      const u = o.material?.uniforms;
      if (!u?.uEmi || !o.material.userData?.iris) return;
      u.uEmi.value.set(0.8 * k, 0.3 * k, 0.1 * k);
      u.uColor.value.setScalar(lerp(0.3, 1, Math.min(1, k)));
    });
  };
  const L = (): void => setLight([0.3, 0.55, 0.78], [0.72, 0.6, 0.72], [0.46, 0.36, 0.52], [0.85, 0.35, -0.5], [1.5, 0.5, 0.16], [-0.85, 0.35, -0.5], [1.5, 0.5, 0.16]);
  const wide: Cut = {
    id: 'taht',
    len: 2.7,
    scene: H.scene,
    start: () => {
      L();
      king.wind.set(0, 0, 0);
      king.pose(SIT(0), 0);
      king.settle();
      post.u.uVig.value = 0.75;
    },
    tick: (t, dt) => {
      king.pose(SIT(t), 0);
      eyes(0.4);
      H.fires.step(t, cam);
      H.sp.step(dt, cam, t);
    },
    cam: (t) => {
      const k = E.io(t / 2.9);
      return { p: V(lerp(-0.5, -0.12, k), lerp(-0.42, 0.55, k), lerp(ar(6.9, 6.0), ar(3.9, 3.7), k)), l: V(0, lerp(1.55, 1.14, k), -0.2), fov: ar(34, 26), roll: lerp(0.03, 0, k) };
    },
    shadow: () => [V(0, 1.0, 0), 1.9],
  };
  const close: Cut = {
    id: 'kral',
    len: 1.7,
    scene: H.scene,
    start: () => {
      L();
      king.settle();
      post.u.uVig.value = 0.85;
    },
    tick: (t, dt) => {
      const u = E.io((t - 0.28) / 0.4);
      const p = SIT(t);
      king.pose({ ...p, head: [lerp(0.46, 0.02, u), 0.05, lerp(-0.1, 0, u)] }, 0);
      eyes(lerp(0.15, 1.9, E.io((t - 0.5) / 0.16)));
      H.fires.step(t, cam);
      H.sp.step(dt, cam, t);
      const q = t - 0.6;
      post.u.uFlash.value.set(1, 0.35, 0.15, q > 0 ? Math.max(0, 0.3 - q * 1.6) : 0);
    },
    cam: (t) => {
      const h = king.raw('C_Head').localToWorld(V(0, 0.055, -0.08));
      const k = E.out(t / 1.7);
      return { p: V(h.x + lerp(0.14, 0.09, k), h.y - 0.035, h.z + lerp(1.25, 1.05, k)), l: V(h.x, h.y + 0.012, h.z), fov: ar(24, 15.5), roll: 0.05 };
    },
    shadow: () => [king.raw('C_Head').getWorldPosition(V()), 0.42],
  };
  return [wide, close];
}

// ---------- 4: Ula bekliyor ----------
async function cutUla(): Promise<Cut[]> {
  const scene = new THREE.Scene();
  const [ft, sg] = await Promise.all([tex('ffloor.jpg'), tex('sigil.png')]);
  const F = ground(ft, sg, 1400 * U * 0.62, { gain: 0.34, tint: [0.62, 0.8, 1.25], far: 9, fog: [0.006, 0.014, 0.04] });
  scene.add(F);
  const u = new Ula();
  u.root.rotation.set(-Math.PI / 2, 0, 0);
  u.root.position.set(0, 1.12, 0);
  const holder = new THREE.Group();
  holder.add(u.root);
  scene.add(holder);
  const R = new RuneReveal(u.blade, 1);
  const beam = glow(1.7, 7, [0.10, 0.42, 0.75], 'beam');
  beam.position.set(0, 3.1, -0.4);
  scene.add(beam);
  const halo = glow(3.4, 3.4, [0.05, 0.42, 0.8]);
  halo.position.set(0, 0.75, -0.25);
  scene.add(halo);
  const fogs = [glow(9, 1.7, [0.03, 0.10, 0.2], 'fog'), glow(6, 1.1, [0.03, 0.09, 0.17], 'fog')];
  fogs[0].position.set(0, 0.5, -1.4);
  fogs[1].position.set(0, 0.25, 1.1);
  fogs.forEach((f) => scene.add(f));
  // Cevrede diz cokmus gibi saplanmis eski kiliclar
  for (let i = 0; i < 9; i++) {
    const w = 0.5 + (i / 9) * Math.PI * 2;
    const b = plainBlade(i % 3 === 0);
    b.position.set(Math.sin(w) * (2.1 + (i % 2) * 0.5), 0.62, Math.cos(w) * (2.1 + (i % 2) * 0.5) - 0.5);
    b.rotation.set(0.12 * Math.sin(i * 3), w, Math.PI + 0.2 * Math.sin(i * 7));
    if (b.position.z < 0.6) scene.add(b);
  }
  const sp = fire(scene, 150);
  embers(sp, 100, [4, 3, 4], V(0, 0, -0.3), 0x5adfff, 0.28, 0.014);
  const L = (): void => setLight([0.25, 0.8, 0.55], [0.92, 0.98, 1.06], [0.5, 0.58, 0.86], [0.85, 0.3, -0.6], [0.2, 0.75, 1.25], [-0.85, 0.3, -0.6], [0.2, 0.6, 1.1]);
  const wide: Cut = {
    id: 'ula',
    len: 4.0,
    scene,
    start: () => {
      L();
      holder.visible = true;
      heroStage.visible = false;
      scene.add(heroStage);
      halo.position.set(0, 0.75, -0.25);
      beam.visible = true;
      post.u.uVig.value = 0.75;
      post.u.uBloom.value = 0.85;
    },
    tick: (t, dt) => {
      const k = E.io((t - 0.5) / 2.3);
      R.set(k);
      const pulse = 0.85 + 0.15 * Math.sin(t * 5);
      u.blade.uniforms.uEmi.value.setScalar((0.3 + 1.2 * k) * pulse);
      const f = un(F);
      f.rune.value = 1.0 * E.io((t - 1.5) / 1.3) * pulse;
      f.ring.value = 0.05 + 1.3 * E.io((t - 1.5) / 1.7);
      un(halo).k.value = 0.1 + 0.8 * k * pulse;
      un(beam).k.value = 0.4 + 0.6 * k;
      sp.step(dt, cam, t);
    },
    cam: (t) => {
      const k = E.io(t / 4.1);
      const w = lerp(-0.55, 0.12, k);
      const d = lerp(ar(2.0, 1.9), ar(4.4, 3.6), k);
      return { p: V(Math.sin(w) * d, lerp(0.55, 1.15, k), Math.cos(w) * d), l: V(0, lerp(1.0, 0.72, k), 0), fov: ar(lerp(27, 36, k), lerp(20, 25, k)), roll: lerp(0.07, 0, k) };
    },
    shadow: () => [V(0, 0.6, 0), 1.4],
  };
  // El kabzayi kavrar: yakin plan
  const REACH = (t: number): Act => {
    const k = E.io((t - 0.1) / 0.55);
    const grab = E.snap((t - 0.62) / 0.12);
    return {
      p: pose({
        hip: [0, 0.93, 0],
        hipR: [0.02, 0.25, 0],
        chest: [0.1, 0.1, 0],
        head: [0.2, 0, 0],
        RH: [lerp(-0.42, -0.252, k), lerp(1.0, 1.2, k) - 0.012 * grab, lerp(0.16, 0.35, k)],
        blade: [0, -1, 0.02],
        edge: [0.62, 0, 0.78],
        elR: [-0.9, -0.5, -0.2],
        LH: [0.3, 0.92, 0],
        RF: [-0.13, 0.141, -0.05],
        LF: [0.12, 0.141, 0.1],
        grip: [0, 0.02, 0.4],
      }),
      yaw: Math.PI + 0.0,
      rune: 1.3 + 1.2 * grab,
    };
  };
  const near: Cut = {
    id: 'kabza',
    len: 1.5,
    scene,
    start: () => {
      L();
      holder.visible = true;
      heroStage.visible = true;
      a.ula.root.visible = false;
      a.cape.wind.set(3, 0.5, 0);
      a.hero.wind(V(1, 0.1, 0), 0.5);
      settle((t) => ({ ...REACH(t), at: V(-0.2, 0, 0.42) }));
      R.set(1);
      // Kamera arkadan bakar: isima sovalyenin gerisinde kalsin
      setLight([-0.5, 0.75, -0.6], [0.88, 0.95, 1.05], [0.46, 0.54, 0.84], [0.8, 0.3, 0.6], [0.2, 0.75, 1.25], [-0.85, 0.3, 0.5], [0.2, 0.6, 1.1]);
      halo.position.set(0, 1.0, 1.6);
      beam.visible = false;
      post.u.uBloom.value = 0.6;
      post.u.uVig.value = 0.8;
    },
    tick: (t, dt) => {
      hero((q) => ({ ...REACH(q), at: V(-0.2, 0, 0.42) }), t, dt);
      const g = E.snap((t - 0.62) / 0.12);
      u.blade.uniforms.uEmi.value.setScalar(1.0 + 1.3 * g);
      un(F).rune.value = 0.6 + 0.6 * g;
      un(F).ring.value = 2;
      un(halo).k.value = 0.5 + 1.0 * g;
      sp.step(dt, cam, t);
      const q = t - 0.64;
      if (q > 0 && q < 0.05) {
        shake = 0.02;
        for (let i = 0; i < 70; i++) {
          const w = rnd() * 6.28;
          sp.add(V(0, 1.12, 0), V(Math.cos(w) * (0.5 + rnd() * 2.4), 0.4 + rnd() * 2.2, Math.sin(w) * (0.5 + rnd() * 2)), 0.5 + rnd() * 0.5, 0.012 + rnd() * 0.014, i % 3 ? 0x5adfff : 0xffffff);
        }
      }
      post.u.uFlash.value.set(0.7, 0.95, 1, q > 0 ? Math.max(0, 0.55 - q * 3.2) + Math.max(0, (t - 1.3) / 0.2) : 0);
      post.u.uLines.value = q > 0 ? Math.max(0, 0.8 - q * 2) : 0;
      post.u.uLinesC.value.set(0.5, 0.55);
    },
    cam: (t) => {
      const k = E.out(t / 1.5);
      return { p: V(lerp(0.62, 0.52, k), lerp(1.42, 1.36, k), lerp(-1.02, -0.86, k)), l: V(0, 1.12, 0.02), fov: ar(33, 24), roll: -0.08 };
    },
    shadow: () => [V(0, 1.05, 0.1), 0.6],
  };
  return [wide, near];
}

// ---------- 5: kapi ----------
async function cutGate(): Promise<Cut[]> {
  const scene = new THREE.Scene();
  const A = await arena({ gain: 0.62, wallZ: -8.5, W: 1 / 22, braz: [[-2.6, -2.2], [2.6, -2.2]] });
  scene.add(A.root);
  un(A.wall).g.value = 0.8;
  const door = glow(7.4, 9, [1.5, 0.42, 0.08]);
  door.position.set(0, 2.6, -8.3);
  scene.add(door);
  const rays = glow(6.5, 9, [0.75, 0.2, 0.05], 'beam');
  rays.position.set(0, 3.2, -7.6);
  scene.add(rays);
  const fog = glow(16, 2.4, [0.16, 0.05, 0.05], 'fog');
  fog.position.set(0, 0.8, -3.2);
  scene.add(fog);
  // Suru: kapidan cikan siluetler
  const mob: { f: Fiend; k: (typeof KINDS)[number]; x: number; z: number; v: number; ph: number }[] = [];
  const ids = ['imp', 'claw', 'horned', 'brute', 'imp', 'claw', 'imp', 'horned', 'imp', 'claw', 'imp', 'brute'];
  for (let i = 0; i < ids.length; i++) {
    const k = KINDS.find((q) => q.id === ids[i])!;
    const f = await k.make();
    scene.add(f.root);
    mob.push({ f, k, x: ((i % 4) - 1.5) * 0.72 + (rnd() - 0.5) * 0.5, z: -8.4 - Math.floor(i / 4) * 1.15 - rnd() * 0.6, v: 2.0 + rnd() * 0.6, ph: rnd() });
  }
  const sp = fire(scene, 200);
  embers(sp, 130, [9, 4.5, 9], V(0, 0, -4), 0xff7a30, 0.6, 0.026);
  const BACK = (t: number): Act => ({ p: { ...MV.idle(t), hipR: [0, -0.2, 0], chest: [0, 0.1, 0], head: [-0.05, 0.05, 0], RH: [-0.36, 0.86, -0.02], blade: [-0.42, -0.86, 0.12], edge: [-0.9, 0.42, 0], LFr: [0, 0.2, 0], hip: [0, 0.93, 0] }, at: V(0, 0, 0), yaw: Math.PI, rune: 1.2 });
  const L1 = (): void => setLight([0.1, 0.5, -0.85], [1.12, 0.62, 0.42], [0.42, 0.36, 0.6], [0.5, 0.3, -0.85], [1.9, 0.62, 0.2], [-0.5, 0.3, -0.85], [1.9, 0.62, 0.2]);
  const wide: Cut = {
    id: 'kapi',
    len: 3.4,
    scene,
    start: () => {
      L1();
      scene.add(heroStage);
      heroStage.visible = true;
      a.ula.root.visible = true;
      a.cape.wind.set(3.2, 0.5, 4.2);
      a.hero.wind(V(0.5, 0.1, 1), 0.8);
      settle(BACK);
      mob.forEach((m, i) => (m.z = -8.4 - Math.floor(i / 4) * 1.15 - m.ph * 0.6));
      post.u.uVig.value = 0.65;
      post.u.uBloom.value = 0.9;
    },
    tick: (t, dt) => {
      hero(BACK, t, dt);
      const open = E.io((t - 0.2) / 1.2);
      un(door).k.value = 0.25 + 1.0 * open + 0.06 * Math.sin(t * 9);
      un(rays).k.value = open;
      un(A.floor).warm.value.set(0, -8.2, 9.5, 0.85 * open);
      mob.forEach((m) => {
        if (t > 1.0) m.z += m.v * dt;
        m.f.pose(m.k.run((t * 1.35 + m.ph) % 1), t, m.x, m.z, 0);
        m.f.root.visible = m.z > -8.35;
      });
      A.fires.step(t, cam);
      sp.step(dt, cam, t, V(0, 0, 0.9));
      if (t > 1.0) shake = Math.max(shake, 0.012);
    },
    cam: (t) => {
      const k = E.io(t / 3.4);
      return { p: V(lerp(0.75, 0.25, k), lerp(0.35, 0.62, k), lerp(ar(3.0, 2.7), ar(4.2, 3.6), k)), l: V(lerp(0.1, 0, k), lerp(1.25, 1.5, k), -2), fov: ar(40, 30), roll: lerp(-0.06, 0, k) };
    },
    shadow: () => [V(0, 0.8, 0), 1.6],
  };
  // Gozler
  const FACE = (t: number): Act => ({ p: { ...MV.idle(2), head: [lerp(0.12, 0.02, E.io((t - 0.1) / 0.3)), 0.1, 0] }, yaw: -0.08, blink: t < 0.32 ? 1 : Math.max(0, 1 - (t - 0.32) / 0.07), rune: 1, angry: 0.85 });
  const eyes: Cut = {
    id: 'gozler',
    len: 1.15,
    scene,
    start: () => {
      enter(scene);
      setLight([0.55, 0.35, 0.8], [1.02, 0.95, 1.0], [0.8, 0.78, 0.95], [0.85, 0.35, -0.55], [1.4, 0.5, 0.2], [-0.85, 0.25, -0.5], [0.4, 0.9, 1.3]);
      a.hero.wind(V(-1, 0.12, 0.1), 0.85);
      a.cape.wind.set(-7, 1, -1);
      settle(FACE);
      mob.forEach((m) => (m.f.root.visible = false));
      post.u.uVig.value = 0.75;
    },
    tick: (t, dt) => {
      hero(FACE, t, dt);
      A.fires.step(t, cam);
      sp.step(dt, cam, t);
      post.u.uFlash.value.set(0.7, 0.95, 1, t > 0.32 ? Math.max(0, 0.7 - (t - 0.32) * 4.5) : 0);
      post.u.uLines.value = t > 0.32 ? Math.max(0, 0.35 - (t - 0.32) * 0.5) : 0;
      post.u.uLinesC.value.set(0.5, 0.53);
    },
    cam: (t) => {
      const h = a.at('head', 0, 0.064, -0.1);
      return { p: h.clone().add(V(0.07 - t * 0.03, 0.008, ar(0.84, 0.8) - 0.08 * E.out(t))), l: h.add(V(0.004, 0.012, 0)), fov: ar(22, 12.5), roll: 0.06 };
    },
    shadow: () => [a.at('head', 0, 0.05, 0), 0.3],
  };
  // Atilis ve kesik
  const T1 = 0.95;
  const DASHES = (t: number): Act => {
    if (t < T1) return { p: MV.run(t / 0.42, 0.78), at: V(0, 0, 0), yaw: Math.PI, rune: 1.5, angry: 0.8 };
    const u = t - T1;
    return { p: fan(u), at: V(0, 0, -0.75 * E.out(u / 0.25)), yaw: Math.PI, slash: u > 0.09 && u < 0.3, rune: 1.7, angry: 0.9 };
  };
  const front = [
    { x: -0.55, z: -2.55 },
    { x: 0.35, z: -2.8 },
    { x: 1.1, z: -3.2 },
    { x: -1.35, z: -3.3 },
  ];
  const rush: Cut = {
    id: 'atilis',
    len: 2.15,
    scene,
    start: () => {
      L1();
      enter(scene);
      reach = ar(1.18, 1.75);
      a.trail.life = 0.4;
      a.cape.wind.set(0.8, 1.4, 11);
      a.hero.wind(V(0, 0.16, 1), 1.1);
      settle(DASHES);
      post.u.uVig.value = 0.6;
      mob.forEach((m, i) => {
        m.f.root.visible = true;
        m.z = i < 4 ? front[i].z - 2.4 : -7.2 - (i - 4) * 0.45;
        if (i < 4) m.x = front[i].x;
      });
    },
    tick: (t, dt) => {
      // Kosarken zemin ve duvar ona dogru akar
      const go = t < T1 ? t : T1;
      A.root.position.z = go * 4.6 - 1.5;
      door.position.z = -8.3 + A.root.position.z;
      rays.position.z = -7.6 + A.root.position.z;
      hero(DASHES, t, dt);
      mob.forEach((m, i) => {
        if (t < T1 + 0.05) m.z += (i < 4 ? 2.4 / T1 : 3.4) * dt;
        if (i < 4 && t > T1 + 0.37) m.f.root.visible = false;
        m.f.pose(m.k.wind && i < 4 && t > T1 * 0.75 ? blend(m.k.run((t * 1.7 + m.ph) % 1), m.k.wind, E.io((t - T1 * 0.75) / 0.25)) : m.k.run((t * 1.7 + m.ph) % 1), t, m.x, m.z, 0);
      });
      for (let i = 0; i < 2; i++) if (t < T1) sp.add(V((rnd() - 0.5) * 3.4, rnd() * 2, -5), V(0, 0, 11 + rnd() * 5), 0.55, 0.02 + rnd() * 0.02, 0xff7a30);
      A.fires.step(t, cam);
      sp.step(dt, cam, t);
      const hit = T1 + 0.24;
      const u = t - hit;
      post.u.uLines.value = t < T1 ? 0.28 : u > 0 ? Math.max(0, 0.95 - u * 1.4) : 0.1;
      post.u.uLinesC.value.set(0.5, 0.52);
      post.u.uImpact.value = u > 0 && u < 0.13 ? 1 : 0;
      post.u.uNeg.value = u < 0.066 ? 1 : 0;
      if (u > 0 && u < 0.03) {
        shake = 0.12;
        for (let i = 0; i < 110; i++) {
          const w = rnd() * 6.28;
          sp.add(V((rnd() - 0.5) * 1.4, 0.9 + rnd() * 0.5, -2.4), V(Math.cos(w) * (1 + rnd() * 6), rnd() * 5, Math.sin(w) * 3 + 2), 0.5 + rnd() * 0.6, 0.02 + rnd() * 0.03, i % 3 ? 0x55dcff : 0xffffff);
        }
      }
      if (u > 0.12 && u < 0.2)
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 9; j++) sp.add(V(mob[i].x + (rnd() - 0.5) * 0.5, 0.3 + rnd() * 1.4, mob[i].z), V((rnd() - 0.5) * 5, rnd() * 3, (rnd() - 0.5) * 2 - 1), 0.5 + rnd() * 0.5, 0.03 + rnd() * 0.03, j % 3 ? 0xff6a24 : 0xffd080);
      // Beyaza gider: baslik oyunda belirir
      post.u.uFlash.value.set(0.9, 0.98, 1, Math.max(0, (t - 1.62) / 0.38));
    },
    cam: (t) => {
      const k = E.io(t / T1);
      return { p: V(lerp(1.0, 0.55, k), lerp(0.45, 0.7, k), lerp(2.4, 2.75, k)), l: V(lerp(0.05, 0, k), lerp(1.0, 1.05, k), -0.9), fov: ar(46, 34), roll: lerp(0.1, -0.05, k) };
    },
    shadow: () => [V(0, 0.8, -0.8), 2.4],
  };
  return [wide, eyes, rush];
}

// ---------- final ----------
async function cutCrown(): Promise<Cut[]> {
  const scene = new THREE.Scene();
  const [ft, sg, wt, fr] = await Promise.all([tex('ffloor.jpg'), tex('sigil.png'), tex('fwall.jpg'), tex('fire.png')]);
  const F = ground(ft, sg, 1400 * U * 0.42, { gain: 0.62, far: 5.5, fog: [0.05, 0.018, 0.04] });
  F.position.set(-3.1, 0, 0.4);
  scene.add(F);
  const wall = layer(wt, 44, 6.7, { gain: 0.5, bias: 3.4 });
  wall.position.set(0, 3, -9);
  wall.renderOrder = -20;
  scene.add(wall);
  const fires = new Fires(fr);
  for (const x of [-2.4, 2.6]) fires.add(V(x, 0.9, -5), 1.2);
  scene.add(fires.root);
  const cr = crown();
  cr.scale.setScalar(1.15);
  scene.add(cr);
  const shape = glow(3, 2, [0.4, 0.1, 0.03]);
  shape.position.set(0, 0.6, -2.4);
  scene.add(shape);
  const fog = glow(6, 0.7, [0.09, 0.04, 0.09], 'fog');
  fog.position.set(0, 0.22, -0.8);
  scene.add(fog);
  const sp = fire(scene, 260);
  embers(sp, 90, [2.6, 1.6, 2.6], V(0, 0, -0.5), 0xff6a24, 0.35, 0.008);
  /** Dusus: iki sekme, sonra yuvarlanip durur. */
  const drop = (t: number): { y: number; rx: number; rz: number; x: number } => {
    const g = 7.5;
    const h0 = 1.1;
    const t0 = Math.sqrt((2 * h0) / g);
    const y0 = 0.05;
    if (t < t0) return { y: y0 + h0 - 0.5 * g * t * t, rx: 0.5 + t * 2.4, rz: 0.3 - t * 1.5, x: -0.22 + t * 0.12 };
    let u = t - t0;
    let v = g * t0 * 0.42;
    let x = -0.22 + t0 * 0.12;
    for (let i = 0; i < 3; i++) {
      const d = (2 * v) / g;
      if (u < d) return { y: y0 + 0.03 / (i + 1) + v * u - 0.5 * g * u * u, rx: 0.5 + t0 * 2.4 - (t - t0) * 1.6, rz: 0.3 - t0 * 1.5 + (t - t0) * 1.2, x: x + u * 0.16 };
      u -= d;
      x += d * 0.16;
      v *= 0.42;
    }
    // Kenari ustunde donerek oturur
    const k = Math.exp(-u * 3.2);
    return { y: y0 + 0.045 * k, rx: 0.36 * k * Math.cos(u * 15) + 0.0, rz: 0.36 * k * Math.sin(u * 15), x: x + 0.02 * (1 - k) };
  };
  const L = (): void => setLight([-0.4, 0.75, 0.55], [1.0, 0.86, 0.86], [0.66, 0.56, 0.74], [0.85, 0.4, -0.6], [1.7, 0.55, 0.18], [-0.85, 0.3, -0.6], [1.2, 0.36, 0.2]);
  const fall: Cut = {
    id: 'tac',
    len: 3.3,
    scene,
    start: () => {
      L();
      post.u.uVig.value = 0.8;
      post.u.uBloom.value = 0.9;
    },
    tick: (t, dt) => {
      const q = drop(Math.max(0, t - 0.25));
      cr.position.set(q.x, q.y, 0);
      cr.rotation.set(q.rx, t * 0.8 * Math.exp(-t * 0.6), q.rz);
      fires.step(t, cam);
      const hits = [0.25 + 0.542, 0.25 + 0.542 + 0.455];
      for (const h of hits)
        if (t >= h && t - dt < h) {
          shake = 0.02;
          for (let i = 0; i < 46; i++) {
            const w = rnd() * 6.28;
            sp.add(V(q.x + Math.cos(w) * 0.1, 0.02, Math.sin(w) * 0.1), V(Math.cos(w) * (0.3 + rnd() * 1.2), 0.3 + rnd() * 1.3, Math.sin(w) * (0.3 + rnd())), 0.4 + rnd() * 0.5, 0.004 + rnd() * 0.006, i % 4 ? 0xffa030 : 0xfff0c0);
          }
        }
      // Kral kore donusur: geriden kulleri savrulur
      if (t < 2.6) for (let i = 0; i < 2; i++) sp.add(V((rnd() - 0.5) * 0.9 + 0.3, 0.1 + rnd() * 1.6, -1.9), V(0.6 + rnd() * 0.8, 0.5 + rnd(), 0.2), 1.2, 0.012 + rnd() * 0.014, 0xff5a20);
      sp.step(dt, cam, t, V(0.1, 0.05, 0));
    },
    cam: (t) => {
      const k = E.io(t / 3.3);
      return { p: V(lerp(0.32, 0.14, k), lerp(0.1, 0.24, k), lerp(1.32, 1.0, k)), l: V(-0.02, lerp(0.3, 0.09, E.io(t / 1.1)), 0), fov: ar(34, 23), roll: lerp(0.09, 0.02, k) };
    },
    shadow: () => [V(-0.05, 0.1, 0), 0.7],
  };
  // Golge tacı alir
  const M = await Fallen.make();
  scene.add(M.root);
  M.root.visible = false;
  const eyesG = [glow(0.16, 0.1, [1.6, 0.3, 0.1]), glow(0.16, 0.1, [1.6, 0.3, 0.1])];
  eyesG.forEach((e) => {
    e.visible = false;
    scene.add(e);
  });
  const REACHC = pose({ hip: [0, 0.42, 0], hipR: [0.9, 0, 0], chest: [0.6, 0, 0], head: [0.02, -0.12, 0.08], RH: [-0.05, 0.16, 0.6], LH: [0.34, 0.12, 0.36], blade: [0.8, 0.3, 0], edge: [0.05, -0.32, 1], elR: [-0.8, 0.6, -0.2], elL: [1, 0.4, 0], RF: [-0.2, 0.17, -0.5], LF: [0.2, 0.17, -0.3], RFr: [0.9, -0.2, 0], LFr: [0.6, 0.2, 0], grip: [0, 0, 0.1], toe: [0.3, 0.3] });
  const take: Cut = {
    id: 'golge2',
    len: 3.6,
    scene,
    start: () => {
      setLight([-0.2, 0.95, 0.25], [0.34, 0.3, 0.42], [0.22, 0.18, 0.32], [0.5, 0.5, -0.8], [0.7, 0.16, 0.08], [-0.7, 0.3, -0.7], [0.5, 0.1, 0.14]);
      un(F).g.value = 0.24;
      un(wall).g.value = 0.12;
      shape.visible = false;
      fires.root.visible = false;
      cr.position.set(0.02, 0.05, 0);
      cr.rotation.set(0, 0.5, 0);
      M.root.visible = true;
      M.pose(REACHC, 0, 0.08, -2.6, 0);
      M.settle();
      post.u.uVig.value = 0.9;
    },
    tick: (t, dt) => {
      const k = E.io((t - 0.5) / 1.7);
      M.pose(REACHC, t, 0.08, lerp(-2.6, -0.8, k), 0);
      demonGlow(M, 0.01 + 0.7 * E.io((t - 2.1) / 0.2));
      const h = M.raw('C_Head').localToWorld(V(0, 0.09, -0.12));
      const on = E.io((t - 2.1) / 0.14) * (1 + 0.3 * Math.sin(t * 20));
      eyesG.forEach((e, i) => {
        e.visible = t > 2.05;
        e.position.set(h.x + (i ? 0.045 : -0.045), h.y + 0.012, h.z + 0.02);
        un(e).k.value = on;
      });
      sp.step(dt, cam, t);
      post.u.uFade.value = Math.max(0, (t - 3.05) / 0.28);
    },
    cam: (t) => {
      const k = E.io(t / 3.4);
      return { p: V(lerp(0.1, 0.02, k), lerp(0.2, 0.24, k), lerp(1.3, ar(1.7, 1.45), k)), l: V(0.02, lerp(0.12, ar(0.42, 0.44), E.io((t - 0.6) / 1.6)), lerp(0, -0.3, k)), fov: ar(38, 42), roll: lerp(0, -0.05, k) };
    },
    shadow: () => [V(0, 0.2, -0.2), 0.9],
  };
  return [fall, take];
}
async function cutDawn(): Promise<Cut[]> {
  const scene = new THREE.Scene();
  const [sk, c0, c1, c2, cl] = await Promise.all(['sky', 'city0', 'city1', 'city2', 'cloud'].map((n) => tex(`${n}_dawn.png`)));
  const bgs = new THREE.Group();
  scene.add(bgs);
  // Gunes ufka yakin; ust satir yukari uzar
  const sky = layer(sk, 130, 81 * 2, { gain: 0.86 });
  sky.position.set(0, -3 + 40.5, -90);
  const suv = sky.geometry.getAttribute('uv');
  for (let i = 0; i < suv.count; i++) if (suv.getY(i) > 0.5) suv.setY(i, 2);
  sky.renderOrder = -90;
  bgs.add(sky);
  const cs: THREE.Mesh[] = [];
  for (const [t, w, h, y, z] of [[c0, 170, 59.5, -14, -74], [c1, 130, 45.5, -14, -52], [c2, 95, 33.2, -12, -30]] as [THREE.Texture, number, number, number, number][]) {
    const l = layer(t, w, h, { bias: z > -40 ? 0.8 : 0.3 });
    l.position.set(0, y, z);
    l.renderOrder = z;
    bgs.add(l);
  }
  for (const [y, z, a2] of [[1, -60, 0.6], [-6, -40, 0.7], [-7.5, -20, 0.6]]) {
    const l = layer(cl, 170, 20, { a: a2 });
    l.position.set(0, y, z);
    l.renderOrder = z;
    bgs.add(l);
    cs.push(l);
  }
  // Durdugu tas cikinti
  const st = toon({ color: 0x4e4458, s1: [0.62, 0.52, 0.66], s2: [0.36, 0.3, 0.48], rim: 0.12, line: 2, ink: [0.12, 0.06, 0.12] });
  add(scene, new THREE.BoxGeometry(7, 0.5, 2.2).translate(0, -0.25, 0.1), st);
  for (let i = -3; i <= 3; i++) if (i) add(scene, new THREE.BoxGeometry(0.62, 0.62, 0.42).translate(i * 1.05, 0.31, -0.9), st);
  const sun = glow(74, 74, [0.42, 0.22, 0.09]);
  sun.position.set(0, 9.5, -84);
  bgs.add(sun);
  const sp = fire(scene, 160);
  embers(sp, 120, [7, 4, 6], V(0, 0, 0), 0xffd890, 0.25, 0.016);
  const BACK = (t: number): Act => ({ p: { ...MV.idle(t), hip: [0, 0.95, 0], hipR: [0, 0.12, 0], chest: [-0.03, 0, 0], head: [-0.1, 0.05, 0], RH: [-0.35, 0.86, 0], blade: [-0.22, -0.95, 0.12], LH: [0.32, 0.88, 0], RF: [-0.13, 0.141, -0.05], LF: [0.13, 0.141, 0.06], RFr: [0, -0.3, 0], LFr: [0, 0.3, 0] }, at: V(0, 0, 0), yaw: Math.PI - 0.12, rune: 0.6 });
  const wide: Cut = {
    id: 'safak',
    len: 4.2,
    scene,
    start: () => {
      setLight([0.1, 0.45, -0.88], [1.15, 0.92, 0.74], [0.66, 0.58, 0.82], [0.45, 0.35, -0.85], [1.7, 1.05, 0.55], [-0.45, 0.35, -0.85], [1.7, 1.05, 0.55]);
      scene.add(heroStage);
      heroStage.visible = true;
      a.ula.root.visible = true;
      a.cape.wind.set(9, 1.6, 2);
      a.hero.wind(V(1, 0.14, 0.15), 0.8);
      settle(BACK);
      bgs.rotation.y = 0;
      post.u.uVig.value = 0.35;
      post.u.uBloom.value = 0.4;
      post.u.uTint.value.set(1.03, 1, 0.98);
    },
    tick: (t, dt) => {
      hero(BACK, t, dt);
      cs.forEach((c, i) => (un(c).o.value = t * 0.004 * (i + 1)));
      un(sun).k.value = 0.5 + 0.5 * E.io(t / 3);
      sp.step(dt, cam, t, V(0.25, 0, 0));
      post.u.uFlash.value.set(1, 0.95, 0.85, Math.max(0, 1 - t / 0.7));
    },
    cam: (t) => {
      const k = E.io(t / 4.3);
      return { p: V(lerp(0.3, 0.0, k), lerp(0.55, 1.5, k), lerp(ar(3.3, 3.0), ar(6.0, 5.0), k)), l: V(0, lerp(1.2, 1.9, k), -2), fov: ar(38, 27), roll: lerp(0.03, 0, k) };
    },
    shadow: () => [V(0, 0.8, 0), 1.6],
  };
  const FACE = (t: number): Act => ({ p: { ...MV.idle(t * 0.6), hip: [0, 0.95, 0], chest: [-0.02 - 0.03 * E.io(t / 1.2), 0, 0], head: [lerp(0.1, -0.08, E.io((t - 0.2) / 1.2)), 0.28, 0] }, at: V(0, 0, 0), yaw: Math.PI - 1.15, blink: t < 0.9 ? 1 : 1 - E.io((t - 0.9) / 0.35), happy: 0, rune: 0.6 });
  const face: Cut = {
    id: 'yuz',
    len: 3.0,
    scene,
    start: () => {
      enter(scene);
      setLight([0.75, 0.35, -0.35], [1.06, 0.92, 0.82], [0.72, 0.64, 0.82], [0.6, 0.3, -0.8], [1.5, 0.9, 0.5], [-0.6, 0.3, 0.7], [0.4, 0.45, 0.8]);
      a.hero.wind(V(-0.6, 0.12, 0.7), 0.75);
      a.cape.wind.set(-4, 1, 6);
      settle(FACE);
      // Manzara yeni bakis yonunun arkasina doner
      bgs.rotation.y = Math.atan2(1.26, 0.56);
      post.u.uBloom.value = 0.45;
      post.u.uVig.value = 0.35;
    },
    tick: (t, dt) => {
      hero(FACE, t, dt);
      cs.forEach((c, i) => (un(c).o.value = t * 0.004 * (i + 1)));
      sp.step(dt, cam, t, V(0.2, 0, 0));
    },
    cam: (t) => {
      const h = a.at('head', 0, 0.055, -0.04);
      const k = E.io(t / 3);
      return { p: h.clone().add(V(lerp(1.32, 1.2, k), lerp(-0.1, -0.04, k), lerp(0.62, 0.5, k))), l: h.add(V(0, ar(-0.01, 0), 0)), fov: ar(24, 15), roll: 0.02 };
    },
    shadow: () => [a.at('head', 0, 0.02, 0), 0.45],
  };
  return [wide, face];
}

// ---------- motor ----------
let LEN = 0;
let T = 0;
let clock = 0;
let cur = -1;
function begin(i: number): void {
  cur = i;
  shake = 0;
  reach = 1;
  a.trail.life = 0.2;
  G.uSil.value = 0;
  const u = post.u;
  u.uFlash.value.set(1, 1, 1, 0);
  u.uLines.value = u.uImpact.value = u.uNeg.value = u.uFade.value = 0;
  u.uTint.value.set(1, 1, 1);
  u.uBloom.value = 0.8;
  cuts[i].start();
}
let last = 0;
function tick(dt: number): void {
  let t = T;
  let i = 0;
  while (i < cuts.length - 1 && t >= cuts[i].len) t -= cuts[i++].len;
  if (i !== cur) begin(i);
  last = t;
  const c = cuts[i];
  c.tick(t, dt);
  const q = c.cam(t);
  shake *= Math.pow(0.002, dt);
  cam.position.copy(q.p).add(V((rnd() - 0.5) * shake, (rnd() - 0.5) * shake, 0));
  cam.fov = q.fov;
  cam.up.set(Math.sin(q.roll ?? 0), Math.cos(q.roll ?? 0), 0);
  cam.lookAt(q.l);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  post.u.uT.value = clock;
  G.uTime.value = clock;
}
function draw(): void {
  const c = cuts[cur];
  G.uLine.value = LINE;
  c.scene.updateMatrixWorld(true);
  if (c.shadow) {
    const [at, R] = c.shadow();
    shadow.cam.left = shadow.cam.bottom = -R;
    shadow.cam.right = shadow.cam.top = R;
    shadow.cam.updateProjectionMatrix();
    shadow.render(r, c.scene, at);
  } else G.uSOn.value = 0;
  r.setClearColor(c.bg ?? 0x04020a, 1);
  post.render(c.scene, cam);
}
const Wn = window as any;
Wn.frame = (fps: number, quality = 0.95): string => {
  const sub = Math.max(1, Math.round(60 / fps));
  for (let k = 0; k < sub; k++) {
    tick(1 / fps / sub);
    T += 1 / fps / sub;
    clock += 1 / fps / sub;
  }
  draw();
  return r.domElement.toDataURL('image/jpeg', quality);
};
/** Bir kesmenin t anina: yalniz o kesme yurutulur. */
Wn.at = (id: string, t: number): void => {
  const i = cuts.findIndex((c) => c.id === id);
  let s = 0;
  for (let k = 0; k < i; k++) s += cuts[k].len;
  cur = -1;
  T = s;
  clock = s;
  while (T < s + t - 1e-6) {
    tick(1 / 60);
    T += 1 / 60;
    clock += 1 / 60;
  }
};
Wn.seek = (t: number): void => {
  // Yalniz icinde bulunulan kesme bastan yurutulur
  let s = 0;
  let i = 0;
  while (i < cuts.length - 1 && t >= s + cuts[i].len - 1e-6) s += cuts[i++].len;
  Wn.at(cuts[i].id, t - s);
};
Wn.info = (): [string, number][] => cuts.map((c) => [c.id, c.len]);
Object.assign(Wn, { G, post, cam, a, THREE, last: () => last });

void (async () => {
  const only = Q.get('only');
  const want = (n: string): boolean => !only || only.split(',').includes(n);
  await a.init(heroStage);
  for (let k = 0; k < 10; k++) a.advance(1 / 60, MV.idle(0), O, 0);
  if (FILM === 'intro') {
    if (want('throne')) {
      king = await King.make();
      king.root.traverse((o: any) => {
        const m = o.material;
        if (m?.uniforms?.uEmi && m.uniforms.uEmi.value.x > 0.7 && m.uniforms.uEmi.value.z > 0.05 && m.uniforms.uCut?.value > 0.3) m.userData.iris = true;
      });
      kingStage.add(king.root);
    }
    if (want('city')) cuts.push(await cutCity());
    if (want('rise')) cuts.push(await cutRise());
    if (want('throne')) cuts.push(...(await cutThrone()));
    if (want('ula')) cuts.push(...(await cutUla()));
    if (want('gate')) cuts.push(...(await cutGate()));
  } else {
    const [fall, take] = want('crown') ? await cutCrown() : [];
    if (fall) cuts.push(fall);
    if (want('dawn')) cuts.push(...(await cutDawn()));
    if (take) cuts.push(take);
  }
  LEN = cuts.reduce((s, x) => s + x.len, 0);
  Wn.LEN = LEN;
  Wn.ready = true;
})();
void outline;
void BOSSES;
