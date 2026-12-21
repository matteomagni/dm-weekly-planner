# DM Weekly Planner

Planner settimanale per telefono, per un ragazzo delle superiori. Italiano ovunque (testi, commenti, commit).

## Struttura
- `index.html`: tutta l'app (HTML, CSS e JS in un solo file, nessuna build, nessuna dipendenza).
- `README.md`: descrizione per le persone.
- `sw.js`, `manifest.webmanifest`, `icon-*.png`: notifiche push e installazione sulla schermata Home.
- `supabase/`: funzione `promemoria-push` e migrazioni (già applicate al progetto, qui per riferimento).

## Come funziona
- Stato in un oggetto `S`: `ev` (impegni settimanali ricorrenti, o singoli se hanno `date`), `todo`, `exam`
  (verifiche/interrogazioni legate a una lezione e a una data), `hide`, `noSchool`, `forceSchool`.
- Gli impegni si ripetono ogni settimana per giorno (`d`: 0 = lunedì … 6 = domenica). Un impegno con `date` compare solo in quel giorno.
- `vis(x)` decide se un impegno è visibile nella settimana mostrata (date singole, giorni senza scuola, festività).
- Niente impegni sovrapposti: `conflitto()` blocca il salvataggio (dialog impegno e slot del piano di studio) se l'orario si accavalla con un altro impegno.
- Giorni senza scuola: festività italiane calcolate in `festa()` (Pasqua inclusa), più `S.noSchool` / `S.forceSchool` impostati dall'utente.
- Piano di studio: `suggest()` e `openPlan()` stimano il tempo (`MIN_PAGINA`, `MIN_ESERCIZIO`) e cercano spazi liberi dentro `FINESTRE`.
- Promemoria verifiche: `promemoria()` mostra in alto quelle dei prossimi `PREAVVISO_GIORNI` giorni; `scaricaIcs()` crea un file .ics
  con avvisi alle `AVVISO_POMERIGGIO` 3, 2 e 1 giorno prima (`GIORNI_PRIMA`) e alle `AVVISO_MATTINA` del giorno stesso da aggiungere al Calendario del telefono.
- Notifiche push (Android/Chrome): pulsante "Attiva notifiche" → `sw.js` + iscrizione in `public.planner_push` (RLS col codice).
  La funzione Supabase `promemoria-push` (sorgente in `supabase/functions/`, `verify_jwt` disattivato, fa i suoi controlli)
  è chiamata ogni ora da pg_cron e invia alle 15 (verifiche tra 1, 2 e 3 giorni) e alle 7 (di oggi), ora di Roma.
  Chiavi VAPID e segreto del cron stanno in `public.push_config` (nessuna policy: solo service role), mai nel repository.
- Interfaccia: pagine affiancate con scorrimento (`#pager`). Barra fissa in alto (`#barra`, sticky) con ‹ settimana ›,
  interruttore Sett./Mese e i 7 giorni + "Lista" (numero di cose da fare aperte, `contaTodo()`) tutti visibili senza scorrere (`#nav`).
- Vista mese (`#mese`, `renderMese()`): una riga per settimana, scelta con l'interruttore Settimana/Mese e ricordata in
  `localStorage` (`planner-vista`); ‹ › cambiano mese. `visIl(x, data)` è la versione di `vis()` per una data qualsiasi.

## Dati e sincronizzazione
- Copia locale in `localStorage` (chiave `planner-settimanale-v1`); copia online su Supabase.
- Supabase: progetto "DM Weekly Planner" (ref `aoecxsfdbdorwrfhzitx`), tabella `public.planner_state` (`id` text, `data` jsonb, `updated_at`).
- Nessun login: la riga è identificata da un **codice segreto** che deve restare fuori dal repository (che è pubblico).
  Le policy RLS lo confrontano con l'header `x-planner-key`. Il codice si inserisce dalla pagina ("Codice di sincronizzazione") o con `#k=CODICE`.
- Vince l'ultimo salvataggio (`S.ts`). Il seeding iniziale (orario, calcio) non deve aggiornare `S.ts`: usa `saveLocal()`, non `save()`.
- L'URL del progetto e la chiave pubblica nel file sono pubblici per natura.

## Regole
- Mai scrivere nel repository il codice segreto di sincronizzazione, password o chiavi di servizio.
- Dopo ogni modifica al JS: controllare la sintassi (`node --check` sullo script estratto) e provare la pagina, per esempio con jsdom.
- Pubblicazione: GitHub Pages dal ramo `main`, https://matteomagni.github.io/dm-weekly-planner/
- Orario scolastico, allenamenti e vacanze sono dati dell'utente: non cambiarli senza chiedere.
