import { COUNTER_API } from '../src/telemetry/keys.ts';

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Sayacın değeri; hiç oluşturulmadıysa null; okunamadıysa hata fırlatır. */
export async function readCounter(ns: string, key: string): Promise<number | null> {
  let why = '';
  for (let i = 0; i < 4; i++) {
    await sleep(380 + i * 4000); // sınır: 10 saniyede 30 istek
    try {
      const r = await fetch(`${COUNTER_API}/get/${ns}/${key}`, { signal: AbortSignal.timeout(15_000) });
      if (r.status === 404) return null;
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

/** GitHub Actions'ta uyarı bırakır ama işi başarısız saymaz: her aksaklıkta e-posta gelmesin. */
export function warn(what: string, e: unknown): void {
  console.log(`::warning::${what}, bir sonraki saatte tekrar denenecek. ${String(e)}`);
}
