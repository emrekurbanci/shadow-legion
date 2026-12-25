import Phaser from 'phaser';
import { ATLAS, SCALE } from '../art/atlas';
import { cel, mobScale } from '../art/mobs';
import { FILM, slashLine } from '../art/film';
import { ULT } from '../config';
import type { FormId } from '../gear';
import type { Fx } from '../sim/entities';
import { noTint } from './view';

type Img = Phaser.GameObjects.Image;

/** Aynı anda ikiye ayrılan en çok beden; fazlası bütün hâlde söner */
const BODIES = 30;
/** Elle çizilmiş gibi dursun: efektler saniyede 24 kez değişir */
const TWOS = 1 / 24;

/**
 * Silahın ultide attığı kesikler: sayısı, kalınlığı, çizgisinin dokusu, gövdenin ve rüzgârın rengi. Tırpan ve
 * çekiç kesik atmaz, onların gösterisi `Rite` içinde.
 */
const SHOW: Record<FormId, { cuts: number; w: number; line: string; body: number; wind: number }> = {
  sword: { cuts: ULT.cuts, w: 1, line: FILM.slash, body: 0xb8f6ff, wind: 0x2aa8e0 },
  katana: { cuts: 22, w: 0.62, line: 'slash_petal', body: 0xffd0e4, wind: 0xe0488c },
  scythe: { cuts: 0, w: 0, line: FILM.slash, body: 0, wind: 0x1c9c5e },
  hammer: { cuts: 0, w: 0, line: FILM.slash, body: 0, wind: 0xc87818 },
};
const MOST = Math.max(...Object.values(SHOW).map((s) => s.cuts));

/** Darbe karesi: görüntü bir anlığına siyah-beyaz mürekkebe düşer. WebGL yoksa hiçbir şey yapmaz. */
export class Impact {
  private readonly gray: Phaser.Filters.ColorMatrix | null = null;
  private readonly ink: Phaser.Filters.Threshold | null = null;
  private t = 0;
  private len = 1;
  private since = 9;
  /** Gölgelendirici ilk kareler karanlıkken derlensin, dövüşte takılma olmasın */
  private warm = 2;

  constructor(scene: Phaser.Scene) {
    if (noTint(scene)) return;
    const f = scene.cameras.main.filters.internal;
    this.gray = f.addColorMatrix();
    this.gray.colorMatrix.grayscale(1);
    this.ink = f.addThreshold([0.2, 0.2, 0.2, -1], [0.3, 0.3, 0.3, 0], [false, false, false, false]);
  }

  /** `gap`: göz yormasın diye iki kare arasında geçmesi gereken en az süre (sn). */
  fire(sec: number, gap = 1.4): void {
    if (!this.gray || this.since < gap) return;
    this.t = this.len = sec;
    this.since = 0;
  }

  update(real: number): void {
    if (!this.gray || !this.ink) return;
    this.since += real;
    const on = this.t > 0 || this.warm > 0;
    this.gray.setActive(on);
    this.ink.setActive(on);
    if (this.warm > 0) this.warm--;
    if (!on) return;
    // Önce ters (beyaz zemin, kara gövdeler), sonra düz
    const neg = this.t > this.len * 0.5;
    this.ink.setInvert([neg, neg, neg, false]);
    this.t -= real;
  }
}

/** Dövüşün film dili: ikiye ayrılan bedenler, odak çizgileri, ultinin karartması ve kesikleri. */
export class Film {
  readonly impact: Impact;
  readonly halves: Img[];
  private readonly night: Phaser.GameObjects.Rectangle;
  private readonly wind: Phaser.GameObjects.TileSprite;
  private readonly lines: Img[];
  private readonly ghosts: Img[];
  private readonly focus: Img;
  /** Üç boyutlu şövalyenin hazır duruşları: doku adları, tutunma noktası, ölçek */
  figure: { keys: string[]; ox: number; oy: number; k: number } | null = null;
  /** Sayfası olmayan boss'un son görüntüsü: ikiye o ayrılır */
  stand: { type: number; key: string; ox: number; oy: number; k: number } | null = null;
  private used = 0;
  private focusT = 0;
  private focusLen = 1;
  private focusA = 0;
  private clock = 0;
  private tick = 0;

  constructor(scene: Phaser.Scene, depth: { body: number; night: number; top: number }) {
    const mk = (n: number, key: string, frame: string | undefined, d: number): Img[] =>
      Array.from({ length: n }, () => scene.add.image(0, 0, key, frame).setVisible(false).setDepth(d));
    this.impact = new Impact(scene);
    this.halves = mk(BODIES * 2, ATLAS, 'puff', depth.body);
    this.night = scene.add.rectangle(0, 0, 3200, 3200, 0x01030c).setAlpha(0).setDepth(depth.night);
    this.wind = scene.add
      .tileSprite(0, 0, 2400, 2400, FILM.streaks)
      .setTileScale(2.2, 1.6)
      .setRotation(-0.36)
      .setTint(0x2aa8e0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false)
      .setDepth(depth.night + 0.01);
    this.ghosts = mk(3, ATLAS, 'puff', depth.night + 0.15);
    slashLine(scene, SHOW.katana.line, ['210,40,110', '255,110,170', '255,206,226']);
    this.lines = mk(MOST, FILM.slash, undefined, depth.top);
    for (const l of this.lines) l.setBlendMode(Phaser.BlendModes.ADD);
    this.focus = mk(1, FILM.focus, undefined, depth.top + 0.1)[0];
  }

  /** Kare başı: bedenler baştan dağıtılır. */
  begin(): void {
    this.used = 0;
  }

  /** İkiye ayrılan beden; `k` 1'den 0'a iner. Yer kalmadıysa false. */
  body(f: Fx, k: number): boolean {
    if (this.used >= this.halves.length) return false;
    const u = 1 - k;
    // Önce bir an kaskatı kalır, sonra yarılar ayrılır
    const go = Math.max(0, (u - 0.12) / 0.88);
    const open = 1 - (1 - go) * (1 - go);
    const st = this.stand?.type === f.ref ? this.stand : null;
    const c = st ? { key: st.key, name: '__BASE' } : cel(f.ref, 'run', 0, 0.2);
    const s = st ? st.k : mobScale(f.ref) * f.size;
    for (const top of [true, false]) {
      const im = this.halves[this.used++];
      if (im.texture.key === c.key) im.setFrame(c.name);
      else im.setTexture(c.key, c.name);
      const { width, height } = im.frame;
      if (st) im.setOrigin(st.ox, st.oy);
      // Kesik, tutunma noktasının üstündeki gövdenin ortasından geçer
      const at = height * (st ? st.oy * 0.72 : im.frame.pivotY * 0.52);
      if (top) im.setCrop(0, 0, width, at);
      else im.setCrop(0, at, width, height - at);
      const d = top ? 1 : -0.45;
      im.setVisible(true)
        .setPosition(f.x + f.vr * open * 15 * d, f.y - (top ? open * 13 : -open * 3))
        .setRotation(f.vr * open * (top ? 0.75 : -0.22))
        .setScale(f.face < 0 ? -s : s, s)
        .setAlpha(Math.min(1, k * 2.2));
      if (u < 0.16) im.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else if (u < 0.5) im.setTint(0xc23048).setTintMode(Phaser.TintModes.MULTIPLY);
      else im.setTint(0x2a0612).setTintMode(Phaser.TintModes.FILL);
    }
    return true;
  }

  end(): void {
    for (let i = this.used; i < this.halves.length && this.halves[i].visible; i++)
      this.halves[i].setVisible(false);
  }

  /** Odak çizgileri: merkeze akan ışınlar. */
  rush(sec: number, alpha: number, tint = 0xffffff): void {
    this.focusT = this.focusLen = sec;
    this.focusA = alpha;
    this.focus.setTint(tint);
  }

  /**
   * `ult`: ultinin geçen süresi (yoksa -1). Kesikler `seed`e göre her kullanımda başka açılarda, `form`a göre
   * başka sıklıkta. Şövalyenin görünüp görünmeyeceğini döner.
   */
  update(
    real: number,
    x: number,
    y: number,
    hw: number,
    hh: number,
    ult: number,
    seed: number,
    form: FormId,
    dark = 0,
  ): boolean {
    this.impact.update(real);
    this.clock += real;
    const step = this.clock >= TWOS;
    if (step) {
      this.clock %= TWOS;
      this.tick++;
    }
    const f = this.focus;
    if (this.focusT > 0) this.focusT -= real;
    f.setVisible(this.focusT > 0);
    if (this.focusT > 0) {
      const k = this.focusT / this.focusLen;
      if (step) f.setFlip(this.tick % 2 === 0, this.tick % 3 === 0).setRotation(((this.tick * 7) % 5) * 0.03);
      const z = Math.max(hw / 300, hh / 500) * (1.16 + 0.5 * (1 - k));
      f.setPosition(x, y)
        .setScale(z)
        .setAlpha(this.focusA * Math.min(1, k * 1.6));
    }

    // ---- ulti ----
    const S = SHOW[form];
    const on = ult >= 0;
    const after = ult - ULT.hit;
    const shade = !on ? 0 : after > 0 ? Math.max(0, 0.7 - after * 3) : Math.min(0.8, ult * 7);
    this.night.setPosition(x, y).setAlpha(Math.max(shade, dark));
    const cutting = on && ult > ULT.cutIn && after < 0;
    this.wind.setVisible(cutting);
    if (cutting) {
      this.wind.setPosition(x, y).setTint(S.wind).setAlpha(0.42);
      this.wind.tilePositionX -= real * 2600;
    }
    const gap = (ULT.hit - ULT.cutIn - 0.32) / Math.max(1, S.cuts);
    for (let i = 0; i < this.lines.length; i++) {
      const l = this.lines[i];
      const age = ult - ULT.cutIn - i * gap;
      const live = on && i < S.cuts && age > 0;
      l.setVisible(live);
      if (!live) continue;
      if (l.texture.key !== S.line) l.setTexture(S.line);
      const q = this.slashOf(i, seed, hh);
      const grow = Math.min(1, age / 0.07);
      const len = (Math.max(hw, hh) * 2.4) / 512;
      // Çekildiği an kalın, bekleyişte ince, darbede parlar ve söner
      let w = 0.35 + 0.9 * Math.max(0, 1 - age / 0.16);
      let a = 0.9;
      if (after >= 0) {
        // Darbe karesinde ince: siluetler okunsun; ardından patlayıp söner
        const u = Math.max(0, (after - 0.05) / 0.33);
        w = after < 0.05 ? 0.7 : (S.cuts > ULT.cuts ? 1.15 : 1.9) * Math.max(0, 1 - u);
        a = Math.max(0, 1 - u);
      }
      l.setPosition(x + q.ox, y + q.oy)
        .setRotation(q.a)
        .setScale(len * grow, w * S.w)
        .setAlpha(a);
    }
    // Kesik uçlarında bir görünüp bir kaybolan gövde
    for (let j = 0; j < this.ghosts.length; j++) {
      const g = this.ghosts[j];
      const i = Math.floor((ult - ULT.cutIn) / gap) - j;
      const age = ult - ULT.cutIn - i * gap;
      const show = cutting && i >= 0 && i < S.cuts && age < 0.17;
      g.setVisible(show);
      if (!show) continue;
      const q = this.slashOf(i, seed, hh);
      const r = 70 + (i % 3) * 46;
      const fg = this.figure;
      const s = fg ? fg.k : (SCALE.dash_0 ?? 1) * 1.15;
      if (fg) g.setTexture(fg.keys[i % fg.keys.length]).setOrigin(fg.ox, fg.oy);
      else g.setTexture(ATLAS, i % 2 ? 'dash_1' : 'dash_0');
      g.setPosition(x + q.ox + Math.cos(q.a) * r, y + q.oy + Math.sin(q.a) * r + 24)
        .setScale(Math.cos(q.a) < 0 ? -s : s, s)
        .setTint(S.body)
        .setTintMode(Phaser.TintModes.FILL)
        .setAlpha(1 - age / 0.17);
    }
    return S.cuts === 0 || !cutting || after > -0.24;
  }

  private slashOf(i: number, seed: number, hh: number): { a: number; ox: number; oy: number } {
    // Altın açı: arka arkaya gelen kesikler hep farklı yönde
    const a = (i + seed * 3) * 2.399963 + 0.4;
    const off = (((i * 53 + seed * 29) % 11) / 11 - 0.5) * hh * 0.62;
    return { a, ox: -Math.sin(a) * off, oy: Math.cos(a) * off - 20 };
  }
}
