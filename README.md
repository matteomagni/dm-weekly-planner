# DM Weekly Planner

Planner settimanale per telefono: giorni da lunedì a domenica (swipe + barra in alto),
ogni giorno diviso in mattina (scuola) e dopo scuola, con scuola, sport, studio e impegni,
verifiche/interrogazioni per ogni lezione e lista "Da fare".

È una singola pagina statica: `index.html`, senza dipendenze né build.
Per provarla basta aprire il file nel browser.

## Dove vengono salvati i dati

Su Supabase (progetto "DM Weekly Planner", tabella `public.planner_state`, una riga con tutti i dati in JSON),
e in copia nel `localStorage` del browser, così l'app funziona anche offline.

- Nessun login: la riga è identificata da un codice segreto che **non è nel repository**.
  Le regole RLS permettono lettura e scrittura solo a chi invia quel codice nell'header `x-planner-key`.
- Il codice si inserisce una volta per dispositivo aprendo la pagina con `#k=CODICE` in fondo all'indirizzo:
  la pagina lo salva nel browser e toglie il codice dall'indirizzo.
  Senza codice l'app funziona, ma solo in locale.
- L'indirizzo di Supabase e la chiave pubblica nel file sono pubblici per natura e non danno accesso ai dati senza il codice.
- Ogni salvataggio viene inviato dopo meno di un secondo; all'apertura e al ritorno sulla pagina i dati vengono riletti.
  Se si modifica da due dispositivi vince l'ultimo salvataggio.

## Piano di studio

Quando si inserisce una verifica o un'interrogazione si indicano pagine ed esercizi da fare.
L'app stima il tempo (20 min a pagina, 10 min a esercizio, +20% per l'interrogazione) e propone sessioni
negli spazi liberi prima della data, evitando lezioni, allenamenti e impegni. Parte dal giorno prima della verifica
e va indietro, con una sessione al giorno di al massimo 2 ore, saltando domeniche e festività.
Prima di aggiungerle si possono modificare titolo, giorno e orario di ogni sessione.
Le costanti sono in `index.html` (`MIN_PAGINA`, `MIN_ESERCIZIO`, `MAX_GIORNO`, `FINESTRE`).

## Promemoria e notifiche

- In alto compaiono le verifiche di oggi e dei 3 giorni successivi.
- **Notifiche push (Android, Chrome):** in "Da fare" tocca "🔔 Attiva notifiche" e permetti le notifiche
  (serve il codice di sincronizzazione). Arriva subito una notifica di prova. Poi arrivano avvisi alle 15
  tre giorni, due giorni e un giorno prima di ogni verifica, e alle 7 del giorno stesso, anche con il browser chiuso.
  Conviene aggiungere il planner alla schermata Home (menu ⋮ → "Installa app").
- In alternativa, il pulsante 📅 mette una verifica nel calendario del telefono con gli stessi avvisi.
- L'invio lo fa la funzione Supabase `promemoria-push` (in `supabase/functions/`), chiamata ogni ora da pg_cron.

## Orario e dati iniziali

L'orario scolastico e gli allenamenti di calcio sono inseriti la prima volta che la pagina si apre
(array `ORARIO` e blocco `S.calcio` in `index.html`).
Gli allenamenti di calcio vanno dalle 16:00 alle 20:30, viaggio compreso (`CALCIO_ORARIO`).
