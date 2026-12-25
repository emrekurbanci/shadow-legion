import Phaser from 'phaser';
import { BAND, FILM } from '../art/film';
import { CSS, VIEW } from '../config';
import { fit, style, text, titled } from './kit';

const H = 226;
const WIDE = 2100;
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const out = (k: number): number => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

type Kind = 'ult' | 'boss' | 'ally';

/** Soldan sağa sönen beyaz şerit */
function veil(scene: Phaser.Scene): string {
  const key = 'cut_veil';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 128, 4)!;
  const c = tex.getContext();
  const g = c.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.12, 'rgba(255,255,255,0.96)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 4);
  tex.refresh();
  return key;
}

/** Anime kesmesi: ekranı eğik yaran bant. İçinde yakın plan yüz, akan hız çizgileri ve isim. */
export class CutIn {
  private readonly box: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly pic: Phaser.GameObjects.Image;
  private readonly wind: Phaser.GameObjects.TileSprite;
  /** Yatayda resim bandı doldurmaz: kenarları zemine karışır */
  private readonly veil: Phaser.GameObjects.Image[];
  private readonly white: Phaser.GameObjects.Rectangle;
  private readonly edges: Phaser.GameObjects.Rectangle[];
  private readonly flare: Phaser.GameObjects.Image;
  private readonly name: Phaser.GameObjects.Text;
  private readonly sub: Phaser.GameObjects.Text;
  private kind: Kind = 'ult';

  constructor(
    scene: Phaser.Scene,
    /** Şövalyenin gözlerinin dokusu: kıyafetin renginde */
    private readonly eyes: string = FILM.bands,
  ) {
    const rect = (h: number, c: number): Phaser.GameObjects.Rectangle =>
      scene.add.rectangle(0, 0, WIDE, h, c);
    this.bg = rect(H, 0x050a1c);
    this.pic = scene.add.image(0, 0, FILM.bands, 'e0');
    this.veil = VIEW.wide ? [0, 1].map(() => scene.add.image(0, 0, veil(scene)).setOrigin(0, 0.5)) : [];
    this.wind = scene.add
      .tileSprite(0, 0, WIDE, H, FILM.streaks)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.5);
    this.white = rect(H, 0xffffff);
    this.edges = [rect(6, 0xffffff), rect(6, 0xffffff), rect(1.6, 0xffffff), rect(1.6, 0xffffff)];
    this.flare = scene.add.image(0, 0, FILM.flare).setBlendMode(Phaser.BlendModes.ADD);
    this.name = scene.add
      .text(0, 0, '', { ...style(50, '#ffffff', true), stroke: '#05060c', strokeThickness: 10 })
      .setOrigin(0.5);
    this.sub = text(scene, 0, 0, '', 20, CSS.ink, { stroke: 6 });
    this.box = scene.add
      .container(VIEW.cx, VIEW.wide ? 232 : 404, [
        this.bg,
        this.pic,
        ...this.veil,
        this.wind,
        this.white,
        ...this.edges,
        this.flare,
        this.name,
        this.sub,
      ])
      .setRotation(-0.1)
      .setScale(VIEW.wide ? 0.68 : 1)
      .setVisible(false);
  }

  /** `tone`: ultide eldeki silahın ışığı; verilmezse şövalyenin mavisi. */
  start(kind: Kind, frame: string, name: string, sub: string, tone?: number): void {
    this.kind = kind;
    const ult = kind === 'ult';
    // Gölge yoldaş: boss'un yüzü, şövalyenin mavisinde
    const cool = kind !== 'boss';
    const tint = tone ?? (cool ? 0x39cdf0 : 0xff3a2a);
    const floor = cool ? 0x050f26 : 0x16040a;
    this.bg.setFillStyle(floor);
    for (const v of this.veil) v.setTint(floor);
    this.pic.setTexture(ult ? this.eyes : FILM.bands, ult ? 'e0' : frame);
    this.pic.setTint(kind === 'ally' ? 0x5a9cff : 0xffffff);
    this.wind.setTint(tone ?? (cool ? 0x5fdcff : 0xff7a3a));
    this.flare.setTint(tone ?? 0xffffff);
    this.edges.forEach((e, i) => e.setFillStyle(i < 2 ? tint : 0xffffff));
    this.name
      .setText(titled(name))
      .setColor(cool ? '#eafcff' : '#ffe3d2')
      .setShadow(0, 0, tone ? hex(tone) : cool ? '#1fc8ff' : '#ff3a1a', 20, true, true);
    fit(this.name, VIEW.wide ? 900 : VIEW.w - 50);
    this.sub.setText(sub).setColor(tone ? hex(tone) : cool ? '#9beeff' : '#ffb08a');
  }

  /** `t` geçen süre, `len` toplam; negatifse gizlenir. */
  update(t: number, len: number, real: number): void {
    const on = t >= 0 && t < len;
    if (this.box.visible !== on) this.box.setVisible(on);
    if (!on) return;
    const ult = this.kind === 'ult';
    const beat = ult ? 0.4 : 0.3;
    const open = Math.min(out(t / 0.12), out((len - t) / 0.1));
    const h = Math.max(3, H * open);
    this.bg.setDisplaySize(WIDE, h);
    this.wind.setDisplaySize(WIDE, h);
    this.white.setDisplaySize(WIDE, h);
    this.wind.tilePositionX += real * (ult ? 1500 : 900);

    // Resim bandın içinde kırpılır: yakınlaşırken taşmaz
    const p = this.pic;
    if (ult) p.setFrame(t < beat ? 'e0' : 'e1');
    const K = p.frame.width / BAND.w;
    const near = ult ? 1.02 + 0.07 * out((t - beat) / 0.5) * (t > beat ? 1 : 0) : 1.2 - 0.18 * out(t / 0.9);
    const z = near * (VIEW.wide && ult ? 1.55 : 1);
    const ch = Math.min(p.frame.height, (h / z) * K);
    p.setCrop(0, (p.frame.height - ch) / 2, p.frame.width, ch)
      .setScale(z / K)
      .setPosition(130 * (1 - out(t / 0.24)) - t * 14, 0);

    const half = (p.frame.width * z) / K / 2;
    this.veil.forEach((v, i) => {
      const s = i ? -1 : 1;
      v.setPosition(p.x - s * (half + 2), 0).setScale((s * half * 0.5) / v.width, (h + 2) / v.height);
    });

    const pop = t < beat ? Math.max(0, 1 - t / 0.1) : Math.max(0, 0.9 - (t - beat) / 0.15);
    this.white.setAlpha(pop);
    this.edges.forEach((e, i) => e.setY((i % 2 ? 1 : -1) * (h / 2 + (i < 2 ? 2 : 10))));
    this.flare.setVisible(ult && t > beat);
    if (ult && t > beat) {
      const u = t - beat;
      this.flare
        .setPosition(p.x + 146 * z, 24 * z)
        .setScale(1.5 * out(u / 0.12) * (1 - u * 0.5), 1.2 - u)
        .setAlpha(Math.max(0, 1 - u * 1.5));
    }
    const k = out((t - beat + 0.06) / 0.2);
    this.name.setPosition((1 - k) * 420 + 6 - t * 10, H / 2 + 44).setAlpha(k * open);
    this.sub.setPosition(-(1 - k) * 420 + t * 8, -H / 2 - 32).setAlpha(k * open);
  }
}
