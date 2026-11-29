/**
 * Stima - Gestione del tasto "Indietro" di Android (Capacitor)
 *
 * Comportamento (dal più prioritario):
 *  1. Se c'è un popup/overlay aperto → lo chiude
 *  2. Se c'è una sezione precedente → ci torna
 *  3. Altrimenti esce dall'app
 *
 * Nel browser (web) non fa nulla: usa la cronologia del browser.
 */
import { App as CapApp } from '@capacitor/app';
import { App } from './app.js';

export function initBackButton() {
  const isNative = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  if (!isNative) return;

  CapApp.addListener('backButton', () => {
    // 1) Chiudi il popup aperto (menu, suggerimenti, modali generici)
    if (App.closeTopOverlay && App.closeTopOverlay()) return;
    // 2) Torna alla sezione precedente
    if (App.goBackTab && App.goBackTab()) return;
    // 3) Esci dall'app
    CapApp.exitApp();
  });
}
