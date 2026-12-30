'use strict';
// Attrezzi per i giochi che si fanno con carta e penna: timer, lettera e parola a caso.

// --- Timer: tre tempi, un tocco e parte ---

const BIP_TIMER = [10, 3, 2, 1];
const suoniConto = canaleSuoni();

/** { totale, fine, resta, stato: 'corre' | 'fermo' | 'finito', ultimo, da }. fine in Date.now(): vale anche se il telefono dorme. */
let conto = null;
let giroConto = 0;

const scriviTempo = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

function avviaConto(da, totale) {
  conto = { totale, da, resta: totale * 1000, stato: 'fermo', ultimo: totale };
  el('titolo-conto').textContent = da === 'lettere' && lettera ? 'Lettera ' + lettera : 'Timer';
  apriSchermata('conto');
  riprendiConto();
}

function riprendiConto() {
  conto.fine = Date.now() + conto.resta;
  conto.stato = 'corre';
  tieniAcceso(true);
  clearInterval(giroConto);
  giroConto = setInterval(aggiornaConto, 100);
  suonaConto();
  disegnaConto();
}

function fermaConto() {
  clearInterval(giroConto);
  suoniConto.zitto();
  if (!conto || conto.stato !== 'corre') return;
  conto.resta = Math.max(0, conto.fine - Date.now());
  conto.stato = 'fermo';
}

function suonaConto() {
  const c = conto;
  suoniConto.suona(
    () => schermataAperta === 'conto' && c === conto && c.stato === 'corre',
    uscita => {
      const adesso = audio.currentTime, resta = (c.fine - Date.now()) / 1000;
      BIP_TIMER.filter(k => resta > k).forEach(k => bip(audio, uscita, adesso + resta - k, .15, 880));
      if (resta > 0) bip(audio, uscita, adesso + resta, 1.2, 1320);
    });
}

function aggiornaConto() {
  if (!conto || conto.stato !== 'corre') return;
  conto.resta = Math.max(0, conto.fine - Date.now());
  const n = Math.ceil(conto.resta / 1000);
  if (n === conto.ultimo) return;
  if (BIP_TIMER.includes(n)) vibraForte();
  conto.ultimo = n;
  // I timer lunghi non devono finire a schermo spento.
  if (n % 60 === 0) tieniAcceso(true);
  if (!n) {
    conto.stato = 'finito';
    conto.finitoAlle = Date.now();
    clearInterval(giroConto);
    suoniConto.lascia();
    vibraLunga();
    lampo();
  }
  disegnaConto();
}

function disegnaConto() {
  const { stato, resta } = conto, n = Math.ceil(resta / 1000), finito = stato === 'finito';
  el('cifre').textContent = finito ? 'Tempo!' : scriviTempo(n);
  const ultimi = n <= 10;
  if (el('conto').classList.contains('ultimi') !== ultimi) {
    el('conto').classList.toggle('ultimi', ultimi);
    coloraBarra(el('conto'), true);
  }
  el('pausa').hidden = finito;
  el('pausa').querySelector('use').setAttribute('href', stato === 'corre' ? '#i-pausa' : '#i-avvia');
  el('pausa').querySelector('span').textContent = stato === 'corre' ? 'Pausa' : 'Riprendi';
  // Il lettore di schermo legge solo i momenti importanti.
  el('voce-conto').textContent = finito ? 'Tempo!' : stato === 'fermo' ? 'In pausa, ' + scriviTempo(n) : n === 10 ? '10 secondi' : '';
  adattaAttrezzi();
}

function pausaConto() {
  // Pausa toccata proprio allo scadere: vale la fine.
  aggiornaConto();
  if (conto.stato === 'finito') return;
  if (conto.stato === 'corre') fermaConto(); else { riprendiConto(); return; }
  disegnaConto();
}

function ricominciaConto() {
  // Chi stava toccando Pausa allo scadere non deve far ripartire il tempo.
  if (conto.stato === 'finito' && Date.now() - conto.finitoAlle < 1000) return;
  suoniConto.zitto();
  conto.resta = conto.totale * 1000;
  conto.ultimo = conto.totale;
  riprendiConto();
}

function tornaDalConto() {
  const lasciato = conto && conto.stato !== 'finito' ? conto : null;
  const correva = lasciato && lasciato.stato === 'corre';
  const da = conto ? conto.da : 'tempo';
  apriSchermata(da);
  if (lasciato) avviso('Timer fermato', () => {
    conto = lasciato;
    apriSchermata('conto');
    if (correva) riprendiConto(); else disegnaConto();
  });
}

// --- Lettera a caso ---

const ALFABETO = 'ABCDEFGHILMNOPQRSTUVZ';
const STRANIERE = 'JKWXY';
let lettera = '';
let lettereUscite = [];
let letteraDalle = 0;

const lettereInGioco = () => (ALFABETO + (el('straniere').checked ? STRANIERE : '')).split('');

function nuovaLettera() {
  // Un doppio tocco non deve bruciare una lettera.
  if (performance.now() - letteraDalle < 350) return;
  letteraDalle = performance.now();
  let libere = lettereInGioco().filter(l => l !== lettera);
  if (el('non-ripetere').checked) {
    libere = libere.filter(l => !lettereUscite.includes(l));
    if (!libere.length) {
      lettereUscite = [];
      libere = lettereInGioco().filter(l => l !== lettera);
      avviso('Erano uscite tutte: si ricomincia');
    }
  }
  lettera = aCaso(libere);
  if (!lettereUscite.includes(lettera)) lettereUscite.push(lettera);
  vibra();
  scriviLettera();
  anima(el('lettera'), [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 220 });
}

function scriviLettera() {
  el('lettera').textContent = lettera;
  el('invito-lettera').textContent = lettera ? 'Tocca per cambiarla' : 'Tocca per una lettera';
  el('lettere-uscite').textContent = lettereUscite.length ? 'Già uscite: ' + lettereUscite.join(' ') : '';
  el('azzera-lettere').setAttribute('aria-disabled', String(!lettereUscite.length));
  adattaAttrezzi();
}

function azzeraLettere() {
  if (!lettereUscite.length) return;
  const prima = { lettera, lettereUscite };
  lettera = '';
  lettereUscite = [];
  scriviLettera();
  avviso('Si ricomincia da capo', () => { ({ lettera, lettereUscite } = prima); scriviLettera(); });
}

// --- Parola a caso: si sceglie solo la lunghezza ---

const LUNGHEZZE = { tutte: [1, 99], corte: [1, 5], medie: [6, 8], lunghe: [9, 99] };
const paroleUscite = new Set();
let parolaDalCaso = '';
let casoDalle = 0;

function nuovaParola() {
  if (performance.now() - casoDalle < 350) return;
  caricaParole().then(() => {
    casoDalle = performance.now();
    const [da, a] = LUNGHEZZE[document.querySelector('[name=lunghezza]:checked').value];
    const adatte = parole.filter(p => p.length >= da && p.length <= a);
    let libere = adatte.filter(p => !paroleUscite.has(p));
    if (!libere.length) { adatte.forEach(p => paroleUscite.delete(p)); libere = adatte.filter(p => p !== parolaDalCaso); }
    parolaDalCaso = aCaso(libere);
    paroleUscite.add(parolaDalCaso);
    vibra();
    scriviParola();
    anima(el('parola-caso'), [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180 });
  }, () => avviso('Non riesco a caricare le parole. Riprova.'));
}

function scriviParola() {
  el('parola-caso').textContent = parolaDalCaso;
  el('invito-parola').textContent = parolaDalCaso ? 'Tocca per cambiarla' : 'Tocca per una parola';
  adattaAttrezzi();
}

// --- Misure e comandi ---

function adattaAttrezzi() {
  const cifre = el('cifre'), carta = el('nuova-lettera');
  if (schermataAperta === 'conto' && cifre.parentNode.clientWidth) {
    // Sempre la misura delle cifre piu' larghe: il numero non deve saltare a ogni secondo.
    const testo = conto.stato === 'finito' ? 'Tempo!' : scriviTempo(conto.totale).replace(/\d/g, '0');
    cifre.style.fontSize = Math.min(cifre.parentNode.clientHeight * .8, (cifre.parentNode.clientWidth - 24) / larghezza(testo)) + 'px';
  }
  const foglio = el('nuova-parola');
  if (schermataAperta === 'parola' && foglio.clientWidth && parolaDalCaso) el('parola-caso').style.fontSize = Math.min(96, (foglio.clientHeight - 60) * .7, (foglio.clientWidth - 32) / larghezza(parolaDalCaso)) + 'px';
  if (schermataAperta === 'lettere' && carta.clientWidth) el('lettera').style.fontSize = Math.min(carta.clientHeight - 70, carta.clientWidth * .8, 420) + 'px';
}

document.querySelectorAll('[data-secondi]').forEach(b =>
  b.addEventListener('click', () => avviaConto(b.closest('.schermo').id, Number(b.dataset.secondi))));
el('pausa').addEventListener('click', pausaConto);
el('ricomincia').addEventListener('click', ricominciaConto);
el('chiudi-conto').addEventListener('click', tornaDalConto);
INDIETRO.conto = tornaDalConto;
alCambio.push(fermaConto);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || schermataAperta !== 'conto' || conto.stato !== 'corre') return;
  // Al ritorno i suoni si riprogrammano: intanto l'audio puo' essersi fermato.
  if (conto.fine > Date.now()) suonaConto(); else suoniConto.zitto();
  aggiornaConto();
});

el('nuova-lettera').addEventListener('click', nuovaLettera);
el('azzera-lettere').addEventListener('click', azzeraLettere);
['non-ripetere', 'straniere'].forEach(id => {
  const salvato = ricordato(id);
  if (salvato !== null) el(id).checked = salvato === 'si';
  el(id).addEventListener('change', () => ricorda(id, el(id).checked ? 'si' : 'no'));
});

el('apri-tempo').addEventListener('click', () => apriSchermata('tempo'));
el('nuova-parola').addEventListener('click', nuovaParola);
el('apri-parola').addEventListener('click', () => { apriSchermata('parola'); scriviParola(); });
el('apri-lettere').addEventListener('click', () => { apriSchermata('lettere'); scriviLettera(); });
alRidimensiona.push(adattaAttrezzi);
