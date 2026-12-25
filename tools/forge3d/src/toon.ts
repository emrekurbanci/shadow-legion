import * as THREE from 'three';

/** Ortak isik: butun malzemeler ayni degerleri paylasir. */
export const G = {
  uL: { value: new THREE.Vector3(0.5, 0.7, 0.6).normalize() },
  uLC: { value: new THREE.Color(1, 1, 1) },
  uAmb: { value: new THREE.Color(1, 1, 1) },
  uR1: { value: new THREE.Vector3(-0.9, 0.35, -0.5).normalize() },
  uR1C: { value: new THREE.Color(1, 0.35, 0.2) },
  uR2: { value: new THREE.Vector3(0.95, 0.1, -0.35).normalize() },
  uR2C: { value: new THREE.Color(0.2, 0.85, 1) },
  uShadow: { value: null as THREE.Texture | null },
  uSVP: { value: new THREE.Matrix4() },
  uSOn: { value: 0 },
  uRes: { value: new THREE.Vector2(1024, 1024) },
  uLine: { value: 1 },
  uTime: { value: 0 },
  /** 0..1: her sey siluete doner */
  uSil: { value: 0 },
  uSilC: { value: new THREE.Color(0.02, 0.01, 0.03) },
  /** 0..1: govde koyu mora, kenarlar ve isikli yerler parlak maviye doner (oyuncunun golgesi olan boss) */
  uShade: { value: 0 },
};

const VERT = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
attribute float aKeep;
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vKeep; varying vec3 vP;
#ifdef VCOL
attribute vec3 color; varying vec3 vCol;
#endif
void main(){
  vUv = uv; vKeep = aKeep; vP = position;
  #ifdef VCOL
  vCol = color;
  #endif
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * objectNormal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
#include <common>
#include <packing>
varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying float vKeep; varying vec3 vP;
#ifdef VCOL
varying vec3 vCol;
#endif
uniform sampler2D map; uniform vec3 uColor; uniform vec3 uS1; uniform vec3 uS2; uniform float uT1; uniform float uT2; uniform float uSoft;
uniform vec3 uL; uniform vec3 uLC; uniform vec3 uAmb; uniform vec3 uR1; uniform vec3 uR1C; uniform vec3 uR2; uniform vec3 uR2C; uniform float uRim;
uniform sampler2D uShadow; uniform mat4 uSVP; uniform float uSOn; uniform float uRecv;
uniform float uOpacity; uniform float uCut; uniform vec3 uEmi; uniform sampler2D uEmiMap; uniform float uTime; uniform float uSil; uniform vec3 uSilC; uniform float uShade;
#ifdef HAIR
uniform sampler2D uSpec; uniform vec3 uSpecC; uniform vec3 uTip;
#endif
#ifdef SUIT
uniform vec3 uSuit;
#endif
#ifdef DEMON
uniform vec3 uCrk; uniform float uCrkS; uniform vec3 uDark;
vec3 h3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453); }
float cracks(vec3 x){
  vec3 n = floor(x), f = fract(x); vec3 mg = vec3(0.), mr = vec3(0.); float md = 8.;
  for(int k=-1;k<=1;k++) for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 g = vec3(i,j,k); vec3 r = g + h3(n+g) - f; float d = dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  md = 8.;
  for(int k=-2;k<=2;k++) for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec3 g = mg + vec3(i,j,k); vec3 r = g + h3(n+g) - f; if(dot(mr-r,mr-r)>.00001) md = min(md, dot(.5*(mr+r), normalize(r-mr))); }
  return md;
}
#endif
#ifdef METAL
uniform vec3 uM0; uniform vec3 uM1; uniform vec3 uM2; uniform vec3 uM3;
#endif
float lit(){
  if (uSOn < .5) return 1.;
  vec4 c = uSVP * vec4(vW + normalize(vN) * .004, 1.); vec3 p = c.xyz / c.w * .5 + .5;
  if (p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 1.;
  float s = 0.;
  for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++) s += step(p.z - .0022, unpackRGBAToDepth(texture2D(uShadow, p.xy + vec2(i,j) * .00055)));
  return smoothstep(.36,.64,s/9.);
}
void main(){
  vec4 t = texture2D(map, vUv);
  float a = t.a * uOpacity;
  if (a < uCut || vKeep < -.5) discard;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW);
  vec3 base = t.rgb * uColor;
  #ifdef HAIR
  // Aciklik haritasi: koyu uclar griye degil maviye doner
  base = mix(uTip, vec3(1.), smoothstep(.22, .97, t.r)) * uColor;
  #endif
  #ifdef VCOL
  base *= vCol;
  #endif
  #ifdef SUIT
  // Ten renkli yerler kumasa doner; boyun ten kalir
  float skin = smoothstep(.10,.22, t.r - t.b) * smoothstep(.62,.75,t.r);
  vec3 cloth = uSuit * (.72 + .5 * t.g);
  base = mix(base, cloth, skin * (1. - vKeep));
  #endif
  #ifdef DEMON
  float ext = max(smoothstep(.3,.58,abs(vP.x)), smoothstep(.55,.12,vP.y));
  base = mix(uColor, uDark, ext);
  #ifdef VCOL
  base *= vCol;
  #endif
  float ck = cracks(vP * uCrkS);
  float cm = (1. - smoothstep(.0,.055,ck)) * smoothstep(.42,.62, h3(floor(vP*5.)).x + .3*sin(vP.y*17.+vP.x*9.));
  #endif
  float sh = mix(1., lit(), uRecv);
  float nl = dot(N, uL) * .5 + .5;
  float k1 = smoothstep(uT1 - uSoft, uT1 + uSoft, nl) * sh;
  float k2 = smoothstep(uT2 - uSoft * 1.6, uT2 + uSoft * 1.6, nl);
  vec3 col;
  #ifdef METAL
  vec3 R = reflect(-V, N);
  float h = R.y * .5 + .5 + (nl - .5) * .5;
  col = mix(uM0, uM1, smoothstep(.26,.30,h));
  col = mix(col, uM2, smoothstep(.50,.54,h));
  col = mix(col, uM0, smoothstep(.435,.455,h) * (1. - smoothstep(.475,.50,h)) * .8);
  col = mix(col, uM3, smoothstep(.80,.84,h));
  col *= base * mix(vec3(.58,.62,.82), vec3(1.), clamp(k1 + .15, 0., 1.));
  #else
  col = mix(base * uS2, base * uS1, k2);
  col = mix(col, base, k1);
  // Isik tarafi hafif sicak bir gecisle acilir
  col *= 1. + .06 * smoothstep(.72, 1., nl) * sh;
  #endif
  #ifdef HAIR
  float sp = texture2D(uSpec, vUv).r;
  col += uSpecC * sp * (.25 + .75 * k1);
  #endif
  col *= uAmb * mix(vec3(1.), uLC, k1);
  float f = 1. - max(dot(N, V), 0.);
  float e = smoothstep(.52, .66, f);
  col += (uR1C * smoothstep(.02,.35, dot(N, uR1)) + uR2C * smoothstep(.02,.35, dot(N, uR2))) * e * uRim;
  col += uEmi * texture2D(uEmiMap, vUv).rgb;
  #ifdef DEMON
  col = mix(col, uCrk, cm);
  col += uCrk * (1. - smoothstep(.0,.2,ck)) * smoothstep(.0,.4,cm) * .5;
  #endif
  if (uShade > 0.) {
    float l = dot(col, vec3(.36,.5,.14));
    vec3 s = mix(vec3(.03,.02,.11), vec3(.1,.09,.38), smoothstep(.04,.42,l));
    s = mix(s, vec3(.2,.38,.92), smoothstep(.44,.8,l));
    s = mix(s, vec3(.74,.96,1.), smoothstep(.84,1.2,l));
    s += vec3(.16,.62,1.) * e * .85;
    col = mix(col, s, uShade);
  }
  col = mix(col, uSilC + (uR1C * smoothstep(.02,.35, dot(N, uR1)) + uR2C * smoothstep(.02,.35, dot(N, uR2))) * e * uRim, uSil);
  gl_FragColor = vec4(col, uCut > 0. ? 1. : a);
}`;

const LVERT = /* glsl */ `
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
uniform vec2 uRes; uniform float uLine; uniform float uW;
attribute float aKeep; varying float vKeep;
varying vec2 vUv;
void main(){
  vUv = uv; vKeep = aKeep;
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vec4 c = projectionMatrix * viewMatrix * w;
  vec3 n = mat3(viewMatrix) * mat3(modelMatrix) * objectNormal;
  vec2 d = normalize((projectionMatrix * vec4(n, 0.)).xy * vec2(uRes.x / uRes.y, 1.) + 1e-6);
  // Isigin tersi kalin, isik tarafi ince: elle cekilmis gibi
  float vary = .72 + .5 * clamp(-n.y * .7 - n.x * .3, -1., 1.);
  c.xy += d * uW * uLine * vary / uRes * 2. * c.w;
  c.z += .00012 * c.w;
  gl_Position = c;
}`;
const LFRAG = /* glsl */ `
uniform sampler2D map; uniform vec3 uInk; uniform float uCut; varying vec2 vUv; varying float vKeep; uniform float uSil; uniform vec3 uSilC; uniform float uShade;
void main(){ if (vKeep < -.5 || texture2D(map, vUv).a < max(uCut, .4)) discard; gl_FragColor = vec4(mix(mix(uInk, vec3(.12,.36,.86), uShade), uSilC, uSil), 1.); }`;

const px = (r: number, g: number, b: number): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  t.needsUpdate = true;
  return t;
};
export const WHITE = px(255, 255, 255);
export const BLACK = px(0, 0, 0);

export interface ToonOpt {
  map?: THREE.Texture | null;
  color?: THREE.ColorRepresentation;
  s1?: [number, number, number];
  s2?: [number, number, number];
  t1?: number;
  t2?: number;
  soft?: number;
  rim?: number;
  recv?: number;
  cut?: number;
  opacity?: number;
  blend?: boolean;
  emi?: [number, number, number];
  emiMap?: THREE.Texture;
  hair?: { spec: THREE.Texture; color: [number, number, number] };
  suit?: [number, number, number];
  demon?: { crack: [number, number, number]; dark: [number, number, number]; size: number };
  metal?: [number, number, number][];
  vcol?: boolean;
  side?: THREE.Side;
  ink?: [number, number, number];
  line?: number;
}

const V3 = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);

export function toon(o: ToonOpt): THREE.ShaderMaterial {
  const c = new THREE.Color(o.color ?? 0xffffff);
  c.convertLinearToSRGB();
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: o.side ?? THREE.FrontSide,
    transparent: !!o.blend,
    depthWrite: !o.blend,
    defines: {
      ...(o.hair ? { HAIR: 1 } : {}),
      ...(o.suit ? { SUIT: 1 } : {}),
      ...(o.demon ? { DEMON: 1 } : {}),
      ...(o.metal ? { METAL: 1 } : {}),
      ...(o.vcol ? { VCOL: 1 } : {}),
    },
    uniforms: {
      ...G,
      map: { value: o.map ?? WHITE },
      uColor: { value: V3([c.r, c.g, c.b]) },
      uS1: { value: V3(o.s1 ?? [0.72, 0.7, 0.86]) },
      uS2: { value: V3(o.s2 ?? [0.5, 0.47, 0.7]) },
      uT1: { value: o.t1 ?? 0.52 },
      uT2: { value: o.t2 ?? 0.3 },
      uSoft: { value: o.soft ?? 0.018 },
      uRim: { value: o.rim ?? 0.6 },
      uRecv: { value: o.recv ?? 1 },
      uCut: { value: o.cut ?? 0 },
      uOpacity: { value: o.opacity ?? 1 },
      uEmi: { value: V3(o.emi ?? [0, 0, 0]) },
      uEmiMap: { value: o.emiMap ?? (o.emi ? WHITE : BLACK) },
      uSpec: { value: o.hair?.spec ?? BLACK },
      uSpecC: { value: V3(o.hair?.color ?? [0, 0, 0]) },
      uTip: { value: V3([0.42, 0.56, 0.95]) },
      uSuit: { value: V3(o.suit ?? [0, 0, 0]) },
      uCrk: { value: V3(o.demon?.crack ?? [0, 0, 0]) },
      uDark: { value: V3(o.demon?.dark ?? [0, 0, 0]) },
      uCrkS: { value: o.demon?.size ?? 1 },
      uM0: { value: V3(o.metal?.[0] ?? [0, 0, 0]) },
      uM1: { value: V3(o.metal?.[1] ?? [0, 0, 0]) },
      uM2: { value: V3(o.metal?.[2] ?? [0, 0, 0]) },
      uM3: { value: V3(o.metal?.[3] ?? [0, 0, 0]) },
    },
  });
  m.toneMapped = false;
  m.userData.ink = o.ink ?? [0.1, 0.07, 0.16];
  m.userData.line = o.line ?? 1;
  return m;
}

export function inkOf(m: THREE.ShaderMaterial): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: LVERT,
    fragmentShader: LFRAG,
    side: THREE.BackSide,
    uniforms: {
      uRes: G.uRes,
      uLine: G.uLine,
      uSil: G.uSil,
      uSilC: G.uSilC,
      uShade: G.uShade,
      map: m.uniforms.map,
      uCut: m.uniforms.uCut,
      uInk: { value: V3(m.userData.ink) },
      uW: { value: m.userData.line },
    },
  });
}

/** Her meshin arkasina murekkep kopyasi. */
export function outline(o: THREE.Mesh): THREE.Mesh {
  const mats = (Array.isArray(o.material) ? o.material : [o.material]) as THREE.ShaderMaterial[];
  const ink = mats.map(inkOf);
  const mat = Array.isArray(o.material) ? ink : ink[0];
  let k: THREE.Mesh;
  if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
    const s = o as THREE.SkinnedMesh;
    const q = new THREE.SkinnedMesh(s.geometry, mat);
    q.bind(s.skeleton, s.bindMatrix);
    q.morphTargetInfluences = s.morphTargetInfluences;
    q.morphTargetDictionary = s.morphTargetDictionary;
    k = q;
  } else k = new THREE.Mesh(o.geometry, mat);
  k.frustumCulled = false;
  k.userData.ink = true;
  k.renderOrder = o.renderOrder - 0.5;
  (o.parent ?? o).add(k);
  k.position.copy(o.position);
  k.quaternion.copy(o.quaternion);
  k.scale.copy(o.scale);
  return k;
}

/** Isiktan derinlik: sert kenarli dusen golge. */
export class ShadowPass {
  readonly rt: THREE.WebGLRenderTarget;
  readonly cam = new THREE.OrthographicCamera(-1.3, 1.3, 1.3, -1.3, 0.1, 9);
  private readonly mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  constructor(size = 2048) {
    this.rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, at: THREE.Vector3): void {
    this.cam.position.copy(at).addScaledVector(G.uL.value, 4);
    this.cam.lookAt(at);
    this.cam.updateMatrixWorld();
    const off: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.visible && (o.userData.ink || o.userData.noShadow)) {
        o.visible = false;
        off.push(o);
      }
    });
    scene.overrideMaterial = this.mat;
    const c = r.getClearColor(new THREE.Color());
    const a = r.getClearAlpha();
    r.setRenderTarget(this.rt);
    r.setClearColor(0xffffff, 1);
    r.clear();
    r.render(scene, this.cam);
    r.setRenderTarget(null);
    r.setClearColor(c, a);
    scene.overrideMaterial = null;
    for (const o of off) o.visible = true;
    G.uSVP.value.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse);
    G.uShadow.value = this.rt.texture;
    G.uSOn.value = 1;
  }
}

/** Zemin gibi basit malzemelerin ayni golge haritasini okumasi icin. */
export const LIT = /* glsl */ `
uniform sampler2D uShadow; uniform mat4 uSVP; uniform float uSOn;
#include <packing>
float lit(vec3 vW){
  if (uSOn < .5) return 1.;
  vec4 c = uSVP * vec4(vW + vec3(0.,.006,0.), 1.); vec3 p = c.xyz / c.w * .5 + .5;
  if (p.x<0.||p.x>1.||p.y<0.||p.y>1.) return 1.;
  float s = 0.;
  for (int i=-2;i<=2;i++) for (int j=-2;j<=2;j++) s += step(p.z - .0016, unpackRGBAToDepth(texture2D(uShadow, p.xy + vec2(i,j) * .0007)));
  return s / 25.;
}`;
