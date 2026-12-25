import { ARMY, CARDS, ENEMY_INDEX, LIMITS, PLAYER, SPAWN } from '../config';
import { floorElites, floorNeed, isBossFloor, sectionOf, TOWER, towerDmg, towerHp } from '../meta/tower';
import { DmgText, Enemy, Fx, Gem, Player, Shadow, Shot, Zone } from './entities';
import { EventBuf, EV } from './Events';
import { spawnSparks, updateFx } from './FxSpawn';
import { Pool } from './Pools';
import { Rng } from './Rng';
import { CHAPTERS, type ChapterDef } from '../meta/data';
import type { MetaBonus } from '../meta/progress';
import { SpatialHash } from './SpatialHash';
import { Mods, Stats, recomputeMods } from './Stats';
import { updateEnemies, updateSpawner } from './EnemySpawner';
import { killEnemy, updateHero, updateShots } from './Combat';
import { GENERAL_KIND, spawnShadow, updateShadows } from './ShadowArmy';
import { checkLevelUp, updateGems } from './XP';
import { xpNeeded } from './LevelUp';
import { updateZones } from './Zones';

/** Saf (Phaser'sız) simülasyon durumu. Render/ses/juice yalnızca bunu okur. */
export class World {
  rng: Rng;
  t = 0;
  kills = 0;
  over = false;
  pendingLevelUps = 0;
  /** 1 = tam, <1 = düşük kalite (partikül azaltma) */
  fxScale = 1;
  /** Aynı anda en fazla düşman (düşük kalitede azalır) */
  enemyCap: number = LIMITS.enemies;
  /** Final boss yenildi: koşu kazanıldı, dövüş bitti */
  won = false;
  /** Ekranda görünen alanın yarısı (geniş ekranda büyür) */
  viewHW = 270;
  viewHH = 480;
  /** Sahnedeki boss (yoksa null) */
  boss: Enemy | null = null;
  minibossDone = false;
  minibossKilled = false;
  bossDone = false;
  /** killEnemy işaretler (boss'un havuz slotu aynı adımda yeniden kullanılabilir) */
  finalKilled = false;
  finalX = 0;
  finalY = 0;
  finalType = 0;
  /** Son boss dövüşü (mühürler için): geldiği an, süren zaman, yenen darbe */
  bossFrom = 0;
  bossSec = 0;
  bossHits = 0;

  // Sonsuz Kule
  floor = 1;
  floorKills = 0;
  floorNeed = 0;
  /** Bu katta daha doğacak boynuzlu şövalye */
  floorElites = 0;
  /** Bulunulan kata çıkılan an: sıralamada eşit katta hızlı olan üstte */
  floorAt = 0;
  /** >0: kapıdan geçiliyor, düşman doğmaz */
  gateT = 0;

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
  readonly zones = new Pool(LIMITS.zones, () => new Zone());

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
  /** Oyuncuya son hasarı veren düşman tipi (ENEMY_DEFS indeksi); yoksa -1 */
  killer = -1;

  /** Geçerli diyar: zorluk çarpanları, dalga karışımı. Kulede her katta yenilenir. */
  ch: ChapterDef;
  /** Diyarın CHAPTERS indeksi (zemin, renk, özel düşman) */
  theme: number;
  readonly chapter: number;
  readonly tower: boolean;

  /** `general`: yanında getirilen General'in tipi (ENEMY_DEFS indeksi); true = Gece Lordu */
  constructor(
    seed?: number,
    general: number | boolean = false,
    chapter = 0,
    meta?: MetaBonus,
    tower = false,
  ) {
    this.rng = new Rng(seed);
    this.tower = tower;
    this.chapter = this.theme = chapter;
    this.ch = CHAPTERS[chapter];
    if (meta) this.st.meta = meta;
    this.reset(seed);
    if (general !== false && general !== -1)
      spawnShadow(this, GENERAL_KIND, 0, -50, general === true ? ENEMY_INDEX.boss : general);
  }

  private enterFloor(n: number): void {
    this.floor = n;
    this.floorAt = this.t;
    this.floorKills = 0;
    this.floorNeed = floorNeed(n);
    this.floorElites = floorElites(n);
    this.bossDone = false;
    const sec = sectionOf(n);
    this.theme = sec % CHAPTERS.length;
    this.ch = {
      ...CHAPTERS[this.theme],
      hp: towerHp(n),
      dmg: towerDmg(n),
      rate: 1,
      volleyAdd: Math.min(10, sec * 2),
    };
  }

  /** Kat tamamlandıysa bir üste çıkar; lord katında kapı açılır, saha boşalır, lord lejyona katılır. */
  private climb(): void {
    const boss = isBossFloor(this.floor);
    if (boss ? !this.finalKilled : this.floorKills < this.floorNeed) return;
    const p = this.p;
    if (boss) {
      this.finalKilled = false;
      this.clearField();
      spawnShadow(this, GENERAL_KIND, this.finalX, this.finalY, this.finalType);
      this.gateT = TOWER.gateSec;
    }
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (boss ? TOWER.healBoss : TOWER.healFloor));
    this.enterFloor(this.floor + 1);
    this.ev.push(EV.FLOOR, p.x, p.y, this.floor);
  }

  private clearField(): void {
    for (let i = this.enemies.count - 1; i >= 0; i--) {
      const e = this.enemies.items[i];
      spawnSparks(this, e.x, e.y, 0xa77bff, 2);
      this.enemies.release(e);
    }
    this.clearThreats();
    for (let i = 0; i < this.gems.count; i++) this.gems.items[i].pull = true;
  }

  private clearThreats(): void {
    for (let i = this.shots.count - 1; i >= 0; i--) {
      if (this.shots.items[i].hostile) this.shots.release(this.shots.items[i]);
    }
    this.zones.releaseAll();
  }

  /** Final boss öldü: kalan düşmanlar dağılır, boss General olarak dirilir. */
  private win(x: number, y: number): void {
    this.won = true;
    this.boss = null;
    this.pendingLevelUps = 0;
    for (let i = this.enemies.count - 1; i >= 0; i--) {
      const e = this.enemies.items[i];
      if (e) killEnemy(this, e);
    }
    this.clearThreats();
    spawnShadow(this, GENERAL_KIND, x, y, this.finalType);
    this.ev.push(EV.VICTORY, x, y);
  }

  /** Videoyla bir kez: şövalye kalkar, yakınındakiler dağılır, kısa süre dokunulmaz. */
  revive(): void {
    const p = this.p;
    this.over = false;
    this.killer = -1;
    p.hp = p.maxHp * 0.7;
    p.inv = 3;
    // İki tur: bölünenlerin yavruları da dağılır; arkalarında bıraktıkları ateş ve mermi en son silinir
    for (let k = 0; k < 2; k++) {
      for (let i = this.enemies.count - 1; i >= 0; i--) {
        const e = this.enemies.items[i];
        if (e && e !== this.boss && Math.hypot(e.x - p.x, e.y - p.y) < 280) killEnemy(this, e);
      }
    }
    this.clearThreats();
    spawnSparks(this, p.x, p.y, 0xffe08a, 24);
  }

  reset(seed?: number): void {
    this.rng = new Rng(seed);
    this.t = 0;
    this.kills = 0;
    this.over = false;
    this.killer = -1;
    this.won = false;
    this.boss = null;
    this.minibossDone = false;
    this.minibossKilled = false;
    this.bossDone = false;
    this.finalKilled = false;
    this.bossSec = this.bossHits = 0;
    this.gateT = 0;
    if (this.tower) this.enterFloor(1);
    this.pendingLevelUps = 0;
    this.zones.releaseAll();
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
    p.auraT = 0;
    p.stormT = 1;
    p.swordN = 0;
    this.heroDmgMul = 1;
  }

  /** Aktif ordu sayısı (diriliş dumanı içindekiler dahil). */
  get army(): number {
    return this.shadows.count;
  }

  /** Bir adım ilerletme. (ix, iy) ∈ [-1,1] giriş vektörü. */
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
      (1 + this.mods.dmgPct) *
      (1 + this.st.meta.dmgPct) *
      (this.shadows.count >= ARMY.legionThreshold ? 1 + this.st.legionBonusPct : 1);

    if (!this.won) updateSpawner(this, dt);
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
    updateZones(this, dt);
    updateGems(this, dt);
    updateFx(this, dt);
    if (!this.won) checkLevelUp(this);
    if (this.tower) this.climb();
    else if (this.finalKilled && !this.won) this.win(this.finalX, this.finalY);

    if (p.hp <= 0 && !this.over && !this.won) {
      p.hp = 0;
      this.over = true;
      this.ev.push(EV.DEATH, p.x, p.y);
    }
  }
}
