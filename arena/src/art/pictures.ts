import type Phaser from 'phaser';

/** Önceden boyanmış büyük resimler (kod: forge3d/arena/stage.c). */
const URL = import.meta.glob<string>('../assets/*.webp', { eager: true, query: '?url', import: 'default' });

/** Arena resminin dünyadaki sol üst köşesi ve ölçüsü */
export const STAGE = { key: 'arena', x: -760, y: -870, w: 1520, h: 1620 } as const;
export const FRONT = { key: 'arena_front', x: -760, y: 600, w: 1520, h: 150 } as const;
/** Zemindeki dairelerin dikey basıklığı */
export const FLAT = 0.8;

export async function picture(scene: Phaser.Scene, name: string): Promise<void> {
  if (scene.textures.exists(name)) return;
  for (let i = 0; ; i++)
    try {
      const im = new Image();
      im.src = URL[`../assets/${name}.webp`];
      await im.decode();
      if (!scene.textures.exists(name)) scene.textures.addImage(name, im);
      return;
    } catch (e) {
      if (i >= 2) throw e;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
}
