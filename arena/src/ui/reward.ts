import { t } from '../i18n';
import type { Goal } from '../meta/goals';

/** Ödülün atlas karesi ve büyüklüğü */
export function rewardIcon(q: Goal): [frame: string, k: number] {
  const r = q.give;
  if (r.card) return [`ic_${r.card}`, 1];
  if (r.mode) return [r.mode === 'boss' ? 'ic_boss' : 'ic_clock', 1];
  if (r.arena) return ['ic_gate', 1];
  if (r.slot) return ['ic_soul', 1];
  return ['gem_3', 2.4];
}
export function rewardName(q: Goal): string {
  const r = q.give;
  if (r.card) return t(`card.${r.card}.name`);
  if (r.mode) return t(`mode.${r.mode}`);
  if (r.arena) return t(`arena.${r.arena}`);
  if (r.slot) return t('goal.slot');
  return t('goal.coins', { n: r.gold ?? 0 });
}
