/**
 * Allocation'sız uzamsal hash grid. Sonsuz dünya için hücreler tabloya hash'lenir.
 * Çakışan hücreler için sorgu içinde "damga" (stamp) ile tekrarlar elenir; çağıran
 * yine de kesin mesafe kontrolü yapmalıdır (grid yalnızca aday listesi verir).
 */
export class SpatialHash {
  private head: Int32Array;
  private next: Int32Array;
  private stamp: Uint32Array;
  private px: Float32Array;
  private py: Float32Array;
  private readonly mask: number;
  private readonly inv: number;
  private cur = 1;

  constructor(
    readonly cell: number,
    capacity: number,
    tableBits = 12,
  ) {
    const size = 1 << tableBits;
    this.mask = size - 1;
    this.inv = 1 / cell;
    this.head = new Int32Array(size).fill(-1);
    this.next = new Int32Array(capacity);
    this.stamp = new Uint32Array(capacity);
    this.px = new Float32Array(capacity);
    this.py = new Float32Array(capacity);
  }

  clear(): void {
    this.head.fill(-1);
  }

  private key(cx: number, cy: number): number {
    return (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & this.mask;
  }

  insert(id: number, x: number, y: number): void {
    const k = this.key(Math.floor(x * this.inv), Math.floor(y * this.inv));
    this.next[id] = this.head[k];
    this.head[k] = id;
    this.px[id] = x;
    this.py[id] = y;
  }

  /**
   * (x,y) merkezli r yarıçaplı karenin hücrelerindeki id'leri `out`'a yazar, sayıyı döndürür.
   * Kayıtlı pozisyon (insert anındaki) r içinde olanlar döner; kesin daire testi çağıranda.
   */
  query(x: number, y: number, r: number, out: Int32Array): number {
    const inv = this.inv;
    const x0 = Math.floor((x - r) * inv);
    const x1 = Math.floor((x + r) * inv);
    const y0 = Math.floor((y - r) * inv);
    const y1 = Math.floor((y + r) * inv);
    const st = ++this.cur;
    const r2 = r * r;
    let n = 0;
    const cap = out.length;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        let id = this.head[this.key(cx, cy)];
        while (id !== -1) {
          if (this.stamp[id] !== st) {
            this.stamp[id] = st;
            const dx = this.px[id] - x;
            const dy = this.py[id] - y;
            if (dx * dx + dy * dy <= r2 && n < cap) out[n++] = id;
          }
          id = this.next[id];
        }
      }
    }
    return n;
  }
}
