import { valueOf, type Metric } from './meta/goals';
import type { Save } from './save';

/**
 * Şövalyenin kıyafetleri: aynı kalıp, başka renkler. Renkler parlaklığa göre koyudan açığa dağılır, böylece
 * çizgi film gölgesi bozulmaz. Her kıyafet koleksiyona kalıcı küçük bir güç de ekler.
 */
export const SUIT_IDS = ['moon', 'rose', 'ember', 'night', 'jade', 'sun', 'blood'] as const;
export type SuitId = (typeof SUIT_IDS)[number];

type Rgb = readonly [number, number, number];
interface Palette {
  /** [koyu, açık] */
  hair: readonly [Rgb, Rgb];
  steel: readonly [Rgb, Rgb];
  gold: readonly [Rgb, Rgb];
  /** Pelerin ve giysi: koyu, ana renk, parlayan çizgiler */
  cloth: readonly [Rgb, Rgb, Rgb];
  eye: Rgb;
}
export interface Suit {
  id: SuitId;
  /** Altınla alınır */
  cost?: number;
  /** Ya da bir başarıyla açılır */
  need?: { m: Metric; n: number };
  look?: Palette;
}

export const SUITS: readonly Suit[] = [
  { id: 'moon' },
  {
    id: 'rose',
    cost: 1500,
    look: {
      hair: [
        [0.6, 0.16, 0.36],
        [1, 0.84, 0.91],
      ],
      steel: [
        [0.42, 0.24, 0.38],
        [1.08, 0.98, 1],
      ],
      gold: [
        [0.5, 0.2, 0.16],
        [1.05, 0.76, 0.62],
      ],
      cloth: [
        [0.34, 0.04, 0.2],
        [0.9, 0.3, 0.54],
        [1, 0.9, 0.95],
      ],
      eye: [1, 0.42, 0.68],
    },
  },
  {
    id: 'ember',
    cost: 4000,
    look: {
      hair: [
        [0.36, 0.33, 0.44],
        [1, 0.98, 0.96],
      ],
      steel: [
        [0.05, 0.04, 0.07],
        [0.66, 0.6, 0.68],
      ],
      gold: [
        [0.5, 0.24, 0.05],
        [1.1, 0.9, 0.42],
      ],
      cloth: [
        [0.2, 0.01, 0.04],
        [0.82, 0.1, 0.12],
        [1, 0.72, 0.28],
      ],
      eye: [1, 0.6, 0.14],
    },
  },
  {
    id: 'night',
    cost: 8000,
    look: {
      hair: [
        [0.04, 0.02, 0.1],
        [0.5, 0.42, 0.76],
      ],
      steel: [
        [0.03, 0.03, 0.07],
        [0.44, 0.42, 0.64],
      ],
      gold: [
        [0.24, 0.24, 0.34],
        [0.96, 0.97, 1.08],
      ],
      cloth: [
        [0.06, 0.02, 0.16],
        [0.4, 0.16, 0.76],
        [0.88, 0.62, 1],
      ],
      eye: [0.76, 0.4, 1],
    },
  },
  {
    id: 'jade',
    need: { m: 'land', n: 5 },
    look: {
      hair: [
        [0.03, 0.16, 0.15],
        [0.5, 0.92, 0.78],
      ],
      steel: [
        [0.14, 0.28, 0.3],
        [0.96, 1.08, 1.02],
      ],
      gold: [
        [0.46, 0.3, 0.06],
        [1.08, 0.94, 0.5],
      ],
      cloth: [
        [0.01, 0.15, 0.13],
        [0.08, 0.58, 0.42],
        [0.8, 1, 0.86],
      ],
      eye: [0.2, 0.92, 0.6],
    },
  },
  {
    id: 'sun',
    need: { m: 'days', n: 7 },
    look: {
      hair: [
        [0.56, 0.3, 0.08],
        [1, 0.92, 0.58],
      ],
      steel: [
        [0.34, 0.13, 0.03],
        [1.14, 0.9, 0.42],
      ],
      gold: [
        [0.5, 0.5, 0.6],
        [1.1, 1.08, 1.02],
      ],
      cloth: [
        [0.6, 0.22, 0.04],
        [1, 0.62, 0.18],
        [1, 0.98, 0.86],
      ],
      eye: [0.28, 0.72, 1],
    },
  },
  {
    id: 'blood',
    need: { m: 'moon', n: 3 },
    look: {
      hair: [
        [0.32, 0.01, 0.05],
        [1, 0.34, 0.32],
      ],
      steel: [
        [0.08, 0.01, 0.03],
        [0.74, 0.18, 0.2],
      ],
      gold: [
        [0.2, 0.05, 0.02],
        [1.05, 0.62, 0.24],
      ],
      cloth: [
        [0.02, 0.01, 0.03],
        [0.2, 0.05, 0.09],
        [1, 0.24, 0.22],
      ],
      eye: [1, 0.2, 0.2],
    },
  },
];
export const suitOf = (id: SuitId): Suit => SUITS.find((s) => s.id === id) ?? SUITS[0];

export const owned = (s: Save, id: SuitId): boolean => id === 'moon' || s.suits.includes(id);
/** Başarının ne kadarı tamam */
export const progress = (s: Save, q: Suit): { v: number; n: number } =>
  q.need ? { v: Math.min(q.need.n, valueOf(q.need.m, s)), n: q.need.n } : { v: 0, n: 0 };
/** Şimdi alınabilir mi: altını yeten ya da başarısı tamamlanan */
export const within = (s: Save, q: Suit): boolean => {
  if (owned(s, q.id)) return false;
  if (q.cost) return s.gold >= q.cost;
  const { v, n } = progress(s, q);
  return v >= n;
};
export const suitNews = (s: Save): boolean => SUITS.some((q) => within(s, q));
/** Alır ve giydirir. */
export function getSuit(s: Save, id: SuitId): boolean {
  const q = suitOf(id);
  if (!within(s, q)) return false;
  s.gold -= q.cost ?? 0;
  s.suits.push(id);
  s.suit = id;
  return true;
}

/** Gölgelendiricinin okuduğu on renk: saç, çelik, altın (ikişer), kumaş (üç), göz */
const cache = new Map<SuitId, Float32Array | null>();
export function dye(id: SuitId): Float32Array | null {
  let d = cache.get(id);
  if (d === undefined) {
    const l = suitOf(id).look;
    d = l ? new Float32Array([...l.hair, ...l.steel, ...l.gold, ...l.cloth, l.eye].flat()) : null;
    cache.set(id, d);
  }
  return d;
}
