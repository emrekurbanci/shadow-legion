/**
 * Sabit kapasiteli obje havuzu. Oyun içinde hiçbir yerde `new Enemy()` vb. çağrılmaz;
 * tüm nesneler başlangıçta yaratılır, `acquire`/`release` ile devredilir.
 */
export interface Poolable {
  /** Havuz içindeki kalıcı slot numarası (sprite eşlemesi için). */
  slot: number;
  /** `items` içindeki anlık konum (swap-remove için). */
  _i: number;
  active: boolean;
}

export class Pool<T extends Poolable> {
  readonly all: T[];
  /** Aktif nesneler `items[0..count)` aralığındadır (sıra garantisi yok). */
  readonly items: T[];
  count = 0;
  readonly capacity: number;
  private free: Int32Array;
  private freeTop: number;

  constructor(capacity: number, factory: (slot: number) => T) {
    this.capacity = capacity;
    this.all = new Array<T>(capacity);
    this.items = new Array<T>(capacity);
    this.free = new Int32Array(capacity);
    for (let i = 0; i < capacity; i++) {
      const o = factory(i);
      o.slot = i;
      o.active = false;
      this.all[i] = o;
      this.items[i] = o;
      this.free[i] = capacity - 1 - i; // 0. slot ilk verilsin
    }
    this.freeTop = capacity;
  }

  /** Boş slot yoksa null döner. */
  acquire(): T | null {
    if (this.freeTop === 0) return null;
    const o = this.all[this.free[--this.freeTop]];
    o.active = true;
    o._i = this.count;
    this.items[this.count++] = o;
    return o;
  }

  release(o: T): void {
    if (!o.active) return;
    o.active = false;
    const last = this.items[--this.count];
    last._i = o._i;
    this.items[o._i] = last;
    this.items[this.count] = o;
    this.free[this.freeTop++] = o.slot;
  }

  releaseAll(): void {
    for (let i = this.count - 1; i >= 0; i--) this.release(this.items[i]);
  }

  get full(): boolean {
    return this.freeTop === 0;
  }
}
