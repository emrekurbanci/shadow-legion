/**
 * Anonim sayaçları okur, `stats` dalındaki veri.json ve README.md dosyalarını yazar.
 * GitHub Actions saatte bir çalıştırır: `node scripts/stats.ts <klasör>`
 * Ağ hatasında dosyalara dokunmaz ve hata koduyla ÇIKMAZ (her aksaklıkta e-posta gelmesin).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CHAPTER_COUNT,
  COUNTER_API,
  DEATH_BUCKETS,
  DETAIL_KEYS,
  GATE_KEYS,
  K,
  KILLER_IDS,
  LANG_IDS,
  MINUTES,
  NS_LIVE,
  RUN_STEPS,
  SOURCE_IDS,
} from '../src/telemetry/keys.ts';

export type Values = Record<string, number>;
export interface Snapshot {
  /** Türkiye saatiyle gün: 2026-12-24 */
  day: string;
  at: number;
  v: Values;
}
export interface Data {
  /** Son okumada değişiklik vardı: bitmemiş koşular için bir sonraki saatte tekrar okunur */
  dirty: boolean;
  /** Gün başına bir kayıt (o günün son hâli) */
  days: Snapshot[];
}

const TZ = 'Europe/Istanbul';
const REPO = 'https://github.com/emrekurbanci/shadow-legion';
const GAME = 'https://emrekurbanci.github.io/shadow-legion/';
/** Bunun altında oyuncu varken yüzdeler yanıltıcıdır */
const FEW = 20;

const CHAPTER_NAMES = ['Karanlık Zindan', 'Lanetli Bataklık', 'Buz Mezarlığı'];
const KILLER_NAMES: Record<(typeof KILLER_IDS)[number], string> = {
  runner: 'İblis',
  tank: 'Dev',
  ranged: 'Büyücü',
  splitter: 'Zombi',
  elite: 'Boynuzlu şövalye',
  kamikaze: 'Yarasa',
  ghoulet: 'Küçük zombi',
  miniboss: 'Mezar Bekçisi',
  boss: 'Bölüm lordu',
};
const LANG_NAMES: Record<(typeof LANG_IDS)[number], string> = {
  en: 'İngilizce',
  tr: 'Türkçe',
  es: 'İspanyolca',
  it: 'İtalyanca',
  fr: 'Fransızca',
  zh: 'Çince',
  ja: 'Japonca',
  ko: 'Korece',
  hi: 'Hintçe',
};

export const dayOf = (ms: number): string => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(ms);
const stamp = (ms: number): string =>
  new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, dateStyle: 'long', timeStyle: 'short' }).format(ms);
const pct = (a: number, b: number): string => (b > 0 ? `%${Math.round((100 * a) / b)}` : '-');
const duration = (min: number): string =>
  min < 60 ? `${Math.round(min)} dk` : `${Math.floor(min / 60)} sa ${Math.round(min % 60)} dk`;

function bars(rows: [string, number][], total: number): string {
  const w = Math.max(...rows.map(([l]) => l.length));
  const lines = rows.map(([label, n]) => {
    const k = total > 0 ? Math.min(1, n / total) : 0;
    const f = Math.round(k * 20);
    return `${label.padEnd(w)}  ${'█'.repeat(f)}${'░'.repeat(20 - f)}  ${pct(n, total).padStart(4)}  (${n})`;
  });
  return ['```text', ...lines, '```'].join('\n');
}

/** Rapor yalnızca sayılardan ve bu dosyadaki sabit adlardan oluşur; dışarıdan gelen metin yazılmaz. */
export function report(data: Data, now: number): string {
  const last = data.days.at(-1);
  const v = last?.v ?? {};
  const n = (k: string): number => v[k] ?? 0;
  const players = n(K.player);
  const sessions = n(K.session);
  const chapters = Array.from({ length: CHAPTER_COUNT }, (_, c) => c);
  const runs = chapters.reduce((a, c) => a + n(K.start(c)), 0);
  const today = dayOf(now);
  // Ertesi gün dönebilecek olanlar: bugünden önce gelmiş oyuncular
  const eligible = data.days.filter((d) => d.day < today).at(-1)?.v[K.player] ?? 0;

  const out: string[] = ['# Gölge Lejyonu: oyuncu verileri', ''];
  out.push(
    last && players > 0
      ? `Son değişiklik: **${stamp(last.at)}**. Yeni veri geldikçe saatte bir güncellenir. ` +
          `Beklemek istemezsen [buradan](${REPO}/actions/workflows/stats.yml) **Run workflow**'a bas.`
      : `Henüz sayılan oyuncu yok. Biri [oyunu](${GAME}) açınca en geç bir saat içinde burada görünür.`,
    '',
  );
  if (players > 0 && players < FEW) {
    out.push(
      `> Şu an ${players} oyuncu var. ${FEW} kişinin altında yüzdeler şansa bağlıdır, kesin sonuç çıkarma.`,
      '',
    );
  }
  out.push(
    '| Oyuncu | Oturum | Toplam süre | Oyuncu başına süre | Koşu | Oyuncu başına koşu | Ertesi gün dönen |',
    '| --: | --: | --: | --: | --: | --: | --: |',
    `| **${players}** | ${sessions} | ${duration(n(K.minute))} | ${players ? duration(n(K.minute) / players) : '-'} | ` +
      `${runs} | ${players ? (runs / players).toFixed(1) : '-'} | ` +
      `${eligible > 0 ? `${pct(n(K.back1), eligible)} (${n(K.back1)}/${eligible})` : 'yarın belli olur'} |`,
    '',
  );
  if (players === 0) return `${out.join('\n')}\n`;

  out.push(
    '## Bir girişte ne kadar kalıyorlar',
    '',
    'Her satır, o süreyi geçen oturumların oranı. Sert düşüşün olduğu yer, sıkıldıkları yerdir.',
    '',
    bars(
      MINUTES.map((m) => [`${m} dk`, n(K.sessionMin(m))]),
      sessions,
    ),
    '',
    '## Kaç koşu bitiriyorlar',
    '',
    bars(
      RUN_STEPS.map((r) => [`${r} koşu`, n(K.runStep(r))]),
      players,
    ),
    '',
    '## Bölümler',
    '',
    '| Bölüm | Başlanan | Zafer | Ölüm | Menüden çıkan | Kapatıp giden |',
    '| :-- | --: | --: | --: | --: | --: |',
  );
  for (const c of chapters) {
    const [s, w, d, q] = [K.start(c), K.win(c), K.death(c), K.quit(c)].map(n);
    out.push(
      `| ${c + 1}. ${CHAPTER_NAMES[c]} | ${s} | ${w} (${pct(w, s)}) | ${d} (${pct(d, s)}) | ${q} | ${Math.max(0, s - w - d - q)} |`,
    );
  }
  out.push('');
  for (const c of chapters) {
    if (n(K.death(c)) === 0) continue;
    out.push(
      `### ${c + 1}. bölümde ne zaman ölüyorlar`,
      '',
      bars(
        Array.from({ length: DEATH_BUCKETS }, (_, m) => [
          m === DEATH_BUCKETS - 1 ? 'Boss (5:00+)' : `${m}:00-${m}:59`,
          n(K.deathMin(c, m)),
        ]),
        n(K.death(c)),
      ),
      '',
    );
  }
  const killers = KILLER_IDS.map((id): [string, number] => [KILLER_NAMES[id], n(K.killer(id))])
    .filter(([, x]) => x > 0)
    .sort((a, b) => b[1] - a[1]);
  if (killers.length > 0) {
    out.push(
      '## Onları ne öldürüyor',
      '',
      bars(
        killers,
        killers.reduce((a, [, x]) => a + x, 0),
      ),
      '',
    );
  }

  out.push('## Kimler oynuyor', '');
  const who: [string, number][] = [
    ['Telefon/tablet', n(K.touch)],
    ['Bilgisayar', n(K.mouse)],
    ['Oyun kasan cihaz', n(K.lag)],
    ...LANG_IDS.map((l): [string, number] => [`Dil: ${LANG_NAMES[l]}`, n(K.lang(l))]),
    ...SOURCE_IDS.map((s): [string, number] => [`Kaynak: ${s}`, n(K.source(s))]),
  ];
  out.push(
    bars(
      who.filter(([, x]) => x > 0),
      players,
    ),
    '',
  );

  out.push(
    '## Gün gün',
    '',
    '| Gün | Yeni oyuncu | Oturum | Oynanan süre | Koşu |',
    '| :-- | --: | --: | --: | --: |',
  );
  for (let i = data.days.length - 1; i >= Math.max(0, data.days.length - 14); i--) {
    const a = data.days[i];
    const b = data.days[i - 1]?.v ?? {};
    const diff = (k: string): number => (a.v[k] ?? 0) - (b[k] ?? 0);
    out.push(
      `| ${a.day} | ${diff(K.player)} | ${diff(K.session)} | ${duration(diff(K.minute))} | ` +
        `${chapters.reduce((x, c) => x + diff(K.start(c)), 0)} |`,
    );
  }
  out.push(
    '',
    '## Notlar',
    '',
    '- Oyuncu = cihaz. Aynı kişi telefondan ve bilgisayardan girerse 2 sayılır.',
    `- Kendi cihazını saydırmamak için o cihazda bir kez [bu linki](${GAME}?ben=1) aç.`,
    `- Linkin sonuna \`?k=whatsapp\`, \`?k=shorts\` gibi ekleyip paylaşırsan nereden geldikleri görünür (${SOURCE_IDS.join(', ')}).`,
    '- İsim, IP adresi ya da cihaz numarası tutulmaz; yalnızca toplam sayılar vardır.',
  );
  return `${out.join('\n')}\n`;
}

/** Okunan değerleri güne işler. Değişiklik yoksa null. */
export function merge(data: Data, v: Values, now: number): Data | null {
  const prev = data.days.at(-1)?.v ?? {};
  const changed = Object.keys(v).some((k) => (prev[k] ?? 0) !== v[k]);
  if (!changed && !data.dirty) return null;
  if (!changed) return { ...data, dirty: false };
  const day = dayOf(now);
  return { dirty: true, days: [...data.days.filter((d) => d.day !== day), { day, at: now, v }] };
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Sayacın değeri; hiç artmadıysa 0; okunamadıysa hata fırlatır. */
async function read(key: string): Promise<number> {
  let why = '';
  for (let i = 0; i < 4; i++) {
    await sleep(380 + i * 4000); // sınır: 10 saniyede 30 istek
    try {
      const r = await fetch(`${COUNTER_API}/get/${NS_LIVE}/${key}`, { signal: AbortSignal.timeout(15_000) });
      if (r.status === 404) return 0;
      if (r.ok) {
        const n = Number(((await r.json()) as { value?: unknown }).value);
        if (Number.isSafeInteger(n) && n >= 0) return n;
        why = 'geçersiz değer';
      } else {
        why = `HTTP ${r.status}`;
        if (r.status === 429) await sleep(10_000);
      }
    } catch (e) {
      why = String(e);
    }
  }
  throw new Error(`${key} okunamadı: ${why}`);
}

async function main(dir: string): Promise<void> {
  const file = join(dir, 'veri.json');
  const data: Data = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as Data)
    : { dirty: false, days: [] };
  const prev = data.days.at(-1)?.v ?? {};
  const v: Values = {};
  for (const k of GATE_KEYS) v[k] = await read(k);
  if (!data.dirty && GATE_KEYS.every((k) => (prev[k] ?? 0) === v[k])) {
    console.log('Yeni veri yok.');
    return;
  }
  const skipped = Array.from({ length: CHAPTER_COUNT }, (_, c) => c).filter((c) => v[K.start(c)] === 0);
  for (const k of DETAIL_KEYS) v[k] = skipped.some((c) => k.startsWith(`b${c + 1}-`)) ? 0 : await read(k);
  const next = merge(data, v, Date.now());
  if (!next) return;
  writeFileSync(file, `${JSON.stringify(next)}\n`);
  writeFileSync(join(dir, 'README.md'), report(next, Date.now()));
  console.log(`Yazıldı: ${v[K.player]} oyuncu, ${v[K.session]} oturum.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2] ?? '.').catch((e: unknown) => {
    console.log(`::warning::Sayaçlar okunamadı, bir sonraki saatte tekrar denenecek. ${String(e)}`);
  });
}
