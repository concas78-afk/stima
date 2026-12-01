// Cattura screenshot reali dell'app Stima per il video HyperFrames
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('assets');
fs.mkdirSync(OUT, { recursive: true });
const LOG = (m) => { try { fs.appendFileSync(path.resolve('capture.log'), m + '\n'); } catch (e) {} };
LOG('--- start ---');

const APP = 'http://localhost:5173';
const SB_URL = 'https://kutigdgtdyqzoofirnav.supabase.co';
const SB_KEY = 'sb_publishable_9E28lb11-_Wo4ZmB2YNvTQ_OUaXT2Vh';

async function rpc(fn, body) {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${await res.text()}`);
  return res.json();
}

const browser = await chromium.connectOverCDP('http://localhost:9222');
LOG('cdp ok');
const context = browser.contexts()[0] || await browser.newContext();
const page = await context.newPage();
page.setDefaultTimeout(25000);
LOG('page ok');

const cdp = await context.newCDPSession(page);
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 430, height: 932, deviceScaleFactor: 3, mobile: true
});
LOG('metrics ok');

await page.addInitScript(() => {
  localStorage.setItem('quickcraft_consent', 'true');
  localStorage.setItem('quickcraft_onboarding_done', 'true');
  localStorage.setItem('quickcraft_tips_off', 'true');
  localStorage.setItem('quickcraft_coach_off', 'true');
});

const wait = (ms) => page.waitForTimeout(ms);

async function snap(file, keepScroll = false) {
  try { await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }); } catch (e) {}
  if (!keepScroll) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await wait(250);
  }
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(OUT, file), Buffer.from(data, 'base64'));
  LOG('shot ' + file);
}

await page.goto(APP, { waitUntil: 'domcontentloaded' });
LOG('app loaded');
await wait(1500);

// Durante le riprese disattiva la sincronizzazione cloud:
// altrimenti i dati demo vengono sovrascritti dai dati reali dell'account.
await page.evaluate(() => {
  if (window.Sync) {
    Sync.pushAll = async () => ({ ok: true });
    Sync.pullAll = async () => ({ ok: false });
    Sync.syncOnLogin = async () => ({ changed: false, source: 'capture' });
    Sync.schedulePush = () => {};
    Sync.manualSync = async () => {};
  }
});
LOG('sync disabled');

LOG('seeding');
await page.evaluate(() => {
  DB.resetDemo();
  const s = DB.getSettings();
  DB.saveSettings({
    ...s,
    businessName: 'Impianti Rossi',
    ownerName: 'Marco',
    phone: '+39 340 123 4567',
    email: 'info@impiantirossi.it',
    city: 'Milano',
    province: 'MI'
  });

  const items = DB.getPricebook();
  const plan = [
    { stock: 24, minStock: 5, unit: 'm' },
    { stock: 2, minStock: 3, unit: 'conf' },
    { stock: 18, minStock: 4, unit: 'pz' },
    { stock: 9, minStock: 2, unit: 'pz' },
    { stock: 40, minStock: 10, unit: 'm' }
  ];
  items.forEach((it, i) => {
    if (plan[i]) {
      it.stock = plan[i].stock;
      it.minStock = plan[i].minStock;
      it.unit = plan[i].unit;
      DB.savePricebookItem(it);
    }
  });

  DB.setRunningTimer(null);
  DB.getTimelogs().forEach(l => DB.deleteTimelog(l.id));
  DB.saveTimelog({ description: 'Posa impianto bagno', seconds: 5400, rate: 40, billable: true, date: DB.localDate(0) });
  DB.saveTimelog({ description: 'Sopralluogo e misure', seconds: 2700, rate: 40, billable: true, date: DB.localDate(-1) });
  DB.saveTimelog({ description: 'Montaggio sanitari', seconds: 3900, rate: 40, billable: true, date: DB.localDate(-2) });

  const quotes = DB.getQuotes();
  quotes.slice(0, 3).forEach((q, i) => {
    q.invoiceNumber = `FAT-2026-00${i + 1}`;
    if (i === 0) q.status = 'Saldato';
    DB.saveQuote(q);
  });

  const client = DB.getClients()[0];
  if (client) {
    DB.saveQuote({
      number: 'PREV-2026-030',
      clientId: client.id,
      date: DB.localDate(-20),
      dueDate: DB.localDate(2),
      status: 'Inviato',
      items: [{ description: 'Rifacimento impianto bagno', quantity: 1, price: 1200, vat: 22 }],
      discount: 0
    });
  }

  // Materiali con scorte per la scena magazzino
  DB.savePricebookItem({ category: 'Materiali', description: 'Tubo rame 15 mm', price: 8.5, vat: 22, unit: 'm', stock: 24, minStock: 5 });
  DB.savePricebookItem({ category: 'Materiali', description: 'Guaina bituminosa', price: 25, vat: 22, unit: 'conf', stock: 2, minStock: 3 });
  DB.savePricebookItem({ category: 'Materiali', description: 'Rubinetto miscelatore', price: 65, vat: 22, unit: 'pz', stock: 6, minStock: 2 });
  DB.savePricebookItem({ category: 'Materiali', description: 'Silicone sanitario', price: 6, vat: 22, unit: 'pz', stock: 1, minStock: 4 });
});
LOG('seeded');

async function shot(tab, file, scrollSelector) {
  await page.evaluate((t) => {
    App.switchTab(t);
    if (window.App && App.closeTip) App.closeTip();
    window.scrollTo(0, 0);
  }, tab);
  await wait(800);
  if (scrollSelector) {
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.scrollIntoView({ block: 'center' });
    }, scrollSelector);
    await wait(600);
  }
  await snap(file);
}

await shot('dashboard', 'app_dashboard.png');
await shot('quotes', 'app_quotes.png');
// timer attivo per la schermata Tempo & Ore
await page.evaluate(() => {
  const q = DB.getQuotes()[0];
  DB.setRunningTimer({
    description: 'Posa impianto bagno',
    quoteId: q ? q.id : '',
    rate: 40,
    startedAt: new Date(Date.now() - 84 * 60000).toISOString()
  });
});
await shot('time', 'app_time.png');
// Magazzino: solo materiali con scorte, tabella scrollata sulla colonna Scorte
await page.evaluate(() => {
  App.switchTab('pricebook');
  if (window.App && App.closeTip) App.closeTip();
  PricebookModule.setCategory('Materiali');
});
await wait(900);
await page.evaluate(() => {
  const el = Array.from(document.querySelectorAll('#pricebook-view .overflow-x-auto'))
    .find(e => e.querySelector('table'));
  if (el) el.scrollLeft = el.scrollWidth;
});
await wait(500);
await snap('app_stock.png');
await shot('invoices', 'app_invoices.png');
await shot('agenda', 'app_agenda.png');

LOG('scadenze');
await page.evaluate(() => App.switchTab('dashboard'));
await wait(800);
await page.evaluate(() => {
  const h = Array.from(document.querySelectorAll('h3')).find(n => n.textContent.trim() === 'Scadenze');
  if (h) h.scrollIntoView({ block: 'center' });
});
await wait(600);
await snap('app_scadenze.png', true);
LOG('shot app_scadenze.png');

LOG('accept page');
const quotePayload = {
  businessName: 'Impianti Rossi',
  ownerName: 'Marco Rossi',
  phone: '+39 340 123 4567',
  email: 'info@impiantirossi.it',
  number: 'PREV-2026-014',
  date: '01/12/2026',
  dueDate: '31/12/2026',
  clientName: 'Sig.ra Laura Bianchi',
  clientCompany: '',
  clientAddress: 'Via Verdi 12, Milano',
  items: [
    { description: 'Rifacimento impianto bagno', quantity: 1, price: 850, vat: 22 },
    { description: 'Sanitari e rubinetteria', quantity: 1, price: 420, vat: 22 },
    { description: 'Manodopera specializzata', quantity: 12, price: 40, vat: 22 }
  ],
  subtotal: 1750,
  vatTotal: 385,
  grandTotal: 2135,
  notes: 'Preventivo valido 30 giorni. Acconto 30% alla conferma.'
};

const rawToken = await rpc('create_shared_quote', { p_quote: quotePayload });
const acceptToken = String(rawToken).replace(/"/g, '');
LOG('token ' + acceptToken);

await page.goto(`${APP}/accetta.html?token=${acceptToken}`, { waitUntil: 'domcontentloaded' });
LOG('accept loaded');
await wait(1500);
await snap('pub_accept_top.png');
LOG('shot pub_accept_top.png');

await page.evaluate(() => {
  const c = document.getElementById('sign');
  if (c) c.scrollIntoView({ block: 'center' });
  const s = document.getElementById('signer');
  if (s) s.value = 'Laura Bianchi';
});
await wait(600);
const box = await page.locator('#sign').boundingBox();
if (box) {
  const pts = [[0.08, 0.55], [0.16, 0.38], [0.24, 0.62], [0.33, 0.45], [0.42, 0.58], [0.52, 0.36], [0.63, 0.52], [0.74, 0.42], [0.85, 0.55], [0.92, 0.46]];
  await page.mouse.move(box.x + box.width * pts[0][0], box.y + box.height * pts[0][1]);
  await page.mouse.down();
  for (const [fx, fy] of pts) {
    await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy, { steps: 3 });
  }
  await page.mouse.up();
}
await wait(400);
await snap('pub_accept_sign.png', true);

// secondo scatto: blocco firma in alto, così resta visibile nel video
await page.evaluate(() => {
  const card = document.getElementById('sign') && document.getElementById('sign').closest('.card');
  if (card) card.scrollIntoView({ block: 'start' });
  const s = document.getElementById('signer');
  if (s) s.value = 'Laura Bianchi';
});
await wait(600);
const box2 = await page.locator('#sign').boundingBox();
if (box2) {
  const pts = [[0.08, 0.55], [0.16, 0.38], [0.24, 0.62], [0.33, 0.45], [0.42, 0.58], [0.52, 0.36], [0.63, 0.52], [0.74, 0.42], [0.85, 0.55], [0.92, 0.46]];
  await page.mouse.move(box2.x + box2.width * pts[0][0], box2.y + box2.height * pts[0][1]);
  await page.mouse.down();
  for (const [fx, fy] of pts) {
    await page.mouse.move(box2.x + box2.width * fx, box2.y + box2.height * fy, { steps: 3 });
  }
  await page.mouse.up();
}
await wait(400);
await snap('pub_accept_sign2.png', true);
LOG('shot pub_accept_sign.png');

LOG('booking page');
const bookingCfg = {
  businessName: 'Impianti Rossi',
  ownerName: 'Marco Rossi',
  phone: '+39 340 123 4567',
  email: 'info@impiantirossi.it',
  slotMinutes: 60,
  startTime: '09:00',
  endTime: '18:00',
  days: [1, 2, 3, 4, 5],
  horizonDays: 14,
  leadDays: 1
};
const pageRes = await rpc('save_booking_page', { p_token: '', p_config: bookingCfg, p_busy: [] });
const bookingToken = pageRes.token;
await page.goto(`${APP}/prenota.html?t=${bookingToken}`, { waitUntil: 'domcontentloaded' });
LOG('booking loaded');
await wait(1500);
await snap('pub_booking.png');
LOG('shot pub_booking.png');

await page.close();
LOG('--- done ---');
console.log('OK: screenshot salvati in', OUT);
console.log('Token test accettazione:', acceptToken, '| prenotazione:', bookingToken);
process.exit(0);
