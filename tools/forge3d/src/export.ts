import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { DETAIL } from './armor';
import { cloth } from './cape';
import { Hero } from './hero';
import { Ula } from './sword';

/** Oyun ici hafif model: tek ag + tek doku. Cikti: baslik JSON + tamponlar. */
DETAIL.k = 0.26;
const A = 1024;
const atlas = document.createElement('canvas');
atlas.width = atlas.height = A;
const ax = atlas.getContext('2d', { willReadFrequently: true })!;
document.body.append(atlas);

type Rect = [number, number, number, number];
const RECT: Record<string, Rect> = {
  face: [0, 0, 384, 384],
  iris: [384, 0, 128, 64],
  white: [384, 64, 128, 64],
  high: [384, 128, 128, 64],
  line: [384, 192, 128, 32],
  lash: [384, 224, 128, 32],
  brow: [384, 256, 128, 32],
  mouth: [384, 288, 96, 96],
  body: [512, 0, 512, 512],
  tops: [512, 512, 512, 512],
  hair: [0, 384, 128, 256],
  spec: [128, 384, 128, 256],
  rune: [256, 384, 64, 512],
  dot: [324, 388, 56, 56],
  cape: [0, 640, 256, 384],
};
const put = (r: string, src: CanvasImageSource, tint?: string): void => {
  const [x, y, w, h] = RECT[r];
  ax.save();
  ax.beginPath();
  ax.rect(x, y, w, h);
  ax.clip();
  ax.drawImage(src, x, y, w, h);
  if (tint) {
    ax.globalCompositeOperation = 'source-atop';
    ax.fillStyle = tint;
    ax.fillRect(x, y, w, h);
  }
  ax.restore();
};
/** Tur: 0 dokulu kumas, 1 ten, 2 sac, 3 celik, 4 altin, 5 isikli tas, 6 goz (isiksiz), 7 rünlü namlu */
interface Part {
  mesh: THREE.Mesh;
  type: number;
  rect: string;
  rgb: [number, number, number];
}

async function run(): Promise<string> {
  const hero = await new Hero().init();
  const v = hero.vita;
  const parts: Part[] = [];
  const img = (m: any): any => m.uniforms.map.value.image;
  const collect = (root: THREE.Object3D): void =>
    root.traverse((o: any) => {
      if (!o.isMesh || o.userData.ink || !o.visible) return;
      let p: THREE.Object3D | null = o;
      while (p) {
        if (!p.visible) return;
        p = p.parent;
      }
      const m = o.material as THREE.ShaderMaterial;
      const n: string = o.userData.name ?? '';
      const c = m.uniforms.uColor.value as THREE.Vector3;
      const rgb: [number, number, number] = [c.x, c.y, c.z];
      if (m === hero.armor.steel) parts.push({ mesh: o, type: 3, rect: 'dot', rgb: [1, 1, 1] });
      else if (m === hero.armor.gold) parts.push({ mesh: o, type: 4, rect: 'dot', rgb: [1, 1, 1] });
      else if (m === hero.armor.gem) parts.push({ mesh: o, type: 5, rect: 'dot', rgb: [0.35, 0.95, 1] });
      else if (/Face_00_SKIN/.test(n)) (put('face', img(m)), parts.push({ mesh: o, type: 1, rect: 'face', rgb }));
      else if (/EyeWhite/.test(n)) (put('white', img(m)), parts.push({ mesh: o, type: 6, rect: 'white', rgb }));
      else if (/Iris/.test(n)) (put('iris', img(m)), parts.push({ mesh: o, type: 6, rect: 'iris', rgb }));
      else if (/Highlight/.test(n)) (put('high', img(m)), parts.push({ mesh: o, type: 6, rect: 'high', rgb }));
      else if (/Eyeline/.test(n)) (put('line', img(m), '#2c2a4c'), parts.push({ mesh: o, type: 6, rect: 'line', rgb: [1, 1, 1] }));
      else if (/Eyelash/.test(n)) (put('lash', img(m), '#2c2a4c'), parts.push({ mesh: o, type: 6, rect: 'lash', rgb: [1, 1, 1] }));
      else if (/Brow/.test(n)) (put('brow', img(m), '#8f97c4'), parts.push({ mesh: o, type: 6, rect: 'brow', rgb: [1, 1, 1] }));
      else if (/Mouth/.test(n)) (put('mouth', img(m)), parts.push({ mesh: o, type: 1, rect: 'mouth', rgb }));
      else if (/Body_00_SKIN/.test(n)) (put('body', img(m)), parts.push({ mesh: o, type: 0, rect: 'body', rgb }));
      else if (/HAIR|Hair/.test(n)) {
        put('hair', img(m));
        put('spec', m.uniforms.uSpec.value.image);
        parts.push({ mesh: o, type: 2, rect: 'hair', rgb: [1, 1, 1] });
      } else if (/Shoes/.test(n)) parts.push({ mesh: o, type: 3, rect: 'dot', rgb: [0.9, 0.92, 1] });
      else (put('tops', img(m)), parts.push({ mesh: o, type: 0, rect: 'tops', rgb }));
    });
  collect(v.scene);
  collect(hero.shino.scene);
  put('cape', cloth().image as CanvasImageSource);
  ax.fillStyle = '#fff';
  ax.fillRect(...RECT.dot);
  // Govde dokusunda ten renkli yerler kumasa doner
  {
    const [x, y, w, h] = RECT.body;
    const d = ax.getImageData(x, y, w, h);
    const ss = (a: number, b: number, q: number): number => {
      const k = Math.max(0, Math.min(1, (q - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    for (let i = 0; i < d.data.length; i += 4) {
      const [r, g, b] = [d.data[i] / 255, d.data[i + 1] / 255, d.data[i + 2] / 255];
      const k = ss(0.1, 0.22, r - b) * ss(0.62, 0.75, r);
      const q = 0.72 + 0.5 * g;
      [0.17, 0.2, 0.36].forEach((c, j) => (d.data[i + j] = 255 * ([r, g, b][j] * (1 - k) + c * q * k)));
      d.data[i + 3] = 255;
    }
    ax.putImageData(d, x, y);
  }

  // Parmaklar bukulu, geri kalan dinlenme pozunda
  for (const u of [hero.vita, hero.shino])
    for (const [side, s, c] of [['left', -1, 0.55], ['right', 1, 1]] as const) {
      for (const f of ['Index', 'Middle', 'Ring', 'Little'])
        for (const [j, z] of [['Proximal', 1.35], ['Intermediate', 1.5], ['Distal', 0.9]] as const) {
          const b = u.humanoid.getNormalizedBoneNode((side + f + j) as any);
          b?.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -s * z * c);
        }
      u.humanoid.getNormalizedBoneNode((side + 'ThumbProximal') as any)?.rotation.set(0.35 * c, s * 0.55 * c, -s * 0.5 * c);
      u.humanoid.getNormalizedBoneNode((side + 'ThumbDistal') as any)?.rotation.set(0, s * 0.9 * c, 0);
    }
  for (const u of [hero.vita, hero.shino]) {
    u.humanoid.update();
    u.scene.updateMatrixWorld(true);
  }

  // Kemikler: govde + uzun sac zincirleri
  const MAIN = ['C_Hips', 'C_Spine', 'C_Chest', 'C_UpperChest', 'C_Neck', 'C_Head', 'L_Shoulder', 'L_UpperArm', 'L_LowerArm', 'L_Hand', 'R_Shoulder', 'R_UpperArm', 'R_LowerArm', 'R_Hand', 'L_UpperLeg', 'L_LowerLeg', 'L_Foot', 'L_ToeBase', 'R_UpperLeg', 'R_LowerLeg', 'R_Foot', 'R_ToeBase'].map((n) => 'J_Bip_' + n);
  interface B {
    n: string;
    p: number;
    r: number[];
  }
  const bones: B[] = [];
  const idx = new Map<string, number>();
  const rest = (o: THREE.Object3D, base: THREE.Object3D, dy: number): number[] => {
    const q = base.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
    return [q.x, q.y + dy, q.z];
  };
  for (const n of MAIN) {
    const o = v.scene.getObjectByName(n)!;
    idx.set(n, bones.length);
    bones.push({ n, p: o.parent && idx.has(o.parent.name) ? idx.get(o.parent.name)! : -1, r: rest(o, v.scene, 0) });
  }
  const hs = hero.shino.scene;
  const head = hs.getObjectByName('J_Bip_C_Head')!;
  const chains: number[][] = [];
  for (const c of head.children) {
    if (!/^HairJoint/.test(c.name)) continue;
    const l: THREE.Object3D[] = [];
    let o: THREE.Object3D | undefined = c;
    while (o) {
      l.push(o);
      o = o.children.find((q) => /HairJoint|_end/.test(q.name) || (q as any).isBone);
    }
    if (l.length < 4) continue;
    const ids: number[] = [];
    l.forEach((q, i) => {
      idx.set(q.name, bones.length);
      ids.push(bones.length);
      bones.push({ n: 'H' + bones.length, p: i ? ids[i - 1] : idx.get('J_Bip_C_Head')!, r: rest(q, hs, 0.0487) });
    });
    chains.push(ids);
  }
  const mapBone = (o: THREE.Object3D): number => {
    let q: THREE.Object3D | null = o;
    if (/Skirt/.test(o.name)) return idx.get('J_Bip_C_Hips')!;
    if (/Bust/.test(o.name)) return idx.get('J_Bip_C_UpperChest')!;
    while (q) {
      if (idx.has(q.name)) return idx.get(q.name)!;
      q = q.parent;
    }
    return 0;
  };

  // Kilic: sag elde
  const ula = new Ula();
  const hand = bones[idx.get('J_Bip_R_Hand')!].r;
  const sw: Part[] = [];
  let k = 0;
  for (const c of ula.root.children as THREE.Mesh[]) {
    if (c.userData.ink) continue;
    const m = c.material as THREE.ShaderMaterial;
    const type = c.material === ula.blade ? 7 : m.uniforms.uM3.value.x > 1 && m.uniforms.uM3.value.z < 1 ? 4 : m.uniforms.uEmi.value.length() > 0.3 ? 5 : 0;
    const u = m.uniforms.uColor.value as THREE.Vector3;
    sw.push({ mesh: c, type, rect: type === 7 ? 'rune' : 'dot', rgb: [u.x, u.y, u.z] });
    k++;
  }
  put('rune', (ula.blade.uniforms.uEmiMap.value as THREE.Texture).image as CanvasImageSource);

  // Tek ag
  const P: number[] = [];
  const N: number[] = [];
  const U: number[] = [];
  const J: number[] = [];
  const W: number[] = [];
  const C: number[] = [];
  const I: number[] = [];
  const tri: Record<string, [number, number]> = {};
  const tmp = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  await MeshoptSimplifier.ready;
  const push = (part: Part, hand0: number[] | null): void => {
    const g = part.mesh.geometry;
    const sk = part.mesh as THREE.SkinnedMesh;
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const keep = g.getAttribute('aKeep');
    const src = g.index ? Array.from(g.index.array as ArrayLike<number>) : Array.from({ length: p.count }, (_, i) => i);
    const isBody = part.rect === 'body';
    const isTops = part.rect === 'tops';
    const [rx, ry, rw, rh] = RECT[part.rect];
    const inShino = !hand0 && isUnder(part.mesh, hero.shino.scene);
    const map = new Map<number, number>();
    const pos: number[] = [];
    const base = P.length / 3;
    const loc: number[] = [];
    const add = (i: number): number => {
      let q = map.get(i);
      if (q !== undefined) return q;
      q = map.size;
      map.set(i, q);
      tmp.fromBufferAttribute(p as THREE.BufferAttribute, i);
      nrm.fromBufferAttribute(n as THREE.BufferAttribute, i);
      const w4 = [0, 0, 0, 0];
      const j4 = [0, 0, 0, 0];
      let type = part.type;
      const rgb = [...part.rgb];
      if (isBody && keep.getX(i) > 0.5) {
        type = 1;
        rgb[0] = 1;
        rgb[1] = 0.86;
        rgb[2] = 0.78;
      }
      if (hand0) {
        tmp.add(new THREE.Vector3(hand0[0] + 0.078, hand0[1] - 0.03, hand0[2]));
        j4[0] = idx.get('J_Bip_R_Hand')!;
        w4[0] = 1;
      } else {
        const acc = new Map<number, number>();
        const si = g.getAttribute('skinIndex');
        const swt = g.getAttribute('skinWeight');
        for (let c = 0; c < 4; c++) {
          const w = swt.getComponent(i, c);
          if (w <= 0) continue;
          const b = mapBone(sk.skeleton.bones[si.getComponent(i, c)]);
          acc.set(b, (acc.get(b) ?? 0) + w);
        }
        const r = tmp.clone();
        sk.applyBoneTransform(i, r);
        // Parmak bukumu disinda kimlik donusumu: dinlenme pozu korunur
        tmp.copy(r);
        if (inShino) tmp.y += 0.0487;
        const l = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = l.reduce((a, x) => a + x[1], 0) || 1;
        l.forEach(([b, w], c) => {
          j4[c] = b;
          w4[c] = w / sum;
        });
      }
      pos.push(tmp.x, tmp.y, tmp.z);
      P.push(tmp.x, tmp.y, tmp.z);
      N.push(nrm.x, nrm.y, nrm.z);
      const fy = part.type === 7 || (part.mesh.material as any).uniforms.map.value.flipY;
      const dot = part.rect === 'dot';
      const u0 = dot ? 0.5 : Math.max(0.004, Math.min(0.996, uv.getX(i)));
      const v0 = dot ? 0.5 : Math.max(0.004, Math.min(0.996, fy ? 1 - uv.getY(i) : uv.getY(i)));
      U.push((rx + u0 * rw) / A, (ry + v0 * rh) / A);
      J.push(...j4);
      W.push(...w4);
      C.push(rgb[0], rgb[1], rgb[2], type);
      return q;
    };
    for (let i = 0; i < src.length; i += 3) {
      const T = [src[i], src[i + 1], src[i + 2]];
      if (T.some((q) => keep.getX(q) < -0.5)) continue;
      if (isBody || isTops) {
        const cx = T.reduce((a, q) => a + p.getX(q), 0) / 3;
        const cy = T.reduce((a, q) => a + p.getY(q), 0) / 3;
        const cz = T.reduce((a, q) => a + p.getZ(q), 0) / 3;
        const x = Math.abs(cx);
        // Zirhin altinda gorunmeyen yuzler
        if (isBody && x < 0.15 && cy > 1.12 && cy < 1.35) continue;
        if (isBody && x > 0.375 && x < 0.5 && cy > 1.25) continue;
        if (isBody && x > 0.13 && x < 0.2 && cy > 1.25) continue;
        if (isBody && cy < 0.5 && cy > 0.2) continue;
        if (isBody && cy < 0.14) continue;
        if (isBody && cy > 1.45) continue;
        void cz;
      }
      loc.push(add(T[0]), add(T[1]), add(T[2]));
    }
    if (!loc.length) return;
    let out = loc;
    const ratio = part.type === 2 ? 0.2 : part.type === 3 ? 0.5 : part.type === 4 ? 1 : part.type === 0 ? 0.42 : part.type === 1 ? 0.6 : 1;
    if (ratio < 1 && loc.length > 240) {
      const [r] = MeshoptSimplifier.simplify(new Uint32Array(loc), new Float32Array(pos), 3, Math.floor((loc.length * ratio) / 3) * 3, 0.02);
      out = Array.from(r);
    }
    for (const q of out) I.push(base + q);
    const t = (tri[part.type] ??= [0, 0]);
    t[0] += loc.length / 3;
    t[1] += out.length / 3;
  };
  const isUnder = (o: THREE.Object3D, r: THREE.Object3D): boolean => {
    let q: THREE.Object3D | null = o;
    while (q) {
      if (q === r) return true;
      q = q.parent;
    }
    return false;
  };
  for (const q of parts) push(q, null);
  for (const q of sw) push(q, hand);
  // Kullanilmayan noktalari at
  const re = new Map<number, number>();
  const order: number[] = [];
  const I2 = I.map((q) => {
    let r = re.get(q);
    if (r === undefined) {
      r = order.length;
      re.set(q, r);
      order.push(q);
    }
    return r;
  });
  const n = order.length;
  const stride = 28;
  const buf = new ArrayBuffer(n * stride);
  const dv = new DataView(buf);
  let S = 0;
  for (const x of P) S = Math.max(S, Math.abs(x));
  order.forEach((q, i) => {
    const o = i * stride;
    for (let c = 0; c < 3; c++) dv.setInt16(o + c * 2, Math.round((P[q * 3 + c] / S) * 32767), true);
    dv.setInt16(o + 6, 0, true);
    for (let c = 0; c < 3; c++) dv.setInt8(o + 8 + c, Math.round(Math.max(-1, Math.min(1, N[q * 3 + c])) * 127));
    dv.setUint16(o + 12, Math.round(U[q * 2] * 65535), true);
    dv.setUint16(o + 14, Math.round(U[q * 2 + 1] * 65535), true);
    for (let c = 0; c < 4; c++) dv.setUint8(o + 16 + c, J[q * 4 + c]);
    let sum = 0;
    const w = [0, 1, 2, 3].map((c) => Math.round(W[q * 4 + c] * 255));
    sum = w[0] + w[1] + w[2] + w[3];
    w[0] += 255 - sum;
    w.forEach((x, c) => dv.setUint8(o + 20 + c, x));
    for (let c = 0; c < 3; c++) dv.setUint8(o + 24 + c, Math.round(Math.min(1, C[q * 4 + c]) * 255));
    dv.setUint8(o + 27, C[q * 4 + 3]);
  });
  const ib = new Uint16Array(I2);
  const r3 = (x: number): number => Math.round(x * 1e4) / 1e4;
  const head2 = JSON.stringify({ n, i: ib.length, s: S, bones: bones.map((b) => [b.n, b.p, ...b.r.map(r3)]), chains });
  const hb = new TextEncoder().encode(head2.padEnd(Math.ceil(head2.length / 4) * 4, ' '));
  const all = new Uint8Array(4 + hb.length + buf.byteLength + ib.byteLength);
  new DataView(all.buffer).setUint32(0, hb.length, true);
  all.set(hb, 4);
  all.set(new Uint8Array(buf), 4 + hb.length);
  all.set(new Uint8Array(ib.buffer), 4 + hb.length + buf.byteLength);
  let s = '';
  for (let i = 0; i < all.length; i += 8192) s += String.fromCharCode(...all.subarray(i, i + 8192));
  (window as any).info = { verts: n, tris: ib.length / 3, bones: bones.length, chains: chains.map((c) => c.length), tri, bytes: all.length };
  return btoa(s);
}
void run().then((b) => {
  (window as any).bin = b;
  (window as any).tex = atlas.toDataURL('image/webp', 0.86);
  (window as any).ready = true;
});
