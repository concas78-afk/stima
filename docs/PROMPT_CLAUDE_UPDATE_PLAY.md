# 🤖 Prompt per Claude in Chrome — Aggiornare la release su Google Play

> Copia tutto il blocco qui sotto e incollalo in Claude in Chrome (già loggato nel Play Console).

---

```
Sei in Claude in Chrome e mi aiuti ad AGGIORNARE una release già caricata sul Google Play Console.
Sono già loggato nel Play Console.

CONTESTO
- App: Stima
- Devo sostituire la versione precedente con una NUOVA versione (versionCode 12, versionName 1.0.11).
- Il file da caricare è:
  C:\Users\claudio\OneDrive - Polizia di Stato\Desktop\Stima - File Play Store\Stima-1.0.11.aab
- Contiene diverse correzioni: avvio con dati puliti (niente dati demo), barra di navigazione Android,
  login/cloud riattivato, pulsanti WhatsApp/Email sempre visibili e spunta "Lavoro eseguito".

REGOLE IMPORTANTI
1. Non inviare MAI in revisione (né premere "Pubblica" / "Invia in revisione") senza la mia
   conferma esplicita. Fermati sempre e chiedimi.
2. Per l'upload del file: tu non puoi selezionare file dal mio PC. Quando arrivi al campo di
   upload, fermati e dimmi ESATTAMENTE quale file selezionare; lo carico io manualmente.
3. Procedi un passo alla volta, mostrandomi cosa fai e chiedendomi conferma prima di ogni
   azione importante.
4. Se compare un errore (es. "versionCode già utilizzato", "bundle non valido"), fermati e
   spiegami cosa dice, senza inventare soluzioni.

PROCEDURA
1. Vai su play.google.com/console e apri l'app "Stima".
2. Vai nella sezione dove avevo caricato la release precedente:
   - Se era in "Produzione" → Produzione → Release
   - Se era in un'altra traccia (Test interno / Test chiuso) → vai lì
3. Apri la release in bozza (draft) in modifica.
   - Se non c'è una bozza: "Crea nuova release".
4. Nella sezione "Bundle dell'app" (App bundle):
   - Se c'è già il vecchio AAB, scegli di SOSTITUIRLO / AGGIORNARLO (se chiede di scartare
     la bozza, chiedimi prima).
   - Fermati e dimmi di selezionare questo file:
     C:\Users\claudio\OneDrive - Polizia di Stato\Desktop\Stima - File Play Store\Stima-1.0.11.aab
5. Verifica che il Play Console mostri:
   - versionCode: 12
   - versionName: 1.0.11
   (Se mostra ancora 1 / 1.0, dimmelo: significa che è stato caricato il file vecchio.)
6. Nelle "Note di rilascio" (release notes) scrivi:
   "Novità: comandi vocali per Listino e Agenda (anche con microfono del telefono), modifica voci e appuntamenti a voce. Incluse le migliorie precedenti."
7. Salva (Save).
8. NON inviare in revisione. Mostrami un riepilogo di cosa manca e aspetta la mia conferma
   esplicita prima di procedere.

NOTE
- Se la release precedente era già stata inviata in revisione o pubblicata, potrebbe servire
  creare una NUOVA release (non modificare quella pubblicata). In quel caso spiegami e chiedimi.
- Se il Play Console chiede di "rivedere" o "confermare" qualcosa, mostrami la schermata.
- Se compare la richiesta di "Play App Signing", accetta (è lo standard).
```

---

## 📁 File da scegliere

Quando Claude te lo chiede, seleziona:

```
C:\Users\claudio\OneDrive - Polizia di Stato\Desktop\Stima - File Play Store\Stima-1.0.11.aab
```

> ⚠️ **Attenzione**: nella cartella ci sono anche i vecchi AAB. Scegli quello **1.0.5**!

## ✅ Cosa cambia

- **versionCode 12** (necessario: Google non accetta due volte lo stesso numero)
- **versionName 1.0.11**
- Comandi vocali Listino (aumenta/riduci %, IVA, rinomina, elimina, aggiungi)
- Comandi vocali Agenda (sposta, completa, annulla, elimina appuntamenti)
- Plugin nativo di riconoscimento vocale (funziona nell'APK)
- Include tutte le migliorie precedenti
