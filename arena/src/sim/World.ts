import { Pool } from '../../../src/systems/Pools';
import { EventBuf } from '../../../src/systems/Events';
import { Rng } from '../../../src/systems/Rng';
import { SpatialHash } from '../../../src/systems/SpatialHash';
import { DUEL, FURY, type ModeId } from '../modes';
import {
  AI,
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
  RISE,
  SOUL,
  SPAWN,
  ULT,
  soulLevel,
  type BossId,
  type CardId,
} from '../config';
import { trail, updateZones } from './bosses';
import { take, xpNeed } from './cards';
import { duelOrder, pickBosses, pickCast, type Cast } from './cast';
import {
  area,
  kill,
  rift,
  scatter,
  strike,
  updateCombo,
  updateFuses,
  updateShots,
  updateWeapons,
} from './combat';
import { newTorches, updateDrops, updateTorches } from './drops';
import { updateEnemies, updateSpawner } from './enemies';
import { DmgText, Enemy, Fx, Gem, Player, Shot, Zone, type Torch } from './entities';
import { EV } from './events';
import { flash, ring, updateFx } from './fx';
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
}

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

  // ---------- Kartlar ----------
  /** Seçime girebilen kartlar */
  readonly open: boolean[];
  /** Bir sonraki seçimde kesin çıkacak kart (yeni açılan) */
  fresh = -1;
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
    this.derive();
    const p = this.p;
    p.y = 40;
    p.hp = p.maxHp = this.st.maxHp;
    p.dashN = this.st.dashMax;
    p.need = xpNeed(1);
    p.revives = forge.revive;
    for (const id of set.start ?? []) take(this, CARD_INDEX[id]);
    if (mode === 'war') return;
    this.nextBoss = Infinity;
    this.pending = mode === 'fury' ? FURY.picks : DUEL.picks;
    this.nextElite = mode === 'fury' ? FURY.eliteFirst : Infinity;
    this.nextRush = mode === 'fury' ? FURY.rushFirst : Infinity;
    this.restT = mode === 'boss' ? DUEL.first : 0;
  }

  /** Zorluk saati (sn): sürünün gücü ve kalabalığı buna bakar. */
  get age(): number {
    if (this.mode === 'fury') return FURY.from + this.t * FURY.speed;
    if (this.mode === 'boss') return DUEL.from + this.round * DUEL.perRound;
    return this.t;
  }
  get xpMul(): number {
    return this.mods.xp * (this.mode === 'fury' ? FURY.xp : this.mode === 'boss' ? DUEL.xp : 1);
  }
  get healMul(): number {
    return this.mods.heal;
  }
  get webSlow(): number {
    return this.st.web;
  }

  /** Kartlar, demirhane ve ruhlardan çıkan değerleri yeniler. */
  derive(): void {
    this.st.derive(this.picks, this.forge, this.souls, this.mods.dmg);
    this.st.gold *= this.mods.gold;
  }

  /** Devrilen boss'un ruhu bu koşunun sonuna dek işler. */
  absorb(type: number): void {
    const id = ENEMIES[type].id as BossId;
    const n = (this.soulKills[id] = (this.soulKills[id] ?? 0) + 1);
    this.souls[type] = Math.max(this.souls[type], soulLevel(n));
    this.derive();
    this.p.dashN = Math.max(this.p.dashN, this.st.dashMax);
    this.ev.push(EV.SOUL, this.p.x, this.p.y, type);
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
    this.p.hp = Math.min(this.p.maxHp, this.p.hp + 3);
  }

  /** Düşman hasarı zamanla artar. */
  get dmgMul(): number {
    const t = this.age;
    // Sonsuz sürünün sertleşmesi: Boss Yarışı'nın kendi eğrisi var
    const late = this.mode === 'boss' ? 0 : Math.max(0, t - SPAWN.endless);
    const k = this.mods.foeDmg * (this.mode === 'fury' ? FURY.dmg : 1);
    return k * (1 + t * SPAWN.dmgPerSec + late * late * SPAWN.dmgLate);
  }

  /** Arena sınırına sığdırır; dönen nesne her çağrıda aynıdır. */
  clamp(x: number, y: number, r: number): { x: number; y: number } {
    this.c.x = clamp(x, -ARENA.hw + r, ARENA.hw - r);
    this.c.y = clamp(y, -ARENA.hh + r, ARENA.hh - r * 0.6);
    return this.c;
  }

  inside(x: number, y: number, slack = 0): boolean {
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
      if (this.gems.items[i].kind !== 4) this.gems.items[i].pull = true;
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
    if (p.dashN < 1 || p.dashT > 0 || this.over) return false;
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
    if (Math.abs(p.dashX) > 0.1) p.face = p.dashX > 0 ? 1 : -1;
    this.ev.push(EV.DASH, p.x, p.y);
    return true;
  }

  /** Ulti dolumu; `n` leş değerinde. */
  charge(n: number): void {
    if (this.ultT >= 0 || this.ult >= 1) return;
    this.ult += (n * this.mods.ult) / ((ULT.need + ULT.more * this.ultUses) * this.st.ultNeed);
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
    this.ev.push(EV.ULT, this.p.x, this.p.y);
    return true;
  }

  /** Dünya donmuşken ilerler; bütün hasar kesiklerin sonunda bir anda gelir. */
  private stepUlt(dt: number): void {
    const before = this.ultT;
    this.ultT += dt;
    updateFx(this, dt);
    if (before < ULT.hit && this.ultT >= ULT.hit) {
      const p = this.p;
      this.ev.push(EV.ULT_HIT, p.x, p.y);
      ring(this, p.x, p.y, 620, 0x7df3ff, 0.6);
      const dmg = (ULT.dmg + ULT.perLv * p.lv) * this.st.dmg * this.st.ultDmg;
      this.hush();
      const en = this.enemies;
      for (let i = en.count - 1; i >= 0; i--) {
        const e = en.items[i];
        if (!e || Math.abs(e.x - p.x) > this.viewHW + 60 || Math.abs(e.y - p.y) > this.viewHH + 60) continue;
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const boss = ENEMIES[e.type].ai === 'boss';
        const more = boss ? e.maxHp * ULT.boss * this.st.ultDmg : 0;
        strike(this, e, dmg + more, dx / d, dy / d, 0.2);
      }
    }
    if (this.ultT >= ULT.total) this.ultT = -1;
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
    this.shadeT += dt;
    if (st.trail > 0 && p.moving && (this.trailT -= dt) <= 0) {
      this.trailT = SOUL.trailGap;
      trail(this);
    }

    updateSpawner(this, dt);
    updateEnemies(this, dt);
    this.hash.clear();
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i];
      this.hash.insert(e.slot, e.x, e.y);
    }
    updateWeapons(this, dt);
    if (this.riftT > 0 && (this.riftT -= dt) <= 0) rift(this);
    updateShots(this, dt);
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
      p.need = xpNeed(p.lv);
      this.pending++;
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
    this.over = this.done = true;
    this.ev.push(EV.TIMEUP, this.p.x, this.p.y);
  }

  private fall(): void {
    const p = this.p;
    p.hp = 0;
    p.dashT = 0;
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
