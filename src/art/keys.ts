/** Kodla üretilen dokuların ve atlas karelerinin tek anahtar adları. */
export const ATLAS = 'atlas';
export const FONT_KEY = 'hudfont';

/** Tek başına dokular (yumuşak kenarlı arayüz parçaları). */
export const TEX = {
  glow: 'glow',
  edge: 'edge',
  vignette: 'vignette',
  joyBase: 'joy_base',
  joyKnob: 'joy_knob',
  pause: 'pause_btn',
} as const;

/** Atlas kareleri. Karakterler: `${id}_${kare}`; gölge kopyaları: `s_${id}_${kare}`. */
export const FR = {
  sword: 'sword',
  dagger: 'dagger',
  arrow: 'arrow',
  fireball: 'fireball',
  gem: 'gem',
  gemBig: 'gem_big',
  gemHeal: 'gem_heal',
  puff: 'puff',
  spark: 'spark',
  ring: 'ring',
  px: 'px',
  bolt: 'bolt',
  soul: 'soul',
  blast: 'blast',
  aura0: 'aura_0',
  aura1: 'aura_1',
  aura2: 'aura_2',
  fire0: 'fire_0',
  fire1: 'fire_1',
  fire2: 'fire_2',
  mark: 'mark',
} as const;

export const WALK_FRAMES = 4;
