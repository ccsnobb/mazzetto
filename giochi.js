'use strict';
// La home di Mazzetto: da qui si entra in ogni gioco.

function vaiAiGiochi() {
  const da = { indizi: 'apri-indizi', scarabocchi: 'apri-scarabocchi', imbucato: 'apri-imbucato', nondirlo: 'apri-nondirlo', dieci: 'apri-dieci', tempo: 'apri-tempo', lettere: 'apri-lettere', parola: 'apri-parola', patata: 'apri-patata', dintesa: 'apri-intesa', installa: 'apri-installa' }[schermataAperta] || 'apri-collegamenti';
  mostra('giochi');
  el(da).focus({ preventScroll: true });
}

document.querySelectorAll('.va-ai-giochi').forEach(b => b.addEventListener('click', vaiAiGiochi));

[['apri-collegamenti', apriCollegamenti], ['apri-indizi', tornaIndizi], ['apri-scarabocchi', apriScarabocchi], ['apri-imbucato', tornaImbucato], ['apri-nondirlo', apriNonDirlo], ['apri-dieci', apriDieci], ['apri-patata', apriPatata], ['apri-intesa', tornaIntesa]].forEach(([id, apre]) => {
  el(id).addEventListener('click', () => {
    el('errore').textContent = '';
    caricaParole().then(apre, () => { el('errore').textContent = 'Non riesco a caricare le parole. Riprova.'; });
  });
});

/** Tasto indietro di Android: un passo alla volta fino alla home. */
function indietro() { (INDIETRO[schermataAperta] || vaiAiGiochi)(); }

/** Chiamata quando cambiano tema, caratteri o margini. */
function aggiornaAspetto() {
  adattaTutto();
  coloraBarra(el(schermataAperta), schermataAperta !== 'giochi');
}

preparaPulsanti();
mostra('giochi');
// Le parole si misurano con il carattere giusto, quando e' pronto.
if (document.fonts) document.fonts.load('700 20px Atkinson').then(adattaTutto, () => {});
caricaParole().catch(() => {});
caricaDisegni().catch(() => {});
caricaVietate().catch(() => {});
caricaEstremi().catch(() => {});
caricaTemi().catch(() => {});
