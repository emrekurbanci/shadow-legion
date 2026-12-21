/** URL parametreleri: ?bot=1 ?debug=1 ?devads=1 ?seed=N ?lang=tr|en ?autostart=1 */
export interface Params {
  bot: boolean;
  debug: boolean;
  devads: boolean;
  autostart: boolean;
  seed: number | undefined;
}

export function parseParams(search: string): Params {
  const q = new URLSearchParams(search);
  const flag = (k: string): boolean => q.get(k) === '1' || q.get(k) === 'true';
  const seedRaw = q.get('seed');
  const seed = seedRaw !== null && /^\d+$/.test(seedRaw) ? Number(seedRaw) : undefined;
  const bot = flag('bot');
  return { bot, debug: flag('debug'), devads: flag('devads'), autostart: flag('autostart') || bot, seed };
}

export const params: Params = parseParams(typeof location !== 'undefined' ? location.search : '');
