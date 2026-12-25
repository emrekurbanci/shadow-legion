/**
 * Oyun portalı (CrazyGames) ile konuşan katman, iki oyunda ortak: reklam, bulut kaydı, ses ayarı, oyuncunun adı.
 * Yalnızca portal paketinde açılır (`PORTAL=1`); kendi sitemizde ve uygulamada her çağrı sessizce boşa düşer.
 * Kurallar: https://docs.crazygames.com/requirements/ads/ ve /sdk/game/
 */
const SRC = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
/** Ödüllü video teklifleri arasında en az bu kadar beklenir (ms) */
const REST = 150_000;

type AdKind = 'midgame' | 'rewarded';
interface Settings {
  muteAudio?: boolean;
}
interface Sdk {
  init(): Promise<void>;
  environment: string;
  ad: {
    requestAd(
      kind: AdKind,
      cb: { adStarted(): void; adFinished(): void; adError(e?: { code?: string }): void },
    ): void;
  };
  game: {
    settings?: Settings;
    addSettingsChangeListener(f: (s: Settings) => void): void;
    gameplayStart(): void;
    gameplayStop(): void;
    loadingStart(): void;
    loadingStop(): void;
    happytime(): void;
  };
  user: {
    systemInfo?: { locale?: string };
    getUser(): Promise<{ username?: string; profilePictureUrl?: string } | null>;
  };
  data: { getItem(k: string): string | null; setItem(k: string, v: string): void };
}

export const portal = {
  /** Oyuncunun portaldaki dili ('' = bilinmiyor) */
  lang: '',
  /** Portalda oturum açmış oyuncu */
  user: null as { name: string; pic: string } | null,
  /** Reklamın çalıştığı görüldü mü: tanıtım döneminde ve engelleyicide ödüllü düğmeler hiç çıkmaz */
  ads: false,
};

let sdk: Sdk | null = null;
/** Oyunun kayıt anahtarı (iki oyun aynı portalda karışmasın) */
let mine = 'oyun';
let playing = false;
let last = -REST;
/** Kayıt yeri açılışta bir kez seçilir: geç gelen portal kaydı yarım bir oyunla ezilmesin */
let cloud: Sdk['data'] | null = null;
let hush: (why: 'site' | 'ad', on: boolean) => void = () => undefined;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
/** Portalın hatası oyunu düşürmez. */
function call(f: (s: Sdk) => void): void {
  if (!sdk) return;
  try {
    f(sdk);
  } catch {
    /* portal cevap vermedi: oyun sürer */
  }
}

function load(src: string): Promise<void> {
  return new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => bad(new Error('portal'));
    document.head.appendChild(s);
  });
}

async function connect(): Promise<Sdk | null> {
  const get = (): Sdk | undefined => (window as { CrazyGames?: { SDK?: Sdk } }).CrazyGames?.SDK;
  if (!get()) await load(SRC);
  const s = get();
  if (!s) return null;
  await s.init();
  return s.environment === 'disabled' ? null : s;
}

/** Oyun kurulmadan önce bir kez; `id` oyunun kayıt öneki. Portal birkaç saniyede gelmezse oyun onsuz açılır. */
export async function openPortal(id: string): Promise<void> {
  mine = id;
  if (!__PORTAL__) return;
  sdk = await Promise.race([connect().catch(() => null), wait(7000).then(() => null)]);
  if (!sdk) return;
  call((s) => s.game.loadingStart());
  portal.lang = sdk.user.systemInfo?.locale ?? '';
  try {
    sdk.data.getItem(`${mine}_save`);
    cloud = sdk.data;
  } catch {
    cloud = null;
  }
  try {
    portal.ads = localStorage.getItem(`${mine}_ads`) === '1';
  } catch {
    /* depolama kapalı */
  }
  await Promise.race([
    sdk.user
      .getUser()
      .then((u) => {
        if (u?.username) portal.user = { name: u.username, pic: u.profilePictureUrl ?? '' };
      })
      .catch(() => undefined),
    wait(1200),
  ]);
}

/** Ses motoru hazır olunca: portalın sessiz ayarı oyundakinden önce gelir. */
export function bindSound(mute: typeof hush): void {
  hush = mute;
  call((s) => {
    mute('site', s.game.settings?.muteAudio === true);
    s.game.addSettingsChangeListener((q) => mute('site', q.muteAudio === true));
  });
}

/** Yükleme bitti. */
export const loaded = (): void => call((s) => s.game.loadingStop());

/** Dövüş sürüyor mu: menü, duraklatma ve reklam mola sayılır. */
export function playtime(on: boolean): void {
  if (on === playing) return;
  playing = on;
  call((s) => (on ? s.game.gameplayStart() : s.game.gameplayStop()));
}

/** Büyük an: Kral düştü, yeni diyar açıldı. */
export const cheer = (): void => call((s) => s.game.happytime());

// ---------- kayıt ----------
/** Portalda buluta, başka yerde tarayıcıya yazılır. */
export const store = {
  get(key: string): string | null {
    try {
      // Portal bağlanmadan önce oynamış olanın kaydı da bulunur
      return cloud?.getItem(key) ?? localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, v: string): void {
    try {
      if (cloud) cloud.setItem(key, v);
      else localStorage.setItem(key, v);
    } catch {
      /* depolama kapalı: oyun kayıtsız sürer */
    }
  },
};

// ---------- reklam ----------
/** Reklam sırasında ekrana dokunulmaz. */
function curtain(): () => void {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(4,5,11,.55)';
  for (const e of ['pointerdown', 'pointerup', 'touchstart', 'click'])
    d.addEventListener(e, (q) => q.stopPropagation());
  document.body.appendChild(d);
  const keys = (e: KeyboardEvent): void => e.stopImmediatePropagation();
  addEventListener('keydown', keys, true);
  return () => {
    d.remove();
    removeEventListener('keydown', keys, true);
  };
}

function works(on: boolean): void {
  portal.ads = on;
  try {
    localStorage.setItem(`${mine}_ads`, on ? '1' : '0');
  } catch {
    /* depolama kapalı */
  }
}

function ad(kind: AdKind): Promise<boolean> {
  const s = sdk;
  if (!s) return Promise.resolve(false);
  return new Promise((res) => {
    const open = curtain();
    let over = false;
    let timer = 0;
    const end = (ok: boolean, code = ''): void => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      hush('ad', false);
      open();
      // Tanıtım döneminde reklam kapalıdır, engelleyicide açılmaz: ikisinde de ödüllü düğme gösterilmez
      if (ok || code) works(code !== 'adsDisabled' && code !== 'adblock');
      res(ok);
    };
    // Portal hiç cevap vermezse oyun kilitli kalmaz
    timer = window.setTimeout(() => end(false), 12_000);
    try {
      s.ad.requestAd(kind, {
        adStarted: () => {
          clearTimeout(timer);
          timer = window.setTimeout(() => end(false), 180_000);
          hush('ad', true);
        },
        adFinished: () => end(true),
        adError: (e) => end(false, e?.code ?? 'other'),
      });
    } catch {
      end(false, 'other');
    }
  });
}

/** Koşu arası reklam: sıklığını portal ayarlar, yoksa oyun beklemeden sürer. */
export const interlude = (): Promise<boolean> => ad('midgame');

/** Şimdi ödüllü video önerilebilir mi */
export const canReward = (): boolean => sdk !== null && portal.ads && performance.now() - last > REST;

/** Ödüllü video: sonuna dek izlendiyse true. */
export async function reward(): Promise<boolean> {
  const ok = await ad('rewarded');
  if (ok) last = performance.now();
  return ok;
}
