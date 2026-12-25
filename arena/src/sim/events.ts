/** Simülasyon → çizim/ses/his olayları. */
export const EV = {
  SLASH: 1,
  FINISH: 2,
  HIT: 3,
  CRIT: 4,
  KILL: 5,
  KILL_BIG: 6,
  HURT: 7,
  DASH: 8,
  WAVE: 9,
  BOLT: 10,
  GEM: 11,
  HEAL: 12,
  COIN: 13,
  CHEST: 14,
  LEVEL: 15,
  COMBO: 16,
  TORCH: 17,
  SHOOT: 18,
  WIND: 19,
  LEAP: 20,
  BOOM: 21,
  SLAM: 22,
  RUSH: 23,
  ELITE: 24,
  BOSS: 25,
  BOSS_DEAD: 26,
  CHAMPION: 27,
  /** Diriliş ışığı indi */
  REVIVE: 28,
  DEATH: 29,
  WALL: 30,
  RELIGHT: 31,
  ULT: 32,
  ULT_HIT: 33,
  ULT_READY: 34,
  /** 3 Dakika: son düzlük ve bitiş */
  LAST: 35,
  TIMEUP: 36,
  /** Boss Yarışı: mola başladı (v = devrilen boss) */
  REST: 37,
  /** Çizgi kesik ya da boss kılıcı */
  CLEAVE: 38,
  BEAM: 39,
  /** Kalkana çarpan darbe */
  BLOCK: 40,
  /** Hazine iblisi göründü / kaçtı */
  GOLD_IN: 41,
  GOLD_OUT: 42,
  /** Boss ruhu alındı (v = tür) */
  SOUL: 43,
  /** Evrim alındı (v = kart) */
  EVO: 44,
  /** Sunak attı */
  PULSE: 45,
  /** Koza çatladı */
  HATCH: 46,
  /** Oyuncunun yarığı, kasırgası */
  RIFT: 47,
  /** Gölge ikizin savuruşu (v = açı) */
  SHADE: 48,
  /** Şövalye düştü ama kalkacak */
  FALL: 49,
  // Açık Dünya
  /** Zincir fırladı (v = açı), bir ava saplandı, av yutuldu (v = tür) */
  CHAIN: 50,
  HOOK: 51,
  EAT: 52,
  /** Güç arttı (v = hangi güç) */
  GROW: 53,
  /** Mühür kırıldı (v = kaçıncı) */
  SEAL: 54,
  /** Sürü şövalyeyi gördü */
  ALERT: 55,
  /** Kapıya basıldı (v: 0 kampın kapısı, 1 sonraki diyarın kapısı, 2 çadır) */
  GATE: 56,
  /** Gizli sandık açıldı */
  LOOT: 57,
  /** Bekçi devrildi, kapı açıldı (v = diyar) */
  LAND: 58,
  /** Kampa dönüldü */
  HOME: 59,
  /** Öz toplandı (v = güç) */
  ESS: 60,
  // Eşyalar
  /** Eşya düştü (v = nadirlik), alındı (v = `finds` sırası) */
  FALLEN: 61,
  ITEM: 62,
  /** Zırhın kalkanı darbeyi kesti; darbeden sıyrıldı; Ruh Zırhı can verdi */
  GUARD: 63,
  SLIP: 64,
  MEND: 65,
  // Açık Dünya olayları
  /** Olay başladı, kazanıldı, kaçtı (v: 0 göktaşı, 1 ödüllü av, 2 lanetli sandık); lanet başladı */
  HAPPEN: 66,
  WON: 67,
  MISSED: 68,
  CURSED: 69,
  /** Gece çöktü, şafak söktü */
  DUSK: 70,
  DAWN: 71,
  /** Gölge yoldaş (v: 0 yükseldi, 1 ilk kez yükseldi, 2 ve sonrası saldırı: ALLY_HITS sırası) */
  ALLY: 72,
  // Silahlar
  /**
   * Çekiç yere indi (v = yarıçap); tırpan biçti; katana hemen ikinci kesiği atıyor. `ULT` ve `ULT_HIT` de
   * silahın duruşunu taşır (v = FORM_IDS sırası).
   */
  POUND: 73,
  REAP: 74,
  PETAL: 75,
} as const;
