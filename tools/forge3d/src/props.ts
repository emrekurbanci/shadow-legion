import * as THREE from 'three';
import { SETS } from './build';
import { G, ShadowPass } from './toon';

const V = (x = 0, y = 0, z = 0): THREE.Vector3 => new THREE.Vector3(x, y, z);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
r.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene();
const shadow = new ShadowPass(1024);
G.uL.value.set(-0.42, 0.78, 0.5).normalize();
G.uR1.value.set(0.85, 0.35, -0.55).normalize();
G.uR1C.value.setRGB(1, 0.42, 0.16, THREE.LinearSRGBColorSpace);
G.uR2.value.set(-0.85, 0.2, -0.5).normalize();
G.uR2C.value.setRGB(0.3, 0.45, 1, THREE.LinearSRGBColorSpace);
const W = window as any;
W.names = Object.keys(SETS);
/** Tek parca: kirpilmis resim ve tutunma noktasi. */
W.prop = (name: string, yaw: number, ppm: number, ss = 3, line = 1): { u: string; w: number; h: number; ax: number; ay: number } => {
  const g = SETS[name]();
  g.rotation.y = yaw;
  scene.clear();
  scene.add(g);
  const R = 1.3;
  const size = Math.ceil(R * 2 * ppm);
  r.setPixelRatio(1);
  r.setSize(size * ss, size * ss, false);
  G.uRes.value.set(size * ss, size * ss);
  G.uLine.value = ss * line;
  scene.updateMatrixWorld(true);
  shadow.cam.left = shadow.cam.bottom = -R;
  shadow.cam.right = shadow.cam.top = R;
  shadow.cam.updateProjectionMatrix();
  shadow.render(r, scene, V(0, 0.4, 0));
  const c = new THREE.OrthographicCamera(-R, R, R, -R, -20, 20);
  const pitch = 0.72;
  c.position.set(0, Math.sin(pitch) * 5, Math.cos(pitch) * 5);
  c.lookAt(0, 0, 0);
  r.setClearColor(0, 0);
  r.render(scene, c);
  const o = document.createElement('canvas');
  o.width = o.height = size;
  const x = o.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(r.domElement, 0, 0, size, size);
  const d = x.getImageData(0, 0, size, size).data;
  let [x0, y0, x1, y1] = [size, size, 0, 0];
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (d[(j * size + i) * 4 + 3] > 8) {
    x0 = Math.min(x0, i);
    x1 = Math.max(x1, i);
    y0 = Math.min(y0, j);
    y1 = Math.max(y1, j);
  }
  const q = document.createElement('canvas');
  q.width = x1 - x0 + 1;
  q.height = y1 - y0 + 1;
  q.getContext('2d')!.drawImage(o, -x0, -y0);
  return { u: q.toDataURL('image/png'), w: q.width, h: q.height, ax: size / 2 - x0, ay: size / 2 - y0 };
};
W.ready = true;
