import { FORMS, NO_BONUS, type Bonus, type FormId } from '../gear';
import { CHAIN, HUNT } from '../lands';
import {
  BOLT,
  CARDS,
  CARD_INDEX,
  DASH,
  FORGE,
  E,
  EVO,
  ORBIT,
  PLAYER,
  SLASH,
  SOULS,
  WAVE,
  type BossId,
  type CardId,
  type EvoId,
  type ForgeId,
} from '../config';

export type ForgeLevels = Record<ForgeId, number>;
export const NO_FORGE = Object.fromEntries(FORGE.map((f) => [f.id, 0])) as ForgeLevels;

/** Kartlar + kalıcı güçlerden çıkan, simülasyonun okuduğu değerler. */
export class Stats {
  dmg = 1;
  crit: number = SLASH.crit;
  slashDmg: number = SLASH.dmg;
  slashCd: number = SLASH.cd;
  reach: number = SLASH.reach;
  crescents = 1;
  finDmg: number = SLASH.finDmg;
  finReach: number = SLASH.finReach;
  waveN = 0;
  waveDmg = 0;
  boltN = 0;
  boltCd: number = BOLT.cd;
  boltDmg = 0;
  orbitN = 0;
  orbitDmg = 0;
  maxHp: number = PLAYER.hp;
  regen = 0;
  /** Alınan hasarın azalan payı */
  armor = 0;
  spd: number = PLAYER.spd;
  magnet: number = PLAYER.magnet;
  dashCd: number = DASH.cd;
  dashDmg = 1;
  dashMax = 1;
  gold = 1;
  readonly evo: Record<EvoId, boolean> = {
    storm: false,
    judge: false,
    bastion: false,
    cyclone: false,
    thousand: false,
    phantom: false,
  };
  // Ruhların etkileri (0 = yok)
  pull = 0;
  quake = 0;
  web = 0;
  feast = 0;
  trail = 0;
  shade = 0;
  ultNeed = 1;
  ultDmg = 1;
  critMul: number = SLASH.critMul;
  /** Gölge zinciri (Açık Dünya) */
  chainDmg = 0;
  chainHaste = 1;
  /** Deneyim ve öz çarpanı */
  xp = 1;
  /** Kuşanılan eşyaların etkileri */
  g: Readonly<Bonus> = NO_BONUS;
  /** Eldeki silahın savruluşu */
  form: (typeof FORMS)[FormId] = FORMS.sword;

  /** Tek hedefe saniyede yaklaşık hasar: bekçinin canı ve yerin tehlike rengi buna bakar. */
  get dps(): number {
    const hit = this.slashDmg * (1 + Math.min(1, this.crit) * (this.critMul - 1));
    const n = this.crescents + this.shade + (this.evo.thousand ? EVO.flurryN * EVO.flurryDmg : 0);
    const m = this.form.combo;
    // Çekicin yeri sarsan darbesi, katananın ikinci kesiği
    const more = this.g.maul * 0.8 + this.g.petal * 0.8;
    const blade = (hit * (n + more) * (m - 1 + this.finDmg)) / m / this.slashCd;
    const wind = this.evo.cyclone
      ? (hit * EVO.cycloneDmg * EVO.cycloneSec) / EVO.cycloneTick / (m * this.slashCd)
      : 0;
    const wave = (this.waveDmg * (this.waveN > 0 ? 1.6 : 0)) / WAVE.cd;
    const bolt = this.boltN > 0 ? (this.boltDmg * this.boltN) / this.boltCd : 0;
    return blade + wind * 0.6 + wave + bolt + this.orbitN * this.orbitDmg * 0.7;
  }

  /** `souls`: düşman türüne göre ruh seviyesi (0..3); `dmg`: günün savaşının hasar çarpanı */
  derive(
    picks: ArrayLike<number>,
    forge: ForgeLevels,
    souls: ArrayLike<number> = [],
    dmg = 1,
    /** Açık Dünya: şövalyenin seviyesi ve yutulan güçler */
    grown?: { lv: number; sl: readonly number[] },
    g: Readonly<Bonus> = NO_BONUS,
    form: FormId = 'sword',
  ): void {
    this.g = g;
    const F = (this.form = FORMS[form]);
    for (const k in this.evo) this.evo[k as EvoId] = (picks[CARD_INDEX[k as EvoId]] ?? 0) > 0;
    const soul = (id: BossId, w = false): number => {
      const lv = souls[E[id]] ?? 0;
      return lv > 0 ? ((w ? SOULS[id].w : SOULS[id].v)?.[lv - 1] ?? 0) : 0;
    };
    const c = (id: CardId): number => picks[CARD_INDEX[id]] * CARDS[CARD_INDEX[id]].per;
    const f = (id: ForgeId): number => forge[id] * (FORGE.find((x) => x.id === id)?.per ?? 0);
    const [might, vigor, swift, guard, keen, rune] = grown?.sl ?? [0, 0, 0, 0, 0, 0];
    const lv = (grown?.lv ?? 1) - 1;
    if (grown) dmg *= Math.pow(HUNT.lvDmg, lv) * Math.pow(HUNT.might, might);
    // Rün gücü rün kartlarını, ultiyi ve zinciri büyütür
    const magic = Math.pow(HUNT.rune, rune) * (1 + g.rune);
    this.dmg = (1 + c('edge')) * (1 + f('dmg') / 100) * (1 + g.dmg) * dmg;
    this.crit = SLASH.crit + c('crit') + f('crit') / 100 + g.crit + 0.25 * (1 - Math.pow(0.96, keen));
    this.critMul = SLASH.critMul + HUNT.keen * keen;
    this.slashDmg = SLASH.dmg * this.dmg * F.dmg;
    this.slashCd = (SLASH.cd * F.cd) / (1 + c('swift') + g.haste + 0.6 * (1 - Math.pow(0.975, swift)));
    this.reach = SLASH.reach * F.reach * (1 + c('reach') + g.reach);
    this.crescents = 1 + c('twin');
    this.finDmg = SLASH.finDmg * (1 + c('whirl') + soul('chainbreaker') / 100);
    this.finReach = SLASH.finReach + 0.06 * picks[CARD_INDEX.whirl];
    this.waveN = c('wave');
    this.waveDmg = (WAVE.dmg + WAVE.perLv * this.waveN) * this.dmg * magic;
    this.boltN = c('bolt');
    this.boltCd = BOLT.cd - BOLT.cdPerLv * this.boltN;
    this.boltDmg =
      (BOLT.dmg + BOLT.perLv * this.boltN) * this.dmg * magic * (this.evo.judge ? EVO.judgeDmg : 1);
    this.orbitN = c('orbit') > 0 ? 1 + c('orbit') : 0;
    this.orbitDmg = (ORBIT.dmg + ORBIT.perLv * c('orbit')) * this.dmg * magic;
    this.maxHp = PLAYER.hp + c('vigor') + f('hp') + g.hp;
    this.regen = c('regen') + g.regen;
    this.armor = Math.min(0.62, c('armor') + g.armor + (f('armor') + soul('golem', true)) / 100);
    if (grown) {
      const k = Math.pow(HUNT.lvHp, lv) * Math.pow(HUNT.vigor, vigor);
      this.maxHp = Math.round(this.maxHp * k);
      this.regen *= k;
      this.armor = 1 - (1 - this.armor) * (0.5 + 0.5 * Math.pow(0.97, guard));
    }
    this.spd = PLAYER.spd * (1 + c('boots') + f('spd') / 100 + g.spd + 0.22 * (1 - Math.pow(0.97, swift)));
    this.magnet = PLAYER.magnet * (1 + c('magnet') + f('magnet') / 100 + g.magnet);
    this.dashCd =
      DASH.cd / (1 + c('dash') + soul('terror', true) / 100 + g.dash) / (this.evo.phantom ? 1.3 : 1);
    this.dashMax = 1 + soul('terror');
    this.dashDmg = 1 + picks[CARD_INDEX.dash] * 0.35;
    this.gold = (1 + f('gold') / 100) * (1 + g.gold + g.coin);
    this.xp = 1 + g.hunter;
    this.pull = soul('chainbreaker');
    this.quake = soul('golem') * this.dmg;
    this.web = soul('brood') / 100;
    this.feast = soul('witch');
    this.trail = soul('cerberus') * this.dmg;
    this.shade = soul('twin') / 100;
    this.ultNeed = 1 - soul('king') / 100;
    this.ultDmg = (1 + soul('king') / 100) * (grown ? 0.55 : 1) * Math.sqrt(magic);
    this.chainDmg = SLASH.dmg * this.dmg * CHAIN.dmg * magic;
    this.chainHaste = 1 + c('dash') * 0.5;
  }
}
