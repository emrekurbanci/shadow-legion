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
import { save } from '../save';
import type { RunScene } from '../scenes/Run';
import type { World } from '../sim/World';
import { play } from '../audio';
import { button, icon, meter, onTap, plate, text, titled } from './kit';
import { isTouch } from './view';

const cx = VIEW.w / 2;
type G = Phaser.GameObjects.Graphics;
/** Küçük harita: yarıçapı (oyun birimi) ve gösterdiği uzaklık (dünya birimi) */
const MAP = { r: 42, far: 2500 } as const;
const CHIP = { w: 86, y: 104 } as const;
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
  private readonly chips: { ic: Phaser.GameObjects.Image; n: Phaser.GameObjects.BitmapText; k: number }[];
  private readonly g: G;
  private readonly map: G;
  private tick = 0;
  private last = '';
  private lastGoal = '';
  /** İlk zincire dek düğme çağırır */
  private taught: boolean;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly run: RunScene,
    private top: number,
  ) {
    this.taught = save.stat.eaten > 0;
    this.g = scene.add.graphics();
    this.map = scene.add.graphics();
    this.place$ = text(scene, cx, top + 73, '', 18, CSS.ink, { title: true, stroke: 6 });
    this.goal$ = text(scene, cx, top + 141, '', 15.5, CSS.gold, { stroke: 5 });
    this.chips = ESS.map((id, i) => {
      const x = this.x(i);
      const im = icon(scene, x - 24, top + CHIP.y + 1, ESS_LOOK[id].icon, 0.42);
      const n = scene.add.bitmapText(x - 9, top + CHIP.y - 2, FONT, '0', 18).setOrigin(0, 0.5);
      return { ic: im, n, k: 0 };
    });
    this.tops.push(this.place$, this.goal$, ...this.chips.flatMap((c) => [c.ic, c.n]));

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
    return cx + (i - 2.5) * CHIP.w;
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
    for (const [i, q] of this.chips.entries()) {
      q.ic.setVisible(!boss);
      q.n.setVisible(!boss);
      if (q.k > 0) {
        q.k = Math.max(0, q.k - dt * 1.6);
        q.ic.setScale(SCALE[ESS_LOOK[ESS[i]].icon] * 0.42 * (1 + 0.75 * q.k));
        q.n.setTint(q.k > 0.05 ? ESS_LOOK[ESS[i]].color : 0xffffff);
      }
    }
    this.goal$.setVisible(!boss);
    if ((this.tick -= dt) > 0) return;
    this.tick = 0.09;
    this.g.clear();
    if (!boss)
      for (const [i, q] of this.chips.entries()) {
        const x = this.x(i);
        const y = top + CHIP.y;
        const { color } = ESS_LOOK[ESS[i]];
        this.g.fillStyle(q.k > 0 ? color : 0x070a16, q.k > 0 ? 0.35 : 0.62).fillRect(x - 40, y - 14, 80, 30);
        this.g.fillStyle(0x1b2140, 1).fillRect(x - 40, y + 13, 80, 3.5);
        this.g
          .fillStyle(color, 1)
          .fillRect(x - 40, y + 13, 80 * Math.min(1, h.ess[i] / essNeed(h.sl[i])), 3.5);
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
      this.place$.setScale(Math.min(1, 270 / this.place$.width));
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
    this.chart(w);
  }

  /** Küçük harita: kamp, mühürler, in, yakındaki pınar ve sandıklar. */
  private chart(w: World): void {
    const g = this.map.clear();
    const land = w.land!;
    const [x0, y0] = [VIEW.w - 14 - MAP.r, this.top + 180];
    const R = MAP.r;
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
    put(text(scene, cx, 150, t('hunt.lands'), 38, CSS.cyan, { title: true, stroke: 7, max: 480 }));
    const g = put(scene.add.graphics());
    plate(g, cx - 246, 196, 492, 420, 0x0a0e1e, 0x39cdf0, { cut: 16, line: 2.5, alpha: 0.96 });
    const pic = put(scene.add.image(cx, 306, '__DEFAULT').setVisible(false));
    const shade = put(scene.add.rectangle(cx, 306, 468, 172, 0x04050b, 0.7));
    const name = put(text(scene, cx, 436, '', 29, '#ffffff', { title: true, stroke: 6 }));
    const lv = put(text(scene, cx, 472, '', 18, CSS.gold, { stroke: 5 }));
    const info = put(text(scene, cx + 46, 540, '', 17, CSS.ink, { stroke: 4, ox: 0.5, wrap: 330 }));
    let face: Phaser.GameObjects.Image | null = null;
    const go = put(
      button(
        scene,
        cx,
        676,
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
        if (pic.visible) pic.setTexture(key).setDisplaySize(468, 172);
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
      face = portrait(scene, boss, 84).setPosition(cx - 176, 546);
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
    const left = put(button(scene, cx - 218, 306, 54, 70, '‹', () => step(-1), { size: 36 }));
    const right = put(button(scene, cx + 218, 306, 54, 70, '›', () => step(1), { size: 36 }));
    put(button(scene, cx, 764, 220, 54, t('set.back'), () => run.closeLands(), { tone: 'dim', size: 20 }));
    show();
  }

  /** Çadır: altınla güç. */
  shop(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const { scene, run } = this;
    const w = run.world;
    put(text(scene, cx, 118, t('hunt.shop'), 36, CSS.gold, { title: true, stroke: 7, max: 480 }));
    const purse = put(text(scene, cx + 14, 164, '', 24, CSS.gold, { title: true, stroke: 5 }));
    const coin = put(icon(scene, cx, 164, 'gem_3', 1.4));
    const cells = ESS.map((id, i) => {
      const x = cx + ((i % 2) - 0.5) * 252;
      const y = 270 + Math.floor(i / 2) * 136;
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
    put(button(scene, cx, 700, 300, 66, t('pause.resume'), () => run.closeLands(), { size: 25 }));
  }

  /** Duraklatma ekranının üst yarısı: altı güç ve etkileri. */
  powers(put: <T extends Phaser.GameObjects.GameObject>(o: T) => T): number {
    const { scene } = this;
    const w = this.run.world;
    const h = w.hunt!;
    ESS.forEach((id, i) => {
      const x = cx + ((i % 2) - 0.5) * 252;
      const y = 236 + Math.floor(i / 2) * 76;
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
    return 446;
  }
}
