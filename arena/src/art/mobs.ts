import type Phaser from 'phaser';
import { ENEMIES } from '../config';
import mobsTable from '../assets/mobs/mobs.json';
import chainTable from '../assets/mobs/chainbreaker.json';
import terrorTable from '../assets/mobs/terror.json';
import kingTable from '../assets/mobs/king.json';

/** Üç boyutlu iblislerin önceden alınmış kareleri. Boss sayfaları arkadan iner. */
const URL = import.meta.glob<string>('../assets/mobs/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** [sayfa, x, y, en, boy, tutunma x, tutunma y] */
type Cell = number[];
interface Table {
  px: number;
  n: number;
  k: Record<string, Record<string, Cell[][]>>;
}
const TABLES: Record<string, Table> = {
  mobs: mobsTable,
  chainbreaker: chainTable,
  terror: terrorTable,
  king: kingTable,
};

export interface Cel {
  key: string;
  name: string;
}
export type Anim = 'run' | 'wind' | 'hit' | 'dash' | 'cast';
interface Kind {
  /** Kare tablosu: hareket → bakış açısı → kareler */
  cels: Partial<Record<Anim, Cel[][]>>;
  /** 1 oyun birimi = 1 piksel için ölçek */
  scale: number;
  ready: boolean;
}

const homeOf = (id: string): string => (TABLES[id] ? id : 'mobs');
const KINDS: Kind[] = ENEMIES.map((e) => {
  const home = homeOf(e.id);
  const t = TABLES[home];
  const cels: Kind['cels'] = {};
  for (const [a, views] of Object.entries(t.k[e.id]))
    cels[a as Anim] = views.map((v, i) =>
      v.map((c, j) => ({ key: `${home}_${c[0]}`, name: `${e.id}_${a}_${i}_${j}` })),
    );
  return { cels, scale: 1 / t.px, ready: false };
});

async function load(scene: Phaser.Scene, home: string): Promise<void> {
  const t = TABLES[home];
  const tm = scene.textures;
  await Promise.all(
    Array.from({ length: t.n }, async (_, p) => {
      const key = `${home}_${p}`;
      if (tm.exists(key)) return;
      const im = new Image();
      im.src = URL[`../assets/mobs/${home}${p}.webp`];
      await im.decode();
      const tex = tm.addImage(key, im);
      if (!tex) return;
      for (const [id, anims] of Object.entries(t.k))
        for (const [a, views] of Object.entries(anims))
          views.forEach((v, i) =>
            v.forEach((c, j) => {
              if (c[0] !== p) return;
              const f = tex.add(`${id}_${a}_${i}_${j}`, 0, c[1], c[2], c[3], c[4]);
              if (!f) return;
              f.customPivot = true;
              f.pivotX = c[5] / c[3];
              f.pivotY = c[6] / c[4];
            }),
          );
    }),
  );
  ENEMIES.forEach((e, i) => {
    if (homeOf(e.id) === home) KINDS[i].ready = true;
  });
}

const again = async (f: () => Promise<void>): Promise<void> => {
  for (let i = 0; ; i++)
    try {
      await f();
      return;
    } catch (e) {
      // Bağlantı bir an kopabilir
      if (i >= 2) throw e;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
};
export const loadMobs = (scene: Phaser.Scene): Promise<void> => again(() => load(scene, 'mobs'));
/** Boss'lar sırayla, oyunu bekletmeden. */
export async function loadBosses(scene: Phaser.Scene): Promise<void> {
  for (const id of ['chainbreaker', 'terror', 'king'])
    await again(() => load(scene, id)).catch(() => undefined);
}

const BRUTE = ENEMIES.findIndex((e) => e.id === 'brute');
/** Boss sayfası henüz inmediyse dev, onun yerine büyütülerek geçer. */
const kind = (type: number): Kind => (KINDS[type].ready ? KINDS[type] : KINDS[BRUTE]);
export const mobScale = (type: number): number =>
  KINDS[type].ready ? KINDS[type].scale : KINDS[BRUTE].scale * 1.4;
export function cel(type: number, a: Anim, view: number, k: number): Cel {
  const c = kind(type).cels;
  const l = (c[a] ?? c.hit ?? c.run)![view];
  return l[Math.min(l.length - 1, Math.max(0, Math.floor(k * l.length)))];
}

/** Bakış yönü → çizim açısı: 0 kameraya, 1 yana, 2 arkaya. Sınırda gidip gelmesin diye eski açıya yapışır. */
export function viewOf(dx: number, dy: number, was: number): number {
  const a = Math.atan2(Math.abs(dx), dy);
  const mid = [0.5, 1.42, 2.52];
  const lo = was === 0 ? -1 : (mid[was - 1] + mid[was]) / 2 - 0.14;
  const hi = was === 2 ? 9 : (mid[was] + mid[was + 1]) / 2 + 0.14;
  if (a >= lo && a <= hi) return was;
  return a < 0.96 ? 0 : a < 1.97 ? 1 : 2;
}
