# forge3d: Shadowfall Arena'nın çizim atölyesi

Oyundaki şövalye, iblisler, boss'lar, arena, ara sahneler ve film müziği buradaki kodla üretilir. Oyunun kendisi bu klasörü kullanmaz; çıktılar `arena/src/assets` içindedir.

## Gerekenler

- `npm i three @pixiv/three-vrm esbuild` (bu klasörde), Chrome, ffmpeg, gcc, Python (numpy, scipy, Pillow)
- `models/` klasöründe pixiv VRoid Studio'nun CC0 örnek avatarları: `Vita.vrm`, `Sendagaya_Shino.vrm`, `Sakurada_Fumiriya.vrm`. Büyük oldukları için depoda yok.
- `tex/` klasöründe film dokuları. `arena/stage.c` ve `arena/sky.c` üretir, onlar da depoda yok.

Ara dosyalar `OUT` klasörüne yazılır (varsayılan `/tmp/g3`).

## Üretim

```sh
npx esbuild src/film.ts src/mobs.ts src/bands.ts src/props.ts src/export.ts --bundle --format=esm --outdir=dist
node serve.mjs &   # sayfaları 5300 kapısından sunar
```

| Ne                          | Komut                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| Sürü kareleri               | `node tools/bake.mjs mobs imp,bat,claw,horned,brute 16,6,8 1.62 2 1.0 0.88 2048 1.9`           |
| Boss kareleri               | `node tools/bake.mjs king king 14,6,6 1.45 2 1.05 0.88 2048 2.95` (diğer ikisi 1.55)            |
| Yeni canavar ve boss kareleri | `node tools/bake2.mjs wraith 1.62 2 1.0 0.86 2048 2.75 12,6,8` (açıları ve hareketleri kendi tarifinden; ölçüler aşağıda) |
| Gölge yoldaşlar            | `OUT=$OUT/ally node tools/ally.mjs 1.05 2 1.0 1`, menüdeki büyükleri `OUT=$OUT/ally/loom node tools/loom.mjs`, sonra `python3 tools/ally.py $OUT/ally` |
| Hareketi kare kare görmek   | `node tools/strip.mjs cikti.png "imp:hit:1,claw:hit:1" 16,6,8 1.62`                            |
| Kesme bantları (yüzler)     | `node tools/bands.mjs`                                                                         |
| Yeni boss'ların bantları     | `node tools/near.mjs golem,brood,witch,cerberus,twin`                                          |
| Tek karaktere bakış         | `node tools/look.mjs king "run:0.1:0.4,hit:1:0.4" 260`                                         |
| Filmden deneme karesi       | `node tools/cut.mjs "film=intro&only=throne&w=720&h=1280&ss=1.5" "taht:1,kral:1.4"`            |
| Filmin kareleri             | `node tools/parts.mjs intro 720 1280 $OUT/p_ip city,rise,throne,ula,gate`                      |
| Final kareleri              | `node tools/parts.mjs end 720 1280 $OUT/p_ep crown,dawn`                                       |
| Kareleri videoya kodlama    | `python3 tools/encode.py $OUT/p_ip intro ../../arena/src/assets/film/intro_p.mp4 28`           |
| Film müziği                 | `python3 score/score.py intro intro.wav`, ardından `ffmpeg -i intro.wav -q:a 3 intro.mp3`      |
| Oyun müziği                 | `python3 score/dnb.py $OUT/muzik run,boss,menu`, ardından aşağıdaki kodlama                    |

Yeni türlerin bake2 ölçüleri (`px ss çizgi kalite sayfa R kareler`): hayalet `1.62 2 1.0 0.86 2048 2.75 12,6,8`, golem `1.45 2 1.05 0.82 2048 2.3 12,6,6`, örücü `1.45 2 1.05 0.82 2048 2.5 12,6,6`, cadı `1.5 2 1.05 0.83 2048 2.1 12,6,6`, üç başlı `1.4 2 1.05 0.82 2048 1.9 12,6,6`; küçükler `1.62 2 1.0 0.88 2048 R` ile, `R` tazıda 1.55, alevde 1.6, bölünende 1.35, kozada 1.3, sunakta 1.5; muhafız `1.8 14,6,8`, hazine iblisi `1.6 14,6,8`. `R` küçük kalırsa konsola TASTI yazar.

Bantlar tek sayfada iki sütun, beş satır durur: `e0, e1`, sonra boss'lar `config.ts` içindeki `BOSS_IDS` sırasıyla.

### Oyun müziği

172 vuruşluk, eş uzunlukta katmanlar: `run_drum`, `run_bass`, arenanın ezgisi (`hook_keep`, `hook_garden`, `hook_sky`), `boss_low`, `boss_high`, `menu`. Oyun hepsini aynı anda döndürür, dövüşe göre açar kapar (`arena/src/audio.ts`). Davul, bas ve `boss_high` belleği yormasın diye tek kanaldır.

```sh
for k in run_drum:80k:1 run_bass:64k:1 boss_high:64k:1 boss_low:128k:2 hook_keep:96k:2 hook_garden:96k:2 hook_sky:96k:2 menu:96k:2; do
  IFS=: read n r c <<< $k; ffmpeg -y -i $OUT/muzik/$n.wav -ac $c -b:a $r ../../arena/src/assets/music/$n.mp3
done
```

Yatay film 1280x720 ile aynı komutlardan çıkar (`_l.mp4`). Sahneler `src/film.ts`, karakterler `src/boss.ts` ve `src/horde.ts`, müzik `score/score.py` içindedir. Filmdeki bir anı değiştirirsen altyazı zamanları `arena/src/scenes/Story.ts`, müzikteki karşılığı `score/score.py` içinde.

## Arenalar

Dört arena da aynı plandadır (dokuz kapı, on iki ışık, ortada rün çemberi); yalnız boya değişir. Hepsi 1.5 ölçekte, 3 boya yarıçapıyla çizilir.

```sh
cd arena && gcc -O3 -march=native -ffast-math -fopenmp stage.c -o stage -lm && gcc -O3 -march=native -ffast-math -fopenmp bright.c -o bright -lm
./bright 0 1.5 $OUT/garden.ppm 3 && ./bright 0 1.5 $OUT/garden_front.ppm 3 1   # Kiraz Bahçesi
./bright 1 1.5 $OUT/temple.ppm 3 && ./bright 1 1.5 $OUT/temple_front.ppm 3 1   # Gök Tapınağı
DAWN=1 ./stage 1.5 $OUT/dawn.ppm 3 && DAWN=1 ./stage 1.5 $OUT/dawn_front.ppm 3 1   # Şafakta Kale
python3 dress2.py garden && python3 dress2.py sky && python3 dress2.py dawn   # eşyalar, ön katman, önizleme
```

Fener, ateş çanağı ve yosunlu taşlar `tools/props.mjs` ile (`OUT=$OUT/lamps`) çizilir, `tools/lamps.py` tek sayfada toplar.

## Açık Dünya

Dört diyarın zemini kenarları birleşen karodur (1040,865 birim), eşyalar oyunun kamerasıyla (0,56 radyan) çizilir. Eşyalar `src/wild.ts` içinde, yerleşimleri `arena/src/lands.ts` içindedir.

```sh
cd arena && gcc -O3 -march=native -ffast-math -fopenmp ground.c -o ground -lm
for i in 0 1 2 3; do ./ground $i 1536 $OUT/ground$i.ppm 3; done   # bahçe, kale, gök, kül
cd .. && node tools/wild.mjs   # $OUT/lands altına tek tek
python3 tools/wild.py          # arena/src/assets/lands
```

Seçim ekranındaki `hunt_*.webp` resimleri oyundan alınmış karelerdir (720x265).

## Şövalyenin elindeki silahlar

Oyundaki silahlar kodla kurulur (`arena/src/hero3d/arms.ts`), burada yalnız çantadaki simgeleri çizilir (`src/gear.ts`):

```sh
npx esbuild src/gear.ts --bundle --format=esm --outfile=dist/gear.js
node tools/gear.mjs 192 4 1 gear.png   # sonra 88 kalitede webp: arena/src/assets/gear.webp
```

`hero.bin` yeniden üretilirse kılıcının üçgenleri sona alınır; yoksa başka silah takılınca eski kılıç da görünür:

```sh
node tools/arms.mjs ../../arena/src/assets/hero.bin
```
