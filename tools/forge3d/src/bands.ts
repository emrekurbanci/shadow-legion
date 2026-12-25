import * as THREE from 'three';
import { BOSSES } from './boss';
import { BEASTS } from './beasts';
import { KINDS2 } from './horde2';
import { Actor } from './core';
import { idle } from './moves';
import { pose } from './rig';
import { G, ShadowPass } from './toon';

/** Kesme bantlari: sovalyenin gozleri (2 kare) ve uc boss'un yakin plani. */
const W0 = 1140;
const H0 = 375;
const SS = 2;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
r.setPixelRatio(1);
r.setSize(W0 * SS, H0 * SS, false);
document.body.append(r.domElement);
const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const shadow = new ShadowPass(2048);
const light = (l: number[], lc: number[], amb: number[], r1: number[], c1: number[], r2: number[], c2: number[]): void => {
  G.uL.value.set(l[0], l[1], l[2]).normalize();
  G.uLC.value.setRGB(lc[0], lc[1], lc[2], THREE.LinearSRGBColorSpace);
  G.uAmb.value.setRGB(amb[0], amb[1], amb[2], THREE.LinearSRGBColorSpace);
  G.uR1.value.set(r1[0], r1[1], r1[2]).normalize();
  G.uR1C.value.setRGB(c1[0], c1[1], c1[2], THREE.LinearSRGBColorSpace);
  G.uR2.value.set(r2[0], r2[1], r2[2]).normalize();
  G.uR2C.value.setRGB(c2[0], c2[1], c2[2], THREE.LinearSRGBColorSpace);
};
const shoot = (scene: THREE.Scene, at: THREE.Vector3, from: THREE.Vector3, fov: number, roll: number, box: number, line = 1.5): string => {
  const c = new THREE.PerspectiveCamera(fov, W0 / H0, 0.02, 50);
  c.position.copy(from);
  c.up.set(Math.sin(roll), Math.cos(roll), 0);
  c.lookAt(at);
  c.updateMatrixWorld(true);
  G.uRes.value.set(W0 * SS, H0 * SS);
  G.uLine.value = SS * line;
  scene.updateMatrixWorld(true);
  shadow.cam.left = shadow.cam.bottom = -box;
  shadow.cam.right = shadow.cam.top = box;
  shadow.cam.updateProjectionMatrix();
  shadow.render(r, scene, at);
  r.setClearColor(0, 0);
  r.render(scene, c);
  const o = document.createElement('canvas');
  o.width = W0;
  o.height = H0;
  const x = o.getContext('2d')!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(r.domElement, 0, 0, W0, H0);
  return o.toDataURL('image/png');
};
const Wn = window as any;
/** `mask`: sacin kirmizi, irisin yesil, gerisinin siyah oldugu boya maskesi (kiyafetler oyunda bununla renklenir). */
Wn.eyes = async (k: number, dark = false, mask = false): Promise<string> => {
  const scene = new THREE.Scene();
  const a = new Actor();
  await a.init(scene);
  if (k === 0) light([-0.2, 0.9, -0.1], [0.62, 0.7, 1.0], [0.5, 0.56, 0.9], [0.9, 0.2, -0.4], [0.3, 0.8, 1.2], [-0.9, 0.2, -0.4], [0.2, 0.5, 0.9]);
  else light([0.55, 0.35, 0.75], [0.98, 1.0, 1.06], [0.78, 0.86, 1.02], [0.9, 0.1, -0.35], [0.5, 1.1, 1.4], [-0.9, 0.2, -0.35], [0.3, 0.9, 1.3]);
  a.hero.wind(V(-1, 0.15, 0.1), 0.8);
  a.cape.wind.set(-6, 1, -1);
  const p = pose({ ...idle(1), head: [0.05, 0.03, 0] });
  for (let i = 0; i < 80; i++) a.advance(1 / 60, p, V(), -0.12);
  a.face({ blink: k ? 0 : 0.62, angry: 0.95 });
  a.hero.vita.expressionManager?.update();
  for (let i = 0; i < 2; i++) a.advance(1 / 60, p, V(), -0.12);
  a.face({ blink: k ? 0 : 0.62, angry: 0.95 });
  a.hero.vita.update(1 / 600);
  scene.traverse((o: any) => {
    const m = o.material;
    if (m?.uniforms?.uEmi && /Iris/.test(o.name + (m.name ?? ''))) m.uniforms.uEmi.value.setRGB(0.3, 0.6, 0.7);
  });
  if (dark) {
    // Ayna Sovalye: ayni yuz, gece renkleri
    light([-0.35, 0.75, 0.6], [0.95, 0.8, 0.95], [0.6, 0.46, 0.76], [0.9, 0.2, -0.4], [1.5, 0.2, 0.5], [-0.9, 0.2, -0.4], [0.8, 0.25, 1.4]);
    scene.traverse((o: any) => {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const u = m?.uniforms;
        if (!u?.uColor) continue;
        const n = `${o.name}|${m.name ?? ''}`;
        const set = (r: number, g: number, b: number): void => void u.uColor.value.set(r, g, b);
        if (/Iris|EyeHighlight|Eye_/i.test(n)) {
          set(1.3, 0.28, 0.75);
          u.uEmi?.value.set?.(0.55, 0.02, 0.22);
        } else if (/HAIR/i.test(n)) {
          set(0.62, 0.05, 0.17);
          u.uTip?.value.set?.(1.0, 0.45, 0.55);
        } else if (/Skin|Face|Body/i.test(n)) u.uColor.value.multiply(V(0.86, 0.78, 0.98));
        else set(0.35, 0.22, 0.5);
      }
    });
  }
  if (mask)
    scene.traverse((o: any) => {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m?.uniforms) continue;
        const n = `${o.name}|${m.name ?? ''}`;
        const c = /Iris/i.test(n) ? V(0, 1, 0) : /HAIR/i.test(n) ? V(1, 0, 0) : V(0, 0, 0);
        m.uniforms.uSil = { value: 1 };
        m.uniforms.uSilC = { value: c };
      }
    });
  if (mask) {
    G.uR1C.value.setRGB(0, 0, 0);
    G.uR2C.value.setRGB(0, 0, 0);
  }
  const h = a.at('head', 0, 0.066, -0.1);
  return shoot(scene, h, h.clone().add(V(-0.03, 0.0, 0.62)), k ? 9.4 : 10.4, 0.0, 0.3, 1.7);
};
Wn.boss = async (id: string): Promise<string> => {
  const k = BOSSES.find((q) => q.id === id)!;
  const f = await k.make();
  const scene = new THREE.Scene();
  scene.add(f.root);
  light([-0.35, 0.75, 0.5], [0.95, 0.86, 0.9], [0.66, 0.52, 0.72], [0.9, 0.3, -0.5], [1.5, 0.45, 0.14], [-0.9, 0.2, -0.45], [1.1, 0.16, 0.3]);
  const p = { ...k.run(0.1), head: [0.1, 0, 0] };
  f.pose(p, 0.1, 0, 0, id === 'terror' ? 0.12 : -0.18);
  if ('settle' in f) (f as any).settle();
  // Kralin gozleri tutusmus
  f.root.traverse((o: any) => {
    const u = o.material?.uniforms;
    if (id === 'king' && u?.uEmi && u.uEmi.value.x > 0.7 && u.uEmi.value.z > 0.05 && u.uCut?.value > 0.3) u.uEmi.value.set(1.5, 0.6, 0.2);
  });
  scene.updateMatrixWorld(true);
  const h = f.raw('C_Head').localToWorld(V(0, id === 'king' ? 0.07 : 0.085, -0.1));
  const d = id === 'king' ? 13 : id === 'terror' ? 17.5 : 17;
  return shoot(scene, h, h.clone().add(V(0.12, id === 'king' ? -0.03 : -0.08, 1.15)), d, id === 'terror' ? 0.05 : -0.05, 0.6, 1.7);
};
/** Yeni boss'lar: bakilan yer, kameranin yeri (metre), gorus acisi, yatiklik, govdenin donusu, hareket. */
Wn.near = async (id: string, at: number[], off: number[], fov: number, roll: number, yaw: number, anim: string, u: number, look: number[][]): Promise<string> => {
  const k = [...(BEASTS as any[]), ...KINDS2].find((q: any) => q.id === id) as any;
  const f = await k.make();
  const scene = new THREE.Scene();
  scene.add(f.root);
  light(look[0], look[1], look[2], look[3], look[4], look[5], look[6]);
  const P = k.clips ? { a: anim, u } : { ...k[anim](u), head: [0.1, 0, 0] };
  f.pose(P, 0.1, 0, 0, yaw);
  if (!k.clips && 'settle' in f) f.settle();
  const a = V(at[0], at[1], at[2]);
  return shoot(scene, a, a.clone().add(V(off[0], off[1], off[2])), fov, roll, 0.9, 1.7);
};
Wn.ready = true;
