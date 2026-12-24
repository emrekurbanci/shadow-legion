// Magaza kapagi: tek sahne, uc kadraj. Ayarlar disaridan gelir: window.shot(cfg).
import * as THREE from 'three';
import { BOSSES, King, KINDS } from './boss';
import { Actor } from './core';
import type { Fiend } from './fiend';
import { Sparks, Trail } from './fx';
import * as MV from './moves';
import { Post } from './post';
import { pose, type Pose } from './rig';
import { glow, layer, tex, un } from './sets';
import { G, ShadowPass } from './toon';

const Q = new URLSearchParams(location.search);
const Wd = Number(Q.get('w') ?? 960);
const Ht = Number(Q.get('h') ?? 540);
const SS = Number(Q.get('ss') ?? 1);
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const v3 = (a: number[]): THREE.Vector3 => V(a[0], a[1], a[2]);
const r = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
r.setPixelRatio(1);
r.setSize(Wd, Ht, false);
document.body.append(r.domElement);
const cam = new THREE.PerspectiveCamera(34, Wd / Ht, 0.03, 1500);
const post = new Post(r, Wd, Ht, SS);
post.u.uGrain.value = 0;
const shadow = new ShadowPass(4096);
G.uRes.value.set(Wd * SS, Ht * SS);
const scene = new THREE.Scene();
const a = new Actor();
let seed = 5;
const rnd = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const setLight = (l: number[], lc: number[], amb: number[], r1: number[], c1: number[], r2: number[], c2: number[]): void => {
  G.uL.value.copy(v3(l)).normalize();
  G.uLC.value.setRGB(lc[0], lc[1], lc[2], THREE.LinearSRGBColorSpace);
  G.uAmb.value.setRGB(amb[0], amb[1], amb[2], THREE.LinearSRGBColorSpace);
  G.uR1.value.copy(v3(r1)).normalize();
  G.uR1C.value.setRGB(c1[0], c1[1], c1[2], THREE.LinearSRGBColorSpace);
  G.uR2.value.copy(v3(r2)).normalize();
  G.uR2C.value.setRGB(c2[0], c2[1], c2[2], THREE.LinearSRGBColorSpace);
};

/** Cizilmis hilal: merkez, iki eksen, aci araligi (derece), dis yaricap ve genislik. */
interface ArcC {
  c: number[];
  u: number[];
  v: number[];
  a: number;
  b: number;
  R: number;
  w: number;
  /** Uclarda yaricap farki (sarmal) */
  dr?: number;
  s?: number;
  al?: number;
  neon?: boolean;
  core?: number;
  col?: number[][];
  /** Hilal: iki uca dogru incelir (us) */
  cres?: number;
}
const arcs = new THREE.Group();
function arc(o: ArcC, mat: THREE.ShaderMaterial): THREE.Mesh {
  const N = 220;
  const p: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  const u = v3(o.u).normalize();
  const w = v3(o.v);
  w.addScaledVector(u, -w.dot(u)).normalize();
  for (let i = 0; i <= N; i++) {
    const k = i / N; // 0 yeni uc, 1 kuyruk
    const th = ((o.b + (o.a - o.b) * k) * Math.PI) / 180;
    const R = o.R + (o.dr ?? 0) * k;
    // Basta sivri, ortada kalin, kuyrukta ince
    const head = o.cres ? Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.pow(k, 0.8) + 0.0001))), o.cres) + 0.02 : Math.min(1, Math.sin(Math.min(1, k / 0.1) * Math.PI * 0.5) * 0.9 + 0.1);
    const W = o.w * head;
    for (const [q, vv] of [[R, 0], [R - W, 1]] as const) {
      const d = u.clone().multiplyScalar(Math.cos(th) * q).addScaledVector(w, Math.sin(th) * q).add(v3(o.c));
      p.push(d.x, d.y, d.z);
      uv.push(k, vv);
    }
    if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  const m = o.neon ? mat.clone() : slashMat();
  m.uniforms.uS.value = o.s ?? 0;
  m.uniforms.uA.value = o.al ?? 1;
  if (o.core && !o.neon) m.uniforms.uK.value = o.core;
  if (o.col && !o.neon) ['uC', 'uB', 'uD'].forEach((n, i) => m.uniforms[n].value.copy(v3(o.col![i])));
  const e = new THREE.Mesh(g, m);
  e.frustumCulled = false;
  e.userData.noShadow = true;
  e.renderOrder = 20;
  return e;
}

/** Kapaktaki hilal: fircayla cekilmis su gibi; kenarda beyaz cekirdek, icte teller. */
const slashMat = (): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uS: { value: 0 }, uA: { value: 1 }, uK: { value: 0.05 }, uC: { value: V(0.35, 1.12, 1.55) }, uB: { value: V(0.05, 0.46, 1.2) }, uD: { value: V(0.03, 0.13, 0.6) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uS; uniform float uA; uniform float uK; uniform vec3 uC; uniform vec3 uB; uniform vec3 uD;
    float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    void main(){
      float u = vUv.x, v = vUv.y;
      // Teller yay boyunca hafif kayar
      float q = v + (n(vec2(u * 5. + uS, uS)) - .5) * .06;
      float s1 = n(vec2(q * 15. + uS * 7., u * 2.6 + uS)), s2 = n(vec2(q * 46. + uS, u * 4.2 + uS * 3.)), s3 = n(vec2(q * 120., u * 7. + uS));
      float s = s1 * .45 + s2 * .33 + s3 * .22;
      float edge = smoothstep(.0, .016, v + (s3 - .5) * .012);
      float body = smoothstep(1.02, .18, v + (s - .5) * 1.15);
      float a = edge * body;
      vec3 c = mix(uD, uB, smoothstep(.86, .4, v + (s - .5) * .7));
      c = mix(c, uC, smoothstep(.42, .1, v + (s - .5) * .42));
      float core = smoothstep(uK * 1.9, uK, v + (s2 - .5) * uK);
      c = mix(c, vec3(1.75, 1.9, 2.), core);
      // Aralarda parlak ve koyu teller
      c = mix(c, vec3(1.35, 1.7, 1.9), smoothstep(.72, .8, s2) * smoothstep(.8, .15, v) * .85);
      c *= 1. - .55 * smoothstep(.34, .22, s2) * smoothstep(.08, .2, v);
      a *= smoothstep(0., .012, u) * smoothstep(1., .72, u + (s - .5) * .3);
      gl_FragColor = vec4(c, a * uA);
    }`,
  });

/** Yaprak: uc renkli, donuk; yakindakiler bulanik. */
const petals = new THREE.Group();
function petal(at: THREE.Vector3, size: number, rot: number[], soft: number, c: number[], al = 1): void {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { c: { value: v3(c) }, s: { value: soft }, al: { value: al } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 c; uniform float s; uniform float al; varying vec2 vUv; void main(){ vec2 p = vUv * 1.25; float w = .62 * sqrt(max(0., 1. - p.y * p.y)) * (1. - .28 * p.y); float notch = smoothstep(.0, .5, p.y - .55) * .5; float d = abs(p.x) - w + notch * (1. - smoothstep(0., .22, abs(p.x))); float a = smoothstep(s, -s, d) * smoothstep(1.02, 1. - s * 1.2, abs(p.y)); vec3 k = mix(c, c * vec3(1.0, .72, .8), smoothstep(-.2, -1., p.y)); gl_FragColor = vec4(k, a * al); }',
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.25), m);
  o.position.copy(at);
  o.rotation.set(rot[0], rot[1], rot[2]);
  o.userData.noShadow = true;
  o.renderOrder = 30;
  petals.add(o);
}

/** Zincir halkalari bir egri boyunca. */
const links = new THREE.Group();
function chain(pts: number[][], size: number, c: number[]): void {
  links.clear();
  const cv = new THREE.CatmullRomCurve3(pts.map(v3));
  const L = cv.getLength();
  const n = Math.floor(L / (size * 1.28));
  const g = new THREE.TorusGeometry(size * 0.5, size * 0.13, 8, 20);
  g.scale(1.45, 1, 1);
  const mk = (k: number): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      uniforms: { c: { value: v3(c).multiplyScalar(k) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position,1.); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }',
      fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = 1. - abs(dot(normalize(vN), vV)); vec3 k = mix(vec3(1.35,1.3,1.6), c, smoothstep(.15, .75, f)); gl_FragColor = vec4(k, 1.); }',
    });
  const m = mk(1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const q = cv.getPointAt(t);
    const d = cv.getTangentAt(t);
    const e = new THREE.Mesh(g, m);
    e.position.copy(q);
    e.quaternion.setFromUnitVectors(V(1, 0, 0), d);
    e.rotateX((i % 2) * Math.PI * 0.5 + 0.5);
    e.userData.noShadow = true;
    links.add(e);
  }
}

let king: King | null = null;
const mobs: { f: Fiend; k: (typeof KINDS)[number] }[] = [];
const bosses = new Map<string, { f: Fiend; k: (typeof KINDS)[number] }>();
const back = new THREE.Group();
let trailMat: THREE.ShaderMaterial;
let sky: THREE.Mesh;
let sp: Sparks;
const lights = new THREE.Group();

/** Kotuler pusta kaybolur; gozleri ve catlaklari yanmaya devam eder. */
const DIM = new Map<THREE.Object3D, { k: { value: number }; c: { value: THREE.Color }; r1: { value: THREE.Color }; r2: { value: THREE.Color } }>();
function dim(root: THREE.Object3D, k: number, c: number[], r1: number[], r2: number[]): void {
  let d = DIM.get(root);
  if (!d) {
    d = { k: { value: 0 }, c: { value: new THREE.Color() }, r1: { value: new THREE.Color() }, r2: { value: new THREE.Color() } };
    DIM.set(root, d);
    root.traverse((o: any) => {
      const l = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of l) {
        if (!m.uniforms?.uSil) continue;
        m.uniforms.uSil = d!.k;
        m.uniforms.uSilC = d!.c;
        if (m.uniforms.uR1C) {
          m.uniforms.uR1C = d!.r1;
          m.uniforms.uR2C = d!.r2;
        }
        if (m.uniforms.uEmi && !m.userData.dim) {
          m.userData.dim = true;
          m.fragmentShader = m.fragmentShader.replace('uSil);\n  gl_FragColor', 'uSil);\n  col += uEmi * texture2D(uEmiMap, vUv).rgb * uSil * .9;\n  #ifdef DEMON\n  col += uCrk * cm * uSil * .8;\n  #endif\n  gl_FragColor');
          m.needsUpdate = true;
        }
      }
    });
  }
  d.k.value = k;
  d.c.value.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace);
  d.r1.value.setRGB(r1[0], r1[1], r1[2], THREE.LinearSRGBColorSpace);
  d.r2.value.setRGB(r2[0], r2[1], r2[2], THREE.LinearSRGBColorSpace);
}

const FACE = ['blink', 'angry', 'happy', 'sad', 'relaxed', 'aa', 'ih', 'ou', 'ee', 'oh', 'surprised'];
const W = window as any;
W.shot = (c: any): string => {
  seed = c.seed ?? 5;
  // Isik
  setLight(c.L ?? [0.35, 0.55, 0.75], c.Lc ?? [1.05, 1.0, 1.02], c.A ?? [0.72, 0.68, 0.9], c.r1 ?? [-0.8, 0.35, -0.55], c.r1c ?? [1.7, 0.6, 0.25], c.r2 ?? [0.8, 0.2, -0.6], c.r2c ?? [0.3, 1.0, 1.5]);
  // Kahraman
  const P: Pose = pose(c.pose ?? {});
  a.face(Object.fromEntries(FACE.map((k) => [k, c.face?.[k] ?? 0])));
  a.cape.wind.copy(v3(c.capeWind ?? [4, 2, -3]));
  a.hero.wind(v3(c.hairWind ?? [1, 0.2, -0.4]), c.hairPow ?? 0.8);
  a.cape.reset();
  const at = v3(c.at ?? [0, 0, 0]);
  if (c.hero !== false) for (let i = 0; i < (c.settle ?? 70); i++) a.advance(1 / 60, P, at, c.yaw ?? 0);
  a.hero.root.visible = a.cape.mesh.visible = c.hero !== false;
  a.trail.clear();
  a.trail.on = false;
  a.trail.push(V(), V(), 0.01);
  a.ula.blade.uniforms.uEmi.value.setScalar(0.12 + 1.15 * (c.rune ?? 1.4));
  // Hilaller
  arcs.clear();
  for (const o of c.arcs ?? []) {
    if (o.tip) {
      // 0 derece = kilic ucu; yaricap ucun merkeze uzakligi
      const d = a.ula.at(o.tip).sub(v3(o.c));
      arcs.add(arc({ ...o, u: d.toArray(), R: d.length() * (o.k ?? 1) }, trailMat));
    } else arcs.add(arc(o, trailMat));
  }
  // Yapraklar
  petals.clear();
  const pt = c.petals ?? { n: 0 };
  for (let i = 0; i < pt.n; i++) {
    const z = pt.z[0] + (pt.z[1] - pt.z[0]) * rnd();
    const x = (rnd() - 0.5) * pt.box[0];
    const y = pt.y + (rnd() - 0.5) * pt.box[1];
    if (Math.abs(x - (pt.hole?.[0] ?? 99)) < (pt.hole?.[2] ?? 0) && Math.abs(y - (pt.hole?.[1] ?? 99)) < (pt.hole?.[3] ?? 0) && z > 0) continue;
    const near = z > (pt.near ?? 0.8);
    petal(V(x, y, z), (pt.size ?? 0.05) * (0.6 + rnd() * 0.8), [rnd() * 3, rnd() * 3, rnd() * 6], near ? 0.3 : 0.08, [1.0, 0.62 + rnd() * 0.16, 0.76 + rnd() * 0.12], near ? 0.8 : 0.95);
  }
  // Zincir
  links.clear();
  if (c.chain) chain(c.chain.p, c.chain.s ?? 0.06, c.chain.c ?? [0.75, 0.35, 1.6]);
  // Kotuler
  if (king) {
    king.root.visible = !!c.king;
    if (c.king) {
      king.root.scale.setScalar(c.king.s ?? 2);
      king.pose(pose(c.king.pose ?? {}), c.king.t ?? 1, 0, 0, 0);
      king.root.position.copy(v3(c.king.at));
      king.root.rotation.y = c.king.yaw ?? 0;
    }
  }
  for (const [id, b] of bosses) {
    const q = c.boss?.[id];
    b.f.root.visible = !!q;
    if (!q) continue;
    b.f.pose(q.pose ? pose(q.pose) : b.k.wind ?? b.k.run(q.f ?? 0.2), q.t ?? 1, 0, 0, 0);
    b.f.root.position.copy(v3(q.at));
    b.f.root.rotation.y = q.yaw ?? 0;
    b.f.root.scale.setScalar(q.s ?? 1);
  }
  mobs.forEach((m, i) => {
    const q = c.mobs?.[i];
    m.f.root.visible = !!q;
    if (!q) return;
    m.f.pose(q.wind && m.k.wind ? m.k.wind : m.k.run(q.f ?? 0.3), q.t ?? 1, 0, 0, 0);
    m.f.root.position.copy(v3(q.at));
    m.f.root.rotation.y = q.yaw ?? 0;
    m.f.root.scale.setScalar(q.s ?? 1);
  });
  const D = c.dim ?? {};
  const DC = D.c ?? [0.13, 0.02, 0.06];
  const D1 = D.r1 ?? [1.9, 0.55, 0.18];
  const D2 = D.r2 ?? [1.5, 0.35, 0.2];
  if (king) dim(king.root, D.king ?? 0.8, DC, D1, D2);
  for (const b of bosses.values()) dim(b.f.root, D.boss ?? 0.6, DC, D1, D2);
  mobs.forEach((m, i) => dim(m.f.root, c.mobs?.[i]?.dim ?? D.mobs ?? 0.5, DC, D1, D2));
  // Gok: ay ekranin istenen yerine gelir
  sky.visible = c.sky !== false;
  // Kamera
  cam.position.copy(v3(c.cam.p));
  cam.fov = c.cam.fov;
  cam.up.set(Math.sin(c.cam.roll ?? 0), Math.cos(c.cam.roll ?? 0), 0);
  cam.lookAt(v3(c.cam.l));
  // Kadraji kaydir: ekran orani cinsinden
  cam.setViewOffset(Wd, Ht, -(c.cam.ox ?? 0) * Wd, (c.cam.oy ?? 0) * Ht, Wd, Ht);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  if (c.moon) {
    // Ay merkezi dokuda (0.5, 0.672); capi genisligin 0.292'si
    const D = 600;
    const d = V(c.moon.x * 2 - 1, 1 - c.moon.y * 2, 0.5).unproject(cam).sub(cam.position).normalize();
    const h = 2 * D * Math.tan((cam.fov * Math.PI) / 360) * c.moon.d;
    const w = h / 0.292;
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion);
    const at0 = cam.position.clone().addScaledVector(d, D / d.dot(f));
    sky.scale.set(w, w * (1200 / 1920), 1);
    sky.quaternion.copy(cam.quaternion);
    sky.position.copy(at0).add(V(0, -(0.672 - 0.5) * w * (1200 / 1920), 0).applyQuaternion(cam.quaternion));
    un(sky).g.value = c.moon.gain ?? 1;
  }
  lights.clear();
  for (const g of c.veils ?? []) {
    const o = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: v3(g.c) }, a: { value: g.a }, y: { value: new THREE.Vector4(...((g.y ?? [0, 0, 1, 1]) as [number, number, number, number])) }, h: { value: Ht * SS } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float a; uniform vec4 y; uniform float h; void main(){ float k = gl_FragCoord.y / h; gl_FragColor = vec4(c, a * mix(y.z, y.w, smoothstep(y.x, y.y + .0001, k))); }' }),
    );
    const f = V(0, 0, -1).applyQuaternion(cam.quaternion);
    o.quaternion.copy(cam.quaternion);
    o.position.copy(cam.position).addScaledVector(f, g.d);
    o.renderOrder = g.o ?? -5;
    o.frustumCulled = false;
    lights.add(o);
  }
  for (const g of c.glows ?? []) {
    const o = glow(g.s[0], g.s[1], g.c, g.k ?? 'dot');
    o.position.copy(v3(g.at));
    o.quaternion.copy(cam.quaternion);
    if (g.o !== undefined) o.renderOrder = g.o;
    lights.add(o);
  }
  sp.clear();
  for (const s of c.sparks ?? [])
    for (let i = 0; i < s.n; i++) sp.add(v3(s.at).add(V((rnd() - 0.5) * s.box[0], (rnd() - 0.5) * s.box[1], (rnd() - 0.5) * s.box[2])), V(), 9, s.size * (0.4 + rnd() * 1.1), s.c, true);
  sp.step(0.001, cam, 1.3);
  G.uTime.value = c.time ?? 1.7;
  post.u.uT.value = 1;
  G.uLine.value = ((Math.max(Ht, Wd) * SS) / 1280) * (c.line ?? 1.5);
  post.u.uBloom.value = c.bloom ?? 0.8;
  post.u.uVig.value = c.vig ?? 0.35;
  post.u.uAb.value = c.ab ?? 0.0006;
  scene.updateMatrixWorld(true);
  const R = c.shR ?? 1.4;
  shadow.cam.left = shadow.cam.bottom = -R;
  shadow.cam.right = shadow.cam.top = R;
  shadow.cam.updateProjectionMatrix();
  shadow.render(r, scene, v3(c.shAt ?? [0, 0.9, 0]));
  r.setClearColor(0x120308, 1);
  post.render(scene, cam);
  return r.domElement.toDataURL(c.png ? 'image/png' : 'image/jpeg', 0.95);
};
/** Ekrandaki yeri (0..1): baslik ve zincir icin olcu */
W.where = (n: string, x = 0, y = 0, z = 0): number[] => {
  const p = a.at(n, x, y, z).project(cam);
  return [(p.x + 1) / 2, (1 - p.y) / 2];
};
W.pos = (n: string, x = 0, y = 0, z = 0): number[] => a.at(n, x, y, z).toArray();
W.tip = (k = 1.04): number[] => a.ula.at(k).toArray();

void (async () => {
  await a.init(scene);
  for (let k = 0; k < 5; k++) a.advance(1 / 60, MV.idle(0), V(), 0);
  trailMat = (a.trail as Trail).mat;
  scene.add(arcs, petals, links, back, lights);
  sky = layer(await tex('sky_night.png'), 1, 1, { bias: -0.5 });
  sky.renderOrder = -100;
  un(sky).t.value.wrapS = THREE.ClampToEdgeWrapping;
  scene.add(sky);
  sp = new Sparks(scene, 400);
  const want = (Q.get('with') ?? '').split(',').filter(Boolean);
  if (want.includes('king')) {
    king = await King.make();
    scene.add(king.root);
  }
  for (const id of want) {
    const k = BOSSES.find((q) => q.id === id);
    if (k) {
      const f = await k.make();
      scene.add(f.root);
      bosses.set(id, { f, k });
    }
  }
  const ids = (Q.get('mobs') ?? '').split(',').filter(Boolean);
  for (const id of ids) {
    const k = KINDS.find((q) => q.id === id)!;
    const f = await k.make();
    scene.add(f.root);
    mobs.push({ f, k });
  }
  W.ids = [KINDS.map((k) => k.id), BOSSES.map((k) => k.id)];
  W.ready = true;
})();
