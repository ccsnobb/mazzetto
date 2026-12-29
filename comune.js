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

/** [vista] da' il colore alla barra di stato, se non e' lo sfondo normale. */
function mostra(nome, vista) {
  alCambio.forEach(f => f(nome));
  schermataAperta = nome;
  document.querySelectorAll('.schermo').forEach(s => {
    s.hidden = s.id !== nome;
    s.classList.remove('esce');
  });
  nascondiAvviso();
  coloraBarra(vista || document.body, nome !== 'giochi');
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
  righello.font = '700 100px ' + getComputedStyle(document.body).fontFamily;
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
  attesaAvviso = setTimeout(nascondiAvviso, annulla ? 8000 : 4000);
}

function nascondiAvviso() {
  clearTimeout(attesaAvviso);
  el('avviso').classList.remove('visibile');
  el('avviso-testo').textContent = '';
}

if ('serviceWorker' in navigator && !nativo) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
