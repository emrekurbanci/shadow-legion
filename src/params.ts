/** URL parametreleri: ?bot=1 ?debug=1 ?devads=1 ?seed=N ?start=SN (debug: koşuyu o saniyeden başlat) ?lang=tr|en ?autostart=1
 * ?kule=1 (autostart/bot ile: Sonsuz Kule'den başla) · ?siralama=1 doğrudan sıralama ekranı · ?rakip=EMRE.17 meydan okuma linki (src/board)
 * Sayaçlar (src/telemetry): ?ben=1 bu cihazı sayma · ?k=whatsapp oyuncunun geldiği yer · ?sayac=test deneme sayaçları */
export interface Params {
  bot: boolean;
  debug: boolean;
  devads: boolean;
  autostart: boolean;
  /** Koşu Sonsuz Kule'de başlasın (test) */
  tower: boolean;
  /** Doğrudan sıralama ekranını aç (paylaşılabilir link) */
  board: boolean;
  seed: number | undefined;
  start: number;
}

export function parseParams(search: string): Params {
  const q = new URLSearchParams(search);
  const flag = (k: string): boolean => q.get(k) === '1' || q.get(k) === 'true';
  const seedRaw = q.get('seed');
  const seed = seedRaw !== null && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined;
  const bot = flag('bot');
  const start = Number(q.get('start')) || 0;
  return {
    bot,
    debug: flag('debug'),
    devads: flag('devads'),
    autostart: flag('autostart') || bot,
    tower: flag('kule'),
    board: flag('siralama'),
    seed,
    start,
  };
}

export const params: Params = parseParams(typeof location !== 'undefined' ? location.search : '');
