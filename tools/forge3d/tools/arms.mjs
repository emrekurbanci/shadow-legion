// hero.bin: kılıcın üçgenlerini dizinin sonuna alır ve başlığa başladığı yeri (`w`) yazar; oyunda başka silah takılabilir.
// node tools/forge3d/tools/arms.mjs arena/src/assets/hero.bin
import fs from 'node:fs';
const file = process.argv[2];
const b = fs.readFileSync(file);
const STRIDE = 28;
const HAND = 13; // J_Bip_R_Hand
const hl = b.readUInt32LE(0);
const head = JSON.parse(b.subarray(4, 4 + hl).toString());
const v0 = 4 + hl;
const i0 = v0 + head.n * STRIDE;
const idx = Array.from({ length: head.i }, (_, k) => b.readUInt16LE(i0 + k * 2));
const pos = (i) => [0, 2, 4].map((k) => b.readInt16LE(v0 + i * STRIDE + k));
const held = (i) => b[v0 + i * STRIDE + 16] === HAND && b[v0 + i * STRIDE + 20] === 255;
const kind = (i) => b[v0 + i * STRIDE + 27];

// Aynı yerdeki köşeler kaynaklanır, sonra birleşik parçalar
const up = Int32Array.from({ length: head.n }, (_, i) => i);
const root = (i) => {
  while (up[i] !== i) i = up[i] = up[up[i]];
  return i;
};
const join = (a, c) => void (up[root(a)] = root(c));
const seen = new Map();
for (let i = 0; i < head.n; i++) {
  if (!held(i)) continue;
  const k = pos(i).join();
  if (seen.has(k)) join(i, seen.get(k));
  else seen.set(k, i);
}
const tris = [];
for (let t = 0; t < head.i; t += 3) tris.push([idx[t], idx[t + 1], idx[t + 2]]);
const inHand = tris.filter((t) => t.every(held));
for (const [a, c, d] of inHand) {
  join(a, c);
  join(c, d);
}
/** Kılıç: altın, taş ve namlu; bir de iki yumruğu da aşan kabza sargısı */
const part = new Map();
for (const t of inHand) {
  const r = root(t[0]);
  const p = part.get(r) ?? { steel: false, z: -9 };
  for (const i of t) {
    if ([4, 5, 7].includes(kind(i))) p.steel = true;
    p.z = Math.max(p.z, (pos(i)[2] / 32767) * head.s);
  }
  part.set(r, p);
}
const sword = new Set(
  inHand.filter((t) => {
    const p = part.get(root(t[0]));
    return p.steel || p.z > 0.06;
  }),
);
const out = [...tris.filter((t) => !sword.has(t)), ...sword].flat();
head.w = head.i - sword.size * 3;
const h2 = Buffer.from(JSON.stringify(head));
const len = Buffer.alloc(4);
len.writeUInt32LE(h2.length);
const ix = Buffer.alloc(out.length * 2);
out.forEach((v, k) => ix.writeUInt16LE(v, k * 2));
fs.writeFileSync(file, Buffer.concat([len, h2, b.subarray(v0, i0), ix]));
console.log(`gövde ${head.w / 3} üçgen, kılıç ${sword.size}`);
