import { describe, expect, it } from 'vitest';
import { Pool } from '../../src/systems/Pools';
import { SpatialHash } from '../../src/systems/SpatialHash';
import { Enemy } from '../../src/systems/entities';
import { Rng } from '../../src/systems/Rng';

describe('Pool', () => {
  it('acquire/release döngüsünde kapasiteyi aşmaz ve slotları geri verir', () => {
    const pool = new Pool(5, () => new Enemy());
    const got: Enemy[] = [];
    for (let i = 0; i < 5; i++) got.push(pool.acquire()!);
    expect(pool.acquire()).toBeNull();
    expect(pool.count).toBe(5);
    pool.release(got[2]);
    expect(pool.count).toBe(4);
    expect(got[2].active).toBe(false);
    const again = pool.acquire()!;
    expect(again.slot).toBe(got[2].slot);
    // aktif liste tutarlı
    for (let i = 0; i < pool.count; i++) expect(pool.items[i]._i).toBe(i);
  });

  it('çift release zararsızdır', () => {
    const pool = new Pool(3, () => new Enemy());
    const a = pool.acquire()!;
    pool.release(a);
    pool.release(a);
    expect(pool.count).toBe(0);
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).not.toBeNull();
    expect(pool.acquire()).toBeNull();
  });
});

describe('SpatialHash', () => {
  it('kaba kuvvetle aynı komşuları bulur', () => {
    const rng = new Rng(7);
    const N = 300;
    const xs: number[] = [];
    const ys: number[] = [];
    const h = new SpatialHash(64, N);
    for (let i = 0; i < N; i++) {
      xs.push(rng.range(-800, 800));
      ys.push(rng.range(-800, 800));
      h.insert(i, xs[i], ys[i]);
    }
    const out = new Int32Array(N);
    for (let q = 0; q < 50; q++) {
      const x = rng.range(-800, 800);
      const y = rng.range(-800, 800);
      const r = rng.range(10, 200);
      const n = h.query(x, y, r, out);
      const got = new Set<number>();
      for (let i = 0; i < n; i++) got.add(out[i]);
      expect(got.size).toBe(n); // tekrar yok
      const want = new Set<number>();
      for (let i = 0; i < N; i++) if ((xs[i] - x) ** 2 + (ys[i] - y) ** 2 <= r * r) want.add(i);
      expect(got).toEqual(want);
    }
  });

  it('clear sonrası boştur', () => {
    const h = new SpatialHash(64, 10);
    h.insert(0, 5, 5);
    h.clear();
    expect(h.query(5, 5, 50, new Int32Array(10))).toBe(0);
  });
});
