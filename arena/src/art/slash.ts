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

const OWN = 'slash_own';
/** Kuşanılan kılıcın renginde iz: ışığı aynı kalır, yalnız rengi değişir. `color` yoksa Ula'nın kendi izi. */
export function ownSlash(scene: Phaser.Scene, color: number | null): string {
  if (color === null) return SLASH_KEY;
  const from = scene.textures.get(SLASH_KEY);
  const src = from.getSourceImage() as HTMLImageElement;
  const { width: w, height: h } = src;
  const fresh = !scene.textures.exists(OWN);
  const tex = fresh
    ? scene.textures.createCanvas(OWN, w, h)!
    : (scene.textures.get(OWN) as Phaser.Textures.CanvasTexture);
  const c = tex.getContext();
  c.globalCompositeOperation = 'copy';
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'color';
  c.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  c.fillRect(0, 0, w, h);
  // Altın kahverengiye, kızıl bordoya kaçmasın: ara tonlar kendi rengiyle aydınlanır
  c.globalCompositeOperation = 'screen';
  c.globalAlpha = 0.75;
  c.drawImage(tex.canvas, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-over';
  tex.refresh();
  if (fresh)
    for (const n of from.getFrameNames()) {
      const f = from.get(n);
      tex.add(n, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
  return OWN;
}
