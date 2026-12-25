import { Pool } from '../../../src/systems/Pools';
import { EventBuf } from '../../../src/systems/Events';
import { Rng } from '../../../src/systems/Rng';
import { SpatialHash } from '../../../src/systems/SpatialHash';
import {
  bonusOf,
  GEARED,
  bladeBit,
  FORM_IDS,
  formOf,
  makeItem,
  newBonus,
  pickGear,
  rollRarity,
  slotOf,
  type Item,
  type FormId,
  type Source,
  SUIT_GIFT,
} from '../gear';
import { DAY, essNeed, fellGuards, guardOf, HUNT, huntXp, newHunt, type HuntSave } from '../lands';
import { DUEL, FURY, type ModeId } from '../modes';
import {
  AI,
  ALLY,
  ARENA,
  BOSS_AT,
  CARDS,
  CARD_INDEX,
  CHEST,
  COMBO,
  DASH,
  E,
  ENEMIES,
  EVO,
  LIMITS,
  MOON,
  PLAYER,
  REROLL,
  RISE,
  SOUL,
  SPAWN,
  ULT,
  ULT_ARM,
  soulLevel,
  type AllyId,
  type BossId,
  type CardId,
} from '../config';
import { Ally, callAlly, raise, stepAlly } from './ally';
import { trail, updateZones } from './bosses';
import { full, take, xpNeed } from './cards';
import { duelOrder, pickBosses, pickCast, type Cast } from './cast';
import { cast as throwChain, Chain, stepChain } from './chain';
import {
  area,
  kill,
  rift,
  scatter,
  strike,
  updateCombo,
  updateFuses,
  updateShots,
  updateStorms,
  updateWeapons,
} from './combat';
import { dropAt, newTorches, updateDrops, updateTorches } from './drops';
import { updateEnemies, updateSpawner } from './enemies';
import { DmgText, Enemy, Fx, Gem, Player, Shot, Zone, type Torch } from './entities';
import { EV } from './events';
import { flash, ring, sparks, updateFx } from './fx';
import { landFor, type Land } from './land';
import { NO_FORGE, Stats, type ForgeLevels } from './stats';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Koşunun ayarları: günün savaşı ve Kızıl Ay bunlarla değişir (hepsi çarpan). */
export interface Mods {
  foeHp: number;
  foeSpd: number;
  foeDmg: number;
  /** Kapılardan çıkan sayı */
  rate: number;
  /** Şampiyonların aralığı */
  elite: number;
  /** Hazine iblisinin aralığı */
  goblin: number;
  dmg: number;
  xp: number;
  gold: number;
  heal: number;
  ult: number;
}
export const NO_MODS: Mods = {
  foeHp: 1,
  foeSpd: 1,
  foeDmg: 1,
  rate: 1,
  elite: 1,
  goblin: 1,
  dmg: 1,
  xp: 1,
  gold: 1,
  heal: 1,
  ult: 1,
};

/** Koşu nasıl kurulur; verilmeyenler tohumdan seçilir. */
export interface Setup {
  forge?: ForgeLevels;
  mode?: ModeId;
  cast?: Cast;
  bosses?: readonly BossId[];
  /** Kuşanılan ruhlar ve seviyeleri */
  souls?: Partial<Record<BossId, number>>;
  /** Boss'lar bu koşudan önce kaç kez devrildi: alınan ruhun seviyesi buna bakar */
  kills?: Partial<Record<BossId, number>>;
  /** Henüz açılmamış kartlar */
  locked?: readonly CardId[];
  /** Koşuya bu kartlarla başlanır */
  start?: readonly CardId[];
  moon?: number;
  mods?: Partial<Mods>;
  /** Açık Dünya: kaldığı yerden sürer */
  hunt?: HuntSave;
  /** Resmi inmiş mi: inmemiş canavar sahaya çıkmaz */
  ready?: (type: number) => boolean;
  /** Aynada savaşan şövalye çizilemiyorsa bekçi olmaz */
  noTwin?: boolean;
  /** Kuşanılan eşyalar ve yuva seviyeleri; `first`: hiç eşyası olmayana ilk şampiyondan kesin düşer */
  gear?: { worn: readonly (Item | null)[]; lv: readonly number[]; first?: boolean; seen?: number };
  /** Koleksiyondaki kıyafet sayısı: her biri kalıcı küçük bir güç */
  suits?: number;
  /** Ultinin baştaki dolumu (0..1): ilk koşuda oyuncu onu çabuk tatsın */
  ult?: number;
  /** Seçilmiş gölge yoldaş; yoksa koşuda ilk devrilen boss'unki kalkar */
  ally?: { id: AllyId; lv: number };
  /** Gölgenin resmi indi mi */
  allyReady?: (id: AllyId) => boolean;
}

/** Ultinin darbesinde yayılan halka: silahın ışığında */
const ULT_RING: Record<FormId, number> = {
  sword: 0x7df3ff,
  katana: 0xff8fc0,
  scythe: 0x58f0a0,
  hammer: 0xffb040,
};

/** Saf (Phaser'sız) simülasyon. Çizim, ses ve his yalnızca bunu okur. */
export class World {
  readonly rng: Rng;
  readonly forge: ForgeLevels;
  readonly mode: ModeId;
  readonly cast: Cast;
  /** Boss sırası */
  readonly order: readonly BossId[];
  readonly moon: number;
  readonly mods: Mods;
  t = 0;
  kills = 0;
  gold = 0;
  over = false;
  /** Bekleyen yükseltme sayısı (seviye + sandık) */
  pending = 0;
  killer = -1;
  champion = false;
  bossKills = 0;
  /** Son boss'un devrildiği an (sn) */
  bossDown = 0;

  comboN = 0;
  comboT = 0;
  comboNext: number = COMBO.first;
  comboBest = 0;
  burst = 0;

  /** Ulti: dolum 0..1, süren ultinin geçen süresi (yoksa -1), kaç kez kullanıldı */
  ult = 0;
  ultT = -1;
  ultUses = 0;
  /** Açılıştaki halka çıktı mı */
  woken = false;
  /** Katananın ultisinden kalan hız (sn) */
  rageT = 0;
  /** Tırpanın ultisinde biçilenlerin yeri [x, y, …]: ruhları şövalyeye uçar, çizim boşaltır */
  readonly reaped: number[] = [];

  boss: Enemy | null = null;
  bossIdx = 0;
  bossAt = 0;
  nextBoss: number = BOSS_AT[0];
  nextElite: number = SPAWN.eliteFirst;
  nextRush: number = SPAWN.rushFirst;
  nextGold: number = AI.goldFirst;
  spawnAcc = 0;

  /** 3 Dakika: süre doldu. Boss Yarışı: devrilen boss sayısı ve molanın kalanı */
  done = false;
  round = 0;
  restT = 0;

  /** Görünen alanın yarısı; düşük kalitede parçacık ve düşman azalır */
  viewHW = 270;
  viewHH = 480;
  fxScale = 1;
  cap: number = LIMITS.enemies - 30;
  /** Resmi inmiş mi: inmemiş canavar kapıdan çıkmaz */
  ready: (type: number) => boolean = () => true;

  // ---------- Ruhlar ----------
  /** Düşman türüne göre bu koşuda işleyen ruh seviyesi */
  readonly souls = new Uint8Array(ENEMIES.length);
  private readonly soulKills: Partial<Record<BossId, number>>;
  readonly webR = SOUL.webR;
  quake = false;
  private feastN = 0;
  private trailT = 0;
  /** Gölge ikizin son savuruşu: yeri, açısı, üstünden geçen süre */
  shadeX = 0;
  shadeY = 0;
  shadeA = 0;
  shadeT = 9;

  // ---------- Evrimler ----------
  /** Bin Kesik: sırada bekleyen kesik ve sayacı */
  flurry = 0;
  flurryT = 0;
  /** Hayalet Adım'ın yarığı: iki ucu ve kalan süresi */
  readonly riftAt: [number, number, number, number] = [0, 0, 0, 0];
  riftT = 0;

  // ---------- Eşyalar ----------
  /** Yuva başına kuşanılan ve yuvanın seviyesi */
  readonly worn: (Item | null)[] = [null, null, null, null];
  readonly slotLv = [0, 0, 0, 0];
  /** Bu koşuda düşenler (yerdekiler de) ve alınanlar */
  readonly finds: Item[] = [];
  readonly loot: Item[] = [];
  private bonus = newBonus();
  private readonly suits: number;
  private first: boolean;
  /** Bugüne dek bulunan silahlar: yenileri daha sık düşer */
  private seen: number;
  /** Kale Zırhı'nın kalkanının dolmasına, Ruh Zırhı'nın dinlenmesine, Rüzgâr Botu'nun esintisine kalan (sn) */
  guardT = 0;
  mendT = 0;
  galeT = 0;
  /** Fırtına Palası: düşmeyi bekleyen yıldırımların yeri ve sayacı */
  readonly storms: number[] = [];
  stormT = 0;
  /** Diken Zırhı bu adımda savrulacak */
  spike = false;
  private fangN = 0;

  // ---------- Kartlar ----------
  /** Seçime girebilen kartlar */
  readonly open: boolean[];
  /** Bir sonraki seçimde kesin çıkacak kart (yeni açılan) */
  fresh = -1;
  /** Kalan kart yenileme hakkı */
  rolls: number = REROLL.first;
  /** Açılmayı bekleyen ikramiyeli sandıklar: içindeki kartlar */
  readonly jackpots: number[][] = [];

  /** Hedefler ve günlük görevler için sayaçlar */
  readonly tally = {
    dash: 0,
    ult: 0,
    gold: 0,
    elites: 0,
    chests: 0,
    torches: 0,
    evos: 0,
    combos: 0,
    dashes: 0,
    hurts: 0,
    eaten: 0,
    happens: 0,
    seals: 0,
    grown: 0,
  };
  readonly byType = new Uint16Array(ENEMIES.length);
  /** Ağın içindeyken hız çarpanı */
  sticky = 1;
  /** Bekleyen küçük patlamalar */
  readonly fuses: number[] = [];
  /** Diriliş sürüyor: dünya bekler. Geçen süre (yoksa -1) */
  riseT = -1;
  /** Altınla dirilindi: koşuda bir kez */
  second = false;
  /** Boss sonrası temizlik sürüyor: ölenler bölünmez */
  sweeping = false;

  // ---------- Açık Dünya ----------
  /** İçinde bulunulan diyar; öteki modlarda yoktur */
  land: Land | null = null;
  /** Kalıcı ilerleme: kayda buradan yazılır */
  readonly hunt: HuntSave | null = null;
  readonly chain = new Chain();
  // ---------- Gölge yoldaş ----------
  readonly ally = new Ally();
  allyReady: (id: AllyId) => boolean = () => true;
  private readonly noTwin: boolean;

  readonly p = new Player();
  readonly st = new Stats();
  readonly picks = new Uint8Array(CARDS.length);
  readonly torches: Torch[] = newTorches();
  readonly enemies = new Pool(LIMITS.enemies, () => new Enemy());
  readonly shots = new Pool(LIMITS.shots, () => new Shot());
  readonly gems = new Pool(LIMITS.gems, () => new Gem());
  readonly fx = new Pool(LIMITS.fx, () => new Fx());
  readonly texts = new Pool(LIMITS.texts, () => new DmgText());
  readonly zones = new Pool(LIMITS.zones, () => new Zone());
  readonly hash = new SpatialHash(64, LIMITS.enemies);
  readonly ev = new EventBuf();
  readonly qa = new Int32Array(512);
  readonly qb = new Int32Array(256);
  private readonly c = { x: 0, y: 0 };

  constructor(seed?: number, set: Setup = {}) {
    this.rng = new Rng(seed);
    const forge = (this.forge = set.forge ?? NO_FORGE);
    const mode = (this.mode = set.mode ?? 'war');
    this.cast = set.cast ?? pickCast(this.rng);
    this.soulKills = { ...set.kills };
    this.order = set.bosses ?? (mode === 'boss' ? duelOrder(this.rng) : pickBosses(this.rng, this.soulKills));
    const m = (this.moon = set.moon ?? 0);
    const mods = (this.mods = { ...NO_MODS, ...set.mods });
    mods.foeHp *= 1 + m * MOON.hp;
    mods.rate *= 1 + m * MOON.rate;
    mods.foeDmg *= 1 + m * MOON.dmg;
    mods.gold *= 1 + m * MOON.gold;
    if (m >= MOON.heal) mods.heal *= 0.5;
    if (m >= MOON.elite) mods.elite *= 0.65;
    for (const id in set.souls) this.souls[E[id as BossId]] = set.souls[id as BossId] ?? 0;
    this.open = CARDS.map((c) => !set.locked?.includes(c.id));
    this.nextGold *= mods.goblin;
    this.noTwin = set.noTwin === true;
    if (set.ready) this.ready = set.ready;
    if (set.allyReady) this.allyReady = set.allyReady;
    if (set.ally) {
      this.ally.type = E[set.ally.id];
      this.ally.lv = set.ally.lv;
    }
    this.suits = set.suits ?? 0;
    this.ult = set.ult ?? 0;
    this.first = set.gear?.first === true;
    this.seen = set.gear?.seen ?? -1;
    this.fitOut(set.gear?.worn ?? this.worn, set.gear?.lv ?? this.slotLv);
    if (mode === 'hunt') {
      const h = (this.hunt = structuredClone(set.hunt ?? newHunt()));
      CARDS.forEach((c, i) => (this.picks[i] = Math.min(c.max, h.cards[c.id] ?? 0)));
      this.p.lv = h.lv;
      this.p.xp = h.xp;
      this.pending = h.wait;
      this.soulsOf(h.top);
    }
    this.derive();
    const p = this.p;
    p.y = 40;
    p.hp = p.maxHp = this.st.maxHp;
    p.dashN = this.st.dashMax;
    p.need = xpNeed(1);
    p.revives = forge.revive;
    callAlly(this);
    if (this.hunt) {
      p.need = huntXp(p.lv);
      this.nextBoss = this.nextElite = this.nextRush = Infinity;
      this.travel(this.hunt.at);
      return;
    }
    for (const id of set.start ?? []) take(this, CARD_INDEX[id]);
    if (mode === 'war') return;
    this.nextBoss = Infinity;
    this.pending = mode === 'fury' ? FURY.picks : DUEL.picks;
    this.nextElite = mode === 'fury' ? FURY.eliteFirst : Infinity;
    this.nextRush = mode === 'fury' ? FURY.rushFirst : Infinity;
    this.restT = mode === 'boss' ? DUEL.first : 0;
  }

  /** Ulti ve kombo patlamasında sayılan seviye: avda seviye zaten bütün hasarı büyütür */
  get lvl(): number {
    return this.hunt ? Math.min(6, this.p.lv) : this.p.lv;
  }

  /** Zorluk saati (sn): sürünün gücü ve kalabalığı buna bakar. */
  get age(): number {
    if (this.land) return this.land.level * 14;
    if (this.mode === 'fury') return FURY.from + this.t * FURY.speed;
    if (this.mode === 'boss') return DUEL.from + this.round * DUEL.perRound;
    return this.t;
  }
  get xpMul(): number {
    const k = this.mode === 'fury' ? FURY.xp : this.mode === 'boss' ? DUEL.xp : 1;
    return this.mods.xp * k * this.st.xp;
  }
  get healMul(): number {
    return this.mods.heal;
  }
  get webSlow(): number {
    return this.st.web;
  }

  /** Kartlar, demirhane ve ruhlardan çıkan değerleri yeniler. */
  derive(): void {
    this.st.derive(
      this.picks,
      this.forge,
      this.souls,
      this.mods.dmg,
      this.hunt ? { lv: this.p.lv, sl: this.hunt.sl } : undefined,
      this.bonus,
      formOf(this.worn[0]),
    );
    this.st.gold *= this.mods.gold;
  }

  // ---------- Eşyalar ----------
  private fitOut(worn: readonly (Item | null)[], lv: readonly number[]): void {
    worn.forEach((it, s) => (this.worn[s] = it ? { ...it, a: [...it.a] } : null));
    lv.forEach((n, s) => (this.slotLv[s] = n));
    this.bonus = bonusOf(this.worn, this.slotLv);
    this.bonus.dmg += this.suits * SUIT_GIFT.dmg;
    this.bonus.hp += this.suits * SUIT_GIFT.hp;
  }
  /** Çantada değişen kuşam sahaya yansır. */
  wear(worn: readonly (Item | null)[], lv: readonly number[]): void {
    this.fitOut(worn, lv);
    this.refit();
  }
  /** İyi eşyanın payını büyüten şans */
  private get luck(): number {
    return this.land ? Math.min(12, (this.land.tier - 1) * 0.7) : this.moon;
  }
  /** Yere bir eşya bırakır. */
  loose(x: number, y: number, from: Source, chance = 1): void {
    if (this.first && from === 'foe') chance = 1;
    if (chance < 1 && this.rng.next() >= chance) return;
    this.first = false;
    const it = makeItem(this.rng, rollRarity(this.rng, from, this.luck), pickGear(this.rng, this.seen));
    this.seen |= bladeBit(it.id);
    this.finds.push(it);
    dropAt(this, 6, x, y, this.finds.length - 1, 60, it.r, 0.5);
    this.ev.push(EV.FALLEN, x, y, it.r);
  }
  /** Eşya alındı: yuvası boşsa hemen kuşanılır. */
  gain(i: number): void {
    const it = this.finds[i];
    const { x, y } = this.p;
    this.loot.push(it);
    const s = slotOf(it);
    if (!this.worn[s]) this.wear(Object.assign([...this.worn], { [s]: it }), this.slotLv);
    this.ev.push(EV.ITEM, x, y, i);
  }
  /** Yerdeki eşyalar kalmasın: koşu ya da diyar biterken toplanır. */
  gather(): void {
    for (let i = this.gems.count - 1; i >= 0; i--) {
      const g = this.gems.items[i];
      if (g.kind !== 6) continue;
      const { v } = g;
      this.gems.release(g);
      this.gain(v);
    }
  }
  /** Kurt Dişi: belirli sayıda leş can verir. */
  bite(): void {
    const n = this.st.g.fang;
    if (n <= 0 || ++this.fangN < n) return;
    this.fangN = 0;
    const p = this.p;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * GEARED.fangHeal * this.healMul);
  }
  /** Eşyaların zamanla işleyen etkileri */
  private stepGear(dt: number): void {
    const { p, st } = this;
    if (this.guardT > 0) this.guardT -= dt;
    if (this.galeT > 0) this.galeT -= dt;
    if (this.rageT > 0) this.rageT -= dt;
    if (this.stormT > 0) this.stormT -= dt;
    if (this.mendT > 0) this.mendT -= dt;
    else if (st.g.spirit > 0 && p.hp > 0 && p.hp < p.maxHp * GEARED.spiritAt) {
      this.mendT = GEARED.spiritCd;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * st.g.spirit);
      ring(this, p.x, p.y, 170, 0x7dffb0, 0.5);
      sparks(this, p.x, p.y - 20, 0x7dffb0, 22, 220, 1.2);
      this.ev.push(EV.MEND, p.x, p.y);
    }
    if (!this.spike) return;
    this.spike = false;
    ring(this, p.x, p.y, GEARED.thornR * 1.1, 0xff5a6e, 0.36);
    area(this, p.x, p.y, GEARED.thornR, st.slashDmg * st.g.thorn, 0.22);
  }

  // ---------- Açık Dünya ----------
  /** Devrilen bekçilerin ruhları avda her zaman işler. */
  private soulsOf(top: number): void {
    const n = fellGuards(top);
    for (const id in n) {
      const k = n[id as BossId]!;
      this.soulKills[id as BossId] = Math.max(this.soulKills[id as BossId] ?? 0, k);
      this.souls[E[id as BossId]] = Math.max(this.souls[E[id as BossId]], soulLevel(k));
    }
  }
  /** Bu diyarın bekçisi */
  get guardian(): BossId {
    const id = guardOf(this.land?.tier ?? 1);
    return id === 'twin' && this.noTwin ? 'terror' : id;
  }
  /** Diyara varış: harita kurulur, şövalye kampta belirir. */
  travel(tier: number): void {
    const h = this.hunt!;
    h.at = Math.max(1, Math.min(h.top, tier));
    this.land = landFor(h.at, h.top, h.seals);
    this.home();
  }
  /** Kampa dönüş; düşen de burada kalkar. Hiçbir şey yitirilmez. */
  home(): void {
    const p = this.p;
    this.gather();
    this.enemies.releaseAll();
    this.shots.releaseAll();
    this.zones.releaseAll();
    this.gems.releaseAll();
    this.fuses.length = 0;
    this.chain.act = 0;
    this.chain.held.length = 0;
    this.boss = null;
    this.over = false;
    this.ultT = this.riseT = -1;
    this.sticky = 1;
    this.comboN = 0;
    // Yarıda kalan dövüş baştan, bozulan harita yeniden kurulur
    const l = this.land!;
    if (l.lair.state === 'fight') l.lair.state = 'ready';
    p.x = 0;
    p.y = 96;
    p.hp = p.maxHp = this.st.maxHp;
    p.dashT = p.inv = 0;
    p.safe = 0.5;
    p.revives = this.forge.revive;
    this.land = l.fresh();
    this.land.scan(this);
    callAlly(this);
    this.ev.push(EV.HOME, p.x, p.y, l.tier);
  }
  /** Avın özü: bir güç dolunca seviyesi artar. */
  feed(s: number, n: number): void {
    const h = this.hunt;
    if (!h) return;
    h.ess[s] += n;
    let up = 0;
    while (h.ess[s] >= essNeed(h.sl[s])) {
      h.ess[s] -= essNeed(h.sl[s]);
      h.sl[s]++;
      up++;
    }
    if (!up) return;
    this.tally.grown += up;
    this.refit();
    this.ev.push(EV.GROW, this.p.x, this.p.y, s);
  }
  /** Altınla alınan güç seviyesi */
  raise(s: number): void {
    this.hunt!.sl[s]++;
    this.refit();
    this.ev.push(EV.GROW, this.p.x, this.p.y, s);
  }
  /** Güçlenince can, oranı bozulmadan büyür. */
  private refit(): void {
    const p = this.p;
    const k = p.hp / p.maxHp;
    this.derive();
    p.maxHp = this.st.maxHp;
    p.hp = p.maxHp * k;
  }
  /** Kalıcı ilerlemenin son hâli (kayda yazılacak kopya). */
  record(): HuntSave {
    const h = this.hunt!;
    h.lv = this.p.lv;
    h.xp = Math.round(this.p.xp);
    h.wait = this.pending;
    CARDS.forEach((c, i) => {
      if (this.picks[i]) h.cards[c.id] = this.picks[i];
    });
    if (this.land && h.at === h.top) h.seals = this.land.seals.map((s) => s.done);
    return structuredClone(h);
  }
  /** Bekçi devrildi: yeni diyar açılır, ruhu kalıcı olur. */
  advance(): void {
    const h = this.hunt!;
    this.land!.fell(this);
    if (h.at !== h.top) return;
    h.top++;
    h.seals = [false, false, false];
    this.soulsOf(h.top);
    this.refit();
  }
  throwChain(ix: number, iy: number): boolean {
    return throwChain(this, ix, iy);
  }

  /** Devrilen boss'un ruhu bu koşunun sonuna dek işler; yanında gölge yoksa bedeninden gölgesi kalkar. */
  absorb(type: number, x: number, y: number): void {
    const id = ENEMIES[type].id as BossId;
    const n = (this.soulKills[id] = (this.soulKills[id] ?? 0) + 1);
    this.souls[type] = Math.max(this.souls[type], soulLevel(n));
    this.derive();
    this.p.dashN = Math.max(this.p.dashN, this.st.dashMax);
    this.ev.push(EV.SOUL, this.p.x, this.p.y, type);
    this.rolls = Math.min(REROLL.max, this.rolls + REROLL.boss);
    const { ally } = this;
    if (ally.type === type) ally.lv = Math.max(ally.lv, Math.min(3, soulLevel(n)));
    else if (ally.type < 0) {
      raise(this, type, soulLevel(n), x, y, ALLY.wake);
      ally.fresh = true;
    }
  }

  /** Sandıktan kaç yükseltme çıkacağı */
  chest(least = 1): number {
    const r = this.rng.next();
    return Math.max(least, r < CHEST.five ? 5 : r < CHEST.five + CHEST.three ? 3 : 1);
  }

  /** Kan Cadısı'nın ruhu: belirli sayıda leş can verir. */
  feast(): void {
    if (this.st.feast <= 0 || ++this.feastN < this.st.feast) return;
    this.feastN = 0;
    this.p.hp = Math.min(this.p.maxHp, this.p.hp + (this.land ? this.p.maxHp * 0.02 : 3));
  }

  /** Düşman hasarı zamanla artar. */
  get dmgMul(): number {
    if (this.land)
      return (
        this.mods.foeDmg *
        HUNT.bite *
        (this.boss ? HUNT.guardBite : 1) *
        (1 + (DAY.bite - 1) * this.land.night) *
        Math.pow(HUNT.dmg, this.land.level - 1)
      );
    const t = this.age;
    // Sonsuz sürünün sertleşmesi: Boss Yarışı'nın kendi eğrisi var
    const late = this.mode === 'boss' ? 0 : Math.max(0, t - SPAWN.endless);
    const k = this.mods.foeDmg * (this.mode === 'fury' ? FURY.dmg : 1);
    return k * (1 + t * SPAWN.dmgPerSec + late * late * SPAWN.dmgLate);
  }

  /** Arena sınırına sığdırır; dönen nesne her çağrıda aynıdır. */
  clamp(x: number, y: number, r: number): { x: number; y: number } {
    const l = this.land;
    if (l) {
      this.c.x = x;
      this.c.y = y;
      if (l.lair.state !== 'fight') return this.c;
      // Bekçinin ateş çemberi
      const dx = x - l.lair.x;
      const dy = y - l.lair.y;
      const d = Math.hypot(dx, dy);
      const m = HUNT.ringR - r;
      if (d > m) {
        this.c.x = l.lair.x + (dx / d) * m;
        this.c.y = l.lair.y + (dy / d) * m;
      }
      return this.c;
    }
    this.c.x = clamp(x, -ARENA.hw + r, ARENA.hw - r);
    this.c.y = clamp(y, -ARENA.hh + r, ARENA.hh - r * 0.6);
    return this.c;
  }

  inside(x: number, y: number, slack = 0): boolean {
    const l = this.land;
    if (l) return l.lair.state !== 'fight' || Math.hypot(x - l.lair.x, y - l.lair.y) < HUNT.ringR + slack;
    return Math.abs(x) < ARENA.hw + slack && Math.abs(y) < ARENA.hh + slack;
  }

  /** Ekrandaki rastgele bir düşman. */
  visibleEnemy(): Enemy | null {
    const en = this.enemies;
    if (en.count === 0) return null;
    const s = this.rng.int(en.count);
    for (let k = 0; k < en.count; k++) {
      const e = en.items[(s + k) % en.count];
      if (e.enter > 0) continue;
      if (Math.abs(e.x - this.p.x) < this.viewHW && Math.abs(e.y - this.p.y) < this.viewHH - 40) return e;
    }
    return null;
  }

  /** Boss ölünce saha temizlenir, kristaller toplanır. */
  sweep(except: Enemy): void {
    this.hush();
    this.sweeping = true;
    for (let i = this.enemies.count - 1; i >= 0; i--) {
      const e = this.enemies.items[i];
      if (e && e !== except && !e.elite && e.type !== E.gold) {
        const dx = e.x - except.x;
        const dy = e.y - except.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 420) kill(this, e, dx / d, dy / d);
      }
    }
    this.sweeping = false;
    for (let i = 0; i < this.gems.count; i++)
      if (this.gems.items[i].kind !== 4 && this.gems.items[i].kind !== 6) this.gems.items[i].pull = true;
  }

  /** Düşman ateşini ve yerdeki tehlikeleri siler. */
  private hush(): void {
    for (let i = this.shots.count - 1; i >= 0; i--) {
      const k = this.shots.items[i].kind;
      if (k === 1 || k > 2) this.shots.release(this.shots.items[i]);
    }
    for (let i = this.zones.count - 1; i >= 0; i--)
      if (this.zones.items[i].kind !== 6) this.zones.release(this.zones.items[i]);
    this.sticky = 1;
  }

  /** Atılma: hareket yönüne kısa, dokunulmaz sıçrayış. */
  dash(ix: number, iy: number): boolean {
    const p = this.p;
    if (p.dashN < 1 || p.dashT > 0 || this.over || this.chain.act === 3) return false;
    const m = Math.hypot(ix, iy);
    p.dashX = m > 0.1 ? ix / m : p.face;
    p.dashY = m > 0.1 ? iy / m : 0;
    p.dashT = DASH.sec;
    p.safe = DASH.safe;
    p.dashN--;
    if (p.dashCd <= 0) p.dashCd = this.st.dashCd;
    p.dashX0 = p.x;
    p.dashY0 = p.y;
    this.tally.dashes++;
    if (this.st.g.gale > 0) this.galeT = GEARED.galeSec;
    if (Math.abs(p.dashX) > 0.1) p.face = p.dashX > 0 ? 1 : -1;
    this.ev.push(EV.DASH, p.x, p.y);
    return true;
  }

  /** Ulti dolumu; `n` leş değerinde. */
  charge(n: number): void {
    if (this.ultT >= 0 || this.ult >= 1) return;
    const uses = this.land ? 1 : this.ultUses;
    this.ult += (n * this.mods.ult * (1 + this.st.g.tear)) / ((ULT.need + ULT.more * uses) * this.st.ultNeed);
    if (this.ult < 1) return;
    this.ult = 1;
    this.ev.push(EV.ULT_READY, this.p.x, this.p.y);
  }

  castUlt(): boolean {
    if (this.ult < 1 || this.ultT >= 0 || this.over) return false;
    this.ult = 0;
    this.ultT = 0;
    this.ultUses++;
    this.p.safe = ULT.total + 0.8;
    this.ev.push(EV.ULT, this.p.x, this.p.y, FORM_IDS.indexOf(this.form));
    return true;
  }

  /** Eldeki silahın duruşu */
  get form(): FormId {
    return formOf(this.worn[0]);
  }

  /** Dünya donmuşken ilerler; bütün hasar kesiklerin sonunda bir anda gelir. */
  private stepUlt(dt: number): void {
    const before = this.ultT;
    this.ultT += dt;
    updateFx(this, dt);
    if (before < ULT.hit && this.ultT >= ULT.hit) this.ultHit();
    if (this.ultT >= ULT.total) this.ultT = -1;
  }

  private ultHit(): void {
    const { p, st, form } = this;
    this.ev.push(EV.ULT_HIT, p.x, p.y, FORM_IDS.indexOf(form));
    ring(this, p.x, p.y, 620, ULT_RING[form], 0.6);
    const dmg =
      (ULT.dmg + ULT.perLv * this.lvl) * st.dmg * st.ultDmg * (form === 'sword' ? ULT_ARM.sword : 1);
    this.hush();
    const en = this.enemies;
    let feast = 0;
    for (let i = en.count - 1; i >= 0; i--) {
      const e = en.items[i];
      if (!e || Math.abs(e.x - p.x) > this.viewHW + 60 || Math.abs(e.y - p.y) > this.viewHH + 60) continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const boss = ENEMIES[e.type].ai === 'boss';
      const more = boss ? e.maxHp * ULT.boss * st.ultDmg : 0;
      strike(this, e, dmg + more, dx / d, dy / d, 0.2);
      if (form === 'scythe') {
        feast += boss ? ULT_ARM.boss : ULT_ARM.soul;
        if (this.reaped.length < 80) this.reaped.push(e.x, e.y);
      } else if (form === 'hammer' && e.active) e.daze = boss ? ULT_ARM.bossDaze : ULT_ARM.daze;
    }
    if (form === 'katana') this.rageT = ULT_ARM.rage;
    if (feast > 0) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * Math.min(ULT_ARM.feast, feast) * this.healMul);
  }

  step(dt: number, ix: number, iy: number): void {
    if (this.over) return;
    if (this.riseT >= 0) {
      this.stepRise(dt);
      return;
    }
    if (this.ultT >= 0) {
      this.stepUlt(dt);
      return;
    }
    const p = this.p;
    const st = this.st;
    this.t += dt;

    p.vx = ix * st.spd * this.sticky;
    p.vy = iy * st.spd * this.sticky;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.x += p.dashX * DASH.spd * dt;
      p.y += p.dashY * DASH.spd * dt;
      if (p.dashT <= 0 && st.evo.phantom) {
        this.riftAt[0] = p.dashX0;
        this.riftAt[1] = p.dashY0;
        this.riftAt[2] = p.x;
        this.riftAt[3] = p.y;
        this.riftT = EVO.riftDelay;
      }
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      // Savururken hedefe, yürürken gittiği yöne bakar
      if (p.slashT > p.slashDur + 0.12 && Math.abs(ix) > 0.08) p.face = ix > 0 ? 1 : -1;
    }
    p.moving = ix * ix + iy * iy > 0.01;
    this.land?.push(p, PLAYER.r);
    const c = this.clamp(p.x, p.y, PLAYER.r + 4);
    p.x = c.x;
    p.y = c.y;
    if (p.inv > 0) p.inv -= dt;
    if (p.safe > 0) p.safe -= dt;
    if (p.dashN < st.dashMax && (p.dashCd -= dt) <= 0) {
      p.dashN++;
      p.dashCd = p.dashN < st.dashMax ? st.dashCd : 0;
    }
    p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);
    this.stepGear(dt);
    this.shadeT += dt;
    if (st.trail > 0 && p.moving && (this.trailT -= dt) <= 0) {
      this.trailT = SOUL.trailGap;
      trail(this);
    }

    if (this.land) {
      this.hunt!.t += dt;
      this.land.update(this, dt);
    } else updateSpawner(this, dt);
    updateEnemies(this, dt);
    this.hash.clear();
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i];
      this.hash.insert(e.slot, e.x, e.y);
    }
    updateWeapons(this, dt);
    stepChain(this, dt);
    stepAlly(this, dt);
    if (this.riftT > 0 && (this.riftT -= dt) <= 0) rift(this);
    updateShots(this, dt);
    updateStorms(this);
    updateZones(this, dt);
    updateFuses(this, dt);
    updateCombo(this, dt);
    if (this.quake) {
      // Taş Muhafız'ın ruhu
      this.quake = false;
      ring(this, p.x, p.y, SOUL.quakeR * 1.1, 0x5ae0f0, 0.4);
      area(this, p.x, p.y, SOUL.quakeR, st.quake, 0.24);
      this.ev.push(EV.SLAM, p.x, p.y);
    }
    updateDrops(this, dt);
    updateTorches(this, dt);
    updateFx(this, dt);

    while (p.xp >= p.need) {
      p.xp -= p.need;
      p.lv++;
      p.need = this.hunt ? huntXp(p.lv) : xpNeed(p.lv);
      if (this.hunt) this.refit();
      // Avda bütün kartlar tamamsa seviye yalnız gücü büyütür
      if (!this.hunt || !full(this)) this.pending++;
      this.ev.push(EV.LEVEL, p.x, p.y, p.lv);
    }
    if (p.hp <= 0) this.fall();
    else if (this.mode === 'fury') this.clock(dt);
  }

  /** 3 Dakika'nın saati: son düzlükte haber verir, dolunca sürü dağılır. */
  private clock(dt: number): void {
    const left = FURY.sec - this.t;
    if (left <= FURY.last && left + dt > FURY.last) this.ev.push(EV.LAST, 0, 0);
    if (left > 0) return;
    for (let i = this.enemies.count - 1; i >= 0; i--) {
      const e = this.enemies.items[i];
      const dx = e.x - this.p.x;
      const dy = e.y - this.p.y;
      const d = Math.hypot(dx, dy) || 1;
      scatter(this, e, dx / d, dy / d);
    }
    this.shots.releaseAll();
    this.zones.releaseAll();
    ring(this, this.p.x, this.p.y, 620, 0xf0c76a, 0.7);
    // Süreyi tamamlayana bir eşya
    this.loose(this.p.x, this.p.y, 'boss');
    this.gather();
    this.over = this.done = true;
    this.ev.push(EV.TIMEUP, this.p.x, this.p.y);
  }

  private fall(): void {
    const p = this.p;
    p.hp = 0;
    p.dashT = 0;
    this.chain.act = 0;
    this.chain.prey = null;
    for (const e of this.chain.held.splice(0)) e.hook = false;
    if (p.revives > 0) {
      p.revives--;
      this.rise(0);
      return;
    }
    this.over = true;
    this.ev.push(EV.DEATH, p.x, p.y);
  }

  /** Düşen şövalye kalkar: dünya donar, ışık iner, sürü savrulur. `from` sahnenin başladığı an (sn). */
  rise(from: number): void {
    this.over = false;
    this.ultT = -1;
    this.riseT = from;
    this.hush();
    this.ev.push(EV.FALL, this.p.x, this.p.y);
  }

  private stepRise(dt: number): void {
    const p = this.p;
    const was = this.riseT;
    this.riseT += dt;
    updateFx(this, dt);
    if (was < RISE.hit && this.riseT >= RISE.hit) {
      ring(this, p.x, p.y, RISE.r, 0xffe2a0, 0.7);
      ring(this, p.x, p.y, RISE.r * 0.55, 0xfff6dc, 0.5);
      flash(this, p.x, p.y - 20, 7, 0xfff0b0, 0.45);
      for (let i = this.enemies.count - 1; i >= 0; i--) {
        const e = this.enemies.items[i];
        if (!e) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > RISE.r) continue;
        const share = ENEMIES[e.type].ai === 'boss' ? RISE.boss : RISE.share;
        strike(this, e, RISE.dmg * this.st.dmg + e.maxHp * share, dx / d, dy / d, 0.6);
      }
      // Rün de onunla uyanır
      this.ult = 1;
      this.ev.push(EV.REVIVE, p.x, p.y);
    }
    if (this.riseT >= RISE.hit) p.hp = p.maxHp * Math.min(1, (this.riseT - RISE.hit) / 0.6);
    if (this.riseT < RISE.total) return;
    this.riseT = -1;
    p.revived++;
    p.hp = p.maxHp;
    p.inv = 0;
    p.safe = RISE.safe;
  }
}
