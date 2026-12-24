import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';
import { forge, type Smith } from './armor';
import { outline, toon } from './toon';

async function load(f: string): Promise<{ vrm: VRM; gltf: any }> {
  const l = new GLTFLoader();
  l.register((p) => new VRMLoaderPlugin(p));
  const g = await l.loadAsync('/models/' + f);
  const vrm = g.userData.vrm as VRM;
  VRMUtils.rotateVRM0(vrm);
  return { vrm, gltf: g };
}

/** VRM'nin ozgun dokusu: malzeme adina gore. */
const texOf = (m: any): THREE.Texture | null => m?.map ?? m?.uniforms?.map?.value ?? null;
const fix = (t: THREE.Texture | null): THREE.Texture | null => {
  if (t) t.colorSpace = THREE.NoColorSpace;
  return t;
};

/** Yuz ve sac golgesi temiz olsun: normaller kureye yaklastirilir. */
function roundNormals(g: THREE.BufferGeometry, c: THREE.Vector3, k: number, sq = new THREE.Vector3(1, 1, 1)): void {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p as THREE.BufferAttribute, i).sub(c).multiply(sq).normalize();
    q.fromBufferAttribute(n, i).lerp(v, k).normalize();
    n.setXYZ(i, q.x, q.y, q.z);
  }
  n.needsUpdate = true;
}

export const METAL: [number, number, number][] = [
  [0.27, 0.32, 0.54],
  [0.5, 0.57, 0.81],
  [0.78, 0.84, 0.97],
  [1.02, 1.05, 1.12],
];
export const GOLD: [number, number, number][] = [
  [0.36, 0.17, 0.08],
  [0.74, 0.45, 0.14],
  [1, 0.78, 0.36],
  [1.2, 1.1, 0.78],
];

export class Hero {
  readonly root = new THREE.Group();
  vita!: VRM;
  shino!: VRM;
  armor!: Smith;

  async init(): Promise<this> {
    const [a, b] = await Promise.all([load('Vita.vrm'), load('Sendagaya_Shino.vrm')]);
    this.vita = a.vrm;
    this.shino = b.vrm;
    this.root.add(this.vita.scene, this.shino.scene);
    this.shino.scene.position.y = 0.0487;
    // Yuzun lekesiz teni Shino'dan
    let clean: THREE.Texture | null = null;
    let spec: THREE.Texture | null = null;
    this.shino.scene.traverse((o: any) => {
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (/Face_00_SKIN/.test(m.name)) clean = fix(texOf(m));
      if (/Hair_00_HAIR_01/.test(m.name)) spec = m.emissiveMap ?? m.uniforms?.emissiveMap?.value ?? null;
    });
    fix(spec);
    this.dress(this.vita, clean, spec!, false);
    this.dress(this.shino, clean, spec!, true);
    this.armor = forge(this.parts, this.body.parent!);
    return this;
  }

  body!: THREE.SkinnedMesh;
  parts: THREE.SkinnedMesh[] = [];

  private dress(v: VRM, face: THREE.Texture | null, spec: THREE.Texture, hairOnly: boolean): void {
    const list: any[] = [];
    v.scene.traverse((o: any) => o.isMesh && list.push(o));
    for (const o of list) {
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const name: string = m.name;
      o.userData.name = name;
      if (/Outline/i.test(name)) {
        o.visible = false;
        continue;
      }
      const map = fix(texOf(m));
      const g: THREE.BufferGeometry = o.geometry;
      if (!g.getAttribute('aKeep')) g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
      o.frustumCulled = false;
      const hair = /HAIR/.test(name);
      if (hairOnly !== hair && hairOnly) {
        o.visible = false;
        continue;
      }
      const headY = hairOnly ? 1.417 : 1.466;
      if (hair) {
        // Vita'nin kulak bicimli tokalari ve arka sac kepi yok; onden yalniz percem kalir
        g.computeBoundingBox();
        const bb = g.boundingBox!;
        if (/HAIR_0[23]/.test(name) || (!hairOnly && /HairBack/.test(name))) {
          o.visible = false;
          continue;
        }
        const mz = this.primCenter(o);
        o.userData.c = mz;
        if (hairOnly && !/HairBack/.test(name) && mz.z < -0.045 && mz.y > headY + 0.03) {
          o.visible = false; // Shino'nun duz percemi
          continue;
        }
        if (!hairOnly && mz.z > 0.02 && mz.y < headY + 0.09) {
          o.visible = false; // Vita'nin kisa ensesi
          continue;
        }
        void bb;
        o.material = toon({
          map,
          color: 0xffffff,
          s1: [0.67, 0.73, 0.95],
          s2: [0.45, 0.49, 0.8],
          t1: 0.6,
          t2: 0.34,
          soft: 0.03,
          rim: 0.75,
          cut: 0.5,
          side: THREE.DoubleSide,
          hair: { spec, color: [0.22, 0.24, 0.26] },
          ink: [0.2, 0.22, 0.42],
          line: 1.5,
        });
        outline(o);
        continue;
      }
      if (/Face_00_SKIN/.test(name)) {
        roundNormals(g, new THREE.Vector3(0, headY + 0.055, 0.0), 0.82, new THREE.Vector3(1, 0.75, 1));
        o.material = toon({ map: face ?? map, s1: [0.95, 0.74, 0.74], s2: [0.8, 0.56, 0.64], t1: 0.5, t2: 0.2, soft: 0.012, rim: 0.45, ink: [0.42, 0.18, 0.2], line: 1.3 });
        outline(o);
      } else if (/EyeWhite/.test(name)) o.material = toon({ map, color: 0xf2f4ff, s1: [0.78, 0.8, 0.95], s2: [0.7, 0.72, 0.9], t1: -1, t2: -2, rim: 0 });
      else if (/Iris/.test(name)) o.material = toon({ map: cyanEyes(map!), t1: -1, t2: -2, rim: 0, recv: 0, cut: 0.4, emi: [0, 0, 0] });
      else if (/Highlight/.test(name)) {
        o.material = toon({ map, t1: -1, t2: -2, rim: 0, recv: 0, blend: true, emi: [0.2, 0.2, 0.2] });
        o.renderOrder = 6;
      } else if (/Eyeline|Eyelash|Brow/.test(name)) {
        o.material = toon({ map, color: /Brow/.test(name) ? 0x9fa6cc : 0x2c2a4c, t1: -1, t2: -2, rim: 0, recv: 0, blend: true });
        o.renderOrder = /Eyelash/.test(name) ? 5 : 4;
      } else if (/EyeExtra/.test(name)) o.visible = false;
      else if (/Mouth/.test(name)) o.material = toon({ map, s1: [0.9, 0.72, 0.74], t1: 0.3, rim: 0 });
      else if (/Body_00_SKIN/.test(name)) {
        this.parts.push(o);
        this.body = o;
        const p = g.getAttribute('position');
        const k = g.getAttribute('aKeep') as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) k.setX(i, p.getY(i) > 1.375 && Math.abs(p.getX(i)) < 0.09 ? 1 : 0);
        o.material = toon({ map, suit: [0.17, 0.2, 0.36], s1: [0.66, 0.62, 0.84], s2: [0.42, 0.38, 0.64], cut: 0.5, rim: 0.7, line: 1.5 });
        outline(o);
      } else if (/Shoes/.test(name)) {
        o.material = toon({ map: this.grey(map!), metal: METAL, rim: 0.7, side: THREE.DoubleSide, line: 1.5 });
        outline(o);
      } else {
        // Zirhin altinda kalan kumas gizlenir: yalniz bel seritleri, etek uclari ve bilek halkalari kalir
        const p = g.getAttribute('position');
        const k = g.getAttribute('aKeep') as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          const x = Math.abs(p.getX(i));
          k.setX(i, p.getY(i) > 1.075 && x < 0.44 ? -1 : 0);
        }
        o.material = toon({ map, s1: [0.68, 0.66, 0.88], s2: [0.45, 0.42, 0.7], cut: 0.5, rim: 0.7, side: THREE.DoubleSide, line: 1.4 });
        outline(o);
      }
    }
  }

  /** Ayakkabi: koyu kumas yerine celik; parlak seritler kalir. */
  private grey(t: THREE.Texture): THREE.Texture {
    const im = t.image as HTMLImageElement;
    const c = document.createElement('canvas');
    c.width = im.width;
    c.height = im.height;
    const x = c.getContext('2d')!;
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const [r, g, b] = [d.data[i], d.data[i + 1], d.data[i + 2]];
      const l = (r + g + b) / 3;
      if (g < 150) {
        const v = 150 + l * 0.7;
        d.data[i] = v;
        d.data[i + 1] = v;
        d.data[i + 2] = v;
      }
    }
    x.putImageData(d, 0, 0);
    const o = new THREE.CanvasTexture(c);
    o.flipY = t.flipY;
    o.wrapS = t.wrapS;
    o.wrapT = t.wrapT;
    o.colorSpace = THREE.NoColorSpace;
    return o;
  }

  /** Primitifin gercekten kullandigi noktalarin ortasi. */
  private primCenter(o: any): THREE.Vector3 {
    const g = o.geometry as THREE.BufferGeometry;
    const ix = g.index!;
    const p = g.getAttribute('position');
    const c = new THREE.Vector3();
    for (let i = 0; i < ix.count; i++) {
      const k = ix.getX(i);
      c.x += p.getX(k);
      c.y += p.getY(k);
      c.z += p.getZ(k);
    }
    return c.multiplyScalar(1 / ix.count);
  }

  bone(n: VRMHumanBoneName): THREE.Object3D[] {
    return [this.vita, this.shino].map((v) => v.humanoid.getNormalizedBoneNode(n)!).filter(Boolean);
  }
  rot(n: VRMHumanBoneName, x: number, y: number, z: number): void {
    for (const b of this.bone(n)) b.rotation.set(x, y, z);
  }
  /** Sac ruzgari (dunya yonu, siddet). */
  wind(d: THREE.Vector3, p: number, front = 0.16): void {
    for (const [v, k] of [[this.vita, front], [this.shino, 1]] as const)
      for (const j of v.springBoneManager?.joints ?? []) {
        j.settings.gravityDir.copy(d).normalize();
        j.settings.gravityPower = p * k;
      }
  }
  update(dt: number): void {
    this.vita.update(dt);
    this.shino.update(dt);
  }
}

/** Iki goz de neon camgobegi. */
function cyanEyes(t: THREE.Texture): THREE.Texture {
  const im = t.image as HTMLImageElement;
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const x = c.getContext('2d')!;
  // Sag yari (mavi goz) sola aynalanir
  const w = im.width / 2;
  x.drawImage(im, w, 0, w, im.height, w, 0, w, im.height);
  x.save();
  x.translate(w, 0);
  x.scale(-1, 1);
  x.drawImage(im, w, 0, w, im.height, 0, 0, w, im.height);
  x.restore();
  const r = new THREE.CanvasTexture(c);
  r.flipY = t.flipY;
  r.wrapS = t.wrapS;
  r.wrapT = t.wrapT;
  r.colorSpace = THREE.NoColorSpace;
  return r;
}
