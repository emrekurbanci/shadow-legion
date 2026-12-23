import { params } from '../params';
import {
  COUNTER_API,
  DEATH_BUCKETS,
  K,
  MINUTES,
  NS_LIVE,
  NS_TEST,
  RUN_STEPS,
  SOURCE_IDS,
  TOWER_STEPS,
} from './keys';

/** Sayaçlar yalnızca oyunun bu adresteki web sürümünde çalışır (portal paketi, Android ve yerel test hariç). */
export const LIVE_HOST = 'emrekurbanci.github.io';
const STORE_KEY = 'sl_sayac';
const GAP_MS = 400;
/** Bir cihazın bir günde gönderebileceği en fazla +1 */
export const DAILY_CAP = 200;
const TICK_SEC = 5;
/** Bu kadar süre dokunulmazsa ekran açık olsa da oynanmıyor sayılır */
const IDLE_MS = 60_000;

export interface TeleEnv {
  host: string;
  search: string;
  touch: boolean;
  /** Tarayıcıda "Beni izleme" (DNT / GPC) açık mı */
  optOut: boolean;
  bot: boolean;
  get(k: string): string | null;
  set(k: string, v: string): boolean;
  send(url: string): void;
  later(fn: () => void, ms: number): void;
  now(): number;
}

interface State {
  /** Yerel takvim günü numarası; 0 = hiç açılmadı */
  first: number;
  last: number;
  runs: number;
  lag: boolean;
  /** Geliştiricinin kendi cihazı: sayılmaz */
  off: boolean;
  sentDay: number;
  sent: number;
}

export type RunEnd = 'win' | 'death' | 'quit';

export function dayNumber(ms: number): number {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

/** Kaç kişi, ne kadar oynuyor, nerede bırakıyor? Yalnızca toplam sayaçlara +1 ekler; kimlik üretmez. */
export class Telemetry {
  /** 'none': bu sürümde sayaç yok · 'owner': cihaz ?ben=1 ile hariç tutuldu · 'on': sayıyor */
  readonly status: 'none' | 'owner' | 'on';
  private readonly ns: string;
  private readonly storeKey: string;
  private readonly st: State;
  private queue: string[] = [];
  private busy = false;
  private activeSec = 0;
  private minutes = 0;
  private lastInput = 0;

  constructor(private readonly env: TeleEnv) {
    const q = new URLSearchParams(env.search);
    const test = q.get('sayac') === 'test';
    this.ns = test ? NS_TEST : NS_LIVE;
    this.storeKey = test ? `${STORE_KEY}_test` : STORE_KEY;
    this.st = this.load();
    const here = env.host === LIVE_HOST || (test && env.host === 'localhost');
    if (here && !test && q.has('ben')) this.st.off = q.get('ben') !== '0';
    // Kayıt tutulamıyorsa yeni/eski oyuncu ayırt edilemez: hiç sayma
    if (!here || env.bot || env.optOut || !this.save()) this.status = 'none';
    else this.status = this.st.off ? 'owner' : 'on';
    this.lastInput = env.now();
  }

  private load(): State {
    const s: State = { first: 0, last: 0, runs: 0, lag: false, off: false, sentDay: 0, sent: 0 };
    try {
      const raw = JSON.parse(this.env.get(this.storeKey) ?? '{}') as Record<string, unknown>;
      for (const k of ['first', 'last', 'runs', 'sentDay', 'sent'] as const) {
        const v = raw[k];
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0) s[k] = v;
      }
      s.lag = raw.lag === true;
      s.off = raw.off === true;
    } catch {
      /* bozuk kayıt: baştan */
    }
    return s;
  }

  private save(): boolean {
    return this.env.set(this.storeKey, JSON.stringify(this.st));
  }

  private hit(key: string): void {
    if (this.status !== 'on') return;
    const today = dayNumber(this.env.now());
    if (this.st.sentDay !== today) {
      this.st.sentDay = today;
      this.st.sent = 0;
    }
    if (this.st.sent >= DAILY_CAP) return;
    this.st.sent++;
    this.queue.push(key);
    this.pump();
  }

  private pump(): void {
    if (this.busy) return;
    const key = this.queue.shift();
    if (key === undefined) return;
    this.busy = true;
    this.send(key);
    this.env.later(() => {
      this.busy = false;
      this.pump();
    }, GAP_MS);
  }

  private send(key: string): void {
    this.env.send(`${COUNTER_API}/hit/${this.ns}/${key}`);
  }

  /** Sayfa kapanıyor: sırada bekleyenleri hemen gönder. */
  flush(): void {
    for (const key of this.queue.splice(0, 12)) this.send(key);
  }

  /** Oyun açıldı (oturum başı, bir kez). */
  open(lang: string): void {
    if (this.status !== 'on') return;
    const s = this.st;
    const today = dayNumber(this.env.now());
    if (s.first === 0) {
      s.first = today;
      this.hit(K.player);
      this.hit(this.env.touch ? K.touch : K.mouse);
      this.hit(K.lang(lang));
      const src = new URLSearchParams(this.env.search).get('k') ?? '';
      if ((SOURCE_IDS as readonly string[]).includes(src)) this.hit(K.source(src));
    } else if (today > s.last) {
      const d = today - s.first;
      this.hit(d === 1 ? K.back1 : d < 7 ? K.back2 : K.back7);
    }
    this.hit(K.session);
    s.last = Math.max(s.last, today);
    this.save();
  }

  input(): void {
    this.lastInput = this.env.now();
  }

  /** Her TICK_SEC saniyede bir; `visible`: sekme önde mi. */
  tick(visible: boolean): void {
    if (this.status !== 'on' || !visible || this.env.now() - this.lastInput > IDLE_MS) return;
    this.activeSec += TICK_SEC;
    if (this.activeSec < (this.minutes + 1) * 60) return;
    this.minutes++;
    this.hit(K.minute);
    if ((MINUTES as readonly number[]).includes(this.minutes)) this.hit(K.sessionMin(this.minutes));
    this.save();
  }

  runStart(chapter: number): void {
    this.hit(K.start(chapter));
  }

  runEnd(chapter: number, sec: number, how: RunEnd, killer: string | undefined): void {
    if (this.status !== 'on') return;
    this.hit(how === 'win' ? K.win(chapter) : how === 'death' ? K.death(chapter) : K.quit(chapter));
    if (how === 'death') {
      this.hit(K.deathMin(chapter, Math.min(DEATH_BUCKETS - 1, Math.floor(sec / 60))));
      if (killer) this.hit(K.killer(killer));
    }
    this.countRun();
  }

  private countRun(): void {
    this.st.runs++;
    if ((RUN_STEPS as readonly number[]).includes(this.st.runs)) this.hit(K.runStep(this.st.runs));
    this.save();
  }

  towerStart(): void {
    this.hit(K.towerStart);
  }

  towerEnd(floor: number, died: boolean, killer: string | undefined): void {
    if (this.status !== 'on') return;
    this.hit(died ? K.towerDeath : K.towerQuit);
    for (const n of TOWER_STEPS) if (floor >= n) this.hit(K.towerStep(n));
    if (died && killer) this.hit(K.killer(killer));
    this.countRun();
  }

  boardJoin(): void {
    this.hit(K.boardJoin);
  }

  challenge(): void {
    this.hit(K.challenge);
  }

  /** Cihaz düşük kaliteye düştü (cihaz başına bir kez). */
  lag(): void {
    if (this.status !== 'on' || this.st.lag) return;
    this.st.lag = true;
    this.hit(K.lag);
    this.save();
  }

  static readonly TICK_MS = TICK_SEC * 1000;
}

function browserEnv(): TeleEnv {
  const w = typeof window === 'undefined' ? null : window;
  const nav = w?.navigator as (Navigator & { globalPrivacyControl?: boolean }) | undefined;
  return {
    host: w?.location.hostname ?? '',
    search: w?.location.search ?? '',
    touch: w?.matchMedia?.('(pointer: coarse)').matches ?? false,
    optOut: nav?.doNotTrack === '1' || nav?.globalPrivacyControl === true,
    bot: params.bot || params.debug,
    get(k) {
      try {
        return w?.localStorage.getItem(k) ?? null;
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        w?.localStorage.setItem(k, v);
        return w !== null;
      } catch {
        return false;
      }
    },
    send(url) {
      // Yanıt önemli değil; ulaşılamazsa oyun etkilenmez
      void fetch(url, {
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
      }).catch(() => undefined);
    },
    later: (fn, ms) => void setTimeout(fn, ms),
    now: () => Date.now(),
  };
}

export const tele = new Telemetry(browserEnv());

/** Oyun açılışında bir kez, dil belli olduktan sonra. */
export function startTelemetry(lang: string): void {
  if (tele.status !== 'on') return;
  tele.open(lang);
  const touched = (): void => tele.input();
  for (const e of ['pointerdown', 'pointermove', 'keydown']) {
    window.addEventListener(e, touched, { passive: true, capture: true });
  }
  setInterval(() => tele.tick(!document.hidden), Telemetry.TICK_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) tele.flush();
  });
}
