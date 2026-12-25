/** Geliştirme linkleri: ?bot=1 (kendi oynar) ?seed=N ?t=SN (o saniyeden başla) ?lang=tr ?debug=1 ?power=0..1 (kalıcı güç) ?mode=boss|fury ?arena=garden|sky|dawn ?boss=golem (ilk boss) ?menu=1 (ilk açılışta da menü) */
const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
const num = (k: string): number => Number(q.get(k)) || 0;
export const params = {
  bot: q.get('bot') === '1',
  debug: q.get('debug') === '1',
  seed: q.has('seed') ? num('seed') : undefined,
  t: num('t'),
  lang: q.get('lang') ?? '',
  power: q.has('power') ? num('power') : -1,
  k: num('k'),
  mode: q.get('mode') ?? '',
  arena: q.get('arena') ?? '',
  boss: q.get('boss') ?? '',
  menu: q.get('menu') === '1',
  /** Denemek için gölge yoldaş: `?ally=king` ya da seviyesiyle `?ally=king3` (kayda yazılmaz) */
  ally: q.get('ally') ?? '',
  /** Denemek için kuşam: `?gear=3` dört yuvada o nadirlik (kayda yazılmaz) */
  gear: q.has('gear') ? num('gear') : -1,
  /** `gear` ile birlikte hangi silah: `?gear=2&arm=reap` */
  arm: q.get('arm') ?? '',
};
