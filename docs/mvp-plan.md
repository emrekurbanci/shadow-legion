# Gölge Lejyonu — MVP Geliştirme Planı

> Claude Code'a yazılacak tek satır: **`docs/mvp-plan.md dosyasını oku ve uygula.`**

## ROL

Kıdemli bir mobil oyun geliştiricisisin. Bu GitHub reposunda (`emrekurbanci/shadow-legion`) **"Gölge Lejyonu"** (EN: *Night Warden: Shadow Legion*) adlı bir oyunun MVP'sini geliştireceksin. Oyun dikey ekranda (portrait), tek başparmakla oynanan, hibrit-casual bir survivor-like olacak.

Repo kökünde `gece-muhafizi-prototip.html` adında, daha önce yazılmış tek dosyalık bir HTML5/JS prototip var. **Önce onu oku.** Çalışan mekanikleri (otomatik saldırı, yörünge kılıçları, atılan hançerler, XP kristalleri, 3 seçenekli level-up, boss, karanlık fantezi görünümü) koruyarak yeni mimariye taşı. Sonra dosyayı referans olarak `prototype/` klasörüne taşı.

Kullanıcı çoğunlukla tabletten çalışıyor. Oyun **her zaman tarayıcıda oynanabilir** kalmalı.

## OTURUM AKIŞI

- **İlk oturum:** M0 → M1 → M2 → M3'ü yap, sonra dur.
- **Sonraki oturumlar:** README'deki "Durum" bölümüne bak ve sıradaki kilometre taşından devam et. Kullanıcı başka bir kapsam söylerse onu uygula.
- **Durduğunda kullanıcıya şunları ver:**
  - GitHub Pages linki
  - Debug APK'nin nereden indirileceği
  - Upload keystore'un nasıl oluşturulup secret olarak ekleneceği. Kısa ve Türkçe yaz; kullanıcının o an yalnızca tableti olabilir, Windows laptopu da var.

## ÇALIŞMA KURALLARI

- Küçük kilometre taşlarıyla (M0…M9) ilerle. Her kilometre taşının sonunda:
  1. Build ve testleri çalıştır.
  2. README'deki "Durum" bölümünü güncelle.
  3. Anlamlı bir mesajla commit ve push yap.
- Her kilometre taşının sonunda 5 satırlık bir özet ver: ne yapıldı, nasıl test edilir (GitHub Pages linki), bilinen sorunlar.
- Belirsizlikte en basit çözümü seç ve README'deki "Kararlar" bölümüne yaz. Soru sormak için çalışmayı durdurma.
- GUI editörü yok; her şey kodla ve CLI ile yapılacak. Android SDK sandbox'ta olmayabilir, Android derlemesi GitHub Actions'ta yapılacak.
- Playwright tarayıcısı sandbox'a kurulamazsa smoke testi yalnızca GitHub Actions'ta çalıştır; bunu engel sayma.
- GitHub Pages kaynağı repo ayarlarında zaten **GitHub Actions** olarak seçili. Site adresi: `https://emrekurbanci.github.io/shadow-legion/` (Vite `base`: `/shadow-legion/`).

## TEKNOLOJİ YIĞINI

- TypeScript + Vite + Phaser (güncel kararlı sürüm, WebGL renderer, Canvas fallback).
- Capacitor (güncel kararlı sürüm, 8.x) ve şu eklentiler:
  - `@capacitor-community/admob` (Capacitor sürümüyle eşleşen major sürüm)
  - `@capacitor/preferences`
  - `@capacitor/haptics`
  - `@capacitor/app`
- Test: Vitest (oyun mantığı birim testleri) + Playwright (headless Chromium ile "oyun açılıyor, 60 sn'lik bot koşusunda çöküyor mu" smoke testi).
- Lint/format: ESLint + Prettier.

## PROJE YAPISI

```
/src
  main.ts, config.ts            (tüm denge sayıları tek yerde, burada)
  /scenes   Boot, Preload, Menu, Run, Results, Meta (Ekipman/Yetenek/Bölüm)
  /systems  EnemySpawner, Combat, ShadowArmy, LevelUp, Boss, XP, Pools, SpatialHash, Juice (shake, hitstop, flash), Audio
  /art      kodla çizilen sprite üreticileri (aşağıya bak)
  /meta     SaveService, Economy, Gear, Talents, DailyRewards, AfkChest, Chapters
  /ads      AdService.ts (arayüz), WebAdService.ts, NativeAdService.ts, ads.config.ts
  /i18n     tr.json, en.json + basit t() fonksiyonu (cihaz dili TR ise Türkçe, değilse İngilizce)
  /ui       HUD, joystick, butonlar
/public     privacy.html, ikon kaynakları
/prototype  gece-muhafizi-prototip.html (referans)
/android    (Capacitor tarafından üretilip commit edilecek)
/.github/workflows  pages.yml, android.yml
```

## GÖRSEL VE SES (DIŞ ASSET YOK)

- **Sprite'lar:** Tüm sprite'lar Boot/Preload sahnesinde Phaser Graphics ile kodla çizilip `generateTexture` ile dokuya çevrilsin. Prototipteki çizimleri temel al: kukuletalı muhafız, imp, gul, yarasa, tank, boss, kılıç, hançer, kristal. İnternetten görsel indirme. İleride gerçek çizimlerle değiştirilebilsin diye her sprite tek bir anahtar adıyla üretilsin.
- **Palet:**

  | Kullanım | Renk |
  |---|---|
  | Zemin | koyu gece moru/lacivert (#0d0a14 – #1a1424) |
  | Vurgu | altın #e8b04a |
  | Kan/hasar | #c8283c |
  | XP | turkuaz #4fd1e8 |
  | Gölge ordusu | mor (#8b5cf6 civarı, parlayan) |
  | Başlık fontu | Cinzel (Google Fonts) |

- **Ses:** Ses efektleri WebAudio ile prosedürel üretilsin (jsfxr tarzı küçük bir sentezleyici: vuruş, diriliş "whoosh", kristal toplama, level-up, boss). Ses dosyası gerekmesin.

## ÇEKİRDEK MEKANİK

- **Koşu:** 5:00 dakika. Mini-boss 2:30'da, final boss 5:00'te gelir. Ölünce veya final boss yenilince Results sahnesine geçilir.
- **Kontrol:** Ekranın alt %60'ında nereye dokunulursa orada beliren bir "floating joystick". Tek başparmak, saldırılar otomatik.
- **TWIST "Diriliş":**
  - Öldürülen düşman, config'deki ihtimalle (normal %15, elit %100) 0,4 sn'lik mor duman efektiyle gölge askere dönüşür.
  - Gölge askerler oyuncuyu boids benzeri gevşek bir formasyonla takip eder, en yakın düşmana otomatik saldırır ve sınırlı canları vardır.
  - Ordu limiti başlangıçta 20'dir; yetenek ve upgrade'lerle 80'e kadar çıkar.
  - Limit doluysa yeni diriliş, en zayıf gölgeyi güçlendirir.
- **Level-up:** 3 kart. Kart havuzu iki kategoriden oluşur, her kart 5 seviyeli ve toplamda en az 16 kart olmalı:
  - Kahraman: kılıç, hançer, alan hasarı, hız…
  - Ordu: diriliş şansı, ölünce patlama, okçu gölge, ordu 30+ iken kahraman bonusu…
- **General:** Final boss yenilince "General" olarak dirilir. Results ekranında "General'i kaydet" seçeneği çıkar; bir sonraki koşuya güçlü bir gölgeyle başlanır.
- **Düşmanlar:** 6 tip: koşucu, tank, menzilli, bölünen, elit, kamikaze. Dalgalar config'den gelir. Ekranda en fazla 300 düşman ve 80 gölge olur.

## OYUN HİSSİ (JUICE)

- **Vuruş:** 40 ms hitstop (yalnızca elit ve boss vuruşlarında), beyaz flash, havuzlu hasar sayıları, hafif kamera sarsıntısı, ölüm partikülleri.
- **Diriliş anı:** Mor duman, yükselen "whoosh" sesi ve native'de kısa titreşim (haptics).
- **Klip anları:** Ordu 25/50/75'e ulaşınca ekranın kenarında mor bir parıltı ve "LEJYON 50!" metni çıkar.
- **XP ve level-up:** Kristaller mıknatısla toplanır. Level-up anında zaman yavaşlar.
- **Ayarlar:** Tüm efektler ayarlardan kısılabilir. "Düşük kalite" modunda partiküller %70 azalır.

## META VE KAYIT SİSTEMİ

- **Para birimleri:** altın, ekipman parçaları, "ruh taşı" (nadir).
- **Ekipman:** Silah, zırh ve yüzük slotları. Aynı nadirlikte 3 parça birleşince bir üst nadirliğe çıkar. Her parça statlara basit bir modifikasyon verir.
- **Yetenek ağacı:** 8 düğüm: can, hasar, hız, ordu limiti, diriliş şansı, XP çekimi, altın bonusu, revive sonrası kalkan.
- **Bölümler:** MVP'de 3 bölüm olur; her birinin renk paleti ve düşman karışımı farklıdır. Bir bölümü bitirmek sonrakini açar.
- **Günlük:**
  - 7 günlük giriş ödülü (7. gün ruh taşı)
  - 3 günlük görev
  - AFK sandığı: son açılıştan beri geçen her saat için altın, en fazla 8 saat
- **SaveService:**
  - JSON şeması: `{version, gold, gear, talents, chapters, daily, settings, stats}`.
  - Web'de localStorage, native'de `@capacitor/preferences` kullanılır.
  - Şema versiyonu ve bir `migrate()` fonksiyonu olur.
  - Kayıt anları: koşu sonu, her meta değişikliği ve uygulama arka plana geçtiğinde (`App.addListener('pause')`).
  - İki kayıt slotu tutulur (main + backup); kayıt bozuksa yedekten dönülür.

## REKLAM ENTEGRASYONU (SOYUTLAMA ZORUNLU)

- **AdService arayüzü:** `init()`, `isRewardedReady(placement)`, `showRewarded(placement): Promise<{rewarded: boolean}>`.
- **Placement'lar:** `revive`, `double_rewards`, `reroll_levelup`, `daily_chest`, `afk_double`, `pre_run_general`.
- **WebAdService:** `Capacitor.isNativePlatform()` false ise kullanılır ve gerçek reklam göstermez.
  - Geliştirme modunda (`?devads=1`) 2 saniyelik bir "TEST AD" overlay'i gösterip ödülü verir.
  - Normal web modunda reklam butonları gizlenir ve oyun reklamsız çalışır.
- **NativeAdService:** `@capacitor-community/admob` ile çalışır.
  - Önce, gereken bölgelerde UMP consent akışını başlat (eklentinin consent API'si), sonra `AdMob.initialize` çağır.
  - Rewarded reklamı önceden yükle (`prepareRewardVideoAd`) ve `showRewardVideoAd` ile göster.
  - Ödülü **yalnızca** Rewarded olayı gelince ver.
  - Yükleme hatasında butonu "Reklam hazır değil" olarak devre dışı bırak; oyun asla takılmasın.
- **ads.config.ts:** Şimdilik **yalnızca** Google'ın resmi test kimlikleri:
  - App ID: `ca-app-pub-3940256099942544~3347511713`
  - Rewarded: `ca-app-pub-3940256099942544/5224354917`

  Gerçek ID'ler sonra build ortam değişkeni ya da secret ile eklenecek; kodda gerçek ID olmasın.
- **Politika:**
  - Her ödüllü reklam butonunda ödül açıkça yazsın ("İzle: 2x Altın").
  - Reklam yalnızca kullanıcı butona basınca açılsın.
  - Interstitial **yok**. Uygulama açılışında reklam **yok**.

## CAPACITOR ANDROID KURULUMU

- **Kimlik:** appId `com.emrekurbanci.shadowlegion`, appName `Shadow Legion`.
- **SDK sürümleri:** `npx cap add android` ile üretilen `/android` klasörünü commit et. `variables.gradle` içinde `compileSdkVersion = 36`, `targetSdkVersion = 36`, `minSdkVersion = 24` olsun.
- **AndroidManifest:**
  - AdMob `APPLICATION_ID` meta-data (test App ID)
  - Yalnızca portrait yönü
  - Tam ekran / immersive mod
  - Geri tuşu Run sahnesinde pause menüsünü açsın
- **İkon ve splash:** Kaynak PNG'leri kodla üret ve `/resources` altına koy. `@capacitor/assets` ile üretim komutunu README'ye yaz.

## GITHUB ACTIONS

1. **pages.yml:** `main`'e her push'ta `npm ci` → test → `vite build` → GitHub Pages'e deploy. Kullanıcı oyunu tablette bu adresten test edecek.
2. **android.yml:** `workflow_dispatch` ve `v*` tag push ile tetiklenir. Adımlar:
   1. checkout
   2. setup-node (LTS)
   3. setup-java (Temurin 21)
   4. android-actions/setup-android
   5. `npm ci` → `npm run build` → `npx cap sync android`
   6. Keystore'u base64 secret'tan çöz. Secret'lar: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
   7. `./gradlew bundleRelease assembleDebug`
   8. AAB'yi ve debug APK'yi artifact olarak yükle. Tag ile tetiklendiyse GitHub Release'e de ekle.

   `versionCode = GITHUB_RUN_NUMBER`, `versionName` = tag.
   - Secret'lar yoksa release adımı atlansın ve yalnızca debug APK üretilsin; workflow kırılmasın.
   - README'ye keystore oluşturma ve secret ekleme adımlarını Türkçe yaz. Biri Windows (keytool), biri sadece tableti olan kullanıcı için olmak üzere iki yol göster.

## PERFORMANS HEDEFLERİ (DÜŞÜK SEGMENT ANDROID)

- **Hedef cihaz:** 3 GB RAM, Mali-G52 sınıfı GPU, Android 10+.
- **FPS:** 300 düşman + 80 gölgede en az 30 FPS stabil; orta segmentte 60 FPS.
- **Bellek:** Tüm düşman, mermi, partikül ve hasar sayıları obje havuzundan gelsin. Update döngüsünde yeni obje veya closure yaratılmasın.
- **Çarpışma:** Uzamsal hash grid kullan (O(n²) yok). Fizik motoru kullanma, basit daire çarpışması yeterli.
- **Çizim:** Sprite batching korunsun; gerekirse kodla üretilen dokuları tek bir atlas'ta topla.
- **Otomatik kalite:** Bir FPS izleyici 3 saniye boyunca 40'ın altı ölçerse otomatik düşük kalite moduna geç (partiküller, gölge sayısının görseli, efektler).
- **Boyut ve açılış:** Web bundle (JS) gzip'li 1,5 MB altı, AAB 40 MB altı, soğuk açılış 4 sn altı.
- **Debug:** `?debug=1` ile FPS, entity sayısı ve bellek göstergesi açılsın.

## KİLOMETRE TAŞLARI VE KABUL KRİTERLERİ

| No | İş | Kabul |
|---|---|---|
| **M0** İskelet | Vite+TS+Phaser, lint, Vitest, Playwright, pages.yml. | Pages linkinde boş sahne açılıyor; CI yeşil. |
| **M1** Prototip taşıma | Hareket, joystick, otomatik saldırı, kılıç/hançer, XP, level-up, temel düşmanlar, kodla çizilen sprite'lar. | Tablette 5 dk oynanabiliyor; smoke test geçiyor. |
| **M2** Android derlemesi (reklamsız) + gizlilik sayfası | Capacitor kurulumu, android.yml, `public/privacy.html` (TR+EN; AdMob'un reklam kimliği ve cihaz verisi topladığını şimdiden açıklasın, çünkü reklam M6'da eklenecek). | Actions'tan indirilebilir debug APK çıkıyor; secret'lar eklenince imzalı AAB çıkıyor; privacy.html Pages'te açılıyor. |
| **M3** Diriliş twist'i | ShadowArmy sistemi, formasyon, ordu kartları. | 5 dk'da ordu 40+ olabiliyor; 300+80 entity'de masaüstünde 60 FPS. |
| **M4** Koşu yapısı | 5 dk zamanlayıcı, mini ve final boss, General dirilişi, Results. | Tam bir koşu baştan sona oynanıyor. |
| **M5** Meta + kayıt | Altın, ekipman birleştirme, yetenek ağacı, 3 bölüm, günlük ödül, AFK sandığı, SaveService. | Sayfa yenilenince ilerleme korunuyor; migrate testi var. |
| **M6** Reklam | AdService soyutlaması, 6 placement, WebAdService (`?devads=1`), NativeAdService (test ID). | Web'de reklamsız çalışıyor; devads ile tüm ödül akışları test edilebiliyor; APK'de test rewarded reklam açılıyor ve ödül veriyor. |
| **M7** Juice + ses + i18n | Tüm efektler, prosedürel sesler, haptics, TR/EN. | Dil cihaza göre değişiyor; ayarlardan efekt ve ses kısılabiliyor. |
| **M8** Performans | Havuzlar, otomatik kalite, `?debug=1`. | Düşük kalite modu tetiklenebiliyor; update döngüsünde allocation olmadığı kısa bir notla kanıtlanmış. |
| **M9** Mağaza hazırlığı | Playwright ile 1080x1920 mağaza ekran görüntüleri üreten script, 1024x500 feature graphic, 512x512 ikon, README'de "Data safety formu için toplanan veriler" listesi. | 6 ekran görüntüsü, feature graphic ve ikon üretiliyor. |

M2 bilinçli olarak öne alındı. Play Store'un 14 günlük kapalı testi en uzun bekleme; ilk imzalı AAB ne kadar erken çıkarsa test o kadar erken başlar.

## KAPSAM DIŞI (MVP'DE YAPMA)

IAP, sunucu, hesap/giriş, çok oyunculu mod, liderlik tablosu, interstitial, analitik SDK. Bunları README'de "v1.1 fikirleri" olarak listele.
