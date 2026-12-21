import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type Phaser from 'phaser';

/** Capacitor (Android) altında mıyız? Web'de (GitHub Pages) false. */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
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
