import * as THREE from 'three';

/** Kilicin biraktigi neon firca izi: uc ve dip noktalarinin gecmisinden orulur. */
export class Trail {
  readonly mesh: THREE.Mesh;
  private readonly N = 90;
  private readonly tip: THREE.Vector3[] = [];
  private readonly mid: THREE.Vector3[] = [];
  private readonly age: number[] = [];
  private readonly g = new THREE.BufferGeometry();
  readonly mat: THREE.ShaderMaterial;
  life = 0.2;
  on = false;

  constructor(scene: THREE.Scene) {
    const n = this.N;
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    this.g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2 * 2), 2));
    const ix: number[] = [];
    for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    this.g.setIndex(ix);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uS: { value: 0 }, uA: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uS; uniform float uA;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        float u = vUv.x; // 0 yeni, 1 eski
        float v = vUv.y; // 0 uc, 1 dip
        // Firca telleri: iz boyunca uzayan gurultu
        float s = n(vec2(v * 34. + uS, u * 2.2 + uS * 3.)) * .6 + n(vec2(v * 90., u * 3.4 + uS)) * .4;
        float edge = .16 + .84 * pow(1. - u, .75);       // kuyrukta incelir
        float w = v / edge;
        float body = smoothstep(1.02, .55, w + (s - .5) * .75 * (0.35 + u));
        float tear = smoothstep(.02, .22, s + (1. - u) * .9 - w * .35 - .18);
        float a = body * tear * smoothstep(1., .86, u);
        vec3 deep = vec3(.03,.16,.62), blue = vec3(.06,.52,1.15), cy = vec3(.35,1.12,1.5), wh = vec3(1.7,1.85,1.95);
        vec3 c = mix(cy, blue, smoothstep(.16,.4,w + (s-.5)*.3));
        c = mix(c, deep, smoothstep(.45,.8,w + (s-.5)*.3));
        c = mix(wh, c, smoothstep(.05,.13,w + (s-.5)*.05));
        c = mix(c, wh, smoothstep(.8,.86,s) * smoothstep(.75,.2,w));
        gl_FragColor = vec4(c, a * uA);
      }`,
    });
    this.mesh = new THREE.Mesh(this.g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noShadow = true;
    this.mesh.renderOrder = 20;
    scene.add(this.mesh);
  }
  clear(): void {
    this.tip.length = this.mid.length = this.age.length = 0;
  }
  /** Kisa adimlarla cagrilir. */
  push(tip: THREE.Vector3, mid: THREE.Vector3, dt: number): void {
    for (let i = 0; i < this.age.length; i++) this.age[i] += dt;
    if (this.on) {
      this.tip.unshift(tip.clone());
      this.mid.unshift(mid.clone());
      this.age.unshift(0);
    }
    while (this.age.length > this.N || (this.age.length && this.age[this.age.length - 1] > this.life)) {
      this.tip.pop();
      this.mid.pop();
      this.age.pop();
    }
    const p = this.g.getAttribute('position') as THREE.BufferAttribute;
    const u = this.g.getAttribute('uv') as THREE.BufferAttribute;
    const m = this.age.length;
    this.mesh.visible = m > 2;
    const span = m > 0 ? Math.max(this.life, this.age[m - 1]) : 1;
    for (let i = 0; i < this.N; i++) {
      const k = Math.min(i, m - 1);
      if (k < 0) break;
      p.setXYZ(i * 2, this.tip[k].x, this.tip[k].y, this.tip[k].z);
      p.setXYZ(i * 2 + 1, this.mid[k].x, this.mid[k].y, this.mid[k].z);
      u.setXY(i * 2, this.age[k] / span, 0);
      u.setXY(i * 2 + 1, this.age[k] / span, 1);
    }
    p.needsUpdate = true;
    u.needsUpdate = true;
  }
}

/** Isik benekleri: koz, toz, kivilcim. */
export class Sparks {
  readonly mesh: THREE.InstancedMesh;
  private readonly d: { p: THREE.Vector3; v: THREE.Vector3; t: number; T: number; s: number; c: THREE.Color; loop: boolean }[] = [];
  private readonly o = new THREE.Object3D();
  constructor(
    scene: THREE.Scene,
    private readonly n: number,
  ) {
    const g = new THREE.PlaneGeometry(1, 1);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main(){ float r = length(vUv-.5)*2.; float a = smoothstep(1.,.0,r); gl_FragColor = vec4(vC * (a*a*1.2 + smoothstep(.42,.3,r)*1.6), 1.); }',
    });
    this.mesh = new THREE.InstancedMesh(g, m, n);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noShadow = true;
    this.mesh.renderOrder = 21;
    scene.add(this.mesh);
  }
  add(p: THREE.Vector3, v: THREE.Vector3, T: number, s: number, c: number, loop = false): void {
    if (this.d.length >= this.n) return;
    this.d.push({ p: p.clone(), v: v.clone(), t: 0, T, s, c: new THREE.Color(c).convertLinearToSRGB(), loop });
  }
  clear(): void {
    this.d.length = 0;
  }
  step(dt: number, cam: THREE.Camera, time: number, wind = new THREE.Vector3()): void {
    for (let i = this.d.length - 1; i >= 0; i--) {
      const q = this.d[i];
      q.t += dt;
      if (q.t > q.T && !q.loop) {
        this.d.splice(i, 1);
        continue;
      }
      q.v.multiplyScalar(Math.pow(q.loop ? 1 : 0.12, dt));
      q.p.addScaledVector(q.v, dt).addScaledVector(wind, dt);
      q.p.x += Math.sin(time * 2 + i) * 0.15 * dt;
    }
    for (let i = 0; i < this.n; i++) {
      const q = this.d[i];
      if (!q) {
        this.o.scale.setScalar(0);
        this.o.updateMatrix();
        this.mesh.setMatrixAt(i, this.o.matrix);
        continue;
      }
      const k = q.loop ? 0.65 + 0.35 * Math.sin(time * 7 + i * 2.1) : 1 - q.t / q.T;
      this.o.position.copy(q.p);
      this.o.quaternion.copy(cam.quaternion);
      this.o.scale.setScalar(q.s * (q.loop ? 1 : 0.3 + 0.7 * k));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
      this.mesh.setColorAt(i, q.c.clone().multiplyScalar(k * 1.5));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
