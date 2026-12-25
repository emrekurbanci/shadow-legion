import Phaser from 'phaser';
import { Score, setMood } from '../audio';
import { CSS, VIEW } from '../config';
import { playtime } from '../portal';
import { t as tr } from '../i18n';
import { persist, save } from '../save';
import { style, text, wrap } from '../ui/kit';
import { safeTop, uiCamera, view } from '../ui/view';

const FILES = import.meta.glob<string>('../assets/film/*.{mp4,mp3}', {
  eager: true,
  query: '?url',
  import: 'default',
});

type Kind = 'intro' | 'end';
export interface StoryData {
  kind: Kind;
  /** Bitince açılacak sahne */
  next?: string;
  /** Açılacak sahneye verilen bilgi */
  data?: object;
  /** Dövüşün üstünde oynadıysa bitince çağrılır */
  done?: () => void;
}
interface Script {
  /** Kesme başları: dokununca sonrakine atlar */
  cuts: number[];
  /** [başlangıç, bitiş, metin] */
  lines: [number, number, string][];
}
/** Film ve müziği hazır dosyadır (kaynak: tools/forge3d); sözler burada zamanlanır. */
const SCRIPT: Record<Kind, Script> = {
  intro: {
    cuts: [0, 5.2, 10, 12.7, 14.4, 18.4, 19.9, 23.3, 24.45],
    lines: [
      [0.8, 4.9, 'story.1'],
      [5.7, 9.7, 'story.2'],
      [10.4, 14.1, 'story.3'],
      [14.8, 19.5, 'story.4'],
      [20.2, 23.1, 'story.5'],
    ],
  },
  end: {
    cuts: [0, 3.3, 7.5, 10.5],
    lines: [
      [0.7, 3.1, 'end.1'],
      [4, 9.8, 'end.2'],
      [11, 13.6, 'end.3'],
    ],
  },
};
/** Açılışın sonundaki başlık: müzikteki yeri (sn) ve ekranda kalışı (ms) */
const TITLE_AT = 26.6;
const TITLE_MS = 2500;

/** Dik ekranda dik, yatay ekranda yatay film. */
const filmOf = (k: Kind): string | undefined =>
  FILES[`../assets/film/${k}_${view.span > 700 ? 'l' : 'p'}.mp4`];
const scoreOf = (k: Kind): string | undefined => FILES[`../assets/film/${k}.mp3`];
export const hasFilm = (k: Kind): boolean => filmOf(k) !== undefined;
/** Film sırası gelmeden tarayıcı önbelleğine iner. */
export function warmFilm(k: Kind): void {
  for (const u of [filmOf(k), scoreOf(k)])
    if (u)
      void fetch(u)
        .then((r) => r.blob())
        .catch(() => undefined);
}

/** Ara sahne: tam ekran film, altyazı, geç düğmesi; açılışın sonunda başlık. */
export class StoryScene extends Phaser.Scene {
  private info!: StoryData;
  private film!: Phaser.GameObjects.Video;
  private score: Score | null = null;
  private line!: Phaser.GameObjects.Text;
  private white!: Phaser.GameObjects.Rectangle;
  private black!: Phaser.GameObjects.Rectangle;
  private dots!: Phaser.GameObjects.Text;
  private wait = 0;
  private said = '';
  /** Bu ekranda basılan parmak */
  private finger = -1;
  /** Bekliyor → oynuyor → başlık (yalnız açılış) → kapanıyor */
  private phase: 'wait' | 'play' | 'title' | 'out' = 'wait';

  constructor() {
    super('Story');
  }

  create(d: StoryData): void {
    this.info = d;
    const { cx, cy } = VIEW;
    this.wait = 0;
    this.said = '';
    this.finger = -1;
    this.phase = 'wait';
    setMood('off');
    playtime(false);
    this.add.rectangle(cx, cy, 2400, 1240, 0x000000);

    const url = filmOf(d.kind);
    const sound = scoreOf(d.kind);
    this.score = sound ? new Score(sound) : null;
    this.film = this.add.video(cx, cy).setVisible(false);
    this.film.on('created', this.cover, this);
    this.film.once('complete', this.over, this);
    this.film.once('error', this.finish, this);
    this.film.once('unsupported', this.finish, this);

    this.line = this.add
      .text(cx, 0, '', {
        ...style(24, '#fff8ef'),
        fontStyle: '600',
        align: 'center',
        wordWrap: wrap(VIEW.wide ? 760 : 480),
        lineSpacing: 5,
        stroke: '#05040a',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.line.setShadow(0, 2, 'rgba(0,0,0,0.9)', 10, true, true);
    this.dots = text(this, cx, cy, '', 30, CSS.dim);
    this.white = this.add.rectangle(cx, cy, 2400, 1240, 0xffffff).setAlpha(0).setDepth(5);
    this.black = this.add.rectangle(cx, cy, 2400, 1240, 0x000000).setAlpha(0).setDepth(8);

    const skip = text(this, 0, 0, `${tr('story.skip')}  »`, 19, CSS.ink, { ox: 1, stroke: 5 })
      .setDepth(9)
      .setPadding(18, 14)
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true });
    const onSkip = (
      p: Phaser.Input.Pointer,
      _x: number,
      _y: number,
      e: Phaser.Types.Input.EventData,
    ): void => {
      e.stopPropagation();
      if (p.id === this.finger) this.finish();
    };
    skip.on('pointerup', onSkip);
    uiCamera(this, (w) => {
      skip.setPosition(cx + w / 2 - 6, safeTop() + 40);
      this.line.setY(view.bottom - (VIEW.wide ? 66 : 122));
      this.cover();
    });
    // Koşudan basılı gelen parmak kalkınca film atlamasın
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => void (this.finger = p.id));
    this.input.on('pointerup', this.jump, this);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) this.finish();
    });
    this.events.once('shutdown', () => {
      this.film.stop();
      this.film.destroy();
    });
    if (url) this.film.loadURL(url, true).play();
    else this.finish();
  }

  /** Film ekranı boşluksuz kaplar. */
  private cover(): void {
    const { width: w, height: h } = this.film;
    if (w > 1 && h > 1) this.film.setScale(Math.max((view.w + 2) / w, (view.h + 2) / h));
  }

  /** Dokununca sonraki kesmeye geçer. */
  private jump(p: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || p.id !== this.finger) return;
    this.finger = -1;
    const t = this.film.getCurrentTime();
    const next = SCRIPT[this.info.kind].cuts.find((c) => c > t + 0.35);
    if (next === undefined) this.over();
    else this.film.setCurrentTime(next + 0.02);
  }

  update(_t: number, ms: number): void {
    const dt = Math.min(ms, 60) / 1000;
    if (this.white.alpha > 0) this.white.setAlpha(Math.max(0, this.white.alpha - dt * 1.7));
    const t = this.film.getCurrentTime();
    if (this.phase === 'wait') {
      if (this.film.frameReady && t > 0) {
        this.phase = 'play';
        this.dots.setText('');
        this.cover();
        this.film.setVisible(true);
      } else {
        // Yavaş bağlantı: biraz bekler, olmazsa oyuna geçer
        this.wait += dt;
        this.dots.setText(this.wait > 0.6 ? '.'.repeat(1 + (Math.floor(this.wait * 2.5) % 3)) : '');
        if (this.wait > 12) this.finish();
      }
    }
    if (this.phase !== 'play') return;
    this.score?.sync(t);
    const now = SCRIPT[this.info.kind].lines.find((l) => t >= l[0] && t < l[1]);
    if (now && this.said !== now[2]) {
      this.said = now[2];
      this.line.setText(tr(now[2]));
    }
    this.line.setAlpha(now ? Math.max(0, Math.min(1, (t - now[0]) / 0.35, (now[1] - t) / 0.35)) : 0);
  }

  /** Film bitti: açılışta beyazdan başlık belirir. */
  private over(): void {
    if (this.phase !== 'play') return;
    if (this.info.kind !== 'intro') {
      this.finish();
      return;
    }
    this.phase = 'title';
    // Dokunup erken geldiyse müzik de başlığa atlar
    this.score?.sync(TITLE_AT);
    this.film.setVisible(false);
    this.line.setAlpha(0);
    this.white.setAlpha(1);
    const a = text(this, 0, -20, 'SHADOWFALL', 66, '#eafcff', { title: true, stroke: 9 });
    a.setShadow(0, 0, '#1fc8ff', 26, true, true);
    if (a.width > VIEW.w - 20) a.setScale((VIEW.w - 20) / a.width);
    const b = text(this, 0, 40, 'A  R  E  N  A', 30, CSS.gold, { title: true, stroke: 7 });
    const title = this.add.container(VIEW.cx, VIEW.cy - 20, [a, b]).setScale(1.16);
    this.tweens.add({ targets: title, scale: 1, duration: TITLE_MS, ease: 'Cubic.out' });
    this.time.delayedCall(TITLE_MS, () => this.finish());
  }

  private finish(): void {
    if (this.phase === 'out') return;
    // Kendiliğinden bittiyse müziğin kuyruğu yeni sahneye taşar, geçildiyse hemen susar
    this.score?.stop(this.phase === 'title' ? 2 : 0.5);
    this.phase = 'out';
    if (this.info.kind === 'intro' && !save.film) {
      save.film = true;
      persist();
    }
    this.tweens.add({
      targets: this.black,
      alpha: 1,
      duration: 300,
      onComplete: () => {
        const { next, done } = this.info;
        if (next) this.scene.start(next);
        else this.scene.stop();
        done?.();
      },
    });
  }
}
