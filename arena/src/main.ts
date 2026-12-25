import { openPortal } from './portal';

// Kayıt oyunun ilk modülüyle okunur: önce portala (varsa) bağlanılır, sonra oyun iner
void openPortal().then(() => import('./game'));
