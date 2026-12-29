'use strict';
// La home di Mazzetto: da qui si entra in ogni gioco.

function vaiAiGiochi() {
  const da = schermataAperta === 'indizi' ? 'apri-indizi' : 'apri-collegamenti';
  mostra('giochi');
  el(da).focus({ preventScroll: true });
}

document.querySelectorAll('.va-ai-giochi').forEach(b => b.addEventListener('click', vaiAiGiochi));

el('apri-collegamenti').addEventListener('click', () => {
  el('errore').textContent = '';
  caricaParole().then(apriCollegamenti, () => {
    el('errore').textContent = 'Non riesco a caricare le parole. Riprova.';
  });
});

// Ancora da fare: per ora si apre una pagina vuota.
el('apri-indizi').addEventListener('click', () => {
  mostra('indizi');
  el('indizi').querySelector('h1').focus();
});

/** Tasto indietro di Android: un passo alla volta fino alla home. */
function indietro() {
  if (aperta) tornaHome(aperta);
  else if (schermataAperta === 'regole') chiudiRegole();
  else vaiAiGiochi();
}

/** Chiamata quando cambiano tema, caratteri o margini. */
function aggiornaAspetto() {
  adatta();
  coloraBarra(el(schermataAperta), schermataAperta !== 'giochi');
}

preparaPulsanti();
mostra('giochi');
// Le parole si misurano con il carattere giusto, quando e' pronto.
if (document.fonts) document.fonts.load('700 20px Atkinson').then(adatta, () => {});
caricaParole().catch(() => {});
