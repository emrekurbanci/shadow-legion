# Gölge Lejyonu (Night Warden: Shadow Legion)

> Bu depoda iki oyun var: **Gölge Lejyonu** (kökte) ve **Shadowfall Arena** (`arena/`, https://emrekurbanci.github.io/shadow-legion/arena/; ayrıntısı [`arena/README.md`](arena/README.md)).

Dikey ekranda, tek başparmakla oynanan, hibrit-casual survivor-like. Düşmanları öldür; düşenler **gölge askerlere** dönüşüp seninle savaşsın.

- 🎮 **Oyna (GitHub Pages):** https://emrekurbanci.github.io/shadow-legion/
- 📊 **Oyuncu verileri:** https://github.com/emrekurbanci/shadow-legion/tree/stats (saatte bir güncellenir, GitHub bazen geciktirir)
- 📋 Geliştirme planı: [`docs/mvp-plan.md`](docs/mvp-plan.md)
- 🕹️ Eski prototip (referans): [`prototype/gece-muhafizi-prototip.html`](prototype/gece-muhafizi-prototip.html)

> Pages yalnızca `main` dalına push'ta yayınlanır. Geliştirme dalında (`claude/**`) CI (lint + test + smoke) çalışır ama site güncellenmez.

## Durum

| Kilometre taşı                                                                     | Durum                                                                                 |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| M0 İskelet (Vite+TS+Phaser, lint, Vitest, Playwright, pages.yml)                   | ✅ Bitti                                                                              |
| M1 Prototip taşıma (joystick, kılıç/hançer, XP, level-up, düşmanlar, kodla sprite) | ✅ Bitti                                                                              |
| M2 Android derlemesi + gizlilik sayfası                                            | ✅ Debug APK; imzalı AAB keystore bekliyor                                            |
| M3 Diriliş twist'i (ShadowArmy, formasyon, ordu kartları)                          | ✅ Bitti                                                                              |
| M4 Koşu yapısı (5 dk, mini/final boss, General, Results)                           | ✅ Bitti                                                                              |
| M5 Meta + kayıt (altın, ekipman, yetenek, bölümler, günlük, SaveService)           | ✅ Bitti                                                                              |
| M6 Reklam (AdService, 6 placement)                                                 | ⏳                                                                                    |
| M7 Juice + ses + i18n                                                              | ✅ Bitti (9 dil, kodla üretilen ses ve müzik)                                         |
| M7.5 Sonsuz Kule, 6 bölüm, çini mühürleri, sıralama tablosu                        | ✅ Bitti                                                                              |
| M8 Performans (havuzlar ✅, otomatik kalite, `?debug=1`)                           | ⏳ Otomatik kalite, atlas, BitmapText, `?debug=1` hazır; gerçek cihaz ölçümü bekliyor |
| M9 Mağaza hazırlığı                                                                | ⏳                                                                                    |

**Sıradaki oturum:** M6'dan devam (Android derlemesi Actions'ta yeşil; imzalı AAB'yi, kullanıcı keystore secret'larını ekledikten sonra doğrula).

## Geliştirme

```bash
npm ci
npm run dev          # http://localhost:5173/shadow-legion/
npm run check        # lint + typecheck + birim testler
npm run build        # dist/ (Pages base: /shadow-legion/)
npm run test:e2e     # Playwright smoke (önce build gerekir; headless Chromium)
```

URL parametreleri: `?bot=1` (otomatik oynayan test botu) · `?debug=1` (FPS, kare süresi, varlık sayıları) · `?start=SN` (koşuyu o saniyeden başlat) · `?seed=N` (sabit RNG) · `?lang=tr` (en, tr, es, it, fr, zh, ja, ko, hi) · `?autostart=1` (menüyü atla) · `?kule=1` (bot/autostart ile: Sonsuz Kule'den başla) · `?devads=1` (M6'da sahte reklam).

Kontrol: ekranın alt %60'ına dokun ve sürükle (yüzen joystick); klavyede WASD / oklar, `Esc` duraklatır.

## Oyuncu verileri

Web sürümü (`emrekurbanci.github.io`) kimlik içermeyen sayaçlar artırır, **Oyuncu verileri** görevi (`.github/workflows/stats.yml`) bunları saatte bir okuyup raporu [`stats`](https://github.com/emrekurbanci/shadow-legion/tree/stats) dalına yazar. Beklemeden güncellemek için: **Actions → Oyuncu verileri → Run workflow**.

- `?ben=1`: bu cihazı bir daha sayma (geliştiricinin telefonu/tableti) · `?ben=0`: geri aç
- `?k=whatsapp` (instagram, tiktok, shorts, discord, reddit): oyuncunun hangi paylaşımdan geldiği
- `?sayac=test`: gerçek sayılara karışmayan deneme sayaçları
- Sayaç adları `src/telemetry/keys.ts`, gönderim `src/telemetry/index.ts`, rapor `scripts/stats.ts`. Yeni sayaç eklenince `public/privacy.html` de güncellenmeli.
- Sayaçlar ücretsiz [Abacus](https://abacus.jasoncameron.dev) servisindedir ve herkese açıktır; kötü niyetli biri sayıları şişirebilir. Günde birkaç yüz oyuncu aşılırsa kendi servisimize geçilmeli.
- Portal paketi (`npm run build:portal`), Android sürümü, `?bot=1` ve `?debug=1` hiçbir şey göndermez.

## Sonsuz Kule ve sıralama

- Kurallar `src/meta/tower.ts`: 10 katta bir diyar değişir ve lordu gelir; yenilen lord lejyona katılır. Hedef 100. kat, sonrası da sürer.
- Sıralama `src/board/`: oyuncu takma ad yazarsa haftalık rekoru iki sayaçla saklanır (ad + kat/süre/oyuncu numarası). Saatlik görev (`scripts/board.ts`) bunları denetleyip `stats` dalındaki `liderlik.json`'a yazar; oyun bu dosyayı ve dosyaya henüz girmemiş sonuçları okur, yani tablo canlıdır. Okunan sonuçlar cihazda birikir; GitHub'ın zamanlayıcısı saatlerce gecikse de (yeni depolarda oluyor) tablo eksik kalmaz.
- Eşit katta o kata önce çıkan üsttedir. Tablo pazartesi 00:00 UTC'de sıfırlanır, genel sıralama durur.
- Bir oyuncuyu çıkarmak için `stats` dalına `engel.json` ekle: `[oyuncu numarası]` (numara `liderlik.json`'da adın yanında).
- `?siralama=1`: oyunu doğrudan sıralama ekranında açar.
- `?rakip=EMRE.17`: "Meydan oku" düğmesinin ürettiği link; menüde ve kulede geçilecek hedef olarak görünür.
- Skoru tarayıcı gönderdiği için kararlı biri hile yapabilir; olanaksız hızlar ve uygunsuz adlar otomatik elenir.
- CrazyGames'in kendi sıralaması davetle açılıyor; açılırsa oraya aynı kat değeri gönderilecek.

### Sıradaki fikirler

İzmir, Ankara ve Eskişehir kapıları · silahın kademe atladıkça görünümünün değişmesi · haftalık "kapı taşması" etkinliği · başka oyuncuların gölgesiyle karşılaşma

## Android (Capacitor)

- Kimlik: `com.emrekurbanci.shadowlegion` · Ad: `Shadow Legion` · Capacitor **8.x** (compileSdk/targetSdk 36, minSdk 24)
- Eklentiler: `@capacitor/app`, `@capacitor/preferences`, `@capacitor/haptics` (AdMob M6'da eklenir)
- Manifest: yalnızca portrait, tam ekran (immersive), AdMob **test** App ID meta-data'sı, Android geri tuşu Run sahnesinde duraklatma menüsünü açar.
- `android/` klasörü commit'lidir; derleme çıktıları ve `cap sync`'in ürettiği dosyalar `.gitignore`'dadır.

```bash
npm run cap:sync     # web'i derle + android'e kopyala
npm run resources    # ikon/splash PNG'lerini kodla üret + Android kaynaklarını oluştur (@capacitor/assets)
```

### Debug APK nereden indirilir? (tablet yeterli)

1. GitHub'da repo → **Actions** → **Android** → **Run workflow** (dal: `main`) — ya da `v0.1.0` gibi bir etiket push'la.
2. İş bitince (≈5-8 dk) çalışmaya tıkla → en altta **Artifacts** → `shadow-legion-debug-apk` (zip içinde `app-debug.apk`).
3. Tabletinde zip'i aç, APK'ya dokun; "bilinmeyen kaynaklardan kuruluma izin ver" iste­nirse izin ver.

Etiketle (`v*`) tetiklenirse APK (ve varsa AAB) **GitHub Release**'e de eklenir.

### Upload keystore'u oluşturma ve secret olarak ekleme

Play Store'a yüklenecek imzalı **AAB** için 4 secret gerekir: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Secret yoksa workflow kırılmaz; yalnızca debug APK üretir.

**Yol A — Windows laptop (keytool):**

```powershell
# JDK 17+ kuruluysa (keytool gelir)
keytool -genkeypair -v -storetype PKCS12 -keystore upload.keystore -alias upload -keyalg RSA -keysize 2048 -validity 10000
# sorulan parolayı not et (depo ve anahtar parolası AYNI olmalı)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.keystore")) | Set-Clipboard
```

Sonra GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**: `ANDROID_KEYSTORE_BASE64` (panodaki metin), `ANDROID_KEYSTORE_PASSWORD` (parola), `ANDROID_KEY_PASSWORD` (aynı parola), `ANDROID_KEY_ALIAS` (`upload`).

**Yol B — yalnızca tablet:** GitHub Codespaces tarayıcıda çalışır.

1. Repo sayfasında yeşil **Code** → **Codespaces** → **Create codespace on main**.
2. Açılan terminalde: `bash scripts/make-keystore.sh`
3. Terminalin yazdığı 4 değeri (isim + değer) uzun basıp kopyala ve yukarıdaki **Secrets** sayfasına tek tek yapıştır.
4. `upload.keystore` dosyasını sol dosya ağacında sağ tık → **Download** ile cihazına yedekle (kaybedersen Play Console'da "upload key reset" gerekir). Dosyayı repoya ekleme; `.gitignore` `*.keystore`'u dışarıda tutar.

> Keystore ve parolaları asla sohbete veya repoya yazma; yalnızca GitHub Secrets'a gir.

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

Simülasyon ile render ayrıdır: `World.step(dt, ix, iy)` verilen süre kadar ilerler; `RunScene` yalnızca `World`'ü okuyup havuzlanmış sprite'ları günceller. Bu sayede oyun mantığı Node'da (Vitest) bot ile 5 dakikalık koşular olarak test edilir.

## Kararlar

- **Phaser 4.3** (güncel kararlı sürüm) kullanıldı. Vite 8, TypeScript **6.0** (typescript-eslint henüz 6.1+ desteklemediği için sabitlendi), Vitest 5.
- **Mantıksal çözünürlük 540×960**, `Scale.FIT` ile ortalanır. Yatay tablette yanlarda boşluk kalır (oyun dikey tasarlandı).
- **Cinzel fontu** Google Fonts yerine `@fontsource/cinzel` ile pakete gömüldü (APK çevrimdışı çalışmalı). Gövde metni sistem fontu.
- **Görseller:** `src/art/sprites.ts` içindeki harf haritalarından üretilen özgün piksel sanat; tümü tek atlas dokusunda. Gölge asker = öldürülen düşmanın mor kopyası. Mor yalnızca orduya ayrılmıştır, düşmanlarda kullanma.
- **Gölge ölümü mor değil:** beyaz ruh yükselir (Ölüm patlaması kartıyla turuncu patlama); mor duman yalnızca diriliştir.
- **Vuruş/uyarı parlaması ADD tint:** FILL çizimi düz lekeye çeviriyordu.
- **Hitstop yalnızca elit/boss ölümünde:** vuruşta da olunca ordu eliti her dövdüğünde oyun üst üste 40 ms donuyordu.
- **Adım = gerçek kare süresi** (en fazla 1/40 sn'lik parçalar). Sabit 1/60 adım bazı karelerde 0, bazılarında 2 adım ilerleyip titretiyordu.
- **Partiküller NORMAL karışım modunda:** ADD/NORMAL karışınca her geçiş yeni bir çizim çağrısıydı.
- **Önce CrazyGames (ücretsiz), sonra Play Store.** Portal paketi: `npm run build:portal` → `dist-portal/` ve `dist-portal.zip` (göreli yollar; portalın reklamı, bulut kaydı ve ses ayarı `src/portal.ts` ile bağlı). Kapaklar ve İngilizce tanıtım `store/` içinde. Yeni başvurular 10 Ocak 2027'de açılıyor.
- **9 dil** (`src/i18n/*.json`): anahtar ve `{parametre}` eşitliği testte. Yeni metni 9 dosyaya da ekle. Uzun çeviriler `fit()` ile küçülür, satır kaydırma için `wrap()` kullan. HUD'da yalnızca sayılar bitmap font.
- **Ses/müzik** `src/audio.ts`: tamamı WebAudio ile üretilir. Olay → ses eşlemesi `EV_SFX`.
- **Geniş ekran:** yükseklik sabit 960, genişlik 540–1707. Arayüz ortadaki 540'lık sütunda (`centerColumn`), dünya 1.3x yakın. Düşmanlar görüş dikdörtgeninin dışında doğar.
- **Kalıcı ilerleme sayıları `src/meta/data.ts`'te.** `progress.ts` saf fonksiyonlardır (test edilir), `save.ts` şema + `migrate()` + yedek slot. Yeni alan eklerken `newSave()`'e varsayılanını koymak yeter; eksik/bozuk alanlar varsayılana döner.
- **Ekipmanda kuşanma yok:** en iyi parça kendiliğinden kuşanılır, oyuncu yalnızca birleştirir.
- **8. yetenek "Komutan"** (gölge hasarı): planda "revive sonrası kalkan"dı ama revive M6'da geliyor.
- **Giriş serisi kaçırılınca sıfırlanmaz.** Yarıda bırakılan koşunun kazancı da verilir.
- **Bölümler** `data.ts` → `CHAPTERS`: zorluk çarpanı, dalga karışımı, zemin ve düşman tonu.
- **General otomatik kaydedilir** (planda düğmeydi): kaçırılabilecek bir dokunuş olmasın. Bir sonraki koşuda kullanılır.
- **Zorluk (1. bölüm):** acemi oyuncu botlarının çoğu 5:00'e ulaşacak şekilde ayarlandı.
- **y-sıralama yok:** katmanlar sabit derinlikte (gölge < düşman < kahraman); Phaser'ın her kare derinlik sıralaması pahalı olduğundan.
- **Sabit katman çizimi:** her varlık havuzu için başlangıçta sabit sayıda `Image` yaratılır; aktif olmayanlar gizlenir (update döngüsünde `new` yok).
- **Kart havuzu 21 kart** (13 kahraman + 8 ordu), hepsi 5 seviyeli. Üç karttan en az biri %70 ihtimalle ordu kartıdır; `weight` ile Lejyon çağrısı/Diriliş daha sık çıkar.
- **Ordu limiti kartlarla 50'ye** çıkar (başlangıç 20, Lejyon çağrısı +6/seviye); yetenek ağacı (M5) 80'e tamamlar.
- **Bölünen düşmanın yavrusu** (`ghoulet`) 6 tipin dışında, yalnızca bölünmeden doğan yardımcı bir tiptir.
- **Kamikaze (yarasa)** dirilmez; temasta patlar ve oyuncu/gölgelere alan hasarı verir.
- **Gölge temas hasarı:** düşmanın `dmg × 0.5` hasar/sn'si; gölgeler çatışma dışında 1.5 hp/sn yenilenir.
- **CI:** `test` işi (lint, format, typecheck, vitest, build) Pages deploy'unu kapılar. Playwright smoke paralel çalışır ama deploy'u engellemez (yazılım render'ı ile süre/kararlılık değişebilir).
- **Smoke testi** 60 sn gerçek zamanlı bot koşusudur; yazılım WebGL'de simülasyonun >20 sn ilerlemesini, hata olmamasını ve oyunun canlı kalmasını doğrular.
- Dev sunucusu ve `vite preview` taban yolu `/shadow-legion/`'dır.
- **Capacitor 8.x** seçildi (plan da 8.x diyor): Capacitor 9 CLI'ı Node ≥24 ister; sandbox'ta Node 22 var. Şablon zaten `compileSdk 36 / targetSdk 36 / minSdk 24` veriyor. Eklentiler 8.x'e sabit (`~`).
- **android.yml:** keystore yoksa `bundleRelease` atlanır (imzasız AAB üretmeyiz); `versionCode = GITHUB_RUN_NUMBER`, `versionName` = etiket (etiketsizde `0.0.N-dev`). İmzalama `ANDROID_KEYSTORE_PATH` ortam değişkeni varsa devreye girer (`app/build.gradle`).
- **Gizlilik sayfası** (`public/privacy.html`, TR+EN) iletişim olarak GitHub Issues'ı gösterir; Play Store'a göndermeden önce bir e-posta eklemek isteyebilirsin.
- **İkon/splash** `scripts/gen-resources.mjs` ile kodla üretilir (Playwright canvas); `resources/` altına yazılır.
- **Çentik payı:** HUD üst boşluğu `env(safe-area-inset-top)` ile hesaplanır (`ui/safeArea.ts`).

## Bilinen sorunlar

- Android derlemesi sandbox'ta yapılamaz (Android SDK / `dl.google.com` yok); `claude/**` dalında `android/**` değişince Actions derler. **İmzalı AAB henüz üretilmedi** (keystore secret'ları yok); AAB boyutu (<40 MB) ilk imzalı derlemede doğrulanacak. Debug APK ≈12,8 MB.
- **FPS gerçek GPU'da ölçülemedi.** Sandbox'ta yalnızca yazılım WebGL (SwiftShader) var: 300 düşman + 80 gölgede kare başına JS maliyeti ≈1,5 ms (sim+render çağrıları; 16,7 ms bütçenin çok altında) ve simülasyon adımı ≈0,4 ms ölçüldü, ancak yazılım rasterizasyonuyla ekran hızı ≈26 FPS çıktı. Gerçek masaüstü GPU'sunda 60 FPS beklenir; **tablette/masaüstünde `?debug=1` ile gerçek FPS doğrulanmalı** (M8'de FPS göstergesi eklenecek). Hedef cihaz (Mali-G52) ölçümü M8.
- Denge ayarları bot simülasyonuyla yapıldı; insan oyuncu geri bildirimiyle gözden geçirilmeli.

## v1.1 fikirleri (kapsam dışı)

IAP, sunucu, hesap/giriş, çok oyunculu mod, liderlik tablosu, interstitial reklam, analitik SDK.
