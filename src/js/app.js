/**
 * Stima - Controller Principale e Router SPA
 */

import { DB } from './db.js';
import { QuotesModule } from './quotes.js';
import { ClientsModule } from './clients.js';
import { CampaignsModule } from './campaigns.js';
import { SettingsModule } from './settings.js';
import { PricebookModule } from './pricebook.js';
import { AgendaModule } from './agenda.js';
import { APP_CONFIG, escapeHtml } from './config.js';
import { Auth } from './auth.js';
import { InvoicesModule } from './invoices.js';
import { TimeModule } from './time.js';

export const App = {
  currentTab: 'dashboard',
  _tabHistory: [],

  init() {
    this.initTheme();
    this.setupNavigation();
    this.switchTab('dashboard');
    Auth.init();

    // Promo di lancio: prova a ottenere i 4 mesi di Pro (primi 100)
    this.applyLaunchPromo();

    // Registra Service Worker se supportato (per PWA offline)
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
      // Quando un nuovo Service Worker prende il controllo, ricarica per applicare l'aggiornamento
      let _swReloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (_swReloaded) return;
        _swReloaded = true;
        window.location.reload();
      });
    }

    // Gate di consenso privacy (Privacy Policy + DPA) al primo accesso
    if (!localStorage.getItem('quickcraft_consent')) {
      this.showConsentModal();
    }

    // Guida interattiva al primo avvio (dopo aver accettato il consenso)
    if (this.hasConsented() && !localStorage.getItem('quickcraft_onboarding_done')) {
      this.showOnboarding();
    }

    // Mostra un avviso di benvenuto sulla prova gratuita (solo al primo avvio)
    if (!localStorage.getItem('quickcraft_welcome_shown')) {
      localStorage.setItem('quickcraft_welcome_shown', 'true');
      const days = DB.trialDaysLeft();
      if (days > 0) {
        setTimeout(() => {
          this.showToast(`🎁 Benvenuto! Hai ${Math.ceil(days / 30)} mesi di prova Pro gratuita.`, 'success');
        }, 800);
      }
    }
  },

  // ============ CONSENSO PRIVACY ============

  showConsentModal() {
    const modal = document.getElementById('consent-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const privacy = document.getElementById('consent-privacy');
    const dpa = document.getElementById('consent-dpa');
    const terms = document.getElementById('consent-terms');
    const btn = document.getElementById('consent-accept-btn');
    if (!privacy || !dpa || !terms || !btn) return;

    const updateBtn = () => {
      const ok = privacy.checked && dpa.checked && terms.checked;
      btn.disabled = !ok;
      btn.classList.toggle('opacity-50', !ok);
      btn.classList.toggle('cursor-not-allowed', !ok);
    };
    privacy.onchange = updateBtn;
    dpa.onchange = updateBtn;
    terms.onchange = updateBtn;
    updateBtn();

    if (window.lucide) lucide.createIcons();
  },

  acceptConsent() {
    localStorage.setItem('quickcraft_consent', 'true');
    const modal = document.getElementById('consent-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    this.showToast('Consensi registrati. Buon lavoro!', 'success');
    if (!localStorage.getItem('quickcraft_onboarding_done')) {
      this.showOnboarding();
    }
  },

  // Indica se l'utente ha accettato i consensi (privacy + DPA)
  hasConsented() {
    return localStorage.getItem('quickcraft_consent') === 'true';
  },

  // ============ GUIDA INTERATTIVA (ONBOARDING) ============

  _onboardingStep: 0,
  _onboardingSteps: [
    { icon: 'sparkles', title: 'Benvenuto in Stima!', text: 'Il modo più semplice per gestire clienti, preventivi e fatture. Ti mostro come iniziare in 4 passi.' },
    { icon: 'users', title: '1. Aggiungi i clienti', text: 'Vai su Clienti e aggiungi il tuo primo cliente. Puoi anche importarli da CSV, vCard o incollando un elenco.' },
    { icon: 'file-text', title: '2. Crea un preventivo', text: 'Vai su Preventivi → Nuovo Preventivo. Scegli il cliente, aggiungi le voci dal listino e invia il preventivo.' },
    { icon: 'message-circle', title: '3. Invialo al cliente', text: 'Dal preventivo puoi inviarlo su WhatsApp o via email in un clic, e farlo firmare direttamente sullo schermo.' },
    { icon: 'receipt', title: '4. Fattura e incassa', text: 'Quando il lavoro è eseguito, in Fatture generi la fattura, scarichi l\'XML per lo SDI e segni l\'incasso.' },
    { icon: 'rocket', title: 'Tutto pronto!', text: 'Inizia subito: configura la tua attività in Impostazioni e crea il tuo primo preventivo.' }
  ],

  showOnboarding() {
    this._onboardingStep = 0;
    this.renderOnboarding();
    const modal = document.getElementById('onboarding-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  },

  renderOnboarding() {
    const steps = this._onboardingSteps;
    const step = steps[this._onboardingStep];
    if (!step) return;
    const iconEl = document.getElementById('onboarding-icon');
    const titleEl = document.getElementById('onboarding-title');
    const textEl = document.getElementById('onboarding-text');
    const dotsEl = document.getElementById('onboarding-dots');
    const nextEl = document.getElementById('onboarding-next');
    if (iconEl) iconEl.innerHTML = `<i data-lucide="${step.icon}" class="w-8 h-8"></i>`;
    if (titleEl) titleEl.textContent = step.title;
    if (textEl) textEl.textContent = step.text;
    if (dotsEl) dotsEl.textContent = `${this._onboardingStep + 1} / ${steps.length}`;
    if (nextEl) nextEl.textContent = this._onboardingStep === steps.length - 1 ? 'Inizia 🚀' : 'Avanti';
    if (window.lucide) lucide.createIcons();
  },

  nextOnboarding() {
    if (this._onboardingStep >= this._onboardingSteps.length - 1) {
      this.closeOnboarding();
    } else {
      this._onboardingStep++;
      this.renderOnboarding();
    }
  },

  closeOnboarding() {
    localStorage.setItem('quickcraft_onboarding_done', 'true');
    const modal = document.getElementById('onboarding-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  // ============ MENU A COMPARSA (dal logo) ============
  openMenu() {
    const m = document.getElementById('app-menu');
    if (!m) return;
    m.classList.remove('hidden');
    m.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  closeMenu() {
    const m = document.getElementById('app-menu');
    if (!m) return;
    m.classList.add('hidden');
    m.classList.remove('flex');
  },

  menuGo(tab) {
    this.closeMenu();
    this.switchTab(tab);
  },

  // Tasto Indietro Android: chiude il popup in cima
  closeTopOverlay() {
    const overlays = Array.from(document.querySelectorAll('div.fixed.inset-0'))
      .filter(el => el.id !== 'consent-modal' && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none');
    if (!overlays.length) return false;
    const el = overlays[overlays.length - 1];
    el.classList.add('hidden');
    el.classList.remove('flex');
    return true;
  },

  // Tasto Indietro Android: torna alla sezione precedente
  goBackTab() {
    if (!this._tabHistory || !this._tabHistory.length) return false;
    const prev = this._tabHistory.pop();
    this.switchTab(prev, true);
    return true;
  },

  // ============ GUIDA CONTESTUALE (per sezione) ============
  _tips: {
    dashboard: { icon: 'layout-dashboard', title: 'Dashboard', text: 'Qui hai il riepilogo: incassi, preventivi e promemoria. Usa le "Azioni Rapide" per creare clienti e preventivi in un clic.' },
    quotes: { icon: 'file-text', title: 'Preventivi', text: 'Crea preventivi dal listino, inviali su WhatsApp o Email e fai firmare il cliente sullo schermo. Spunta "Eseguito" quando il lavoro è finito.' },
    invoices: { icon: 'receipt', title: 'Fatture', text: 'Genera la fattura da un preventivo "Eseguito", scarica il PDF, inviala al cliente e al commercialista, ed esporta l\'XML per lo SDI.' },
    time: { icon: 'timer', title: 'Tempo & Ore', text: 'Avvia il timer quando inizi un lavoro: le ore si accumulano e puoi trasformarle in una voce del preventivo con un clic.' },
    clients: { icon: 'users', title: 'Clienti', text: 'Aggiungi i clienti o importali da CSV/vCard. Tocca un nome per vedere lo storico e inviare WhatsApp.' },
    pricebook: { icon: 'book-open', title: 'Listino', text: 'Salva le tue voci e materiali più usati: li aggiungi ai preventivi in un clic.' },
    agenda: { icon: 'calendar', title: 'Agenda', text: 'Organizza appuntamenti e sopralluoghi. Cambia vista (giorno/settimana/mese) e invia promemoria WhatsApp.' },
    campaigns: { icon: 'megaphone', title: 'Offerte', text: 'Invia email di offerte ai clienti che hanno dato il consenso.' },
    settings: { icon: 'settings', title: 'Impostazioni', text: 'Configura i tuoi dati, IBAN, link di pagamento, logo e backup. Qui trovi anche "Cancella tutti i dati".' }
  },

  maybeShowTip(tab) {
    if (localStorage.getItem('quickcraft_tips_off') === 'true') return;
    const tip = this._tips[tab];
    if (!tip) return;
    // Non mostrare mentre sono aperti consenso/onboarding
    const consent = document.getElementById('consent-modal');
    const onboarding = document.getElementById('onboarding-modal');
    if ((consent && !consent.classList.contains('hidden')) || (onboarding && !onboarding.classList.contains('hidden'))) return;
    const key = 'quickcraft_tip_' + tab;
    const count = parseInt(localStorage.getItem(key) || '0', 10);
    if (count >= 3) return;
    localStorage.setItem(key, String(count + 1));
    const iconEl = document.getElementById('tip-icon');
    const titleEl = document.getElementById('tip-title');
    const textEl = document.getElementById('tip-text');
    if (iconEl) iconEl.innerHTML = `<i data-lucide="${tip.icon}" class="w-6 h-6"></i>`;
    if (titleEl) titleEl.textContent = 'Suggerimenti · ' + tip.title;
    if (textEl) textEl.textContent = tip.text;
    const modal = document.getElementById('tip-modal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
    if (window.lucide) lucide.createIcons();
  },

  closeTip() {
    const modal = document.getElementById('tip-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  disableTips() {
    localStorage.setItem('quickcraft_tips_off', 'true');
    this.closeTip();
  },

  // ============ COACH MARK: evidenzia la casella "Eseguito" ============
  maybeShowCoach() {
    if (localStorage.getItem('quickcraft_coach_off') === 'true') return false;
    const count = parseInt(localStorage.getItem('quickcraft_coach_count') || '0', 10);
    if (count >= 3) return false;

    const boxes = Array.from(document.querySelectorAll('#quotes-view input[type="checkbox"]'));
    if (!boxes.length) return false;

    const target = boxes[0].closest('label') || boxes[0];
    const overlay = document.getElementById('coach-overlay');
    const spot = document.getElementById('coach-spot');
    const tip = document.getElementById('coach-tip');
    if (!overlay || !spot || !tip) return false;

    const r = target.getBoundingClientRect();
    const pad = 6;
    spot.style.left = (r.left - pad) + 'px';
    spot.style.top = (r.top - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px';
    spot.style.height = (r.height + pad * 2) + 'px';

    const tipW = 260;
    const left = Math.min(Math.max(12, r.left), Math.max(12, window.innerWidth - tipW - 12));
    tip.style.left = left + 'px';
    tip.style.width = tipW + 'px';
    if (r.bottom > window.innerHeight - 220) {
      tip.style.top = 'auto';
      tip.style.bottom = (window.innerHeight - r.top + 10) + 'px';
    } else {
      tip.style.top = (r.bottom + 10) + 'px';
      tip.style.bottom = 'auto';
    }

    overlay.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
    localStorage.setItem('quickcraft_coach_count', String(count + 1));
    return true;
  },

  closeCoach() {
    const overlay = document.getElementById('coach-overlay');
    if (overlay) overlay.classList.add('hidden');
  },

  disableCoach() {
    localStorage.setItem('quickcraft_coach_off', 'true');
    this.closeCoach();
  },

  // ============ PROMO DI LANCIO (primi 100) ============
  async applyLaunchPromo() {
    const promo = APP_CONFIG.promo;
    if (!promo || !promo.enabled) return;
    const plan = DB.getPlan();
    if (plan.promoClaimed) return;
    if (plan.proUntil && new Date(plan.proUntil) > new Date()) return;

    let res = { ok: false };
    try {
      res = await Supabase.claimLaunchPromo();
    } catch (e) { /* offline */ }

    const p = DB.getPlan();
    if (res && res.ok && res.position > 0 && res.position <= promo.maxUsers) {
      DB.grantProMonths(promo.proMonths);
      const p2 = DB.getPlan();
      p2.promoClaimed = true;
      p2.promoPosition = res.position;
      DB.savePlan(p2);
      this.showToast(`🎁 Sei tra i primi ${promo.maxUsers}! Hai ${promo.proMonths} mesi di Pro gratis.`, 'success');
      this.renderDashboard();
    } else if (res && res.ok && res.position > promo.maxUsers) {
      // Posti esauriti: segna come reclamato
      p.promoClaimed = true;
      DB.savePlan(p);
    }
    // Se offline/errore: NON segnare, così riproverà al prossimo avvio
  },

  // ============ GESTIONE PIANO & UPGRADE ============

  // Verifica se l'utente è Pro; se non lo è mostra il modale di upgrade
  requirePro(featureName) {
    if (DB.isPro()) return true;
    this.openUpgradeModal(featureName);
    return false;
  },

  openUpgradeModal(featureName) {
    const modal = document.getElementById('upgrade-modal');
    if (!modal) return;
    document.getElementById('upgrade-feature-name').textContent = featureName || 'questa funzione';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  closeUpgradeModal() {
    const modal = document.getElementById('upgrade-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  // Reindirizza alla landing page di vendita (o al checkout se configurato)
  goToLanding() {
    if (APP_CONFIG.checkoutUrl) {
      window.open(APP_CONFIG.checkoutUrl, '_blank');
    } else {
      window.open('landing.html', '_blank');
    }
  },

  initTheme() {
    const isDark = localStorage.getItem('quickcraft_dark') === 'true' || 
      (!('quickcraft_dark' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
    
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  },

  toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('quickcraft_dark', isDark);
    if (window.lucide) lucide.createIcons();
  },

  setupNavigation() {
    // Gestione click su nav-link desktop e mobile
    document.querySelectorAll('[data-tab]').forEach(el => {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = el.getAttribute('data-tab');
        this.switchTab(tab);
      });
    });
  },

  switchTab(tabId, fromHistory = false) {
    // Chiudi eventuale coach mark aperta
    this.closeCoach();
    // Cronologia delle sezioni (serve per il tasto "Indietro" di Android)
    if (!fromHistory && this.currentTab && tabId !== this.currentTab) {
      if (!this._tabHistory) this._tabHistory = [];
      this._tabHistory.push(this.currentTab);
      if (this._tabHistory.length > 20) this._tabHistory.shift();
    }
    this.currentTab = tabId;

    // Nascondi tutte le sezioni di vista
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('hidden'));

    // Rimuovi classe attiva da tutti i link di navigazione
    document.querySelectorAll('[data-tab]').forEach(el => {
      const isTarget = el.getAttribute('data-tab') === tabId;
      if (isTarget) {
        el.classList.add('text-blue-600', 'dark:text-blue-400', 'font-bold');
        el.classList.remove('text-gray-500', 'dark:text-gray-400', 'font-medium');
      } else {
        el.classList.remove('text-blue-600', 'dark:text-blue-400', 'font-bold');
        el.classList.add('text-gray-500', 'dark:text-gray-400', 'font-medium');
      }
    });

    // Mostra vista attiva ed esegui render corrispondente
    const activeView = document.getElementById(`${tabId}-view`);
    if (activeView) {
      activeView.classList.remove('hidden');
      if (tabId === 'dashboard') this.renderDashboard();
      if (tabId === 'quotes') { QuotesModule.render(); setTimeout(() => QuotesModule.checkAcceptances && QuotesModule.checkAcceptances(), 600); }
      if (tabId === 'invoices') InvoicesModule.render();
      if (tabId === 'time') TimeModule.render();
      if (tabId === 'clients') ClientsModule.render();
      if (tabId === 'pricebook') PricebookModule.render();
      if (tabId === 'agenda') { AgendaModule.render(); setTimeout(() => AgendaModule.syncBookingRequests && AgendaModule.syncBookingRequests(true), 900); }
      if (tabId === 'campaigns') CampaignsModule.render();
      if (tabId === 'settings') SettingsModule.render();
    }

    if (window.lucide) lucide.createIcons();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Guida contestuale (dopo il primo caricamento)
    if (this._switched) {
      if (tabId === 'quotes') {
        // Prima la coach mark sulla casella "Eseguito", altrimenti il suggerimento generico
        setTimeout(() => {
          if (!this.maybeShowCoach()) this.maybeShowTip('quotes');
        }, 250);
      } else {
        this.maybeShowTip(tabId);
      }
    }
    this._switched = true;
  },

  // Giorni che mancano a una data (negativo = scaduta)
  daysUntil(dateStr) {
    if (!dateStr) return null;
    const target = new Date(dateStr + 'T00:00:00');
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - now.getTime()) / 86400000);
  },

  renderDashboard() {
    const container = document.getElementById('dashboard-view');
    if (!container) return;

    const quotes = DB.getQuotes();
    const clients = DB.getClients();
    const settings = DB.getSettings();

    // Calcolo KPI Finanziari
    let incassato = 0;
    let inAttesa = 0;
    let approvati = 0;

    quotes.forEach(q => {
      const tot = DB.calculateQuoteTotals(q, settings.taxRegime === 'forfettario').grandTotal;
      if (q.status === 'Saldato') incassato += tot;
      if (q.status === 'Inviato') inAttesa += tot;
      if (q.status === 'Approvato') approvati += tot;
    });

    const conversionRate = quotes.length > 0 
      ? Math.round(((quotes.filter(q => q.status === 'Approvato' || q.status === 'Saldato').length) / quotes.length) * 100) 
      : 0;

    // Riepilogo Fatture & Incassi (solo preventivi già fatturati)
    const invoices = quotes.filter(q => q.invoiceNumber);
    let fatturato = 0;
    let incassatoFatture = 0;
    invoices.forEach(q => {
      const tot = DB.calculateQuoteTotals(q, settings.taxRegime === 'forfettario').grandTotal;
      fatturato += tot;
      if (q.status === 'Saldato') incassatoFatture += tot;
    });
    const daIncassare = Math.max(0, fatturato - incassatoFatture);

    // Promemoria / azioni da fare (personalizzabili nelle Impostazioni)
    const promemoria = [];
    const daFatturareProm = quotes.filter(q => !q.invoiceNumber && q.status === 'Eseguito');
    if (daFatturareProm.length) promemoria.push({ label: `${daFatturareProm.length} preventivo/i da fatturare`, tab: 'invoices', icon: 'file-plus-2', cls: 'bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' });

    const fattureNonInviate = quotes.filter(q => q.invoiceNumber && (!q.sentToAccountantAt || !q.sentToSdiAt));
    if (settings.remindUnsent !== false && fattureNonInviate.length) promemoria.push({ label: `${fattureNonInviate.length} fattura/e da inviare (SDI/commercialista)`, tab: 'invoices', icon: 'send', cls: 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' });

    const fattureDaIncassare = quotes.filter(q => q.invoiceNumber && q.status !== 'Saldato');
    if (settings.remindUnpaid !== false && fattureDaIncassare.length) promemoria.push({ label: `${fattureDaIncassare.length} fattura/e da incassare`, tab: 'invoices', icon: 'wallet', cls: 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' });

    const remindDays = settings.remindQuoteDays === undefined ? 7 : (Number(settings.remindQuoteDays) || 0);
    if (remindDays > 0) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - remindDays);
      const cutoffStr = cutoff.toISOString().split('T')[0];
      const inAttesa = quotes.filter(q => q.status === 'Inviato' && q.date && q.date < cutoffStr);
      if (inAttesa.length) promemoria.push({ label: `${inAttesa.length} preventivo/i in attesa di risposta da ${remindDays}+ giorni`, tab: 'quotes', icon: 'clock', cls: 'bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400' });
    }

    const recentQuotes = [...quotes].slice(0, 4);

    // Prossimi appuntamenti (futuri o di oggi, non annullati)
    const todayStr = DB.localDate(0);
    const upcomingAppts = DB.getAppointments()
      .filter(a => a.status !== 'Annullato' && a.date && a.date >= todayStr)
      .sort((a, b) => `${a.date}T${a.time || '23:59'}`.localeCompare(`${b.date}T${b.time || '23:59'}`))
      .slice(0, 4);

    // Scadenze dettagliate (preventivi, fatture, appuntamenti)
    const scadenze = [];
    quotes.forEach(q => {
      const client = DB.getClientById(q.clientId);
      const clientName = client ? client.name : '';
      if (q.status === 'Inviato' && q.dueDate) {
        const d = this.daysUntil(q.dueDate);
        if (d !== null && d <= 7) {
          scadenze.push({
            date: q.dueDate, days: d, tab: 'quotes', icon: 'file-clock',
            label: `Preventivo ${q.number}${d < 0 ? ' scaduto' : ' in scadenza'}`,
            sub: clientName
          });
        }
      }
      if (q.invoiceNumber && q.status !== 'Saldato' && q.dueDate) {
        const d = this.daysUntil(q.dueDate);
        if (d !== null && d <= 15) {
          scadenze.push({
            date: q.dueDate, days: d, tab: 'invoices', icon: 'receipt',
            label: `Fattura ${q.invoiceNumber}${d < 0 ? ' scaduta' : ' da incassare'}`,
            sub: clientName
          });
        }
      }
    });
    DB.getAppointments().forEach(a => {
      if (a.status === 'Annullato' || !a.date) return;
      const d = this.daysUntil(a.date);
      if (d !== null && d >= 0 && d <= 2) {
        const client = DB.getClientById(a.clientId);
        scadenze.push({
          date: a.date, days: d, tab: 'agenda', icon: 'calendar-clock',
          label: `${a.title || 'Appuntamento'}${a.time ? ' · ' + a.time : ''}`,
          sub: client ? client.name : ''
        });
      }
    });
    scadenze.sort((a, b) => a.date.localeCompare(b.date));

    // Banner promo di lancio / piano Free
    const promo = APP_CONFIG.promo;
    const plan = DB.getPlan();
    let planBanner = '';
    if (promo && promo.enabled && plan.promoPosition) {
      const days = DB.proDaysLeft();
      planBanner = `<div class="mb-6 flex items-center gap-3 p-3.5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
        <span class="text-xl">🎁</span>
        <p class="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200"><b>Sei tra i primi ${promo.maxUsers}!</b> Hai il Pro gratis per ${promo.proMonths} mesi${days ? ` (${days} giorni rimasti)` : ''}.</p>
      </div>`;
    } else if (promo && promo.enabled && !plan.promoClaimed) {
      planBanner = `<div class="mb-6 flex items-center gap-3 p-3.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
        <span class="text-xl">🎁</span>
        <p class="text-xs sm:text-sm text-amber-800 dark:text-amber-200"><b>Promo lancio:</b> 4 mesi di Pro gratis per i primi ${promo.maxUsers} utenti. Registrati per partecipare!</p>
      </div>`;
    } else if (!DB.isPro()) {
      const fl = DB.freeLimits();
      planBanner = `<div class="mb-6 flex flex-col sm:flex-row sm:items-center gap-2 p-3.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl">
        <p class="text-xs sm:text-sm text-blue-800 dark:text-blue-200 flex-1"><b>Piano Free:</b> ${DB.getClients().length}/${fl.clients} clienti · ${DB.quotesThisMonth()}/${fl.quotesPerMonth} preventivi questo mese.</p>
        <button onclick="App.openUpgradeModal('Il piano Pro')" class="shrink-0 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg">Passa a Pro</button>
      </div>`;
    }

    container.innerHTML = `
      <!-- Intestazione Dashboard -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Pannello di Controllo</span>
          <h2 class="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white mt-0.5">
            ${settings.ownerName && settings.ownerName !== 'Marco Rossi' ? `Bentornato, ${escapeHtml(settings.ownerName)}` : 'Benvenuto!'}
          </h2>
          <p class="text-sm text-gray-500 dark:text-gray-400">${escapeHtml(settings.businessName || 'Configura la tua attività nelle Impostazioni')}</p>
        </div>
        
        <div class="flex items-center gap-2">
          <button onclick="QuotesModule.openModal()" class="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl shadow-sm transition active:scale-95">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Nuovo Preventivo</span>
          </button>
        </div>
      </div>

      ${planBanner}

      <!-- Schede Metriche / KPI -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        
        <div class="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700/60 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">Incassato (Saldati)</span>
            <div class="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center">
              <i data-lucide="wallet" class="w-4 h-4"></i>
            </div>
          </div>
          <p class="text-2xl font-black text-gray-900 dark:text-white">€ ${incassato.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p class="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-medium">Pagamenti ricevuti</p>
        </div>

        <div class="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700/60 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">In Attesa / Trattativa</span>
            <div class="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-900/30 text-amber-600 flex items-center justify-center">
              <i data-lucide="clock" class="w-4 h-4"></i>
            </div>
          </div>
          <p class="text-2xl font-black text-gray-900 dark:text-white">€ ${inAttesa.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p class="text-[11px] text-amber-600 dark:text-amber-400 mt-1 font-medium">Preventivi inviati</p>
        </div>

        <div class="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700/60 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">Approvati (Da Eseguire)</span>
            <div class="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center">
              <i data-lucide="check-circle" class="w-4 h-4"></i>
            </div>
          </div>
          <p class="text-2xl font-black text-gray-900 dark:text-white">€ ${approvati.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          <p class="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-medium">Lavori confermati</p>
        </div>

        <div class="bg-white dark:bg-gray-800 p-5 rounded-2xl border border-gray-100 dark:border-gray-700/60 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-semibold text-gray-500 dark:text-gray-400">Tasso di Chiusura</span>
            <div class="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-900/30 text-purple-600 flex items-center justify-center">
              <i data-lucide="trending-up" class="w-4 h-4"></i>
            </div>
          </div>
          <p class="text-2xl font-black text-gray-900 dark:text-white">${conversionRate}%</p>
          <p class="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-medium">${quotes.length} preventivi totali</p>
        </div>

      </div>

      <!-- Riepilogo Fatture & Incassi -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-5 shadow-sm mb-8">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <i data-lucide="receipt" class="w-5 h-5 text-indigo-600"></i>
            Fatture & Incassi
          </h3>
          <button onclick="App.switchTab('invoices')" class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">Vedi tutte →</button>
        </div>

        ${invoices.length === 0 ? `
          <p class="text-xs text-gray-500 dark:text-gray-400">Non hai ancora emesso fatture. Genera l'XML FatturaPA da un preventivo per iniziare a monitorare gli incassi.</p>
        ` : `
          <div class="grid grid-cols-3 gap-4 text-center">
            <div>
              <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Fatturato</p>
              <p class="text-lg sm:text-xl font-black text-gray-900 dark:text-white">€ ${fatturato.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div>
              <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Incassato</p>
              <p class="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400">€ ${incassatoFatture.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
            <div>
              <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Da incassare</p>
              <p class="text-lg sm:text-xl font-black ${daIncassare > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-gray-900 dark:text-white'}">€ ${daIncassare.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            </div>
          </div>
        `}
      </div>

      <!-- Promemoria / Azioni da fare -->
      ${promemoria.length > 0 ? `
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-5 shadow-sm mb-8">
          <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2 mb-3">
            <i data-lucide="bell" class="w-5 h-5 text-amber-500"></i>
            Promemoria
          </h3>
          <div class="space-y-1.5">
            ${promemoria.map(p => `
              <button onclick="App.switchTab('${p.tab}')" class="w-full flex items-center gap-3 p-2.5 rounded-xl text-left hover:bg-gray-50 dark:hover:bg-gray-700/40 transition">
                <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${p.cls}">
                  <i data-lucide="${p.icon}" class="w-4 h-4"></i>
                </span>
                <span class="text-sm font-medium text-gray-700 dark:text-gray-200">${p.label}</span>
                <i data-lucide="chevron-right" class="w-4 h-4 ml-auto text-gray-300 dark:text-gray-600"></i>
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Scadenze ravvicinate -->
      ${scadenze.length > 0 ? `
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-5 shadow-sm mb-8">
          <div class="flex items-center justify-between mb-3">
            <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <i data-lucide="calendar-clock" class="w-5 h-5 text-rose-500"></i>
              Scadenze
            </h3>
            <span class="text-[11px] font-semibold text-gray-400">${scadenze.length}</span>
          </div>
          <div class="divide-y divide-gray-100 dark:divide-gray-700/60">
            ${scadenze.slice(0, 6).map(s => {
              const late = s.days < 0;
              const soon = s.days >= 0 && s.days <= 2;
              const badge = late ? 'Scaduta' : (s.days === 0 ? 'Oggi' : (s.days === 1 ? 'Domani' : `${s.days} gg`));
              const cls = late
                ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                : (soon ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300');
              return `
                <button onclick="App.switchTab('${s.tab}')" class="w-full flex items-center gap-3 py-2.5 px-1 text-left hover:bg-gray-50 dark:hover:bg-gray-700/30 rounded-lg transition">
                  <span class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${late ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'}">
                    <i data-lucide="${s.icon}" class="w-4 h-4"></i>
                  </span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-semibold text-gray-800 dark:text-gray-100 truncate">${escapeHtml(s.label)}</span>
                    ${s.sub ? `<span class="block text-[11px] text-gray-400 truncate">${escapeHtml(s.sub)}</span>` : ''}
                  </span>
                  <span class="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${cls}">${badge}</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}

      <!-- Sezione Azioni Rapide & Ultimi Preventivi -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <!-- Ultimi Preventivi (2 Colonne) -->
        <div class="lg:col-span-2 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-6 shadow-sm">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-bold text-gray-900 dark:text-white text-lg">Preventivi Recenti</h3>
            <button onclick="App.switchTab('quotes')" class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              Vedi tutti →
            </button>
          </div>

          <div class="space-y-3">
            ${recentQuotes.map(q => {
              const client = DB.getClientById(q.clientId) || { name: 'Cliente' };
              const totals = DB.calculateQuoteTotals(q, settings.taxRegime === 'forfettario');
              return `
                <div class="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-700/30 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700/60 transition cursor-pointer group" onclick="PdfModule.preview('${q.id}')">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-sm text-gray-900 dark:text-white group-hover:text-indigo-600 transition">${q.number}</span>
                      <span class="text-xs text-gray-500 dark:text-gray-400">• ${client.name}</span>
                    </div>
                    <span class="text-[11px] text-gray-400">${q.date}</span>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="font-extrabold text-sm text-gray-900 dark:text-white">€ ${totals.grandTotal.toFixed(2)}</span>
                    <button onclick="event.stopPropagation(); PdfModule.preview('${q.id}')" title="Anteprima PDF" class="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg transition">
                      <i data-lucide="printer" class="w-4 h-4"></i>
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- Scorciatoie & Clienti Recenti (1 Colonna) -->
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 class="font-bold text-gray-900 dark:text-white text-lg mb-2">Azioni Rapide</h3>
            <p class="text-xs text-gray-500 dark:text-gray-400 mb-4">Operazioni frequenti ad accesso rapido.</p>
            
            <div class="space-y-2.5">
              <button onclick="ClientsModule.openModal()" class="w-full flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-semibold hover:bg-blue-100 transition">
                <i data-lucide="user-plus" class="w-4 h-4"></i>
                <span>Aggiungi Nuovo Cliente</span>
              </button>
              
              <button onclick="QuotesModule.openModal()" class="w-full flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold hover:bg-emerald-100 transition">
                <i data-lucide="file-plus" class="w-4 h-4"></i>
                <span>Crea Nuovo Preventivo</span>
              </button>

              <button onclick="App.switchTab('agenda')" class="w-full flex items-center gap-3 p-3 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 rounded-xl text-xs font-semibold hover:bg-amber-100 transition">
                <i data-lucide="calendar" class="w-4 h-4"></i>
                <span>Agenda Sopralluoghi</span>
              </button>

              <button onclick="App.switchTab('pricebook')" class="w-full flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-semibold hover:bg-indigo-100 transition">
                <i data-lucide="book-open" class="w-4 h-4"></i>
                <span>Listino Voci & Materiali</span>
              </button>

              <button onclick="App.switchTab('clients')" class="w-full flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-700/40 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold hover:bg-gray-100 transition">
                <i data-lucide="message-circle" class="w-4 h-4"></i>
                <span>Apri Rubrica WhatsApp (${clients.length} clienti)</span>
              </button>
            </div>
          </div>

          <div class="mt-6 pt-4 border-t border-gray-100 dark:border-gray-700/60 text-center">
            <span class="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Dati salvati in locale sul dispositivo
            </span>
          </div>
        </div>

      </div>

      <!-- Prossimi Appuntamenti -->
      <div class="mt-6">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-bold text-gray-900 dark:text-white text-lg flex items-center gap-2">
            <i data-lucide="calendar-clock" class="w-5 h-5 text-amber-500"></i>
            Prossimi Appuntamenti
          </h3>
          <button onclick="App.switchTab('agenda')" class="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
            Apri Agenda →
          </button>
        </div>

        ${upcomingAppts.length === 0 ? `
          <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-6 text-center">
            <p class="text-sm text-gray-500 dark:text-gray-400">Nessun appuntamento in programma.</p>
            <button onclick="App.switchTab('agenda')" class="mt-2 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline">Pianifica il primo sopralluogo →</button>
          </div>
        ` : `
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            ${upcomingAppts.map(a => {
              const client = DB.getClientById(a.clientId) || { name: 'Cliente' };
              const isToday = a.date === todayStr;
              const dateLabel = isToday ? 'Oggi' : a.date.split('-').reverse().join('/');
              return `
                <button onclick="App.switchTab('agenda')" class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 text-left shadow-sm hover:shadow-md hover:border-amber-200 dark:hover:border-amber-700/50 transition">
                  <div class="flex items-center justify-between mb-2">
                    <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${isToday ? 'bg-amber-600 text-white' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300'}">
                      ${isToday ? '' : '<i data-lucide="calendar" class="w-3 h-3"></i>'} ${escapeHtml(dateLabel)}
                    </span>
                    <span class="text-[11px] font-bold text-gray-500 dark:text-gray-400">${escapeHtml(a.time || '--:--')}</span>
                  </div>
                  <p class="font-bold text-gray-900 dark:text-white text-sm truncate">${escapeHtml(a.title)}</p>
                  <p class="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">${escapeHtml(client.name)}</p>
                </button>
              `;
            }).join('')}
          </div>
        `}
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  },

  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    const colors = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-red-600 text-white',
      info: 'bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900'
    };

    toast.className = `fixed bottom-20 sm:bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium transition-all transform translate-y-2 opacity-0 flex items-center gap-2 ${colors[type] || colors.info}`;
    toast.textContent = message;

    document.body.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }
};

// Avvia l'applicazione quando il DOM è pronto
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
