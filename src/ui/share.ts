import { challengeUrl } from '../board';
import { t } from '../i18n';
import { tele } from '../telemetry';

/** "Meydan oku": telefonun paylaşma menüsünü açar; yoksa linki panoya kopyalar. */
export async function shareChallenge(floor: number): Promise<'shared' | 'copied' | 'no'> {
  const text = t('share.text', { n: floor });
  const url = challengeUrl(floor);
  tele.challenge();
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text, url });
      return 'shared';
    } catch (e) {
      // Oyuncu vazgeçtiyse panoya da dokunma
      if ((e as Error).name === 'AbortError') return 'no';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'no';
  }
}
