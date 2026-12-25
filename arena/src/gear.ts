import type { Rng } from '../../src/systems/Rng';

/**
 * Eşyalar: dört yuva, on beş eşya, altı nadirlik. Düşer, kuşanılır, üçü birleşip bir üstünü yapar.
 * Burada yalnız kurallar vardır; simülasyon `Bonus`u okur, ekranlar `Item`ı gösterir.
 */
export const SLOTS = ['blade', 'armor', 'boots', 'charm'] as const;
export type SlotId = (typeof SLOTS)[number];

/** Nadirlikler: sıradan, sağlam, nadir, destansı, efsanevi, kadim */
export const RARE = [
  { id: 'common', color: 0x9aa3bd, ink: '#d5dbef' },
  { id: 'fine', color: 0x4fcf7a, ink: '#a6f5bd' },
  { id: 'rare', color: 0x3fa4ff, ink: '#a9d6ff' },
  { id: 'epic', color: 0xb05aff, ink: '#dcb8ff' },
  { id: 'legend', color: 0xffb32e, ink: '#ffdf8f' },
  { id: 'myth', color: 0xff3f5c, ink: '#ffb0bb' },
] as const;
export const TOP = RARE.length - 1;

/** Yuvanın ana değeri: nadirliğe göre (kılıç hasar %, zırh can, bot hız %, tılsım rün gücü %) */
export const MAIN: readonly (readonly number[])[] = [
  [5, 9, 15, 23, 34, 50],
  [10, 18, 28, 42, 60, 85],
  [2, 3, 4, 6, 8, 10],
  [8, 14, 22, 34, 50, 72],
];

interface GearDef {
  id: string;
  slot: number;
  /** Eşyanın kendi gücü, nadirliğe göre (açıklamada {v}) */
  v: readonly number[];
}
export const GEAR = [
  /** Tam tur savuruş ay dalgası fırlatır: savuruş hasarının yüzdesi */
  { id: 'moon', slot: 0, v: [60, 80, 110, 150, 200, 270] },
  /** Her {v} leşte bir can verir */
  { id: 'fang', slot: 0, v: [24, 21, 18, 15, 12, 9] },
  /** Kritik vuruşun yıldırım düşürme ihtimali (%) */
  { id: 'storm', slot: 0, v: [10, 13, 17, 22, 28, 36] },
  /** Savuruşun hemen ardından bir kesik daha atma ihtimali (%) */
  { id: 'petal', slot: 0, v: [16, 20, 25, 31, 38, 47] },
  /** Canı bu payın altına inen iblisi biçer (%); boss'a işlemez, şampiyona yarısı */
  { id: 'reap', slot: 0, v: [12, 15, 18, 22, 26, 32] },
  /** Savuruşun ortasında yere inen darbe: savuruş hasarının yüzdesi */
  { id: 'maul', slot: 0, v: [45, 60, 80, 105, 140, 185] },
  /** Kaç saniyede bir darbeyi bütünüyle keser */
  { id: 'bastion', slot: 1, v: [26, 23, 20, 17, 14, 11] },
  /** Darbe alınca çevreye dönen hasar (%) */
  { id: 'thorn', slot: 1, v: [150, 200, 270, 360, 480, 640] },
  /** Can azalınca gelen can (%) */
  { id: 'spirit', slot: 1, v: [20, 25, 30, 36, 43, 52] },
  /** Atılmadan sonra savuruş hızı (%) */
  { id: 'gale', slot: 2, v: [12, 16, 21, 27, 35, 45] },
  /** Deneyim ve öz (%) */
  { id: 'hunter', slot: 2, v: [6, 8, 11, 15, 20, 26] },
  /** Darbeden sıyrılma ihtimali (%) */
  { id: 'shade', slot: 2, v: [4, 5, 7, 9, 12, 15] },
  /** Boss ve şampiyonlara hasar (%) */
  { id: 'eye', slot: 3, v: [10, 14, 19, 26, 35, 46] },
  /** Altın (%) */
  { id: 'coin', slot: 3, v: [15, 20, 27, 36, 48, 64] },
  /** Ulti dolumu (%) */
  { id: 'tear', slot: 3, v: [10, 13, 17, 23, 30, 40] },
] as const satisfies readonly GearDef[];
export type GearId = (typeof GEAR)[number]['id'];
export const GEAR_AT = Object.fromEntries(GEAR.map((g, i) => [g.id, i])) as Record<GearId, number>;

// ---------- silah tutuşları ----------
/**
 * Her silah başka savrulur. Çarpanlar kılıca göredir: hasar, bekleme, savuruş süresi, yay, menzil, itme;
 * `combo` kaçıncı vuruşun tam tur olduğu.
 */
export const FORMS = {
  sword: { dmg: 1, cd: 1, dur: 1, arc: 1, reach: 1, knock: 1, combo: 4 },
  katana: { dmg: 0.86, cd: 0.62, dur: 0.8, arc: 1.04, reach: 1.05, knock: 0.6, combo: 5 },
  scythe: { dmg: 0.98, cd: 1.36, dur: 1.45, arc: 1.6, reach: 1.2, knock: 1, combo: 3 },
  hammer: { dmg: 1.85, cd: 1.52, dur: 1.35, arc: 0.92, reach: 1.06, knock: 2.2, combo: 4 },
} as const;
export type FormId = keyof typeof FORMS;
export const FORM_IDS = Object.keys(FORMS) as FormId[];
const FORM_OF: Partial<Record<GearId, FormId>> = { petal: 'katana', reap: 'scythe', maul: 'hammer' };
export const formOf = (it: Item | null | undefined): FormId => (it && FORM_OF[it.id]) || 'sword';

/** Rasgele ek özellikler; `text` çeviri anahtarı */
export const AFFIX = {
  dmg: { v: [3, 3, 4, 5, 6, 8], text: 'forge.dmg.desc' },
  hp: { v: [5, 6, 8, 11, 15, 20], text: 'forge.hp.desc' },
  crit: { v: [1, 2, 2, 3, 4, 5], text: 'forge.crit.desc' },
  armor: { v: [1, 1, 2, 2, 3, 4], text: 'forge.armor.desc' },
  spd: { v: [1, 1, 2, 2, 3, 4], text: 'forge.spd.desc' },
  magnet: { v: [5, 6, 8, 11, 15, 20], text: 'forge.magnet.desc' },
  gold: { v: [4, 5, 7, 9, 12, 16], text: 'forge.gold.desc' },
  haste: { v: [2, 2, 3, 4, 5, 7], text: 'gear.haste' },
  reach: { v: [2, 2, 3, 4, 5, 7], text: 'gear.reach' },
  regen: { v: [0.1, 0.2, 0.3, 0.4, 0.5, 0.7], text: 'gear.regen' },
  dash: { v: [3, 4, 5, 7, 9, 12], text: 'gear.dash' },
  rune: { v: [3, 4, 5, 7, 9, 12], text: 'gear.rune' },
} as const satisfies Record<string, { v: readonly number[]; text: string }>;
export type AffixId = keyof typeof AFFIX;
export const AFFIXES = Object.keys(AFFIX) as AffixId[];
/** Nadirliğe göre ek özellik sayısı */
export const EXTRA = [0, 1, 1, 2, 3, 4] as const;
/** Ana değerin yazısı */
export const MAIN_TEXT = ['forge.dmg.desc', 'forge.hp.desc', 'forge.spd.desc', 'gear.rune'] as const;

export interface Item {
  id: GearId;
  /** Nadirlik 0..5 */
  r: number;
  a: AffixId[];
  /** Çantada henüz bakılmadı */
  n?: boolean;
}
export const slotOf = (it: Item): number => GEAR[GEAR_AT[it.id]].slot;
export const powerOf = (it: Item): number => GEAR[GEAR_AT[it.id]].v[it.r];

// ---------- yuva seviyesi ----------
/** Yuva altınla güçlenir; eşya değişse de seviye kalır. */
export const SLOT_MAX = 25;
const PER_LV = 0.04;
export const slotCost = (lv: number): number => Math.round((60 * Math.pow(1.22, lv)) / 10) * 10;
export const grown = (lv: number): number => 1 + PER_LV * lv;
/** Ana değer, yuvanın seviyesiyle: tam sayı (hızda yarım) */
export function mainOf(it: Item, lv: number): number {
  const s = slotOf(it);
  const v = MAIN[s][it.r] * grown(lv);
  return s === 2 ? Math.round(v * 2) / 2 : Math.round(v);
}
const SCORE = [10, 16, 25, 38, 56, 80] as const;
const SCORE_A = [2, 3, 4, 5, 7, 9] as const;
/** Karşılaştırma puanı */
export const scoreOf = (it: Item, lv = 0): number =>
  Math.round(SCORE[it.r] * grown(lv) + it.a.length * SCORE_A[it.r]);

// ---------- düşme ----------
/** Kaynağa göre nadirlik ağırlıkları; kadim yalnız birleştirerek yapılır */
export const ODDS = {
  /** Şampiyon, hazine iblisi, gizli sandık */
  foe: [50, 30, 15, 4.2, 0.8, 0],
  /** Boss, bekçi */
  boss: [20, 35, 30, 12.5, 2.5, 0],
  /** Altınla ya da hediyeyle açılan sandık */
  chest: [40, 32, 19, 7.5, 1.5, 0],
} as const;
export type Source = keyof typeof ODDS;
/** Eşya düşme ihtimalleri */
export const FALL = {
  elite: 0.24,
  gold: 0.4,
  duel: 0.45,
  /** Açık Dünya: sürü başı, gizli sandık, mühür */
  chief: 0.08,
  chest: 0.15,
  seal: 0.7,
  star: 0.45,
} as const;

/** `luck` (Kızıl Ay basamağı, diyar) iyi olanların payını büyütür. */
export function rollRarity(rng: Rng, from: Source, luck = 0): number {
  const w = ODDS[from].map((v, i) => v * Math.pow(1 + 0.07 * luck, i));
  let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
  return 0;
}
function affix(rng: Rng, it: Item): void {
  const pool = AFFIXES.filter((a) => !it.a.includes(a));
  if (pool.length) it.a.push(pool[rng.int(pool.length)]);
}
/** Silahlar: `seen` maskesinde bitleri bu sırayladır */
export const BLADES: readonly GearId[] = GEAR.filter((g) => g.slot === 0).map((g) => g.id);
export const bladeBit = (id: GearId): number => (BLADES.includes(id) ? 1 << BLADES.indexOf(id) : 0);
/** Yeni silah gelme payı: eline hiç geçmemiş olanlar daha sık düşer */
const NEWER = 0.6;
/** Yuvalar eşit paylıdır. `seen`: bugüne dek bulunan silahlar */
export function pickGear(rng: Rng, seen = -1): GearId {
  const s = rng.int(SLOTS.length);
  const all = GEAR.filter((g) => g.slot === s).map((g) => g.id);
  const fresh = s === 0 ? all.filter((id) => !(seen & bladeBit(id))) : [];
  const pool = fresh.length && rng.next() < NEWER ? fresh : all;
  return pool[rng.int(pool.length)];
}
export function makeItem(rng: Rng, r: number, id: GearId = pickGear(rng)): Item {
  const it: Item = { id, r, a: [] };
  while (it.a.length < EXTRA[r]) affix(rng, it);
  return it;
}

// ---------- çanta ----------
export interface Bag {
  /** Kuşanılmayanlar */
  list: Item[];
  /** Yuva başına kuşanılan */
  worn: (Item | null)[];
  /** Yuva seviyeleri */
  lv: number[];
  /** Son kesin destansıdan bu yana açılan sandık */
  since: number;
  /** Eline geçmiş silahlar (bit maskesi, `BLADES` sırası) */
  seen: number;
  /** İlk silahını seçti mi */
  armed: boolean;
  /** Bugüne dek bulunan ve birleştirilen */
  got: number;
  fused: number;
}
export const newBag = (): Bag => ({
  list: [],
  worn: [null, null, null, null],
  lv: [0, 0, 0, 0],
  since: 0,
  seen: 0,
  armed: false,
  got: 0,
  fused: 0,
});
export const BAG_MAX = 60;
export const SELL = [12, 30, 80, 220, 600, 1600] as const;

/** Sıralama: nadirlik, sonra yuva ve ad */
export const order = (a: Item, b: Item): number =>
  b.r - a.r || GEAR_AT[a.id] - GEAR_AT[b.id] || b.a.length - a.a.length;

/** Bulunan eşya: boş yuvaya kuşanılır, dolu çantada altına döner. */
export function stash(b: Bag, it: Item): 'worn' | 'bag' | 'sold' {
  b.got++;
  b.seen |= bladeBit(it.id);
  const s = slotOf(it);
  if (!b.worn[s]) {
    b.worn[s] = it;
    return 'worn';
  }
  if (b.list.length >= BAG_MAX) return 'sold';
  b.list.push({ ...it, n: true });
  return 'bag';
}
/** Silah seçimi (bir kez): seçilen ele alınır, eskisi çantanın başına döner. */
export function arm(b: Bag, it: Item): void {
  b.armed = true;
  b.got++;
  b.seen |= bladeBit(it.id);
  const old = b.worn[0];
  b.worn[0] = it;
  if (old) b.list.unshift(old);
}
/** Takar; yerinden çıkan çantaya döner. */
export function wear(b: Bag, it: Item): void {
  const s = slotOf(it);
  const i = b.list.indexOf(it);
  if (i < 0) return;
  b.list.splice(i, 1);
  const old = b.worn[s];
  b.worn[s] = it;
  delete it.n;
  if (old) b.list.push(old);
}
export function strip(b: Bag, s: number): void {
  const it = b.worn[s];
  if (!it) return;
  b.worn[s] = null;
  b.list.push(it);
}
/** Kuşanılandan güçlü mü */
export const better = (b: Bag, it: Item): boolean => {
  const w = b.worn[slotOf(it)];
  return !w || scoreOf(it) > scoreOf(w);
};

/** Aynı yuvadan, aynı nadirlikteki öteki eşyalar: birleşmeye girecekler, en zayıfı başta. */
export function mates(b: Bag, it: Item): Item[] {
  if (it.r >= TOP) return [];
  const s = slotOf(it);
  return b.list
    .filter((q) => q !== it && q.r === it.r && slotOf(q) === s)
    .sort((x, y) => scoreOf(x) - scoreOf(y) || Number(y.id === it.id) - Number(x.id === it.id));
}
/** Üçü bir olur: `it` kalır ve bir basamak çıkar, iki eşi harcanır. Kuşanılmış eşya da yükselir. */
export function fuse(b: Bag, it: Item, rng: Rng): boolean {
  const two = mates(b, it).slice(0, 2);
  if (two.length < 2) return false;
  b.list = b.list.filter((q) => !two.includes(q));
  b.fused++;
  it.r++;
  while (it.a.length < EXTRA[it.r]) affix(rng, it);
  if (b.list.includes(it)) it.n = true;
  return true;
}
/** Birleşebilecek bir üçlünün kalacak eşyası: kuşanılan, onun eşi, yoksa en iyisi; en düşük nadirlik önce. */
export function nextFuse(b: Bag): Item | null {
  for (let r = 0; r < TOP; r++)
    for (let s = 0; s < SLOTS.length; s++) {
      const w = b.worn[s];
      if (w && w.r === r && mates(b, w).length >= 2) return w;
      const group = b.list.filter((q) => q.r === r && slotOf(q) === s);
      if (group.length < 3) continue;
      return group.find((q) => q.id === w?.id) ?? group.sort((x, y) => scoreOf(y) - scoreOf(x))[0];
    }
  return null;
}
/** Bütün üçlüleri birleştirir; çıkanları döner. */
export function fuseAll(b: Bag, rng: Rng): Item[] {
  const out: Item[] = [];
  for (let it = nextFuse(b); it; it = nextFuse(b)) {
    fuse(b, it, rng);
    if (!out.includes(it)) out.push(it);
  }
  return out.filter((it) => b.list.includes(it) || b.worn.includes(it));
}

// ---------- sandık ----------
/** Bugün açılan her sandık sıradakini pahalandırır; ertesi gün baştan */
export const chestCost = (today: number): number => 300 + 100 * today;
/** Bu kadar sandıkta bir en az destansı */
export const SURE = 10;
/** Sandıktan bir eşya; `least` en düşük nadirlik */
export function openChest(b: Bag, rng: Rng, least = 0): Item {
  b.since++;
  let r = Math.max(least, rollRarity(rng, 'chest'));
  if (b.since >= SURE) r = Math.max(r, 3);
  if (r >= 3) b.since = 0;
  return makeItem(rng, r, pickGear(rng, b.seen));
}

// ---------- etki ----------
/** Kuşanılanların toplamı: oranlar 0..1, can ve yenilenme düz sayı, adedi ve süresi olanlar olduğu gibi */
export type Bonus = Record<AffixId | GearId, number>;
export const newBonus = (): Bonus =>
  Object.fromEntries([...AFFIXES, ...GEAR.map((g) => g.id)].map((k) => [k, 0])) as Bonus;
export const NO_BONUS: Readonly<Bonus> = newBonus();

const FLAT: readonly string[] = ['hp', 'regen'];
const MAIN_STAT = ['dmg', 'hp', 'spd', 'rune'] as const;
/** Yüzde değil: leş sayısı ve saniye */
const RAW: readonly string[] = ['fang', 'bastion'];

export function bonusOf(worn: readonly (Item | null)[], lv: readonly number[]): Bonus {
  const out = newBonus();
  worn.forEach((it, s) => {
    if (!it) return;
    const main = MAIN_STAT[s];
    out[main] += mainOf(it, lv[s]) / (FLAT.includes(main) ? 1 : 100);
    out[it.id] += powerOf(it) / (RAW.includes(it.id) ? 1 : 100);
    for (const a of it.a) out[a] += AFFIX[a].v[it.r] / (FLAT.includes(a) ? 1 : 100);
  });
  return out;
}

/** Her kıyafetin koleksiyona kattığı kalıcı güç: hasar payı ve can */
export const SUIT_GIFT = { dmg: 0.02, hp: 5 } as const;

/** Eşya etkilerinin simülasyondaki ölçüleri */
export const GEARED = {
  /** Kurt Dişi'nin verdiği can (en yüksek canın payı) */
  fangHeal: 0.04,
  /** Fırtına Palası: yıldırımın hasarı (savuruş katı) ve en az aralığı */
  stormDmg: 1.2,
  stormGap: 0.25,
  /** Diken Zırhı'nın yarıçapı */
  thornR: 118,
  /** Ruh Zırhı: bu payın altına inince, şu kadar saniyede bir */
  spiritAt: 0.3,
  spiritCd: 60,
  galeSec: 2.2,
  /** Sıyrılınca dokunulmaz kalınan süre */
  slip: 0.35,
  /** Kiraz Katanası: ikinci kesiğe kalan süre */
  petalGap: 0.05,
  /** Dağ Çekici: darbenin yarıçapı, menzilin neresine indiği, itmesi */
  slamR: 80,
  slamAt: 0.8,
  slamKnock: 0.3,
} as const;

/** Bozuk ya da eski kayıttan geçerli olanlar alınır. */
export function parseBag(raw: unknown): Bag {
  const b = newBag();
  if (typeof raw !== 'object' || raw === null) return b;
  const q = raw as Record<string, unknown>;
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const int = (v: unknown, max: number): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
  const read = (v: unknown): Item | null => {
    if (typeof v !== 'object' || v === null) return null;
    const o = v as Record<string, unknown>;
    if (!GEAR.some((g) => g.id === o.id)) return null;
    const r = int(o.r, TOP);
    const a = [...new Set(list(o.a))].filter((x): x is AffixId => AFFIXES.includes(x as AffixId));
    const it: Item = { id: o.id as GearId, r, a: a.slice(0, EXTRA[r]) };
    if (o.n === true) it.n = true;
    return it;
  };
  b.list = list(q.list)
    .map(read)
    .filter((x) => x !== null)
    // Çanta doluyken çıkarılan ya da değişen eşya sığmaz diye yitmesin
    .slice(0, BAG_MAX + SLOTS.length);
  b.worn = SLOTS.map((_, s) => {
    const it = read(list(q.worn)[s]);
    return it && slotOf(it) === s ? it : null;
  });
  b.lv = SLOTS.map((_, s) => int(list(q.lv)[s], SLOT_MAX));
  b.since = int(q.since, SURE);
  // Eski kayıtta maske yok: eldekiler bilinir
  b.seen = [...b.list, ...b.worn].reduce((m, it) => m | (it ? bladeBit(it.id) : 0), int(q.seen, 63));
  b.armed = q.armed === true;
  b.got = int(q.got, 1e9);
  b.fused = int(q.fused, 1e9);
  return b;
}
