'use strict';
// D'intesa: due suggeriscono una parola a testa, il terzo ferma il tempo e risponde.

const SECONDI_INTESA = 60;
const PASSI_INTESA = 3;
const suoniIntesa = canaleSuoni();
const paroleIntesa = new Set();
/** { parola, resta, fine, corre, passi, giuste, sbagliate }. fine in Date.now(). */
let intesa = null;
let giroIntesa = 0;
let intesaFinita = 0;
let parolaDalle = 0;

function nuovaIntesa() {
  let libere = parole.filter(p => !paroleIntesa.has(p));
  if (!libere.length) { paroleIntesa.clear(); libere = parole; }
  intesa.parola = aCaso(libere);
  paroleIntesa.add(intesa.parola);
  parolaDalle = Date.now();
}

function iniziaIntesa() {
  // Un tocco dato allo scadere non deve far ripartire il gioco.
  if (Date.now() - intesaFinita < 1000) return;
  intesa = { resta: SECONDI_INTESA * 1000, corre: false, passi: PASSI_INTESA, giuste: 0, sbagliate: 0 };
  nuovaIntesa();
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
  const { parola, corre, passi } = intesa;
  el('parola-intesa').textContent = parola;
  el('stato-intesa').textContent = corre ? 'Una parola a testa' : 'Tempo fermo: che cosa ha risposto?';
  el('intesa-corre').hidden = !corre;
  el('intesa-ferma').hidden = corre;
  el('annulla-stop').setAttribute('aria-disabled', String(corre));
  el('passo').querySelector('span').textContent = 'Passo (' + passi + ')';
  el('passo').setAttribute('aria-disabled', String(!passi));
  aggiornaIntesa();
  adattaIntesa();
}

function cambiaIntesa() {
  nuovaIntesa();
  vibra();
  disegnaIntesa();
  anima(el('carta-intesa'), [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
}

function passoIntesa() {
  if (!intesa.corre || !intesa.passi || Date.now() - parolaDalle < 350 || restaIntesa() <= 0) return;
  intesa.passi--;
  cambiaIntesa();
}

function stopIntesa() {
  if (!intesa.corre || restaIntesa() <= 0) return;
  fermaIntesa();
  vibra();
  disegnaIntesa();
}

function rispostaIntesa(giusta) {
  if (intesa.corre) return;
  if (giusta) intesa.giuste++; else intesa.sbagliate++;
  nuovaIntesa();
  vibra();
  correIntesa();
}

function finisciIntesa() {
  const { giuste, sbagliate } = intesa, punti = giuste - sbagliate;
  clearInterval(giroIntesa);
  intesa = null;
  intesaFinita = Date.now();
  vibraLunga();
  suoniIntesa.lascia();
  apriSchermata('dintesa');
  el('esito-intesa').innerHTML = '<b>Tempo! ' + punti + (Math.abs(punti) === 1 ? ' punto' : ' punti') + '</b> ' +
    giuste + (giuste === 1 ? ' indovinata' : ' indovinate') + ', ' + sbagliate + (sbagliate === 1 ? ' sbagliata' : ' sbagliate');
}

function tornaIntesa() {
  const lasciata = schermataAperta === 'intesa' ? intesa : null;
  const correva = lasciata && lasciata.corre;
  el('esito-intesa').textContent = '';
  apriSchermata('dintesa');
  if (lasciata) avviso('Turno interrotto', () => {
    intesa = lasciata;
    apriSchermata('intesa');
    if (correva) correIntesa(); else disegnaIntesa();
  });
}

function adattaIntesa() {
  const s = el('carta-intesa');
  if (schermataAperta !== 'intesa' || !s.clientWidth) return;
  el('parola-intesa').style.fontSize = Math.min(84, (s.clientHeight - 70) * .6, (s.clientWidth - 36) / larghezza(el('parola-intesa').textContent)) + 'px';
}

alCambio.push(fermaIntesa);
el('inizia-intesa').addEventListener('click', iniziaIntesa);
el('passo').addEventListener('click', passoIntesa);
el('stop').addEventListener('click', stopIntesa);
el('sbagliata').addEventListener('click', () => rispostaIntesa(false));
el('giusta').addEventListener('click', () => rispostaIntesa(true));
el('annulla-stop').addEventListener('click', () => { if (!intesa.corre) correIntesa(); });
['chiudi-intesa', 'chiudi-regole-intesa'].forEach(id => el(id).addEventListener('click', tornaIntesa));
el('regole-apri-intesa').addEventListener('click', () => apriSchermata('regole-intesa'));
INDIETRO.intesa = INDIETRO['regole-intesa'] = tornaIntesa;
alRidimensiona.push(adattaIntesa);
document.addEventListener('visibilitychange', () => {
  if (document.hidden || schermataAperta !== 'intesa' || !intesa || !intesa.corre) return;
  if (restaIntesa() > 0) suonaIntesa(); else suoniIntesa.zitto();
  aggiornaIntesa();
});
