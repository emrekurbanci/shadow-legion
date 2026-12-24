import { Pool } from '../../../src/systems/Pools';
import { EventBuf } from '../../../src/systems/Events';
import { Rng } from '../../../src/systems/Rng';
import { SpatialHash } from '../../../src/systems/SpatialHash';
import { ARENA, BOSSES, CARDS, COMBO, DASH, LIMITS, PLAYER, SPAWN } from '../config';
import { xpNeed } from './cards';
import { area, kill, updateCombo, updateShots, updateWeapons } from './combat';
import { newTorches, updateDrops, updateTorches } from './drops';
import { updateEnemies, updateSpawner, updateZones } from './enemies';
import { DmgText, Enemy, Fx, Gem, Player, Shot, Zone, type Torch } from './entities';
import { EV } from './events';
import { flash, ring, updateFx } from './fx';
import { NO_FORGE, Stats, type ForgeLevels } from './stats';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Saf (Phaser'sız) simülasyon. Çizim, ses ve his yalnızca bunu okur. */
export class World {
  readonly rng: Rng;
  t = 0;
  kills = 0;
  gold = 0;
  over = false;
  /** Bekleyen yükseltme sayısı (seviye + sandık) */
  pending = 0;
  killer = -1;
  champion = false;
  bossKills = 0;

  comboN = 0;
  comboT = 0;
  comboNext: number = COMBO.first;
  comboBest = 0;
  burst = 0;

  boss: Enemy | null = null;
  bossIdx = 0;
  bossAt = 0;
  nextBoss: number = BOSSES[0].at;
  nextElite: number = SPAWN.eliteFirst;
  nextRush: number = SPAWN.rushFirst;
  spawnAcc = 0;

  /** Görünen alanın yarısı; düşük kalitede parçacık ve düşman azalır */
  viewHW = 270;
  viewHH = 480;
  fxScale = 1;
  cap: number = LIMITS.enemies - 30;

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

  constructor(
    seed?: number,
    readonly forge: ForgeLevels = NO_FORGE,
  ) {
    this.rng = new Rng(seed);
    this.st.derive(this.picks, forge);
    const p = this.p;
    p.y = 40;
    p.hp = p.maxHp = this.st.maxHp;
    p.need = xpNeed(1);
    p.revives = forge.revive;
  }

  /** Düşman hasarı zamanla artar. */
  get dmgMul(): number {
    return 1 + this.t * SPAWN.dmgPerSec;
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
    for (let i = this.shots.count - 1; i >= 0; i--)
      if (this.shots.items[i].kind === 1) this.shots.release(this.shots.items[i]);
    this.zones.releaseAll();
    for (let i = this.enemies.count - 1; i >= 0; i--) {
      const e = this.enemies.items[i];
      if (e && e !== except && !e.elite) {
        const dx = e.x - except.x;
        const dy = e.y - except.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 420) kill(this, e, dx / d, dy / d);
      }
    }
    for (let i = 0; i < this.gems.count; i++)
      if (this.gems.items[i].kind !== 4) this.gems.items[i].pull = true;
  }

  /** Atılma: hareket yönüne kısa, dokunulmaz sıçrayış. */
  dash(ix: number, iy: number): boolean {
    const p = this.p;
    if (p.dashCd > 0 || p.dashT > 0 || this.over) return false;
    const m = Math.hypot(ix, iy);
    p.dashX = m > 0.1 ? ix / m : p.face;
    p.dashY = m > 0.1 ? iy / m : 0;
    p.dashT = DASH.sec;
    p.safe = DASH.safe;
    p.dashCd = this.st.dashCd;
    if (Math.abs(p.dashX) > 0.1) p.face = p.dashX > 0 ? 1 : -1;
    this.ev.push(EV.DASH, p.x, p.y);
    return true;
  }

  step(dt: number, ix: number, iy: number): void {
    if (this.over) return;
    const p = this.p;
    const st = this.st;
    this.t += dt;

    p.vx = ix * st.spd;
    p.vy = iy * st.spd;
    if (p.dashT > 0) {
      p.dashT -= dt;
      p.x += p.dashX * DASH.spd * dt;
      p.y += p.dashY * DASH.spd * dt;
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
    if (p.dashCd > 0) p.dashCd -= dt;
    p.hp = Math.min(p.maxHp, p.hp + st.regen * dt);

    updateSpawner(this, dt);
    updateEnemies(this, dt);
    this.hash.clear();
    for (let i = 0; i < this.enemies.count; i++) {
      const e = this.enemies.items[i];
      this.hash.insert(e.slot, e.x, e.y);
    }
    updateWeapons(this, dt);
    updateShots(this, dt);
    updateZones(this, dt);
    updateCombo(this, dt);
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
  }

  private fall(): void {
    const p = this.p;
    if (p.revives > 0) {
      p.revives--;
      p.hp = p.maxHp * 0.6;
      p.inv = 2;
      ring(this, p.x, p.y, 320, 0xf0c76a, 0.6);
      flash(this, p.x, p.y - 20, 5, 0xfff0b0, 0.35);
      area(this, p.x, p.y, 320, 300 * this.st.dmg, 0.35);
      this.ev.push(EV.REVIVE, p.x, p.y);
      return;
    }
    p.hp = 0;
    this.over = true;
    this.ev.push(EV.DEATH, p.x, p.y);
  }
}
