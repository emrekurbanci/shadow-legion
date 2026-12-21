import { ARMY, CARDS, LIMITS, PLAYER, SPAWN } from '../config';
import { DmgText, Enemy, Fx, Gem, Player, Shadow, Shot } from './entities';
import { EventBuf, EV } from './Events';
import { updateFx } from './FxSpawn';
import { Pool } from './Pools';
import { Rng } from './Rng';
import { SpatialHash } from './SpatialHash';
import { Mods, Stats, recomputeMods } from './Stats';
import { updateEnemies, updateSpawner } from './EnemySpawner';
import { updateHero, updateShots } from './Combat';
import { updateShadows } from './ShadowArmy';
import { checkLevelUp, updateGems } from './XP';
import { xpNeeded } from './LevelUp';

/** Saf (Phaser'sız) simülasyon durumu. Render/ses/juice yalnızca bunu okur. */
export class World {
  rng: Rng;
  t = 0;
  kills = 0;
  over = false;
  pendingLevelUps = 0;
  /** 1 = tam, <1 = düşük kalite (partikül azaltma) */
  fxScale = 1;

  readonly p = new Player();
  readonly mods = new Mods();
  readonly st = new Stats();
  readonly picks = new Uint8Array(CARDS.length);

  readonly enemies = new Pool(LIMITS.enemies, () => new Enemy());
  readonly shadows = new Pool(LIMITS.shadows, () => new Shadow());
  readonly shots = new Pool(LIMITS.shots, () => new Shot());
  readonly gems = new Pool(LIMITS.gems, () => new Gem());
  readonly fx = new Pool(LIMITS.fx, () => new Fx());
  readonly texts = new Pool(LIMITS.texts, () => new DmgText());

  readonly hashE = new SpatialHash(64, LIMITS.enemies);
  readonly hashS = new SpatialHash(64, LIMITS.shadows);
  readonly ev = new EventBuf();

  /** Sorgu tamponları (allocation'sız). */
  readonly qa = new Int32Array(512);
  readonly qb = new Int32Array(256);

  // spawner durumu
  spawnAcc = 0;
  waveIdx = 0;
  nextElite = SPAWN.eliteFirst;
  // ordu
  readonly formTaken = new Uint8Array(LIMITS.shadows);
  legionMask = 0;
  peakArmy = 0;
  /** İstatistik: dirilen / kaybedilen gölge sayısı */
  raised = 0;
  lost = 0;
  heroDmgMul = 1;

  constructor(seed?: number) {
    this.rng = new Rng(seed);
    this.reset(seed);
  }

  reset(seed?: number): void {
    this.rng = new Rng(seed);
    this.t = 0;
    this.kills = 0;
    this.over = false;
    this.pendingLevelUps = 0;
    this.enemies.releaseAll();
    this.shadows.releaseAll();
    this.shots.releaseAll();
    this.gems.releaseAll();
    this.fx.releaseAll();
    this.texts.releaseAll();
    this.picks.fill(0);
    recomputeMods(this.mods, this.picks);
    this.st.derive(this.mods);
    this.formTaken.fill(0);
    this.legionMask = 0;
    this.peakArmy = 0;
    this.raised = 0;
    this.lost = 0;
    this.spawnAcc = 0;
    this.waveIdx = 0;
    this.nextElite = SPAWN.eliteFirst;
    this.ev.clear();
    const p = this.p;
    p.x = p.y = p.vx = p.vy = 0;
    p.r = PLAYER.r;
    p.maxHp = this.st.maxHp;
    p.hp = p.maxHp;
    p.lv = 1;
    p.xp = 0;
    p.need = xpNeeded(1);
    p.inv = 0;
    p.face = 1;
    p.moving = false;
    p.swordAng = 0;
    p.daggerT = 0;
    p.novaT = 0;
    p.swordN = 0;
    this.heroDmgMul = 1;
  }

  /** Aktif ordu sayısı (diriliş dumanı içindekiler dahil). */
  get army(): number {
    return this.shadows.count;
  }

  /** Sabit adım ilerletme. (ix, iy) ∈ [-1,1] giriş vektörü. */
  step(dt: number, ix: number, iy: number): void {
    if (this.over) return;
    const p = this.p;
    this.t += dt;

    // Oyuncu hareketi
    p.vx = ix * this.st.moveSpd;
    p.vy = iy * this.st.moveSpd;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.moving = ix * ix + iy * iy > 0.01;
    if (ix > 0.05) p.face = 1;
    else if (ix < -0.05) p.face = -1;
    p.hp = Math.min(p.maxHp, p.hp + this.st.regen * dt);
    if (p.inv > 0) p.inv -= dt;

    // Lejyon bonusu (ordu eşiği)
    this.heroDmgMul =
      (1 + this.mods.dmgPct) * (this.shadows.count >= ARMY.legionThreshold ? 1 + this.st.legionBonusPct : 1);

    updateSpawner(this, dt);
    updateEnemies(this, dt);
    // hashE'yi güncel pozisyonlarla yeniden kur
    this.hashE.clear();
    const en = this.enemies;
    for (let i = 0; i < en.count; i++) {
      const e = en.items[i];
      this.hashE.insert(e.slot, e.x, e.y);
    }
    updateHero(this, dt);
    updateShadows(this, dt);
    updateShots(this, dt);
    updateGems(this, dt);
    updateFx(this, dt);
    checkLevelUp(this);

    if (p.hp <= 0 && !this.over) {
      p.hp = 0;
      this.over = true;
      this.ev.push(EV.DEATH, p.x, p.y);
    }
  }
}
