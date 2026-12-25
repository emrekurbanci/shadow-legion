import type Phaser from 'phaser';
import { ALLY_IDS, type AllyId } from '../config';
import type { Anim, Cel } from './mobs';

/** Boss'ların gölge hâli (kod: tools/forge3d, `tools/ally.mjs`). Yalnız yanında dövüşenin sayfası iner. */
const URL = import.meta.glob<string>('../assets/allies/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
interface Table {
  px: number;
  n: number;
  /** hareket → bakış açısı → kareler: [sayfa, x, y, en, boy, tutunma x, tutunma y] */
  k: Record<string, Record<string, number[][][]>>;
}
const TABLES = Object.fromEntries(
  Object.entries(import.meta.glob<Table>('../assets/allies/*.json', { eager: true, import: 'default' })).map(
    ([f, t]) => [f.slice(f.lastIndexOf('/') + 1, -5), t],
  ),
) as Record<AllyId, Table>;

const key = (id: AllyId, p: number): string => `ally_${id}_${p}`;
const waiting = new Map<AllyId, Promise<void>>();

export const allyReady = (scene: Phaser.Scene, id: AllyId): boolean =>
  !waiting.has(id) && scene.textures.exists(key(id, 0));

async function pages(scene: Phaser.Scene, id: AllyId): Promise<void> {
  const t = TABLES[id];
  const tm = scene.textures;
  for (let p = 0; p < t.n; p++) {
    if (tm.exists(key(id, p))) continue;
    const im = new Image();
    im.src = URL[`../assets/allies/${id}${p}.webp`];
    await im.decode();
    const tex = tm.exists(key(id, p)) ? null : tm.addImage(key(id, p), im);
    if (!tex) continue;
    for (const [a, views] of Object.entries(t.k[id]))
      views.forEach((v, i) =>
        v.forEach((c, j) => {
          const f = c[0] === p ? tex.add(`${a}_${i}_${j}`, 0, c[1], c[2], c[3], c[4]) : null;
          if (!f) return;
          f.customPivot = true;
          f.pivotX = c[5] / c[3];
          f.pivotY = c[6] / c[4];
        }),
      );
  }
}

/** Gölgenin sayfasını indirir; bağlantı koparsa birkaç kez dener. */
export function loadAlly(scene: Phaser.Scene, id: AllyId): Promise<void> {
  if (allyReady(scene, id)) return Promise.resolve();
  const old = waiting.get(id);
  if (old) return old;
  const go = async (): Promise<void> => {
    for (let i = 0; i < 3; i++)
      try {
        await pages(scene, id);
        return;
      } catch {
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
  };
  const p = go().finally(() => waiting.delete(id));
  waiting.set(id, p);
  return p;
}
/** Kullanılmayanları bellekten atar; `spare` o dokuyu tutan resimleri boşa çıkarır. */
export function dropAllies(
  scene: Phaser.Scene,
  keep: ReadonlySet<string>,
  spare: (key: string) => void,
): void {
  for (const id of ALLY_IDS) {
    if (keep.has(id) || waiting.has(id)) continue;
    for (let p = 0; p < TABLES[id].n; p++) {
      if (!scene.textures.exists(key(id, p))) continue;
      spare(key(id, p));
      scene.textures.remove(key(id, p));
    }
  }
}

/** 1 oyun birimi = 1 piksel için ölçek */
export const allyScale = (id: AllyId): number => 1 / TABLES[id].px;
const out: Cel = { key: '', name: '' };
/** Dönen nesne her çağrıda aynıdır. `hit`: boss'un kendi saldırısı hangi hareketteyse o. */
export function allyCel(id: AllyId, a: Anim, view: number, k: number): Cel {
  const t = TABLES[id].k[id];
  const v = t[a] ?? t.hit ?? t.cast ?? t.dash;
  const l = v[view]?.length ? v[view] : v[0];
  const j = Math.min(l.length - 1, Math.max(0, Math.floor(k * l.length)));
  const i = v[view]?.length ? view : 0;
  out.key = key(id, l[j][0]);
  out.name = `${t[a] ? a : t.hit ? 'hit' : t.cast ? 'cast' : 'dash'}_${i}_${j}`;
  return out;
}
