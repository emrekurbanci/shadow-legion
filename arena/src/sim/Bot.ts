import { ARENA, ENEMIES } from '../config';
import { roll, take } from './cards';
import type { World } from './World';

/** Test ve denge botu: kılıç menzilinde kalır, tehlikeden kaçar, kristal toplar. Oyuncu oynarken çalışmaz. */
export class Bot {
  ix = 0;
  iy = 0;
  dash = false;
  ult = false;
  private a = 0;
  private hold = 0;
  private tx = 0;
  private ty = 0;
  private out: number[] = [];

  think(w: World, dt = 1 / 60): void {
    // Tepki süresi: saniyede ~7 karar
    this.hold -= dt;
    this.dash = false;
    this.ult = false;
    if (this.hold > 0) return;
    this.hold = 0.14;
    const p = w.p;
    let fx = 0;
    let fy = 0;
    let near = 0;
    let bd = 1e9;
    const en = w.enemies;
    const keep = w.st.reach * 0.62;
    for (let i = 0; i < en.count; i++) {
      const e = en.items[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const gap = d - e.r;
      if (gap < bd) {
        bd = gap;
        this.tx = e.x;
        this.ty = e.y;
      }
      const danger = ENEMIES[e.type].ai === 'boss' ? keep + 60 : keep;
      if (gap < danger) {
        const k = ((danger - gap) / danger) * (1 + e.r / 30);
        fx += (dx / d) * k * 1.5;
        fy += (dy / d) * k * 1.5;
        if (gap < 26) near++;
      }
      // Hücuma hazırlanan boss'un yolundan yana çekil
      if (e.act > 0 && ENEMIES[e.type].ai === 'boss') {
        const side = -Math.sin(e.ang) * dx + Math.cos(e.ang) * dy >= 0 ? 1 : -1;
        fx += -Math.sin(e.ang) * side * 1.6;
        fy += Math.cos(e.ang) * side * 1.6;
      }
    }
    for (let i = 0; i < w.zones.count; i++) {
      const z = w.zones.items[i];
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (z.kind === 0 && d < z.r + 24) {
        fx += (dx / d) * 2.4;
        fy += (dy / d) * 2.4;
      } else if (z.kind === 1 && d > z.r && d - z.r < 46 && p.dashCd <= 0) this.dash = true;
    }
    for (let i = 0; i < w.shots.count; i++) {
      const s = w.shots.items[i];
      if (s.kind !== 1) continue;
      const v = Math.hypot(s.vx, s.vy) || 1;
      const ux = s.vx / v;
      const uy = s.vy / v;
      const dx = p.x - s.x;
      const dy = p.y - 16 - s.y;
      const al = dx * ux + dy * uy;
      if (al < 0 || al > 130) continue;
      const ox = dx - al * ux;
      const oy = dy - al * uy;
      const off = Math.hypot(ox, oy);
      if (off > 30) continue;
      const k = (1 - off / 30) * 1.7;
      fx += (off < 1 ? -uy : ox / off) * k;
      fy += (off < 1 ? ux : oy / off) * k;
    }
    // Duvardan uzak dur
    const m = 130;
    if (p.x < -ARENA.hw + m) fx += (1 - (p.x + ARENA.hw) / m) * 2.2;
    if (p.x > ARENA.hw - m) fx -= (1 - (ARENA.hw - p.x) / m) * 2.2;
    if (p.y < -ARENA.hh + m) fy += (1 - (p.y + ARENA.hh) / m) * 2.2;
    if (p.y > ARENA.hh - m) fy -= (1 - (ARENA.hh - p.y) / m) * 2.2;

    // Ganimet; yoksa en yakın düşmana yaklaş
    let gd = 260;
    let gx = 0;
    let gy = 0;
    for (let i = 0; i < w.gems.count; i++) {
      const g = w.gems.items[i];
      const dx = g.x - p.x;
      const dy = g.y - p.y;
      const d = Math.hypot(dx, dy) / (g.kind >= 2 ? 3 : 1);
      if (d < gd) {
        gd = d;
        gx = dx;
        gy = dy;
      }
    }
    if (gd < 260) {
      const d = Math.hypot(gx, gy) || 1;
      fx += (gx / d) * 0.8;
      fy += (gy / d) * 0.8;
    } else if (bd > w.st.reach * 0.9 && bd < 1e8) {
      const d = Math.hypot(this.tx - p.x, this.ty - p.y) || 1;
      fx += ((this.tx - p.x) / d) * 0.7;
      fy += ((this.ty - p.y) / d) * 0.7;
    }
    this.a += 0.12;
    fx += Math.cos(this.a) * 0.18;
    fy += Math.sin(this.a) * 0.18;
    const l = Math.hypot(fx, fy);
    if (l > 1) {
      fx /= l;
      fy /= l;
    }
    this.ix = fx;
    this.iy = fy;
    if (near >= 3 && p.dashCd <= 0) this.dash = true;
    this.ult = w.ult >= 1 && (w.enemies.count > 24 || w.boss !== null || p.hp < p.maxHp * 0.4);
  }

  /** Bekleyen yükseltmeleri rastgele seçer. */
  cards(w: World): void {
    while (w.pending > 0) {
      w.pending--;
      roll(w, this.out);
      take(w, this.out[w.rng.int(this.out.length)]);
    }
  }
}
