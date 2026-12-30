'use strict';
// Non dirlo: far indovinare una parola senza dire le cinque vietate.

const SECONDI_VIETATE = 60;

/** Elenco di { parola, vietate }. */
let carteVietate = null;
let letturaVietate = null;
const vietateUscite = new Set();

function caricaVietate() {
  if (!letturaVietate) {
    letturaVietate = fetch('vietate.txt')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => {
        carteVietate = t.split(/\r?\n/).filter(Boolean).map(r => {
          const [parola, vietate] = r.split(': ');
          return { parola, vietate: vietate.split(', ') };
        });
      })
      .catch(e => { letturaVietate = null; throw e; });
  }
  return letturaVietate;
}

/** Il turno in corso. fatte: le carte gia' giocate, per poterle annullare. */
let turnoVietate = null;
let giroVietate = 0;
let cartaDalle = 0;
const suoniVietate = canaleSuoni();

const restanoVietate = () => (turnoVietate.fine - performance.now()) / 1000;

function pescaVietata() {
  let libere = carteVietate.filter(c => !vietateUscite.has(c));
  if (!libere.length) { vietateUscite.clear(); libere = carteVietate; }
  const carta = aCaso(libere);
  vietateUscite.add(carta);
  return carta;
}

function iniziaVietate() {
  turnoVietate = { carta: pescaVietata(), prossima: null, fatte: [], fine: performance.now() + SECONDI_VIETATE * 1000 };
  apriVietate();
}

function apriVietate() {
  scriviVietata();
  apriSchermata('vietate');
  adattaVietate();
  clearInterval(giroVietate);
  giroVietate = setInterval(aggiornaVietate, 200);
  aggiornaVietate();
  suonaVietate();
}

function scriviVietata() {
  const { carta, fatte } = turnoVietate;
  el('da-dire').textContent = carta.parola;
  const elenco = el('da-non-dire');
  elenco.textContent = '';
  carta.vietate.forEach(v => {
    const riga = document.createElement('li');
    riga.textContent = v;
    elenco.appendChild(riga);
  });
  el('annulla-vietata').setAttribute('aria-disabled', String(!fatte.length));
  cartaDalle = performance.now();
  adattaVietate();
}

function prossimaVietata(indovinata) {
  // Un doppio tocco non deve saltare una carta mai letta.
  if (performance.now() - cartaDalle < 350 || restanoVietate() <= 0) return;
  const t = turnoVietate;
  t.fatte.push({ carta: t.carta, indovinata });
  t.carta = t.prossima || pescaVietata();
  t.prossima = null;
  vibra();
  scriviVietata();
  anima(el('carta-vietata'), [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
}

function annullaVietata() {
  const t = turnoVietate;
  if (!t.fatte.length) return;
  // La carta gia' vista torna subito dopo: una sola, le altre si perdono.
  t.prossima = t.carta;
  t.carta = t.fatte.pop().carta;
  vibra();
  scriviVietata();
}

function aggiornaVietate() {
  const n = Math.max(0, Math.ceil(restanoVietate()));
  if (el('tempo-vietate').textContent !== String(n)) el('tempo-vietate').textContent = n;
  el('tempo-vietate').classList.toggle('finito', n <= 10);
  if (n === 0) finisciVietate();
}

function suonaVietate() {
  const t = turnoVietate;
  suoniVietate.suona(
    () => schermataAperta === 'vietate' && t === turnoVietate && restanoVietate() > 0,
    uscita => {
      const adesso = audio.currentTime;
      const resta = restanoVietate();
      if (resta > 10) bip(audio, uscita, adesso + resta - 10, .15, 880);
      bip(audio, uscita, adesso + resta, .5, 1320);
    });
}

let finitoAlle = -9999;

function finisciVietate() {
  const indovinate = turnoVietate.fatte.filter(f => f.indovinata).length;
  const passate = turnoVietate.fatte.length - indovinate;
  turnoVietate = null;
  finitoAlle = performance.now();
  vibraLunga();
  // Il bip della fine deve sentirsi anche se la schermata cambia.
  suoniVietate.lascia();
  apriSchermata('nondirlo');
  el('esito-vietate').innerHTML = '<b>Tempo!</b> ' + (indovinate === 1 ? '1 indovinata' : indovinate + ' indovinate') + ', ' + (passate === 1 ? '1 passata' : passate + ' passate');
}

function tornaNonDirlo() {
  const lasciato = schermataAperta === 'vietate' ? turnoVietate : null;
  const resta = lasciato && restanoVietate() * 1000;
  el('esito-vietate').textContent = '';
  apriSchermata('nondirlo');
  if (lasciato) avviso('Turno interrotto', () => {
    turnoVietate = lasciato;
    lasciato.fine = performance.now() + resta;
    apriVietate();
  });
}

/** Parola e vietate piu' grandi possibile, senza scorrere: si leggono in fretta. */
function adattaVietate() {
  const scatola = el('carta-vietata');
  if (schermataAperta !== 'vietate' || !scatola.clientWidth || !turnoVietate) return;
  const { parola, vietate } = turnoVietate.carta;
  const largo = scatola.clientWidth - 40;
  const alto = scatola.clientHeight - 32;
  const affiancate = largo > alto * 1.6;
  scatola.classList.toggle('affiancate', affiancate);
  const spazio = affiancate ? largo / 2 - 12 : largo;
  el('da-dire').style.fontSize = Math.min(64, alto * .2, spazio / larghezza(parola)) + 'px';
  el('da-non-dire').style.fontSize = Math.min(38, alto * (affiancate ? .16 : .105), spazio / (Math.max(...vietate.map(larghezza)) + 1.4)) + 'px';
}

function apriNonDirlo() { return caricaVietate().then(tornaNonDirlo); }

alCambio.push(() => {
  clearInterval(giroVietate);
  suoniVietate.zitto();
});

el('tocca-a-me').addEventListener('click', () => {
  // Chi stava toccando "Indovinata" allo scadere non deve far partire un altro turno.
  if (performance.now() - finitoAlle > 1000) iniziaVietate();
});
el('passata').addEventListener('click', () => prossimaVietata(false));
el('indovinata').addEventListener('click', () => prossimaVietata(true));
el('annulla-vietata').addEventListener('click', annullaVietata);
['chiudi-vietate', 'chiudi-regole-nondirlo'].forEach(id => el(id).addEventListener('click', tornaNonDirlo));
el('regole-apri-nondirlo').addEventListener('click', () => apriSchermata('regole-nondirlo'));
INDIETRO.vietate = INDIETRO['regole-nondirlo'] = tornaNonDirlo;
alRidimensiona.push(adattaVietate);
document.addEventListener('visibilitychange', () => {
  if (schermataAperta !== 'vietate') return;
  if (document.hidden) suoniVietate.zitto();
  else { aggiornaVietate(); if (turnoVietate) suonaVietate(); }
});
