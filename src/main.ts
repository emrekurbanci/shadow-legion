import { openPortal } from './portal';

// Kayıt oyunun ilk sahnesinde okunur: önce portala (varsa) bağlanılır, sonra oyun iner
void openPortal('sl').then(() => import('./game'));
