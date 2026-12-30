'use strict';
// Da uno a dieci: due estremi, un numero segreto e una barra per indovinarlo.

/** Coppie [estremo dell'1, estremo del 10]. */
let estremi = null;
let letturaEstremi = null;
const estremiUsciti = new Set();

function caricaEstremi() {
  if (!letturaEstremi) {
    letturaEstremi = fetch('estremi.txt')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => { estremi = t.split(/\r?\n/).filter(Boolean).map(r => r.split(' | ')); })
      .catch(e => { letturaEstremi = null; throw e; });
  }
  return letturaEstremi;
}

// --- Scelgo io: gli estremi li leggono tutti, il numero solo chi tiene premuto l'occhio ---

/** { coppia, numero }. Il numero entra nella pagina solo mentre si preme. */
let cartaDieci = null;

function nuovaScelta() {
  let liberi = estremi.filter(c => !estremiUsciti.has(c));
  if (!liberi.length) { estremiUsciti.clear(); liberi = estremi; }
  const coppia = aCaso(liberi);
  estremiUsciti.add(coppia);
  cartaDieci = { coppia, numero: 1 + Math.floor(Math.random() * 10) };
}

function scriviScelta() {
  el('estremo-uno').textContent = cartaDieci.coppia[0];
  el('estremo-dieci').textContent = cartaDieci.coppia[1];
  adattaDieci();
}

function apriScelta() {
  apriSchermata('scelgo');
  scriviScelta();
}

function cambiaScelta() {
  const prima = cartaDieci;
  nuovaScelta();
  scriviScelta();
  avviso('Nuova carta', () => { cartaDieci = prima; scriviScelta(); });
}

/** Il piu' grande possibile, su una o due righe: si deve leggere anche dall'altra parte del tavolo. */
function misuraEstremo(p) {
  const s = p.parentNode;
  if (!p.textContent || !s.clientWidth) return;
  const largo = s.clientWidth - 28, alto = s.clientHeight - 68, parti = p.textContent.split(' ');
  let misura = Math.min(alto / 1.12, largo / larghezza(p.textContent));
  for (let i = 1; i < parti.length; i++) {
    const riga = Math.max(larghezza(parti.slice(0, i).join(' ')), larghezza(parti.slice(i).join(' ')));
    misura = Math.max(misura, Math.min(alto / 2.24, largo / riga));
  }
  p.style.fontSize = Math.min(76, misura * .98) + 'px';
}

function adattaDieci() { ['estremo-uno', 'estremo-dieci'].forEach(id => misuraEstremo(el(id))); }

preparaOcchio(el('occhio-dieci'), el('numero-segreto'), () => String(cartaDieci.numero), {
  ritardo: 300,
  misura: () => {},
  breve: () => avviso("Tieni premuto l'occhio")
});

// --- Indovino io: si scorre il dito sulla barra ---

/** Zero: non ancora scelto. */
let mioNumero = 0;
let ditoBarra = null;

function scriviNumero(n) {
  mioNumero = n;
  const barra = el('barra-dieci');
  el('mio-numero').textContent = n || '?';
  el('invito-dieci').textContent = n ? '' : 'Scorri il dito sulla barra';
  barra.setAttribute('aria-valuenow', n || 1);
  barra.setAttribute('aria-valuetext', n ? String(n) : 'Non ancora scelto');
  document.querySelectorAll('#barra-dieci span').forEach((s, i) => s.classList.toggle('qui', i + 1 === n));
}

function numeroSotto(e) {
  const r = el('barra-dieci').getBoundingClientRect();
  const n = Math.max(1, Math.min(10, Math.floor((e.clientX - r.left) / r.width * 10) + 1));
  if (n === mioNumero) return;
  scriviNumero(n);
  vibra();
}

el('barra-dieci').addEventListener('pointerdown', e => {
  if (ditoBarra !== null) return;
  ditoBarra = e.pointerId;
  try { el('barra-dieci').setPointerCapture(ditoBarra); } catch (x) { /* dito gia' alzato */ }
  numeroSotto(e);
});
el('barra-dieci').addEventListener('pointermove', e => { if (e.pointerId === ditoBarra) numeroSotto(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t =>
  el('barra-dieci').addEventListener(t, e => { if (e.pointerId === ditoBarra) ditoBarra = null; }));
el('barra-dieci').addEventListener('keydown', e => {
  const passo = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  const n = e.key === 'Home' ? 1 : e.key === 'End' ? 10 : passo ? Math.max(1, Math.min(10, mioNumero + passo)) : 0;
  if (!n) return;
  e.preventDefault();
  scriviNumero(n);
});

// --- Schermate ---

function apriDieci() { return caricaEstremi().then(tornaDieci); }

function tornaDieci() {
  const lasciata = schermataAperta === 'scelgo' ? cartaDieci : null;
  apriSchermata('dieci');
  if (lasciata) avviso('Carta chiusa', () => { cartaDieci = lasciata; apriScelta(); });
}

alCambio.push(() => { ditoBarra = null; });
el('scelgo-io').addEventListener('click', () => { nuovaScelta(); apriScelta(); });
el('indovino-dieci').addEventListener('click', () => { scriviNumero(0); apriSchermata('indovina'); });
el('cambia-dieci').addEventListener('click', cambiaScelta);
['chiudi-scelgo', 'chiudi-indovina', 'chiudi-regole-dieci'].forEach(id => el(id).addEventListener('click', tornaDieci));
el('regole-apri-dieci').addEventListener('click', () => apriSchermata('regole-dieci'));
INDIETRO.scelgo = INDIETRO.indovina = INDIETRO['regole-dieci'] = tornaDieci;
alRidimensiona.push(adattaDieci);
