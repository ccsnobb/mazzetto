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
  n.children[1].textContent = b.dataset.spiega + ' Per annullare sposta il dito.';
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
      const f = !dentro(b, e.touches[0].clientX, e.touches[0].clientY);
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
