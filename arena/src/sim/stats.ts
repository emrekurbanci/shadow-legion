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

  /** `souls`: düşman türüne göre ruh seviyesi (0..3); `dmg`: günün savaşının hasar çarpanı */
  derive(picks: ArrayLike<number>, forge: ForgeLevels, souls: ArrayLike<number> = [], dmg = 1): void {
    for (const k in this.evo) this.evo[k as EvoId] = (picks[CARD_INDEX[k as EvoId]] ?? 0) > 0;
    const soul = (id: BossId, w = false): number => {
      const lv = souls[E[id]] ?? 0;
      return lv > 0 ? ((w ? SOULS[id].w : SOULS[id].v)?.[lv - 1] ?? 0) : 0;
    };
    const c = (id: CardId): number => picks[CARD_INDEX[id]] * CARDS[CARD_INDEX[id]].per;
    const f = (id: ForgeId): number => forge[id] * (FORGE.find((x) => x.id === id)?.per ?? 0);
    this.dmg = (1 + c('edge')) * (1 + f('dmg') / 100) * dmg;
    this.crit = SLASH.crit + c('crit') + f('crit') / 100;
    this.slashDmg = SLASH.dmg * this.dmg;
    this.slashCd = SLASH.cd / (1 + c('swift'));
    this.reach = SLASH.reach * (1 + c('reach'));
    this.crescents = 1 + c('twin');
    this.finDmg = SLASH.finDmg * (1 + c('whirl') + soul('chainbreaker') / 100);
    this.finReach = SLASH.finReach + 0.06 * picks[CARD_INDEX.whirl];
    this.waveN = c('wave');
    this.waveDmg = (WAVE.dmg + WAVE.perLv * this.waveN) * this.dmg;
    this.boltN = c('bolt');
    this.boltCd = BOLT.cd - BOLT.cdPerLv * this.boltN;
    this.boltDmg = (BOLT.dmg + BOLT.perLv * this.boltN) * this.dmg * (this.evo.judge ? EVO.judgeDmg : 1);
    this.orbitN = c('orbit') > 0 ? 1 + c('orbit') : 0;
    this.orbitDmg = (ORBIT.dmg + ORBIT.perLv * c('orbit')) * this.dmg;
    this.maxHp = PLAYER.hp + c('vigor') + f('hp');
    this.regen = c('regen');
    this.armor = Math.min(0.62, c('armor') + (f('armor') + soul('golem', true)) / 100);
    this.spd = PLAYER.spd * (1 + c('boots') + f('spd') / 100);
    this.magnet = PLAYER.magnet * (1 + c('magnet') + f('magnet') / 100);
    this.dashCd = DASH.cd / (1 + c('dash') + soul('terror', true) / 100) / (this.evo.phantom ? 1.3 : 1);
    this.dashMax = 1 + soul('terror');
    this.dashDmg = 1 + picks[CARD_INDEX.dash] * 0.35;
    this.gold = 1 + f('gold') / 100;
    this.pull = soul('chainbreaker');
    this.quake = soul('golem') * this.dmg;
    this.web = soul('brood') / 100;
    this.feast = soul('witch');
    this.trail = soul('cerberus') * this.dmg;
    this.shade = soul('twin') / 100;
    this.ultNeed = 1 - soul('king') / 100;
    this.ultDmg = 1 + soul('king') / 100;
  }
}
