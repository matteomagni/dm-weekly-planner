# DM Weekly Planner

Planner settimanale per telefono: giorni da lunedì a domenica (swipe + barra in alto),
ogni giorno diviso in mattina (scuola) e dopo scuola, con scuola, sport, studio e impegni,
verifiche/interrogazioni per ogni lezione e lista "Da fare".

È una singola pagina statica: `index.html`, senza dipendenze né build.
Per provarla basta aprire il file nel browser.

## Dove vengono salvati i dati

Nel `localStorage` del browser, sotto la chiave `planner-settimanale-v1`.
- Restano sul dispositivo e nel browser in cui si usa l'app, non vanno su nessun server.
- Non si sincronizzano tra telefono e computer.
- Si perdono se si cancellano i dati del sito o si cambia browser.
- Ogni indirizzo (origin) ha i propri dati: chi apre la pagina da un URL diverso parte da zero.

## Orario e dati iniziali

L'orario scolastico e gli allenamenti di calcio sono inseriti la prima volta che la pagina si apre
(array `ORARIO` e blocco `S.calcio` in `index.html`).
