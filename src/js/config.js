/**
 * Stima - Configurazione Globale
 * ⚠️ MODIFICA QUESTO FILE per collegare il tuo sistema di pagamento.
 */

export const APP_CONFIG = {
  // ═══════════════════════════════════════════════════════════════
  // MODELLO FREEMIUM
  // freeMode: true  → tutto gratis (fase di test)
  // freeMode: false → piano Free con limiti + piano Pro
  // ═══════════════════════════════════════════════════════════════
  freeMode: false,

  // Link di checkout per l'abbonamento Pro.
  checkoutUrl: '',

  // URL pubblico del sito: usato per i link condivisibili (accettazione,
  // prenotazioni). Nell'app nativa location.origin è il WebView locale,
  // quindi serve sempre questo indirizzo.
  publicBaseUrl: 'https://stima-xi.vercel.app',

  // Promo di lancio: 4 mesi di Pro gratis ai primi N utenti
  promo: {
    enabled: true,
    maxUsers: 100,
    proMonths: 4,
  },

  // Giorni di prova Pro per chi non entra nella promo
  trialDays: 14,

  // Limiti del piano gratuito (quando non si è Pro)
  freeLimits: {
    clients: 3,          // max clienti in rubrica
    quotesPerMonth: 3,   // max preventivi al mese
  },

  // ═══════════════════════════════════════════════════════════════
  // BACKEND SUPABASE (facoltativo)
  // Lascia vuoto per usare l'app in modalità locale (localStorage).
  // Dopo aver creato il progetto su https://supabase.com, incolla qui
  // il Project URL e la "anon public key" per attivare login e cloud.
  // La service_role key NON va mai messa qui: sta solo nelle Edge Functions.
  // ═══════════════════════════════════════════════════════════════
  supabase: {
    // Backend cloud ATTIVO: login e sincronizzazione su più dispositivi.
    // Project URL + publishable key del nuovo progetto Supabase.
    url: 'https://kutigdgtdyqzoofirnav.supabase.co',
    anonKey: 'sb_publishable_9E28lb11-_Wo4ZmB2YNvTQ_OUaXT2Vh',
  },
};

/**
 * Funzione globale di escape HTML/XSS.
 * Usala per ogni dato utente inserito in innerHTML o in attributi HTML.
 */
export function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Espone anche come globali (per retro-compatibilità con gli handler inline)
window.escapeHtml = escapeHtml;
window.APP_CONFIG = APP_CONFIG;
