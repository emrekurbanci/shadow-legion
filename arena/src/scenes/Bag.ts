import Phaser from 'phaser';
import { Rng } from '../../../src/systems/Rng';
import { play } from '../audio';
import { CSS, VIEW } from '../config';
import {
  BAG_MAX,
  better,
  chestCost,
  fuse,
  fuseAll,
  mates,
  nextFuse,
  openChest,
  order,
  RARE,
  scoreOf,
  SELL,
  SLOT_MAX,
  slotCost,
  slotOf,
  SLOTS,
  stash,
  strip,
  SURE,
  TOP,
  wear,
  type Item,
} from '../gear';
import { t } from '../i18n';
import { turnDay } from '../meta/daily';
import { canReward, reward } from '../portal';
import { persist, save } from '../save';
import { suitNews } from '../suits';
import { backdrop, type Backdrop } from '../ui/backdrop';
import { gearSheet, gearTile, reveal } from '../ui/Gear';
import { backButton, button, icon, onTap, plate, text, videoButton } from '../ui/kit';
import { armOf } from '../hero3d/arms';
import { Stand } from '../ui/Night';
import { safeTop, uiCamera, view } from '../ui/view';
import { purse } from './Menu';
import type { RunScene } from './Run';

const COLS = 5;
/** Yerleşim: dikte üstte kuşam, altta çanta; yatayda yan yana. Uzun ekranda çantaya sıra eklenir. */
interface Plan {
  title: number;
  /** Kuşam levhası ve şövalyenin bastığı yer */
  hero: { x: number; y: number; w: number; h: number; foot: number; upm: number };
  /** Yuvaların yeri (levhanın üst kenarından) */
  slot: { dx: number; y: readonly [number, number]; size: number };
  acts: { x: number; y: number; w: number; h: number };
  grid: { x: number; y: number; size: number; gap: number; rows: number };
}
function plan(): Plan {
  const { cx, wide } = VIEW;
  const rows = (y: number, step: number, foot: number): number =>
    Math.max(3, Math.floor((view.bottom - foot - y) / step));
  if (wide)
    return {
      title: 40,
      hero: { x: cx - 246, y: 78, w: 440, h: 444, foot: 398, upm: 196 },
      slot: { dx: 156, y: [74, 240], size: 108 },
      acts: { x: cx + 232, y: 108, w: 470, h: 56 },
      grid: { x: cx + 232, y: 150, size: 88, gap: 7, rows: rows(150, 95, 44) },
    };
  const top = safeTop();
  return {
    title: top + 38,
    hero: { x: cx, y: top + 70, w: 504, h: 322, foot: 280, upm: 144 },
    slot: { dx: 188, y: [66, 216], size: 104 },
    acts: { x: cx, y: top + 430, w: 504, h: 60 },
    grid: { x: cx, y: top + 474, size: 94, gap: 8, rows: rows(top + 474, 102, 134) },
  };
}

/** Çanta: kuşanılanlar, yuva güçlendirme, birleştirme, sandık. Dövüşün üstünde de açılır (Açık Dünya). */
export class BagScene extends Phaser.Scene {
  private bg: Backdrop | null = null;
  private hero!: Stand;
  private run: RunScene | null = null;
  private page = 0;
  private readonly rng = new Rng();
  private parts: Phaser.GameObjects.GameObject[] = [];
  private pop: Phaser.GameObjects.GameObject[] = [];
  private open: Item | null = null;
  private busy = false;

  constructor() {
    super('Bag');
  }

  init(d: { run?: RunScene }): void {
    this.run = d.run ?? null;
  }

  create(): void {
    this.parts = [];
    this.pop = [];
    this.open = null;
    this.busy = false;
    this.page = 0;
    turnDay(save);
    if (this.run) {
      uiCamera(this);
      this.add.rectangle(VIEW.cx, VIEW.cy, 2400, 1240, 0x060812, 0.97).setInteractive();
      this.bg = null;
    } else this.bg = backdrop(this, 0.74);
    // Şövalye levhanın önünde, karoların arkasında durur
    const { hero: H } = plan();
    this.hero = new Stand(this, H.x, H.y + H.foot, H.upm, 1, 0.3);
    this.hero.soft();
    this.refresh();
    this.input.keyboard?.on('keydown-ESC', () => (this.open ? this.close() : this.leave()));
    // Bakılan eşyalar artık yeni değil
    this.events.once('shutdown', () => {
      for (const it of save.gear.list) delete it.n;
      persist();
    });
  }

  private leave(): void {
    if (this.busy) return;
    if (!this.run) {
      this.scene.start('Menu');
      return;
    }
    const { run } = this;
    this.scene.stop();
    run.refitted();
  }

  /** Her değişiklikten sonra ekran baştan çizilir. */
  private refresh(): void {
    this.tweens.killTweensOf(this.parts);
    for (const o of this.parts) o.destroy();
    const from = this.children.length;
    const { cx, wide } = VIEW;
    this.hero.wield(armOf(save.gear.worn[0]));
    purse(this);
    text(this, wide ? cx : 24, plan().title, t('menu.bag'), 34, CSS.gold, {
      title: true,
      stroke: 7,
      ox: wide ? 0.5 : 0,
      max: 300,
    });
    this.suit();
    this.acts();
    this.grid();
    backButton(this, t('set.back'), view.bottom - 48, () => this.leave(), { w: 240, h: 56, size: 21 });
    this.parts = this.children.list.slice(from);
    for (const o of this.parts as Phaser.GameObjects.Image[]) if (o.depth === 0) o.setDepth(2);
  }

  // ---------- kuşam ----------
  private suit(): void {
    const { hero: H, slot: S } = plan();
    const b = save.gear;
    const g = this.add.graphics().setDepth(0.5);
    plate(g, H.x - H.w / 2, H.y, H.w, H.h, 0x0a0e1e, 0x3a4470, { cut: 16, alpha: 0.9 });
    const best = Math.max(-1, ...b.worn.map((it) => it?.r ?? -1));
    icon(this, H.x, H.y + H.foot - 130, 'light', H.h / 215)
      .setTint(best < 0 ? 0x2a6aa0 : RARE[best].color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.5)
      .setDepth(0.6);
    icon(this, H.x, H.y + H.foot, 'shade', 2.6).setDepth(0.7);
    const total = b.worn.reduce((a, it, s) => a + (it ? scoreOf(it, b.lv[s]) : 0), 0);
    text(this, H.x, H.y + H.h - 24, `${t('bag.power')}  ${total}`, 22, CSS.gold, {
      title: true,
      stroke: 6,
      max: 200,
    });
    if (!this.run) this.closet();
    SLOTS.forEach((id, s) => {
      const x = H.x + (s % 2 ? S.dx : -S.dx);
      const y = H.y + S.y[s < 2 ? 0 : 1];
      const it = b.worn[s];
      const c = gearTile(this, x, y, S.size, it, { slot: s, lv: b.lv[s] });
      if (it) {
        c.setInteractive({ useHandCursor: true });
        onTap(c, () => this.look(it), { press: 0.95 });
      } else
        text(this, x, y + S.size / 2 - 14, t(`slot.${id}`), 14, CSS.dim, { max: S.size - 12, stroke: 4 });
      this.lift(x, y + S.size / 2 + 21, S.size, s);
    });
  }
  /** Kıyafet odası: yanındaki düğmeden ya da şövalyeye dokununca */
  private closet(): void {
    const { hero: H, slot: S } = plan();
    const room = (): void => void this.scene.start('Wardrobe', { back: 'Bag' });
    const x = H.x + S.dx - S.size / 2 - 32;
    const b = button(this, x, H.y + 36, 48, 48, '', room, { tone: 'gold', icon: 'g_cape', iconScale: 0.56 });
    if (suitNews(save)) b.add(this.add.circle(20, -20, 7, 0xff3d4e).setStrokeStyle(2, 0xffffff));
    const z = this.add.zone(H.x, H.y + H.foot * 0.55, 110, H.foot * 0.85).setInteractive();
    z.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.busy && !this.open && p.getDistance() < 20 * view.k) room();
    });
  }
  /** Yuvayı altınla güçlendirme düğmesi */
  private lift(x: number, y: number, w: number, s: number): void {
    const b = save.gear;
    if (!b.worn[s]) return;
    const lv = b.lv[s];
    if (lv >= SLOT_MAX) {
      text(this, x, y, t('forge.max'), 15, '#8df0ae', { title: true });
      return;
    }
    const cost = slotCost(lv);
    const ok = save.gold >= cost;
    const g = this.add.graphics();
    plate(g, -w / 2, -16, w, 32, ok ? 0x33230f : 0x12162a, ok ? 0xe9b64f : 0x343d66, { cut: 7 });
    const tx = text(this, 13, 0, String(cost), 16, ok ? CSS.gold : '#6f789c', { title: true, max: w - 48 });
    const c = this.add.container(x, y, [
      g,
      text(this, -w / 2 + 14, 0, '▲', 13, ok ? '#8df0ae' : '#6f789c'),
      tx,
      icon(this, 13 - tx.displayWidth / 2 - 9, 0, 'gem_3', 0.8).setAlpha(ok ? 1 : 0.4),
    ]);
    c.setSize(w + 6, 40).setInteractive({ useHandCursor: true });
    onTap(c, () => {
      if (!ok) {
        play('block');
        this.tweens.add({ targets: c, x: x + 6, duration: 45, yoyo: true, repeat: 2 });
        return;
      }
      save.gold -= cost;
      b.lv[s]++;
      persist();
      play('buy');
      this.refresh();
      this.spark(x, y - 70);
    });
  }
  private spark(x: number, y: number): void {
    const f = icon(this, x, y, 'light', 0.5).setTint(0xffd45e).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: f,
      scale: f.scale * 2.4,
      alpha: 0,
      duration: 380,
      onComplete: () => f.destroy(),
    });
  }

  // ---------- birleştirme ve sandık ----------
  private acts(): void {
    const { acts: A } = plan();
    const b = save.gear;
    const can = nextFuse(b) !== null;
    const ad = canReward();
    const n = ad ? 3 : 2;
    const w = (A.w - (n - 1) * 10) / n;
    const at = (i: number): number => A.x - A.w / 2 + w / 2 + i * (w + 10);
    const go = button(this, at(0), A.y, w, A.h, t(ad ? 'bag.fuse' : 'bag.fuseAll'), () => this.fuseAll(), {
      tone: can ? 'cyan' : 'dim',
      size: 18,
      icon: 'g_fuse',
      iconScale: 0.62,
    });
    if (can) this.tweens.add({ targets: go, scale: 1.03, duration: 480, yoyo: true, repeat: -1 });
    else go.setAlpha(0.6);
    const cost = chestCost(save.day.chests);
    const rich = save.gold >= cost;
    const box = button(this, at(1), A.y, w, A.h, '', () => this.chest(cost), { tone: rich ? 'gold' : 'dim' });
    const name = text(this, 22, -A.h * 0.17, t('bag.chest'), 17, rich ? '#ffe6a8' : '#8b94b8', {
      title: true,
      max: w - 74,
    });
    const price = text(this, 32, A.h * 0.2, String(cost), 16, rich ? CSS.gold : '#6f789c', { max: w - 90 });
    box.add([
      icon(this, -w / 2 + 34, -1, 'gem_4', 0.86).setAlpha(rich ? 1 : 0.5),
      name,
      price,
      icon(this, 32 - price.displayWidth / 2 - 10, A.h * 0.2, 'gem_3', 0.85).setAlpha(rich ? 1 : 0.5),
    ]);
    if (ad) videoButton(this, at(2), A.y, w, A.h, t('bag.free'), () => this.free(), 16);
  }
  private fuseAll(): void {
    if (this.busy) return;
    const b = save.gear;
    const out = fuseAll(b, this.rng);
    if (!out.length) {
      play('block');
      return;
    }
    persist();
    this.show('fuse', out.sort(order));
  }
  private chest(cost: number): void {
    if (this.busy) return;
    if (save.gold < cost || save.gear.list.length >= BAG_MAX) {
      play('block');
      return;
    }
    save.gold -= cost;
    save.day.chests++;
    this.give();
  }
  private free(): void {
    if (this.busy) return;
    this.busy = true;
    void reward().then((ok) => {
      this.busy = false;
      if (!this.scene.isActive()) return;
      if (ok) this.give(1);
      else this.refresh();
    });
  }
  private give(least = 0): void {
    const it = openChest(save.gear, this.rng, least);
    stash(save.gear, it);
    persist();
    this.show('chest', [it]);
  }
  private show(how: 'chest' | 'fuse', items: Item[]): void {
    this.busy = true;
    this.refresh();
    reveal(this, how, items, save.gear.lv, () => {
      this.busy = false;
      this.refresh();
    });
  }

  // ---------- çanta ----------
  private grid(): void {
    const { grid: G } = plan();
    const b = save.gear;
    const list = [...b.list].sort(order);
    const per = G.rows * COLS;
    const pages = Math.max(1, Math.ceil(list.length / per));
    this.page = Math.max(0, Math.min(pages - 1, this.page));
    const step = G.size + G.gap;
    const left = G.x - ((COLS - 1) / 2) * step;
    const g = this.add.graphics();
    for (let i = 0; i < per; i++) {
      const x = left + (i % COLS) * step;
      const y = G.y + G.size / 2 + Math.floor(i / COLS) * step;
      const it = list[this.page * per + i];
      if (!it) {
        plate(g, x - G.size / 2, y - G.size / 2, G.size, G.size, 0x090c19, 0x1d2544, { cut: 11, alpha: 0.8 });
        continue;
      }
      const c = gearTile(this, x, y, G.size, it, { dot: it.n });
      // Kuşanılandan güçlüyse yeşil ok
      if (better(b, it))
        c.add(text(this, -G.size / 2 + 13, -G.size / 2 + 13, '▲', 16, '#8df0ae', { stroke: 4 }));
      c.setInteractive({ useHandCursor: true });
      onTap(c, () => this.look(it), { press: 0.94 });
    }
    const y = G.y + G.rows * step + 20;
    const note = list.length
      ? nextFuse(b)
        ? t('bag.rule')
        : t('bag.sure', { n: SURE - b.since })
      : t('bag.empty');
    text(this, G.x, y, note, 14, CSS.dim, { stroke: 4, max: pages > 1 ? 330 : 480 });
    if (pages < 2) return;
    const go = (d: number): void => {
      this.page = (this.page + d + pages) % pages;
      this.refresh();
    };
    const dx = (COLS * step - G.gap) / 2 - 34;
    button(this, G.x - dx, y, 68, 40, '‹', () => go(-1), { size: 24 });
    button(this, G.x + dx, y, 68, 40, '›', () => go(1), { size: 24 });
  }

  // ---------- eşyanın penceresi ----------
  private close(): void {
    this.tweens.killTweensOf(this.pop);
    for (const o of this.pop) o.destroy();
    this.pop = [];
    this.open = null;
  }
  private look(it: Item): void {
    if (this.busy) return;
    this.close();
    this.open = it;
    const b = save.gear;
    const s = slotOf(it);
    const worn = b.worn[s] === it;
    const { cx, cy } = VIEW;
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.pop.push(o);
      (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(6);
      return o;
    };
    const shade = put(this.add.rectangle(cx, cy, 2400, 1240, 0x04050b, 0.72).setInteractive());
    shade.on('pointerup', () => this.close());
    const [W, pad] = [468, 22];
    const back = put(this.add.graphics());
    const from = this.children.length;
    const h = gearSheet(this, put, 0, 0, W - pad * 2, it, b.lv[s], b.worn[s]);
    const pair = mates(b, it);
    const H = h + pad * 2 + 74 + (it.r < TOP ? 74 : 0);
    const top = cy - H / 2;
    const left = cx - W / 2;
    for (const o of this.children.list.slice(from) as Phaser.GameObjects.Image[])
      o.setPosition(o.x + left + pad, o.y + top + pad);
    plate(back, left, top, W, H, 0x0b0f20, RARE[it.r].color, { cut: 18, line: 3, alpha: 0.99 });
    // Levhanın üstüne dokunmak pencereyi kapatmaz
    back.setInteractive(new Phaser.Geom.Rectangle(left, top, W, H), Phaser.Geom.Rectangle.Contains);

    const change = (f: () => void, snd: Parameters<typeof play>[0]): void => {
      f();
      persist();
      play(snd);
      this.close();
      this.refresh();
    };
    let y = top + pad + h + 44;
    if (it.r < TOP) {
      // Birleştirme: kalan eşya ve harcanacak iki eşi
      const g = put(this.add.graphics());
      plate(g, left + pad, y - 32, W - pad * 2, 64, 0x0a1220, 0x2c3a66, { cut: 10 });
      [it, pair[0], pair[1]].forEach((q, i) => {
        put(gearTile(this, left + pad + 38 + i * 58, y, 50, q ?? null, { slot: s }));
        if (i < 2) put(text(this, left + pad + 67 + i * 58, y, '+', 15, CSS.dim));
      });
      const can = pair.length >= 2;
      const go = put(
        button(
          this,
          left + W - pad - 112,
          y,
          204,
          48,
          can ? t('bag.fuse') : `${t('bag.fuse')} ${1 + pair.length}/3`,
          () => {
            if (!fuse(b, it, this.rng)) {
              play('block');
              return;
            }
            persist();
            this.close();
            this.show('fuse', [it]);
          },
          { size: 18, tone: can ? 'cyan' : 'dim' },
        ),
      );
      if (can) this.tweens.add({ targets: go, scale: 1.03, duration: 460, yoyo: true, repeat: -1 });
      y += 74;
    }
    if (worn) {
      put(
        button(this, cx, y, W - pad * 2, 54, t('bag.strip'), () => change(() => strip(b, s), 'click'), {
          tone: 'dim',
          size: 20,
        }),
      );
      return;
    }
    const w2 = (W - pad * 2 - 10) / 2;
    put(
      button(this, left + pad + w2 / 2, y, w2, 54, t('souls.wear'), () => change(() => wear(b, it), 'goal'), {
        size: 21,
      }),
    );
    put(
      button(
        this,
        left + W - pad - w2 / 2,
        y,
        w2,
        54,
        `${t('bag.sell')}  +${SELL[it.r]}`,
        () =>
          change(() => {
            b.list = b.list.filter((q) => q !== it);
            save.gold += SELL[it.r];
          }, 'coin'),
        { tone: 'dim', size: 19 },
      ),
    );
  }

  update(time: number, ms: number): void {
    this.bg?.update(time / 1000);
    this.hero.update(Math.min(ms, 60) / 1000);
  }
}

/** Çantada yapılacak bir şey var mı (menüdeki nokta) */
export const bagNews = (): boolean => save.gear.list.some((it) => it.n) || nextFuse(save.gear) !== null;
