import * as THREE from 'three';
import { brazier } from './build';
import { G, LIT } from './toon';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const TL = new THREE.TextureLoader();
const cache = new Map<string, Promise<THREE.Texture>>();
export function tex(n: string): Promise<THREE.Texture> {
  let p = cache.get(n);
  if (!p) {
    p = TL.loadAsync('/tex/' + n).then((t) => {
      t.colorSpace = THREE.NoColorSpace;
      t.anisotropy = 8;
      t.wrapS = THREE.RepeatWrapping;
      return t;
    });
    cache.set(n, p);
  }
  return p;
}

interface POpt {
  gain?: number;
  tint?: number[];
  /** Pus rengi ve orani */
  fog?: [number, number, number, number];
  bias?: number;
  add?: boolean;
  a?: number;
  /** Alttan/ustten saydamlasma payi */
  soft?: number;
}
const PV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }';
/** Boyali katman. */
export function layer(t: THREE.Texture, w: number, h: number, o: POpt = {}): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      t: { value: t },
      g: { value: o.gain ?? 1 },
      c: { value: new THREE.Vector3(...((o.tint ?? [1, 1, 1]) as [number, number, number])) },
      f: { value: new THREE.Vector4(...(o.fog ?? [0, 0, 0, 0])) },
      b: { value: o.bias ?? 0 },
      o: { value: 0 },
      al: { value: o.a ?? 1 },
      s: { value: o.soft ?? 0 },
    },
    vertexShader: PV,
    fragmentShader:
      'uniform sampler2D t; uniform float g; uniform vec3 c; uniform vec4 f; uniform float b; uniform float o; uniform float al; uniform float s; varying vec2 vUv; void main(){ vec4 q = texture2D(t, vec2(vUv.x + o, vUv.y), b); vec3 k = mix(q.rgb * g * c, f.rgb, f.a); float e = s > 0. ? smoothstep(0., s, vUv.y) * smoothstep(0., s, 1. - vUv.y) : 1.; gl_FragColor = vec4(k, q.a * al * e); }',
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.userData.noShadow = true;
  p.frustumCulled = false;
  return p;
}
export const un = (m: THREE.Object3D): Record<string, { value: any }> => ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;

/** Yumusak isik lekesi / isik huzmesi (toplamali). */
export function glow(w: number, h: number, c: number[], shape: 'dot' | 'beam' | 'fog' = 'dot'): THREE.Mesh {
  const f = {
    dot: 'float r = length(vUv - .5) * 2.; float a = pow(max(0., 1. - r), 2.2);',
    beam: 'float x = abs(vUv.x - .5) * 2.; float a = pow(max(0., 1. - x / mix(.35, 1., 1. - vUv.y)), 1.6) * smoothstep(0., .18, vUv.y) * smoothstep(1., .55, vUv.y) * (.8 + .2 * sin(vUv.x * 60. + uT * .4) * sin(vUv.x * 23. - uT * .3));',
    fog: 'vec2 p = vUv * vec2(5., 2.); float n = 0., k = .5; vec2 q = p + vec2(uT * .10, 0.); for (int i = 0; i < 5; i++) { vec2 j = floor(q), u = fract(q); u = u*u*(3.-2.*u); float A = fract(sin(dot(j, vec2(127.1,311.7)))*43758.5), B = fract(sin(dot(j+vec2(1.,0.), vec2(127.1,311.7)))*43758.5), C = fract(sin(dot(j+vec2(0.,1.), vec2(127.1,311.7)))*43758.5), D = fract(sin(dot(j+vec2(1.,1.), vec2(127.1,311.7)))*43758.5); n += k * mix(mix(A,B,u.x), mix(C,D,u.x), u.y); q = q * 2.03 + 7.; k *= .5; } float a = smoothstep(.36, .8, n) * smoothstep(0., .3, vUv.y) * smoothstep(1., .5, vUv.y) * smoothstep(0., .12, vUv.x) * smoothstep(1., .88, vUv.x);',
  }[shape];
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Vector3(c[0], c[1], c[2]) }, k: { value: 1 }, uT: G.uTime },
    vertexShader: PV,
    fragmentShader: `uniform vec3 c; uniform float k; uniform float uT; varying vec2 vUv; void main(){ ${f} gl_FragColor = vec4(c * k * a, 1.); }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.userData.noShadow = true;
  p.frustumCulled = false;
  p.renderOrder = 12;
  return p;
}

/** Golge alan zemin; ortasinda isiyan run cemberi. */
export function ground(t: THREE.Texture, sig: THREE.Texture, size: number, o: { gain?: number; far?: number; fog?: number[]; tint?: number[]; sun?: number[] } = {}): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      uShadow: G.uShadow,
      uSVP: G.uSVP,
      uSOn: G.uSOn,
      t: { value: t },
      sig: { value: sig },
      g: { value: o.gain ?? 1 },
      tint: { value: new THREE.Vector3(...((o.tint ?? [1, 1, 1]) as [number, number, number])) },
      far: { value: o.far ?? 16 },
      fogC: { value: new THREE.Vector3(...((o.fog ?? [0.05, 0.02, 0.06]) as [number, number, number])) },
      rune: { value: 0 },
      ring: { value: 9 },
      pool: { value: new THREE.Vector4(0, 0, 0.001, 0) },
      warm: { value: new THREE.Vector4(0, 0, 0.001, 0) },
      warmC: { value: new THREE.Vector3(1, 0.3, 0.08) },
      size: { value: size },
    },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D t; uniform sampler2D sig; uniform float g; uniform vec3 tint; uniform float far; uniform vec3 fogC; uniform float rune; uniform float ring; uniform vec4 pool; uniform vec4 warm; uniform vec3 warmC; uniform float size; varying vec2 vUv; varying vec3 vW;
    ${LIT}
    void main(){
      vec3 c = texture2D(t, vUv).rgb * g * tint;
      float s = lit(vW); c *= mix(vec3(.3,.28,.46), vec3(1.), s);
      // Isik havuzu
      float w = pow(max(0., 1. - length(vW.xz - warm.xy) / warm.z), 1.7) * warm.w; c += c * warmC * w * 3.2 + warmC * w * .10;
      // Golge birikintisi
      float d = length((vW.xz - pool.xy) * vec2(1., 1.)); float n = sin(vW.x * 9. + vW.z * 5.) * .05 + sin(vW.x * 23. - vW.z * 17.) * .025; float k = smoothstep(pool.z, pool.z * .72, d + n * pool.z); c = mix(c, vec3(.012,.004,.02), k * pool.w);
      // Run cemberi 200 birim = resmin yarisi
      vec2 q = (vW.xz * (1400. / size)) / 400. + .5; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float v = texture2D(sig, vec2(q.x, 1. - q.y)).b; float r = length(q - .5) * 2.; float on = smoothstep(ring, ring - .12, r); c += (vec3(.08,.72,1.25) * pow(v, 1.4) * 1.9 + vec3(.01,.10,.2) * smoothstep(1., .0, r)) * rune * on; }
      float z = length(vW - cameraPosition); c = mix(c, fogC, smoothstep(far * .35, far, z));
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  p.rotation.x = -Math.PI / 2;
  p.userData.noShadow = true;
  p.frustumCulled = false;
  return p;
}

/** Kameraya bakan alev: 12 kare. */
export class Fires {
  readonly root = new THREE.Group();
  private readonly l: { m: THREE.Mesh; ph: number }[] = [];
  constructor(private readonly t: THREE.Texture) {}
  add(at: THREE.Vector3, h: number, gain = 1.35): this {
    const g = new THREE.PlaneGeometry((h * 112) / 176, h);
    g.translate(0, h * 0.38, 0);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: this.t }, i: { value: 0 }, g: { value: gain } },
      vertexShader: PV,
      fragmentShader: 'uniform sampler2D t; uniform float i; uniform float g; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vec2((i + vUv.x) / 12., 1. - (1. - vUv.y) * 176. / 272.)); gl_FragColor = vec4(c.rgb * g, c.a); }',
    });
    const o = new THREE.Mesh(g, m);
    o.position.copy(at);
    o.userData.noShadow = true;
    o.renderOrder = 8;
    this.root.add(o);
    this.l.push({ m: o, ph: this.l.length * 5.3 });
    return this;
  }
  step(t: number, cam: THREE.Camera): void {
    const e = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ');
    for (const f of this.l) {
      un(f.m).i.value = Math.floor(t * 15 + f.ph) % 12;
      f.m.rotation.y = e.y;
    }
  }
}

export const U = 1 / 62;
/** Arena: zemin, arka duvar, mesaleler, ustte kizil gok. `wall`: 'fwall' (kapili) ya da 'fhall'. */
export async function arena(o: { wall?: string; wallZ?: number; gain?: number; sky?: boolean; W?: number; braz?: number[][] } = {}): Promise<{ root: THREE.Group; floor: THREE.Mesh; wall: THREE.Mesh; fires: Fires; sky: THREE.Mesh | null }> {
  const root = new THREE.Group();
  const [ft, sg, wt, fr, sk] = await Promise.all([tex('ffloor.jpg'), tex('sigil.png'), tex((o.wall ?? 'fwall') + '.jpg'), tex('fire.png'), tex('sky_night.png')]);
  const floor = ground(ft, sg, 1400 * U, { gain: o.gain ?? 0.8 });
  root.add(floor);
  const W = o.W ?? 1 / 34;
  const z = o.wallZ ?? -10.6;
  const wall = layer(wt, 1520 * W, 230 * W, { gain: 0.95, bias: 0.6 });
  wall.position.set(0, 115 * W, z);
  wall.renderOrder = -20;
  root.add(wall);
  let sky: THREE.Mesh | null = null;
  if (o.sky !== false) {
    sky = layer(sk, 150, 94, { bias: 0.4 });
    sky.position.set(0, 26, -70);
    sky.renderOrder = -60;
    root.add(sky);
  }
  const fires = new Fires(fr);
  for (const i of [-5, -3, -1, 1, 3, 5]) fires.add(V(i * 100 * W, 98 * W, z + 0.25), 1.15);
  for (const [x, q, k] of o.braz ?? []) {
    const b = brazier(true);
    const s = k ?? 1.25;
    b.scale.setScalar(s);
    b.position.set(x, 0, q);
    root.add(b);
    fires.add(V(x, 0.78 * s, q), 1.15 * s);
    const l = glow(5.5 * s, 5.5 * s, [0.5, 0.2, 0.05]);
    l.position.set(x, 1.1 * s, q - 0.2);
    root.add(l);
  }
  root.add(fires.root);
  return { root, floor, wall, fires, sky };
}
