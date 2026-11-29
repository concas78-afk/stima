/**
 * Stima - Servizio di riconoscimento vocale
 * Usa il plugin NATIVO nell'app Android (@capacitor-community/speech-recognition)
 * e la Web Speech API nel browser.
 */
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

export const Speech = {
  isNative() {
    return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  },

  // Riconoscimento disponibile? (chiede i permessi al primo uso)
  async available() {
    if (this.isNative()) {
      try {
        const perm = await SpeechRecognition.requestPermissions();
        if (perm.speechRecognition !== 'granted') return false;
        const { available } = await SpeechRecognition.available();
        return !!available;
      } catch (e) {
        return false;
      }
    }
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  },

  // Ascolta e restituisce il testo riconosciuto (una singola frase)
  async listen() {
    if (this.isNative()) {
      const perm = await SpeechRecognition.requestPermissions();
      if (perm.speechRecognition !== 'granted') {
        throw new Error('Permesso microfono negato. Attivalo nelle impostazioni del telefono.');
      }
      const res = await SpeechRecognition.start({
        language: 'it-IT',
        maxResults: 1,
        prompt: 'Parla ora…',
        popup: true,
        partialResults: false
      });
      return (res && res.matches && res.matches[0]) || '';
    }

    // Browser: Web Speech API
    return new Promise((resolve, reject) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) {
        reject(new Error('Riconoscimento vocale non supportato su questo browser (usa Chrome/Edge).'));
        return;
      }
      const rec = new SR();
      rec.lang = 'it-IT';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => resolve(e.results[0][0].transcript);
      rec.onerror = (e) => reject(new Error(e.error === 'not-allowed' ? 'Permesso microfono negato' : 'Errore nel riconoscimento vocale'));
      rec.start();
    });
  }
};
