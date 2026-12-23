import { ARMY, CARDS, PLAYER, type ModKey } from '../config';
import { NO_META, type MetaBonus } from '../meta/progress';

/** Kartlardan toplanan ham bonuslar. */
export class Mods {
  swordCount = 0;
  swordSpdPct = 0;
  swordRadius = 0;
  swordDmgFlat = 0;
  daggerCount = 0;
  daggerRatePct = 0;
  dmgPct = 0;
  moveSpdPct = 0;
  maxHpFlat = 0;
  regen = 0;
  magnetPct = 0;
  nova = 0;
  aura = 0;
  storm = 0;
  resChance = 0;
  explode = 0;
  archerChance = 0;
  legionBonusPct = 0;
  armyLimit = 0;
  shadowHpPct = 0;
  shadowDmgPct = 0;
  shadowSpdPct = 0;

  reset(): void {
    this.swordCount = this.swordSpdPct = this.swordRadius = this.swordDmgFlat = 0;
    this.daggerCount = this.daggerRatePct = this.dmgPct = this.moveSpdPct = 0;
    this.maxHpFlat = this.regen = this.magnetPct = this.nova = this.aura = this.storm = 0;
    this.resChance = this.explode = this.archerChance = this.legionBonusPct = 0;
    this.armyLimit = this.shadowHpPct = this.shadowDmgPct = this.shadowSpdPct = 0;
  }
}

/** Mods + taban değerlerden türetilen, simülasyonun doğrudan okuduğu değerler. */
export class Stats {
  swordCount: number = PLAYER.swordCount;
  swordSpd: number = PLAYER.swordSpd;
  swordR: number = PLAYER.swordR;
  swordDmg: number = PLAYER.swordDmg;
  daggerN: number = PLAYER.daggerCount;
  daggerCd: number = PLAYER.daggerCd;
  moveSpd: number = PLAYER.spd;
  maxHp: number = PLAYER.hp;
  regen = 0;
  magnet: number = PLAYER.magnet;
  novaLv = 0;
  auraLv = 0;
  auraR = 0;
  stormLv = 0;
  resChance: number = ARMY.resChanceNormal;
  explodeLv = 0;
  archerChance = 0;
  legionBonusPct = 0;
  armyLimit: number = ARMY.limitStart;
  shadowHpMul = 1;
  shadowDmgMul = 1;
  shadowSpdMul = 1;
  /** Kalıcı bonuslar (yetenek + ekipman) */
  meta: MetaBonus = NO_META;

  derive(m: Mods): void {
    this.swordCount = Math.min(12, PLAYER.swordCount + m.swordCount);
    this.swordSpd = PLAYER.swordSpd * (1 + m.swordSpdPct);
    this.swordR = PLAYER.swordR + m.swordRadius;
    this.swordDmg = PLAYER.swordDmg + m.swordDmgFlat;
    this.daggerN = PLAYER.daggerCount + m.daggerCount;
    this.daggerCd = PLAYER.daggerCd / (1 + m.daggerRatePct);
    this.moveSpd = PLAYER.spd * (1 + m.moveSpdPct + this.meta.spdPct);
    this.maxHp = PLAYER.hp + m.maxHpFlat + this.meta.hp;
    this.regen = m.regen;
    this.magnet = PLAYER.magnet * (1 + m.magnetPct + this.meta.magnetPct);
    this.novaLv = m.nova;
    this.auraLv = m.aura;
    this.auraR = m.aura > 0 ? PLAYER.auraBaseR + m.aura * PLAYER.auraPerLvR : 0;
    this.stormLv = m.storm;
    this.resChance = Math.min(0.9, ARMY.resChanceNormal + m.resChance + this.meta.resChance);
    this.explodeLv = m.explode;
    this.archerChance = Math.min(0.9, m.archerChance);
    this.legionBonusPct = m.legionBonusPct;
    this.armyLimit = Math.min(ARMY.limitMax, ARMY.limitStart + m.armyLimit + this.meta.army);
    this.shadowHpMul = 1 + m.shadowHpPct;
    this.shadowDmgMul = 1 + m.shadowDmgPct + this.meta.shadePct;
    this.shadowSpdMul = 1 + m.shadowSpdPct;
  }
}

/** picks (kart başına seviye) → mods. Yalnızca level-up anında çağrılır. */
export function recomputeMods(m: Mods, picks: ArrayLike<number>): void {
  m.reset();
  for (let i = 0; i < CARDS.length; i++) {
    const lv = picks[i];
    if (!lv) continue;
    const eff = CARDS[i].effects;
    for (const k of Object.keys(eff) as ModKey[]) m[k] += (eff[k] as number) * lv;
  }
}
