/**
 * Stima - Modulo Tempo & Ore (time tracking)
 * Timer avvio/stop, inserimento manuale delle ore, riepilogo per periodo,
 * esportazione CSV e conversione delle ore in una voce di preventivo.
 */

import { DB } from './db.js';
import { App } from './app.js';
import { escapeHtml } from './config.js';

export const TimeModule = {
  _tick: null,
  currentFilter: 'month', // week | month | all

  // ── Formattazione ──
  fmtDuration(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m`;
  },

  fmtClock(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  },

  fmtEur(n) {
    return '€ ' + (Number(n) || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },

  elapsedSeconds(timer) {
    if (!timer || !timer.startedAt) return 0;
    return (Date.now() - new Date(timer.startedAt).getTime()) / 1000;
  },

  // Converte i secondi in ore fatturabili arrotondate al quarto d'ora
  billableHours(seconds) {
    const hours = Math.max(0, Number(seconds) || 0) / 3600;
    return Math.max(0.25, Math.ceil(hours * 4) / 4);
  },

  rateFor(timer) {
    const r = Number(timer && timer.rate);
    if (r > 0) return r;
    return Number(DB.getSettings().hourlyRate) || 0;
  },

  quoteLabel(q) {
    const client = DB.getClientById(q.clientId);
    return `${q.number}${client ? ' · ' + client.name : ''}`;
  },

  // ── Filtro periodo ──
  logInPeriod(log, filter) {
    if (filter === 'all') return true;
    const d = new Date(log.date + 'T12:00:00');
    const now = new Date();
    if (filter === 'today') {
      return log.date === DB.localDate(0);
    }
    if (filter === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      start.setHours(0, 0, 0, 0);
      return d >= start;
    }
    // month
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  },

  setFilter(filter) {
    this.currentFilter = filter;
    this.render();
  },

  // ── Rendering ──
  render() {
    const container = document.getElementById('time-view');
    if (!container) return;

    const timer = DB.getRunningTimer();
    const logs = DB.getTimelogs();
    const filtered = logs.filter(l => this.logInPeriod(l, this.currentFilter));
    const settings = DB.getSettings();

    const totalSec = filtered.reduce((sum, l) => sum + (Number(l.seconds) || 0), 0);
    const billableSec = filtered.filter(l => l.billable !== false).reduce((sum, l) => sum + (Number(l.seconds) || 0), 0);
    const value = filtered.filter(l => l.billable !== false)
      .reduce((sum, l) => sum + (Number(l.seconds) / 3600) * (Number(l.rate) || 0), 0);

    const todaySec = logs.filter(l => l.date === DB.localDate(0))
      .reduce((sum, l) => sum + (Number(l.seconds) || 0), 0);

    // Raggruppa per giorno
    const groups = {};
    filtered.forEach(l => {
      if (!groups[l.date]) groups[l.date] = [];
      groups[l.date].push(l);
    });
    const days = Object.keys(groups).sort((a, b) => b.localeCompare(a));

    const timerQuote = timer && timer.quoteId ? DB.getQuoteById(timer.quoteId) : null;

    container.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 class="text-2xl font-bold text-gray-900 dark:text-white">Tempo & Ore</h2>
          <p class="text-sm text-gray-500 dark:text-gray-400">Cronometra il lavoro e trasformalo in una voce del preventivo.</p>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="TimeModule.openManualModal()" class="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 font-semibold text-sm rounded-xl transition">
            <i data-lucide="plus" class="w-4 h-4"></i>
            <span>Ore manuali</span>
          </button>
          ${timer
            ? `<button onclick="TimeModule.stopTimer()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-semibold text-sm rounded-xl shadow-sm transition active:scale-95">
                 <i data-lucide="square" class="w-4 h-4"></i>
                 <span>Ferma e salva</span>
               </button>`
            : `<button onclick="TimeModule.openStartModal()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl shadow-sm transition active:scale-95">
                 <i data-lucide="play" class="w-4 h-4"></i>
                 <span>Avvia timer</span>
               </button>`}
        </div>
      </div>

      <!-- Card timer -->
      <div class="rounded-2xl p-6 mb-6 shadow-sm border ${timer ? 'bg-gradient-to-br from-emerald-600 to-teal-700 border-emerald-500 text-white' : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700/60'}">
        ${timer ? `
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-[11px] font-bold uppercase tracking-wider opacity-80">In corso</p>
              <p class="font-bold text-lg truncate">${escapeHtml(timer.description || 'Lavoro')}</p>
              <p class="text-xs opacity-80 truncate">${timerQuote ? escapeHtml(this.quoteLabel(timerQuote)) : 'Senza preventivo'}${this.rateFor(timer) > 0 ? ' · ' + this.fmtEur(this.rateFor(timer)) + '/h' : ''}</p>
            </div>
            <span class="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/20 rounded-full text-[11px] font-bold">
              <span class="w-2 h-2 bg-white rounded-full animate-pulse"></span> REC
            </span>
          </div>
          <p id="timer-elapsed" class="text-5xl font-black tabular-nums tracking-tight mt-4">${this.fmtClock(this.elapsedSeconds(timer))}</p>
          <p class="text-xs opacity-80 mt-1">Valore maturato: ${this.fmtEur(this.elapsedSeconds(timer) / 3600 * this.rateFor(timer))}</p>
        ` : `
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <i data-lucide="timer" class="w-7 h-7"></i>
            </div>
            <div>
              <p class="font-bold text-gray-900 dark:text-white">Nessun timer attivo</p>
              <p class="text-xs text-gray-500 dark:text-gray-400">Premi "Avvia timer" quando inizi un lavoro.</p>
            </div>
          </div>
        `}
      </div>

      <!-- KPI -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 shadow-sm">
          <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Oggi</p>
          <p class="text-xl font-black text-gray-900 dark:text-white mt-1">${this.fmtDuration(todaySec)}</p>
        </div>
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 shadow-sm">
          <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Periodo</p>
          <p class="text-xl font-black text-gray-900 dark:text-white mt-1">${this.fmtDuration(totalSec)}</p>
        </div>
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 shadow-sm">
          <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Fatturabili</p>
          <p class="text-xl font-black text-gray-900 dark:text-white mt-1">${this.fmtDuration(billableSec)}</p>
        </div>
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 shadow-sm">
          <p class="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Valore</p>
          <p class="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">${this.fmtEur(value)}</p>
        </div>
      </div>

      <!-- Filtri -->
      <div class="flex items-center justify-between gap-3 mb-4">
        <div class="flex items-center gap-1.5 overflow-x-auto text-xs">
          ${['today', 'week', 'month', 'all'].map(f => `
            <button onclick="TimeModule.setFilter('${f}')" class="px-3 py-2 rounded-lg font-medium whitespace-nowrap transition ${this.currentFilter === f ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900 shadow-sm' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200'}">
              ${{ today: 'Oggi', week: 'Settimana', month: 'Mese', all: 'Tutto' }[f]}
            </button>
          `).join('')}
        </div>
        <button onclick="TimeModule.exportCsv()" class="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 hover:bg-indigo-100 transition shrink-0">
          <i data-lucide="download" class="w-4 h-4"></i> CSV
        </button>
      </div>

      <!-- Elenco ore -->
      ${days.length === 0 ? `
        <div class="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-8 shadow-sm">
          <div class="w-16 h-16 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto mb-3">
            <i data-lucide="timer" class="w-8 h-8"></i>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Nessuna ora registrata</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1">Avvia il timer o inserisci le ore manualmente per iniziare.</p>
        </div>
      ` : `
        <div class="space-y-5">
          ${days.map(day => {
            const dayLogs = groups[day];
            const daySec = dayLogs.reduce((s, l) => s + (Number(l.seconds) || 0), 0);
            const dayLabel = new Date(day + 'T12:00:00').toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
            return `
              <div>
                <div class="flex items-center justify-between mb-2 px-1">
                  <p class="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider capitalize">${dayLabel}</p>
                  <p class="text-xs font-semibold text-gray-600 dark:text-gray-300">${this.fmtDuration(daySec)}</p>
                </div>
                <div class="space-y-2">
                  ${dayLogs.map(l => this.renderLog(l, settings)).join('')}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;

    this.startTicking();
    if (window.lucide) lucide.createIcons();
  },

  renderLog(log, settings) {
    const quote = log.quoteId ? DB.getQuoteById(log.quoteId) : null;
    const rate = Number(log.rate) || 0;
    const value = (Number(log.seconds) / 3600) * rate;
    const billable = log.billable !== false;
    return `
      <div class="flex items-center gap-3 p-3.5 bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700/60 shadow-sm">
        <div class="w-10 h-10 rounded-xl ${billable ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400' : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'} flex items-center justify-center shrink-0">
          <i data-lucide="${billable ? 'clock' : 'pause-circle'}" class="w-5 h-5"></i>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-gray-900 dark:text-white truncate">${escapeHtml(log.description || 'Lavoro')}</p>
          <p class="text-[11px] text-gray-500 dark:text-gray-400 truncate">
            ${quote ? escapeHtml(this.quoteLabel(quote)) : 'Senza preventivo'}
            ${rate > 0 ? ' · ' + this.fmtEur(rate) + '/h' : ''}
            ${value > 0 ? ' · ' + this.fmtEur(value) : ''}
          </p>
        </div>
        <div class="text-right shrink-0">
          <p class="text-sm font-black text-gray-900 dark:text-white tabular-nums">${this.fmtDuration(log.seconds)}</p>
          <p class="text-[11px] text-gray-400">${this.billableHours(log.seconds).toFixed(2)} h</p>
        </div>
        <div class="flex items-center gap-0.5 shrink-0">
          ${quote && !log.addedToQuote ? `
            <button onclick="TimeModule.addLogToQuote('${log.id}')" title="Aggiungi le ore al preventivo" class="p-2 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition">
              <i data-lucide="file-plus-2" class="w-4 h-4"></i>
            </button>
          ` : log.addedToQuote ? `
            <span class="p-2 text-emerald-500" title="Già aggiunto al preventivo"><i data-lucide="check" class="w-4 h-4"></i></span>
          ` : ''}
          <button onclick="TimeModule.deleteLog('${log.id}')" title="Elimina" class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition">
            <i data-lucide="trash-2" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    `;
  },

  startTicking() {
    if (this._tick) clearInterval(this._tick);
    const el = document.getElementById('timer-elapsed');
    if (!el) return;
    this._tick = setInterval(() => {
      const timer = DB.getRunningTimer();
      const target = document.getElementById('timer-elapsed');
      if (!timer || !target) {
        clearInterval(this._tick);
        this._tick = null;
        return;
      }
      target.textContent = this.fmtClock(this.elapsedSeconds(timer));
    }, 1000);
  },

  // ── Avvio / stop timer ──
  quoteOptions(selectedId) {
    const quotes = DB.getQuotes().filter(q => q.status !== 'Saldato');
    return `
      <option value="">— Nessun preventivo (generico) —</option>
      ${quotes.map(q => `<option value="${q.id}" ${q.id === selectedId ? 'selected' : ''}>${escapeHtml(this.quoteLabel(q))}</option>`).join('')}
    `;
  },

  openStartModal() {
    const timer = DB.getRunningTimer();
    if (timer) {
      App.showToast('C\'è già un timer attivo: fermalo prima di iniziarne un altro.', 'info');
      return;
    }
    const settings = DB.getSettings();
    const modal = document.getElementById('time-start-modal');
    if (!modal) return;
    document.getElementById('time-start-desc').value = '';
    document.getElementById('time-start-rate').value = Number(settings.hourlyRate) || 35;
    document.getElementById('time-start-quote').innerHTML = this.quoteOptions('');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  closeStartModal() {
    const modal = document.getElementById('time-start-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  confirmStart() {
    const description = document.getElementById('time-start-desc').value.trim() || 'Lavoro';
    const quoteId = document.getElementById('time-start-quote').value || '';
    const rate = Number(document.getElementById('time-start-rate').value) || 0;
    DB.setRunningTimer({ description, quoteId, rate, startedAt: new Date().toISOString() });
    this.closeStartModal();
    this.render();
    App.showToast('Timer avviato. Buon lavoro!', 'success');
  },

  stopTimer() {
    const timer = DB.getRunningTimer();
    if (!timer) return;
    const seconds = Math.round(this.elapsedSeconds(timer));
    DB.setRunningTimer(null);
    if (seconds < 30) {
      this.render();
      App.showToast('Timer troppo breve: non salvato.', 'info');
      return;
    }
    DB.saveTimelog({
      quoteId: timer.quoteId || '',
      description: timer.description || 'Lavoro',
      rate: Number(timer.rate) || 0,
      seconds,
      billable: true,
      date: DB.localDate(0)
    });
    this.render();
    App.showToast(`Salvate ${this.fmtDuration(seconds)} di lavoro.`, 'success');
  },

  // ── Inserimento manuale ──
  openManualModal() {
    const settings = DB.getSettings();
    const modal = document.getElementById('time-manual-modal');
    if (!modal) return;
    document.getElementById('time-manual-desc').value = '';
    document.getElementById('time-manual-hours').value = '';
    document.getElementById('time-manual-minutes').value = '';
    document.getElementById('time-manual-rate').value = Number(settings.hourlyRate) || 35;
    document.getElementById('time-manual-date').value = DB.localDate(0);
    document.getElementById('time-manual-quote').innerHTML = this.quoteOptions('');
    document.getElementById('time-manual-billable').checked = true;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  closeManualModal() {
    const modal = document.getElementById('time-manual-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  saveManual() {
    const hours = Math.max(0, Number(document.getElementById('time-manual-hours').value) || 0);
    const minutes = Math.max(0, Number(document.getElementById('time-manual-minutes').value) || 0);
    const seconds = Math.round(hours * 3600 + Math.min(minutes, 59) * 60);
    if (seconds <= 0) {
      App.showToast('Inserisci almeno 1 minuto.', 'error');
      return;
    }
    DB.saveTimelog({
      quoteId: document.getElementById('time-manual-quote').value || '',
      description: document.getElementById('time-manual-desc').value.trim() || 'Lavoro',
      rate: Number(document.getElementById('time-manual-rate').value) || 0,
      seconds,
      billable: document.getElementById('time-manual-billable').checked,
      date: document.getElementById('time-manual-date').value || DB.localDate(0)
    });
    this.closeManualModal();
    this.render();
    App.showToast('Ore registrate.', 'success');
  },

  deleteLog(id) {
    if (!confirm('Eliminare questa registrazione di ore?')) return;
    DB.deleteTimelog(id);
    this.render();
    App.showToast('Registrazione eliminata', 'info');
  },

  // ── Ore -> voce di preventivo ──
  addLogToQuote(id) {
    const log = DB.getTimelogs().find(l => l.id === id);
    if (!log || !log.quoteId) return;
    const quote = DB.getQuoteById(log.quoteId);
    if (!quote) {
      App.showToast('Preventivo non trovato.', 'error');
      return;
    }
    const hours = this.billableHours(log.seconds);
    const rate = Number(log.rate) || 0;
    const settings = DB.getSettings();
    const vat = settings.taxRegime === 'forfettario' ? 0 : 22;

    if (!Array.isArray(quote.items)) quote.items = [];
    quote.items.push({
      description: `Manodopera: ${log.description || 'lavoro'} (${hours.toFixed(2)} h)`,
      quantity: hours,
      price: rate,
      vat,
      discount: 0
    });
    DB.saveQuote(quote);
    DB.saveTimelog({ ...log, addedToQuote: true });

    this.render();
    App.renderDashboard();
    App.showToast('Ore aggiunte al preventivo!', 'success');
  },

  // ── Esportazione CSV ──
  exportCsv() {
    const logs = DB.getTimelogs()
      .filter(l => this.logInPeriod(l, this.currentFilter))
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date));

    if (!logs.length) {
      App.showToast('Nessuna ora da esportare nel periodo selezionato.', 'info');
      return;
    }

    const num = (n) => (Number(n) || 0).toFixed(2).replace('.', ',');
    const sep = ';';
    const rows = [['Data', 'Descrizione', 'Cliente', 'Preventivo', 'Ore', 'Tariffa', 'Valore', 'Fatturabile'].join(sep)];

    logs.forEach(l => {
      const quote = l.quoteId ? DB.getQuoteById(l.quoteId) : null;
      const client = quote ? DB.getClientById(quote.clientId) : null;
      const hours = (Number(l.seconds) || 0) / 3600;
      rows.push([
        l.date,
        `"${String(l.description || '').replace(/"/g, '""')}"`,
        `"${String(client ? client.name : '').replace(/"/g, '""')}"`,
        quote ? quote.number : '',
        num(hours),
        num(l.rate),
        num(hours * (Number(l.rate) || 0)),
        l.billable === false ? 'No' : 'Sì'
      ].join(sep));
    });

    const totalHours = logs.reduce((s, l) => s + (Number(l.seconds) || 0) / 3600, 0);
    const totalValue = logs.reduce((s, l) => s + ((Number(l.seconds) || 0) / 3600) * (Number(l.rate) || 0), 0);
    rows.push('');
    rows.push(['TOTALE', '', '', '', num(totalHours), '', num(totalValue), ''].join(sep));

    const blob = new Blob(['\ufeff' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Ore_${DB.localDate(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    App.showToast('File CSV delle ore scaricato.', 'success');
  }
};

window.TimeModule = TimeModule;
