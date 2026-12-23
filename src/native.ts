import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type Phaser from 'phaser';

/** Capacitor (Android) altında mıyız? Web'de (GitHub Pages) false. */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

const SAVE_KEY = 'sl_save';

/** Android'de kayıt ayrıca Preferences'ta durur: WebView verisi temizlense de ilerleme kaybolmaz. */
export async function readNativeSave(): Promise<string | null> {
  if (!isNative()) return null;
  try {
    return (await Preferences.get({ key: SAVE_KEY })).value;
  } catch {
    return null;
  }
}

export function writeNativeSave(txt: string): void {
  if (isNative()) void Preferences.set({ key: SAVE_KEY, value: txt }).catch(() => undefined);
}

/**
 * Yalnızca native'de: Android geri tuşu, uygulama arka plana geçme/dönme olaylarını oyuna bağlar.
 * - Run sahnesinde geri tuşu duraklatma menüsünü açar/kapatır.
 * - Sonuç ekranında menüye döner; menüde uygulamadan çıkar.
 */
export function initNative(game: Phaser.Game): void {
  if (!isNative()) return;
  void App.addListener('backButton', () => {
    if (game.scene.isActive('Run')) {
      game.events.emit('back-button');
      return;
    }
    if (game.scene.isActive('Menu')) {
      void App.exitApp();
      return;
    }
    const active = game.scene.getScenes(true)[0];
    active?.scene.start('Menu');
  });
  void App.addListener('pause', () => game.events.emit('app-pause'));
  void App.addListener('resume', () => game.events.emit('app-resume'));
}
