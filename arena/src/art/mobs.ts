import type Phaser from 'phaser';
import { ENEMIES, type EnemyId } from '../config';

/**
 * Üç boyutlu iblislerin önceden alınmış kareleri (kod: tools/forge3d). `mobs` sayfası açılışta iner;
 * ötekiler tek tek, yalnız koşunun kadrosunda varsa.
 */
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
const TABLES = Object.fromEntries(
  Object.entries(import.meta.glob<Table>('../assets/mobs/*.json', { eager: true, import: 'default' })).map(
    ([f, t]) => [f.slice(f.lastIndexOf('/') + 1, -5), t],
  ),
);

export interface Cel {
  key: string;
  name: string;
}
export type Anim = 'run' | 'wind' | 'hit' | 'dash' | 'cast';
interface Kind {
  home: string;
  /** Kare tablosu: hareket → bakış açısı → kareler */
  cels: Partial<Record<Anim, Cel[][]>>;
  /** 1 oyun birimi = 1 piksel için ölçek */
  scale: number;
  ready: boolean;
}

/** Bellek dar cihazda tek tek inen sayfalar yarı boy yüklenir: ekran kartında dörtte bir yer tutar. */
const HALF =
  typeof navigator !== 'undefined' &&
  ((navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
const halved = (home: string): boolean => HALF && home !== 'mobs';

const homeOf = (id: string): string => (TABLES[id] ? id : 'mobs');
const KINDS: Kind[] = ENEMIES.map((e) => {
  const home = homeOf(e.id);
  const t = TABLES[home];
  const cels: Kind['cels'] = {};
  // Ayna Şövalye'nin sayfası yok: şövalye gibi gerçek zamanlı çizilir
  for (const [a, views] of Object.entries(t.k[e.id] ?? {})) {
    const list = views.map((v, i) =>
      v.map((c, j) => ({ key: `${home}_${c[0]}`, name: `${e.id}_${a}_${i}_${j}` })),
    );
    // Dönmeyen canavarın tek bakışı vardır
    cels[a as Anim] = list.map((v) => (v.length ? v : list[0]));
  }
  return { home, cels, scale: (halved(home) ? 2 : 1) / t.px, ready: false };
});

async function sheet(scene: Phaser.Scene, home: string): Promise<void> {
  const t = TABLES[home];
  const tm = scene.textures;
  const h = halved(home) ? 0.5 : 1;
  await Promise.all(
    Array.from({ length: t.n }, async (_, p) => {
      const key = `${home}_${p}`;
      if (tm.exists(key)) return;
      const im = new Image();
      im.src = URL[`../assets/mobs/${home}${p}.webp`];
      await im.decode();
      if (tm.exists(key)) return;
      let tex: Phaser.Textures.Texture | null;
      if (h === 1) tex = tm.addImage(key, im);
      else {
        const cv = tm.createCanvas(key, Math.ceil(im.width * h), Math.ceil(im.height * h));
        cv?.getContext().drawImage(im, 0, 0, im.width * h, im.height * h);
        cv?.refresh();
        tex = cv;
      }
      if (!tex) return;
      for (const [id, anims] of Object.entries(t.k))
        for (const [a, views] of Object.entries(anims))
          views.forEach((v, i) =>
            v.forEach((c, j) => {
              if (c[0] !== p) return;
              const f = tex.add(`${id}_${a}_${i}_${j}`, 0, c[1] * h, c[2] * h, c[3] * h, c[4] * h);
              if (!f) return;
              f.customPivot = true;
              f.pivotX = c[5] / c[3];
              f.pivotY = c[6] / c[4];
            }),
          );
    }),
  );
  for (const k of KINDS) if (k.home === home) k.ready = true;
}

const waiting = new Map<string, Promise<void>>();
/** Canavarın sayfalarını indirir; aynı sayfa iki kez istenmez. */
export function loadMob(scene: Phaser.Scene, id: string): Promise<void> {
  const home = homeOf(id);
  if (!TABLES[home].k[id] || KINDS.find((k) => k.home === home)?.ready) return Promise.resolve();
  const old = waiting.get(home);
  if (old) return old;
  const go = async (): Promise<void> => {
    for (let i = 0; ; i++)
      try {
        await sheet(scene, home);
        return;
      } catch (e) {
        // Bağlantı bir an kopabilir
        if (i >= 2) throw e;
        await new Promise((r) => setTimeout(r, 700 * (i + 1)));
      }
  };
  const p = go().finally(() => waiting.delete(home));
  waiting.set(home, p);
  return p;
}
export const loadMobs = (scene: Phaser.Scene): Promise<void> => loadMob(scene, 'imp');

/** Listedekiler sırayla, oyunu bekletmeden. */
export async function loadAll(scene: Phaser.Scene, ids: readonly EnemyId[]): Promise<void> {
  for (const id of ids) await loadMob(scene, id).catch(() => undefined);
}

/** Kullanılmayan sayfaları bellekten atar; atılan dokuların adını döner. */
export function dropMobs(scene: Phaser.Scene, keep: ReadonlySet<string>): string[] {
  const gone: string[] = [];
  for (const k of KINDS) {
    if (!k.ready || k.home === 'mobs' || keep.has(k.home)) continue;
    k.ready = false;
    for (let p = 0; p < TABLES[k.home].n; p++) gone.push(`${k.home}_${p}`);
  }
  for (const key of gone) if (scene.textures.exists(key)) scene.textures.remove(key);
  return gone;
}

/** Sayfası indi mi (sayfası olmayan her zaman hazır sayılmaz; onu çizen sorar). */
export const mobReady = (type: number): boolean => KINDS[type].ready;

const BRUTE = ENEMIES.findIndex((e) => e.id === 'brute');
/** Sayfası olmayan ya da henüz inmeyen, dev kılığında geçer. */
const kind = (type: number): Kind => (KINDS[type].ready && KINDS[type].cels.run ? KINDS[type] : KINDS[BRUTE]);
export const mobScale = (type: number): number => {
  const k = kind(type);
  return k === KINDS[BRUTE] && type !== BRUTE ? k.scale * 1.4 : k.scale;
};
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
