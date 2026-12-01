# Viareggio 3D — istruzioni per Claude

Progetto di scuola: sito web (PC e telefono) con una mappa 3D di Viareggio da
esplorare a piedi in prima persona. Si cliccano i luoghi famosi per leggerne la storia.

Ci lavorano **due persone, ognuna con il proprio Claude**, sullo stesso repository.
Nessuno dei due scrive codice: il codice lo scrive Claude. Spiega le cose in
italiano semplice, senza gergo tecnico.

## Regole di lavoro (importanti: siamo in due)

1. **Prima di iniziare**: `git pull` per avere l'ultima versione.
2. Fai modifiche piccole e mirate; non riscrivere file interi se non serve.
3. **Alla fine**: commit con un messaggio chiaro in italiano (cosa è cambiato
   e perché), poi `git pull --rebase` e `git push`.
4. Se c'è un conflitto, non buttare via il lavoro dell'altro: unisci le due
   versioni e, se non è chiaro, chiedi all'utente.
5. Aggiorna il "Registro" in fondo a questo file con una riga per sessione.

## Com'è fatto il progetto

- `index.html` — pagina, interfaccia (schermata iniziale, mappa, schede info), percorsi dei modelli 3D.
- `main.js` — motore principale **già compilato** (three.js + logica del gioco in un unico file
  minificato). Evita di modificarlo se possibile: le nuove funzioni vanno in file separati
  agganciati alla scena tramite `window.__v` (come fanno `graphics.js` e `devtools.js`).
- `src/app.pretty.reference.js` — la parte "gioco" di main.js resa leggibile: usala per capire
  come funziona il motore (nomi e struttura) prima di agganciarti o di fare una modifica mirata.
- `blender/scripts/` — script Blender che costruiscono il modello della città
  (`build_facades.py` genera le texture delle facciate, `apply_facades.py` le applica partendo da
  `blender/orig/viareggio.glb` e produce `models/viareggio-v2.glb.bin`).
- `tools/shot.py` — apre il gioco in Chrome headless e salva uno screenshot (per controllare le modifiche).
- `graphics.js` — migliorie grafiche (mare, spiaggia, alberi, arredo urbano, luce).
- `devtools.js` — strumenti di debug.
- `world.json` — dati della città (strade, edifici, contorni).
- `models/` — modello della città (`viareggio-v2.glb.bin`) e texture delle facciate.
- `local/` — personaggio, animazioni, monumenti, vegetazione (.glb).

## Provare il sito

- In locale: `python3 -m http.server 8000` nella cartella, poi apri http://localhost:8000
  (aggiungi `?auto` per entrare in città da solo).
- Online: GitHub Pages, ramo `main`, cartella principale. Ogni push aggiorna il sito.

## Registro

- 2026-12-01: progetto spostato su GitHub per lavorarci in due.
- 2026-12-01: aggiunti modello della città, script Blender, riferimento leggibile del motore.
