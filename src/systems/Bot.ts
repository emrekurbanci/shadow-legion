import type { World } from './World';
import { rollChoices, applyCard } from './LevelUp';

/**
 * Basit test botu: düşman kümelerinden kaçar, kristallere ve gölgeye doğru kayar.
 * E2E smoke ve birim simülasyon testlerinde kullanılır; oyuncu oynarken kullanılmaz.
 */
export class Bot {
  private ang = 0;
  private choices: number[] = [];
  /** Çıktı: hareket vektörü */
  ix = 0;
  iy = 0;

  think(w: World): void {
    const p = w.p;
    let fx = 0;
    let fy = 0;
    const en = w.enemies;
    for (let i = 0; i < en.count; i++) {
      const e = en.items[i];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 150 * 150 && d2 > 1) {
        const wgt = 1 / d2;
        fx += dx * wgt * 2200;
        fy += dy * wgt * 2200;
      }
    }
    // Ateş ve bomba dairelerinden çık
    const zs = w.zones;
    for (let i = 0; i < zs.count; i++) {
      const z = zs.items[i];
      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < z.r + 25) {
        fx += (dx / d) * 1.6;
        fy += (dy / d) * 1.6;
      }
    }
    // En yakın kristale hafif çekim
    const gems = w.gems;
    let bd = Infinity;
    let gx = 0;
    let gy = 0;
    for (let i = 0; i < gems.count; i++) {
      const g = gems.items[i];
      const dx = g.x - p.x;
      const dy = g.y - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bd && d2 < 300 * 300) {
        bd = d2;
        gx = dx;
        gy = dy;
      }
    }
    if (bd < Infinity) {
      const d = Math.sqrt(bd) || 1;
      fx += (gx / d) * 0.6;
      fy += (gy / d) * 0.6;
    }
    // Hafif dönüş: köşeye sıkışmayı önler
    this.ang += 0.01;
    fx += Math.cos(this.ang) * 0.25;
    fy += Math.sin(this.ang) * 0.25;
    const m = Math.sqrt(fx * fx + fy * fy);
    if (m > 1) {
      fx /= m;
      fy /= m;
    }
    this.ix = fx;
    this.iy = fy;
  }

  /** Bekleyen level-up'ları rastgele (ama ordu ağırlıklı değil) kartlarla çözer. */
  resolveLevelUps(w: World): void {
    while (w.pendingLevelUps > 0) {
      w.pendingLevelUps--;
      const n = rollChoices(w, this.choices);
      applyCard(w, this.choices[w.rng.int(n)]);
    }
  }
}
