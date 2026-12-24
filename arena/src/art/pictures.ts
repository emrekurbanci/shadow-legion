import type Phaser from 'phaser';
import { ARENAS, type ArenaId } from '../arenas';

/** Önceden boyanmış büyük resimler (kod: forge3d/arena). */
const URL = import.meta.glob<string>(
  ['../assets/*.webp', '../assets/arenas/*.webp', '../assets/lands/*.webp'],
  {
    eager: true,
    query: '?url',
    import: 'default',
  },
);

/** Arena resminin ve öndeki alt duvarın dünyadaki sol üst köşesi ve ölçüsü */
export const STAGE = { x: -760, y: -870, w: 1520, h: 1620 } as const;
export const FRONT = { x: -760, y: 600, w: 1520, h: 150 } as const;
/** Zemindeki dairelerin dikey basıklığı */
export const FLAT = 0.8;

export async function picture(scene: Phaser.Scene, name: string): Promise<void> {
  if (scene.textures.exists(name)) return;
  for (let i = 0; ; i++)
    try {
      const im = new Image();
      im.src = ['', 'arenas/', 'lands/'].map((d) => URL[`../assets/${d}${name}.webp`]).find(Boolean) ?? '';
      await im.decode();
      if (!scene.textures.exists(name)) scene.textures.addImage(name, im);
      return;
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
}

/** Arenanın resimlerini indirir. */
export const loadArena = (scene: Phaser.Scene, id: ArenaId): Promise<unknown> =>
  Promise.all([picture(scene, ARENAS[id].stage), picture(scene, ARENAS[id].front)]);

/** Kullanılmayan arenaları (`keep` boşsa hepsini) bellekten atar: her biri ekran kartında ~22 MB tutar. */
export function dropArenas(scene: Phaser.Scene, keep: ArenaId | null): void {
  for (const a of Object.values(ARENAS))
    if (a.id !== keep)
      for (const k of [a.stage, a.front]) if (scene.textures.exists(k)) scene.textures.remove(k);
}
