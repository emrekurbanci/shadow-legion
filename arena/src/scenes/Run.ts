import Phaser from 'phaser';
import { act, PACE } from '../art/acting';
import { ATLAS, FLAME_FRAMES, HOME, SCALE } from '../art/atlas';
import { dropLands, loadLand } from '../art/lands';
import { allyCel, allyReady, allyScale, dropAllies, loadAlly } from '../art/allies';
import { cel, dropMobs, loadAll, mobReady, mobScale, viewOf } from '../art/mobs';
import { FONT } from '../art/font';
import { dropArenas, FLAT, FRONT, loadArena, STAGE } from '../art/pictures';
import { TEX } from '../art/scenery';
import { ownSlash, slashFrame, SLASH_KEY, SLASH_LEN, SLASH_R } from '../art/slash';
import { ARENAS, arenaNow, type ArenaDef } from '../arenas';
import { play, playEvents, setMix, setMood, setPlace } from '../audio';
import { buzz } from '../buzz';
import {
  ALLIES,
  ALLY,
  ARENA,
  BOSS_KIN,
  DASH,
  E,
  ENEMIES,
  CARD_INDEX,
  EVO,
  FORGE,
  GATES,
  isAlly,
  LIMITS,
  ORBIT,
  RISE,
  SECOND,
  SLASH,
  ULT,
  soulLevel,
  type BossId,
  type EnemyId,
} from '../config';
import { better, FORM_IDS, makeItem, RARE, SELL, stash, TOP, type FormId } from '../gear';
import { biomeOf, CHAIN, ESS, ESS_LOOK, essPrice, packsOf } from '../lands';
import { FURY, MODE_IDS } from '../modes';
import { params } from '../params';
import { canReward, cheer, interlude, playtime, reward } from '../portal';
import { dayId, dayOf, modsOf, type Day } from '../meta/daily';
import { allyOf, lockedCards, pending, since, tallyOf, trial, type Tally } from '../meta/goals';
import { moonMax, persist, reckon, save, touch, type RunResult, type Spoils } from '../save';
import { HIT, RISING, SINK, WALK, WIND } from '../sim/ally';
import { Bot } from '../sim/Bot';
import { rageOf } from '../sim/bosses';
import { roll, take } from '../sim/cards';
import { castIds, duelOrder, FIRST_CAST, pickBosses, pickCast } from '../sim/cast';
import { nearest, sweep } from '../sim/combat';
import { nextBossId } from '../sim/enemies';
import type { Enemy, Gem, Torch } from '../sim/entities';
import { EV } from '../sim/events';
import { Rng } from '../../../src/systems/Rng';
import { updateFx as stepFx } from '../sim/fx';
import type { ForgeLevels } from '../sim/stats';
import { dye } from '../suits';
import { World, type Setup } from '../sim/World';
import { Air } from '../ui/Air';
import { Film } from '../ui/Film';
import { gearFrame } from '../ui/Gear';
import { Hazards } from '../ui/Hazards';
import { ARM_LIGHT, armOf, isArm, type ArmId } from '../hero3d/arms';
import { Hero3D, hero3dReady } from '../ui/Hero3D';
import { HeroView } from '../ui/HeroView';
import { Joystick } from '../ui/Joystick';
import { keyOf } from '../ui/keys';
import { leapUp, reapTurns, Rite } from '../ui/Rite';
import { Twin } from '../ui/Twin';
import { applySize, noTint, short, view } from '../ui/view';
import { shadeOf, Wild, type Piece } from '../ui/Wild';
import { hasFilm, warmFilm } from './Story';

type Img = Phaser.GameObjects.Image;
export type State =
  | 'play'
  | 'slow'
  | 'cards'
  | 'chest'
  | 'paused'
  | 'down'
  | 'dead'
  | 'won'
  | 'film'
  /** Açık Dünya: diyar listesi açık; bir diyardan ötekine geçiliyor */
  | 'lands'
  | 'travel';

const D = {
  floor: 0,
  decal: 1,
  light: 2,
  wall: 3,
  glow: 4,
  zone: 5,
  shade: 6,
  gem: 7,
  /** Şövalyenin arkasındaki ve önündeki karakterler */
  back: 8,
  hero: 8.3,
  fore: 8.6,
  blade: 9,
  shot: 10,
  front: 11,
  fx: 12,
  text: 13,
} as const;

const seq = (id: string, n: number): string[] => Array.from({ length: n }, (_, i) => `${id}_${i}`);
const FLAME = seq('flame', FLAME_FRAMES);
const GEMS = [...seq('gem', 5), 'ess'];
const TAU = Math.PI * 2;
/** Boss'un giriş kesmesi (sn) */
export const INTRO_SEC = 1.75;
/** Elde hissedilen anlar: titreşim süreleri (ms; titre, sus, titre) */
const BUZZ: Partial<Record<number, number | number[]>> = {
  [EV.HURT]: 20,
  [EV.KILL_BIG]: 14,
  [EV.POUND]: 16,
  [EV.HOOK]: 10,
  [EV.ULT_HIT]: [30, 30, 80],
  [EV.BOSS]: [50, 60, 50],
  [EV.BOSS_DEAD]: [30, 40, 110],
  [EV.REVIVE]: 90,
  [EV.SEAL]: 60,
  [EV.WON]: [20, 40, 50],
  [EV.EVO]: [20, 30, 60],
};
/** Aynı anda görünen en çok karakter (düşman + şövalye + meşale); açık dünyada ağaçlar ve yıkıntılar da sayılır */
const ACTORS = LIMITS.enemies + 16;
const WILD_ACTORS = ACTORS + 90;
/** Yerde aynı anda ışığıyla görünen eşya: resmi, zemindeki parıltısı ve halkası, göğe uzanan ışığı ve özü */
const PRIZES = 8;
type Prize = Record<'im' | 'glow' | 'tip' | 'beam' | 'core', Img>;
/** Açık dünyada aynı anda yanan ışık */
const WILD_LAMPS = 26;
/** Açık dünya biraz uzaktan görünür: ufuk geniş olsun */
const WILD_ZOOM = 0.88;

/** Bir kez düşük kaliteye düşen cihaz oturum boyunca orada kalır. */
let low = false;

/** Dövüş sahnesi: simülasyonu sürer, her karede çizer. */
export class RunScene extends Phaser.Scene {
  world!: World;
  joy!: Joystick;
  state: State = 'play';
  choices: number[] = [];
  /** Kart ekranı sandıktan mı açıldı */
  fromChest = false;
  readonly perf = { fps: 60, worst: 0, low: false };

  private bot: Bot | null = null;
  private settled = false;
  private slow = 0;
  private stop = 0;
  private winMs = 0;
  private winN = 0;
  private winMax = 0;
  private chests = 0;
  private deadT = 0;

  private back: Img[] = [];
  private fore: Img[] = [];
  private shades: Img[] = [];
  private heroShade!: Img;
  /** Gölge yoldaşın zemindeki ışığı, bakış açısı; yerden kalkarken kırpılan resim */
  private allyGlow!: Img;
  private allyView = 0;
  private cropped: Img | null = null;
  /** 3B şövalye; tarayıcı desteklemiyorsa çizim olan */
  private hero!: HeroView | Hero3D;
  private hurtT = 0;
  private stride = 0;
  private order: Enemy[] = [];
  /** Geçen karede kullanılan resim sayısı: arka, ön, gölge */
  private used = [0, 0, 0];
  private flames: Img[] = [];
  private lamps: Img[] = [];
  private gems: Img[] = [];
  private prizes: Prize[] = [];
  /** Kale Zırhı'nın kalkanı */
  private bubble: Img[] = [];
  private hz!: Hazards;
  /** Ayna Şövalye: yalnız sırası yaklaşınca kurulur */
  private twin: Twin | null = null;
  private shadeIm!: Img;
  private shadeArc!: Img;
  /** Atılmayı bekleyen sayfalar: ölen boss'un bedeni sönünce */
  private tidyT = -1;
  /** Arka planda inen boss */
  private coming = '';
  private fx: Img[] = [];
  private arcs: Img[] = [];
  private shards: Img[] = [];
  private ghosts: { im: Img; t: number }[] = [];
  private texts: Phaser.GameObjects.BitmapText[] = [];
  private sigil!: Img;
  private halo!: Img;
  private hpBack!: Img;
  /** Diriliş: çöken karanlık, inen ışık, ayağının altındaki rün */
  private gloom!: Img;
  private pillar: Img[] = [];
  private near = 0;
  private hpFill!: Img;
  private gateGlow: Img[] = [];
  private sconces: Img[] = [];
  private dark: Img[] = [];
  private film!: Film;
  private rite!: Rite;
  private beat = 0;
  /** Açık Dünya'nın zemini ve eşyaları; öteki modlarda yoktur */
  private wild: Wild | null = null;
  /** Yaralı canavarların can çubukları; şampiyonların seviyesi */
  private life: Phaser.GameObjects.Graphics | null = null;
  private ranks: Phaser.GameObjects.BitmapText[] = [];
  private readonly gaze = { x: 0, y: 0 };
  private keepT = 0;
  /** Kayda işlenmiş altın ve sayılar: sekme kapansa da ilerleme yitmez */
  private paid = 0;
  private banked: Tally | null = null;
  private readonly won: Spoils = { record: false, goals: [], quests: [], bonus: 0, souls: [], moon: 0 };
  /** Dövüşün geçtiği yer */
  place: ArenaDef = ARENAS.keep;
  private ground!: Img;
  private wall!: Img;
  private air!: Air;
  /** Boss giriş kesmesi: dünya bekler. `t` geçen süre (yoksa -1) */
  readonly intro = { t: -1, type: 0 };
  /** Süren kesme gölge yoldaşınki: bitince yerden kalkar */
  private risen = false;
  private zoom = 1;
  private punch = 0;
  /** Kral düştükten sonra final sahnesine kalan süre */
  private finale = 0;

  constructor() {
    super('Run');
  }

  /** Günün Savaşı oynanıyorsa kuralları */
  day: Day | null = null;
  /** Bu koşuda ulaşılan hedefler: bir kez duyurulur */
  private readonly told = new Set<string>();
  private goalT = 0;
  /** İlk koşu: dünya ilk dokunuşu bekler */
  hold = false;
  /** Gösterilen ikramiyeli sandığın kartları */
  prize: number[] = [];
  /** Kampta açık olan pencere ve düşünce sunulan bedel (HUD ekran dönünce yeniden kurulur) */
  shown: 'lands' | 'shop' | 'atlas' = 'lands';
  offer = 0;
  /** Düşünce ödüllü video da önerildi mi */
  offerAd = false;

  init(d: { day?: boolean }): void {
    this.day = d.day ? dayOf(dayId()) : null;
  }

  create(): void {
    this.wild = null;
    this.life = null;
    this.ranks = [];
    this.gaze.x = this.gaze.y = this.keepT = this.paid = 0;
    this.banked = null;
    Object.assign(this.won, { record: false, goals: [], quests: [], bonus: 0, souls: [], moon: 0 });
    this.told.clear();
    this.hold = save.runs === 0 && !params.bot;
    this.goalT = 0;
    this.prize = [];
    this.settled = false;
    this.state = 'play';
    this.choices = [];
    this.stop = this.slow = this.winMs = this.winN = this.winMax = 0;
    this.chests = this.deadT = this.punch = this.finale = this.near = 0;
    this.intro.t = -1;
    this.stride = 0;
    this.used = [0, 0, 0];
    for (const k of [
      'back',
      'fore',
      'shades',
      'order',
      'flames',
      'lamps',
      'gems',
      'prizes',
      'bubble',
      'fx',
      'arcs',
      'shards',
      'ghosts',
      'texts',
      'gateGlow',
      'sconces',
      'dark',
      'pillar',
    ] as const)
      (this[k] as unknown[]) = [];
    const forge: ForgeLevels =
      params.power >= 0
        ? (Object.fromEntries(FORGE.map((f) => [f.id, Math.round(f.max * params.power)])) as ForgeLevels)
        : { ...save.forge };
    const mode = this.day ? 'war' : (MODE_IDS.find((m) => m === params.mode) ?? save.mode);
    this.twin = null;
    this.tidyT = -1;
    this.coming = '';
    this.steel = '';
    this.risen = false;
    this.world = new World(this.day?.seed ?? params.seed, this.setup(forge, mode));
    if (params.t > 0) this.world.t = params.t;
    if (low) this.lower();
    this.bot = params.bot ? new Bot() : null;

    this.stage();
    dropMobs(this, this.needed());
    this.pools();
    void loadAll(this, this.herd());
    this.shadow();
    this.nextBoss();
    this.polish();

    this.joy = new Joystick(this);
    const kb = this.input.keyboard;
    kb?.on('keydown', this.key);
    document.addEventListener('visibilitychange', this.hidden);
    this.scale.on('resize', this.fit, this);
    this.fit();
    this.cameras.main.setBackgroundColor(0x04050b).fadeIn(300, 4, 5, 11);
    this.scene.launch('Hud', { run: this });
    this.events.once('shutdown', () => {
      setMix(0, 0);
      kb?.off('keydown', this.key);
      document.removeEventListener('visibilitychange', this.hidden);
      this.scale.off('resize', this.fit, this);
      this.joy.destroy();
      this.hero.destroy();
      this.twin?.destroy();
      this.twin = null;
      this.scene.stop('Hud');
    });
    if (params.bot || params.debug)
      (window as unknown as { __SFA: unknown }).__SFA = { run: this, world: this.world };
    setPlace(this.place.id);
    setMix(0, 0);
    setMood('run');
    this.world.ev.clear();
    this.render(0);
    this.offerAd = false;
    playtime(true);
  }

  /** Kayıttan koşu kurulumu: ruhlar, açık kartlar, Kızıl Ay, günün kuralları. */
  private setup(forge: ForgeLevels, mode: World['mode']): Setup {
    // Ayna Şövalye üç boyutlu çizilir: tarayıcı desteklemiyorsa sıraya girmez
    const known = hero3dReady() ? undefined : new Set(ENEMIES.map((e) => e.id).filter((id) => id !== 'twin'));
    const rng = new Rng(this.day?.seed ?? params.seed);
    const dev = params.power >= 0;
    const base: Setup = {
      forge,
      mode,
      cast: pickCast(
        rng,
        undefined,
        new Set(ENEMIES.map((e) => e.id).filter((id) => !save.seen.includes(id))),
      ),
      bosses: mode === 'boss' ? duelOrder(rng, known) : pickBosses(rng, save.souls, known),
      kills: save.souls,
      souls: Object.fromEntries(save.worn.map((id) => [id, soulLevel(save.souls[id] ?? 0)])),
      locked: dev || params.bot ? [] : lockedCards(save),
      noTwin: known !== undefined,
      ready: (type) => (type === E.twin ? this.twin !== null : mobReady(type)),
      gear: this.outfit(),
      suits: params.bot || params.power >= 0 ? 0 : save.suits.length,
      ult: save.runs === 0 && mode === 'war' ? 0.6 : 0,
      ally: this.partner(),
      allyReady: (id) => allyReady(this, id),
    };
    if (mode === 'hunt') return { ...base, hunt: save.hunt };
    if (params.boss) base.bosses = [params.boss as BossId, ...base.bosses!.filter((b) => b !== params.boss)];
    // Yeni gelen: okunaklı bir kadro, bir iki koşu biraz daha hafif darbeler
    if (!dev && !params.bot && save.runs < 2) base.mods = { foeDmg: save.runs ? 0.9 : 0.8 };
    if (!dev && !params.bot && save.runs === 0) {
      base.cast = FIRST_CAST;
      base.bosses = ['chainbreaker', ...base.bosses!.filter((b) => b !== 'chainbreaker')];
    }
    if (!this.day) return { ...base, moon: mode === 'war' ? Math.min(save.moon.on, moonMax(save)) : 0 };
    // Günün Savaşı herkese aynı: kadro ve sıra kayda değil güne bağlı
    const same = new Rng(this.day.seed + 1);
    return {
      ...base,
      cast: pickCast(same),
      bosses: pickBosses(same, {}, known),
      start: this.day.start,
      mods: modsOf(this.day),
    };
  }

  /** Yanında dövüşecek gölge kayıttan; denemede linkten (`?ally=king3`). */
  private partner(): Setup['ally'] {
    const [, id, n] = /^([a-z]+)(\d?)$/.exec(params.ally) ?? [];
    if (id && isAlly(id)) return { id, lv: Number(n) || 1 };
    if (params.bot || params.power >= 0) return undefined;
    // Videoyla denenen gölge yalnız bu koşuda
    const guest = trial.ally;
    trial.ally = '';
    return guest ? { id: guest, lv: 1 } : (allyOf(save) ?? undefined);
  }

  /** Kuşam kayıttan; denemede linkteki nadirlikten gelir. */
  private outfit(): Setup['gear'] {
    if (params.gear >= 0) {
      const rng = new Rng(7);
      const r = Math.min(TOP, params.gear);
      return {
        worn: ([isArm(params.arm) ? params.arm : 'moon', 'bastion', 'gale', 'eye'] as const).map((id) =>
          makeItem(rng, r, id),
        ),
        lv: [5, 5, 5, 5],
      };
    }
    if (params.bot || params.power >= 0) return undefined;
    const { worn, lv, got, seen } = save.gear;
    return { worn, lv, first: got === 0, seen };
  }

  private get arm(): ArmId | null {
    return armOf(this.world.worn[0]);
  }
  /** Silah ve rengi: iz, hilal ve dalgalar silahın kendi ışığında; efsanevi ve kadimde nadirliğin renginde. */
  private steel = '';
  private polish(): void {
    const it = this.world.worn[0];
    const { arm } = this;
    const steel = `${arm}${it?.r}`;
    if (this.steel === steel) return;
    this.steel = steel;
    if (this.hero.wield(arm)) this.figure();
    const top = it && it.r >= 4 ? RARE[it.r].color : null;
    const color = top ?? (arm ? ARM_LIGHT[arm] : null);
    const key = ownSlash(this, color);
    for (const s of this.arcs) s.setTexture(key, slashFrame(0));
    this.hz.own = key;
    if (!(this.hero instanceof Hero3D)) return;
    const { aura } = this.hero.model;
    // Silahın kendi ışığı ağındadır; en üst iki nadirlikte altın ya da kızıl yanar
    if (top === null) aura[0] = -1;
    else [16, 8, 0].forEach((k, i) => (aura[i] = ((top >> k) & 255) / 255));
  }
  /** Ultide kesiklerin ucunda beliren duruşlar */
  private figure(): void {
    if (!(this.hero instanceof Hero3D)) return;
    const m = this.hero.model;
    this.film.figure = { keys: this.hero.poses(), ox: m.ox, oy: m.oy, k: this.hero.ghostScale };
  }

  /** Alınan eşya hemen kayda geçer: sekme kapansa da yitmez. */
  private found(i: number): void {
    const it = this.world.finds[i];
    const real = !params.bot && params.power < 0 && params.gear < 0;
    let how: 'worn' | 'better' | 'bag' | 'sold' = 'bag';
    if (real) {
      const up = better(save.gear, it);
      how = stash(save.gear, { ...it, a: [...it.a] });
      if (how === 'sold') save.gold += SELL[it.r];
      else if (how === 'bag' && up) how = 'better';
      persist();
    }
    this.polish();
    this.events.emit('item', it, how);
  }
  /** Çanta dövüşün üstünde açılır (kampta ve duraklatınca). */
  openBag(): void {
    this.keep();
    this.scene.launch('Bag', { run: this });
    this.scene.bringToTop('Bag');
  }
  /** Çanta kapandı: değişen kuşam sahaya yansır, alttaki pencere tazelenir. */
  refitted(): void {
    this.world.wear(save.gear.worn, save.gear.lv);
    this.polish();
    if (this.state === 'paused') this.events.emit('pause');
    else if (this.state === 'lands') this.events.emit(this.shown);
  }

  /** Bu koşunun ya da bu diyarın sürüsü */
  private herd(): EnemyId[] {
    const land = this.world.land;
    if (!land) return [...castIds(this.world.cast), 'gold'];
    const { chiefs } = land.biome;
    return [
      ...new Set<EnemyId>([
        ...packsOf(land.tier).flatMap((q) => Object.keys(q) as EnemyId[]),
        ...chiefs,
        'gold',
      ]),
    ];
  }

  /** Sıradaki boss; açık dünyada son mühre gelinene dek bekçi beklenmez */
  private upcoming(): BossId | null {
    const w = this.world;
    if (!w.land) return w.mode === 'fury' ? null : nextBossId(w);
    return w.land.seals.filter((s) => s.done).length >= 2 && w.land.lair.state !== 'open' ? w.guardian : null;
  }

  /** Koşunun kadrosunda ve sırada olanların sayfaları */
  private needed(): Set<string> {
    const w = this.world;
    const boss = this.upcoming();
    const keep = new Set<string>([...this.herd(), ...(boss ? [boss, ...(BOSS_KIN[boss] ?? [])] : [])]);
    if (w.boss) {
      const id = ENEMIES[w.boss.type].id as BossId;
      for (const k of [id, ...(BOSS_KIN[id] ?? [])]) keep.add(k);
    }
    return keep;
  }

  /** Gölgesi sahada olanın ya da kalkabilecek olanın sayfası; ötekiler bellekten atılır. */
  private shadow(): void {
    const own = this.world.ally.id;
    const next = this.world.boss ? ENEMIES[this.world.boss.type].id : (this.upcoming() ?? '');
    const id = own ?? (isAlly(next) ? next : null);
    dropAllies(this, new Set(id ? [id] : []), (key) => {
      for (const im of [...this.back, ...this.fore])
        if (im.texture.key === key) im.setVisible(false).setTexture(ATLAS, 'puff');
    });
    if (id) void loadAlly(this, id);
  }

  /** Sıradaki boss'u arka planda hazırlar. */
  private nextBoss(): void {
    const id = this.upcoming();
    if (!id || this.coming === id) return;
    this.coming = id;
    this.shadow();
    if (id === 'twin') {
      if (this.twin || !(this.hero instanceof Hero3D)) return;
      const px = Math.min(2.2, view.s * (view.span > 1200 ? 1.4 : view.span > 800 ? 1.18 : 1));
      this.twin = new Twin(
        this,
        { back: D.back + 0.15, fore: D.fore + 0.05, shade: D.shade, blade: D.blade },
        px,
        this.arm,
      );
    } else void loadAll(this, [id, ...(BOSS_KIN[id] ?? [])]);
  }

  /** Devrilen boss'un sayfaları bellekten atılır; havuzdaki resimler önce boşa çıkarılır. */
  private tidy(): void {
    const gone = new Set(dropMobs(this, this.needed()));
    if (gone.size)
      for (const im of [...this.back, ...this.fore, ...this.fx, ...this.film.halves])
        if (gone.has(im.texture.key)) im.setVisible(false).setTexture(ATLAS, 'puff');
    if (this.twin && !this.world.boss && this.upcoming() !== 'twin') {
      this.twin.destroy();
      this.twin = null;
    }
  }

  /** Diyarın ışığı ve havası, benzediği arenadan gelir. */
  private settle(): void {
    const { biome } = this.world.land!;
    const like = ARENAS[biome.arena];
    const ash = biome.id === 'ash';
    this.place = { ...like, bright: like.bright && !ash, vignette: Math.min(0.5, like.vignette) };
  }

  /** Zemin ve duvarlar tek boyalı resim; ışıklar üstünde kıpırdar. */
  private stage(): void {
    if (this.world.land) {
      this.settle();
      dropArenas(this, null);
      this.wild = new Wild(this, {
        floor: D.floor,
        decal: D.decal,
        glow: D.glow,
        low: D.gem - 0.2,
        blade: D.blade,
        night: D.fore + 0.3,
      });
      return;
    }
    dropLands(this, null);
    const want = ARENAS[this.day?.arena ?? arenaNow(save)];
    // Resim inmediyse (bağlantı koptu) bellekte olan yerde dövüşülür
    this.place = this.textures.exists(want.stage)
      ? want
      : (Object.values(ARENAS).find((a) => this.textures.exists(a.stage)) ?? ARENAS.keep);
    dropArenas(this, this.place.id);
    const put = (p: typeof STAGE | typeof FRONT, key: string, depth: number): Img =>
      this.add.image(p.x, p.y, key).setOrigin(0).setDisplaySize(p.w, p.h).setDepth(depth);
    this.ground = put(STAGE, this.place.stage, D.floor);
    this.wall = put(FRONT, this.place.front, D.front);
    this.sigil = this.add
      .image(0, 0, TEX.sigilLit)
      .setScale(1 / 1.75, FLAT / 1.75)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(D.glow);
    for (const g of GATES)
      this.gateGlow.push(this.light(g.x + g.dx * 14, g.y + g.dy * 16, 1.1, this.place.gate, 0.3));
    // Duvar meşaleleri (kalede)
    for (let i = -5; this.place.lamp === 'brazier' && i <= 5; i += 2)
      this.sconces.push(
        this.add
          .image(i * 100, -ARENA.hh - 96, ATLAS, 'flame_0')
          .setScale(SCALE.flame_0 * 0.8)
          .setDepth(D.wall + 0.2),
      );
  }

  /** Zemine düşen toplamalı ışık. */
  private light(x: number, y: number, size: number, tint: number, a: number): Img {
    return this.add
      .image(x, y, ATLAS, 'light')
      .setScale(SCALE.light * size)
      .setTint(tint)
      .setAlpha(a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(D.glow);
  }

  private pools(): void {
    this.cracks = [];
    this.leaves = [];
    const mk = (frame: string, depth: number): Img =>
      this.add.image(0, 0, ATLAS, frame).setVisible(false).setDepth(depth);
    const many = (n: number, frame: string, depth: number): Img[] =>
      Array.from({ length: n }, () => mk(frame, depth));
    this.halo = this.light(0, 0, 1.9, 0x39cdf0, this.place.bright ? 0.14 : 0.34);
    // Açık dünyada ışıklar gezdikçe değişir: sabit sayıda resim sırayla dağıtılır
    const spots = this.wild ? Array.from({ length: WILD_LAMPS }, () => ({ x: 0, y: 0 })) : this.world.torches;
    for (const t of spots) {
      this.lamps.push(
        this.light(t.x, t.y - 14, 1.9, this.place.lamp === 'lantern' ? 0xffc45a : 0xff7a22, 0.2),
      );
      // Resimde meşale yanık boyalı: sönünce üstüne gölge iner
      this.dark.push(
        this.add
          .image(t.x, t.y - 4, ATLAS, 'light')
          .setScale(SCALE.light * 2.6, SCALE.light * 2.2)
          .setTint(0x0b0a24)
          .setDepth(D.light)
          .setVisible(false),
      );
    }
    this.hz = new Hazards(
      this,
      { zone: D.zone, low: D.gem + 0.1, shot: D.shot, air: D.fx - 0.1 },
      this.place.bright,
    );
    const actors = this.wild ? WILD_ACTORS : ACTORS;
    this.shades = many(actors, 'shade', D.shade);
    this.gems = many(LIMITS.gems, 'gem_0', D.gem);
    for (let i = 0; i < PRIZES; i++)
      this.prizes.push({
        glow: mk('light', D.glow + 0.2),
        tip: mk('ring', D.glow + 0.3),
        beam: mk('ray', D.fore + 0.04),
        core: mk('ray', D.fore + 0.05),
        im: this.add
          .image(0, 0, 'gear', gearFrame({ id: 'moon', r: 0, a: [] }))
          .setVisible(false)
          .setDepth(D.fore + 0.06),
      });
    this.bubble = [
      mk('light', D.blade + 0.1).setBlendMode(Phaser.BlendModes.ADD),
      mk('ring', D.blade + 0.12).setBlendMode(Phaser.BlendModes.ADD),
    ];
    this.heroShade = mk('shade', D.shade);
    this.allyGlow = this.light(0, 0, 1, 0x2f7dff, 0).setVisible(false);
    this.back = many(actors, 'puff', D.back);
    this.hero = hero3dReady()
      ? new Hero3D(
          this,
          D.hero,
          Math.min(2.4, view.s * (view.span > 1200 ? 1.4 : view.span > 800 ? 1.18 : 1)),
        )
      : new HeroView(this, D.hero);
    this.fore = many(actors, 'puff', D.fore);
    this.flames = many(spots.length, 'flame_0', D.blade);
    for (let i = 0; i < 4; i++)
      this.arcs.push(this.add.image(0, 0, SLASH_KEY, slashFrame(0)).setVisible(false).setDepth(D.blade));
    this.shards = many(6 + EVO.bastionN, 'shard', D.blade);
    this.shadeIm = mk('puff', D.blade - 0.2);
    this.shadeArc = this.add
      .image(0, 0, SLASH_KEY, slashFrame(3))
      .setVisible(false)
      .setDepth(D.blade - 0.1);
    for (let i = 0; i < 4; i++) this.ghosts.push({ im: mk('puff', D.back - 0.1), t: 0 });
    this.fx = many(LIMITS.fx, 'puff', D.fx);
    this.air = new Air(this, this.place, D.fx + 0.4, D.light, low ? 0.4 : 1);
    this.film = new Film(this, { body: D.blade - 0.1, night: D.front + 0.5, top: D.text + 0.5 });
    this.rite = new Rite(this, {
      ground: D.decal + 0.3,
      floor: D.front + 0.56,
      back: D.front + 0.62,
      over: D.fx + 0.3,
    });
    if (this.hero instanceof Hero3D) {
      this.hero.model.suit = dye(save.suit);
      this.hero.wield(this.arm);
      this.figure();
    }
    this.gloom = mk('px', D.front + 0.5).setTint(0x04030a);
    const beam = (depth: number, tint: number): Img =>
      this.light(0, 0, 1, tint, 0).setDepth(depth).setVisible(false);
    this.pillar = [
      this.add
        .image(0, 0, TEX.sigilLit)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xffd27a)
        .setDepth(D.front + 0.55)
        .setVisible(false),
      beam(D.front + 0.6, 0xffb648),
      beam(D.front + 0.62, 0xfff2cc),
      beam(D.front + 0.75, 0xffe9b0),
    ];
    if (this.wild) {
      this.life = this.add.graphics().setDepth(D.front - 0.25);
      for (let i = 0; i < 10; i++)
        this.ranks.push(
          this.add
            .bitmapText(0, 0, FONT, '', 17)
            .setOrigin(1, 0.5)
            .setTint(0xffd45e)
            .setVisible(false)
            .setDepth(D.front - 0.2),
        );
    }
    this.hpBack = mk('px', D.front - 0.2)
      .setOrigin(0, 0.5)
      .setTint(0x05060c);
    this.hpFill = mk('px', D.front - 0.1)
      .setOrigin(0, 0.5)
      .setTint(0xff4a4e);
    for (let i = 0; i < LIMITS.texts; i++)
      this.texts.push(
        this.add.bitmapText(0, 0, FONT, '', 20).setOrigin(0.5).setVisible(false).setDepth(D.text),
      );
  }

  private fit(): void {
    const cam = this.cameras.main;
    const g = this.scale.gameSize;
    cam.setSize(g.width, g.height);
    // Geniş ekranda biraz yakınlaş: karakterler küçülmesin
    this.zoom = view.s * Math.max(view.span / 1480, view.span > 1200 ? 1.4 : view.span > 800 ? 1.18 : 1);
    if (this.wild) this.zoom *= WILD_ZOOM;
    cam.setZoom(this.zoom);
    this.world.viewHW = g.width / this.zoom / 2;
    this.world.viewHH = g.height / this.zoom / 2;
  }

  // ---------- akış ----------
  private hidden = (): void => {
    if (!document.hidden) return;
    if (this.state === 'play') this.pause();
    if (this.wild) this.bank();
  };

  private key = (e: KeyboardEvent): void => {
    if (this.scene.isActive('Bag')) return;
    const k = keyOf(e);
    if (this.state === 'cards') {
      const i = Number(k) - 1;
      if (i >= 0 && i < this.choices.length) this.pick(i);
      else if (k === 'r' && !e.repeat && this.world.rolls > 0) this.reroll();
    } else if (this.state === 'chest') this.events.emit('skip');
    else if (this.state === 'lands') {
      if (k === 'escape' || k === 'm') this.closeLands();
    } else if (this.wild && k === 'm') this.openMap();
    else if (this.wild && (k === 'q' || k === 'f') && !e.repeat) this.chain();
    else if (k === 'p' || k === 'escape') this.pause();
    else if ((k === ' ' || k === 'shift') && !e.repeat) this.dash();
    else if ((k === 'e' || k === 'q') && !e.repeat) this.ult();
  };

  ult(): void {
    if (this.state === 'play' && this.intro.t < 0) this.world.castUlt();
  }

  chain(): void {
    this.hold = false;
    if (this.state === 'play' || this.state === 'slow') this.world.throwChain(this.joy.x, this.joy.y);
  }

  dash(): void {
    this.hold = false;
    if (this.state === 'play' || this.state === 'slow') this.world.dash(this.joy.x, this.joy.y);
  }

  pause(): void {
    if (this.state === 'play') {
      this.state = 'paused';
      this.joy.enable(false);
      this.events.emit('pause');
      // Sekme arkaya geçtiyse molayı portal kendisi sayar
      if (!document.hidden) playtime(false);
    } else if (this.state === 'paused') {
      this.state = 'play';
      playtime(true);
      this.joy.enable(true);
      this.events.emit('close');
    }
  }

  /** İkramiyeli sandık: üç ya da beş yükseltme birden; açılışı izlenir. */
  private openPrize(): void {
    this.prize = this.world.jackpots.shift()!;
    if (this.bot) return;
    this.state = 'chest';
    this.joy.enable(false);
    this.events.emit('prize', this.prize);
  }
  /** Ödül ekranı kapandı. */
  closePrize(): void {
    if (this.state !== 'chest') return;
    this.events.emit('close');
    this.state = 'play';
    this.joy.enable(true);
  }

  private openCards(): void {
    roll(this.world, this.choices);
    this.fromChest = this.chests > 0;
    if (this.chests > 0) this.chests--;
    this.state = 'cards';
    this.joy.enable(false);
    this.events.emit('cards');
    if (this.bot) this.pick(this.world.rng.int(this.choices.length));
  }

  /** Kartları yeniler: önce kalan hak, bitince (portalda) video. */
  reroll(): void {
    if (this.state !== 'cards') return;
    if (this.world.rolls > 0) {
      this.world.rolls--;
      this.deal();
    } else if (canReward())
      void reward().then((ok) => {
        if (ok && this.state === 'cards') this.deal();
      });
  }
  private deal(): void {
    roll(this.world, this.choices, undefined, [...this.choices]);
    play('chest');
    this.events.emit('cards');
  }

  pick(i: number): void {
    if (this.state !== 'cards') return;
    take(this.world, this.choices[i]);
    this.world.pending--;
    this.events.emit('close');
    if (this.world.pending > 0) this.openCards();
    else {
      this.state = 'play';
      this.joy.enable(true);
    }
  }

  quit(): void {
    this.scene.start('Results', this.result());
  }

  // ---------- Açık Dünya ----------
  /** İlerleme kayda geçer: seviye, güçler, kartlar, mühürler ve toplanan altın. */
  private keep(): void {
    const w = this.world;
    if (!this.wild || params.bot || params.power >= 0) return;
    save.hunt = w.record();
    const g = Math.floor(w.gold);
    save.gold += g - this.paid;
    this.paid = g;
    persist();
  }
  /** Son hesaplaşmadan bu yana olanlar hedeflere, görevlere ve ruhlara işlenir. */
  private bank(): void {
    if (params.bot || params.power >= 0) return;
    this.keep();
    const run = this.tab(since(tallyOf(this.world), this.banked));
    run.gold = 0;
    const s = reckon(save, run, this.banked !== null);
    this.banked = tallyOf(this.world);
    this.won.record ||= s.record;
    this.won.bonus += s.bonus;
    this.won.goals.push(...s.goals);
    this.won.quests.push(...s.quests);
    for (const q of s.souls) {
      this.won.souls = this.won.souls.filter((o) => o.id !== q.id);
      this.won.souls.push(q);
    }
    persist();
  }
  /** Büyük harita: küçüğüne dokununca ya da M ile. */
  openMap(): void {
    if (this.wild && this.state === 'play' && this.intro.t < 0 && this.world.ultT < 0)
      this.openLands('atlas');
  }
  /** Diyar listesi kampın kapısında, tezgâh çadırda açılır. */
  private openLands(kind: 'lands' | 'shop' | 'atlas'): void {
    this.keep();
    this.shown = kind;
    this.state = 'lands';
    this.joy.enable(false);
    playtime(false);
    this.events.emit(kind);
    if (this.bot) this.closeLands();
  }
  /** En geride kalan güç: çadırdaki ödüllü video onu yükseltir */
  weakest(): number {
    const { sl } = this.world.hunt!;
    return sl.indexOf(Math.min(...sl));
  }
  async gift(): Promise<boolean> {
    if (this.state !== 'lands' || !(await reward())) return false;
    this.world.raise(this.weakest());
    this.keep();
    return true;
  }
  /** Çadırda altınla güç alınır; altını yetmezse false. */
  buy(i: number): boolean {
    const w = this.world;
    const cost = essPrice(w.hunt!.sl[i]);
    if (save.gold < cost || params.bot) return false;
    save.gold -= cost;
    w.raise(i);
    this.keep();
    return true;
  }
  closeLands(): void {
    if (this.state !== 'lands') return;
    this.events.emit('close');
    this.state = 'play';
    playtime(true);
    this.joy.enable(true);
  }
  /** Kapıdan geçiş: ekran kararır, yeni diyarın resimleri iner, şövalye onun kampında belirir. */
  travel(tier: number): void {
    if (this.state === 'travel') return;
    this.events.emit('close');
    this.state = 'travel';
    this.joy.enable(false);
    play('portal');
    playtime(false);
    const cam = this.cameras.main;
    cam.fadeOut(420, 4, 5, 11);
    const go = async (): Promise<void> => {
      const id = biomeOf(tier);
      // Yeni diyarın kapısı doğal bir moladır
      await Promise.all([loadLand(this, id).catch(() => undefined), interlude()]);
      if (!this.scene.isActive()) return;
      this.world.travel(tier);
      dropLands(this, id);
      this.settle();
      setPlace(this.place.id);
      this.air.set(this.place);
      this.halo.setAlpha(this.place.bright ? 0.14 : 0.34);
      for (const l of this.lamps) l.setTint(this.place.lamp === 'lantern' ? 0xffc45a : 0xff7a22);
      this.arrive();
      this.tidy();
      this.coming = '';
      void loadAll(this, this.herd());
      this.nextBoss();
    };
    this.time.delayedCall(440, () => void go());
  }
  /** Kampta gözünü açar. */
  private arrive(): void {
    this.gaze.x = this.gaze.y = 0;
    this.order.length = 0;
    this.keep();
    this.state = 'play';
    this.deadT = 0;
    this.joy.enable(true);
    playtime(true);
    setMood('run');
    this.cameras.main.fadeIn(420, 4, 5, 11);
    this.events.emit('land');
  }
  /** Duraklatma ekranından kampa dönüş. */
  goHome(): void {
    if (!this.wild) return;
    this.events.emit('close');
    this.faint(0);
  }
  /** Düşen (ya da dönen) şövalye kampta kalkar; hiçbir şey yitirilmez. */
  private faint(wait: number): void {
    this.state = wait ? 'dead' : 'travel';
    this.deadT = 0;
    this.joy.enable(false);
    if (wait) {
      setMood('off');
      this.shake(420, 0.014);
      play('fall');
    }
    this.time.delayedCall(wait, () => this.cameras.main.fadeOut(420, 4, 5, 11));
    this.time.delayedCall(wait + 460, () => {
      this.world.home();
      this.world.ev.clear();
      this.arrive();
    });
  }

  private tab(tally: Tally): RunResult {
    const w = this.world;
    return {
      t: w.t - params.t,
      kills: w.kills,
      lv: w.p.lv,
      combo: w.comboBest,
      gold: Math.round(w.gold + ((w.t - params.t) / 10) * w.st.gold),
      champion: w.champion,
      mode: w.mode,
      bosses: w.bossKills,
      bossT: w.bossDown,
      done: w.done,
      tally,
      seen: ENEMIES.filter((_, i) => w.byType[i] > 0).map((e) => e.id),
      day: this.day !== null,
      land: w.hunt?.top ?? 0,
      eaten: w.tally.eaten,
      loot: w.loot,
    };
  }
  private result(): { run: RunResult; picks: number[]; spoils: Spoils | null; day: boolean; ad: boolean } {
    const w = this.world;
    // Yerde kalan eşya da oyuncunundur
    const n = w.loot.length;
    w.gather();
    for (const it of w.loot.slice(n)) this.found(w.finds.indexOf(it));
    const run = this.tab(tallyOf(w));
    // Botun ve geliştirme linklerinin sonucu kayda yazılmaz
    let spoils: Spoils | null = null;
    if (!this.settled && !params.bot && params.power < 0 && params.t === 0) {
      if (this.wild) {
        this.bank();
        spoils = this.won;
      } else {
        spoils = reckon(save, run);
        persist();
      }
    }
    this.settled = true;
    return { run, picks: [...w.picks], spoils, day: this.day !== null, ad: this.offerAd };
  }

  /** Dövüş sürerken ulaşılan hedef hemen duyurulur; açılan kart sıradaki seçimde gelir. */
  private goals(real: number): void {
    this.goalT -= real;
    if (this.goalT > 0 || params.power >= 0 || params.bot || params.t > 0) return;
    this.goalT = 0.7;
    const w = this.world;
    for (const q of pending(save, since(tallyOf(w), this.banked))) {
      if (this.told.has(q.id)) continue;
      this.told.add(q.id);
      if (q.give.card) {
        const i = CARD_INDEX[q.give.card];
        w.open[i] = true;
        w.fresh = i;
      }
      this.events.emit('goal', q);
      return;
    }
  }

  private lower(): void {
    low = true;
    this.perf.low = true;
    this.world.fxScale = 0.4;
    this.world.cap = 170;
  }

  /** Cihaz yetişemiyorsa önce çözünürlüğü, sonra kalabalığı düşürür. */
  private measure(ms: number): void {
    if (ms > 250) return;
    this.winMs += ms;
    this.winN++;
    this.winMax = Math.max(this.winMax, ms);
    if (this.winMs < 2000) return;
    const avg = this.winMs / this.winN;
    this.perf.fps = 1000 / avg;
    this.perf.worst = this.winMax;
    this.winMs = this.winN = this.winMax = 0;
    if (avg < 21 || params.bot || params.k) return;
    if (view.s > 1) {
      save.maxK = view.s > 1.5 ? 1.5 : 1;
      persist();
      applySize(this.game);
    } else if (!low) this.lower();
  }

  update(_t: number, delta: number): void {
    const real = Math.min(delta, 100) / 1000;
    const w = this.world;
    this.joy.update();
    // Uzun koşu yokluk sayılmasın
    if ((this.beat += real) > 20) {
      this.beat = 0;
      touch();
    }
    if (this.state === 'play' || this.state === 'slow') {
      this.measure(this.game.loop.rawDelta);
      if (this.hold) {
        if (this.joy.active || Math.hypot(this.joy.x, this.joy.y) > 0.1) this.hold = false;
      } else if (this.intro.t >= 0) {
        this.intro.t += real;
        if (this.intro.t >= INTRO_SEC) {
          this.intro.t = -1;
          if (this.risen) {
            this.shake(520, 0.008);
            this.punch = 0.09;
            this.film.rush(1, 1.1, 0x6ad4ff);
          }
          this.risen = false;
        }
      } else if (this.stop > 0) this.stop -= real;
      else {
        const dt = real * (this.state === 'slow' ? 0.25 : 1);
        const n = Math.max(1, Math.min(4, Math.ceil(dt * 40 - 0.01)));
        for (let k = 0; k < n; k++) {
          let ix = this.joy.x;
          let iy = this.joy.y;
          if (this.bot) {
            this.bot.think(w, dt / n);
            ix = this.bot.ix;
            iy = this.bot.iy;
            if (this.bot.dash) w.dash(ix, iy);
            if (this.bot.ult) w.castUlt();
          }
          w.step(Math.min(dt / n, 1 / 40), ix, iy);
          if (w.over) break;
        }
        this.drain();
        if (w.done) this.win();
        else if (w.over) this.fall();
        else if (this.wild && (this.keepT += real) > 6) {
          this.keepT = 0;
          this.keep();
        } else if (w.riseT >= 0) {
          // Kalkarken kart ve sandık bekler
        } else if (this.state === 'play' && w.jackpots.length > 0 && w.ultT < 0) this.openPrize();
        else if (this.state === 'play' && w.pending > 0 && w.ultT < 0) {
          this.state = 'slow';
          this.slow = 0.3;
        }
      }
      if (this.state === 'play' && this.intro.t < 0) this.goals(real);
      if (this.finale > 0 && this.state === 'play' && w.ultT < 0) {
        this.finale -= real;
        if (this.finale <= 0) this.ending();
      }
      if (this.state === 'slow') {
        this.slow -= real;
        if (this.slow <= 0) this.openCards();
      }
    } else if (this.state === 'won') {
      this.deadT += real;
      w.p.slashT += real;
      stepFx(w, real);
    } else if (this.state === 'dead' || this.state === 'down') {
      // Son vuruş ağır çekimde söner
      w.t += real * 0.3;
      this.deadT += real;
    }
    this.score();
    this.render(real);
  }

  /** Müzik dövüşü izler: kombo ve öfkeli boss açar; kart, ulti ve az can boğar. */
  private score(): void {
    const w = this.world;
    const U = w.ultT;
    const low = w.p.hp < w.p.maxHp * 0.25 && !w.over ? 0.42 : 0;
    const ui = this.frozenUi() || this.state === 'slow' ? 0.62 : 0;
    const ult = U >= 0 && U < ULT.hit ? Math.min(1, U * 4) : 0;
    const down = this.state === 'down' || (w.riseT >= 0 && w.riseT < RISE.hit) ? 0.95 : 0;
    const heat = w.boss ? (rageOf(w, w.boss) > 1 || w.boss.type === E.king ? 1 : 0) : w.comboN >= 30 ? 1 : 0;
    // Kampta müzik uzaktan gelir
    const calm = w.land?.haven ? 0.5 : 0;
    const last = w.mode === 'fury' && w.t > FURY.sec - FURY.last ? 1.06 : 1;
    setMix(heat, Math.max(low, ui, ult, down, calm), last);
  }

  /** Final filmi dövüşün üstünde oynar; bitince sonsuz sürü kaldığı yerden sürer. */
  private ending(): void {
    const go = (): void => {
      this.sunrise();
      this.world.p.safe = 2;
      setMood('run');
      this.events.emit('say', 'endless');
    };
    if (!hasFilm('end')) {
      go();
      return;
    }
    this.state = 'film';
    this.joy.enable(false);
    this.scene.sleep('Hud');
    this.scene.launch('Story', {
      kind: 'end',
      done: () => {
        this.scene.wake();
        this.scene.wake('Hud');
        this.state = 'play';
        this.joy.enable(true);
        go();
      },
    });
    this.scene.sleep();
  }

  /** Altınla dirilmenin bedeli; teklif yoksa 0. Günün Savaşı herkese eşittir: orada yoktur. */
  private price(): number {
    const w = this.world;
    if (this.wild || w.second || this.bot || this.day || params.power >= 0 || w.t < SECOND.from) return 0;
    const cost = Math.round((SECOND.base + (w.t - params.t) * SECOND.per) / 10) * 10;
    return save.gold + Math.floor(w.gold) >= cost ? cost : 0;
  }

  /** Ödüllü video önerilir mi: koşuda bir kez, ilk dakikalarda değil. */
  private video(): boolean {
    const w = this.world;
    return !this.wild && !w.second && !this.bot && !this.day && w.t >= SECOND.from && canReward();
  }

  /** Can bitti: altınla ya da videoyla kalkabiliyorsa sorulur, yoksa koşu biter. */
  private fall(): void {
    if (this.wild) {
      if (this.state !== 'dead') this.faint(900);
      return;
    }
    const cost = this.price();
    this.offerAd = this.video();
    if (cost === 0 && !this.offerAd) {
      this.die();
      return;
    }
    this.state = 'down';
    this.deadT = 0;
    this.joy.enable(false);
    this.shake(420, 0.014);
    play('fall');
    playtime(false);
    this.offer = cost;
    this.events.emit('down', cost);
  }

  /** Teklifin cevabı. */
  answer(yes: boolean): void {
    if (this.state !== 'down') return;
    this.events.emit('close');
    const w = this.world;
    const cost = yes ? this.price() : 0;
    if (cost === 0) {
      this.die();
      return;
    }
    // Önce koşuda toplanandan ödenir
    const now = Math.min(cost, Math.floor(w.gold));
    w.gold -= now;
    if (cost > now) {
      save.gold -= cost - now;
      persist();
    }
    this.stand();
  }
  /** Videoyla kalkmak: izlenmediyse teklif açık kalır. */
  async answerAd(): Promise<boolean> {
    if (this.state !== 'down' || !(await reward())) return false;
    this.events.emit('close');
    this.stand();
    return true;
  }
  private stand(): void {
    this.world.second = true;
    this.world.rise(RISE.hit - 0.45);
    this.state = 'play';
    this.joy.enable(true);
    playtime(true);
  }

  private die(): void {
    const late = this.state === 'down';
    this.state = 'dead';
    setMood('off');
    this.joy.enable(false);
    if (!late) this.shake(420, 0.014);
    const data = this.result();
    const cam = this.cameras.main;
    this.time.delayedCall(late ? 60 : 650, () => cam.fadeOut(late ? 450 : 700, 4, 5, 11));
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Results', data));
  }

  /** 3 Dakika tamamlandı: sürü dağılır, kılıç göğe kalkar. */
  private win(): void {
    this.state = 'won';
    this.deadT = 0;
    setMood('off');
    play('champion');
    this.joy.enable(false);
    this.events.emit('say', 'timeup');
    this.film.rush(0.6, 0.9, 0xffe9a8);
    this.shake(420, 0.01);
    const data = this.result();
    const cam = this.cameras.main;
    this.time.delayedCall(1900, () => cam.fadeOut(600, 4, 5, 11));
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Results', data));
  }

  /** Kral düştü: bin yıl sonra arenaya şafak vurur, sonsuz sürü gün ışığında sürer. */
  private sunrise(): void {
    if (this.place.id !== 'keep') return;
    const { dawn } = ARENAS;
    void loadArena(this, 'dawn')
      .then(() => {
        if (!this.scene.isActive() && !this.scene.isSleeping()) return;
        this.place = dawn;
        this.ground.setTexture(dawn.stage).setDisplaySize(STAGE.w, STAGE.h);
        this.wall.setTexture(dawn.front).setDisplaySize(FRONT.w, FRONT.h);
        this.halo.setAlpha(0.14);
        this.air.set(dawn);
        this.cameras.main.flash(900, 255, 226, 176);
      })
      .catch(() => undefined);
  }

  private shake(ms: number, k: number): void {
    if (save.shake) this.cameras.main.shake(ms, k);
  }

  /** Çekicin yerde açtığı çatlaklar: koyu yarık ve içinde sönen kor */
  private cracks: [Img, Img][] = [];
  private crackN = 0;
  private crack(x: number, y: number, R: number): void {
    const i = this.crackN++ % 5;
    const mk = (tint: number, up: number): Img =>
      this.add
        .image(0, 0, ATLAS, 'crack')
        .setTint(tint)
        .setDepth(D.decal + up);
    const pair = (this.cracks[i] ??= [
      mk(0x120a12, 0.2),
      mk(ARM_LIGHT.maul, 0.21).setBlendMode(Phaser.BlendModes.ADD),
    ]);
    const [fx, fy] = [Math.random() < 0.5, Math.random() < 0.5];
    // Renklendiremeyen (tuval) çizimde koyu yarık bembeyaz çıkar: yalnız soluk bir iz kalır
    const plain = noTint(this);
    pair.forEach((im, j) => {
      if (plain && !j) return void im.setVisible(false);
      const k = (SCALE.crack * R * (j ? 0.92 : 1.06)) / 100;
      this.tweens.killTweensOf(im);
      im.setPosition(x, y)
        .setFlip(fx, fy)
        .setScale(k, k * 0.84)
        .setAlpha(plain ? 0.4 : j ? 1 : 0.85)
        .setVisible(true);
      this.tweens.add({
        targets: im,
        alpha: 0,
        delay: j ? 40 : 420,
        duration: j ? 380 : 520,
        onComplete: () => im.setVisible(false),
      });
    });
  }

  /** Kiraz Katanası'nın ikinci kesiğinde savrulan yapraklar */
  private leaves: Img[] = [];
  private leafN = 0;
  private petals(x: number, y: number, a: number, n = 9): void {
    for (let i = 0; i < n; i++) {
      const j = this.leafN++ % 64;
      const im = (this.leaves[j] ??= this.add.image(0, 0, ATLAS, 'petal').setDepth(D.fx));
      const q = a + (Math.random() - 0.5) * 2.2;
      const r = 40 + Math.random() * 40;
      const go = 46 + Math.random() * 70;
      const k = SCALE.petal * (0.9 + Math.random() * 0.8);
      this.tweens.killTweensOf(im);
      im.setPosition(x + Math.cos(q) * r, y - 26 + Math.sin(q) * r * 0.8)
        .setRotation(Math.random() * TAU)
        .setScale(k)
        .setAlpha(1)
        .setVisible(true);
      this.tweens.add({
        targets: im,
        x: im.x + Math.cos(q) * go,
        y: im.y + Math.sin(q) * go * 0.8 + 16,
        rotation: im.rotation + 5,
        duration: 520 + Math.random() * 260,
        ease: 'Cubic.out',
      });
      this.tweens.add({
        targets: im,
        alpha: 0,
        delay: 300,
        duration: 340,
        onComplete: () => im.setVisible(false),
      });
    }
  }

  /** Ultinin darbesi: ağırlığı ve rengi silaha göre */
  private burst(form: FormId, x: number, y: number): void {
    this.stop = 0.12;
    this.ink(0.12, 0);
    this.film.rush(0.5, 0.9, { sword: 0xc8f8ff, katana: 0xffcfe2, scythe: 0xc6ffdd, hammer: 0xffe2b0 }[form]);
    this.punch = -0.07;
    this.shake(420, 0.014);
    if (form === 'katana') for (let i = 0; i < 6; i++) this.petals(x, y, (i * TAU) / 6, 9);
    if (form !== 'hammer') return;
    this.stop = 0.16;
    this.punch = -0.11;
    this.shake(760, 0.021);
  }

  /** Darbe karesi; sarsıntıyı kapatan oyuncuda çakma da olmaz. */
  private ink(sec: number, gap: number): void {
    if (save.shake) this.film.impact.fire(sec, gap);
  }

  /** Simülasyon olayları → ses, sarsıntı, duyuru. */
  private drain(): void {
    const ev = this.world.ev;
    playEvents(ev);
    for (let i = 0; i < ev.count; i++) {
      const v = ev.v[i];
      const hum = BUZZ[ev.kind[i]];
      if (hum && !this.bot) buzz(hum);
      switch (ev.kind[i]) {
        case EV.FINISH:
          this.shake(90, 0.0022);
          break;
        case EV.POUND:
          this.shake(150, 0.0045);
          this.crack(ev.x[i], ev.y[i], v);
          break;
        case EV.PETAL:
          this.petals(ev.x[i], ev.y[i], v);
          break;
        case EV.KILL_BIG:
          this.stop = 0.06;
          this.ink(0.07, 4);
          this.film.rush(0.22, 0.5);
          this.shake(130, 0.005);
          break;
        case EV.HURT:
          this.hurtT = 0.2;
          this.shake(140, 0.007);
          this.events.emit('hurt');
          break;
        case EV.DASH:
          for (const g of this.ghosts) g.t = 0;
          break;
        case EV.SHADE:
          if (this.hero instanceof Hero3D) {
            const { model, ghostScale } = this.hero;
            const back = Math.cos(v) * Math.cos(this.world.p.slashA) < 0;
            this.shadeIm
              .setTexture(this.hero.ghost(4))
              .setOrigin(model.ox, model.oy)
              .setScale(back ? -ghostScale : ghostScale, ghostScale)
              .setTint(0xa24dff)
              .setTintMode(Phaser.TintModes.FILL);
          } else this.shadeIm.setTexture(SLASH_KEY, slashFrame(0)).setScale(0.01);
          break;
        case EV.CHEST:
          if (v <= 1) this.chests++;
          break;
        case EV.SOUL:
          this.events.emit('soul', v);
          break;
        case EV.ALLY:
          this.partnerActs(v);
          break;
        case EV.EVO:
          this.film.rush(0.5, 0.8, 0xffe08a);
          this.punch = 0.08;
          this.shake(260, 0.006);
          this.events.emit('evo', v);
          break;
        case EV.GOLD_IN:
          this.events.emit('say', 'goldIn');
          break;
        case EV.GOLD_OUT:
          this.events.emit('say', 'goldOut');
          break;
        case EV.CLEAVE:
        case EV.BEAM:
        case EV.RIFT:
          this.shake(120, 0.004);
          break;
        case EV.HATCH:
          this.shake(90, 0.002);
          break;
        case EV.COMBO:
          this.film.rush(0.34, 0.55, 0xa8f4ff);
          this.punch = 0.05;
          this.shake(180, 0.006);
          this.events.emit('combo', v);
          break;
        case EV.BOOM:
          this.shake(110, 0.004);
          break;
        case EV.SLAM:
        case EV.WALL:
          this.shake(260, 0.009);
          break;
        case EV.RUSH:
          this.shake(500, 0.003);
          this.events.emit('say', 'rush');
          break;
        case EV.ELITE:
          this.events.emit('say', 'elite');
          break;
        case EV.LAST:
          this.shake(400, 0.004);
          this.events.emit('say', 'last');
          break;
        case EV.REST:
          this.events.emit('rest', v);
          break;
        case EV.BOSS:
          // Kralın ardından gelecek şafak şimdiden inmeye başlar
          if (v === E.king && this.place.id === 'keep' && !this.world.champion)
            void loadArena(this, 'dawn').catch(() => undefined);
          setMood('boss');
          this.shake(700, 0.006);
          this.events.emit('boss', v);
          if (!this.bot) {
            this.intro.t = 0;
            this.intro.type = v;
            if (v === E.king && !this.world.champion) warmFilm('end');
          }
          break;
        case EV.BOSS_DEAD:
          setMood('run');
          if (v === E.twin && this.twin) this.film.stand = { type: v, ...this.twin.still() };
          this.tidyT = 2.4;
          this.stop = 0.2;
          this.ink(0.2, 0);
          this.film.rush(0.6, 0.8);
          this.punch = 0.14;
          this.shake(700, 0.012);
          break;
        case EV.ULT:
          this.punch = 0.05;
          this.events.emit('ult', FORM_IDS[v]);
          break;
        case EV.ULT_HIT:
          this.burst(FORM_IDS[v], ev.x[i], ev.y[i]);
          break;
        case EV.ULT_READY:
          this.events.emit('say', 'ultReady');
          break;
        case EV.HOOK:
          this.shake(90, 0.003);
          break;
        case EV.EAT:
          this.punch = 0.02;
          this.events.emit('eat', v);
          break;
        case EV.GROW:
          this.events.emit('grow', v);
          break;
        case EV.FALLEN:
          // İyi eşya düştüğü an belli olur
          if (v < 3) break;
          play('goldIn');
          this.stop = Math.max(this.stop, 0.08);
          this.film.rush(0.4, 0.6, RARE[v].color);
          this.punch = 0.05;
          break;
        case EV.ITEM:
          this.found(v);
          break;
        case EV.GUARD:
          this.shake(120, 0.004);
          break;
        case EV.HAPPEN:
          play((['meteor', 'rush', 'curse'] as const)[v]);
          this.events.emit('say', ['star', 'prey', 'curse'][v]);
          break;
        case EV.CURSED:
          this.shake(400, 0.006);
          this.events.emit('say', 'hold');
          break;
        case EV.WON:
          this.film.rush(0.5, 0.7, 0xffe08a);
          this.punch = 0.06;
          this.events.emit('say', 'won');
          this.keep();
          break;
        case EV.MISSED:
          this.events.emit('say', 'missed');
          break;
        case EV.DUSK:
          this.events.emit('say', 'dusk');
          break;
        case EV.DAWN:
          this.events.emit('say', 'dawn');
          break;
        case EV.LOOT:
          this.film.rush(0.3, 0.5, 0xffe08a);
          break;
        case EV.SEAL:
          this.stop = 0.16;
          this.ink(0.16, 0);
          this.film.rush(0.7, 0.9, 0xff9ac0);
          this.punch = 0.1;
          this.shake(520, 0.011);
          this.events.emit('seal', v);
          this.nextBoss();
          this.keep();
          break;
        case EV.LAND:
          this.events.emit('say', 'gateOpen');
          cheer();
          this.keep();
          break;
        case EV.GATE:
          if (v === 1) this.travel(this.world.hunt!.top);
          else this.openLands(v > 1 ? 'shop' : 'lands');
          break;
        case EV.CHAMPION:
          this.events.emit('say', 'champion');
          cheer();
          if (!this.bot) this.finale = 1.9;
          break;
        case EV.FALL:
          this.stop = 0.1;
          this.shake(300, 0.01);
          break;
        case EV.REVIVE:
          this.cameras.main.flash(420, 255, 240, 205);
          this.film.rush(0.9, 1, 0xffe2a0);
          this.punch = -0.12;
          this.shake(620, 0.014);
          this.events.emit('say', 'revive');
          break;
        default:
          break;
      }
    }
    ev.clear();
  }

  // ---------- çizim ----------
  private render(real: number): void {
    const w = this.world;
    const p = w.p;
    const t = w.t;
    const cam = this.cameras.main;
    const hw = w.viewHW;
    const hh = w.viewHH;
    // Kamera duvarın biraz ötesine kadar gider, boşluğu göstermez
    const mx = Math.max(0, ARENA.hw + 96 - hw);
    let cx = Math.max(-mx, Math.min(mx, p.x));
    let cy = Math.max(-ARENA.hh - 176 + hh, Math.min(ARENA.hh + 74 - hh, p.y - 14));
    if (this.wild) {
      // Açık dünyada kamera gidilen yöne biraz önden bakar
      const k = Math.min(1, real * 1.9);
      const go = p.moving && this.state === 'play' ? 0.32 : 0;
      this.gaze.x += (p.vx * go - this.gaze.x) * k;
      this.gaze.y += (p.vy * go - this.gaze.y) * k;
      cx = p.x + this.gaze.x;
      cy = p.y - 14 + this.gaze.y;
    }
    cam.centerOn(cx, cy);
    if (this.wild) this.wild.update(w, t, cx, cy, hw, hh);
    // Vuruşta kısa yakınlaşma
    this.punch *= Math.pow(0.004, real);
    // Düşünce şövalyeye yaklaşır, ışık inince açılır
    const close = this.state === 'down' || (w.riseT >= 0 && w.riseT < RISE.hit);
    this.near += ((close ? 1 : 0) - this.near) * Math.min(1, real * (close ? 3.2 : 7));
    cam.setZoom(this.zoom * (1 + 0.3 * this.near + (Math.abs(this.punch) < 0.001 ? 0 : this.punch)));

    const lit = 0.42 + 0.2 * Math.sin(t * 1.7) + (p.slashFin && p.slashT < 0.3 ? 0.3 : 0);
    if (!this.wild) this.sigil.setAlpha(this.place.bright ? lit * 0.45 : lit);
    this.halo.setPosition(p.x, p.y - 10);
    this.air.update(t, this.frozenUi() ? 0 : real, cx, cy, hw, hh);
    this.drawTorches(t);
    this.hz.draw(w, t);
    if (this.twin) this.twin.update(w, w.boss?.type === E.twin ? w.boss : null, t, this.frozen() ? 0 : real);
    if (this.tidyT > 0 && (this.tidyT -= real) <= 0) {
      this.tidy();
      this.nextBoss();
    }
    this.drawActors(t, cx, cy, hw + 110, hh + 130);
    this.drawLife(cx, cy, hw, hh);
    const seen = this.film.update(
      this.frozenUi() ? 0 : real,
      cx,
      cy,
      hw,
      hh,
      w.ultT,
      w.ultUses,
      w.form,
      this.intro.t >= 0 ? Math.min(0.62, this.intro.t * 5, (INTRO_SEC - this.intro.t) * 4) : 0,
    );
    this.drawHero(t, real, seen);
    this.drawRite(this.frozenUi() ? 0 : real, hw, hh);
    this.drawRise(cx, cy, hw, hh);
    this.drawBlade(real);
    this.drawLoot(t);
    this.drawFx();
    for (let i = 0; i < this.gateGlow.length; i++)
      this.gateGlow[i].setAlpha(0.22 + 0.1 * Math.sin(t * 3 + i * 1.9));
    for (let i = 0; i < this.sconces.length; i++)
      this.sconces[i].setFrame(FLAME[Math.floor(t * 15 + i * 1.7) % FLAME_FRAMES]);
  }

  private leafT = 0;
  /** Silahın kendi ultisi: tırpanın hilalleri, çekicin inişi, katananın yaprakları. */
  private drawRite(real: number, hw: number, hh: number): void {
    const w = this.world;
    const { p, form, ultT: U } = w;
    if (w.reaped.length) this.rite.gather(w.reaped);
    this.rite.update(real, p.x, p.y, hw, hh, U, form, this.arcs[0].texture.key);
    this.rite.dizzy(this.order);
    if (form !== 'katana' || U < ULT.cutIn || U > ULT.hit) return;
    this.leafT -= real;
    if (this.leafT > 0) return;
    this.leafT = 0.055;
    const a = Math.random() * TAU;
    this.petals(p.x + (Math.random() * 1.4 - 0.7) * hw, p.y + (Math.random() * 1.2 - 0.6) * hh, a, 4);
  }

  /** Düşüş ve diriliş: dünya kararır, altın ışık iner, rün döner. */
  private drawRise(cx: number, cy: number, hw: number, hh: number): void {
    const w = this.world;
    const p = w.p;
    const T = w.riseT;
    const down = this.state === 'down';
    const dark = down
      ? Math.min(0.72, this.deadT * 1.6)
      : T >= 0
        ? 0.78 * Math.min(1, T * 3 + (w.second ? 1 : 0)) * Math.min(1, Math.max(0, RISE.total - T) / 0.6)
        : 0;
    this.gloom.setVisible(dark > 0);
    if (dark > 0)
      this.gloom
        .setPosition(cx, cy)
        .setDisplaySize(hw * 2.4, hh * 2.4)
        .setAlpha(dark);
    // Işık: ince bir çizgi iner, darbede açılır, kalkışın ardından söner
    const k = T < 0 ? 0 : Math.max(0, Math.min(1, (T - RISE.hit + 0.4) / 0.4));
    const out = T < RISE.hit ? 1 : Math.max(0, 1 - (T - RISE.hit) / (RISE.total - RISE.hit));
    const wide = T < RISE.hit ? 0.22 * k : 0.5 + 1.3 * out;
    const on = k > 0;
    const [sigil, halo, core, foot] = this.pillar;
    for (const o of this.pillar) o.setVisible(on || (down && o === sigil));
    if (down || on) {
      const r = down ? 0.35 + 0.1 * Math.sin(this.deadT * 4) : 1;
      sigil
        .setPosition(p.x, p.y)
        .setScale(0.62 * (0.8 + 0.2 * k), 0.62 * FLAT * (0.8 + 0.2 * k))
        .setAlpha(down ? r * 0.7 : k * Math.min(1, out * 2));
    }
    if (on) {
      const tall = 9;
      halo
        .setPosition(p.x, p.y - tall * 40)
        .setScale(SCALE.light * 2.1 * wide, SCALE.light * tall)
        .setAlpha(0.85 * k * out);
      core
        .setPosition(p.x, p.y - tall * 40)
        .setScale(SCALE.light * 0.8 * wide, SCALE.light * tall)
        .setAlpha(k * out);
      foot
        .setPosition(p.x, p.y - 6)
        .setScale(SCALE.light * 2.6 * wide, SCALE.light * 1.3 * wide)
        .setAlpha(0.8 * k * out);
    }
    // Dokunulmazlık sürerken altın hale; biterken kırpışır
    const safe = T < 0 && p.revived > 0 ? Math.min(1, p.safe / 0.8) : 0;
    if (safe > 0 && this.hero instanceof Hero3D) {
      const blink = p.safe < 1.2 ? 0.5 + 0.5 * Math.sin(p.safe * 26) : 1;
      this.hero.im.setTint(0x8a6418).setTintMode(Phaser.TintModes.ADD).setAlpha(1);
      foot
        .setVisible(true)
        .setPosition(p.x, p.y - 34)
        .setScale(SCALE.light * 1.15)
        .setAlpha(0.5 * safe * blink);
      sigil
        .setVisible(true)
        .setPosition(p.x, p.y)
        .setScale(0.36, 0.36 * FLAT)
        .setAlpha(0.6 * safe * blink);
      foot.setDepth(D.hero - 0.1);
      sigil.setDepth(D.glow + 0.1);
    } else {
      foot.setDepth(D.front + 0.75);
      sigil.setDepth(D.front + 0.55);
    }
  }

  private drawTorches(t: number): void {
    const ts = this.world.torches;
    for (let i = 0; i < this.flames.length; i++) {
      const f = this.flames[i];
      const l = this.lamps[i];
      if (i >= ts.length) {
        for (const o of [f, l, this.dark[i]]) if (o.visible) o.setVisible(false);
        continue;
      }
      if (this.wild) l.setPosition(ts[i].x, ts[i].y - 14);
      f.setVisible(ts[i].lit && this.place.flame);
      l.setVisible(ts[i].lit);
      this.dark[i].setVisible(!ts[i].lit && !this.place.bright && !this.wild);
      if (!ts[i].lit) continue;
      f.setPosition(ts[i].x, ts[i].y - 38);
      f.setFrame(FLAME[Math.floor(t * 15 + i * 2.3) % FLAME_FRAMES]).setScale(SCALE.flame_0);
      const k = Math.sin(t * 9 + i * 2.1) * Math.sin(t * 5.3 + i);
      l.setAlpha((this.place.bright ? 0.13 : 0.2) + 0.07 * k).setScale(
        SCALE.light * (1.9 + 0.1 * k),
        SCALE.light * (1.6 + 0.08 * k),
      );
    }
  }

  /** Üstte bir pencere açık mı */
  private frozenUi(): boolean {
    return (
      this.state === 'paused' || this.state === 'cards' || this.state === 'chest' || this.state === 'lands'
    );
  }
  /** Dünya bekliyor mu (pencere, kesme bandı, darbe karesi, ulti) */
  private frozen(): boolean {
    const w = this.world;
    return this.frozenUi() || this.intro.t >= 0 || this.stop > 0 || w.ultT >= 0 || w.riseT >= 0;
  }

  /** Karakterler ayak hizasına göre arkadan öne dizilir; hepsi aynı dokudan, sabit sırada resimlere dağıtılır. */
  private drawActors(t: number, cx: number, cy: number, hw: number, hh: number): void {
    const w = this.world;
    const p = w.p;
    const o = this.order;
    // Geçen karenin sırası neredeyse doğru: ekleme sıralaması çok ucuz
    let n = 0;
    for (let i = 0; i < o.length; i++) if (o[i].active) o[n++] = o[i];
    o.length = n;
    if (n !== w.enemies.count) {
      o.length = 0;
      for (let i = 0; i < w.enemies.count; i++) o.push(w.enemies.items[i]);
    }
    for (let i = 1; i < o.length; i++) {
      const e = o[i];
      let j = i - 1;
      while (j >= 0 && o[j].y > e.y) {
        o[j + 1] = o[j];
        j--;
      }
      o[j + 1] = e;
    }
    // Ayağı şövalyeden yukarıda olan arkasında, aşağıda olan önünde kalır
    const lamps = this.wild ? NONE : TORCH_ORDER(w.torches);
    const pieces = this.wild ? this.wild.pieces : NONE;
    let pi = 0;
    let ti = 0;
    let nb = 0;
    let nf = 0;
    let ns = 0;
    const next = (y: number): Img | undefined => (y <= p.y ? this.back[nb++] : this.fore[nf++]);
    let ally = this.allyShown();
    this.cropped?.setCrop();
    this.cropped = null;
    for (let i = 0; i <= o.length; i++) {
      const y = i < o.length ? o[i].y : Infinity;
      while (ti < lamps.length && lamps[ti].y <= y) {
        const l = lamps[ti++];
        const s = next(l.y);
        if (!s) break;
        this.put(s, l.lit ? this.place.lamp : `${this.place.lamp}_x`, l.x, l.y, 1, false);
        s.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY).setAlpha(1).setRotation(0);
        this.shades[ns++].setVisible(true).setPosition(l.x, l.y).setScale(0.62).setAlpha(1);
      }
      while (pi < pieces.length && pieces[pi].y <= y) {
        const q = pieces[pi++];
        const s = this.seen(q, cx, cy, hw, hh) ? next(q.y) : null;
        if (!s) continue;
        const sh = this.shades[ns];
        if (sh && this.drawPiece(s, sh, q)) ns++;
      }
      if (ally && w.ally.y <= y) {
        ally = false;
        const s = next(w.ally.y);
        if (s) this.drawAlly(s, this.shades[ns++], t);
      }
      if (i === o.length) break;
      const e = o[i];
      if (Math.abs(e.x - cx) > hw || Math.abs(e.y - cy) > hh) continue;
      const s = next(e.y);
      if (!s || ns >= this.shades.length) break;
      this.drawEnemy(s, this.shades[ns++], e, t);
    }
    // Geçen karede kullanılıp bu karede boşta kalanlar gizlenir (aradakiler çoktan gizlenmiş olabilir)
    const used = [nb, nf, ns];
    [this.back, this.fore, this.shades].forEach((list, k) => {
      for (let i = used[k]; i < this.used[k]; i++) list[i]?.setVisible(false);
    });
    this.used = used;
  }

  /** Gölge yoldaş yükseldi (ilk kez: büyük an) ya da vurdu. */
  private partnerActs(v: number): void {
    const { ally } = this.world;
    if (v >= 2) {
      play((['gloom', 'cleave', 'torch', 'hatch', 'wave', 'torch'] as const)[v - 2]);
      if (v === 2) this.shake(90, ally.id === 'golem' ? 0.0045 : 0.0025);
      return;
    }
    play('arise');
    if (v === 0) return;
    // Önce kesme bandı, sonra yerden kalkışı
    if (!this.bot) {
      this.intro.t = 0;
      this.intro.type = ally.type;
      this.risen = true;
      buzz([40, 60, 40, 60, 120]);
      this.events.emit('ally', ally.type);
    }
    if (params.bot || params.power >= 0 || save.ally) return;
    save.ally = ally.id ?? '';
    persist();
  }

  /** Gölge yoldaş sahada mı; zemindeki ışığı da burada yanar. */
  private allyShown(): boolean {
    const a = this.world.ally;
    const { id } = a;
    const on = id !== null && a.t >= 0 && allyReady(this, id);
    const k = a.act === RISING ? Math.min(1, a.t / 0.3) : a.act === SINK ? 1 - a.t / ALLY.sink : 1;
    this.allyGlow.setVisible(on);
    if (on)
      this.allyGlow
        .setPosition(a.x, a.y)
        .setScale(
          SCALE.light * (a.act === RISING ? 2.4 - 1.1 * Math.min(1, a.t / ALLY.rise) : 1.3),
          SCALE.light * 0.72,
        )
        .setAlpha(Math.max(0, k) * (a.act === RISING ? 0.95 : 0.5));
    return on;
  }
  private drawAlly(s: Img, sh: Img | undefined, t: number): void {
    const a = this.world.ally;
    const id = a.id!;
    const def = ALLIES[id];
    const [dx, dy] = [Math.cos(a.a), Math.sin(a.a)];
    const v = (this.allyView = viewOf(dx, dy, this.allyView));
    const [stride, min] = PACE[id];
    const pace = Math.max(min, (Math.max(200, this.world.st.spd * ALLY.spd) / stride) * 0.9);
    const up =
      a.act === RISING
        ? 1 - (1 - Math.min(1, a.t / ALLY.rise)) ** 2.4
        : a.act === SINK
          ? Math.max(0, 1 - a.t / ALLY.sink)
          : 1;
    const c =
      a.act === WIND
        ? allyCel(id, 'wind', v, Math.min(0.999, (a.t / def.wind) * 1.15))
        : a.act === HIT
          ? allyCel(id, 'hit', v, Math.min(0.999, a.t / def.hit))
          : a.act === WALK && a.moving
            ? allyCel(id, 'run', v, (t * pace) % 1)
            : allyCel(id, 'wind', v, 0);
    if (s.texture.key === c.key) s.setFrame(c.name);
    else s.setTexture(c.key, c.name);
    const { frame } = s;
    const idle = a.act === WALK && !a.moving ? 0.014 * Math.sin(t * 2.6) : 0;
    const k = allyScale(id) * def.size;
    const fly = id === 'terror' ? 16 + 5 * Math.sin(t * 3.1) : id === 'witch' ? 5 + 3 * Math.sin(t * 2.4) : 0;
    s.setVisible(true)
      .setRotation(0)
      .setScale(dx < 0 ? -k : k, k * (1 + idle));
    // Yerden yükselirken yalnız toprağın üstünde kalan yanı görünür
    s.setPosition(a.x, a.y - fly * up + frame.height * k * (1 - up));
    if (up < 1) {
      s.setCrop(0, 0, frame.width, frame.height * up);
      this.cropped = s;
    }
    s.setAlpha(0.95);
    if (a.act === WIND || a.act === RISING) s.setTint(0x10307a).setTintMode(Phaser.TintModes.ADD);
    else s.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    sh?.setVisible(true)
      .setPosition(a.x, a.y)
      .setScale(1.5 * up)
      .setAlpha(0.8 * up);
  }

  /** Açık dünyada yaralı canavarın ve şampiyonun başında can çubuğu durur. */
  private drawLife(cx: number, cy: number, hw: number, hh: number): void {
    const g = this.life;
    if (!g) return;
    g.clear();
    let k = 0;
    const hide = this.world.ultT >= 0 || this.state === 'travel';
    for (const e of hide ? NONE : this.order) {
      if (!e.active || e === this.world.boss || (!e.elite && e.hp >= e.maxHp)) continue;
      if (Math.abs(e.x - cx) > hw || Math.abs(e.y - cy) > hh || e.enter > 0 || e.hook) continue;
      const w = e.elite ? 62 : 22 + e.r;
      const h = e.elite ? 6 : 4;
      const x = e.x - w / 2;
      const y = e.y - ENEMIES[e.type].tall * e.scale - (e.elite ? 20 : 12);
      g.fillStyle(0x05060c, 0.85).fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
      g.fillStyle(e.elite ? 0xffb02e : 0xff4a4e, 1).fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), h);
      if (e.elite && k < this.ranks.length)
        this.ranks[k++]
          .setVisible(true)
          .setText(String(e.lv))
          .setPosition(x + 1, y + 3);
    }
    for (; k < this.ranks.length; k++) this.ranks[k].setVisible(false);
  }

  /** Eşya ekranda mı: uzun ağaç, ayağı ekranın altında kalsa da görünür. */
  private seen(q: Piece, cx: number, cy: number, hw: number, hh: number): boolean {
    const x = q.thing?.x ?? q.lamp!.x;
    return (
      x + q.right > cx - hw + 110 &&
      x - q.left < cx + hw - 110 &&
      q.y > cy - hh + 100 &&
      q.y - Math.max(q.up, 150) < cy + hh - 130
    );
  }
  /** Ağaç, yıkıntı ya da ışık. Şövalye uzun olanın ardına geçince saydamlaşır; gölgesi varsa true döner. */
  private drawPiece(s: Img, sh: Img, q: Piece): boolean {
    const p = this.world.p;
    const { thing: th, lamp } = q;
    s.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY).setRotation(0);
    if (!th) {
      const l = lamp!;
      this.put(s, l.lit ? this.place.lamp : `${this.place.lamp}_x`, l.x, l.y, 1, false);
      s.setAlpha(1);
      sh.setVisible(true).setPosition(l.x, l.y).setScale(0.62).setAlpha(1);
      return true;
    }
    const land = this.world.land!;
    // Kırılan mührün dikilitaşı söner
    const id =
      th.id === 'altar1' && land.seals.some((o) => !o.done && o.x === th.x && o.y === th.y)
        ? 'altar1_x'
        : th.id;
    if (!HOME[id]) {
      s.setVisible(false);
      return false;
    }
    this.put(s, id, th.x, th.y, th.s, th.flip);
    const over =
      q.up > 0 &&
      p.y < q.y - 4 &&
      p.y > q.y - q.up &&
      p.x > th.x - q.left * 0.86 &&
      p.x < th.x + q.right * 0.86;
    q.fade += ((over ? 0.42 : 1) - q.fade) * 0.14;
    s.setAlpha(q.fade);
    const R = shadeOf(th.id);
    if (!R) return false;
    sh.setVisible(true)
      .setPosition(th.x, th.y)
      .setScale((R * th.s) / 30)
      .setAlpha(this.place.bright ? 0.85 : 1);
    return true;
  }

  private put(s: Img, frame: string, x: number, y: number, scale: number, flip: boolean): void {
    const home = HOME[frame];
    if (s.texture.key === home) s.setFrame(frame);
    else s.setTexture(home, frame);
    const k = SCALE[frame] * scale;
    s.setVisible(true).setPosition(x, y);
    // Tutunma noktası ortada değil: aynalamak için ölçek eksi yapılır
    s.setScale(flip ? -k : k, k);
  }

  private drawEnemy(s: Img, sh: Img, e: Enemy, t: number): void {
    const def = ENEMIES[e.type];
    const boss = def.ai === 'boss';
    // Ayna Şövalye kendi tuvalinde çizilir
    if (e.type === E.twin && this.twin) {
      s.setVisible(false);
      sh.setVisible(false);
      return;
    }
    const wind = e.act === 1;
    const { c, left, up } = act(this.world, e, t);
    if (s.texture.key === c.key) s.setFrame(c.name);
    else s.setTexture(c.key, c.name);
    const jx = wind ? Math.sin(t * 70) * (boss ? 2 : 1.4) : 0;
    const k = mobScale(e.type) * e.scale;
    s.setVisible(true).setPosition(e.x + jx, e.y - up);
    // Darbede geriye kaykılır ve ezilir; kapıdan çıkarken karanlıktan belirir
    const hit = boss ? 0 : Math.min(1, e.hit / 0.1);
    const out = Math.max(0, 1 - e.enter * 1.5);
    const grow = e.enter > 0 ? 0.7 + 0.3 * out : 1;
    // Tutunma noktası ortada değil: aynalamak için ölçek eksi yapılır
    s.setScale((left ? -k : k) * grow * (1 + 0.14 * hit), k * grow * (1 - 0.1 * hit));
    s.setAlpha((e.enter > 0 ? Math.min(1, 0.25 + out) : 1) * e.fade);
    s.setRotation(hit > 0 && !def.ground ? (left ? 0.22 : -0.22) * hit : 0);
    if (e.hit > 0.045) {
      // Boss kocaman: tam beyaz ekranı patlatır, hafifçe parlar
      if (boss) s.setTint(0x6a5a50).setTintMode(Phaser.TintModes.ADD);
      else s.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    } else if (wind && Math.floor(t * 16) % 2 === 0) s.setTint(0x8a1408).setTintMode(Phaser.TintModes.ADD);
    else if (e.elite) s.setTint(0x3a2404).setTintMode(Phaser.TintModes.ADD);
    else if (e.fury > 0) s.setTint(0x4a0610).setTintMode(Phaser.TintModes.ADD);
    else s.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    sh.setVisible(true).setPosition(e.x, e.y + (e.type === E.bat ? 6 : 0));
    const high = 1 - Math.min(0.55, up / 260);
    sh.setScale((e.r / 20) * (e.type === E.terror ? 1.5 : 1) * high).setAlpha(s.alpha * high);
  }

  /** Çekiçle sıçrayınca çıkılan yükseklik: ekranın üstü */
  private get sky(): number {
    return this.world.viewHH * 2 + 160;
  }

  /** 3B şövalye: simülasyonun durumunu harekete çevirir. */
  private drawHero3D(h: Hero3D, t: number, real: number, seen: boolean): void {
    const w = this.world;
    const p = w.p;
    const U = w.ultT;
    const T = w.riseT;
    // Diz çökmüş: koşu bitti, soruluyor ya da ışık daha inmedi
    const dead = this.state === 'dead' || this.state === 'down' || (T >= 0 && T < RISE.hit - 0.12);
    const up = T >= RISE.hit - 0.12;
    const won = this.state === 'won' || up;
    const play = this.state === 'play' || this.state === 'slow' || won;
    h.setDepth(U >= 0 || T >= 0 || this.state === 'down' ? D.front + 0.7 : D.hero);
    h.setVisible(seen);
    // Ultide silahın kendi hareketi: tırpan döner, çekiç göğe sıçrayıp iner, ötekiler kesiklerin ucunda belirir
    const { form } = w;
    const cast = U > ULT.cutIn;
    const hit = U >= ULT.hit;
    const fly = form === 'hammer' ? leapUp(U) : 0;
    const move =
      form === 'scythe'
        ? hit
          ? 'raise'
          : 'reap'
        : form === 'hammer'
          ? hit
            ? 'slam'
            : fly > 0
              ? 'leap'
              : 'raise'
          : 'iai';
    const dt = play || dead ? real * (this.state === 'slow' ? 0.35 : this.stop > 0 ? 0.12 : 1) : 0;
    if (this.hurtT > 0) this.hurtT -= real;
    const aim = p.slashA + (p.slashDir * (p.slashFin ? Math.PI : p.slashArc)) / 2;
    const foe = play && U < 0 ? nearest(w, p.x, p.y, w.st.reach + SLASH.seek + 60) : null;
    h.update(dt, {
      x: p.x,
      y: p.y - fly * this.sky,
      vx: U >= 0 || dead || won ? 0 : p.vx,
      vy: U >= 0 || dead || won ? 0 : p.vy,
      slash:
        U >= 0 || dead || won
          ? null
          : {
              t: p.slashT,
              dur: p.slashDur,
              dir: p.slashDir,
              aim,
              sweep: sweep(p.slashT, p.slashDur),
              n: p.slashFin ? 3 : (p.combo + 2) % 3,
              soon: p.slashCd,
            },
      dash:
        p.dashT > 0
          ? { k: 1 - p.dashT / DASH.sec, a: Math.atan2(p.dashY, p.dashX) }
          : w.chain.act === 3
            ? { k: 0.5, a: w.chain.a }
            : null,
      hook:
        w.chain.act === 1 || w.chain.act === 2
          ? {
              a: w.chain.a,
              k: Math.min(1, w.chain.t / 0.09),
              pull: w.chain.act === 2 ? Math.min(1, 1 - w.chain.len / (CHAIN.range * 0.9)) : 0,
            }
          : null,
      act: dead ? 'dead' : won ? 'raise' : U < 0 ? 'free' : cast ? move : 'raise',
      t:
        dead || won
          ? Math.min(1, (T >= 0 ? (up ? T - RISE.hit + 0.12 : T) : this.deadT) / 0.5)
          : move === 'reap' && cast
            ? reapTurns(U)
            : cast
              ? Math.max(0, (U - ULT.hit - 0.1) / 0.3)
              : Math.min(1, Math.max(0, U) / 0.3),
      glow: 0.2 + 0.65 * w.ult,
      hurt: Math.max(0, this.hurtT / 0.2),
      foe: foe && Math.atan2(foe.y - p.y, foe.x - p.x),
    });
    const im = h.im;
    im.setAlpha(p.inv > 0 && p.safe <= 0 && Math.floor(t * 18) % 2 ? 0.5 : 1);
    if (p.dashT > 0) im.setTint(0x2a7088).setTintMode(Phaser.TintModes.ADD);
    else im.setTint(0xffffff).setTintMode(Phaser.TintModes.MULTIPLY);
    this.heroShade
      .setVisible(seen)
      .setPosition(p.x, p.y)
      .setScale(0.86 * (1 - 0.6 * fly));
    this.lifeBar(dead || U >= 0 || T >= 0);
  }

  /** Canı azaldıysa ayağının altında küçük bar. */
  private lifeBar(hide: boolean): void {
    const p = this.world.p;
    const hp = Math.max(0, p.hp / p.maxHp);
    const show = hp < 0.995 && !hide;
    this.hpBack.setVisible(show);
    this.hpFill.setVisible(show);
    if (!show) return;
    this.hpBack.setPosition(p.x - 25, p.y + 14).setDisplaySize(50, 7);
    this.hpFill.setPosition(p.x - 23.5, p.y + 14).setDisplaySize(Math.max(0.5, 47 * hp), 4);
    this.hpFill.setTint(hp < 0.3 ? 0xff2a3a : 0xff5a5e);
  }

  private drawHero(t: number, real: number, seen: boolean): void {
    if (this.hero instanceof Hero3D) {
      this.drawHero3D(this.hero, t, real, seen);
      return;
    }
    const p = this.world.p;
    const U = this.world.ultT;
    this.hero.setDepth(U >= 0 ? D.front + 0.7 : D.hero);
    this.hero.setVisible(seen);
    if (U >= 0) {
      this.ultPose(U, real);
      return;
    }
    const T = p.slashT;
    const live = T < p.slashDur + SLASH.trail;
    const dead = this.state === 'dead';
    // Adım hızı yürüyüş hızına bağlı: ayaklar yerde kaymaz
    this.stride += (real * Math.hypot(p.vx, p.vy)) / 69;
    const blade = live
      ? this.bladeAt(T)
      : p.face > 0
        ? -0.5 + Math.sin(t * 2.4) * 0.04
        : Math.PI + 0.5 - Math.sin(t * 2.4) * 0.04;
    const mode = dead
      ? 'kneel'
      : p.dashT > 0
        ? 'dash'
        : p.moving
          ? 'run'
          : live || T < 0.34
            ? 'lunge'
            : 'idle';
    this.hero.update(
      this.state === 'play' || this.state === 'slow' || dead ? real * (this.state === 'slow' ? 0.4 : 1) : 0,
      {
        x: p.x,
        y: p.y,
        // Tam turda kılıcı izleyerek kendi ekseninde döner
        face: live && p.slashFin ? (Math.cos(blade) >= 0 ? 1 : -1) : p.face,
        mode,
        t: dead
          ? Math.min(1, this.deadT / 0.45)
          : mode === 'run'
            ? this.stride
            : mode === 'idle'
              ? t * 0.55
              : mode === 'lunge'
                ? T < 0.2
                  ? Math.min(1, T / 0.1)
                  : Math.max(0, 1 - (T - 0.2) / 0.14)
                : 1 - p.dashT / DASH.sec,
        blade:
          mode === 'dash'
            ? Math.atan2(-p.dashY, -p.dashX)
            : mode === 'run' && !live
              ? p.face > 0
                ? 2.75
                : 0.39
              : blade,
        live,
        turn: p.slashDir,
        alpha: p.inv > 0 && p.safe <= 0 && Math.floor(t * 18) % 2 ? 0.45 : 1,
        tint: p.dashT > 0 ? 0x2a7088 : 0xffffff,
        add: p.dashT > 0,
      },
    );
    this.heroShade.setVisible(true).setPosition(p.x, p.y).setScale(0.78);
    this.lifeBar(dead);
  }

  /** Ulti: kılıcı göğe kaldırır, kaybolur, kesiklerin sonunda eğilmiş hâlde belirir; sonra her şey yarılır. */
  private ultPose(U: number, real: number): void {
    if (this.hero instanceof Hero3D) return;
    const p = this.world.p;
    const f = p.face;
    const up = Math.min(1, U / 0.28);
    const back = U > ULT.cutIn;
    const end = Math.max(0, (U - ULT.hit - 0.1) / 0.3);
    const raise = f > 0 ? 0.5 - up * 2.07 : Math.PI - 0.5 + up * 2.07;
    const low = f > 0 ? 2.7 : 0.44;
    const fly = this.world.form === 'hammer' ? leapUp(U) * this.sky : 0;
    this.hero.update(real, {
      x: p.x,
      y: p.y - fly,
      face: f,
      mode: back ? 'kneel' : 'rise',
      t: back ? 0.62 * (1 - Math.min(1, end)) : up,
      blade: back ? low : raise,
      live: true,
      wind: back ? 0 : 520 * up,
    });
    this.heroShade.setPosition(p.x, p.y);
    this.hpBack.setVisible(false);
    this.hpFill.setVisible(false);
  }

  private bladeAt(T: number): number {
    const p = this.world.p;
    return p.slashA + p.slashDir * p.slashArc * sweep(T, p.slashDur);
  }

  /** Kılıç, neon iz, rün taşları, atılma gölgesi. */
  private drawBlade(real: number): void {
    const w = this.world;
    const p = w.p;
    const T = p.slashT;
    const live = T < p.slashDur + SLASH.trail && w.ultT < 0;
    const head = this.bladeAt(T);
    const tail = this.bladeAt(T - SLASH.trail);
    const len = Math.abs(head - tail);
    const deg = (len * 180) / Math.PI;
    for (let i = 0; i < this.arcs.length; i++) {
      const s = this.arcs[i];
      const on = live && i < p.slashN && len > 0.12;
      s.setVisible(on);
      if (!on) continue;
      let f = 0;
      while (f < SLASH_LEN.length - 1 && SLASH_LEN[f] < deg) f++;
      s.setFrame(slashFrame(f));
      s.setPosition(p.x, p.y - 30).setRotation(head + (i * TAU) / p.slashN);
      const k = (p.slashReach + 8) / SLASH_R;
      s.setScale(k, k * p.slashDir);
      s.setAlpha(T > p.slashDur ? 1 - (T - p.slashDur) / SLASH.trail : 1);
    }
    const n = w.st.orbitN;
    const outer = n > 0 && w.st.evo.bastion ? EVO.bastionN : 0;
    for (let i = 0; i < this.shards.length; i++) {
      const s = this.shards[i];
      // Dış halka: Rün Kalesi
      const far = i >= 6;
      const j = far ? i - 6 : i;
      const m = far ? outer : n;
      s.setVisible(j < m);
      if (j >= m) continue;
      const q = far ? -p.orbitA * 0.8 + (j * TAU) / m : p.orbitA + (j * TAU) / m;
      const R = far ? EVO.bastionR : ORBIT.r;
      s.setPosition(p.x + Math.cos(q) * R, p.y - 24 + Math.sin(q) * R * 0.86);
      s.setRotation(q + (far ? -1 : 1) * (Math.PI / 2)).setScale(SCALE.shard * (far ? 1.25 : 1));
      s.setDepth(Math.sin(q) < 0 ? D.back + 0.2 : D.blade);
    }

    // Gölge ikiz: ruhun savuruşu
    const sk = w.shadeT / 0.3;
    const shade = sk < 1 && w.ultT < 0 && this.shadeIm.texture.key !== ATLAS;
    this.shadeIm.setVisible(shade);
    this.shadeArc.setVisible(shade);
    if (shade) {
      this.shadeIm.setPosition(w.shadeX, w.shadeY).setAlpha(0.75 * (1 - sk));
      this.shadeArc
        .setPosition(w.shadeX, w.shadeY - 30)
        .setRotation(w.shadeA + 1.1 * (Math.min(1, sk * 3) * 2 - 1) + 0.6)
        .setScale(78 / SLASH_R)
        .setTint(0xc88aff)
        .setAlpha(0.9 * (1 - sk));
    }

    // Atılma: arkada kalan üç görüntü
    if (p.dashT > 0) {
      const slot = Math.min(3, Math.floor((1 - p.dashT / DASH.sec) * 4));
      const g = this.ghosts[slot];
      if (g.t <= 0) {
        g.t = 0.26;
        if (this.hero instanceof Hero3D)
          g.im
            .setTexture(this.hero.ghost(slot))
            .setOrigin(this.hero.model.ox, this.hero.model.oy)
            .setPosition(p.x, p.y)
            .setScale(this.hero.ghostScale)
            .setVisible(true);
        else this.put(g.im, this.hero.frame, p.x, p.y, 1, p.face < 0);
        g.im.setTint(0x35d6ff).setTintMode(Phaser.TintModes.FILL);
      }
    }
    for (const g of this.ghosts) {
      if (g.t > 0) g.t -= real;
      g.im.setVisible(g.t > 0).setAlpha(Math.max(0, g.t / 0.26) * 0.55);
    }
  }

  private drawLoot(t: number): void {
    const ga = this.world.gems.all;
    let np = 0;
    for (let i = 0; i < ga.length; i++) {
      const g = ga[i];
      const s = this.gems[i];
      if (g.active && g.kind === 6 && np < PRIZES) this.drawPrize(this.prizes[np++], g, t);
      if (!g.active || g.kind === 6) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      const f = GEMS[g.kind];
      s.setFrame(f).setVisible(true);
      if (this.wild) s.setTint(g.kind === 5 ? ESS_LOOK[ESS[g.s]].color : 0xffffff);
      s.setPosition(g.x, g.y - 6 + Math.sin(t * 4 + g.ph) * 2.4);
      const k = SCALE[f] * (g.kind === 4 ? 1 + 0.05 * Math.sin(t * 5) : 1);
      s.setScale(g.kind === 3 ? k * Math.cos(t * 5 + g.ph) || 0.01 : k, k);
    }
    for (let i = np; i < PRIZES && this.prizes[i].im.visible; i++)
      for (const o of Object.values(this.prizes[i])) o.setVisible(false);
    // Kalkan doluyken şövalyenin çevresinde ince bir küre
    const { p, st, guardT } = this.world;
    const on = st.g.bastion > 0 && guardT <= 0 && this.world.riseT < 0 && p.hp > 0;
    const beat = 1 + 0.03 * Math.sin(t * 3.4);
    this.bubble[0]
      .setVisible(on)
      .setPosition(p.x, p.y - 32)
      .setScale(SCALE.light * 0.62 * beat, SCALE.light * 0.72 * beat)
      .setTint(0x4ac8ff)
      .setAlpha(0.32);
    this.bubble[1]
      .setVisible(on)
      .setPosition(p.x, p.y - 32)
      .setScale(SCALE.ring * 0.42 * beat, SCALE.ring * 0.5 * beat)
      .setTint(0x9fe8ff)
      .setAlpha(0.5 + 0.12 * Math.sin(t * 3.4));
  }

  /** Yerdeki eşya: nadirliğinin renginde ışık sütunu; iyi olanın ışığı daha yüksek ve geniş. */
  private drawPrize(q: Prize, g: Gem, t: number): void {
    const { color } = RARE[g.s];
    const beat = 0.88 + 0.12 * Math.sin(t * 4.5 + g.ph);
    const tall = 0.62 + g.s * 0.2;
    const wide = 0.8 + g.s * 0.14;
    for (const o of Object.values(q)) o.setVisible(true).setPosition(g.x, g.y);
    q.im
      .setFrame(gearFrame(this.world.finds[g.v]))
      .setPosition(g.x, g.y - 22 + Math.sin(t * 3 + g.ph) * 3)
      .setScale(SCALE.g_moon * (0.8 + g.s * 0.03));
    q.glow
      .setScale(SCALE.light * 0.6 * wide, SCALE.light * 0.38 * wide)
      .setTint(color)
      .setAlpha(0.95 * beat);
    q.beam
      .setScale(SCALE.ray * wide * beat, SCALE.ray * tall)
      .setTint(color)
      .setAlpha(0.85);
    q.core.setScale(SCALE.ray * 0.3 * wide, SCALE.ray * tall * 0.8).setAlpha(0.7 * beat);
    const k = (t * 0.7 + g.ph) % 1;
    q.tip
      .setScale(SCALE.ring * 0.4 * k * wide, SCALE.ring * 0.4 * k * wide * FLAT)
      .setTint(color)
      .setAlpha(1 - k);
  }

  private drawFx(): void {
    const fa = this.world.fx.all;
    this.film.begin();
    for (let i = 0; i < fa.length; i++) {
      const f = fa[i];
      const s = this.fx[i];
      if (!f.active) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      const k = f.t / f.max;
      if (f.kind !== 4 && f.kind !== 8 && s.texture.key !== ATLAS) s.setTexture(ATLAS, 'puff');
      s.setVisible(true).setPosition(f.x, f.y).setRotation(f.rot);
      s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(f.color);
      switch (f.kind) {
        case 0:
          s.setFrame('spark').setRotation(Math.atan2(f.vy, f.vx));
          s.setScale(SCALE.spark * f.size * (0.5 + k * 0.8), SCALE.spark * f.size * (0.4 + k * 0.6));
          s.setAlpha(Math.min(1, k * 2));
          break;
        case 1:
          s.setFrame('puff')
            .setScale(f.size * (1.25 - k * 0.6))
            .setAlpha(k * 0.62);
          break;
        case 2:
          s.setFrame('ring')
            .setScale((f.size / 97) * SCALE.ring * (1 - k * k * 0.85))
            .setAlpha(k);
          break;
        case 3:
          s.setFrame(f.ref ? 'bolt_1' : 'bolt_0')
            .setScale(SCALE.bolt_0)
            .setAlpha(k > 0.42 && k < 0.6 ? 0.3 : Math.min(1, k * 2.4));
          break;
        case 4: {
          if (this.film.body(f, k)) {
            s.setVisible(false);
            break;
          }
          if (f.ref === E.twin) {
            s.setVisible(false);
            break;
          }
          const c = cel(f.ref, 'run', 0, 0.2);
          const q = mobScale(f.ref) * f.size * (0.72 + 0.28 * k);
          s.setTexture(c.key, c.name).setScale(f.face < 0 ? -q : q, q);
          s.setTintMode(k > 0.6 ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY).setTint(
            k > 0.6 ? 0xffffff : 0x7a2a3a,
          );
          s.setAlpha(Math.min(1, k * 1.7));
          break;
        }
        case 8: {
          // Zincirle yutulan: küçülür, morarır, şövalyenin göğsüne akar
          const { p } = this.world;
          const u = 1 - k;
          const c = cel(f.ref, 'run', 0, 0.2);
          const q = mobScale(f.ref) * f.size * (1 - 0.85 * u);
          s.setTexture(c.key, c.name).setScale(f.face < 0 ? -q : q, q);
          s.setPosition(f.x + (p.x - f.x) * u * u, f.y + (p.y - 34 - f.y) * u * u)
            .setRotation(u * 2.4)
            .setTint(0x9a5aff)
            .setTintMode(u < 0.3 ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY)
            .setAlpha(Math.min(1, k * 3));
          break;
        }
        case 5:
          s.setFrame('star')
            .setScale(SCALE.star * f.size * (0.5 + k * 0.6))
            .setAlpha(k);
          break;
        case 7:
          // Köz: sarıdan kızıla soğur, titreyerek yükselir
          s.setFrame('px')
            .setRotation(Math.PI / 4 + f.vx * 0.02)
            .setTint(k > 0.7 ? 0xfff0b8 : k > 0.35 ? f.color : 0xb02a18)
            .setScale(SCALE.px * f.size * (0.35 + k * 0.4))
            .setAlpha(Math.min(1, k * 2.5) * (0.72 + 0.28 * Math.sin(f.t * 50 + i)));
          break;
        default:
          s.setFrame('cut')
            .setScale(SCALE.cut * f.size * (1.5 - k * 0.5), SCALE.cut * f.size * k * 1.6)
            .setAlpha(1);
      }
    }
    this.film.end();
    const ta = this.world.texts.all;
    for (let i = 0; i < ta.length; i++) {
      const d = ta[i];
      const s = this.texts[i];
      if (!d.active) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      if (d.dirty) {
        d.dirty = false;
        s.setText(d.v < 0 ? '!' : short(d.v)).setTint(d.v < 0 ? 0xff4a3e : d.crit ? 0xffc23a : 0xffffff);
      }
      const age = (d.crit ? 0.75 : 0.55) - d.t;
      // Kritik önce büyür sonra oturur
      const pop = d.crit ? 1.45 + Math.max(0, 0.12 - age) * 6 : 1 + Math.max(0, 0.08 - age) * 4;
      s.setVisible(true)
        .setPosition(d.x, d.y)
        .setScale(pop)
        .setAlpha(Math.min(1, d.t * 4));
    }
  }
}

const NONE: never[] = [];
const sorted = new WeakMap<Torch[], Torch[]>();
/** Meşaleler yerinden oynamaz: bir kez sıralanır. */
function TORCH_ORDER(ts: Torch[]): Torch[] {
  let s = sorted.get(ts);
  if (!s) {
    s = [...ts].sort((a, b) => a.y - b.y);
    sorted.set(ts, s);
  }
  return s;
}
