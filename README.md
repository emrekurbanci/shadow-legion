# Gölge Lejyonu (Night Warden: Shadow Legion)

Dikey ekranda, tek başparmakla oynanan, hibrit-casual survivor-like. Düşmanları öldür; düşenler **gölge askerlere** dönüşüp seninle savaşsın.

- 🎮 **Oyna (GitHub Pages):** https://emrekurbanci.github.io/shadow-legion/
- 📋 Geliştirme planı: [`docs/mvp-plan.md`](docs/mvp-plan.md)
- 🕹️ Eski prototip (referans): [`prototype/gece-muhafizi-prototip.html`](prototype/gece-muhafizi-prototip.html)

> Pages yalnızca `main` dalına push'ta yayınlanır. Geliştirme dalında (`claude/**`) CI (lint + test + smoke) çalışır ama site güncellenmez.

## Durum

| Kilometre taşı | Durum |
|---|---|
| M0 İskelet (Vite+TS+Phaser, lint, Vitest, Playwright, pages.yml) | ✅ Bitti |
| M1 Prototip taşıma (joystick, kılıç/hançer, XP, level-up, düşmanlar, kodla sprite) | ✅ Bitti |
| M2 Android derlemesi + gizlilik sayfası | ⏳ Sırada |
| M3 Diriliş twist'i (ShadowArmy, formasyon, ordu kartları) | ✅ Bitti |
| M4 Koşu yapısı (5 dk, mini/final boss, General, Results) | ⏳ |
| M5 Meta + kayıt (altın, ekipman, yetenek, bölümler, günlük, SaveService) | ⏳ |
| M6 Reklam (AdService, 6 placement) | ⏳ |
| M7 Juice + ses + i18n | ⏳ (i18n altyapısı ve temel juice hazır) |
| M8 Performans (havuzlar ✅, otomatik kalite, `?debug=1`) | ⏳ (havuz/hash hazır) |
| M9 Mağaza hazırlığı | ⏳ |

**Sıradaki oturum:** M4'ten devam (M2 Android derlemesi doğrulanmadıysa önce onu kontrol et).

## Geliştirme

```bash
npm ci
npm run dev          # http://localhost:5173/shadow-legion/
npm run check        # lint + typecheck + birim testler
npm run build        # dist/ (Pages base: /shadow-legion/)
npm run test:e2e     # Playwright smoke (önce build gerekir; headless Chromium)
```

URL parametreleri: `?bot=1` (otomatik oynayan test botu) · `?debug=1` (test kancası; M8'de FPS/entity göstergesi) · `?seed=N` (sabit RNG) · `?lang=tr|en` · `?autostart=1` (menüyü atla) · `?devads=1` (M6'da sahte reklam).

Kontrol: ekranın alt %60'ına dokun ve sürükle (yüzen joystick); klavyede WASD / oklar, `Esc` duraklatır.

## Mimari

```
src/config.ts       tüm denge sayıları (düşmanlar, dalgalar, kartlar, ordu...)
src/systems/        saf (Phaser'sız) simülasyon: World, Combat, EnemySpawner, ShadowArmy, XP,
                    LevelUp, Stats, Pools, SpatialHash, Rng, Bot, Events
src/scenes/         Boot, Preload, Menu, Run (sim'i sürer + render), Hud (UI), Results
src/art/            kodla çizilen sprite üreticileri (Phaser Graphics → generateTexture)
src/i18n/           tr.json, en.json, t()
src/ui/             Joystick, Button
tests/unit/         Vitest: havuz, uzamsal hash, ordu, kartlar, bot simülasyonu
tests/e2e/          Playwright smoke (60 sn bot koşusu)
```

Simülasyon ile render ayrıdır: `World.step(dt, ix, iy)` sabit 1/60 sn adımla çalışır; `RunScene` yalnızca `World`'ü okuyup havuzlanmış sprite'ları günceller. Bu sayede oyun mantığı Node'da (Vitest) bot ile 5 dakikalık koşular olarak test edilir.

## Kararlar

- **Phaser 4.3** (güncel kararlı sürüm) kullanıldı. Vite 8, TypeScript **6.0** (typescript-eslint henüz 6.1+ desteklemediği için sabitlendi), Vitest 5.
- **Mantıksal çözünürlük 540×960**, `Scale.FIT` ile ortalanır. Yatay tablette yanlarda boşluk kalır (oyun dikey tasarlandı).
- **Cinzel fontu** Google Fonts yerine `@fontsource/cinzel` ile pakete gömüldü (APK çevrimdışı çalışmalı). Gövde metni sistem fontu.
- **y-sıralama yok:** katmanlar sabit derinlikte (gölge < düşman < kahraman); Phaser'ın her kare derinlik sıralaması pahalı olduğundan.
- **Sabit katman çizimi:** her varlık havuzu için başlangıçta sabit sayıda `Image` yaratılır; aktif olmayanlar gizlenir (update döngüsünde `new` yok).
- **Kart havuzu 19 kart** (11 kahraman + 8 ordu), hepsi 5 seviyeli. Üç karttan en az biri %70 ihtimalle ordu kartıdır; `weight` ile Lejyon çağrısı/Diriliş daha sık çıkar.
- **Ordu limiti kartlarla 50'ye** çıkar (başlangıç 20, Lejyon çağrısı +6/seviye); yetenek ağacı (M5) 80'e tamamlar.
- **Bölünen düşmanın yavrusu** (`ghoulet`) 6 tipin dışında, yalnızca bölünmeden doğan yardımcı bir tiptir.
- **Kamikaze (yarasa)** dirilmez; temasta patlar ve oyuncu/gölgelere alan hasarı verir.
- **Gölge temas hasarı:** düşmanın `dmg × 0.5` hasar/sn'si; gölgeler çatışma dışında 1.5 hp/sn yenilenir.
- **CI:** `test` işi (lint, format, typecheck, vitest, build) Pages deploy'unu kapılar. Playwright smoke paralel çalışır ama deploy'u engellemez (yazılım render'ı ile süre/kararlılık değişebilir).
- **Smoke testi** 60 sn gerçek zamanlı bot koşusudur; yazılım WebGL'de simülasyonun >20 sn ilerlemesini, hata olmamasını ve oyunun canlı kalmasını doğrular.
- Dev sunucusu ve `vite preview` taban yolu `/shadow-legion/`'dır.

## Bilinen sorunlar

- Gerçek cihazda (3 GB RAM / Mali-G52) FPS henüz ölçülmedi; simülasyon adımı 300 düşman + 80 gölgede ~0,4 ms (masaüstü, Node) ölçüldü. Render maliyeti M8'de gerçek cihazda doğrulanacak.
- Hasar sayıları `Phaser.Text` havuzudur (36 adet); M8'de BitmapText'e geçilebilir.
- Denge ayarları bot simülasyonuyla yapıldı; insan oyuncu geri bildirimiyle gözden geçirilmeli.

## v1.1 fikirleri (kapsam dışı)

IAP, sunucu, hesap/giriş, çok oyunculu mod, liderlik tablosu, interstitial reklam, analitik SDK.
