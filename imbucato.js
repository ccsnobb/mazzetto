'use strict';
// L'imbucato: il telefono passa di mano e tutti leggono la stessa parola, tranne uno.

const MIN_GIOCATORI = 3;
const MAX_GIOCATORI = 20;
/** Due righe in tutti e due i casi: da lontano sono uguali anche con una parola corta. */
const SEGRETO_PAROLA = 'La parola è\n';
const SEGRETO_IMBUCATO = "Tu sei\nl'imbucato";
/** Larga piu' di ogni parola dell'elenco. */
const RIGA_LARGA = "Sei l'imbucato";

let quantiGiocatori = 4;
/** { parola, imbucato, chi, letta }: chi ha il telefono in mano adesso, contando da 0. */
let giro = null;
const paroleImbucato = new Set();

function cambiaGiocatori(n) {
  quantiGiocatori = Math.max(MIN_GIOCATORI, Math.min(MAX_GIOCATORI, n));
  el('quanti-siete').textContent = quantiGiocatori;
  el('meno').setAttribute('aria-disabled', String(quantiGiocatori === MIN_GIOCATORI));
  el('piu').setAttribute('aria-disabled', String(quantiGiocatori === MAX_GIOCATORI));
}

function distribuisci() {
  let libere = parole.filter(p => !paroleImbucato.has(p));
  if (!libere.length) { paroleImbucato.clear(); libere = parole; }
  const parola = aCaso(libere);
  paroleImbucato.add(parola);
  giro = { parola, imbucato: Math.floor(Math.random() * quantiGiocatori), quanti: quantiGiocatori, chi: 0, letta: false };
  apriPassa();
}

function apriPassa() {
  el('chi-legge').textContent = 'Giocatore ' + (giro.chi + 1) + ' di ' + giro.quanti;
  el('passa-avanti').textContent = giro.chi === giro.quanti - 1 ? 'Fatto' : 'Passa';
  scriviLetta();
  apriSchermata('passa');
}

/** Si passa il telefono solo dopo aver letto. */
function scriviLetta() { el('passa-avanti').setAttribute('aria-disabled', String(!giro.letta)); }

function passaAvanti() {
  // Con la parola ancora scoperta non si passa.
  if (!giro.letta || !el('parola-mia').hidden) return;
  vibra();
  giro.chi++;
  giro.letta = false;
  if (giro.chi < giro.quanti) { apriPassa(); return; }
  // Comincia uno qualunque, mai l'imbucato: non saprebbe da dove partire.
  let primo = Math.floor(Math.random() * (giro.quanti - 1));
  if (primo >= giro.imbucato) primo++;
  giro = null;
  el('comincia').textContent = 'Comincia il giocatore ' + (primo + 1);
  apriSchermata('via');
}

/** Tutte le scritte segrete sono grandi uguali. */
function misuraSegreto(testo) {
  testo.style.fontSize = Math.min(64, (el('mia-carta').clientWidth - 32) / larghezza(RIGA_LARGA)) + 'px';
}

preparaOcchio(el('mia-carta'), el('parola-mia'), () => {
  giro.letta = true;
  scriviLetta();
  return giro.chi === giro.imbucato ? SEGRETO_IMBUCATO : SEGRETO_PAROLA + giro.parola;
}, {
  ritardo: 400,
  misura: misuraSegreto,
  breve: () => anima(el('mia-carta').querySelector('.invito'), [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 })
});

function tornaImbucato() {
  const lasciato = schermataAperta === 'passa' ? giro : null;
  apriSchermata('imbucato');
  if (lasciato) avviso('Giro interrotto', () => { giro = lasciato; apriPassa(); });
}

el('meno').addEventListener('click', () => cambiaGiocatori(quantiGiocatori - 1));
el('piu').addEventListener('click', () => cambiaGiocatori(quantiGiocatori + 1));
['distribuisci', 'altra-parola'].forEach(id => el(id).addEventListener('click', distribuisci));
el('passa-avanti').addEventListener('click', passaAvanti);
['chiudi-passa', 'chiudi-via', 'chiudi-regole-imbucato'].forEach(id => el(id).addEventListener('click', tornaImbucato));
el('regole-apri-imbucato').addEventListener('click', () => apriSchermata('regole-imbucato'));
INDIETRO.passa = INDIETRO.via = INDIETRO['regole-imbucato'] = tornaImbucato;
cambiaGiocatori(quantiGiocatori);
