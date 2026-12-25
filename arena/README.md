# Shadowfall Arena

Kılıcı kendi savrulan bir şövalye, dört yandan gelen iblis sürüsü. Dikte ve yatayda, telefonda ve bilgisayarda oynanır; dokuz dil.

🎮 https://emrekurbanci.github.io/shadow-legion/arena/

## Nerede ne var

| Yer                                   | İçinde                                                                                                                          |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `src/sim`                             | Phaser'sız simülasyon: sürü, silahlar, boss'lar, Açık Dünya. Aynı tohum aynı koşu                                               |
| `src/config.ts`, `lands.ts`           | Canavarlar, kartlar, kalıcı güçler; diyarlar ve avın dengesi                                                                    |
| `src/gear.ts`                         | Eşyalar: dört yuva, on beş eşya, altı nadirlik; düşme, birleştirme, sandık, etki toplamı; silahların savruluşu (`FORMS`)        |
| `src/hero3d/arms.ts`                  | Elde görünen silahlar: kodla kurulan ağlar, tutuluşları, ışıkları                                                               |
| `src/ui/Film.ts`, `src/ui/Rite.ts`    | Ultinin görüntüsü: kılıç ve katananın kesikleri; tırpanın hilalleri, çekicin inişi (güçleri `config.ts` içinde `ULT_ARM`)       |
| `src/suits.ts`                        | Kıyafetler: renk aralıkları, bedeli ya da koşulu; şövalye gölgelendiricisi bunları okur                                         |
| `src/scenes`, `src/ui`                | Ekranlar ve göstergeler. Koşu `scenes/Run.ts`, göstergeler `scenes/Hud.ts`                                                      |
| `src/art`, `src/hero3d`, `src/assets` | Kodla çizilen atlas, gerçek zamanlı üç boyutlu şövalye, önceden basılmış resimler                                               |
| `src/portal.ts`                       | CrazyGames: reklam, bulut kaydı, oyuncu adı (ortak kod: `src/portal.ts`, ilk oyunla paylaşılır). Yalnız portal paketinde açılır |
| `src/save.ts`, `src/meta`             | Kayıt, hedefler, günlük görevler                                                                                                |

## Ekran

İki ayrı sahne var: dikte 540×960, yatayda 960×540 (`VIEW.wide`). `ui/view.ts` pencereye göre seçer; ekran dönünce açık sahne aynı bilgilerle baştan kurulur. Dünya kamerası yöne bakmaz.

## Komutlar

```bash
npm run dev                # http://localhost:5173/shadow-legion/arena/
npx vitest run             # birim testler (arena, gear, land)
npm run build:arena        # CrazyGames paketi: dist-arena/ ve dist-arena.zip
```

Denemek için bağlantıya eklenenler `src/params.ts` içinde: `?bot=1` kendi oynar, `?mode=hunt|war|boss|fury`, `?arena=sky`, `?power=0.5` kalıcı güç, `?gear=3` dört yuvada o nadirlik (`&arm=petal|reap|maul` silah seçer), `?seed=7`, `?debug=1`.

## Reklam (yalnız portal paketi)

Koşu arasında geçiş reklamı; diriliş, altın ×2, çadırda güç ve çantada sandık için ödüllü video. Ödüllü düğmeler ancak reklamın çalıştığı görüldükten sonra çıkar: tanıtım döneminde ve engelleyicide hiç görünmez.

## Resimler ve filmler

Üç boyutlu kaynaklar `tools/forge3d` altında: canavarlar, arenalar, eşya simgeleri (`src/gear.ts`), kapaklar (`src/cover.ts`), tanıtım filmi (`tools/trailer`). Mağaza görselleri `store/arena` içinde.
