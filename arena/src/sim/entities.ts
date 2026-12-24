import type { Poolable } from '../../../src/systems/Pools';

export class Enemy implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  /** ENEMIES indeksi */
  type = 0;
  x = 0;
  y = 0;
  r = 10;
  hp = 1;
  maxHp = 1;
  spd = 0;
  dmg = 0;
  /** Vuruş parlaması */
  hit = 0;
  kb = 0;
  kx = 0;
  ky = 0;
  /** Döngü fazı */
  ph = 0;
  face = 1;
  /** Yalnız çizim: bakış açısı (0 öne, 1 yana, 2 arkaya) */
  view = 0;
  elite = false;
  scale = 1;
  /** >0: kapıdan çıkıyor, duvara takılmaz */
  enter = 0;
  gx = 0;
  gy = 0;
  /** Aynı kaynaktan arka arkaya hasar almasın */
  waveCd = 0;
  orbitCd = 0;
  dashCd = 0;
  /** Saldırı durumu: 0 yürüyor, 1 hazırlanıyor, 2 saldırıda */
  act = 0;
  actT = 0;
  cd = 0;
  vx = 0;
  vy = 0;
  /** Boss: saldırı sırası, zincir hücum, sarmal */
  atk = 0;
  chain = 0;
  acc = 0;
  ang = 0;
}

/** Yerdeki tehlike. kind: 0 uyarı dairesi (süre bitince patlar), 1 genişleyen halka */
export class Zone implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  kind = 0;
  x = 0;
  y = 0;
  r = 0;
  t = 0;
  max = 1;
  dmg = 0;
  hit = false;
  src = 0;
}

/** kind: 0 rün dalgası (dost), 1 ateş topu (düşman) */
export class Shot implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  kind = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  a = 0;
  t = 0;
  max = 1;
  r = 6;
  dmg = 0;
  src = 0;
}

/** kind: 0 küçük kristal, 1 büyük kristal, 2 can, 3 altın, 4 rün sandığı */
export class Gem implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  kind = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  v = 1;
  pull = false;
  ph = 0;
}

/** kind: 0 kıvılcım, 1 duman, 2 halka, 3 yıldırım, 4 ikiye ayrılan beden, 5 parlama, 6 yarık izi, 7 köz */
export class Fx implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  kind = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  t = 0;
  max = 1;
  size = 1;
  rot = 0;
  vr = 0;
  color = 0xffffff;
  /** Beden: düşman tipi; yıldırım: varyant */
  ref = 0;
  face = 1;
}

export class DmgText implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  x = 0;
  y = 0;
  v = 0;
  t = 0;
  crit = false;
  dirty = false;
}

export interface Torch {
  x: number;
  y: number;
  lit: boolean;
  t: number;
}

export class Player {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  hp = 100;
  maxHp = 100;
  lv = 1;
  xp = 0;
  need = 5;
  inv = 0;
  face = 1;
  moving = false;
  // Savuruş
  /** Sonraki savuruşa kalan */
  slashCd = 0;
  /** Savuruş başlayalı geçen süre (iz sönene kadar sayar) */
  slashT = 99;
  slashDur = 0.15;
  slashA = 0;
  slashArc = 0;
  /** Eksiden başlar: kombonun son turu hep kılıç eli yönünde döner */
  slashDir = -1;
  slashReach = 100;
  slashFin = false;
  slashN = 1;
  slashDmg = 0;
  combo = 0;
  // Atılma
  dashT = 0;
  dashCd = 0;
  dashX = 1;
  dashY = 0;
  safe = 0;
  waveCd = 0;
  boltCd = 1.2;
  orbitA = 0;
  revives = 0;
}
