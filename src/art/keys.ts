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
  ground: 'ground_0',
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
} as const;

export const WALK_FRAMES = 4;
