import type { Poolable } from '../../../src/systems/Pools';
import type { Pack } from './land';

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
  /** Sersem: yerinde donar, saldırmaz (kalan sn) */
  daze = 0;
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
  burnCd = 0;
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
  /** Yerden yükseklik (sıçrayan boss) */
  z = 0;
  /** Sunağın coşkusu: kalan süre */
  fury = 0;
  /** Ağıtçı: görünürlük 0..1 */
  fade = 1;
  /** Doğalı geçen süre (koza, hazine iblisi) */
  age = 0;
  // Açık Dünya
  lv = 1;
  /** Bağlı olduğu sürü; yuvası; şövalyeyi gördü mü */
  pack: Pack | null = null;
  hx = 0;
  hy = 0;
  awake = true;
  /** Zincire takılı */
  hook = false;
  /** Zincirle yutuluyor: bedeni şövalyeye akar */
  eaten = false;
}

/**
 * Yerdeki tehlike. kind: 0 uyarı dairesi (süre bitince patlar), 1 genişleyen halka, 2 ağ, 3 dönen ışın,
 * 4 yanan toprak, 5 çizgi kesik, 6 oyuncunun ateş izi
 */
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
  /** Işın ve çizgi: açı, dönme hızı, uyarının kalanı, yarı boy */
  a = 0;
  va = 0;
  wait = 0;
  len = 0;
}

/** kind: 0 rün dalgası, 1 ateş topu (düşman), 2 kasırga, 3 kan küresi (düşman, peşinden gelir), 4 düşman hilali */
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

/** kind: 0 küçük kristal, 1 büyük kristal, 2 can, 3 altın, 4 rün sandığı (v > 1: ikramiyeli), 5 canavar özü (s: güç) */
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
  /** Saçılıp görünsün diye toplanmadan önce geçen süre (sn) */
  hold = 0;
  /** Özde hangi güç, eşyada nadirlik (`v` eşyada `finds` sırası) */
  s = 0;
}

/** kind: 0 kıvılcım, 1 duman, 2 halka, 3 yıldırım, 4 ikiye ayrılan beden, 5 parlama, 6 yarık izi, 7 köz, 8 yutulan beden */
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
  /** Hazır atılma sayısı; `dashCd` sıradakinin dolmasına kalan */
  dashN = 1;
  dashCd = 0;
  /** Atılmanın başladığı yer (Hayalet Adım yarığı) */
  dashX0 = 0;
  dashY0 = 0;
  dashX = 1;
  dashY = 0;
  safe = 0;
  waveCd = 0;
  boltCd = 1.2;
  orbitA = 0;
  revives = 0;
  /** Kaç kez kalktı: dokunulmazlığı altın parlar */
  revived = 0;
}
