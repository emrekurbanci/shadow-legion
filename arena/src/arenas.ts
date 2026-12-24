import { params } from './params';
import type { Save } from './save';

/** Dövüş yerleri. Ölçüleri, kapıları ve ışıklarının yeri aynıdır; yalnız görünüşleri ve havaları değişir. */
export type ArenaId = 'keep' | 'garden' | 'sky' | 'dawn';

export interface ArenaDef {
  id: ArenaId;
  /** Zemin, öndeki alt duvar ve seçim ekranındaki küçük resim */
  stage: string;
  front: string;
  mini: string;
  /** Kırılabilen ışıkların atlas karesi (sönüğü `_x`) ve üstünde alev var mı */
  lamp: 'brazier' | 'lantern' | 'bowl';
  flame: boolean;
  /** Gündüz: ışıklar ve gölgeler ona göre kısılır */
  bright: boolean;
  /** Ekran kenarının kararması */
  vignette: number;
  gate: number;
  /** Havada uçuşan */
  air: 'ember' | 'petal' | 'dust';
}

export const ARENAS: Record<ArenaId, ArenaDef> = {
  keep: {
    id: 'keep',
    stage: 'arena',
    front: 'arena_front',
    mini: 'keep_mini',
    lamp: 'brazier',
    flame: true,
    bright: false,
    vignette: 0.8,
    gate: 0xff4a22,
    air: 'ember',
  },
  garden: {
    id: 'garden',
    stage: 'garden',
    front: 'garden_front',
    mini: 'garden_mini',
    lamp: 'lantern',
    flame: false,
    bright: true,
    vignette: 0.26,
    gate: 0xb040ff,
    air: 'petal',
  },
  sky: {
    id: 'sky',
    stage: 'sky_temple',
    front: 'sky_temple_front',
    mini: 'sky_mini',
    lamp: 'bowl',
    flame: true,
    bright: true,
    vignette: 0.24,
    gate: 0xb040ff,
    air: 'dust',
  },
  dawn: {
    id: 'dawn',
    stage: 'dawn',
    front: 'dawn_front',
    mini: 'dawn_mini',
    lamp: 'brazier',
    flame: true,
    bright: true,
    vignette: 0.4,
    gate: 0xff5a2a,
    air: 'ember',
  },
};
export const ARENA_IDS = Object.keys(ARENAS) as ArenaId[];

/** Oynanacak arena: link → oyuncunun seçtiği (hâlâ açıksa) → kale */
export function arenaNow(s: Save): ArenaId {
  const link = ARENA_IDS.find((a) => a === params.arena);
  return link ?? (s.arena === '' || lockOf(s.arena, s) ? 'keep' : s.arena);
}

/** Gök Tapınağı'nı açan dayanma süresi (sn) */
export const SKY_AT = 150;

/** Arena açık mı; değilse neyin beklendiği. */
export function lockOf(id: ArenaId, s: Save): 'time' | 'king' | null {
  if (id === 'sky' && s.best.t < SKY_AT && s.rec.boss.n < 1) return 'time';
  if (id === 'dawn' && s.champ < 1) return 'king';
  return null;
}
