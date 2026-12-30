'use strict';
// Contatore e colore dello sfondo, uguali in tutti i giochi che hanno una .conta nella barra.

const MILLISECONDI_AZZERA_CONTA = 1200;
/** Il primo e' quello di sempre. */
const COLORI_SFONDO = ['verde', 'azzurro', 'giallo', 'rosso', 'lilla'];

function ricorda(chiave, valore) {
  try { localStorage.setItem('mazzetto-' + chiave, valore); } catch (e) { /* memoria non disponibile */ }
}

function ricordato(chiave) {
  try { return localStorage.getItem('mazzetto-' + chiave); } catch (e) { return null; }
}

let coloreSfondo = Math.max(0, COLORI_SFONDO.indexOf(ricordato('sfondo')));

function applicaSfondo() {
  const nome = COLORI_SFONDO[coloreSfondo];
  if (coloreSfondo) document.documentElement.dataset.sfondo = nome;
  else delete document.documentElement.dataset.sfondo;
  document.querySelectorAll('.colore').forEach(b => b.setAttribute('aria-label', 'Sfondo ' + nome));
}

function preparaConta(scatola) {
  const chiave = 'conta-' + scatola.dataset.gioco;
  let n = Math.max(0, parseInt(ricordato(chiave), 10) || 0);
  let attesa = 0;
  let premuto = false;
  scatola.setAttribute('role', 'group');
  scatola.setAttribute('aria-label', 'Contatore');
  scatola.innerHTML = '<button class="tasto togli" aria-label="Uno in meno">−</button><button class="quanto"></button>' +
    '<button class="tasto metti" aria-label="Uno in più">+</button>' +
    '<button class="tasto colore" data-spiega="Cambia colore, per riconoscere la squadra.">' + icona('i-colore') + '</button>' +
    '<span class="solo-voce" aria-live="polite"></span>';
  const quanto = scatola.querySelector('.quanto');

  const scrivi = nuovo => {
    n = Math.max(0, nuovo);
    quanto.textContent = n;
    quanto.setAttribute('aria-label', n + ', azzera');
    scatola.querySelector('.togli').setAttribute('aria-disabled', String(!n));
    ricorda(chiave, n);
  };
  const cambia = passo => {
    if (n + passo < 0) return;
    nascondiAvviso();
    scrivi(n + passo);
    scatola.querySelector('[aria-live]').textContent = n;
    vibra();
    anima(quanto, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 200 });
  };
  const azzera = () => {
    if (!n) return;
    const prima = n;
    scrivi(0);
    vibraForte();
    avviso('Contatore azzerato', () => scrivi(prima));
  };
  const lascia = () => { clearTimeout(attesa); attesa = 0; };

  scatola.querySelector('.togli').addEventListener('click', () => cambia(-1));
  scatola.querySelector('.metti').addEventListener('click', () => cambia(1));
  quanto.addEventListener('pointerdown', () => {
    lascia();
    premuto = false;
    attesa = setTimeout(() => { premuto = true; azzera(); }, MILLISECONDI_AZZERA_CONTA);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => quanto.addEventListener(t, lascia));
  quanto.addEventListener('contextmenu', e => e.preventDefault());
  quanto.addEventListener('click', e => {
    // detail 0: tastiera o lettore di schermo, che non possono tenere premuto.
    if (e.detail === 0) azzera();
    else if (!premuto && n) avviso('Tieni premuto il numero per azzerare');
  });
  alCambio.push(lascia);
  scatola.querySelector('.colore').addEventListener('click', () => {
    coloreSfondo = (coloreSfondo + 1) % COLORI_SFONDO.length;
    ricorda('sfondo', COLORI_SFONDO[coloreSfondo]);
    applicaSfondo();
    coloraBarra(el(schermataAperta), true);
  });
  scrivi(n);
}

document.querySelectorAll('.conta').forEach(preparaConta);
applicaSfondo();
