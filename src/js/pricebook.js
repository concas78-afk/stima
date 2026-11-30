/**
 * Stima - Modulo Listino Voci & Materiali (Pricebook)
 * Permette di salvare prestazioni, tariffe di manodopera e materiali
 * ricorrenti per inserirli nei preventivi con 1 click.
 */

import { DB } from './db.js';
import { App } from './app.js';
import { escapeHtml } from './config.js';
import { Speech } from './speech.js';

export const PricebookModule = {
  searchQuery: '',
  categoryFilter: 'all',
  stockFilter: 'all',

  isTracked(item) {
    return !!item && item.stock !== null && item.stock !== undefined && item.stock !== '';
  },

  isLow(item) {
    return this.isTracked(item) && Number(item.stock) <= Number(item.minStock || 0);
  },

  render() {
    const container = document.getElementById('pricebook-view');
    if (!container) return;

    const items = DB.getPricebook();
    const categories = ['all', ...new Set(items.map(i => i.category || 'Generale'))];

    const filtered = items.filter(item => {
      if (this.stockFilter === 'low' && !this.isLow(item)) {
        return false;
      }
      if (this.categoryFilter !== 'all' && (item.category || 'Generale') !== this.categoryFilter) {
        return false;
      }
      if (this.searchQuery) {
        const q = this.searchQuery.toLowerCase();
        return (
          (item.description && item.description.toLowerCase().includes(q)) ||
          (item.category && item.category.toLowerCase().includes(q))
        );
      }
      return true;
    });

    const trackedCount = items.filter(i => this.isTracked(i)).length;
    const lowStock = items.filter(i => this.isLow(i));
    const recentMoves = DB.getStockMovements().slice(-8).reverse();

    container.innerHTML = `
      <!-- Intestazione Listino -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span class="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Catalogo Prezzi Rapido</span>
          <h2 class="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">Listino Voci & Materiali</h2>
          <p class="text-sm text-gray-500 dark:text-gray-400">Salva qui le tue tariffe orarie, interventi e materiali ricorrenti per aggiungerli ai preventivi in 1 secondo.</p>
        </div>
        <div class="flex items-center gap-2">
          <button onclick="PricebookModule.openVoiceModal()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white dark:bg-gray-800 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-medium rounded-xl shadow-sm transition active:scale-95">
            <i data-lucide="mic" class="w-5 h-5"></i>
            <span class="hidden sm:inline">Comandi vocali</span>
          </button>
          <button onclick="PricebookModule.openModal()" class="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl shadow-sm transition active:scale-95">
            <i data-lucide="plus-circle" class="w-5 h-5"></i>
            <span>Nuova Voce Listino</span>
          </button>
        </div>
      </div>

      <!-- Avviso scorte basse -->
      ${lowStock.length > 0 && this.stockFilter !== 'low' ? `
        <div class="mb-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-900/40 rounded-xl flex items-center gap-2.5">
          <i data-lucide="alert-triangle" class="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0"></i>
          <div class="text-xs min-w-0">
            <p class="font-bold text-amber-800 dark:text-amber-300">${lowStock.length} ${lowStock.length === 1 ? 'articolo sotto scorta' : 'articoli sotto scorta'}</p>
            <p class="text-amber-700/80 dark:text-amber-400/80 truncate">${lowStock.map(i => escapeHtml(i.description)).join(', ')}</p>
          </div>
          <button onclick="PricebookModule.setStockFilter('low')" class="ml-auto shrink-0 text-[11px] font-bold text-amber-700 dark:text-amber-300 underline">Vedi</button>
        </div>
      ` : ''}

      <!-- Barra Ricerca e Filtri Categoria -->
      <div class="flex flex-col md:flex-row gap-3 mb-6">
        <div class="relative flex-1">
          <i data-lucide="search" class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <input 
            type="text" 
            placeholder="Cerca voce, tariffa o materiale..." 
            value="${this.searchQuery}"
            oninput="PricebookModule.handleSearch(this.value)"
            class="w-full pl-9 pr-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 transition"
          />
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          ${trackedCount > 0 ? `
            <button
              onclick="PricebookModule.setStockFilter('${this.stockFilter === 'low' ? 'all' : 'low'}')"
              class="px-3 py-2 rounded-lg font-semibold whitespace-nowrap transition ${this.stockFilter === 'low' ? 'bg-amber-600 text-white shadow-sm' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 hover:bg-amber-100'}"
              title="Mostra solo gli articoli sotto scorta"
            >
              ${this.stockFilter === 'low' ? '✓ ' : ''}Sotto scorta${lowStock.length ? ` (${lowStock.length})` : ''}
            </button>
            <span class="w-px h-6 bg-gray-200 dark:bg-gray-700 mx-1"></span>
          ` : ''}
          ${categories.map(cat => `
            <button 
              onclick="PricebookModule.setCategory('${cat}')"
              class="px-3 py-2 rounded-lg font-medium whitespace-nowrap transition ${this.categoryFilter === cat ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50'}"
            >
              ${cat === 'all' ? `Tutte (${items.length})` : cat}
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Tabella Voci Listino -->
      ${filtered.length === 0 ? `
        <div class="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-8 shadow-sm">
          <div class="w-16 h-16 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center mx-auto mb-3">
            <i data-lucide="book-open" class="w-8 h-8"></i>
          </div>
          <h3 class="text-lg font-semibold text-gray-900 dark:text-white">Nessuna voce nel listino</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400 max-w-sm mx-auto mt-1">Salva i tuoi prezzi standard per velocizzare la creazione dei preventivi.</p>
        </div>
      ` : `
        <div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 overflow-hidden shadow-sm">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="bg-gray-50/80 dark:bg-gray-750 border-b border-gray-200 dark:border-gray-700 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  <th class="py-3 px-4">Categoria</th>
                  <th class="py-3 px-4">Descrizione Prestazione / Materiale</th>
                  <th class="py-3 px-4 text-right">Prezzo Base</th>
                  <th class="py-3 px-4 text-center">IVA Default</th>
                  <th class="py-3 px-4 text-center">Scorte</th>
                  <th class="py-3 px-4 text-right">Azioni</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-700/60 text-xs sm:text-sm">
                ${filtered.map(item => `
                  <tr class="hover:bg-gray-50/60 dark:hover:bg-gray-750/50 transition">
                    <td class="py-3.5 px-4 whitespace-nowrap">
                      <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300">
                        ${escapeHtml(item.category || 'Generale')}
                      </span>
                    </td>
                    <td class="py-3.5 px-4 font-bold text-gray-900 dark:text-white">
                      ${escapeHtml(item.description)}
                    </td>
                    <td class="py-3.5 px-4 text-right font-extrabold text-gray-900 dark:text-white whitespace-nowrap">
                      € ${(Number(item.price) || 0).toFixed(2)}
                    </td>
                    <td class="py-3.5 px-4 text-center">
                      <span class="text-xs font-semibold text-gray-600 dark:text-gray-300">${item.vat !== undefined ? item.vat : 22}%</span>
                    </td>
                    <td class="py-3.5 px-4 text-center whitespace-nowrap">
                      ${this.isTracked(item) ? `
                        <div class="inline-flex items-center gap-1">
                          <button onclick="PricebookModule.adjustStock('${item.id}', -1)" title="Scarica 1" class="w-6 h-6 rounded-md bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 flex items-center justify-center font-bold">−</button>
                          <span class="min-w-[58px] text-center px-1.5 py-0.5 rounded-md text-xs font-bold ${this.isLow(item) ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'}">
                            ${Number(item.stock).toLocaleString('it-IT')} ${escapeHtml(item.unit || 'pz')}
                          </span>
                          <button onclick="PricebookModule.adjustStock('${item.id}', 1)" title="Carica 1" class="w-6 h-6 rounded-md bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 flex items-center justify-center font-bold">+</button>
                        </div>
                        <p class="text-[10px] text-gray-400 mt-0.5">min ${Number(item.minStock || 0)} ${escapeHtml(item.unit || 'pz')}</p>
                      ` : `<span class="text-[11px] text-gray-400" title="Giacenza non tracciata">—</span>`}
                    </td>
                    <td class="py-3.5 px-4 text-right whitespace-nowrap">
                      <div class="flex items-center justify-end gap-1">
                        <button onclick="PricebookModule.openModal('${item.id}')" title="Modifica voce" class="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                          <i data-lucide="edit-3" class="w-4 h-4"></i>
                        </button>
                        <button onclick="PricebookModule.deleteItem('${item.id}')" title="Elimina" class="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
                          <i data-lucide="trash-2" class="w-4 h-4"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `}

      <!-- Movimenti di magazzino recenti -->
      ${recentMoves.length > 0 ? `
        <div class="mt-6 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/60 p-4 shadow-sm">
          <div class="flex items-center justify-between mb-2">
            <h3 class="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <i data-lucide="package" class="w-4 h-4 text-indigo-500"></i>
              Movimenti di magazzino
            </h3>
            <span class="text-[11px] text-gray-400">ultimi ${recentMoves.length}</span>
          </div>
          <div class="divide-y divide-gray-100 dark:divide-gray-700/60">
            ${recentMoves.map(m => `
              <div class="flex items-center gap-3 py-2">
                <span class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${m.delta < 0 ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400' : 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400'}">
                  <i data-lucide="${m.delta < 0 ? 'arrow-down' : 'arrow-up'}" class="w-3.5 h-3.5"></i>
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold text-gray-800 dark:text-gray-200 truncate">${escapeHtml(m.materialName || 'Materiale')}</p>
                  <p class="text-[10px] text-gray-400 truncate">${escapeHtml(m.date || '')}${m.note ? ' · ' + escapeHtml(m.note) : ''}</p>
                </div>
                <span class="text-xs font-bold shrink-0 ${m.delta < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}">
                  ${m.delta > 0 ? '+' : ''}${Number(m.delta).toLocaleString('it-IT')}
                </span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;

    if (window.lucide) lucide.createIcons();
  },

  handleSearch(q) {
    this.searchQuery = q;
    this.render();
  },

  setCategory(cat) {
    this.categoryFilter = cat;
    this.render();
  },

  setStockFilter(filter) {
    this.stockFilter = filter;
    this.render();
  },

  // Carico (+) o scarico (−) rapido di 1 unità
  adjustStock(itemId, delta) {
    const item = DB.getPricebookItemById(itemId);
    if (!item) return;
    const before = Number(item.stock) || 0;
    const after = Math.max(0, +(before + delta).toFixed(2));
    if (after === before) {
      App.showToast('La scorta è già a zero.', 'info');
      return;
    }
    item.stock = after;
    DB.savePricebookItem(item);
    DB.logStockMovement({
      materialId: item.id,
      materialName: item.description,
      delta: +(after - before).toFixed(2),
      reason: delta > 0 ? 'carico' : 'scarico'
    });
    this.render();
    App.showToast(`${item.description}: ${after.toLocaleString('it-IT')} ${item.unit || 'pz'}`, 'success');
  },

  openModal(itemId = null) {
    if (!App.requirePro('Il listino voci e materiali')) return;
    const modal = document.getElementById('pricebook-modal');
    if (!modal) return;

    const item = itemId ? DB.getPricebookItemById(itemId) : {
      id: '',
      category: 'Manodopera',
      description: '',
      price: 50,
      vat: 22,
      unit: 'pz',
      stock: null,
      minStock: 0
    };

    document.getElementById('pb-modal-title').textContent = itemId ? 'Modifica Voce Listino' : 'Nuova Voce Listino';
    document.getElementById('pb-id').value = item.id || '';
    document.getElementById('pb-description').value = item.description || '';
    document.getElementById('pb-price').value = item.price || 0;
    document.getElementById('pb-vat').value = item.vat !== undefined ? item.vat : 22;

    // Magazzino
    const unitEl = document.getElementById('pb-unit');
    if (unitEl) unitEl.value = item.unit || 'pz';
    const stockEl = document.getElementById('pb-stock');
    if (stockEl) stockEl.value = (item.stock === null || item.stock === undefined) ? '' : item.stock;
    const minEl = document.getElementById('pb-min-stock');
    if (minEl) minEl.value = item.minStock !== undefined ? item.minStock : 0;

    // Popola il menu a discesa delle categorie (dalle voci esistenti)
    const selectedCat = (item.category || 'Manodopera').trim();
    const existing = [...new Set(DB.getPricebook().map(i => (i.category || 'Generale').trim()).filter(Boolean))];
    const allCats = [...new Set([...existing, selectedCat].filter(Boolean))];
    const select = document.getElementById('pb-category-select');
    select.innerHTML = `<option value="">Seleziona categoria...</option>` +
      allCats.map(c => `<option value="${escapeHtml(c)}" ${c === selectedCat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('') +
      `<option value="__new__">➕ Nuova categoria...</option>`;

    const newInput = document.getElementById('pb-category-new');
    newInput.value = '';
    newInput.classList.add('hidden');

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  // Mostra/nasconde il campo per la nuova categoria
  toggleNewCategory() {
    const select = document.getElementById('pb-category-select');
    const newInput = document.getElementById('pb-category-new');
    if (select.value === '__new__') {
      newInput.classList.remove('hidden');
      newInput.focus();
    } else {
      newInput.classList.add('hidden');
    }
  },

  closeModal() {
    const modal = document.getElementById('pricebook-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  saveFromModal(event) {
    event.preventDefault();
    const id = document.getElementById('pb-id').value;
    const description = document.getElementById('pb-description').value.trim();
    if (!description) {
      App.showToast('Inserisci una descrizione per la voce', 'error');
      return;
    }

    // Categoria: dal menu a discesa oppure dalla nuova categoria inserita
    const select = document.getElementById('pb-category-select');
    let category = '';
    if (select.value === '__new__') {
      category = document.getElementById('pb-category-new').value.trim();
    } else {
      category = select.value.trim();
    }
    if (!category) {
      App.showToast('Seleziona o inserisci una categoria', 'error');
      return;
    }

    const stockInput = document.getElementById('pb-stock');
    const stockRaw = stockInput ? stockInput.value.trim() : '';
    const prevItem = id ? DB.getPricebookItemById(id) : null;
    const newStock = stockRaw === '' ? null : Math.max(0, parseFloat(stockRaw.replace(',', '.')) || 0);

    const item = {
      id: id || undefined,
      category: category || 'Generale',
      description,
      price: Number(document.getElementById('pb-price').value) || 0,
      vat: Number(document.getElementById('pb-vat').value),
      unit: (document.getElementById('pb-unit') && document.getElementById('pb-unit').value) || 'pz',
      stock: newStock,
      minStock: Math.max(0, Number(document.getElementById('pb-min-stock') && document.getElementById('pb-min-stock').value) || 0)
    };

    // Se la giacenza è cambiata a mano dal form, registra il movimento
    if (newStock !== null) {
      const prevStock = prevItem && prevItem.stock !== null && prevItem.stock !== undefined ? Number(prevItem.stock) : null;
      const delta = prevStock === null ? newStock : +(newStock - prevStock).toFixed(2);
      if (delta !== 0) {
        DB.logStockMovement({
          materialId: id || '',
          materialName: description,
          delta,
          reason: id ? 'rettifica' : 'carico'
        });
      }
    }

    DB.savePricebookItem(item);
    this.closeModal();
    this.render();
    App.showToast('Voce salvata nel listino!', 'success');
  },

  deleteItem(id) {
    if (confirm('Vuoi rimuovere questa voce dal listino?')) {
      DB.deletePricebookItem(id);
      this.render();
      App.showToast('Voce rimossa dal listino', 'info');
    }
  },

  // ============ COMANDI VOCALI ============

  openVoiceModal() {
    if (!App.requirePro('I comandi vocali del listino')) return;
    const modal = document.getElementById('pb-voice-modal');
    if (!modal) return;
    const ta = document.getElementById('pb-voice-text');
    if (ta) ta.value = '';
    const st = document.getElementById('pb-voice-status');
    if (st) st.textContent = 'Tocca il microfono e parla';
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    if (window.lucide) lucide.createIcons();
  },

  closeVoiceModal() {
    const modal = document.getElementById('pb-voice-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  },

  useExample(text) {
    const ta = document.getElementById('pb-voice-text');
    if (ta) { ta.value = text; ta.focus(); }
  },

  async startVoice() {
    const st = document.getElementById('pb-voice-status');
    const btn = document.getElementById('pb-voice-btn');
    try {
      if (st) st.textContent = 'In ascolto…';
      if (btn) btn.classList.add('opacity-70');
      const text = await Speech.listen();
      const ta = document.getElementById('pb-voice-text');
      if (ta) ta.value = text || '';
      if (st) st.textContent = text ? 'Comando riconosciuto — controlla e tocca Applica' : 'Non ho capito, riprova';
    } catch (e) {
      if (st) st.textContent = e.message || 'Errore vocale';
      App.showToast(e.message || 'Errore vocale', 'error');
    } finally {
      if (btn) btn.classList.remove('opacity-70');
    }
  },

  applyVoiceCommand() {
    const ta = document.getElementById('pb-voice-text');
    const text = ((ta && ta.value) || '').trim();
    if (!text) { App.showToast('Nessun comando da applicare', 'error'); return; }
    const cmd = this.parseCommand(text);
    if (!cmd) { App.showToast('Comando non riconosciuto. Tocca un esempio.', 'error'); return; }
    this.executeCommand(cmd);
  },

  // Interpreta il testo in un'operazione
  parseCommand(raw) {
    const t = String(raw).toLowerCase().replace(/,/g, '.').replace(/\s+/g, ' ').trim();
    const n = (s) => parseFloat(String(s).replace(/[^0-9.]/g, '')) || 0;
    const isNeg = (verb) => /riduci|diminuisci|abbassa|sconta/.test(verb);

    // IVA a tutte
    let m = t.match(/iva\s*(\d+(?:\.\d+)?)\s*%?[\s\S]*(tutte|tutti)/);
    if (m) return { type: 'vatAll', vat: n(m[1]) };

    // Percentuale su una categoria
    m = t.match(/(aumenta|incrementa|riduci|diminuisci|abbassa|sconta)[\s\S]*?(\d+(?:\.\d+)?)\s*%[\s\S]*?categoria\s+([a-zàèéìòù\s]+)/);
    if (m) return { type: 'percentCategory', delta: isNeg(m[1]) ? -n(m[2]) : n(m[2]), category: m[3].trim() };

    // Percentuale su tutte
    m = t.match(/(aumenta|incrementa|riduci|diminuisci|abbassa|sconta)[\s\S]*?(\d+(?:\.\d+)?)\s*%/);
    if (m) return { type: 'percentAll', delta: isNeg(m[1]) ? -n(m[2]) : n(m[2]) };

    // Elimina voce
    m = t.match(/elimina\s+(?:la\s+)?voce\s+(.+)/);
    if (m) return { type: 'delete', query: m[1].trim() };

    // Rinomina
    m = t.match(/rinomina\s+(?:la\s+)?voce\s+(.+?)\s+in\s+(.+)/);
    if (m) return { type: 'rename', from: m[1].trim(), to: m[2].trim() };

    // Aggiungi voce
    m = t.match(/aggiungi\s+(?:la\s+)?voce\s+(.+?)\s+a\s+(\d+(?:\.\d+)?)\s*(?:euro|€)?(?:.*iva\s*(\d+(?:\.\d+)?))?/);
    if (m) return { type: 'add', description: m[1].trim(), price: n(m[2]), vat: m[3] ? n(m[3]) : 22 };

    // Imposta prezzo di una voce
    m = t.match(/prezzo\s+(?:di|della|del)?\s*(.+?)\s+a\s+(\d+(?:\.\d+)?)\s*(?:euro|€)?/);
    if (m) return { type: 'setPrice', query: m[1].trim(), price: n(m[2]) };

    return null;
  },

  executeCommand(cmd) {
    const items = DB.getPricebook();
    const findItem = (q) => items.find(i => (i.description || '').toLowerCase().includes(String(q).toLowerCase()));
    const done = (msg) => { this.closeVoiceModal(); this.render(); App.showToast(msg, 'success'); };

    if (cmd.type === 'percentAll') {
      if (!items.length) { App.showToast('Il listino è vuoto', 'info'); return; }
      if (!confirm(`Modificare il prezzo di TUTTE le ${items.length} voci del ${cmd.delta > 0 ? '+' : ''}${cmd.delta}%?`)) return;
      items.forEach(i => { i.price = Math.max(0, +(Number(i.price || 0) * (1 + cmd.delta / 100)).toFixed(2)); DB.savePricebookItem(i); });
      done(`Prezzi ${cmd.delta > 0 ? 'aumentati' : 'ridotti'} del ${Math.abs(cmd.delta)}% (${items.length} voci)`);
      return;
    }

    if (cmd.type === 'percentCategory') {
      const cat = cmd.category.toLowerCase();
      const subset = items.filter(i => (i.category || 'Generale').toLowerCase().includes(cat));
      if (!subset.length) { App.showToast(`Nessuna voce nella categoria "${cmd.category}"`, 'error'); return; }
      if (!confirm(`Modificare ${subset.length} voci della categoria "${cmd.category}" del ${cmd.delta > 0 ? '+' : ''}${cmd.delta}%?`)) return;
      subset.forEach(i => { i.price = Math.max(0, +(Number(i.price || 0) * (1 + cmd.delta / 100)).toFixed(2)); DB.savePricebookItem(i); });
      done(`Prezzi categoria "${cmd.category}" ${cmd.delta > 0 ? 'aumentati' : 'ridotti'} del ${Math.abs(cmd.delta)}%`);
      return;
    }

    if (cmd.type === 'vatAll') {
      if (!items.length) { App.showToast('Il listino è vuoto', 'info'); return; }
      if (!confirm(`Applicare IVA ${cmd.vat}% a tutte le ${items.length} voci?`)) return;
      items.forEach(i => { i.vat = cmd.vat; DB.savePricebookItem(i); });
      done(`IVA ${cmd.vat}% applicata a ${items.length} voci`);
      return;
    }

    if (cmd.type === 'delete') {
      const item = findItem(cmd.query);
      if (!item) { App.showToast(`Voce "${cmd.query}" non trovata`, 'error'); return; }
      if (!confirm(`Eliminare la voce "${item.description}"?`)) return;
      DB.deletePricebookItem(item.id);
      done('Voce eliminata');
      return;
    }

    if (cmd.type === 'rename') {
      const item = findItem(cmd.from);
      if (!item) { App.showToast(`Voce "${cmd.from}" non trovata`, 'error'); return; }
      item.description = cmd.to;
      DB.savePricebookItem(item);
      done('Voce rinominata');
      return;
    }

    if (cmd.type === 'setPrice') {
      const item = findItem(cmd.query);
      if (!item) { App.showToast(`Voce "${cmd.query}" non trovata`, 'error'); return; }
      item.price = cmd.price;
      DB.savePricebookItem(item);
      done(`Prezzo di "${item.description}" impostato a € ${cmd.price.toFixed(2)}`);
      return;
    }

    if (cmd.type === 'add') {
      if (!cmd.description) { App.showToast('Descrizione mancante', 'error'); return; }
      DB.savePricebookItem({ category: 'Generale', description: cmd.description, price: cmd.price, vat: cmd.vat });
      done('Voce aggiunta al listino');
      return;
    }

    App.showToast('Comando non riconosciuto', 'error');
  }
};
