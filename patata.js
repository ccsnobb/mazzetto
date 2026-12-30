'use strict';
// Patata bollente: un tema, il telefono passa di mano e a un certo punto scotta.

/** Secondi: quanto dura lo sa solo il caso. */
const PATATA_MIN = 20;
const PATATA_MAX = 60;
const suoniPatata = canaleSuoni();

let temi = null;
let letturaTemi = null;
const temiUsciti = new Set();
/** { tema, fine, resta, stato: 'pronta' | 'corre' | 'finita', finitaAlle }. fine in Date.now(). */
let patata = null;
let giroPatata = 0;

function caricaTemi() {
  if (!letturaTemi) {
    letturaTemi = fetch('temi.txt')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => { temi = t.split(/\r?\n/).filter(Boolean); })
      .catch(e => { letturaTemi = null; throw e; });
  }
  return letturaTemi;
}

function nuovoTema() {
  let liberi = temi.filter(t => !temiUsciti.has(t));
  if (!liberi.length) { temiUsciti.clear(); liberi = temi; }
  const tema = aCaso(liberi);
  temiUsciti.add(tema);
  patata = { tema, resta: (PATATA_MIN + Math.random() * (PATATA_MAX - PATATA_MIN)) * 1000, stato: 'pronta' };
}

function disegnaPatata() {
  const { tema, stato } = patata;
  el('tema').textContent = tema;
  el('dillo').textContent = stato === 'finita' ? 'Scottata!' : stato === 'corre' ? 'Dinne una e passa!' : 'Il tema è';
  el('patata').classList.toggle('scotta', stato === 'finita');
  el('via-patata').hidden = stato === 'corre';
  el('via-patata').querySelector('span').textContent = stato === 'finita' ? 'Nuovo tema' : 'Via!';
  el('via-patata').querySelector('use').setAttribute('href', stato === 'finita' ? '#i-nuova' : '#i-avvia');
  el('cambia-tema').hidden = stato !== 'pronta';
  coloraBarra(el('patata'), true);
  adattaPatata();
}

function correPatata() {
  patata.stato = 'corre';
  patata.fine = Date.now() + patata.resta;
  clearInterval(giroPatata);
  giroPatata = setInterval(aggiornaPatata, 100);
  suonaPatata();
  disegnaPatata();
}

/** Ticchettio sempre uguale: se accelerasse si capirebbe quando sta per scottare. */
function suonaPatata() {
  const p = patata;
  suoniPatata.suona(
    () => schermataAperta === 'patata' && p === patata && p.stato === 'corre',
    uscita => {
      const adesso = audio.currentTime, resta = (p.fine - Date.now()) / 1000;
      if (resta <= 0) return;
      for (let s = .1; s < resta - .2; s += .75) bip(audio, uscita, adesso + s, .04, 1000);
      [660, 440, 220].forEach((f, i) => bip(audio, uscita, adesso + resta + i * .22, i === 2 ? .9 : .2, f));
    });
}

function aggiornaPatata() {
  if (!patata || patata.stato !== 'corre' || Date.now() < patata.fine) return;
  clearInterval(giroPatata);
  patata.stato = 'finita';
  patata.finitaAlle = Date.now();
  suoniPatata.lascia();
  vibraLunga();
  lampo();
  disegnaPatata();
}

function fermaPatata() {
  clearInterval(giroPatata);
  suoniPatata.zitto();
  if (!patata || patata.stato !== 'corre') return;
  patata.resta = Math.max(500, patata.fine - Date.now());
  patata.stato = 'pronta';
}

function toccaPatata() {
  if (patata.stato === 'corre') return;
  if (patata.stato === 'finita') {
    // Chi stava passando il telefono non deve cambiare tema per sbaglio.
    if (Date.now() - patata.finitaAlle < 1000) return;
    nuovoTema();
    disegnaPatata();
    return;
  }
  // L'Annulla del tema non deve restare sotto le dita di chi passa il telefono.
  nascondiAvviso();
  vibra();
  correPatata();
}

function cambiaTema() {
  const prima = patata;
  nuovoTema();
  disegnaPatata();
  avviso('Nuovo tema', () => { fermaPatata(); patata = prima; disegnaPatata(); });
}

function apriPatata() {
  return caricaTemi().then(() => {
    nuovoTema();
    apriSchermata('patata');
    disegnaPatata();
  });
}

/** Il tasto indietro durante il giro ferma la patata; poi si puo' ripartire con Via. */
function indietroPatata() {
  if (patata.stato !== 'corre') { vaiAiGiochi(); return; }
  fermaPatata();
  disegnaPatata();
}

function adattaPatata() {
  if (schermataAperta === 'patata') misuraRighe(el('tema'), el('tema').parentNode, 3, 64);
}

/** Testo piu' grande possibile andando a capo tra le parole, al massimo in [righe]. */
function misuraRighe(p, scatola, righe, massimo) {
  const largo = scatola.clientWidth - 40, alto = scatola.clientHeight - 110;
  if (largo <= 0) return;
  const parti = p.textContent.split(' ');
  let misura = Math.min(massimo, largo / Math.max(...parti.map(larghezza)));
  for (; misura > 20; misura--) {
    let riga = '', n = 1;
    parti.forEach(x => {
      const prova = riga ? riga + ' ' + x : x;
      if (larghezza(prova) * misura > largo) { n++; riga = x; } else riga = prova;
    });
    if (n <= righe && n * misura * 1.2 <= alto) break;
  }
  p.style.fontSize = misura * .98 + 'px';
}

alCambio.push(fermaPatata);
el('via-patata').addEventListener('click', toccaPatata);
el('cambia-tema').addEventListener('click', cambiaTema);
el('chiudi-patata').addEventListener('click', indietroPatata);
el('regole-apri-patata').addEventListener('click', () => { fermaPatata(); apriSchermata('regole-patata'); });
el('chiudi-regole-patata').addEventListener('click', tornaPatata);
function tornaPatata() { apriSchermata('patata'); disegnaPatata(); }
INDIETRO.patata = indietroPatata;
INDIETRO['regole-patata'] = tornaPatata;
alRidimensiona.push(adattaPatata);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || schermataAperta !== 'patata' || patata.stato !== 'corre') return;
  if (patata.fine > Date.now()) suonaPatata(); else suoniPatata.zitto();
  aggiornaPatata();
});
