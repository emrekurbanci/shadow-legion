import type Phaser from 'phaser';
import { KEY, keyBody, keyFist, keyHairBack, keyHairFront, keyLids, ulaBig } from './keyart';
import type { Ctx } from './pen';
import { seeded } from './stage';
import { crack, crown, darkEyes, HALL, hall, kingEyes, SEAT, shaft, throne } from './throne';
import {
  CITY,
  city,
  CLOUD,
  clouds,
  COLOSSEUM,
  colosseum,
  HILL,
  hill,
  moon,
  MOON_R,
  sky,
  sun,
  type Hour,
} from './vista';

/**
 * Büyük sahne resimleri. Menününkiler açılışta, ara sahneninkiler gerektiğinde çizilir ve sonra bellekten atılır.
 * Boyutlar mantıksal birimdir; `ART[anahtar]` dokunun kaç kat büyük çizildiğini söyler.
 */
export const ART: Record<string, number> = {};
type Maker = () => void;

export const PIC = {
  back: 'k_back',
  body: 'k_body',
  lids: 'k_lids',
  front: 'k_front',
  sword: 'k_sword',
  sun: 'g_sun',
  moon: 'g_moon',
  hall: 'g_hall',
  throne: 'g_throne',
  kingEyes: 'g_king_eyes',
  crown: 'g_crown',
  crownDead: 'g_crown_x',
  eyes: 'g_eyes',
  shaft: 'g_shaft',
  crack: 'g_crack',
  ula: 'g_ula',
  ulaLit: 'g_ula_lit',
  fist: 'g_fist',
  grain: 'g_grain',
} as const;
export const vistaKey = (part: 'sky' | 'cloud' | 'far' | 'arena' | 'near' | 'hill', h: Hour): string =>
  `v_${part}_${h}`;

/** Ula ve yumruk resimlerinin tuvali: balçak (ox, oy) noktasında */
export const ULA = { w: 260, h: 620, ox: 130, oy: 460 } as const;
export const FIST = { w: 330, h: 470, ox: 90, oy: 20 } as const;
export const CROWN = { w: 270, h: 170, ox: 135, oy: 136 } as const;

function pic(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  k: number,
  paint: (c: Ctx) => void,
): Maker {
  return () => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k));
    if (!tex) return;
    ART[key] = k;
    const c = tex.getContext();
    c.scale(k, k);
    paint(c);
    tex.refresh();
  };
}

const at =
  (ox: number, oy: number, f: (c: Ctx) => void) =>
  (c: Ctx): void => {
    c.translate(ox, oy);
    f(c);
  };

/** Zayıf telefonda daha küçük çizilir. */
const fine = (): number => (((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 3 ? 1.05 : 1.5);

export function vistaArt(scene: Phaser.Scene, h: Hour): Maker[] {
  const k = Math.min(1.3, fine());
  return [
    pic(scene, vistaKey('sky', h), 8, 960, 1, (c) => sky(c, 8, 960, h)),
    pic(scene, vistaKey('cloud', h), CLOUD.w, CLOUD.h, 1, (c) => clouds(c, h)),
    pic(scene, vistaKey('far', h), CITY.w, CITY.far, 1, (c) => city(c, false, h)),
    pic(
      scene,
      vistaKey('arena', h),
      COLOSSEUM.w,
      COLOSSEUM.h,
      k,
      at(COLOSSEUM.w / 2, COLOSSEUM.h - 20, (c) => colosseum(c, h)),
    ),
    pic(scene, vistaKey('near', h), CITY.w, CITY.near, 1, (c) => city(c, true, h)),
    pic(
      scene,
      vistaKey('hill', h),
      HILL.w,
      HILL.h,
      1,
      at(HILL.w / 2, 0, (c) => hill(c, h)),
    ),
    h === 'night'
      ? pic(scene, PIC.moon, MOON_R * 3.4, MOON_R * 3.4, 1, at(MOON_R * 1.7, MOON_R * 1.7, moon))
      : pic(scene, PIC.sun, 680, 680, 0.75, at(340, 340, sun)),
  ];
}

/** Şövalyenin büyük portresi, katman katman. */
export function keyArt(scene: Phaser.Scene): Maker[] {
  const k = fine();
  const p = (key: string, f: (c: Ctx) => void): Maker =>
    pic(scene, key, KEY.w, KEY.h, k, at(KEY.ox, KEY.oy, f));
  return [
    p(PIC.back, keyHairBack),
    p(PIC.body, (c) => keyBody(c, 0.94, 0.5)),
    pic(scene, PIC.lids, 160, 60, k, at(80, 30, keyLids)),
    p(PIC.front, (c) => keyHairFront(c)),
    p(PIC.sword, (c) => {
      c.translate(128, 300);
      c.rotate(-0.1);
      ulaBig(c, 1);
      keyFist(c);
    }),
  ];
}

const props = (scene: Phaser.Scene): Maker[] => [
  pic(scene, PIC.eyes, 72, 44, 1.5, at(36, 22, darkEyes)),
  pic(scene, PIC.grain, 128, 128, 1, (c) => {
    const rnd = seeded(2);
    const d = c.createImageData(128, 128);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.floor(rnd() * 255);
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = 22;
    }
    c.putImageData(d, 0, 0);
  }),
];

export function introArt(scene: Phaser.Scene): Maker[] {
  const k = fine();
  const u = at(ULA.ox, ULA.oy, (c) => ulaBig(c, 0));
  return [
    ...vistaArt(scene, 'night'),
    ...props(scene),
    pic(scene, PIC.hall, HALL.w, HALL.h, 0.75, hall),
    pic(scene, PIC.throne, SEAT.w, SEAT.h, Math.min(1.35, k), at(SEAT.ox, SEAT.oy, throne)),
    pic(scene, PIC.kingEyes, 130, 80, 1.5, at(65, 50, kingEyes)),
    pic(scene, PIC.shaft, 460, 900, 0.5, at(230, 0, shaft)),
    pic(scene, PIC.ula, ULA.w, ULA.h, k, u),
    pic(
      scene,
      PIC.ulaLit,
      ULA.w,
      ULA.h,
      k,
      at(ULA.ox, ULA.oy, (c) => ulaBig(c, 1)),
    ),
    pic(scene, PIC.fist, FIST.w, FIST.h, k, at(FIST.ox, FIST.oy, keyFist)),
    ...keyArt(scene),
  ];
}

export function endingArt(scene: Phaser.Scene): Maker[] {
  return [
    ...props(scene),
    pic(
      scene,
      PIC.crown,
      CROWN.w,
      CROWN.h,
      1.5,
      at(CROWN.ox, CROWN.oy, (c) => crown(c)),
    ),
    pic(
      scene,
      PIC.crownDead,
      CROWN.w,
      CROWN.h,
      1.5,
      at(CROWN.ox, CROWN.oy, (c) => crown(c, true)),
    ),
    pic(scene, PIC.crack, 300, 140, 1.5, at(150, 70, crack)),
    ...vistaArt(scene, 'dawn'),
  ];
}

const KEEP = new Set<string>([
  ...(['sky', 'cloud', 'far', 'arena', 'near', 'hill'] as const).map((p) => vistaKey(p, 'night')),
  PIC.moon,
  PIC.back,
  PIC.body,
  PIC.lids,
  PIC.front,
  PIC.sword,
]);

/** Ara sahne bitince yalnız menünün resimleri kalır. */
export function dropArt(scene: Phaser.Scene): void {
  for (const k of Object.keys(ART)) {
    if (KEEP.has(k)) continue;
    scene.textures.remove(k);
    delete ART[k];
  }
}
