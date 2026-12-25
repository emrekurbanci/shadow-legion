import Phaser from 'phaser';
import { SCALE } from '../art/atlas';
import { FONT } from '../art/font';
import { portrait } from '../art/film';
import { picture } from '../art/pictures';
import { CSS, VIEW } from '../config';
import { t } from '../i18n';
import {
  baseLevel,
  biomeOf,
  ESS,
  ESS_LOOK,
  essNeed,
  essPrice,
  foeHp,
  guardLevel,
  guardOf,
  HUNT,
  type EssId,
} from '../lands';
import { canReward } from '../portal';
import { save } from '../save';
import { bagNews } from '../scenes/Bag';
import type { RunScene } from '../scenes/Run';
import type { World } from '../sim/World';
import { play } from '../audio';
import { button, icon, meter, onTap, plate, text, titled, videoButton } from './kit';
import { fmt, isTouch } from './view';
import { HAPPEN_ICON, HAPPEN_TINT } from './Wild';

type G = Phaser.GameObjects.Graphics;
/** Küçük harita: yarıçapı (oyun birimi) ve gösterdiği uzaklık (dünya birimi) */
const MAP = { r: 42, far: 2500 } as const;
/** Güç karoları: aralık, en, üst kenardan uzaklık */
const CHIP = { step: 86, w: 80, y: 104 };
const CHIP_WIDE = { step: 56, w: 52, y: 106 };
export const GOAL_TINT = { seal: 0xff3a6a, lair: 0xff7a2a, gate: 0xffc85a } as const;

/** Bulunulan yer şövalyeye göre ne kadar çetin: 1 dengeli, 2 ve üstü tehlikeli. */
export function perilOf(w: World): number {
  const lv = w.land!.level;
  const slow = (44 * foeHp(lv)) / Math.max(1, w.st.dps) / 1.8;
  const hits = w.p.maxHp / (1 - w.st.armor) / (12 * HUNT.bite * Math.pow(HUNT.dmg, lv - 1));
  return Math.max(slow, 7 / hits);
}

/** Bir gücün oyuncuya görünen toplam etkisi */
export function powerText(id: EssId, w: World): string {
  const lv = w.hunt!.sl[ESS.indexOf(id)];
  const pct = (v: number): string => `+${Math.round(v * 100)}%`;
  switch (id) {
    case 'might':
      return pct(Math.pow(HUNT.might, lv) - 1);
    case 'vigor':
      return pct(Math.pow(HUNT.vigor, lv) - 1);
    case 'swift':
      return pct(0.6 * (1 - Math.pow(0.975, lv)));
    case 'guard':
      return `-${Math.round(50 * (1 - Math.pow(0.97, lv)))}%`;
    case 'keen':
      return pct(HUNT.keen * lv);
    case 'rune':
      return pct(Math.pow(HUNT.rune, lv) - 1);
  }
}

/** Açık Dünya'nın göstergeleri: yer ve seviyesi, altı güç, sıradaki iş, küçük harita, zincir düğmesi. */
export class HuntHud {
  /** Üst kenarla birlikte kayanlar */
  readonly tops: (Phaser.GameObjects.GameObject & { y: number })[] = [];
  readonly btn: Phaser.GameObjects.Container;
  private readonly arc: G;
  private readonly ic: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly place$: Phaser.GameObjects.Text;
  private readonly goal$: Phaser.GameObjects.Text;
  /** Süren olay: adı, uzaklığı, kalan süre */
  private readonly event$: Phaser.GameObjects.Text;
  private lastEvent = '';
  private readonly chips: { ic: Phaser.GameObjects.Image; n: Phaser.GameObjects.BitmapText; k: number }[];
  private readonly g: G;
  private readonly map: G;
  /** Küçük haritaya dokununca büyüğü açılır */
  private readonly tap: Phaser.GameObjects.Zone;
  private tick = 0;
  private last = '';
  private lastGoal = '';
  /** İlk zincire dek düğme çağırır */
  private taught: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly run: RunScene,
    private top: number,
    /** Yatayda solda karoların başladığı yer ve sağdaki duraklatma düğmesi */
    private readonly side: { x: number; right: number } | null,
  ) {
    const { cx } = VIEW;
    const C = side ? CHIP_WIDE : CHIP;
    this.taught = save.stat.eaten > 0;
    this.g = scene.add.graphics();
    this.map = scene.add.graphics();
    this.tap = scene.add.zone(0, 0, MAP.r * 2 + 16, MAP.r * 2 + 16).setInteractive({ useHandCursor: true });
    this.tap.on('pointerdown', () => this.run.openMap());
    this.place$ = text(scene, cx, top + (side ? 20 : 73), '', side ? 21 : 18, CSS.ink, {
      title: true,
      stroke: 6,
    });
    this.goal$ = text(scene, cx, top + (side ? 47 : 141), '', 15.5, CSS.gold, { stroke: 5 });
    this.event$ = text(scene, cx, top + (side ? 72 : 164), '', 15.5, '#ffffff', { stroke: 5 });
    this.chips = ESS.map((id, i) => {
      const x = this.x(i);
      const im = icon(scene, x - C.w * 0.3, top + C.y + 1, ESS_LOOK[id].icon, side ? 0.34 : 0.42);
      const n = scene.add
        .bitmapText(x - (side ? 5 : 9), top + C.y - 2, FONT, '0', side ? 16 : 18)
        .setOrigin(0, 0.5);
      return { ic: im, n, k: 0 };
    });
    this.tops.push(this.place$, this.goal$, this.event$, ...this.chips.flatMap((c) => [c.ic, c.n]));

    // Zincir
    this.glow = icon(scene, 0, 0, 'light', 1)
      .setTint(0xa87aff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0);
    this.arc = scene.add.graphics();
    this.ic = icon(scene, 0, 0, 'ic_chain', 1.12);
    const b = scene.add.graphics();
    b.fillStyle(0x150c2c, 0.8).fillCircle(0, 0, 43);
    b.lineStyle(2, 0x4a3480, 1).strokeCircle(0, 0, 43);
    this.btn = scene.add.container(0, 0, [this.glow, b, this.arc, this.ic]);
    if (!isTouch()) this.btn.add(text(scene, 0, 57, 'Q', 13, CSS.dim, { stroke: 4 }));
    this.btn.setSize(108, 108).setInteractive({ useHandCursor: true });
    this.btn.on('pointerdown', () => this.run.chain());
  }

  private x(i: number): number {
    return this.side ? this.side.x + 34 + i * CHIP_WIDE.step : VIEW.cx + (i - 2.5) * CHIP.step;
  }

  /** Bir güç arttı: karosu parlar. */
  grow(i: number): void {
    this.chips[i].k = 1;
  }

  update(dt: number, top: number): void {
    this.top = top;
    const w = this.run.world;
    const h = w.hunt!;
    const land = w.land!;
    const c = w.chain;
    // Zincirin dolumu
    const k = c.act > 0 ? 0 : 1 - Math.max(0, c.cd) / 3.4;
    const ready = k >= 1;
    if (c.act > 0) this.taught = true;
    this.arc.clear();
    this.arc.lineStyle(5, ready ? 0xe2ccff : 0x8a5cff, 1);
    this.arc.beginPath();
    this.arc.arc(0, 0, 43, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, k), false);
    this.arc.strokePath();
    this.ic
      .setAlpha(ready ? 1 : 0.4)
      .setScale(SCALE.ic_chain * (ready ? 1.12 + 0.05 * Math.sin(w.t * 6) : 1));
    this.glow.setAlpha(ready ? (this.taught ? 0.25 : 0.65 + 0.35 * Math.sin(w.t * 8)) : 0);

    const boss = w.boss !== null;
    const C = this.side ? CHIP_WIDE : CHIP;
    // Yatayda karolar köşededir, boss çubuğuna yer açmaları gerekmez
    const hide = boss && !this.side;
    for (const [i, q] of this.chips.entries()) {
      q.ic.setVisible(!hide);
      q.n.setVisible(!hide);
      if (q.k > 0) {
        q.k = Math.max(0, q.k - dt * 1.6);
        q.ic.setScale(SCALE[ESS_LOOK[ESS[i]].icon] * (this.side ? 0.34 : 0.42) * (1 + 0.75 * q.k));
        q.n.setTint(q.k > 0.05 ? ESS_LOOK[ESS[i]].color : 0xffffff);
      }
    }
    this.goal$.setVisible(!boss);
    this.event$.setVisible(!boss && land.happen !== null);
    this.place$.setVisible(!boss || !this.side);
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.09;
    this.g.clear();
    if (!hide)
      for (const [i, q] of this.chips.entries()) {
        const x = this.x(i);
        const y = top + C.y;
        const { color } = ESS_LOOK[ESS[i]];
        this.g
          .fillStyle(q.k > 0 ? color : 0x070a16, q.k > 0 ? 0.35 : 0.62)
          .fillRect(x - C.w / 2, y - 14, C.w, 30);
        this.g.fillStyle(0x1b2140, 1).fillRect(x - C.w / 2, y + 13, C.w, 3.5);
        this.g
          .fillStyle(color, 1)
          .fillRect(x - C.w / 2, y + 13, C.w * Math.min(1, h.ess[i] / essNeed(h.sl[i])), 3.5);
        q.n.setText(String(h.sl[i]));
      }
    // Yer: seviyesi zorluğuna göre renklenir
    const peril = land.haven ? 0 : perilOf(w);
    const where = land.haven ? t('hunt.camp') : t(`land.${land.biome.id}`);
    const s = `${where}  ·  ${t('hunt.lv', { n: land.level })}`;
    const ink = land.haven ? CSS.cyan : peril > 2.2 ? CSS.blood : peril > 1.25 ? CSS.gold : '#9dffb0';
    if (s + ink !== this.last) {
      this.last = s + ink;
      this.place$.setText(titled(s)).setColor(ink).setScale(1);
      this.place$.setScale(Math.min(1, (this.side ? 360 : 270) / this.place$.width));
    }
    const goal = land.goal;
    const d = Math.round(Math.hypot(goal.x - w.p.x, goal.y - w.p.y) / 10);
    const name =
      goal.kind === 'seal'
        ? t('hunt.goalSeal', { n: land.seals.filter((q) => q.done).length + 1 })
        : goal.kind === 'lair'
          ? t('hunt.goalLair', { name: t(`boss.${w.guardian}`) })
          : t('hunt.goalGate');
    const line = `${name}  ·  ${d} m`;
    if (line !== this.lastGoal) {
      this.lastGoal = line;
      this.goal$.setText(line).setScale(1);
      this.goal$.setScale(Math.min(1, 380 / this.goal$.width));
    }
    const e = land.happen;
    const about = e
      ? e.kind === 'curse' && e.on
        ? `${t('happen.curse')}  ·  ${Math.ceil(e.t)}`
        : `${t(`happen.${e.kind}`)}  ·  ${Math.round(Math.hypot(e.x - w.p.x, e.y - w.p.y) / 10)} m  ·  ${fmt(Math.ceil(e.t))}`
      : '';
    if (about !== this.lastEvent) {
      this.lastEvent = about;
      this.event$.setText(about).setScale(1);
      if (e) this.event$.setColor(`#${HAPPEN_TINT[e.kind].toString(16).padStart(6, '0')}`);
      this.event$.setScale(Math.min(1, 360 / Math.max(1, this.event$.width)));
    }
    this.chart(w);
  }

  /** Küçük harita: kamp, mühürler, in, yakındaki pınar ve sandıklar. */
  private chart(w: World): void {
    const g = this.map.clear();
    const land = w.land!;
    const R = MAP.r;
    const [x0, y0] = this.side
      ? [this.side.right - 40 - R, this.top + R + 6]
      : [VIEW.w - 14 - R, this.top + 180];
    this.tap.setPosition(x0, y0);
    g.fillStyle(0x05060c, 0.8).fillCircle(x0, y0, R + 4);
    g.fillStyle(land.biome.map, 0.5).fillCircle(x0, y0, R);
    const k = R / MAP.far;
    const at = (x: number, y: number): [number, number, boolean] => {
      let [dx, dy] = [(x - w.p.x) * k, (y - w.p.y) * k];
      const d = Math.hypot(dx, dy);
      const out = d > R - 4;
      if (out) [dx, dy] = [(dx / d) * (R - 3), (dy / d) * (R - 3)];
      return [x0 + dx, y0 + dy, out];
    };
    for (const s of land.road) {
      const [x, y, out] = at(s.x, s.y);
      if (!out) g.fillStyle(0xffffff, 0.24).fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }
    for (const c of land.near) {
      for (const [o, col] of [
        [c.spring, 0x7df3ff],
        [c.chest, 0xffd24a],
      ] as const) {
        if (!o || o.t > w.t) continue;
        const [x, y, out] = at(o.x, o.y);
        if (!out) g.fillStyle(col, 1).fillCircle(x, y, 2);
      }
    }
    const [hx, hy] = at(0, 0);
    g.fillStyle(0x05060c, 1).fillCircle(hx, hy, 5);
    g.fillStyle(0x39cdf0, 1).fillCircle(hx, hy, 3.6);
    const beat = 1 + 0.18 * Math.sin(w.t * 6);
    const goal = land.goal;
    const mark = (x: number, y: number, col: number, big: number): void => {
      const [a, b] = at(x, y);
      const q = (r: number): Phaser.Math.Vector2[] =>
        [
          [0, -r],
          [r, 0],
          [0, r],
          [-r, 0],
        ].map(([u, v]) => new Phaser.Math.Vector2(a + u, b + v));
      g.fillStyle(0x05060c, 1).fillPoints(q(big + 2.2), true);
      g.fillStyle(col, 1).fillPoints(q(big), true);
    };
    for (const s of land.seals)
      if (!s.done) mark(s.x, s.y, GOAL_TINT.seal, s.x === goal.x && s.y === goal.y ? 5.6 * beat : 4);
    const l = land.lair;
    if (goal.kind !== 'seal') mark(l.x, l.y, GOAL_TINT[goal.kind], 6 * beat);
    const e = land.happen;
    if (e) mark(e.x, e.y, HAPPEN_TINT[e.kind], 5.4 * beat);
    // Şövalye: baktığı yöne ok
    const a = w.p.moving ? Math.atan2(w.p.vy, w.p.vx) : w.p.face > 0 ? 0 : Math.PI;
    const p = (r: number, o: number): Phaser.Math.Vector2 =>
      new Phaser.Math.Vector2(x0 + Math.cos(a + o) * r, y0 + Math.sin(a + o) * r);
    g.fillStyle(0xffffff, 1).fillPoints([p(6.5, 0), p(5, 2.5), p(1.6, Math.PI), p(5, -2.5)], true);
    g.lineStyle(2, 0x39406a, 1).strokeCircle(x0, y0, R + 3);
  }

  // ---------- pencereler ----------
  /** Kampın kapısı: açılmış diyarlar arasında gezinme. */
  lands(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const { scene, run } = this;
    const w = run.world;
    const top = w.hunt!.top;
    let at = w.land!.tier;
    // Dikte her şey alt alta; yatayda solda diyarın resmi, sağda bekçisi
    const { cx, wide } = VIEW;
    const L = wide
      ? { title: 44, x: cx - 440, y: 84, w: 880, h: 318, px: cx - 196, py: 184, ph: 168, name: 312, lv: 350 }
      : { title: 150, x: cx - 246, y: 196, w: 492, h: 420, px: cx, py: 306, ph: 172, name: 436, lv: 472 };
    const F = wide
      ? {
          x: cx + 288,
          y: 168,
          size: 130,
          ix: cx + 288,
          iy: 318,
          wrap: 280,
          go: [cx + 130, 456],
          back: [cx - 190, 456],
        }
      : { x: cx - 176, y: 546, size: 84, ix: cx + 46, iy: 540, wrap: 330, go: [cx, 676], back: [cx, 764] };
    put(text(scene, cx, L.title, t('hunt.lands'), 38, CSS.cyan, { title: true, stroke: 7, max: 480 }));
    const g = put(scene.add.graphics());
    plate(g, L.x, L.y, L.w, L.h, 0x0a0e1e, 0x39cdf0, { cut: 16, line: 2.5, alpha: 0.96 });
    const pic = put(scene.add.image(L.px, L.py, '__DEFAULT').setVisible(false));
    const shade = put(scene.add.rectangle(L.px, L.py, 468, L.ph, 0x04050b, 0.7));
    const name = put(text(scene, L.px, L.name, '', 29, '#ffffff', { title: true, stroke: 6 }));
    const lv = put(text(scene, L.px, L.lv, '', 18, CSS.gold, { stroke: 5 }));
    const info = put(text(scene, F.ix, F.iy, '', 17, CSS.ink, { stroke: 4, ox: 0.5, wrap: F.wrap }));
    let face: Phaser.GameObjects.Image | null = null;
    const go = put(
      button(
        scene,
        F.go[0],
        F.go[1],
        360,
        74,
        t('hunt.go'),
        () => {
          if (at > top) return;
          if (at !== w.land!.tier) run.travel(at);
          else run.closeLands();
        },
        { size: 28 },
      ),
    );
    const show = (): void => {
      const lock = at > top;
      const id = biomeOf(at);
      const key = `hunt_${id}`;
      const paint = (): void => {
        if (!pic.active) return;
        pic.setVisible(scene.textures.exists(key));
        if (pic.visible) pic.setTexture(key).setDisplaySize(468, L.ph);
      };
      void picture(scene, key)
        .then(paint)
        .catch(() => undefined);
      paint();
      shade.setVisible(lock);
      const fitIn = (o: Phaser.GameObjects.Text, max: number): void =>
        void o.setScale(1).setScale(Math.min(1, max / Math.max(1, o.width)));
      name.setText(titled(`${at}. ${t(`land.${id}`)}`));
      fitIn(name, 440);
      lv.setText(t('hunt.range', { a: baseLevel(at), b: guardLevel(at) }));
      const boss = guardOf(at);
      const done = at < top;
      info.setText(
        lock
          ? t('hunt.locked', { name: t(`boss.${guardOf(at - 1)}`) })
          : `${t(`boss.${boss}`)}\n${
              done
                ? t('hunt.beaten')
                : t('hunt.seals', {
                    n: (at === w.land!.tier ? w.land!.seals.map((q) => q.done) : w.hunt!.seals).filter(
                      Boolean,
                    ).length,
                  })
            }`,
      );
      face?.destroy();
      face = portrait(scene, boss, F.size).setPosition(F.x, F.y);
      if (lock) face.setTint(0x05060c).setTintMode(Phaser.TintModes.FILL);
      put(face);
      go.setAlpha(lock ? 0.4 : 1);
      const label = go.list.find((o) => o instanceof Phaser.GameObjects.Text);
      if (label) {
        label.setText(titled(t(at === w.land!.tier ? 'pause.resume' : 'hunt.go')));
        fitIn(label, 330);
      }
      left.setAlpha(at > 1 ? 1 : 0.3);
      right.setAlpha(at <= top ? 1 : 0.3);
    };
    const step = (d: number): void => {
      const n = Math.max(1, Math.min(top + 1, at + d));
      if (n === at) return;
      at = n;
      show();
    };
    const left = put(button(scene, L.px - 218, L.py, 54, 70, '‹', () => step(-1), { size: 36 }));
    const right = put(button(scene, L.px + 218, L.py, 54, 70, '›', () => step(1), { size: 36 }));
    put(
      button(scene, F.back[0], F.back[1], 220, wide ? 74 : 54, t('set.back'), () => run.closeLands(), {
        tone: 'dim',
        size: 20,
      }),
    );
    show();
  }

  /** Büyük harita: yol, mühürler, bekçi, süren olay ve uzaklaştıkça artan seviye. */
  atlas(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const { scene, run } = this;
    const w = run.world;
    const land = w.land!;
    const { cx, wide } = VIEW;
    const R = wide ? 226 : 240;
    const [x0, y0] = wide ? [cx - 176, 280] : [cx, 424];
    const k = R / (HUNT.lair * 1.17);
    const at = (x: number, y: number): [number, number] => [x0 + x * k, y0 + y * k];
    const say = (x: number, y: number, s: string, size: number, color: string, max: number): void =>
      void put(text(scene, x, y, s, size, color, { stroke: 5, max }));
    const tx = wide ? cx + 262 : cx;
    put(
      text(scene, tx, wide ? 66 : 118, t(`land.${land.biome.id}`), wide ? 30 : 36, '#ffffff', {
        title: true,
        stroke: 7,
        max: wide ? 360 : 480,
      }),
    );
    say(tx, wide ? 100 : 156, t('hunt.range', { a: land.base, b: guardLevel(land.tier) }), 17, CSS.gold, 360);

    const g = put(scene.add.graphics());
    g.fillStyle(0x05060c, 0.96).fillCircle(x0, y0, R + 7);
    g.fillStyle(land.biome.map, 0.42).fillCircle(x0, y0, R);
    for (let n = 1; n * HUNT.perLevel * k < R; n++) {
      const r = n * HUNT.perLevel * k;
      g.lineStyle(1, 0xffffff, 0.14).strokeCircle(x0, y0, r);
      put(
        text(scene, x0, y0 - r, t('hunt.lv', { n: land.base + n }), 11.5, '#c3cbea', { stroke: 4 }),
      ).setAlpha(0.8);
    }
    for (const s of land.road) {
      const [x, y] = at(s.x, s.y);
      g.fillStyle(0xffffff, 0.32).fillCircle(x, y, 1.5);
    }
    for (const c of land.near)
      for (const [o, col] of [
        [c.spring, 0x7df3ff],
        [c.chest, 0xffd24a],
      ] as const)
        if (o && o.t <= w.t) g.fillStyle(col, 1).fillCircle(...at(o.x, o.y), 3);
    g.lineStyle(3, 0x39cdf0, 1).strokeCircle(x0, y0, R + 5);

    /** Yuvarlak işaret: içinde simge */
    const pin = (x: number, y: number, tint: number, r: number, dim = false): [number, number] => {
      const p = at(x, y);
      g.fillStyle(0x05060c, 0.94).fillCircle(p[0], p[1], r + 1);
      g.lineStyle(2.5, tint, dim ? 0.45 : 1).strokeCircle(p[0], p[1], r);
      return p;
    };
    put(icon(scene, ...pin(0, 0, 0x39cdf0, 14), 'ic_home', 0.4));
    land.seals.forEach((s, i) => {
      const [x, y] = pin(s.x, s.y, GOAL_TINT.seal, 15, s.done);
      put(text(scene, x, y, s.done ? '✓' : String(i + 1), 15, s.done ? CSS.dim : '#ff9ab8'));
    });
    const l = land.lair;
    const [bx, by] = pin(l.x, l.y, l.state === 'open' ? GOAL_TINT.gate : GOAL_TINT.lair, 23);
    const face = put(portrait(scene, w.guardian, 38).setPosition(bx, by));
    if (l.state === 'shut') face.setTint(0x6a7196).setTintMode(Phaser.TintModes.MULTIPLY);
    const e = land.happen;
    if (e) {
      const [key, frame, q] = HAPPEN_ICON[e.kind];
      const [x, y] = pin(e.x, e.y, HAPPEN_TINT[e.kind], 17);
      const im = put(scene.add.image(x, y, key, frame));
      im.setScale(SCALE[frame] * q * 0.74);
    }
    // Şövalye: baktığı yöne ok, çevresinde atan halka
    const [hx, hy] = at(w.p.x, w.p.y);
    const a = w.p.moving ? Math.atan2(w.p.vy, w.p.vx) : w.p.face > 0 ? 0 : Math.PI;
    const p = (r: number, o: number): Phaser.Math.Vector2 =>
      new Phaser.Math.Vector2(hx + Math.cos(a + o) * r, hy + Math.sin(a + o) * r);
    const me = put(scene.add.graphics());
    me.fillStyle(0x05060c, 1).fillPoints([p(15, 0), p(13, 2.4), p(4, Math.PI), p(13, -2.4)], true);
    me.fillStyle(0xffffff, 1).fillPoints([p(11, 0), p(9, 2.45), p(2.6, Math.PI), p(9, -2.45)], true);
    const halo = put(icon(scene, hx, hy, 'ring', 0.2)).setTint(0xffffff);
    scene.tweens.add({ targets: halo, scale: halo.scale * 2, alpha: 0, duration: 900, repeat: -1 });

    // Sıradaki iş ve süren olay
    const m = (x: number, y: number): string => `${Math.round(Math.hypot(x - w.p.x, y - w.p.y) / 10)} m`;
    const goal = land.goal;
    const n = land.seals.filter((s) => s.done).length;
    const next =
      goal.kind === 'seal'
        ? t('hunt.goalSeal', { n: n + 1 })
        : goal.kind === 'lair'
          ? t('hunt.goalLair', { name: t(`boss.${w.guardian}`) })
          : t('hunt.goalGate');
    const ly = wide ? 168 : 706;
    say(tx, ly, `${next}  ·  ${m(goal.x, goal.y)}`, 17, `#${GOAL_TINT[goal.kind].toString(16)}`, 360);
    if (e)
      say(
        tx,
        ly + 30,
        `${t(`happen.${e.kind}`)}  ·  ${m(e.x, e.y)}  ·  ${fmt(Math.ceil(e.t))}`,
        17,
        `#${HAPPEN_TINT[e.kind].toString(16)}`,
        360,
      );
    put(
      button(scene, tx, wide ? 292 : 800, 330, 70, t('pause.resume'), () => run.closeLands(), { size: 26 }),
    );
    put(
      button(scene, tx, wide ? 378 : 880, 330, 58, t('hunt.home'), () => run.goHome(), {
        tone: 'dim',
        size: 19,
        icon: 'ic_home',
        iconScale: 0.55,
      }),
    );
  }

  /** Çadır: altınla güç. */
  shop(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const { scene, run } = this;
    const w = run.world;
    const { cx, wide } = VIEW;
    const top = wide ? 48 : 118;
    put(text(scene, cx, top, t('hunt.shop'), 36, CSS.gold, { title: true, stroke: 7, max: 480 }));
    const purse = put(text(scene, cx + 14, top + 46, '', 24, CSS.gold, { title: true, stroke: 5 }));
    const coin = put(icon(scene, cx, top + 46, 'gem_3', 1.4));
    // Dikte iki, yatayda üç sütun
    const cols = wide ? 3 : 2;
    const cells = ESS.map((id, i) => {
      const x = cx + ((i % cols) - (cols - 1) / 2) * (wide ? 262 : 252);
      const y = (wide ? 196 : 270) + Math.floor(i / cols) * 136;
      const look = ESS_LOOK[id];
      const g = scene.add.graphics();
      plate(g, -121, -62, 242, 124, 0x0b0f1e, look.color, { cut: 12, line: 2 });
      g.fillStyle(0x2a1d0f, 1).fillRect(-109, 20, 218, 32);
      const n = text(scene, 106, -40, '', 22, '#ffffff', { ox: 1, title: true });
      const d = text(scene, -54, -12, '', 13.5, CSS.ink, { ox: 0 });
      const price = text(scene, 12, 36, '', 19, CSS.gold, { title: true });
      const c = scene.add.container(x, y, [
        g,
        icon(scene, -86, -26, look.icon, 0.86),
        text(scene, -54, -38, t(`ess.${id}`), 17.5, look.ink, { ox: 0, title: true, max: 112 }),
        n,
        d,
        price,
        icon(scene, -28, 36, 'gem_3', 1.1),
      ]);
      c.setSize(242, 124).setInteractive({ useHandCursor: true });
      onTap(c, () => {
        if (run.buy(i)) {
          play('buy');
          show();
          scene.tweens.add({ targets: c, scale: 1.05, duration: 70, yoyo: true });
        } else {
          play('block');
          scene.tweens.add({ targets: c, x: x + 7, duration: 45, yoyo: true, repeat: 2 });
        }
      });
      put(c);
      return { id, n, d, price, c };
    });
    const show = (): void => {
      purse.setText(String(save.gold));
      coin.setX(cx - purse.width / 2 - 8);
      cells.forEach(({ id, n, d, price, c }, i) => {
        const lv = w.hunt!.sl[i];
        const cost = essPrice(lv);
        n.setText(String(lv));
        d.setText(t(`ess.${id}.d`, { v: powerText(id, w) })).setScale(1);
        d.setScale(Math.min(1, 160 / Math.max(1, d.width)));
        price.setText(`+1  ·  ${cost}`);
        c.setAlpha(save.gold >= cost ? 1 : 0.5);
      });
    };
    show();
    // Portalda: videoyla en geride kalan güçten bir seviye
    const ad = canReward();
    // Dikte çanta ve devam yan yana, video üstlerinde; yatayda hepsi bir sırada
    const w3 = wide && ad ? 250 : 240;
    const dx = wide ? (ad ? 262 : 128) : 126;
    const by = wide ? 462 : ad ? 772 : 700;
    put(this.bag(cx - dx, by, w3, 66));
    put(button(scene, cx + dx, by, w3, 66, t('pause.resume'), () => run.closeLands(), { size: 23 }));
    if (!ad) return;
    const label = t('ad.power', { name: t(`ess.${ESS[run.weakest()]}`) });
    const v = put(
      videoButton(scene, cx, wide ? 462 : 694, wide ? w3 : 300, 66, label, () => {
        void run.gift().then((ok) => {
          if (!v.active) return;
          if (ok) {
            play('buy');
            show();
          } else purse.setText(t('ad.none')).setScale(0.7);
          v.destroy();
        });
      }),
    );
  }

  /** Çantayı açan düğme; içinde yeni bir şey varsa noktalı */
  bag(x: number, y: number, w: number, h: number): Phaser.GameObjects.Container {
    const { scene } = this;
    const b = button(scene, x, y, w, h, t('menu.bag'), () => this.run.openBag(), {
      tone: 'gold',
      size: 21,
      icon: 'g_bag',
      iconScale: 0.72,
    });
    if (bagNews()) b.add(scene.add.circle(w / 2 - 6, -h / 2 + 6, 8, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    return b;
  }

  /** Duraklatma ekranının üst yarısı: altı güç ve etkileri. */
  powers(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T, cx: number, up: number): number {
    const { scene } = this;
    const w = this.run.world;
    const h = w.hunt!;
    ESS.forEach((id, i) => {
      const x = cx + ((i % 2) - 0.5) * 252;
      const y = 236 + up + Math.floor(i / 2) * 76;
      const look = ESS_LOOK[id];
      const g = put(scene.add.graphics());
      plate(g, x - 121, y - 34, 242, 68, 0x0b0f1e, look.color, { cut: 10, line: 1.6 });
      meter(g, x - 58, y + 20, 168, 5, h.ess[i] / essNeed(h.sl[i]), look.color);
      put(icon(scene, x - 90, y, look.icon, 0.78));
      put(text(scene, x - 58, y - 15, t(`ess.${id}`), 16.5, look.ink, { ox: 0, title: true, max: 118 }));
      put(
        text(scene, x - 58, y + 6, t(`ess.${id}.d`, { v: powerText(id, w) }), 12.5, CSS.ink, {
          ox: 0,
          max: 168,
        }),
      );
      put(text(scene, x + 110, y - 15, String(h.sl[i]), 21, '#ffffff', { ox: 1, title: true }));
    });
    return 446 + up;
  }
}
