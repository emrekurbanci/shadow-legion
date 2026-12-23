/** Sim → render/ses/juice olayları. Sabit boyutlu halka tampon, allocation yok. */
export const EV = {
  HIT: 1,
  HIT_ELITE: 2,
  KILL: 3,
  KILL_ELITE: 4,
  PLAYER_HIT: 5,
  RESURRECT: 6,
  EMPOWER: 7,
  SHADOW_DEATH: 8,
  GEM: 9,
  LEVELUP: 10,
  LEGION: 11,
  NOVA: 12,
  EXPLODE: 13,
  SHOOT: 14,
  HEAL: 15,
  DEATH: 16,
  ARMY_FULL: 17,
  BOSS_SPAWN: 18,
  BOSS_CHARGE: 19,
  VICTORY: 20,
  LIGHTNING: 21,
  /** Kulede yeni kata çıkıldı (v = kat) */
  FLOOR: 22,
  BOMB: 23,
  BLINK: 24,
} as const;

export class EventBuf {
  readonly kind = new Int16Array(512);
  readonly x = new Float32Array(512);
  readonly y = new Float32Array(512);
  readonly v = new Float32Array(512);
  count = 0;

  push(kind: number, x = 0, y = 0, v = 0): void {
    if (this.count >= 512) return;
    const i = this.count++;
    this.kind[i] = kind;
    this.x[i] = x;
    this.y[i] = y;
    this.v[i] = v;
  }

  clear(): void {
    this.count = 0;
  }
}
