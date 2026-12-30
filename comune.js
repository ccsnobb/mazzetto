'use strict';
// Parti comuni a tutti i giochi di Mazzetto.

const el = id => document.getElementById(id);
const movimentoRidotto = matchMedia('(prefers-reduced-motion: reduce)');
const temaScuro = matchMedia('(prefers-color-scheme: dark)');
/** Presente solo dentro l'app Android. */
const nativo = window.MazzettoAndroid;

// --- Tema ---

function applicaTema(scuro) {
  document.documentElement.dataset.tema = scuro ? 'scuro' : 'chiaro';
  if (typeof aggiornaAspetto === 'function') aggiornaAspetto();
}

/** L'app Android comunica qui tema, grandezza dei caratteri e margini di sistema. */
function aspettoAndroid(a) {
  const s = document.documentElement.style;
  s.fontSize = 16 * a.caratteri + 'px';
  ['sopra', 'destra', 'sotto', 'sinistra'].forEach(l => s.setProperty('--in-' + l, a[l] + 'px'));
  applicaTema(a.scuro);
}

if (nativo) {
  aspettoAndroid(JSON.parse(nativo.aspetto()));
} else {
  applicaTema(temaScuro.matches);
  if (temaScuro.addEventListener) temaScuro.addEventListener('change', () => applicaTema(temaScuro.matches));
}

/** Barra di stato dello stesso colore di [vista]; [indietro]: il tasto indietro serve al gioco. */
function coloraBarra(vista, indietro) {
  const sfondo = getComputedStyle(vista).backgroundColor;
  document.querySelector('meta[name=theme-color]').content = sfondo;
  if (nativo) {
    const c = sfondo.match(/[\d.]+/g).map(Number);
    nativo.stato(c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140, indietro);
  }
}

// --- Schermate ---

let schermataAperta = 'giochi';
/** Ogni gioco puo' aggiungere qui cosa fare quando si cambia schermata. */
const alCambio = [];

function mostra(nome) {
  alCambio.forEach(f => f(nome));
  schermataAperta = nome;
  document.querySelectorAll('.schermo').forEach(s => {
    s.hidden = s.id !== nome;
    s.classList.remove('esce');
  });
  nascondiAvviso();
  coloraBarra(el(nome), nome !== 'giochi');
}

/** Apre una schermata e porta il lettore di schermo sul titolo. */
function apriSchermata(nome) {
  mostra(nome);
  el(nome).querySelector('h1').focus({ preventScroll: true });
}

/** Dove porta il tasto indietro da ogni schermata; se manca, alla home dei giochi. */
const INDIETRO = {};

/** Funzioni che rimettono a misura le parole quando cambiano schermo o caratteri. */
const alRidimensiona = [];
function adattaTutto() { alRidimensiona.forEach(f => f()); }
window.addEventListener('resize', adattaTutto);

// --- Parole, le stesse per tutti i giochi ---

let parole = [];
let lettura = null;

function caricaParole() {
  if (!lettura) {
    lettura = fetch('parole.txt')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => { parole = t.split(/\r?\n/).map(p => p.trim()).filter(Boolean); })
      .catch(e => { lettura = null; throw e; });
  }
  return lettura;
}

// --- Movimento ---

function anima(vista, passi, opzioni) {
  return vista.animate && !movimentoRidotto.matches ? vista.animate(passi, opzioni) : null;
}

/** Un tocco leggero, solo su Android: Safari non lo permette. */
function vibra() { if (nativo) nativo.vibra(); }

/** Piu' decisa, per i bip. */
function vibraForte() {
  if (nativo) nativo.vibraForte();
  else if (navigator.vibrate) navigator.vibrate(120);
}

/** Lunga, da sentire con il telefono in mano senza guardarlo. */
function vibraLunga() {
  if (nativo) nativo.vibraLunga();
  else if (navigator.vibrate) navigator.vibrate(500);
}

// --- Suoni ---

let audio = null;

/** Da chiamare dentro a un tocco, altrimenti iOS non fa sentire nulla. */
function sbloccaAudio(pronto, errore) {
  try {
    // iOS 17+: i bip si sentono anche con l'iPhone in modalita' silenziosa.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    if (errore) errore();
    return;
  }
  if (audio.state === 'running') pronto();
  else audio.resume().then(pronto, errore || (() => {}));
}

function bip(contesto, destinazione, da, durata, frequenza) {
  const a = da + durata;
  const suono = contesto.createOscillator();
  const forma = contesto.createGain();
  suono.frequency.value = frequenza;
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

/** Suoni programmati in anticipo, che si possono zittire tutti insieme. */
function canaleSuoni() {
  let uscita = null;
  const canale = {
    attivo: () => !!uscita,
    zitto() {
      if (uscita) uscita.disconnect();
      uscita = null;
    },
    /** Lascia finire i suoni gia' programmati. */
    lascia() { uscita = null; },
    /** [serve] si controlla quando l'audio e' pronto: intanto la schermata puo' essere cambiata. */
    suona(serve, programma) {
      canale.zitto();
      sbloccaAudio(() => {
        if (!serve()) return;
        canale.zitto();
        uscita = audio.createGain();
        uscita.gain.value = .6;
        uscita.connect(audio.destination);
        programma(uscita);
      });
    }
  };
  return canale;
}

/** Un solo lampo chiaro; con "riduci movimento" un bordo che resta mezzo secondo. */
function lampo() {
  const l = el('lampo');
  if (anima(l, [{ opacity: 0 }, { opacity: .85, offset: .2 }, { opacity: 0 }], { duration: 450 })) return;
  l.classList.add('fermo');
  setTimeout(() => l.classList.remove('fermo'), 500);
}

// --- Schermo acceso mentre si gioca, fino a 10 minuti dall'ultimo tocco ---

let voglioAcceso = false;
let blocco = null;
/** Schermate in cui lo schermo non si spegne. */
const IN_GIOCO = ['home', 'carta', 'turno', 'indizio', 'scheda', 'disegno', 'passa', 'vietate', 'scelgo', 'indovina', 'conto', 'lettere', 'parola', 'patata', 'intesa'];
let spegni = 0;

function tieniAcceso(acceso) {
  clearTimeout(spegni);
  voglioAcceso = acceso;
  if (acceso) spegni = setTimeout(() => tieniAcceso(false), 600000);
  if (nativo) { nativo.schermoAcceso(acceso); return; }
  if (acceso && !blocco && navigator.wakeLock) {
    blocco = navigator.wakeLock.request('screen').then(b => {
      b.addEventListener('release', () => { blocco = null; });
      if (!voglioAcceso) b.release();
      return b;
    }).catch(() => { blocco = null; });
  } else if (!acceso && blocco) {
    blocco.then(b => { if (b) b.release(); });
  }
}

// --- Pulsanti a simbolo: tocco lungo per leggere, dito fuori per annullare ---

let pressione = null;

function mostraNuvola(b) {
  const n = el('nuvola');
  n.children[0].textContent = b.getAttribute('aria-label');
  n.children[1].textContent = b.dataset.spiega ? b.dataset.spiega + ' Per annullare sposta il dito.' : 'Tieni premuto. Chi indovina non deve guardare!';
  n.hidden = false;
  const r = b.getBoundingClientRect();
  const m = n.getBoundingClientRect();
  n.style.left = Math.max(12, Math.min(innerWidth - m.width - 12, r.left + r.width / 2 - m.width / 2)) + 'px';
  n.style.top = (r.top > m.height + 24 ? r.top - m.height - 14 : r.bottom + 14) + 'px';
}

function finePressione() {
  if (!pressione) return;
  clearTimeout(pressione.attesa);
  pressione.b.classList.remove('premuto', 'fuori');
  el('nuvola').hidden = true;
  pressione = null;
}

function iniziaPressione(b) {
  finePressione();
  b.classList.add('premuto');
  pressione = { b, attesa: setTimeout(() => mostraNuvola(b), 400) };
}

function dentro(b, x, y) {
  const r = b.getBoundingClientRect();
  return x > r.left - 10 && x < r.right + 10 && y > r.top - 10 && y < r.bottom + 10;
}

function preparaPulsanti() {
  document.querySelectorAll('[data-spiega]').forEach(b => {
    b.addEventListener('touchstart', () => iniziaPressione(b), { passive: true });
    b.addEventListener('touchmove', e => {
      if (!pressione) return;
      const f = !dentro(b, e.targetTouches[0].clientX, e.targetTouches[0].clientY);
      b.classList.toggle('fuori', f);
      if (f) { clearTimeout(pressione.attesa); el('nuvola').hidden = true; }
    }, { passive: true });
    // Il clic parte da qui, dentro al tocco: cosi' vale anche dopo un tocco lungo e iOS sblocca l'audio.
    b.addEventListener('touchend', e => {
      e.preventDefault();
      const vale = pressione && dentro(b, e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      finePressione();
      if (vale) b.click();
    });
    b.addEventListener('touchcancel', finePressione);
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('mousedown', () => iniziaPressione(b));
    b.addEventListener('mouseup', finePressione);
    b.addEventListener('mouseleave', finePressione);
  });
}

function mescola(lista) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const x = lista[i]; lista[i] = lista[j]; lista[j] = x;
  }
  return lista;
}

function icona(nome, classe) {
  return '<svg aria-hidden="true"' + (classe ? ' class="' + classe + '"' : '') + '><use href="#' + nome + '"/></svg>';
}

// --- Grandezza delle parole ---

const righello = document.createElement('canvas').getContext('2d');

function larghezza(testo) {
  righello.font = '700 100px Atkinson, system-ui, sans-serif';
  return righello.measureText(testo).width / 100;
}

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

/** Parola piu' grande possibile dentro alla sua scatola. */
function riempi(p) {
  const s = p.parentNode;
  if (p.textContent && s.clientWidth) p.style.fontSize = Math.min(s.clientHeight * .5, (s.clientWidth - 32) / larghezza(p.textContent)) + 'px';
}

// --- Occhio: una parola segreta si rivede solo finche' si tiene premuto ---

/** opzioni: ritardo prima di mostrare, misura(testo) del carattere, breve() per un tocco troppo corto. */
function preparaOcchio(bottone, pannello, parola, opzioni) {
  const o = Object.assign({ ritardo: 700, misura: riempi, breve: null }, opzioni);
  const testo = pannello.firstElementChild;
  let attesa = 0;
  const chiudi = () => {
    clearTimeout(attesa);
    attesa = 0;
    pannello.hidden = true;
    testo.textContent = '';
  };
  const apri = e => {
    e.preventDefault();
    chiudi();
    attesa = setTimeout(() => {
      attesa = 0;
      el('nuvola').hidden = true;
      testo.textContent = parola();
      pannello.hidden = false;
      o.misura(testo);
    }, o.ritardo);
  };
  const lascia = () => {
    const breve = attesa;
    if (!breve && pannello.hidden) return;
    chiudi();
    if (!breve) return;
    if (o.breve) { o.breve(); return; }
    mostraNuvola(bottone);
    setTimeout(() => { if (!pressione) el('nuvola').hidden = true; }, 2200);
  };
  bottone.addEventListener('pointerdown', apri);
  bottone.addEventListener('contextmenu', e => e.preventDefault());
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, lascia));
  bottone.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) apri(e); });
  bottone.addEventListener('keyup', chiudi);
  bottone.addEventListener('blur', chiudi);
  document.addEventListener('visibilitychange', chiudi);
  alCambio.push(() => { chiudi(); el('nuvola').hidden = true; });
}

// --- Avvisi ---

let attesaAvviso = 0;

function avviso(testo, annulla) {
  clearTimeout(attesaAvviso);
  const barra = document.querySelector('.schermo:not([hidden]):not(.esce) .barra');
  if (barra) barra.appendChild(el('avviso'));
  el('avviso-testo').textContent = testo;
  el('annulla').hidden = !annulla;
  el('annulla').onclick = annulla ? () => { nascondiAvviso(); annulla(); } : null;
  el('avviso').classList.add('visibile');
  attesaAvviso = setTimeout(nascondiAvviso, annulla ? 7000 : 4000);
}

function nascondiAvviso() {
  clearTimeout(attesaAvviso);
  el('avviso').classList.remove('visibile');
  el('avviso-testo').textContent = '';
}

if ('serviceWorker' in navigator && !nativo) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
