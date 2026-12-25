import Phaser from 'phaser';
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/800.css';
import { initAudio, silence } from './audio';
import { pickLang, setLang } from './i18n';
import { params } from './params';
import { bindSound, portal } from './portal';
import { save } from './save';
import { ArmoryScene } from './scenes/Armory';
import { BagScene } from './scenes/Bag';
import { ForgeScene } from './scenes/Forge';
import { GoalsScene } from './scenes/Goals';
import { HudScene } from './scenes/Hud';
import { LoadScene } from './scenes/Load';
import { MenuScene } from './scenes/Menu';
import { ModesScene } from './scenes/Modes';
import { ResultsScene } from './scenes/Results';
import { RunScene } from './scenes/Run';
import { SettingsScene } from './scenes/Settings';
import { SoulsScene } from './scenes/Souls';
import { StoryScene } from './scenes/Story';
import { WardrobeScene } from './scenes/Wardrobe';
import { applySize, measure, view } from './ui/view';

setLang(pickLang(params.lang, save.lang, portal.lang || navigator.language || ''));
initAudio(save.sfx, save.music);
bindSound(silence);
measure();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: Math.round(view.w * view.k),
  height: Math.round(view.h * view.k),
  backgroundColor: 0x04050b,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  render: { antialias: true, antialiasGL: false, powerPreference: 'high-performance' },
  audio: { noAudio: true },
  input: { activePointers: 3 },
  fps: { target: 60, smoothStep: true },
  scene: [
    LoadScene,
    MenuScene,
    ModesScene,
    ForgeScene,
    SoulsScene,
    GoalsScene,
    SettingsScene,
    RunScene,
    HudScene,
    BagScene,
    WardrobeScene,
    ArmoryScene,
    ResultsScene,
    StoryScene,
  ],
});

addEventListener('resize', () => applySize(game));
if (params.debug) (window as unknown as { __GAME: Phaser.Game }).__GAME = game;
