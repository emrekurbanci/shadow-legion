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
| Sürü kareleri               | `node tools/bake.mjs mobs imp,bat,claw,horned,brute 12,2,3 1.62 2 1.0 0.88 2048 1.9`           |
| Boss kareleri               | `node tools/bake.mjs king king 14,3,3 1.45 2 1.05 0.88 2048 2.95`                              |
| Kesme bantları (yüzler)     | `node tools/bands.mjs`                                                                         |
| Tek karaktere bakış         | `node tools/look.mjs king "run:0.1:0.4,hit:1:0.4" 260`                                         |
| Filmden deneme karesi       | `node tools/cut.mjs "film=intro&only=throne&w=720&h=1280&ss=1.5" "taht:1,kral:1.4"`            |
| Filmin kareleri             | `node tools/parts.mjs intro 720 1280 $OUT/p_ip city,rise,throne,ula,gate`                      |
| Final kareleri              | `node tools/parts.mjs end 720 1280 $OUT/p_ep crown,dawn`                                       |
| Kareleri videoya kodlama    | `python3 tools/encode.py $OUT/p_ip intro ../../arena/src/assets/film/intro_p.mp4 28`           |
| Film müziği                 | `python3 score/score.py intro intro.wav`, ardından `ffmpeg -i intro.wav -q:a 3 intro.mp3`      |
| Oyun müziği                 | `python3 score/loops.py run run.wav` (`menu`, `boss`), ardından `ffmpeg -i run.wav -b:a 112k run.mp3` |

Yatay film 1280x720 ile aynı komutlardan çıkar (`_l.mp4`). Sahneler `src/film.ts`, karakterler `src/boss.ts` ve `src/horde.ts`, müzik `score/score.py` içindedir. Filmdeki bir anı değiştirirsen altyazı zamanları `arena/src/scenes/Story.ts`, müzikteki karşılığı `score/score.py` içinde.
