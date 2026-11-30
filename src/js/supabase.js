/**
 * Stima - Client Supabase (backend cloud)
 * Collega l'app al backend Supabase per: login, sincronizzazione cloud,
 * invio fatture elettroniche e attivazione Pro automatica.
 *
 * L'app continua a funzionare in modalità locale (localStorage) se le chiavi
 * non sono configurate in APP_CONFIG.supabase. Non serve installare nulla
 * finché non attivi il backend.
 */

import { APP_CONFIG } from './config.js';

let _client = null;
let _initError = null;

export const Supabase = {
  // ───────────────────────────────────────────────────────────────
  // Indica se il backend è configurato (URL + anon key presenti)
  // ───────────────────────────────────────────────────────────────
  isConfigured() {
    return !!(APP_CONFIG.supabase?.url && APP_CONFIG.supabase?.anonKey);
  },

  // ───────────────────────────────────────────────────────────────
  // Crea (una sola volta) il client Supabase.
  // Ritorna null se non configurato o se il pacchetto non è installato.
  // ───────────────────────────────────────────────────────────────
  async getClient() {
    if (!this.isConfigured()) return null;
    if (_client) return _client;
    try {
      const { createClient } = await import('@supabase/supabase-js');
      _client = createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    } catch (e) {
      _initError = e;
      console.warn('Supabase: pacchetto non installato. Esegui "npm install @supabase/supabase-js".', e);
      return null;
    }
    return _client;
  },

  // ───────────────────────────────────────────────────────────────
  // Autenticazione
  // ───────────────────────────────────────────────────────────────
  async signUp(email, password) {
    const client = await this.getClient();
    if (!client) return { error: new Error('Backend non configurato') };
    return client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
  },

  async signIn(email, password) {
    const client = await this.getClient();
    if (!client) return { error: new Error('Backend non configurato') };
    return client.auth.signInWithPassword({ email, password });
  },

  async signOut() {
    const client = await this.getClient();
    if (!client) return;
    await client.auth.signOut();
  },

  async getUser() {
    const client = await this.getClient();
    if (!client) return null;
    const { data } = await client.auth.getUser();
    return data?.user || null;
  },

  // ───────────────────────────────────────────────────────────────
  // Invio fattura elettronica allo SDI (tramite Edge Function).
  // La Edge Function custodisce la chiave segreta del provider FE.
  // ───────────────────────────────────────────────────────────────
  async sendInvoice(quoteId, xml) {
    const client = await this.getClient();
    if (!client) return { ok: false, message: 'Backend non configurato' };
    const { data, error } = await client.functions.invoke('send-invoice', {
      body: { quoteId, xml },
    });
    if (error) return { ok: false, message: error.message };
    return data || { ok: false, message: 'Nessuna risposta dal server' };
  },

  // ───────────────────────────────────────────────────────────────
  // Stato del piano (Pro / free) dell'utente corrente
  // ───────────────────────────────────────────────────────────────
  async getSubscription() {
    const client = await this.getClient();
    if (!client) return null;
    const user = (await client.auth.getUser()).data.user;
    if (!user) return null;
    const { data } = await client
      .from('subscriptions')
      .select('*')
      .eq('profile_id', user.id)
      .single();
    return data;
  },

  // Richiede un "posto" nella promo di lancio (contatore atomico su Supabase).
  async claimLaunchPromo() {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'offline' };
    try {
      const { data, error } = await client.rpc('claim_launch_promo');
      if (error) return { ok: false, reason: error.message };
      const position = typeof data === 'number' ? data : (data && data.position) || 0;
      return { ok: true, position };
    } catch (e) {
      return { ok: false, reason: e.message };
    }
  },

  // ─────────── Preventivi condivisi (accettazione via link) ───────────
  async createSharedQuote(snapshot) {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'Backend non configurato' };
    const { data, error } = await client.rpc('create_shared_quote', { p_quote: snapshot });
    if (error) return { ok: false, reason: error.message };
    return { ok: true, token: data };
  },

  async getSharedQuote(token) {
    const client = await this.getClient();
    if (!client) return null;
    const { data, error } = await client.rpc('get_shared_quote', { p_token: token });
    if (error) return null;
    return data;
  },

  // Verifica se le funzioni di accettazione online sono state installate.
  // Ritorna true se il backend risponde (anche con preventivo inesistente).
  async testSharedBackend() {
    const client = await this.getClient();
    if (!client) return false;
    try {
      const { error } = await client.rpc('get_shared_quote', { p_token: 'ping' });
      if (!error) return true;
      return !/PGRST202|Could not find the function|schema cache/i.test(error.message || '');
    } catch (e) {
      return false;
    }
  },

  isSharedBackendMissing(reason) {
    return /PGRST202|Could not find the function|schema cache|does not exist/i.test(String(reason || ''));
  },

  // Verifica se la promo di lancio è installata (lettura, non consuma posti)
  async testPromoBackend() {
    const client = await this.getClient();
    if (!client) return false;
    try {
      const { error } = await client.rpc('promo_status');
      if (!error) return true;
      return !/PGRST202|Could not find the function|schema cache/i.test(error.message || '');
    } catch (e) {
      return false;
    }
  },

  // ─────────── Prenotazione online ───────────
  async saveBookingPage(token, config, busy) {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'Backend non configurato' };
    const { data, error } = await client.rpc('save_booking_page', {
      p_token: token || '',
      p_config: config || {},
      p_busy: busy || []
    });
    if (error) return { ok: false, reason: error.message };
    return { ok: true, token: data && data.token, admin_token: data && data.admin_token };
  },

  async getBookingRequests(token, adminToken) {
    const client = await this.getClient();
    if (!client) return [];
    const { data, error } = await client.rpc('get_booking_requests', {
      p_token: token,
      p_admin_token: adminToken
    });
    if (error) return [];
    return Array.isArray(data) ? data : [];
  },

  async resolveBookingRequest(token, adminToken, id, status) {
    const client = await this.getClient();
    if (!client) return false;
    const { data, error } = await client.rpc('resolve_booking_request', {
      p_token: token,
      p_admin_token: adminToken,
      p_id: id,
      p_status: status
    });
    if (error) return false;
    return !!data;
  },

  async testBookingBackend() {
    const client = await this.getClient();
    if (!client) return false;
    try {
      const { error } = await client.rpc('get_booking_page', { p_token: 'ping' });
      if (!error) return true;
      return !/PGRST202|Could not find the function|schema cache/i.test(error.message || '');
    } catch (e) {
      return false;
    }
  },

  // ─────────── Team / multiutente ───────────
  async createWorkspace(name) {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'offline' };
    const { data, error } = await client.rpc('create_workspace', { p_name: name || '' });
    if (error) return { ok: false, reason: error.message };
    return data || { ok: false, reason: 'no_data' };
  },

  async joinWorkspace(code) {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'offline' };
    const { data, error } = await client.rpc('join_workspace', { p_code: code || '' });
    if (error) return { ok: false, reason: error.message };
    return data || { ok: false, reason: 'no_data' };
  },

  async myWorkspace() {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'offline' };
    const { data, error } = await client.rpc('my_workspace');
    if (error) return { ok: false, reason: error.message };
    return data || { ok: true, member: false };
  },

  async leaveWorkspace() {
    const client = await this.getClient();
    if (!client) return false;
    const { data, error } = await client.rpc('leave_workspace');
    if (error) return false;
    return !!data;
  },

  async regenerateInviteCode() {
    const client = await this.getClient();
    if (!client) return null;
    const { data, error } = await client.rpc('regenerate_invite_code');
    if (error) return null;
    return data;
  },

  async pushWorkspaceData(data) {
    const client = await this.getClient();
    if (!client) return { ok: false, reason: 'offline' };
    const { data: res, error } = await client.rpc('push_workspace_data', { p_data: data });
    if (error) return { ok: false, reason: error.message };
    return { ok: !!res };
  },

  async pullWorkspaceData() {
    const client = await this.getClient();
    if (!client) return null;
    const { data, error } = await client.rpc('pull_workspace_data');
    if (error) return null;
    return data;
  },

  async testTeamBackend() {
    const client = await this.getClient();
    if (!client) return false;
    try {
      const { error } = await client.rpc('my_workspace');
      if (!error) return true;
      return !/PGRST202|Could not find the function|schema cache/i.test(error.message || '');
    } catch (e) {
      return false;
    }
  },
};

// Espone come globale per compatibilità con gli handler inline
window.Supabase = Supabase;
