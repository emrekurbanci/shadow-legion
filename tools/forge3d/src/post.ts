import * as THREE from 'three';

const QUAD_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

/** Film islemesi: parilti, renk, vinyet, gren, darbe karesi. */
export class Post {
  readonly u = {
    tA: { value: null as THREE.Texture | null },
    tB0: { value: null as THREE.Texture | null },
    tB1: { value: null as THREE.Texture | null },
    tB2: { value: null as THREE.Texture | null },
    uBloom: { value: 0.8 },
    uT: { value: 0 },
    uImpact: { value: 0 },
    uNeg: { value: 0 },
    uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
    uVig: { value: 0.55 },
    uAb: { value: 0.0012 },
    uLines: { value: 0 },
    uLinesC: { value: new THREE.Vector2(0.5, 0.5) },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uLift: { value: new THREE.Vector3(0.008, 0.004, 0.02) },
    uAsp: { value: 0.5625 },
    uFade: { value: 0 },
    uGrain: { value: 0.034 },
  };
  main!: THREE.WebGLRenderTarget;
  private b: THREE.WebGLRenderTarget[] = [];
  private readonly s = new THREE.Scene();
  private readonly c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly q: THREE.Mesh;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private readonly fin: THREE.ShaderMaterial;
  constructor(
    private readonly r: THREE.WebGLRenderer,
    readonly w: number,
    readonly h: number,
    readonly ss: number,
  ) {
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w * ss, h * ss, { ...o, samples: 4 });
    for (const k of [2, 2, 4, 4, 10, 10]) this.b.push(new THREE.WebGLRenderTarget(Math.ceil(w / k), Math.ceil(h / k), o));
    const m = (f: string, u: any): THREE.ShaderMaterial => new THREE.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = m('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(1.02, 1.6, l), 1.); }', { t: { value: null } });
    this.blur = m(
      'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i=-8;i<=8;i++){ float k = exp(-float(i*i)/26.); s += texture2D(t, vUv + d*float(i)).rgb * k; w += k; } gl_FragColor = vec4(s/w, 1.); }',
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    this.fin = m(
      /* glsl */ `
      uniform sampler2D tA; uniform sampler2D tB0; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uBloom; uniform float uT; uniform float uImpact; uniform float uNeg; uniform vec4 uFlash; uniform float uVig; uniform float uAb; uniform float uLines; uniform vec2 uLinesC; uniform vec3 uTint; uniform vec3 uLift; uniform float uAsp; uniform float uFade; uniform float uGrain;
      varying vec2 vUv;
      float h1(float n){ return fract(sin(n)*43758.5453); }
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec2 q = vUv - .5;
        vec2 o = q * uAb * dot(q,q) * 14.;
        vec3 c = vec3(texture2D(tA, vUv + o).r, texture2D(tA, vUv).g, texture2D(tA, vUv - o).b);
        c += (texture2D(tB0, vUv).rgb * .55 + texture2D(tB1, vUv).rgb * .6 + texture2D(tB2, vUv).rgb * .75) * uBloom;
        c = c * uTint + uLift;
        // Yumusak omuz: parlaklar patlamadan beyaza gider
        c = mix(c, .78 + .22 * (1. - exp(-(c - .78) * 4.545)), step(vec3(.78), c));
        vec2 p = (vUv - uLinesC) * vec2(uAsp, 1.);
        float a = atan(p.y, p.x); float r = length(p);
        float seg = floor(a * 38.); float t = floor(uT * 24.);
        float ln = step(.62, h1(seg * 1.7 + t * 13.1)) * smoothstep(.24 + .2 * h1(seg + t), .62, r) * (1. - smoothstep(.0,.5, abs(fract(a * 38.) - .5) * (1.2 - r * .6)));
        c = mix(c, vec3(1.), ln * uLines);
        c *= 1. - uVig * smoothstep(.32, .95, length(q * vec2(1.05, .95)) * 1.25);
        c += (h2(vUv * 913. + fract(uT) * 17.) - .5) * uGrain;
        c = mix(c, uFlash.rgb, uFlash.a);
        if (uImpact > .5) { float l = dot(c, vec3(.35,.5,.15)); l = smoothstep(.34, .42, l); l = mix(l, 1. - l, uNeg); c = mix(vec3(.02,.02,.05), vec3(.97,.98,1.), l); }
        c *= 1. - uFade;
        gl_FragColor = vec4(c, 1.);
      }`,
      this.u,
    );
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fin);
    this.q.frustumCulled = false;
    this.s.add(this.q);
    this.u.uAsp.value = w / h;
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.q.material = m;
    this.r.setRenderTarget(to);
    this.r.render(this.s, this.c);
  }
  render(scene: THREE.Scene, cam: THREE.Camera): void {
    const { r, b } = this;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, cam);
    this.bright.uniforms.t.value = this.main.texture;
    this.pass(this.bright, b[0]);
    let src = b[0];
    for (let i = 0; i < 3; i++) {
      const A = b[i * 2 + (i === 0 ? 1 : 0)];
      const B = b[i * 2 + (i === 0 ? 0 : 1)];
      this.blur.uniforms.t.value = src.texture;
      this.blur.uniforms.d.value.set(1.15 / A.width, 0);
      this.pass(this.blur, A);
      this.blur.uniforms.t.value = A.texture;
      this.blur.uniforms.d.value.set(0, 1.15 / A.height);
      this.pass(this.blur, B);
      src = B;
    }
    this.u.tA.value = this.main.texture;
    this.u.tB0.value = b[0].texture;
    this.u.tB1.value = b[3].texture;
    this.u.tB2.value = b[5].texture;
    this.pass(this.fin, null);
  }
}
