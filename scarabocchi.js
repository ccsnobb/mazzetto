'use strict';
// Scarabocchi: una carta con cinque parole, un foglio e un minuto.

const SECONDI_DISEGNO = 60;
const CATEGORIE = {
  Animale: ['zampa', 'azzurra'],
  Oggetto: ['tazza', 'gialla'],
  Luogo: ['luogo', 'verde'],
  Azione: ['azione', 'rossa'],
  Difficile: ['difficile', 'lilla']
};

let disegni = null;
let letturaDisegni = null;
const disegniUsati = {};

function caricaDisegni() {
  if (!letturaDisegni) {
    letturaDisegni = fetch('disegni.txt')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => {
        disegni = {};
        t.split('#').slice(1).forEach(b => {
          const [nome, ...righe] = b.trim().split(/\r?\n/);
          disegni[nome.trim()] = righe.join(',').split(',').map(p => p.trim()).filter(Boolean);
        });
      })
      .catch(e => { letturaDisegni = null; throw e; });
  }
  return letturaDisegni;
}

// --- Carta con cinque parole ---

function pescaScheda() {
  return Object.keys(CATEGORIE).map(c => {
    const usate = disegniUsati[c] || (disegniUsati[c] = new Set());
    let libere = disegni[c].filter(p => !usate.has(p));
    if (!libere.length) { usate.clear(); libere = disegni[c]; }
    const parola = aCaso(libere);
    usate.add(parola);
    return { categoria: c, parola };
  });
}

function apriScheda() {
  const voci = el('voci');
  voci.textContent = '';
  pescaScheda().forEach(({ categoria, parola }, i) => {
    const b = document.createElement('button');
    b.className = 'voce ' + CATEGORIE[categoria][1];
    b.innerHTML = icona('i-' + CATEGORIE[categoria][0]) + '<span><small>' + categoria + '</small> <b></b></span>';
    b.querySelector('b').textContent = parola;
    b.addEventListener('click', () => iniziaDisegno(categoria, parola));
    voci.appendChild(b);
    anima(b, [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }],
      { duration: 260, delay: i * 45, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards' });
  });
  apriSchermata('scheda');
  adattaScarabocchi();
}

// --- Foglio ---

/**
 * Il disegno aperto. tratti: elenco di punti, con null al posto di "foglio pulito".
 * libero: il minuto e' scaduto e chi disegna ha scelto di continuare.
 */
let disegno = null;
let tratto = null;
let dito = null;
let giroDisegno = 0;
const suoniDisegno = canaleSuoni();

const restanoDisegno = () => SECONDI_DISEGNO - (performance.now() - disegno.inizio) / 1000;
const pennaFerma = () => !disegno.libero && restanoDisegno() <= 0;

function iniziaDisegno(categoria, parola) {
  const f = el('foglio');
  disegno = {
    parola, categoria: el('mostra-categoria').checked ? categoria : null,
    tratti: [], inizio: performance.now(), libero: false, largo: 0, alto: 0
  };
  apriFoglio();
  disegno.largo = f.clientWidth;
  disegno.alto = f.clientHeight;
  ridisegna();
}

function apriFoglio() {
  scriviCategoria();
  apriSchermata('disegno');
  ridisegna();
  clearInterval(giroDisegno);
  giroDisegno = setInterval(aggiornaMinuto, 200);
  aggiornaMinuto();
  suonaFine();
}

/** In alto, per chi deve indovinare; solo se chi disegna l'ha lasciata visibile. */
function scriviCategoria() {
  const c = disegno.categoria;
  const striscia = el('categoria');
  striscia.hidden = !c;
  if (!c) return;
  striscia.className = CATEGORIE[c][1];
  striscia.innerHTML = icona('i-' + CATEGORIE[c][0]) + c;
}

function aggiornaMinuto() {
  const n = Math.max(0, Math.ceil(restanoDisegno()));
  const ferma = pennaFerma();
  if (el('minuto').textContent !== String(n)) el('minuto').textContent = n;
  el('minuto').classList.toggle('finito', ferma);
  el('minuto').style.visibility = disegno.libero ? 'hidden' : '';
  el('continua').hidden = !ferma;
  if (ferma) finisciTratto();
  if (n === 0) clearInterval(giroDisegno);
}

/** Un piccolo bip allo scadere. */
function suonaFine() {
  const questo = disegno;
  suoniDisegno.zitto();
  if (restanoDisegno() <= 0) return;
  suoniDisegno.suona(
    () => schermataAperta === 'disegno' && questo === disegno && restanoDisegno() > 0,
    uscita => bip(audio, uscita, audio.currentTime + restanoDisegno(), .15, 880));
}

/** Il foglio nasce con una misura: se il telefono si gira, il disegno si adatta intero. */
function scalaFoglio() {
  const f = el('foglio');
  if (!disegno || !disegno.largo) return { s: 1, x: 0, y: 0 };
  const s = Math.min(f.clientWidth / disegno.largo, f.clientHeight / disegno.alto);
  return { s, x: (f.clientWidth - disegno.largo * s) / 2, y: (f.clientHeight - disegno.alto * s) / 2 };
}

function pennello() {
  const f = el('foglio');
  const d = Math.min(3, window.devicePixelRatio || 1);
  const k = scalaFoglio();
  const c = f.getContext('2d');
  c.setTransform(d * k.s, 0, 0, d * k.s, d * k.x, d * k.y);
  c.lineWidth = 6;
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = c.fillStyle = '#17231D';
  return c;
}

/** Curva morbida che passa a meta' tra un punto e l'altro; da [da] in poi. */
function traccia(c, p, da) {
  c.beginPath();
  if (p.length === 1) { c.arc(p[0][0], p[0][1], 3, 0, Math.PI * 2); c.fill(); return; }
  const mezzo = i => [(p[i - 1][0] + p[i][0]) / 2, (p[i - 1][1] + p[i][1]) / 2];
  const i0 = Math.max(1, da || 1);
  if (i0 === 1) c.moveTo(p[0][0], p[0][1]); else c.moveTo(...mezzo(i0 - 1));
  for (let i = i0; i < p.length; i++) c.quadraticCurveTo(p[i - 1][0], p[i - 1][1], ...mezzo(i));
  c.stroke();
}

function fineTratto(c, p) {
  if (p.length < 2) return;
  const a = p[p.length - 2], b = p[p.length - 1];
  c.beginPath();
  c.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  c.lineTo(b[0], b[1]);
  c.stroke();
}

function ridisegna() {
  const f = el('foglio');
  if (!disegno || !f.clientWidth) return;
  const d = Math.min(3, window.devicePixelRatio || 1);
  f.width = Math.round(f.clientWidth * d);
  f.height = Math.round(f.clientHeight * d);
  const c = pennello();
  disegno.tratti.slice(disegno.tratti.lastIndexOf(null) + 1).forEach(p => { traccia(c, p); fineTratto(c, p); });
  aggiornaGomma();
}

function aggiornaGomma() {
  const t = disegno.tratti;
  el('togli-tratto').setAttribute('aria-disabled', String(!t.length));
  el('foglio-pulito').setAttribute('aria-disabled', String(!t.length || t[t.length - 1] === null));
}

function punto(e) {
  const r = el('foglio').getBoundingClientRect();
  const k = scalaFoglio();
  return [(e.clientX - r.left - k.x) / k.s, (e.clientY - r.top - k.y) / k.s];
}

el('foglio').addEventListener('pointerdown', e => {
  // Un dito alla volta: il palmo appoggiato non disegna.
  if (dito !== null || pennaFerma() || (e.pointerType === 'mouse' && e.button)) return;
  e.preventDefault();
  dito = e.pointerId;
  if (e.target.setPointerCapture) try { e.target.setPointerCapture(dito); } catch (x) { /* gia' sollevato */ }
  tratto = [punto(e)];
  disegno.tratti.push(tratto);
  traccia(pennello(), tratto);
  aggiornaGomma();
});
el('foglio').addEventListener('pointermove', e => {
  if (e.pointerId !== dito || !tratto) return;
  const da = tratto.length;
  const passi = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  (passi.length ? passi : [e]).forEach(x => tratto.push(punto(x)));
  traccia(pennello(), tratto, da);
});
function finisciTratto() {
  if (tratto) fineTratto(pennello(), tratto);
  tratto = dito = null;
}
function alzaDito(e) { if (e.pointerId === dito) finisciTratto(); }
['pointerup', 'pointercancel'].forEach(t => el('foglio').addEventListener(t, alzaDito));

el('togli-tratto').addEventListener('click', () => {
  if (!disegno.tratti.length) return;
  disegno.tratti.pop();
  tratto = null;
  vibra();
  ridisegna();
});
el('foglio-pulito').addEventListener('click', () => {
  if (el('foglio-pulito').getAttribute('aria-disabled') === 'true') return;
  // Anche il foglio pulito si annulla.
  disegno.tratti.push(null);
  tratto = null;
  vibra();
  ridisegna();
});

el('continua').addEventListener('click', () => {
  disegno.libero = true;
  vibra();
  aggiornaMinuto();
});

preparaOcchio(el('occhio-disegno'), el('rivedi-disegno'), () => disegno.parola);

// --- Schermate ---

function adattaScarabocchi() {
  document.querySelectorAll('.voce b').forEach(b => {
    const spazio = b.parentNode.clientWidth;
    if (spazio) b.style.fontSize = Math.min(1.75 * rem(), 46, spazio * .98 / larghezza(b.textContent)) + 'px';
  });
  if (schermataAperta === 'disegno') ridisegna();
}

function tornaScarabocchi() {
  const lasciato = schermataAperta === 'disegno' && disegno.tratti.length ? disegno : null;
  apriSchermata('scarabocchi');
  if (lasciato) avviso('Disegno chiuso', () => { disegno = lasciato; apriFoglio(); });
}

let ultimoIndietro = -9999;

/** Disegnando dal bordo Android sente "indietro": con un disegno sul foglio ne servono due. */
function indietroScarabocchi() {
  if (schermataAperta === 'disegno' && disegno.tratti.length && performance.now() - ultimoIndietro > 3000) {
    ultimoIndietro = performance.now();
    avviso('Ancora indietro per chiudere');
    return;
  }
  ultimoIndietro = -9999;
  tornaScarabocchi();
}

function apriScarabocchi() { return caricaDisegni().then(tornaScarabocchi); }

alCambio.push(() => {
  clearInterval(giroDisegno);
  suoniDisegno.zitto();
  tratto = dito = null;
});

el('disegno-io').addEventListener('click', apriScheda);
['chiudi-scheda', 'chiudi-disegno', 'chiudi-regole-scarabocchi'].forEach(id => el(id).addEventListener('click', tornaScarabocchi));
el('regole-apri-scarabocchi').addEventListener('click', () => apriSchermata('regole-scarabocchi'));
INDIETRO.scheda = INDIETRO.disegno = INDIETRO['regole-scarabocchi'] = indietroScarabocchi;
alRidimensiona.push(adattaScarabocchi);
document.addEventListener('visibilitychange', () => {
  if (schermataAperta !== 'disegno') return;
  if (document.hidden) suoniDisegno.zitto(); else { aggiornaMinuto(); suonaFine(); }
});
