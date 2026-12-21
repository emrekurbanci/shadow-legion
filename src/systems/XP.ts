import { GEMS, PLAYER } from '../config';
import { EV } from './Events';
import { xpNeeded } from './LevelUp';
import type { Enemy } from './entities';
import type { World } from './World';

export function dropGems(w: World, e: Enemy, count: number, value: number, big: boolean): void {
  for (let i = 0; i < count; i++) {
    const g = w.gems.acquire();
    if (!g) {
      // Havuz dolu: XP'yi doğrudan ver (kayıp yok).
      w.p.xp += value;
      continue;
    }
    g.kind = big ? 1 : 0;
    g.v = value;
    g.x = e.x + (w.rng.next() - 0.5) * e.r;
    g.y = e.y + (w.rng.next() - 0.5) * e.r;
    g.pull = false;
    g.ph = w.rng.next() * 6.28;
  }
}

export function dropHeal(w: World, x: number, y: number): void {
  const g = w.gems.acquire();
  if (!g) return;
  g.kind = 2;
  g.v = 0;
  g.x = x;
  g.y = y;
  g.pull = false;
  g.ph = w.rng.next() * 6.28;
}

export function updateGems(w: World, dt: number): void {
  const p = w.p;
  const gems = w.gems;
  const mag = w.st.magnet;
  for (let i = gems.count - 1; i >= 0; i--) {
    const g = gems.items[i];
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
    if (d < mag) g.pull = true;
    if (g.pull) {
      g.x += (dx / d) * PLAYER.gemFly * dt;
      g.y += (dy / d) * PLAYER.gemFly * dt;
    }
    if (d < p.r + GEMS.pickupR) {
      if (g.kind === 2) {
        p.hp = Math.min(p.maxHp, p.hp + PLAYER.gemHealAmount);
        w.ev.push(EV.HEAL, g.x, g.y);
      } else {
        p.xp += g.v;
        w.ev.push(EV.GEM, g.x, g.y, g.kind);
      }
      gems.release(g);
    }
  }
}

export function checkLevelUp(w: World): void {
  const p = w.p;
  while (p.xp >= p.need) {
    p.xp -= p.need;
    p.lv++;
    p.need = xpNeeded(p.lv);
    w.pendingLevelUps++;
    w.ev.push(EV.LEVELUP, p.x, p.y, p.lv);
  }
}
