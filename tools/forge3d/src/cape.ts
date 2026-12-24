import * as THREE from 'three';
import { outline, toon } from './toon';

export function cloth(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const x = c.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#1c3a78');
  g.addColorStop(0.55, '#17508f');
  g.addColorStop(1, '#1b86b4');
  x.fillStyle = g;
  x.fillRect(0, 0, 1024, 1024);
  // Altin kenar ve run seridi
  x.strokeStyle = '#e8b652';
  x.lineWidth = 9;
  for (const a of [26, 998]) {
    x.beginPath();
    x.moveTo(a, 0);
    x.lineTo(a, 1024);
    x.stroke();
  }
  x.lineWidth = 3;
  for (const a of [44, 980]) {
    x.beginPath();
    x.moveTo(a, 0);
    x.lineTo(a, 1024);
    x.stroke();
  }
  x.strokeStyle = 'rgba(120,240,255,0.85)';
  x.lineWidth = 6;
  // Ortada muhur
  x.save();
  x.translate(512, 520);
  for (const r of [150, 128]) {
    x.beginPath();
    x.arc(0, 0, r, 0, 7);
    x.stroke();
  }
  for (const o of [0, Math.PI / 4]) {
    x.beginPath();
    for (let i = 0; i <= 4; i++) {
      const a = o + (i * Math.PI) / 2;
      if (i) x.lineTo(Math.cos(a) * 128, Math.sin(a) * 128);
      else x.moveTo(Math.cos(a) * 128, Math.sin(a) * 128);
    }
    x.stroke();
  }
  x.restore();
  // Yirtik etek: alfa
  x.globalCompositeOperation = 'destination-out';
  let s = 7;
  const rnd = (): number => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.beginPath();
  x.moveTo(0, 1030);
  let q = 0;
  while (q < 1024) {
    const w = 16 + rnd() * 46;
    x.lineTo(q + w * 0.5, 1024 - 20 - rnd() * rnd() * 230);
    q += w;
    x.lineTo(q, 1024 - rnd() * 34);
  }
  x.lineTo(1030, 1030);
  x.fill();
  for (let i = 0; i < 10; i++) {
    const a = 80 + rnd() * 860;
    const y = 700 + rnd() * 240;
    x.beginPath();
    x.ellipse(a, y, 4 + rnd() * 8, 14 + rnd() * 34, rnd() - 0.5, 0, 7);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface Ball {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
}

/** Pelerin: igneli ust kenar, verlet kumas, govdeyle carpisma. */
export class Cape {
  readonly mesh: THREE.Mesh;
  readonly wind = new THREE.Vector3();
  private readonly nx = 17;
  private readonly ny = 22;
  private readonly p: THREE.Vector3[] = [];
  private readonly q: THREE.Vector3[] = [];
  private readonly rest: [number, number, number, number][] = [];
  private readonly g: THREE.BufferGeometry;
  private t = 0;
  private fresh = true;

  constructor(private readonly len = 1.12) {
    const { nx, ny } = this;
    const g = (this.g = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = this.at0(i, j);
      this.p.push(c.clone());
      this.q.push(c.clone());
    }
    const id = (i: number, j: number): number => j * nx + i;
    const link = (a: number, b: number, k: number): void => void this.rest.push([a, b, this.p[a].distanceTo(this.p[b]), k]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (i + 1 < nx) link(id(i, j), id(i + 1, j), 0.8);
      if (j + 1 < ny) link(id(i, j), id(i, j + 1), 1);
      if (i + 1 < nx && j + 1 < ny) {
        link(id(i, j), id(i + 1, j + 1), 0.35);
        link(id(i + 1, j), id(i, j + 1), 0.35);
      }
      if (i + 2 < nx) link(id(i, j), id(i + 2, j), 0.12);
      if (j + 2 < ny) link(id(i, j), id(i, j + 2), 0.2);
    }
    g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(nx * ny), 1));
    const m = toon({ map: cloth(), cut: 0.5, side: THREE.DoubleSide, s1: [0.6, 0.55, 0.82], s2: [0.36, 0.3, 0.58], t1: 0.5, t2: 0.26, soft: 0.03, rim: 0.5, line: 1.6 });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
  }

  /** Dinlenme bicimi; x yukari kenarda dar, etekte genis. */
  private at0(i: number, j: number): THREE.Vector3 {
    const u = i / (this.nx - 1) - 0.5;
    const v = j / (this.ny - 1);
    return new THREE.Vector3(u * (0.34 + 0.52 * v), -v * this.len, 0);
  }

  attach(parent: THREE.Object3D): void {
    parent.add(this.mesh);
    outline(this.mesh);
  }

  reset(): void {
    this.fresh = true;
  }

  /** `pin(u)`: ust kenardaki noktanin dunyadaki yeri, u -0.5..0.5; `back` arkaya bakan yon. */
  step(dt: number, pin: (u: number) => THREE.Vector3, back: THREE.Vector3, balls: Ball[]): void {
    const { p, q, nx, ny } = this;
    this.t += dt;
    if (this.fresh) {
      this.fresh = false;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        const u = i / (nx - 1) - 0.5;
        const v = j / (ny - 1);
        const c = pin(u * (1 + v * 0.8)).addScaledVector(back, 0.05 + v * 0.22);
        c.y -= v * this.len * 0.97;
        p[k].copy(c);
        q[k].copy(c);
      }
    }
    const sub = Math.max(1, Math.round(dt / (1 / 180)));
    const h = dt / sub;
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    for (let s = 0; s < sub; s++) {
      const damp = Math.pow(0.07, h);
      for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = j * nx + i;
        v.subVectors(p[k], q[k]).multiplyScalar(damp);
        q[k].copy(p[k]);
        p[k].add(v);
        p[k].y -= 7.2 * h * h;
        // Ruzgar: yuzeyin dikine etki eder, dalgali
        e1.subVectors(p[k + (i + 1 < nx ? 1 : 0)], p[k - (i > 0 ? 1 : 0)]);
        e2.subVectors(p[k + (j + 1 < ny ? nx : 0)], p[k - nx]);
        n.crossVectors(e1, e2).normalize();
        const w = this.wind;
        const gust = 0.75 + 0.45 * Math.sin(this.t * 5.2 + p[k].x * 5 + p[k].y * 4) + 0.25 * Math.sin(this.t * 11 + p[k].y * 9 + i);
        const f = n.dot(w) * gust;
        p[k].addScaledVector(n, f * h * h * 1.6).addScaledVector(w, h * h * 0.32 * gust);
      }
      for (let i = 0; i < nx; i++) {
        p[i].copy(pin(i / (nx - 1) - 0.5));
        q[i].copy(p[i]);
      }
      for (let it = 0; it < 7; it++) {
        for (const [a, b, L, k] of this.rest) {
          v.subVectors(p[b], p[a]);
          const d = v.length() || 1e-6;
          const m = ((d - L) / d) * 0.5 * k;
          const fa = a < nx;
          const fb = b < nx;
          if (fa && fb) continue;
          if (!fa) p[a].addScaledVector(v, fb ? m * 2 : m);
          if (!fb) p[b].addScaledVector(v, fa ? -m * 2 : -m);
        }
        if (it % 2 === 0)
          for (let k = nx; k < p.length; k++) {
            for (const c of balls) {
              e1.subVectors(c.b, c.a);
              const t = Math.max(0, Math.min(1, e2.subVectors(p[k], c.a).dot(e1) / (e1.lengthSq() || 1)));
              e2.copy(c.a).addScaledVector(e1, t);
              v.subVectors(p[k], e2);
              const d = v.length();
              if (d < c.r) p[k].addScaledVector(v, (c.r - d) / (d || 1e-6));
            }
            if (p[k].y < 0.012) p[k].y = 0.012;
            // Govdenin onune gecmez, omuzdan yukari cikmaz
            const row = Math.floor(k / nx);
            const m = p[8];
            v.subVectors(p[k], m);
            const f = v.dot(back);
            const min = -0.02 + Math.min(0.1, row * 0.008);
            if (f < min) p[k].addScaledVector(back, (min - f) * 0.6);
            const top = m.y + 0.03 - row * 0.004;
            if (p[k].y > top) p[k].y += (top - p[k].y) * 0.5;
          }
      }
    }
    const a = this.g.getAttribute('position') as THREE.BufferAttribute;
    this.mesh.parent!.updateWorldMatrix(true, false);
    const inv = this.mesh.parent!.matrixWorld.clone().invert();
    p.forEach((c, k) => {
      v.copy(c).applyMatrix4(inv);
      a.setXYZ(k, v.x, v.y, v.z);
    });
    a.needsUpdate = true;
    this.g.computeVertexNormals();
  }
}
