'use strict';
// "Metti Mazzetto nella home": un bottone discreto, solo dove si puo' installare davvero.

const AGENTE = navigator.userAgent;
// L'iPad si presenta come un Mac: lo tradisce lo schermo tattile.
const DA_APPLE = /iPhone|iPad|iPod/.test(AGENTE) || (/Macintosh/.test(AGENTE) && navigator.maxTouchPoints > 1);
/** Aperto dentro a un'altra app: da li' non si installa. */
const ALTRA_APP = /FBAN|FBAV|FB_IAB|Instagram|Barcelona|Snapchat|musical_ly|Bytedance|LinkedInApp|Pinterest|Line\/|MicroMessenger|WhatsApp|Telegram|Twitter|GSA\/|; wv\)/.test(AGENTE)
  || !!(window.TelegramWebview || window.TelegramWebviewProxy)
  || (DA_APPLE && !/Safari\//.test(AGENTE));

const ICONA_APERTA = ['standalone', 'fullscreen', 'minimal-ui'].map(m => matchMedia('(display-mode: ' + m + ')'));

/** La finestra di installazione che il browser ha messo a disposizione; vale una volta sola. */
let finestra = null;
let installato = false;

/** 'finestra', 'app' (apri in un browser), 'apple' (guida) oppure null: niente bottone. */
function comeInstallare() {
  if (nativo || installato || navigator.standalone || ICONA_APERTA.some(m => m.matches)) return null;
  if (finestra) return 'finestra';
  if (ALTRA_APP) return 'app';
  return DA_APPLE ? 'apple' : null;
}

function aggiornaInstalla() {
  el('apri-installa').hidden = !comeInstallare();
  if (schermataAperta === 'installa' && el('apri-installa').hidden) chiudiGuida();
}

window.addEventListener('beforeinstallprompt', e => {
  // Niente inviti automatici del browser: decide chi tocca il bottone.
  e.preventDefault();
  finestra = e;
  aggiornaInstalla();
});
window.addEventListener('appinstalled', () => {
  installato = true;
  finestra = null;
  aggiornaInstalla();
});
ICONA_APERTA.forEach(m => { if (m.addEventListener) m.addEventListener('change', aggiornaInstalla); });

// --- Guida ---

function passo(simbolo, titolo, nota) {
  return '<li>' + icona('i-' + simbolo) + '<span><b>' + titolo + '</b>' + (nota || '') + '</span></li>';
}

function scriviGuida(modo) {
  const iPhone = /iPhone|iPod/.test(AGENTE);
  const chrome = /CriOS/.test(AGENTE);
  const altro = /FxiOS|EdgiOS|OPT\/|OPiOS/.test(AGENTE);
  el('passi').innerHTML = modo === 'app'
    ? passo('installa', DA_APPLE ? 'Apri Mazzetto in Safari o in Chrome' : 'Apri Mazzetto in Chrome',
      'Qui sei dentro un\'altra app, che non può metterlo nella home. Cerca «Apri nel browser» nel suo menu.')
    : passo('condividi', 'Tocca Condividi',
      chrome ? 'È a destra dell\'indirizzo.' : altro ? 'È vicino all\'indirizzo o nel menu del browser.'
        : iPhone ? 'Non lo vedi? Apri prima il menu della pagina, accanto all\'indirizzo.' : 'È in alto, accanto all\'indirizzo.')
      + passo('aggiungi', 'Tocca «Aggiungi ' + (chrome ? 'a' : 'alla') + ' schermata Home»', 'Non c\'è? Scorri in basso o tocca «Visualizza altro».')
      + passo('fatto', 'Tocca «Aggiungi»');
  el('se-manca').hidden = modo === 'app';
}

/** La guida entra nella cronologia: cosi' la chiude anche il tasto indietro del telefono. */
function apriGuida(modo) {
  scriviGuida(modo);
  history.pushState({ guida: true }, '');
  apriSchermata('installa');
  el('installa').querySelector('.pagina').scrollTop = 0;
}

let inChiusura = false;

function chiudiGuida() {
  // Due tocchi veloci non devono uscire dal sito.
  if (inChiusura) return;
  if (history.state && history.state.guida) { inChiusura = true; history.back(); }
  else vaiAiGiochi();
}

window.addEventListener('popstate', () => { inChiusura = false; if (schermataAperta === 'installa') vaiAiGiochi(); });
// Pagina ricaricata con la guida aperta: si riparte dalla home.
if (history.state && history.state.guida) history.replaceState(null, '');

el('apri-installa').addEventListener('click', () => {
  const modo = comeInstallare();
  if (modo !== 'finestra') { if (modo) apriGuida(modo); return; }
  const f = finestra;
  // Se si rinuncia, il bottone torna solo quando il browser la offre di nuovo.
  finestra = null;
  f.prompt();
  f.userChoice.then(aggiornaInstalla, aggiornaInstalla);
});
// Un tocco qualsiasi chiude la guida.
el('installa').addEventListener('click', chiudiGuida);
INDIETRO.installa = chiudiGuida;
aggiornaInstalla();
