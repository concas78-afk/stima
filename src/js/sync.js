/**
 * Stima - Modulo Sincronizzazione Cloud
 * Sincronizza i dati locali (localStorage) con Supabase, per usarli su più
 * dispositivi. Usa un singolo blob JSON per utente (semplice e robusto).
 */

import { Supabase } from './supabase.js';
import { DB } from './db.js';
import { escapeHtml } from './config.js';

let _pushTimer = null;

export const Sync = {
  // ───────────────────────────────────────────────────────────────
  // Team: se attivo, i dati vengono condivisi con i collaboratori
  // ───────────────────────────────────────────────────────────────
  getTeam() {
    try {
      return JSON.parse(localStorage.getItem('quickcraft_workspace') || 'null');
    } catch (e) {
      return null;
    }
  },

  setTeam(team) {
    if (team) localStorage.setItem('quickcraft_workspace', JSON.stringify(team));
    else localStorage.removeItem('quickcraft_workspace');
  },

  isTeamActive() {
    const t = this.getTeam();
    return !!(t && t.workspaceId);
  },

  // True se c'è un utente autenticato
  async isLoggedIn() {
    return !!(await Supabase.getUser());
  },

  // ───────────────────────────────────────────────────────────────
  // PUSH: salva i dati locali nel cloud (sovrascrive)
  // ───────────────────────────────────────────────────────────────
  async pushAll() {
    const client = await Supabase.getClient();
    if (!client) return { ok: false, message: 'Backend non configurato' };
    const user = await Supabase.getUser();
    if (!user) return { ok: false, message: 'Non autenticato' };

    const backup = DB.exportBackup();
    const team = this.getTeam();
    if (team && team.workspaceId) {
      const res = await Supabase.pushWorkspaceData(JSON.parse(backup));
      if (!res.ok) return { ok: false, message: res.reason || 'Errore sincronizzazione team' };
      return { ok: true, team: true };
    }
    const { error } = await client
      .from('user_data')
      .upsert({
        profile_id: user.id,
        data: JSON.parse(backup),
        updated_at: new Date().toISOString(),
      });

    if (error) return { ok: false, message: error.message };
    return { ok: true };
  },

  // ───────────────────────────────────────────────────────────────
  // PULL: scarica i dati dal cloud e li importa in locale
  // ───────────────────────────────────────────────────────────────
  async pullAll() {
    const client = await Supabase.getClient();
    if (!client) return { ok: false, message: 'Backend non configurato' };
    const user = await Supabase.getUser();
    if (!user) return { ok: false, message: 'Non autenticato' };

    const team = this.getTeam();
    if (team && team.workspaceId) {
      const data = await Supabase.pullWorkspaceData();
      if (!data) return { ok: false, message: 'Nessun dato del team nel cloud' };
      return DB.importBackup(JSON.stringify(data));
    }

    const { data, error } = await client
      .from('user_data')
      .select('data')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    if (!data || !data.data) return { ok: false, message: 'Nessun dato nel cloud' };

    return DB.importBackup(JSON.stringify(data.data));
  },

  // ───────────────────────────────────────────────────────────────
  // Sincronizzazione all'accesso: scarica dal cloud; se il cloud è
  // vuoto (nuovo account), carica i dati locali.
  // Ritorna { changed } per sapere se i dati locali sono cambiati.
  // ───────────────────────────────────────────────────────────────
  async syncOnLogin() {
    const client = await Supabase.getClient();
    if (!client) return { changed: false, source: 'none' };
    const user = await Supabase.getUser();
    if (!user) return { changed: false, source: 'none' };

    // Team attivo: i dati condivisi del team hanno priorità
    let team = this.getTeam();
    if (!team || !team.workspaceId) {
      // Recupera l'eventuale team dell'account (es. altro dispositivo)
      const ws = await Supabase.myWorkspace();
      if (ws && ws.ok && ws.member) {
        this.setTeam({ workspaceId: ws.workspace_id, name: ws.name, inviteCode: ws.invite_code, role: ws.role });
        team = this.getTeam();
      }
    }
    if (team && team.workspaceId) {
      const tdata = await Supabase.pullWorkspaceData();
      if (tdata) {
        const res = DB.importBackup(JSON.stringify(tdata));
        if (res.ok) return { changed: true, source: 'team' };
      }
      const pushed = await this.pushAll();
      return { changed: false, source: pushed.ok ? 'team-local' : 'none' };
    }

    const { data, error } = await client
      .from('user_data')
      .select('data')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (!error && data && data.data) {
      // Se il cloud contiene ancora i dati demo, NON importarli: svuota e riallinea il cloud
      if (this._looksLikeDemo(data.data)) {
        DB.resetEmpty();
        await this.pushAll();
        return { changed: true, source: 'cloud-demo-cleared' };
      }
      const res = DB.importBackup(JSON.stringify(data.data));
      if (res.ok) return { changed: true, source: 'cloud' };
    }

    // Nessun dato utile nel cloud: carica i dati locali
    const pushed = await this.pushAll();
    return { changed: false, source: pushed.ok ? 'local' : 'none' };
  },

  // Rileva se un backup contiene ancora i dati dimostrativi
  _looksLikeDemo(backup) {
    try {
      const settings = backup.settings || {};
      const clients = Array.isArray(backup.clients) ? backup.clients : [];
      return (
        settings.ownerName === 'Marco Rossi' ||
        settings.businessName === 'Rossi Impianti & Servizi' ||
        clients.some(c => c && c.name === 'Condominio Belvedere')
      );
    } catch (e) {
      return false;
    }
  },

  // ───────────────────────────────────────────────────────────────
  // Push ritardato (debounce): chiamato dopo ogni modifica locale
  // ───────────────────────────────────────────────────────────────
  schedulePush(delay = 1500) {
    if (_pushTimer) clearTimeout(_pushTimer);
    _pushTimer = setTimeout(() => { this.pushAll(); }, delay);
  },

  // ───────────────────────────────────────────────────────────────
  // Sincronizzazione manuale (dal pulsante nelle Impostazioni)
  // ───────────────────────────────────────────────────────────────
  async manualSync() {
    const user = await Supabase.getUser();
    if (!user) {
      if (window.App) window.App.showToast('Accedi prima per sincronizzare sul cloud.', 'error');
      return;
    }
    const res = await this.pushAll();
    if (window.App) {
      window.App.showToast(
        res.ok ? 'Dati sincronizzati nel cloud ✓' : 'Errore: ' + res.message,
        res.ok ? 'success' : 'error'
      );
    }
    this.renderStatus();
  },

  // ───────────────────────────────────────────────────────────────
  // Aggiorna l'indicatore di stato cloud nella pagina Impostazioni
  // ───────────────────────────────────────────────────────────────
  async renderStatus() {
    const el = document.getElementById('sync-status');
    if (!el) return;
    if (!Supabase.isConfigured()) {
      el.innerHTML = 'Modalità locale: i dati sono salvati solo su questo dispositivo.';
      return;
    }
    const user = await Supabase.getUser();
    if (user) {
      const team = this.getTeam();
      const teamTxt = (team && team.workspaceId)
        ? ` · Team: <b>${escapeHtml(team.name || 'Il mio team')}</b>`
        : '';
      el.innerHTML = `Account connesso: <b>${escapeHtml(user.email)}</b>${teamTxt}. Le modifiche si salvano automaticamente nel cloud.`;
    } else {
      el.innerHTML = `Non hai ancora effettuato l'accesso. <a href="#" onclick="Auth.openModal();return false;" class="text-blue-600 dark:text-blue-400 font-semibold hover:underline">Accedi</a> per attivare il cloud.`;
    }
  },
};

window.Sync = Sync;
