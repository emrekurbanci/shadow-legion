import Phaser from 'phaser';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import { PALETTE, VIEW } from './config';
import { hush, initAudio } from './audio';
import { initLang } from './i18n';
import { initNative } from './native';
import { bindSound } from './portal';
import { BoardScene } from './scenes/Board';
import { BootScene } from './scenes/Boot';
import { HudScene } from './scenes/Hud';
import { MenuScene } from './scenes/Menu';
import { MetaScene } from './scenes/Meta';
import { PreloadScene } from './scenes/Preload';
import { ResultsScene } from './scenes/Results';
import { RunScene } from './scenes/Run';
import { SettingsScene } from './scenes/Settings';
import { screenWidth } from './ui/screen';

initLang();
initAudio();
bindSound(hush);

const game = new Phaser.Game({
  type: Phaser.AUTO, // WebGL; desteklenmezse Canvas'a düşer
  parent: 'game',
  width: screenWidth(window.innerWidth, window.innerHeight),
  height: VIEW.h,
  backgroundColor: PALETTE.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // antialiasGL (MSAA) kapalı: 2B sprite'larda kazancı yok, mobil GPU'da maliyeti var
  render: { antialias: true, antialiasGL: false, powerPreference: 'high-performance' },
  audio: { noAudio: true }, // sesi src/audio.ts üretir
  input: { activePointers: 3 },
  fps: { target: 60, smoothStep: true },
  scene: [
    BootScene,
    PreloadScene,
    MenuScene,
    MetaScene,
    BoardScene,
    SettingsScene,
    RunScene,
    HudScene,
    ResultsScene,
  ],
});

window.addEventListener('resize', () => {
  const w = screenWidth(window.innerWidth, window.innerHeight);
  if (w !== game.scale.gameSize.width) game.scale.setGameSize(w, VIEW.h);
});

initNative(game);

export default game;
