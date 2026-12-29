'use strict';
// Indizi. L'app da' solo la parola, il tempo e un posto dove scrivere: il resto si fa a voce.

const SECONDI_GIRA = 5;     // per girare il telefono verso gli altri
const SECONDI_MINUTO = 60;
const SECONDI_PAROLA = 10;  // del minuto: poi parte il minigioco

// --- Turno di chi indovina ---

let parolaTurno = '';
const paroleUsate = new Set();
let inizioTurno = 0;
let faseTurno = '';
let giroTurno = 0;
const suoniTurno = canaleSuoni();
let fermaGioco = null;
let ultimoGioco = -1;

const secondiTurno = () => (performance.now() - inizioTurno) / 1000;

/** Quando suonare, in secondi dall'inizio del turno. */
function suoniDelTurno() {
  const fine = SECONDI_GIRA + SECONDI_MINUTO;
  return {
    rigira: SECONDI_GIRA + SECONDI_PAROLA,
    bip: [fine - 10, fine - 3, fine - 2, fine - 1]
  };
}

/** Programma i suoni non ancora passati, [trascorsi] secondi dopo l'inizio. */
function programmaTurno(contesto, destinazione, trascorsi) {
  const ora = contesto.currentTime - trascorsi;
  const s = suoniDelTurno();
  // Due note che salgono: diverso dai bip, per chi non sente vibrare (iPhone).
  if (s.rigira > trascorsi) {
    bip(contesto, destinazione, ora + s.rigira, .18, 523);
    bip(contesto, destinazione, ora + s.rigira + .2, .35, 784);
  }
  s.bip.filter(t => t > trascorsi).forEach(t => bip(contesto, destinazione, ora + t, .15, 880));
}

function suonaTurno() {
  const giro = inizioTurno;
  suoniTurno.suona(
    () => schermataAperta === 'turno' && giro === inizioTurno && faseTurno !== 'fine',
    uscita => programmaTurno(audio, uscita, secondiTurno()));
}

function scegliParola() {
  let libere = parole.filter(p => !paroleUsate.has(p));
  if (!libere.length) { paroleUsate.clear(); libere = parole; }
  parolaTurno = libere[Math.floor(Math.random() * libere.length)];
  paroleUsate.add(parolaTurno);
}

function iniziaTurno() {
  scegliParola();
  faseTurno = '';
  inizioTurno = performance.now();
  apriSchermata('turno');
  aggiornaTurno();
  suonaTurno();
  giroTurno = setInterval(aggiornaTurno, 100);
}

function aggiornaTurno() {
  const t = secondiTurno();
  const fase = t < SECONDI_GIRA ? 'gira'
    : t < SECONDI_GIRA + SECONDI_PAROLA ? 'parola'
    : t < SECONDI_GIRA + SECONDI_MINUTO ? 'gioco' : 'fine';
  const restano = Math.max(0, Math.ceil((fase === 'gira' ? 0 : SECONDI_MINUTO) + SECONDI_GIRA - t));
  const numero = fase === 'gira' ? el('gira-conto') : el('orologio');
  if (numero.textContent !== String(restano)) numero.textContent = restano;
  el('orologio').classList.toggle('ultimi', fase === 'gioco' && restano <= 10);
  if (fase === faseTurno) return;
  const prima = faseTurno;
  faseTurno = fase;
  el('turno').dataset.fase = fase;
  // La parola non resta nella pagina: torna solo tenendo premuto l'occhio.
  el('parola-turno').textContent = fase === 'parola' ? parolaTurno : '';
  if (fase === 'parola') adattaIndizi();
  if (fase === 'gioco') {
    if (prima === 'parola') vibraLunga();
    nuovoMinigioco();
  } else fermaMinigioco();
  if (fase === 'fine') { clearInterval(giroTurno); suoniTurno.zitto(); }
  coloraBarra(el('turno'), true);
}

function nuovoMinigioco() {
  apriMinigioco(aCaso(MINIGIOCHI.map((g, i) => i).filter(i => i !== ultimoGioco)));
}

function apriMinigioco(quale) {
  fermaMinigioco();
  ultimoGioco = quale;
  document.querySelectorAll('#scelta-gioco button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === quale)));
  fermaGioco = MINIGIOCHI[quale](el('campo'));
}

function fermaMinigioco() {
  if (fermaGioco) fermaGioco();
  fermaGioco = null;
  el('campo').textContent = '';
}

/** Tre pulsanti sotto al gioco: rispondono subito, appena toccati. */
document.querySelectorAll('#scelta-gioco button').forEach((b, i) => {
  const scegliGioco = () => { if (i !== ultimoGioco || !fermaGioco) { vibra(); apriMinigioco(i); } };
  b.addEventListener('pointerdown', scegliGioco);
  b.addEventListener('click', scegliGioco);
});

// --- Indizio di chi scrive ---

function faseIndizio(fase) {
  el('indizio').dataset.fase = fase;
  el('scrivi').hidden = fase !== 'scrivi';
  el('coperto').hidden = fase !== 'coperto';
  el('mostrato').hidden = fase !== 'mostrato';
  el('indizio-grande').textContent = fase === 'mostrato' ? el('campo-indizio').value : '';
  coloraBarra(el('indizio'), true);
  if (fase === 'scrivi') el('campo-indizio').focus();
  else el(fase).focus({ preventScroll: true });
  if (fase === 'mostrato') adattaIndizi();
}

function scriviIndizio() {
  el('campo-indizio').value = '';
  mostra('indizio');
  faseIndizio('scrivi');
}

el('campo-indizio').addEventListener('input', e => {
  // Una parola sola: gli spazi non entrano. Mentre la tastiera compone non si tocca nulla.
  if (!e.isComposing && /\s/.test(e.target.value)) e.target.value = e.target.value.replace(/\s+/g, '');
});
el('scrivi').addEventListener('submit', e => {
  e.preventDefault();
  const campo = el('campo-indizio');
  campo.value = campo.value.trim().split(/\s+/)[0];
  if (!campo.value) { campo.focus(); return; }
  campo.blur();
  faseIndizio('coperto');
});
el('coperto').addEventListener('click', () => faseIndizio('mostrato'));
el('mostrato').addEventListener('click', tornaIndizi);

// --- Contatore: un tocco +1, tenendo premuto si azzera ---

const MILLISECONDI_AZZERA = 1500;
let punti = 0;
let tieniPunti = 0;
let toccoPunti = 0;

function scriviPunti() {
  el('punti').querySelector('.quanti').textContent = punti;
  el('punti').setAttribute('aria-label', 'Punti: ' + punti);
}

function coriandoli() {
  const r = el('punti').getBoundingClientRect();
  for (let i = 0; i < 44; i++) {
    const c = document.createElement('i');
    c.className = 'coriandolo';
    c.style.cssText = 'left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height / 2) + 'px;background:' + COLORI_FIORE[i % 4];
    const a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 190;
    const x = Math.cos(a) * d, y = Math.sin(a) * d - 110, g = Math.random() * 900 - 450;
    const m = anima(c, [
      { transform: 'translate(0,0)', opacity: 1 },
      { transform: 'translate(' + x + 'px,' + y + 'px) rotate(' + g + 'deg)', opacity: 1, offset: .45, easing: 'ease-in' },
      { transform: 'translate(' + x * 1.25 + 'px,' + (y + 420) + 'px) rotate(' + g * 2 + 'deg)', opacity: 0 }
    ], { duration: 1300 + Math.random() * 600, easing: 'cubic-bezier(.1,.7,.3,1)' });
    if (!m) return;
    m.onfinish = m.oncancel = () => c.remove();
    el('indizi').appendChild(c);
  }
}

function aggiungiPunto() {
  punti++;
  scriviPunti();
  vibra();
  anima(el('punti'), [{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 260 });
  coriandoli();
}

function lasciaPunti() {
  clearTimeout(tieniPunti);
  tieniPunti = 0;
  el('punti').classList.remove('svuota');
}

el('punti').addEventListener('pointerdown', () => {
  toccoPunti = performance.now();
  if (!punti) return;
  el('punti').classList.add('svuota');
  tieniPunti = setTimeout(() => {
    lasciaPunti();
    punti = 0;
    scriviPunti();
    vibraForte();
  }, MILLISECONDI_AZZERA);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el('punti').addEventListener(t, lasciaPunti));
el('punti').addEventListener('contextmenu', e => e.preventDefault());
el('punti').addEventListener('click', e => {
  // detail 0: tastiera o lettore di schermo. Una pressione lunga lasciata a meta' non conta.
  if (e.detail === 0 || performance.now() - toccoPunti < 400) aggiungiPunto();
});

// --- Schermate ---

function adattaIndizi() {
  ['parola-turno', 'indizio-grande'].forEach(id => riempi(el(id)));
}

function tornaIndizi() { apriSchermata('indizi'); }

alCambio.push(() => {
  clearInterval(giroTurno);
  suoniTurno.zitto();
  fermaMinigioco();
  lasciaPunti();
  faseTurno = '';
  el('parola-turno').textContent = '';
  document.querySelectorAll('.coriandolo').forEach(c => c.remove());
});

el('indovino').addEventListener('click', iniziaTurno);
el('scrivo').addEventListener('click', scriviIndizio);
el('chiudi-turno').addEventListener('click', tornaIndizi);
preparaOcchio(el('occhio'), el('rivedi'), () => parolaTurno);
el('chiudi-indizio').addEventListener('click', indietroIndizi);
el('regole-apri-indizi').addEventListener('click', () => apriSchermata('regole-indizi'));
el('chiudi-regole-indizi').addEventListener('click', tornaIndizi);

/** Un passo indietro dentro a Indizi; dall'indizio coperto si torna a correggerlo. */
function indietroIndizi() {
  if (schermataAperta === 'indizio' && el('indizio').dataset.fase === 'coperto') faseIndizio('scrivi');
  else tornaIndizi();
}

INDIETRO.turno = INDIETRO.indizio = INDIETRO['regole-indizi'] = indietroIndizi;
alRidimensiona.push(adattaIndizi);
document.addEventListener('visibilitychange', () => {
  if (schermataAperta !== 'turno' || faseTurno === 'fine') return;
  // Il tempo continua a correre: al ritorno si riprogrammano solo i suoni che mancano.
  if (document.hidden) suoniTurno.zitto(); else { aggiornaTurno(); suonaTurno(); }
});
scriviPunti();
