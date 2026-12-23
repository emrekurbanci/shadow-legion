import type { Poolable } from './Pools';

export class Enemy implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  /** ENEMY_DEFS indeksi */
  type = 0;
  x = 0;
  y = 0;
  r = 10;
  hp = 1;
  maxHp = 1;
  spd = 0;
  dmg = 0;
  xp = 1;
  /** Vuruş flaşı süresi */
  hit = 0;
  /** Kılıç tekrar vuruş bekleme süresi */
  swordCd = 0;
  kb = 0;
  kx = 0;
  ky = 0;
  ph = 0;
  shootT = 0;
  /** +1 sağa, -1 sola bakıyor */
  face = 1;
  elite = false;
  boss = false;
  /** Yenilince koşuyu kazandıran boss */
  final = false;
  /** Boss zamanlayıcıları */
  volleyT = 0;
  chargeT = 0;
  /** >0: hücuma hazırlanıyor (kırmızı uyarı) */
  windup = 0;
  /** >0: hücumda */
  charge = 0;
  cvx = 0;
  cvy = 0;
  /** Kalan ek hücum */
  chain = 0;
  /** Özel saldırı: bekleme, süren sarmalın kalan süresi, atış sayacı, açı */
  specT = 0;
  specOn = 0;
  specAcc = 0;
  specA = 0;
  /** Sis hâli: hasar almaz ve vermez */
  mist = false;
  phT = 0;
}

/** Yerdeki alan. kind: 0 ateş (içinde durana aralıklı hasar), 1 bomba (süre bitince patlar) */
export class Zone implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  kind = 0;
  x = 0;
  y = 0;
  r = 30;
  t = 0;
  max = 1;
  dmg = 0;
  tick = 0;
  src = -1;
}

export class Shadow implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  /** 0 soldier, 1 archer, 2 brute, 3 general (SHADOW_KINDS indeksi) */
  kind = 0;
  /** Hangi düşmandan dirildi (ENEMY_DEFS indeksi) — aynı görünümü taşır */
  src = 0;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  r = 10;
  hp = 1;
  maxHp = 1;
  dmg = 1;
  spd = 100;
  atkCd = 0;
  atkT = 0;
  /** Diriliş dumanı: >0 iken pasif ve dokunulmaz */
  smoke = 0;
  tier = 0;
  /** Formasyon slotu (Vogel sarmalı indeksi) */
  fid = 0;
  face = 1;
  hurt = 0;
}

export class Shot implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  /** 0 hançer, 1 ok, 2 ateş topu */
  kind = 0;
  hostile = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  a = 0;
  t = 0;
  dmg = 0;
  /** Atan düşman tipi (yalnızca hostile) */
  src = -1;
  pierce = 0;
  last0 = -1;
  last1 = -1;
}

export class Gem implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  /** 0 küçük XP, 1 büyük XP, 2 can */
  kind = 0;
  x = 0;
  y = 0;
  v = 1;
  pull = false;
  ph = 0;
}

/** Partikül / efekt. kind: 0 kıvılcım, 1 duman, 2 halka, 3 yıldırım, 4 uçan ruh, 5 patlama */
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
  color = 0xffffff;
  size = 1;
  /** Halka için hedef yarıçap */
  R = 0;
}

export class DmgText implements Poolable {
  slot = 0;
  _i = 0;
  active = false;
  x = 0;
  y = 0;
  v = 0;
  t = 0;
  color = 0xffffff;
  /** Render tarafı: bu slot için metin güncellendi mi */
  dirty = false;
}

export class Player {
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  r = 14;
  hp = 100;
  maxHp = 100;
  lv = 1;
  xp = 0;
  need = 5;
  inv = 0;
  face = 1;
  moving = false;
  swordAng = 0;
  daggerT = 0;
  novaT = 0;
  auraT = 0;
  stormT = 0;
  // Kılıç dünya pozisyonları (render için)
  swordN = 0;
  readonly sx = new Float32Array(12);
  readonly sy = new Float32Array(12);
  readonly sa = new Float32Array(12);
}
