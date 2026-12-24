import type Phaser from 'phaser';
import { picture } from './pictures';

/**
 * Ula'nın fırça izi: önceden boyanmış hilaller (kod: forge3d/arena/slash.c).
 * Kare, kuyruğun uzunluğuna göre seçilir; baş kısmı 0 radyana (sağa) bakar, kuyruk geride kalır.
 */
export const SLASH_KEY = 'slash';
const SIZE = 448;
/** Hilalin dış yarıçapı (piksel) */
export const SLASH_R = 196;
/** Karelerin kuyruk uzunluğu (derece) */
export const SLASH_LEN = [26, 58, 96, 140, 215, 320] as const;
export const slashFrame = (i: number): string => `s${i}`;
export const WAVE_FRAME = 'wave';
/** Dalga karesinin eski 128'lik ölçüye oranı */
export const WAVE_SCALE = 0.5;

export async function loadSlash(scene: Phaser.Scene): Promise<void> {
  await picture(scene, SLASH_KEY);
  const tex = scene.textures.get(SLASH_KEY);
  SLASH_LEN.forEach((_, i) =>
    tex.add(slashFrame(i), 0, SIZE * (i % 3), SIZE * Math.floor(i / 3), SIZE, SIZE),
  );
  tex.add(WAVE_FRAME, 0, 0, SIZE * 2, 256, 256);
}
