import { AI, ARENA, CARDS, E, ENEMIES, PLAYER } from '../config';
import { foeHp, HUNT } from '../lands';
import { evoHint, roll, take } from './cards';
import type { World } from './World';

/** Test ve denge botu: kılıç menzilinde kalır, tehlikeden kaçar, kristal toplar. Oyuncu oynarken çalışmaz. */
export class Bot {
  ix = 0;
  iy = 0;
  dash = false;
  ult = false;
  chain = false;
  /** Açık Dünya: kampa çekiliyor */
  private rest = false;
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
    this.chain = false;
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
      const def = ENEMIES[e.type];
      // Sunak, koza ve hazine iblisi zararsızdır: üstlerine gidilir
      const prey = def.ground || e.type === E.gold;
      const want = prey && gap < 330 ? gap * 0.35 : gap;
      if (want < bd) {
        bd = want;
        this.tx = e.x;
        this.ty = e.y;
      }
      if (prey) continue;
      if (e.type === E.wisp && e.act === 1 && d < AI.wispR + 20) {
        fx += (dx / d) * 2.6;
        fy += (dy / d) * 2.6;
        continue;
      }
      const danger = def.ai === 'boss' ? keep + 60 : keep;
      if (gap < danger) {
        const k = ((danger - gap) / danger) * (1 + e.r / 30);
        fx += (dx / d) * k * 1.5;
        fy += (dy / d) * k * 1.5;
        if (gap < 26) near++;
      }
      // Hücuma hazırlanan boss'un yolundan yana çekil
      if (e.act > 0 && def.ai === 'boss') {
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
      } else if (z.kind === 1 && d > z.r && d - z.r < 46 && p.dashN > 0) this.dash = true;
      else if (z.kind === 4 && d < z.r + 26) {
        fx += (dx / d) * 1.6;
        fy += (dy / d) * 1.6;
      } else if (z.kind === 3 || z.kind === 5) {
        // Işın ve çizgi: dikine uzaklaş; ışının döndüğü yöne doğru gitme
        const ux = Math.cos(z.a);
        const uy = Math.sin(z.a);
        const al = dx * ux + dy * uy;
        const off = dy * ux - dx * uy;
        const near5 = z.kind === 5 ? Math.abs(al) < z.len : al > 0 && al < z.len;
        const wide = z.kind === 5 ? z.r + PLAYER.r + 22 : 90;
        if (!near5 || Math.abs(off) > wide) continue;
        const s = z.kind === 3 && Math.abs(off) < 40 ? -Math.sign(z.va || 1) : off >= 0 ? 1 : -1;
        fx += -uy * s * 2.3;
        fy += ux * s * 2.3;
        if (z.kind === 5 && z.wait < 0.2 && Math.abs(off) < z.r && p.dashN > 0) this.dash = true;
      }
    }
    for (let i = 0; i < w.shots.count; i++) {
      const s = w.shots.items[i];
      if (s.kind !== 1 && s.kind < 3) continue;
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
      const wide = 22 + s.r;
      if (off > wide) continue;
      const k = (1 - off / wide) * 1.7;
      fx += (off < 1 ? -uy : ox / off) * k;
      fy += (off < 1 ? ux : oy / off) * k;
    }
    // Duvardan uzak dur
    const m = w.land ? -1e9 : 130;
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
    } else if (w.land && (bd > 340 || this.rest)) {
      // Yakında av yok: sıradaki mühre, bekçiye ya da gücü yetmiyorsa çevrede ava
      const g = this.route(w);
      const d = Math.hypot(g.x - p.x, g.y - p.y) || 1;
      fx += ((g.x - p.x) / d) * (this.rest ? 1.6 : 0.9);
      fy += ((g.y - p.y) / d) * (this.rest ? 1.6 : 0.9);
    } else if (bd > w.st.reach * 0.9 && bd < 1e8) {
      const d = Math.hypot(this.tx - p.x, this.ty - p.y) || 1;
      fx += ((this.tx - p.x) / d) * 0.7;
      fy += ((this.ty - p.y) / d) * 0.7;
    }
    // Avda dövüşürken de yoluna devam eder; mührün başında ve bekçiyle dövüşürken durur
    if (w.land && bd <= 340 && !this.rest && !w.boss) {
      const g = this.route(w);
      const d = Math.hypot(g.x - p.x, g.y - p.y) || 1;
      const k = d < 260 ? 0 : 0.6;
      fx += ((g.x - p.x) / d) * k;
      fy += ((g.y - p.y) / d) * k;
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
    if (near >= 3 && p.dashN > 0) this.dash = true;
    this.chain = w.land !== null && w.chain.cd <= 0 && w.chain.act === 0 && bd > 60 && bd < 330;
    this.ult = w.ult >= 1 && (w.enemies.count > 24 || w.boss !== null || p.hp < p.maxHp * 0.4);
  }

  /** Açık Dünya'da yol: gücü yetiyorsa hedefe, yetmiyorsa yetecek yere; canı azsa kampa. */
  private route(w: World): { x: number; y: number } {
    const l = w.land!;
    const p = w.p;
    if (p.hp < p.maxHp * 0.3) this.rest = true;
    if (p.hp > p.maxHp * 0.9) this.rest = false;
    if (this.rest) return { x: 0, y: 60 };
    // Pençeliyi bir saniyede biçebildiği ve sekiz darbeye dayanabildiği seviye
    let ok = 1;
    const tough = p.maxHp / (1 - w.st.armor) / (12 * HUNT.bite * 8);
    while (ok < 999 && (44 * foeHp(ok + 1)) / w.st.dps < 1 && Math.pow(HUNT.dmg, ok) < tough) ok++;
    // Yakındaki olay: gücü yetiyorsa oraya; lanet başladıysa yanından ayrılmaz
    const h = l.happen;
    if (h && !w.boss && ok >= l.levelAt(h.x, h.y) + (h.kind === 'prey' ? 1 : 0)) return h;
    const g = l.goal;
    const need = g.kind === 'seal' ? l.levelAt(g.x, g.y) + 1 : l.base + HUNT.perTier - 1;
    if (ok >= need) return g;
    const R = Math.max(520, Math.min(3600, (ok - l.base + 0.5) * HUNT.perLevel));
    this.a += 0.004;
    return { x: Math.cos(this.a * 3) * R, y: Math.sin(this.a * 3) * R };
  }

  /** Bekleyen yükseltmeleri rastgele seçer; `chase` ise evrim yollarını kovalar. */
  cards(w: World, chase = false): void {
    w.jackpots.length = 0;
    while (w.pending > 0) {
      w.pending--;
      roll(w, this.out);
      const evo = this.out.find((i) => i >= 0 && CARDS[i].from);
      const hint = this.out.find((i) => i >= 0 && evoHint(w, i) >= 0);
      const own = this.out.find((i) => i >= 0 && w.picks[i] > 0);
      take(w, evo ?? (chase ? (hint ?? own) : undefined) ?? this.out[w.rng.int(this.out.length)]);
    }
  }
}
