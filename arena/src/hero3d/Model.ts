import { Quaternion } from 'three/src/math/Quaternion.js';
import { Vector3 } from 'three/src/math/Vector3.js';
import { ARM_AXIS, ARM_FLOATS, armMesh, type ArmId } from './arms';
import { Rig, type Pose } from './rig';

/** Dışa aktarılan hafif model: başlık + köşe tamponu + dizin. */
interface Head {
  n: number;
  i: number;
  /** Kılıcın üçgenlerinin dizideki başı: başka silah takılınca buradan sonrası çizilmez */
  w?: number;
  s: number;
  bones: [name: string, parent: number, x: number, y: number, z: number][];
  chains: number[][];
}
export interface HeroFile {
  head: Head;
  verts: ArrayBuffer;
  index: Uint16Array;
  image: TexImageSource;
}

let file: Promise<HeroFile> | null = null;
/** Model bir kez indirilir; menü, dövüş ve sahneler aynı dosyayı kullanır. */
export function loadHero(bin: string, webp: string): Promise<HeroFile> {
  file ??= (async () => {
    const [b, im] = await Promise.all([
      fetch(bin).then((r) => {
        if (!r.ok) throw new Error(`model ${r.status}`);
        return r.arrayBuffer();
      }),
      new Promise<HTMLImageElement>((ok, no) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = () => no(new Error('doku'));
        i.src = webp;
      }),
    ]);
    const hl = new DataView(b).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))) as Head;
    const v0 = 4 + hl;
    const verts = b.slice(v0, v0 + head.n * STRIDE);
    const index = new Uint16Array(b.slice(v0 + head.n * STRIDE, v0 + head.n * STRIDE + head.i * 2));
    return { head, verts, index, image: im };
  })();
  file.catch(() => (file = null));
  return file;
}

const STRIDE = 28;
const MAX_BONES = 72;
/** Silahı taşıyan kemik */
const HAND = 'J_Bip_R_Hand';
/** Pelerin ağı */
const CX = 9;
const CY = 11;
const CAPE_LEN = 1.08;
const SIDES = [
  [0.8, 0.8],
  [-0.8, 0.8],
  [0.8, -0.8],
  [-0.8, -0.8],
];

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
layout(location=3) in uvec4 aJ; layout(location=4) in vec4 aW; layout(location=5) in vec4 aC;
uniform vec4 uB[${MAX_BONES * 3}]; uniform vec4 uTurn; uniform vec2 uSlide; uniform mat4 uVP; uniform float uS; uniform vec2 uInk; uniform vec3 uEye;
out vec3 vN; out vec2 vU; out vec3 vC; flat out int vT; out vec3 vV;
void main(){
  vec4 p = vec4(aP.xyz * uS, 1.);
  // Silah kabzanın ekseninde döner ve kayar; gövdede dönüş yok
  vec2 h = p.xy - uTurn.zw; p.xy = uTurn.zw + vec2(h.x*uTurn.x - h.y*uTurn.y, h.x*uTurn.y + h.y*uTurn.x); p.z = p.z * uSlide.y - uSlide.x;
  vec3 aM = vec3(aN.x*uTurn.x - aN.y*uTurn.y, aN.x*uTurn.y + aN.y*uTurn.x, aN.z);
  vec4 r0 = vec4(0.), r1 = vec4(0.), r2 = vec4(0.);
  for (int k=0;k<4;k++){ float w = aW[k]; if (w <= 0.) continue; int b = int(aJ[k]) * 3; r0 += uB[b]*w; r1 += uB[b+1]*w; r2 += uB[b+2]*w; }
  vec3 q = vec3(dot(r0,p), dot(r1,p), dot(r2,p));
  vec3 n = normalize(vec3(dot(r0.xyz,aM), dot(r1.xyz,aM), dot(r2.xyz,aM)));
  gl_Position = uVP * vec4(q, 1.);
  vN = n; vU = aU; vC = aC.rgb; vT = int(aC.a * 255. + .5); vV = uEye;
  // Ince altin seritlerin cizgisi incedir: kucuk ekranda kahverengiye bogulmasin
  if (uInk.x > 0.) { vec2 d = normalize((uVP * vec4(n, 0.)).xy + 1e-5); gl_Position.xy += d * uInk * (vT == 4 ? .3 : 1.); gl_Position.z += .002; }
}`;
const CVS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uVP; uniform vec2 uInk; uniform vec3 uEye;
out vec3 vN; out vec2 vU; out vec3 vC; flat out int vT; out vec3 vV;
void main(){
  gl_Position = uVP * vec4(aP, 1.);
  // Tek katli kumas: kenar cizgisi kaydirilmis kopyalardan cikar
  if (uInk.x != 0. || uInk.y != 0.) { gl_Position.xy += uInk; gl_Position.z += .012; }
  vN = aN; vU = aU; vC = vec3(1.); vT = 8; vV = uEye;
}`;
const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec2 vU; in vec3 vC; flat in int vT; in vec3 vV;
uniform sampler2D uT; uniform vec2 uInk; uniform vec3 uL; uniform vec3 uR1; uniform vec3 uR1C; uniform vec3 uR2; uniform vec3 uR2C; uniform float uGlow; uniform float uDark; uniform vec3 uAura; uniform float uSuit; uniform vec3 uDye[10];
out vec4 o;
vec3 metal(vec3 N, vec3 V, float nl, vec3 a, vec3 b, vec3 c, vec3 d){
  vec3 R = reflect(-V, N); float h = R.y*.5+.5 + (nl-.5)*.5;
  vec3 k = mix(a, b, smoothstep(.24,.32,h)); k = mix(k, c, smoothstep(.48,.56,h)); k = mix(k, d, smoothstep(.78,.86,h)); return k;
}
void main(){
  vec4 t = texture(uT, vU);
  if (t.a < .5 && (vT < 3 || (vT > 5 && vT < 9))) discard;
  if (uInk.x != 0. || uInk.y != 0.) {
    if (uDark > .5) { if (vT == 6 || vT == 5) discard; o = vec4(vT == 1 ? vec3(.2,.08,.3) : vec3(.05,.01,.1), 1.); return; }
    vec3 k = vT == 1 ? vec3(.42,.18,.2) : vT == 2 ? vec3(.2,.22,.42) : vT == 4 ? vec3(.42,.21,.07) : vec3(.08,.07,.17);
    if (vT == 6 || vT == 5) discard;
    o = vec4(k, 1.); return;
  }
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = vV;
  float nl = dot(N, uL)*.5+.5;
  vec3 c; float rim = .55;
  if (vT == 3) { c = metal(N, V, nl, vec3(.22,.27,.48), vec3(.42,.49,.74), vec3(.72,.79,.95), vec3(.98,1.01,1.06)) * vC * mix(vec3(.62,.65,.84), vec3(1.), smoothstep(.36,.44,nl)); }
  else if (vT == 4) { c = metal(N, V, nl, vec3(.56,.31,.1), vec3(.84,.54,.17), vec3(1.,.8,.38), vec3(1.1,1.02,.72)); rim = .1; }
  else if (vT == 5) { c = vC * (.8 + .5 * smoothstep(.4,.6,nl)) + .25 * uGlow; rim = 0.; }
  else if (vT == 6) { c = t.rgb * vC; rim = 0.; }
  else if (vT == 7) { c = mix(metal(N, V, nl, vec3(.3,.36,.6), vec3(.55,.66,.9), vec3(.85,.93,1.), vec3(1.1)), vec3(.1,.2,.42), step(.3, abs(vU.x - .28125) < .012 ? 1. : 0.)); float q = max(t.r, max(t.g, t.b)); bool own = uAura.x >= 0.; c += (own ? q * uAura : t.rgb) * (.4 + 1.2 * uGlow) + (own ? uAura * .3 : vec3(.02,.2,.34)) * uGlow; }
  // Takılan silahlar (arms.ts): 9 boyalı, 10 çelik, 11 ışıyan
  else if (vT == 9) { c = mix(vC * vec3(.42,.38,.64), vC * vec3(.7,.66,.88), smoothstep(.24,.34,nl)); c = mix(c, vC, smoothstep(.47,.53,nl)); rim = .35; }
  else if (vT == 10) { c = metal(N, V, nl, vec3(.24,.29,.5), vec3(.44,.52,.77), vec3(.77,.85,.99), vec3(1.05,1.08,1.12)) * vC; rim = .4; }
  else if (vT == 11) { vec3 a = uAura.x >= 0. ? uAura : vC; c = mix(a, vec3(1.), .16 + .34 * uGlow) * (.84 + .3 * uGlow); rim = 0.; }
  else if (vT == 1) { vec3 b = t.rgb * vC; c = mix(b * vec3(.94,.72,.73), b, smoothstep(.47,.52,nl)); rim = .3; }
  else if (vT == 2) { vec3 b = mix(vec3(.38,.5,.92), vec3(.95,.965,1.), smoothstep(.3,1.,t.r)); c = mix(b * vec3(.4,.45,.76), b * vec3(.64,.71,.93), smoothstep(.3,.38,nl)); c = mix(c, b, smoothstep(.57,.63,nl)); c += texture(uT, vU + vec2(.125,0.)).r * .2 * smoothstep(.5,.6,nl); }
  else { vec3 b = t.rgb * vC; c = mix(b * vec3(.42,.38,.64), b * vec3(.68,.64,.86), smoothstep(.24,.34,nl)); c = mix(c, b, smoothstep(.47,.53,nl)); if (vT == 0) c += step(.62, t.g) * step(.55, t.b) * t.rgb * .35 * uGlow; }
  // Ayna Şövalye: aynı kalıp, gece renkleri
  if (uDark > .5) {
    float L = dot(c, vec3(.3,.59,.11)); float q = L * L;
    if (vT == 1) c = mix(vec3(.34,.22,.46), vec3(.86,.78,.95), L);
    else if (vT == 2) c = mix(vec3(.10,.01,.07), vec3(.92,.13,.38), q);
    else if (vT == 3 || vT == 10) c = mix(vec3(.05,.03,.10), vec3(.46,.36,.68), q);
    else if (vT == 4) c = mix(vec3(.28,.03,.18), vec3(1.,.42,.72), q);
    else if (vT == 5 || vT == 11) c = vec3(1.,.25,.55) * (.7 + .6 * L);
    else if (vT == 6) c = c.rgb * vec3(1.05,.45,.8);
    else if (vT == 7) c = mix(vec3(.10,.01,.14), vec3(1.,.55,.85), q) + vec3(.34,.02,.2) * uGlow;
    else c = mix(vec3(.05,.015,.10), vec3(.52,.16,.62), q);
    if (vT != 6) rim = max(rim, .45);
  }
  // Kıyafet: her malzemenin parlaklığı kendi renk aralığına dağılır
  if (uSuit > .5) {
    float L = dot(c, vec3(.3,.59,.11));
    vec3 g = mix(uDye[4], uDye[5], smoothstep(.12,.95,L));
    if (vT == 2) c = mix(uDye[0], uDye[1], smoothstep(.18,.95,L));
    else if (vT == 3) c = mix(uDye[2], uDye[3], smoothstep(.1,1.02,L));
    else if (vT == 4) c = g;
    else if (vT == 5) c = uDye[8] * (.72 + .5 * L);
    else if (vT == 6) { if (t.b > t.r + .1) c = mix(vec3(L), uDye[9], .82) * (.55 + .75 * L); }
    else if (vT == 0 || vT == 8) {
      if (t.r > t.b + .06) c = g;
      else { c = mix(uDye[6], uDye[7], smoothstep(.02,.42,L)); c = mix(c, uDye[8], smoothstep(.5,.8,L)); }
    }
  }
  float e = smoothstep(.52,.68, 1. - max(dot(N,V),0.)) * rim;
  c += (uR1C * smoothstep(.02,.35,dot(N,uR1)) + uR2C * smoothstep(.02,.35,dot(N,uR2))) * e;
  o = vec4(min(c, vec3(1.)), 1.);
}`;

interface Link {
  /** Kemik, dinlenmedeki yönü ve uzunluğu */
  b: number;
  axis: Vector3;
  len: number;
  tip: Vector3;
  old: Vector3;
}

const v = (): Vector3 => new Vector3();
const FLIP = new Quaternion(0, 1, 0, 0);

/** Gerçek zamanlı şövalye: iskelet, saç ve pelerin fiziği, çizgi film gölgelemesi. Kendi küçük tuvaline çizer. */
export class HeroModel {
  readonly canvas: HTMLCanvasElement;
  /** Metre başına piksel ve ayak noktasının tuvaldeki yeri (0..1) */
  readonly ppm: number;
  readonly ox = 0.5;
  readonly oy: number;
  /** Rünlerin parlaması 0..1+ */
  glow = 0.6;
  /** Namludaki rünlerin rengi (0..1); ilki eksiyse Ula'nın kendi camgöbeği */
  readonly aura = [-1, 0, 0];
  /** Kıyafetin on rengi (suits.ts); yoksa kendi renkleri */
  suit: Float32Array | null = null;
  readonly wind = new Vector3();
  readonly light = new Vector3(-0.42, 0.78, 0.5).normalize();
  readonly rim1 = new Vector3(0.85, 0.35, -0.55).normalize();
  readonly rim1C: [number, number, number] = [1, 0.5, 0.24];
  readonly rim2 = new Vector3(-0.85, 0.2, -0.5).normalize();
  readonly rim2C: [number, number, number] = [0.22, 0.72, 1];
  /** Gece renkleri (Ayna Şövalye) */
  dark = false;
  /** Eldeki silah; yoksa modeldeki Ula */
  arm: ArmId | null = null;
  /** Silahın avuçta kendi ekseninde dönüşü (radyan) ve sap boyunca kayması (metre) */
  roll = 0;
  slide = 0;
  /** Boyunun katı */
  long = 1;

  private readonly gl: WebGL2RenderingContext;
  private readonly body: WebGLProgram;
  private readonly cloth: WebGLProgram;
  private readonly va: WebGLVertexArrayObject;
  private readonly cva: WebGLVertexArrayObject;
  private readonly cbuf: WebGLBuffer;
  private readonly count: number;
  /** Kılıçsız gövdenin dizideki sonu */
  private readonly bodyN: number;
  private readonly arms = new Map<
    ArmId,
    { ink: WebGLVertexArrayObject; fill: WebGLVertexArrayObject; n: number }
  >();
  private readonly un = new Map<string, WebGLUniformLocation | null>();
  private readonly n: number;
  private readonly parent: Int16Array;
  private readonly rest: Vector3[];
  private readonly off: Vector3[];
  private readonly lq: Quaternion[];
  private readonly wq: Quaternion[];
  private readonly wp: Vector3[];
  private readonly id = new Map<string, number>();
  private readonly mats = new Float32Array(MAX_BONES * 12);
  private readonly chains: Link[][];
  private readonly rig: Rig;
  private readonly hip = v();
  private readonly root = new Quaternion();
  private readonly at = v();
  private readonly cp: Vector3[] = [];
  private readonly cq: Vector3[] = [];
  private readonly links: [number, number, number, number][] = [];
  private readonly cdata = new Float32Array(CX * CY * 8);
  private fresh = true;
  private time = 0;
  private lost = false;

  constructor(
    f: HeroFile,
    /** Mantıksal birim başına piksel ve metre başına birim */
    px: number,
    readonly upm: number,
    /** Kameranın yukarıdan bakış açısı */
    private readonly pitch = 0.56,
    box: { w: number; up: number; down: number } = { w: 3.9, up: 2.55, down: 1.2 },
  ) {
    const c = (this.canvas = document.createElement('canvas'));
    this.ppm = px * upm;
    c.width = Math.ceil((box.w * this.ppm) / 4) * 4;
    c.height = Math.ceil(((box.up + box.down) * this.ppm) / 4) * 4;
    this.oy = box.up / (box.up + box.down);
    const gl = c.getContext('webgl2', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: true,
      stencil: false,
    });
    if (!gl) throw new Error('webgl2 yok');
    this.gl = gl;
    c.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    this.body = this.link(VS, FS);
    this.cloth = this.link(CVS, FS);

    const { head } = f;
    this.scale = head.s;
    this.count = head.i;
    this.bodyN = head.w ?? head.i;
    this.n = head.bones.length;
    this.parent = Int16Array.from(head.bones, (b) => b[1]);
    this.rest = head.bones.map((b) => new Vector3(b[2], b[3], b[4]));
    this.off = head.bones.map((b, i) => (b[1] < 0 ? v() : this.rest[i].clone().sub(this.rest[b[1]])));
    this.lq = head.bones.map(() => new Quaternion());
    this.wq = head.bones.map(() => new Quaternion());
    this.wp = head.bones.map(() => v());
    head.bones.forEach((b, i) => this.id.set(b[0], i));
    this.chains = head.chains.map((l) =>
      l.slice(0, -1).map((b, k) => {
        const axis = this.off[l[k + 1]].clone();
        const len = axis.length();
        return { b, axis: axis.normalize(), len, tip: v(), old: v() };
      }),
    );
    this.rig = new Rig(
      (bone, q) => {
        const i = this.id.get(NAME[bone]);
        if (i !== undefined) this.lq[i].copy(q);
      },
      (p, q) => {
        this.hip.copy(p);
        this.lq[0].copy(q);
      },
    );

    // Köşeler
    this.va = gl.createVertexArray()!;
    gl.bindVertexArray(this.va);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, f.verts, gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 4, gl.SHORT, true, STRIDE, 0);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, STRIDE, 8);
    gl.vertexAttribPointer(2, 2, gl.UNSIGNED_SHORT, true, STRIDE, 12);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, STRIDE, 16);
    gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, STRIDE, 20);
    gl.vertexAttribPointer(5, 4, gl.UNSIGNED_BYTE, true, STRIDE, 24);
    for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f.index, gl.STATIC_DRAW);
    // Pelerin
    this.cva = gl.createVertexArray()!;
    gl.bindVertexArray(this.cva);
    this.cbuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cbuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.cdata.byteLength, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    const ix: number[] = [];
    for (let j = 0; j < CY - 1; j++)
      for (let i = 0; i < CX - 1; i++) {
        const a = j * CX + i;
        ix.push(a, a + CX, a + 1, a + 1, a + CX, a + CX + 1);
      }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.weave();

    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f.image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.enable(gl.DEPTH_TEST);
    gl.viewport(0, 0, c.width, c.height);
  }

  /** Silahın köşeleri: dolguda düz, çizgide yumuşak normaller. */
  private forged(id: ArmId): { ink: WebGLVertexArrayObject; fill: WebGLVertexArrayObject; n: number } {
    let a = this.arms.get(id);
    if (a) return a;
    const { gl } = this;
    const mesh = armMesh(id);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    const vao = (normal: number): WebGLVertexArrayObject => {
      const o = gl.createVertexArray()!;
      gl.bindVertexArray(o);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const w = ARM_FLOATS * 4;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, w, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, w, normal * 4);
      gl.vertexAttribPointer(5, 4, gl.FLOAT, false, w, 9 * 4);
      for (const i of [0, 1, 5]) gl.enableVertexAttribArray(i);
      gl.bindVertexArray(null);
      return o;
    };
    a = { ink: vao(6), fill: vao(3), n: mesh.length / ARM_FLOATS };
    this.arms.set(id, a);
    return a;
  }

  private link(vs: string, fs: string): WebGLProgram {
    const { gl } = this;
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const o = gl.createShader(t)!;
      gl.shaderSource(o, s);
      gl.compileShader(o);
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const logs = (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
      throw new Error(`gölgelendirici: ${gl.getProgramInfoLog(p)} ${logs}`);
    }
    return p;
  }

  private weave(): void {
    const at = (i: number, j: number): Vector3 => {
      const a = i / (CX - 1) - 0.5;
      const b = j / (CY - 1);
      return new Vector3(a * (0.34 + 0.52 * b), -b * CAPE_LEN, 0);
    };
    for (let j = 0; j < CY; j++)
      for (let i = 0; i < CX; i++) {
        this.cp.push(at(i, j));
        this.cq.push(at(i, j));
      }
    const l = (a: number, b: number, k: number): void =>
      void this.links.push([a, b, this.cp[a].distanceTo(this.cp[b]), k]);
    for (let j = 0; j < CY; j++)
      for (let i = 0; i < CX; i++) {
        const a = j * CX + i;
        if (i + 1 < CX) l(a, a + 1, 0.8);
        if (j + 1 < CY) l(a, a + CX, 1);
        if (i + 1 < CX && j + 1 < CY) {
          l(a, a + CX + 1, 0.35);
          l(a + 1, a + CX, 0.35);
        }
        if (j + 2 < CY) l(a, a + CX * 2, 0.22);
      }
  }

  /** Kemiğin dünyadaki yeri (metre) + yerel kayma. */
  point(bone: string, x: number, y: number, z: number, out = v()): Vector3 {
    const i = this.id.get(bone)!;
    return out.set(x, y, z).applyQuaternion(this.wq[i]).add(this.wp[i]);
  }

  /** Bir kare: poz, yön (radyan; 0 kameraya bakar), dünyadaki yer (metre). */
  step(dt: number, pose: Pose, yaw: number, x: number, z: number): void {
    this.time += dt;
    this.rig.apply(pose);
    this.root.set(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)).multiply(FLIP);
    const jump = Math.hypot(x - this.at.x, z - this.at.z) > 2.5;
    this.at.set(x, 0, z);
    if (jump) this.fresh = true;
    // Ana kemikler
    for (let i = 0; i < this.n; i++) {
      const p = this.parent[i];
      if (p < 0) {
        this.wq[i].copy(this.root).multiply(this.lq[i]);
        this.wp[i].copy(this.hip).applyQuaternion(this.root).add(this.at);
      } else {
        this.wq[i].copy(this.wq[p]).multiply(this.lq[i]);
        this.wp[i].copy(this.off[i]).applyQuaternion(this.wq[p]).add(this.wp[p]);
      }
    }
    const h = Math.min(dt, 1 / 30);
    this.hair(h);
    this.cape(h);
    this.fresh = false;
  }

  /** Uzun saç: her zincir kendi ağırlığı, rüzgâr ve atalet ile savrulur. */
  private hair(dt: number): void {
    const head = this.point('J_Bip_C_Head', 0, 0.07, 0.0, T0);
    const back = this.point('J_Bip_C_UpperChest', 0, 0.02, 0.0, T1);
    for (const c of this.chains) {
      for (let k = 0; k < c.length; k++) {
        const l = c[k];
        const p = this.parent[l.b];
        // Kökün yeri her zincirde yeniden: üstteki kemik az önce döndü
        const o = this.wp[l.b].copy(this.off[l.b]).applyQuaternion(this.wq[p]).add(this.wp[p]);
        const q = this.wq[p];
        const want = T2.copy(l.axis).applyQuaternion(q);
        if (this.fresh) {
          l.tip.copy(o).addScaledVector(want, l.len);
          l.old.copy(l.tip);
        }
        if (dt > 0) {
          const keep = Math.pow(0.018, dt);
          T3.copy(l.tip).sub(l.old).multiplyScalar(keep);
          l.old.copy(l.tip);
          const gust = 0.7 + 0.5 * Math.sin(this.time * 6.1 + l.b * 1.7) + 0.2 * Math.sin(this.time * 13 + k);
          l.tip
            .add(T3)
            .addScaledVector(want, dt * 0.62)
            .addScaledVector(this.wind, dt * 0.02 * gust * (0.5 + k * 0.22));
          l.tip.y -= dt * 0.2;
        }
        const d = T3.copy(l.tip).sub(o).normalize();
        l.tip.copy(o).addScaledVector(d, l.len);
        for (const [s, r] of [
          [head, 0.115],
          [back, 0.125],
        ] as const) {
          const m = T4.copy(l.tip).sub(s);
          const g = m.length();
          if (g < r) l.tip.addScaledVector(m, (r - g) / (g || 1e-5));
        }
        d.copy(l.tip).sub(o).normalize();
        l.tip.copy(o).addScaledVector(d, l.len);
        this.wq[l.b].copy(Q0.setFromUnitVectors(want, d)).multiply(q);
      }
      const last = c[c.length - 1];
      const e = last.b + 1;
      if (e < this.n && this.parent[e] === last.b) {
        this.wq[e].copy(this.wq[last.b]);
        this.wp[e].copy(last.tip);
      }
    }
  }

  private cape(dt: number): void {
    const { cp, cq } = this;
    const pin = (i: number, out: Vector3): Vector3 => {
      const u = i / (CX - 1) - 0.5;
      const a = Math.abs(u) * 2;
      return this.point('J_Bip_C_UpperChest', u * 0.33, 0.082 - 0.012 * a * a, 0.1 - 0.03 * a * a, out);
    };
    const uc = this.id.get('J_Bip_C_UpperChest')!;
    const back = T0.set(0, 0, 1).applyQuaternion(this.wq[uc]);
    if (this.fresh)
      for (let j = 0; j < CY; j++)
        for (let i = 0; i < CX; i++) {
          const k = j * CX + i;
          const b = j / (CY - 1);
          pin(i, cp[k]).addScaledVector(back, 0.05 + b * 0.24);
          cp[k].y -= b * CAPE_LEN * 0.96;
          cq[k].copy(cp[k]);
        }
    const sub = dt > 0 ? 2 : 0;
    const h = dt / Math.max(1, sub);
    // Çarpışma: gövde ve bacaklar
    const caps = CAPS.map(([a, b, r]) => ({
      a: this.wp[this.id.get(a)!],
      b: this.wp[this.id.get(b)!],
      r,
    }));
    for (let s = 0; s < sub; s++) {
      const damp = Math.pow(0.05, h);
      for (let k = CX; k < cp.length; k++) {
        const p = cp[k];
        const q = cq[k];
        const gust =
          0.7 +
          0.45 * Math.sin(this.time * 5.2 + (k % CX) * 0.9 + ((k / CX) | 0) * 0.7) +
          0.25 * Math.sin(this.time * 11 + k * 0.6);
        const nx = p.x + (p.x - q.x) * damp + this.wind.x * h * h * gust;
        const ny = p.y + (p.y - q.y) * damp + (this.wind.y * gust - 8.2) * h * h;
        const nz = p.z + (p.z - q.z) * damp + this.wind.z * h * h * gust;
        q.copy(p);
        p.set(nx, ny, nz);
      }
      for (let i = 0; i < CX; i++) {
        pin(i, cp[i]);
        cq[i].copy(cp[i]);
      }
      const mid = cp[CX >> 1];
      for (let it = 0; it < 4; it++) {
        for (const [a, b, L, w] of this.links) {
          const A = cp[a];
          const B = cp[b];
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const dz = B.z - A.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
          const m = ((d - L) / d) * 0.5 * w;
          const fa = a < CX ? 0 : b < CX ? 2 : 1;
          const fb = b < CX ? 0 : a < CX ? 2 : 1;
          A.x += dx * m * fa;
          A.y += dy * m * fa;
          A.z += dz * m * fa;
          B.x -= dx * m * fb;
          B.y -= dy * m * fb;
          B.z -= dz * m * fb;
        }
        if (it & 1) continue;
        for (let k = CX; k < cp.length; k++) {
          const p = cp[k];
          for (const c of caps) {
            T1.copy(c.b).sub(c.a);
            const t = Math.max(0, Math.min(1, T2.copy(p).sub(c.a).dot(T1) / (T1.lengthSq() || 1)));
            T2.copy(c.a).addScaledVector(T1, t);
            T3.copy(p).sub(T2);
            const d = T3.length();
            if (d < c.r) p.addScaledVector(T3, (c.r - d) / (d || 1e-6));
          }
          const row = (k / CX) | 0;
          const f = T1.copy(p).sub(mid).dot(back);
          const min = -0.02 + Math.min(0.1, row * 0.016);
          if (f < min) p.addScaledVector(back, (min - f) * 0.6);
          const top = mid.y + 0.03 - row * 0.008;
          if (p.y > top) p.y += (top - p.y) * 0.5;
          if (p.y < 0.012) p.y = 0.012;
        }
      }
    }
    // Köşe tamponu ve normaller
    const o = this.cdata;
    for (let j = 0; j < CY; j++)
      for (let i = 0; i < CX; i++) {
        const k = j * CX + i;
        const e1 = T1.copy(cp[i + 1 < CX ? k + 1 : k]).sub(cp[i > 0 ? k - 1 : k]);
        const e2 = T2.copy(cp[j + 1 < CY ? k + CX : k]).sub(cp[j > 0 ? k - CX : k]);
        const n = e2.cross(e1).normalize();
        const q = k * 8;
        o[q] = cp[k].x;
        o[q + 1] = cp[k].y;
        o[q + 2] = cp[k].z;
        o[q + 3] = n.x;
        o[q + 4] = n.y;
        o[q + 5] = n.z;
        o[q + 6] = 0.002 + (i / (CX - 1)) * 0.246;
        o[q + 7] = 0.627 + (j / (CY - 1)) * 0.371;
      }
  }

  private u(p: WebGLProgram, n: string): WebGLUniformLocation | null {
    const k = (p === this.body ? 'b' : 'c') + n;
    let l = this.un.get(k);
    if (l === undefined) this.un.set(k, (l = this.gl.getUniformLocation(p, n)));
    return l;
  }

  draw(line = 1): void {
    const { gl, mats } = this;
    if (this.lost) return;
    for (let i = 0; i < this.n; i++) {
      const q = this.wq[i];
      const r = this.rest[i];
      const p = this.wp[i];
      const { x, y, z, w } = q;
      const o = i * 12;
      const a = 1 - 2 * (y * y + z * z);
      const b = 2 * (x * y - z * w);
      const c = 2 * (x * z + y * w);
      const d = 2 * (x * y + z * w);
      const e = 1 - 2 * (x * x + z * z);
      const f = 2 * (y * z - x * w);
      const g = 2 * (x * z - y * w);
      const h = 2 * (y * z + x * w);
      const k = 1 - 2 * (x * x + y * y);
      mats[o] = a;
      mats[o + 1] = b;
      mats[o + 2] = c;
      mats[o + 3] = p.x - (a * r.x + b * r.y + c * r.z);
      mats[o + 4] = d;
      mats[o + 5] = e;
      mats[o + 6] = f;
      mats[o + 7] = p.y - (d * r.x + e * r.y + f * r.z);
      mats[o + 8] = g;
      mats[o + 9] = h;
      mats[o + 10] = k;
      mats[o + 11] = p.z - (g * r.x + h * r.y + k * r.z);
    }
    // Eğik izdüşüm: yer düzlemi ve yükseklik ekrana ayrı oranlarda düşer
    const { width: W, height: H } = this.canvas;
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const sx = (2 * this.ppm) / W;
    const sy = (2 * this.ppm) / H;
    const { x: ax, z: az } = this.at;
    const oy = 1 - 2 * this.oy;
    const vp = [
      sx,
      0,
      0,
      0,
      0,
      sy * cp,
      -sp * 0.2,
      0,
      0,
      -sy * sp,
      -cp * 0.2,
      0,
      -ax * sx,
      oy + az * sy * sp,
      az * cp * 0.2,
      1,
    ];
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const shared = (p: WebGLProgram): void => {
      gl.uniformMatrix4fv(this.u(p, 'uVP'), false, vp);
      gl.uniform3f(this.u(p, 'uEye'), 0, sp, cp);
      gl.uniform3f(this.u(p, 'uL'), this.light.x, this.light.y, this.light.z);
      gl.uniform3f(this.u(p, 'uR1'), this.rim1.x, this.rim1.y, this.rim1.z);
      gl.uniform3f(this.u(p, 'uR2'), this.rim2.x, this.rim2.y, this.rim2.z);
      gl.uniform3fv(this.u(p, 'uR1C'), this.rim1C);
      gl.uniform3fv(this.u(p, 'uR2C'), this.rim2C);
      gl.uniform1f(this.u(p, 'uGlow'), this.glow);
      gl.uniform1f(this.u(p, 'uDark'), this.dark ? 1 : 0);
      gl.uniform3fv(this.u(p, 'uAura'), this.aura);
      gl.uniform1f(this.u(p, 'uSuit'), this.suit ? 1 : 0);
      if (this.suit) gl.uniform3fv(this.u(p, 'uDye'), this.suit);
    };
    const ink = [(line * 2.6) / W, (line * 2.6) / H];
    gl.useProgram(this.body);
    shared(this.body);
    gl.uniform4fv(this.u(this.body, 'uB'), mats.subarray(0, this.n * 12));
    gl.uniform1f(this.u(this.body, 'uS'), this.scale);
    gl.uniform4f(this.u(this.body, 'uTurn'), 1, 0, 0, 0);
    gl.uniform2f(this.u(this.body, 'uSlide'), 0, 1);
    gl.bindVertexArray(this.va);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.uniform2f(this.u(this.body, 'uInk'), ink[0], ink[1]);
    const n = this.arm ? this.bodyN : this.count;
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE);
    gl.uniform2f(this.u(this.body, 'uInk'), 0, 0);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    if (this.arm) {
      const a = this.forged(this.arm);
      gl.uniform1f(this.u(this.body, 'uS'), 1);
      gl.uniform4f(this.u(this.body, 'uTurn'), Math.cos(this.roll), Math.sin(this.roll), ...ARM_AXIS);
      gl.uniform2f(this.u(this.body, 'uSlide'), this.slide, this.long);
      gl.vertexAttribI4ui(3, this.id.get(HAND)!, 0, 0, 0);
      gl.vertexAttrib4f(4, 1, 0, 0, 0);
      gl.enable(gl.CULL_FACE);
      gl.uniform2f(this.u(this.body, 'uInk'), ink[0], ink[1]);
      gl.bindVertexArray(a.ink);
      gl.drawArrays(gl.TRIANGLES, 0, a.n);
      gl.disable(gl.CULL_FACE);
      gl.uniform2f(this.u(this.body, 'uInk'), 0, 0);
      gl.bindVertexArray(a.fill);
      gl.drawArrays(gl.TRIANGLES, 0, a.n);
    }
    gl.useProgram(this.cloth);
    shared(this.cloth);
    gl.bindVertexArray(this.cva);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cbuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cdata);
    const cn = (CX - 1) * (CY - 1) * 6;
    for (const [x, y] of SIDES) {
      gl.uniform2f(this.u(this.cloth, 'uInk'), ink[0] * x, ink[1] * y);
      gl.drawElements(gl.TRIANGLES, cn, gl.UNSIGNED_SHORT, 0);
    }
    gl.uniform2f(this.u(this.cloth, 'uInk'), 0, 0);
    gl.drawElements(gl.TRIANGLES, cn, gl.UNSIGNED_SHORT, 0);
  }

  private scale = 1;
  /** Fizik baştan kurulur (ışınlanma, sahne başı). */
  reset(): void {
    this.fresh = true;
    this.rig.reset();
  }
  destroy(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

const T0 = v();
const T1 = v();
const T2 = v();
const T3 = v();
const T4 = v();
const Q0 = new Quaternion();
const J = 'J_Bip_';
const CAPS: [string, string, number][] = [
  [`${J}C_Hips`, `${J}C_Spine`, 0.16],
  [`${J}C_Chest`, `${J}C_UpperChest`, 0.14],
  [`${J}L_UpperLeg`, `${J}L_LowerLeg`, 0.105],
  [`${J}R_UpperLeg`, `${J}R_LowerLeg`, 0.105],
  [`${J}L_LowerLeg`, `${J}L_Foot`, 0.08],
  [`${J}R_LowerLeg`, `${J}R_Foot`, 0.08],
];
const NAME: Record<string, string> = {
  spine: `${J}C_Spine`,
  chest: `${J}C_Chest`,
  upperChest: `${J}C_UpperChest`,
  neck: `${J}C_Neck`,
  head: `${J}C_Head`,
};
for (const [a, b] of [
  ['left', 'L'],
  ['right', 'R'],
])
  for (const [c, d] of [
    ['Shoulder', 'Shoulder'],
    ['UpperArm', 'UpperArm'],
    ['LowerArm', 'LowerArm'],
    ['Hand', 'Hand'],
    ['UpperLeg', 'UpperLeg'],
    ['LowerLeg', 'LowerLeg'],
    ['Foot', 'Foot'],
    ['Toes', 'ToeBase'],
  ])
    NAME[a + c] = `${J}${b}_${d}`;
