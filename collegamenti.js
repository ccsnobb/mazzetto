'use strict';
// Collegamenti. La partita vive solo in memoria: se l'app si chiude si ricomincia.

const NUMERO_CARTE = 500;
const PERCENTUALE_COLORATE = 15;
const CARTE_INIZIALI = 5;
const SECONDI_TIMER = 3;
const NOMI = {
  azzurra: 'Carta azzurra',
  gialla: 'Carta gialla con uguale',
  rossa: 'Carta rossa con ics'
};
const FIORI = { azzurra: 'nontiscordardime', gialla: 'margherita', rossa: 'papavero' };
const SIMBOLI = { gialla: 'uguale', rossa: 'per' };

let mazzo = [];
let mano = [];
let scarti = [];
let ordine = 0;
let aperta = null;
let scelta = null;
let animCarta = null;
let vistaFino = 0;
let scorrimento = 0;

// --- Regole ---

/** Parole tutte diverse, 15% gialle, 15% rosse, le altre azzurre. */
function generaMazzo(elenco) {
  const p = mescola(elenco.slice());
  const colorate = NUMERO_CARTE * PERCENTUALE_COLORATE / 100;
  const carte = [];
  for (let i = 0; i < NUMERO_CARTE; i++) {
    carte.push({
      sopra: p[i * 2], sotto: p[i * 2 + 1], ordine: 0,
      tipo: i < colorate ? 'gialla' : i < colorate * 2 ? 'rossa' : 'azzurra'
    });
  }
  return mescola(carte);
}

/** Restituisce quante carte ha pescato davvero. */
function pescaCarte(numero) {
  let pescate = 0;
  while (pescate < numero) {
    if (!mazzo.length) {
      // Mazzo finito: gli scarti tornano nel mazzo.
      if (!scarti.length) break;
      mazzo = mescola(scarti);
      scarti = [];
    }
    const carta = mazzo.pop();
    carta.ordine = ++ordine;
    mano.push(carta);
    pescate++;
  }
  return pescate;
}

function scartaCarta(carta) {
  mano.splice(mano.indexOf(carta), 1);
  scarti.push(carta);
}

function riprendiCarta(carta) {
  if (mano.indexOf(carta) >= 0) return;
  const da = scarti.indexOf(carta) >= 0 ? scarti : mazzo;
  da.splice(da.indexOf(carta), 1);
  mano.push(carta);
  mano.sort((a, b) => a.ordine - b.ordine);
}

// --- Schermate ---

alCambio.push(nome => {
  if (animCarta) { animCarta.cancel(); animCarta = null; }
  if (nome !== 'home') fermaTimer();
});

function disegnaMano() {
  el('conteggio').textContent = mano.length + (mano.length === 1 ? ' carta' : ' carte');
  el('vuoto').hidden = mano.length > 0;
  el('elenco').textContent = '';
  let nuove = 0;
  mano.forEach(carta => {
    const voce = document.createElement('li');
    const b = document.createElement('button');
    b.className = 'piccola ' + carta.tipo;
    b.innerHTML = '<b class="solo-voce">' + NOMI[carta.tipo] + ': </b><span></span><i class="mezzo"><i class="linea"></i>' +
      (SIMBOLI[carta.tipo] ? icona('i-' + SIMBOLI[carta.tipo]) : '') + '<i class="linea fine"></i></i><span></span>' +
      icona('f-' + FIORI[carta.tipo], 'fiore');
    const meta = b.querySelectorAll('span');
    meta[0].textContent = carta.sopra;
    meta[1].textContent = carta.sotto;
    b.addEventListener('click', () => apri(carta, b));
    voce.appendChild(b);
    el('elenco').appendChild(voce);
    // Le carte appena pescate arrivano dal basso, una dopo l'altra.
    if (carta.ordine > vistaFino) {
      anima(b, [{ opacity: 0, transform: 'translateY(120px) rotate(7deg) scale(.8)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, delay: 70 * nuove++, easing: 'cubic-bezier(.2,.9,.3,1.15)', fill: 'backwards' });
    }
  });
  vistaFino = ordine;
  adattaMano();
}

/** Ritaglio che fa coincidere la carta grande con quella piccola. */
function ritaglio(b) {
  const r = b.getBoundingClientRect();
  return 'inset(' + [r.top, innerWidth - r.right, innerHeight - r.bottom, r.left].map(v => v + 'px').join(' ') + ' round 16px)';
}

/** [carta] e' quella da ritrovare nella home; con [scartata] la carta grande cade via. */
function tornaHome(carta, scartata) {
  const grande = el('carta');
  const eraAperta = !!aperta;
  aperta = null;
  deseleziona();
  mostra('home');
  disegnaMano();
  el('scorri').scrollTop = scorrimento;
  const posto = mano.indexOf(carta);
  const piccola = posto >= 0 ? el('elenco').children[posto].firstChild : null;
  (piccola || el('conteggio')).focus({ preventScroll: true });
  if (!eraAperta || !(piccola || scartata)) return;
  grande.hidden = false;
  grande.classList.add('esce');
  animCarta = anima(grande, scartata
    ? [{ transform: 'none', opacity: 1 }, { transform: 'translateY(70%) rotate(9deg) scale(.6)', opacity: 0 }]
    : [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: ritaglio(piccola) }],
  { duration: scartata ? 300 : 220, easing: 'ease-in' });
  const fine = () => { grande.hidden = true; grande.classList.remove('esce'); animCarta = null; };
  if (animCarta) animCarta.onfinish = fine; else fine();
}

function scorriInFondo() {
  const s = el('scorri');
  if (movimentoRidotto.matches || !('scrollBehavior' in s.style)) s.scrollTop = s.scrollHeight;
  else s.scrollTo({ top: s.scrollHeight, behavior: 'smooth' });
}

function pesca(numero) {
  const pescate = pescaCarte(numero);
  disegnaMano();
  scorriInFondo();
  vibra();
  if (pescate < numero) avviso('Il mazzo è finito');
}

function apri(carta, piccola) {
  const da = ritaglio(piccola);
  scorrimento = el('scorri').scrollTop;
  aperta = carta;
  el('carta').className = 'schermo ' + carta.tipo;
  el('carta-nome').textContent = NOMI[carta.tipo];
  el('parola-sopra').textContent = carta.sopra;
  el('parola-sotto').textContent = carta.sotto;
  el('carta').querySelector('.fiore use').setAttribute('href', '#f-' + FIORI[carta.tipo]);
  const simbolo = SIMBOLI[carta.tipo];
  el('simbolo').hidden = !simbolo;
  if (simbolo) {
    el('simbolo').setAttribute('aria-label', carta.tipo === 'gialla' ? 'Uguale' : 'Ics');
    el('simbolo').querySelector('use').setAttribute('href', '#i-' + simbolo);
  }
  deseleziona();
  mostra('carta', el('carta'));
  adattaCarta();
  el('carta-nome').focus();
  // La carta si allarga dal suo posto; la home resta sotto finche' non ha finito.
  animCarta = anima(el('carta'), [{ clipPath: da }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }],
    { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  if (animCarta) {
    el('home').hidden = false;
    el('home').classList.add('esce');
    animCarta.onfinish = () => { el('home').hidden = true; el('home').classList.remove('esce'); animCarta = null; };
  }
}

function deseleziona() {
  scelta = null;
  el('carta').classList.remove('scelta');
  ['parola-sopra', 'parola-sotto', 'simbolo'].forEach(id => el(id).setAttribute('aria-pressed', 'false'));
  el('pesca-due').setAttribute('aria-disabled', 'true');
}

function scegli(id) {
  const stessa = scelta === id;
  deseleziona();
  if (stessa) return;
  scelta = id;
  nascondiAvviso();
  vibra();
  el('carta').classList.add('scelta');
  el(id).setAttribute('aria-pressed', 'true');
  // Si possono pescare due carte solo con il simbolo (= o x) selezionato.
  el('pesca-due').setAttribute('aria-disabled', String(id !== 'simbolo'));
}

// --- Grandezza delle parole: la piu' grande che ci sta per intero ---

function adattaMano() {
  const prima = el('elenco').querySelector('.piccola');
  if (!prima) return;
  const spazio = prima.clientWidth - 16;
  const massimo = Math.min(1.5 * rem(), 48);
  el('elenco').querySelectorAll('.piccola > span').forEach(s => {
    s.style.fontSize = Math.min(massimo, spazio / larghezza(s.textContent)) + 'px';
  });
}

function adattaCarta() {
  if (!aperta) return;
  const meta = el('meta-sopra');
  const massimo = Math.min(Math.max(72, 4.5 * rem()), meta.clientHeight * 0.45);
  const spazio = meta.clientWidth - 48;
  const misura = Math.min(massimo, spazio / Math.max(larghezza(aperta.sopra), larghezza(aperta.sotto)));
  el('parola-sopra').style.fontSize = el('parola-sotto').style.fontSize = misura + 'px';
}

function adatta() { adattaMano(); adattaCarta(); }

// --- Timer sonoro ---

let audio = null;
let uscita = null;
let attese = [];
let giroTimer = 0;

// L'orecchio non e' lineare: al quadrato il cursore sembra regolare.
const guadagno = () => Math.pow(el('volume').value / 100, 2);

/** Un bip alla fine di ogni secondo; l'ultimo e' piu' lungo e piu' acuto. */
function programmaBip(contesto, destinazione, partenza) {
  for (let s = 1; s <= SECONDI_TIMER; s++) {
    const ultimo = s === SECONDI_TIMER;
    const da = partenza + s;
    const a = da + (ultimo ? 0.5 : 0.15);
    const suono = contesto.createOscillator();
    const forma = contesto.createGain();
    suono.frequency.value = ultimo ? 1320 : 880;
    // Inizio e fine sfumati, per non sentire "clic".
    forma.gain.setValueAtTime(0, da);
    forma.gain.linearRampToValueAtTime(0.9, da + 0.01);
    forma.gain.setValueAtTime(0.9, a - 0.01);
    forma.gain.linearRampToValueAtTime(0, a);
    suono.connect(forma);
    forma.connect(destinazione);
    suono.start(da);
    suono.stop(a);
  }
}

function avviaTimer() {
  fermaTimer();
  if (Number(el('volume').value) === 0) avviso('Il volume è a zero: i bip non si sentono');
  const giro = giroTimer;
  // Contesto creato e sbloccato dentro al tocco: iOS altrimenti non fa sentire nulla.
  try {
    // iOS 17+: i bip si sentono anche con l'iPhone in modalita' silenziosa.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    avviso('Audio non disponibile');
    return;
  }
  const parti = () => {
    if (giro !== giroTimer) return;
    uscita = audio.createGain();
    uscita.gain.value = guadagno();
    uscita.connect(audio.destination);
    programmaBip(audio, uscita, audio.currentTime);
    el('timer').classList.add('conta');
    for (let s = 0; s < SECONDI_TIMER; s++) {
      attese.push(setTimeout(() => { el('timer-testo').textContent = SECONDI_TIMER - s; }, s * 1000));
    }
    attese.push(setTimeout(() => { el('timer-testo').textContent = 'Timer'; el('timer').classList.remove('conta'); }, SECONDI_TIMER * 1000));
  };
  if (audio.state === 'running') parti();
  else audio.resume().then(parti, () => avviso('Audio non disponibile'));
}

function fermaTimer() {
  giroTimer++;
  attese.forEach(clearTimeout);
  attese = [];
  if (uscita) uscita.disconnect();
  uscita = null;
  el('timer').classList.remove('conta');
  el('timer-testo').textContent = 'Timer';
}

// --- Comandi ---

// aria-disabled e non disabled: VoiceOver lo legge e il tocco non arriva alla carta sotto.
const spento = id => el(id).getAttribute('aria-disabled') === 'true';

function nuovaPartita() {
  const prima = { mazzo, mano, scarti, ordine };
  mazzo = generaMazzo(parole);
  mano = [];
  scarti = [];
  ordine = vistaFino = scorrimento = 0;
  pescaCarte(CARTE_INIZIALI);
  vibra();
  tornaHome();
  if (!prima.mano.length) return;
  avviso('Nuova partita', () => {
    mazzo = prima.mazzo;
    mano = prima.mano;
    scarti = prima.scarti;
    ordine = vistaFino = prima.ordine;
    tornaHome();
  });
}

/** Dalla home dei giochi: riprende le carte in mano, se ce ne sono. */
function apriCollegamenti() {
  if (mano.length) tornaHome();
  else nuovaPartita();
}

el('nuova').addEventListener('click', nuovaPartita);
el('pesca').addEventListener('click', () => pesca(1));
el('timer').addEventListener('click', avviaTimer);

el('carta').addEventListener('click', e => { if (!e.target.closest('button')) tornaHome(aperta); });
el('indietro').addEventListener('click', () => tornaHome(aperta));
['parola-sopra', 'parola-sotto', 'simbolo'].forEach(id => el(id).addEventListener('click', () => scegli(id)));
el('scarta').addEventListener('click', () => {
  const carta = aperta;
  scartaCarta(carta);
  vibra();
  tornaHome(null, true);
  avviso('Carta scartata', () => {
    scorrimento = el('scorri').scrollTop;
    riprendiCarta(carta);
    tornaHome(carta);
  });
});
el('pesca-due').addEventListener('click', () => {
  if (spento('pesca-due')) {
    avviso(SIMBOLI[aperta.tipo] ? 'Prima tocca il simbolo ' + (aperta.tipo === 'gialla' ? '=' : '×')
      : 'Pesca 2 vale solo per le carte con = o ×');
    return;
  }
  const carta = aperta;
  // Prima si pesca e poi si scarta: la stessa carta non puo' tornare subito in mano.
  const pescate = pescaCarte(2);
  scartaCarta(carta);
  vibra();
  tornaHome(null, true);
  scorriInFondo();
  if (pescate < 2) avviso('Il mazzo è finito');
});

function aggiornaVolume() {
  el('volume').setAttribute('aria-valuetext', el('volume').value + '%');
  el('icona-volume').setAttribute('href', Number(el('volume').value) === 0 ? '#i-muto' : '#i-volume');
  if (uscita) uscita.gain.value = guadagno();
}
try {
  const salvato = localStorage.getItem('mazzetto-volume');
  if (salvato !== null) el('volume').value = salvato;
} catch (e) { /* memoria non disponibile: resta il 70% */ }
el('volume').addEventListener('input', () => {
  aggiornaVolume();
  try { localStorage.setItem('mazzetto-volume', el('volume').value); } catch (e) { /* idem */ }
});

window.addEventListener('resize', adatta);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) fermaTimer(); else adatta();
});
aggiornaVolume();

// --- Come si gioca ---

function apriRegole() {
  scorrimento = el('scorri').scrollTop;
  mostra('regole');
  el('regole').querySelector('.pagina').scrollTop = 0;
  el('regole').querySelector('h1').focus();
}

function chiudiRegole() {
  mostra('home');
  adatta();
  el('scorri').scrollTop = scorrimento;
  el('regole-home').focus({ preventScroll: true });
}

el('regole-home').addEventListener('click', apriRegole);
['chiudi-regole', 'regole-capito'].forEach(id => el(id).addEventListener('click', chiudiRegole));
