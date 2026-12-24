import type Phaser from 'phaser';
import TABLE from '../assets/lands/props.json';
import type { BiomeId } from '../lands';
import { HOME, SCALE } from './atlas';
import { picture } from './pictures';

/** Diyarların zemini ve eşyaları (kod: tools/forge3d). Yalnız içinde bulunulan diyar bellekte durur. */
type Sheet = Record<string, number[]>;
const SHEETS = TABLE.sheets as unknown as Record<string, Sheet>;
export const floorOf = (id: BiomeId): string => `${id}_floor`;
const sheetOf = (id: string): string => (id === 'common' ? 'common' : `${id}_land`);

/** Karoların dünyadaki boyu: resim kenarları kusursuz birleşir */
export const TILE = 1040.865;

async function sheet(scene: Phaser.Scene, id: string): Promise<void> {
  const key = sheetOf(id);
  await picture(scene, key);
  const tex = scene.textures.get(key);
  for (const [name, [x, y, w, h, ax, ay]] of Object.entries(SHEETS[id])) {
    if (!tex.has(name)) {
      const f = tex.add(name, 0, x, y, w, h);
      if (f) {
        f.customPivot = true;
        f.pivotX = ax / w;
        f.pivotY = ay / h;
      }
    }
    SCALE[name] = 1 / TABLE.px;
    HOME[name] = key;
  }
}

export const loadLand = (scene: Phaser.Scene, id: BiomeId): Promise<unknown> =>
  Promise.all([picture(scene, floorOf(id)), sheet(scene, id), sheet(scene, 'common')]);

/** Öteki diyarları (`keep` boşsa hepsini) bellekten atar. */
export function dropLands(scene: Phaser.Scene, keep: BiomeId | null): void {
  for (const id of Object.keys(SHEETS)) {
    if (id === keep || (id === 'common' && keep)) continue;
    for (const k of [sheetOf(id), `${id}_floor`]) if (scene.textures.exists(k)) scene.textures.remove(k);
  }
}
/** Eşyanın birim cinsinden eni ve tepesi: arkasında kalan şövalye için. */
export function sizeOf(name: string): { left: number; right: number; up: number } {
  for (const s of Object.values(SHEETS)) {
    const c = s[name];
    if (c) return { left: c[4] / TABLE.px, right: (c[2] - c[4]) / TABLE.px, up: c[5] / TABLE.px };
  }
  return { left: 0, right: 0, up: 0 };
}
