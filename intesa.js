'use strict';
// D'intesa: due suggeriscono una parola a testa, il terzo indovina.

const SECONDI_INTESA = 60;
const PASSI_INTESA = 3;
const suoniIntesa = canaleSuoni();
const paroleIntesa = new Set();
/** { parola, prossima, fatte, resta, fine, corre }. fatte: { parola, esito }, per contare e per annullare. */
let intesa = null;
let giroIntesa = 0;
let intesaFinita = 0;
let parolaDalle = 0;

function pescaIntesa() {
  let libere = parole.filter(p => !paroleIntesa.has(p));
  if (!libere.length) { paroleIntesa.clear(); libere = parole; }
  const parola = aCaso(libere);
  paroleIntesa.add(parola);
  return parola;
}

const quante = esito => intesa.fatte.filter(f => f.esito === esito).length;

function iniziaIntesa() {
  // Un tocco dato allo scadere non deve far ripartire il gioco.
  if (Date.now() - intesaFinita < 1000) return;
  intesa = { parola: pescaIntesa(), prossima: null, fatte: [], resta: SECONDI_INTESA * 1000, corre: false };
  apriSchermata('intesa');
  correIntesa();
}

const restaIntesa = () => intesa.corre ? Math.max(0, intesa.fine - Date.now()) : intesa.resta;

function correIntesa() {
  intesa.fine = Date.now() + intesa.resta;
  intesa.corre = true;
  clearInterval(giroIntesa);
  giroIntesa = setInterval(aggiornaIntesa, 100);
  suonaIntesa();
  disegnaIntesa();
}

function fermaIntesa() {
  clearInterval(giroIntesa);
  suoniIntesa.zitto();
  if (!intesa || !intesa.corre) return;
  intesa.resta = restaIntesa();
  intesa.corre = false;
}

function suonaIntesa() {
  const t = intesa;
  suoniIntesa.suona(
    () => schermataAperta === 'intesa' && t === intesa && t.corre,
    uscita => {
      const adesso = audio.currentTime, resta = restaIntesa() / 1000;
      if (resta > 10) bip(audio, uscita, adesso + resta - 10, .15, 880);
      if (resta > 0) bip(audio, uscita, adesso + resta, .8, 1320);
    });
}

function aggiornaIntesa() {
  if (!intesa) return;
  const n = Math.ceil(restaIntesa() / 1000);
  if (el('tempo-intesa').textContent !== String(n)) el('tempo-intesa').textContent = n;
  el('tempo-intesa').classList.toggle('finito', n <= 10);
  if (n === 0) finisciIntesa();
}

function disegnaIntesa() {
  const restano = PASSI_INTESA - quante('passo');
  el('parola-intesa').textContent = intesa.parola;
  el('annulla-intesa').setAttribute('aria-disabled', String(!intesa.fatte.length));
  el('passo').textContent = 'Passo (' + restano + ')';
  el('passo').setAttribute('aria-disabled', String(!restano));
  parolaDalle = Date.now();
  aggiornaIntesa();
  adattaIntesa();
}

/** esito: 'indovinata', 'sbagliata' o 'passo'. In ogni caso si va alla parola dopo. */
function prossimaIntesa(esito) {
  // Un doppio tocco non deve saltare una parola mai letta.
  if (Date.now() - parolaDalle < 350 || restaIntesa() <= 0) return;
  if (esito === 'passo' && quante('passo') === PASSI_INTESA) return;
  intesa.fatte.push({ parola: intesa.parola, esito });
  intesa.parola = intesa.prossima || pescaIntesa();
  intesa.prossima = null;
  vibra();
  disegnaIntesa();
  anima(el('carta-intesa'), [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
}

function annullaIntesa() {
  if (!intesa.fatte.length) return;
  intesa.prossima = intesa.parola;
  intesa.parola = intesa.fatte.pop().parola;
  vibra();
  disegnaIntesa();
}

function finisciIntesa() {
  const indovinate = quante('indovinata'), sbagliate = quante('sbagliata');
  clearInterval(giroIntesa);
  intesa = null;
  intesaFinita = Date.now();
  vibraLunga();
  suoniIntesa.lascia();
  apriSchermata('dintesa');
  el('esito-intesa').innerHTML = '<b>' + (indovinate === 1 ? '1 indovinata' : indovinate + ' indovinate') + '</b>' +
    (sbagliate === 1 ? '1 sbagliata' : sbagliate + ' sbagliate');
}

function tornaIntesa() {
  const lasciata = schermataAperta === 'intesa' ? intesa : null;
  el('esito-intesa').textContent = '';
  apriSchermata('dintesa');
  if (lasciata) avviso('Turno interrotto', () => {
    intesa = lasciata;
    apriSchermata('intesa');
    correIntesa();
  });
}

function adattaIntesa() {
  const s = el('carta-intesa');
  if (schermataAperta !== 'intesa' || !s.clientWidth) return;
  el('parola-intesa').style.fontSize = Math.min(84, (s.clientHeight - 70) * .6, (s.clientWidth - 36) / larghezza(el('parola-intesa').textContent)) + 'px';
}

alCambio.push(fermaIntesa);
el('inizia-intesa').addEventListener('click', iniziaIntesa);
['passo', 'sbagliata', 'indovinata'].forEach(e =>
  el(e === 'passo' ? 'passo' : e + '-intesa').addEventListener('click', () => prossimaIntesa(e)));
el('annulla-intesa').addEventListener('click', annullaIntesa);
['chiudi-intesa', 'chiudi-regole-intesa'].forEach(id => el(id).addEventListener('click', tornaIntesa));
el('regole-apri-intesa').addEventListener('click', () => apriSchermata('regole-intesa'));
INDIETRO.intesa = INDIETRO['regole-intesa'] = tornaIntesa;
alRidimensiona.push(adattaIntesa);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || schermataAperta !== 'intesa' || !intesa || !intesa.corre) return;
  if (restaIntesa() > 0) suonaIntesa(); else suoniIntesa.zitto();
  aggiornaIntesa();
});
