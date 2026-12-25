import { openPortal } from './portal';

// Kayıt oyunun ilk modülüyle okunur: önce portala (varsa) bağlanılır, sonra oyun iner
void openPortal('sfa').then(() => import('./game'));
