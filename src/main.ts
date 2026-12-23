import Phaser from 'phaser';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import { PALETTE, VIEW } from './config';
import { initLang } from './i18n';
import { initNative } from './native';
import { BootScene } from './scenes/Boot';
import { HudScene } from './scenes/Hud';
import { MenuScene } from './scenes/Menu';
import { MetaScene } from './scenes/Meta';
import { PreloadScene } from './scenes/Preload';
import { ResultsScene } from './scenes/Results';
import { RunScene } from './scenes/Run';

initLang();

const game = new Phaser.Game({
  type: Phaser.AUTO, // WebGL; desteklenmezse Canvas'a düşer
  parent: 'game',
  width: VIEW.w,
  height: VIEW.h,
  backgroundColor: PALETTE.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  // antialiasGL (MSAA) kapalı: 2B sprite'larda kazancı yok, mobil GPU'da maliyeti var
  render: { antialias: true, antialiasGL: false, powerPreference: 'high-performance' },
  input: { activePointers: 3 },
  fps: { target: 60, smoothStep: true },
  scene: [BootScene, PreloadScene, MenuScene, MetaScene, RunScene, HudScene, ResultsScene],
});

initNative(game);

export default game;
