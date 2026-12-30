'use strict';
// "Condividi": manda il link di Mazzetto con il menu del telefono.

/** Sempre il sito pubblico: dentro l'app Android la pagina ha un indirizzo suo. */
const LINK = 'https://ccsnobb.github.io/mazzetto/';
const INVITO = 'Mazzetto: giochi da fare in compagnia';
let attesaCopiato = 0;

function scriviCondividi(testo) {
  clearTimeout(attesaCopiato);
  el('condividi-testo').textContent = testo;
  attesaCopiato = setTimeout(() => { el('condividi-testo').textContent = 'Condividi'; }, 4000);
}

/** Dove il menu non c'e' (alcuni computer) si copia il link. */
function copiaLink() {
  // Se non si puo' nemmeno copiare, almeno si legge.
  if (!navigator.clipboard) { scriviCondividi(LINK.slice(8)); return; }
  navigator.clipboard.writeText(LINK).then(() => scriviCondividi('Link copiato'), () => scriviCondividi(LINK.slice(8)));
}

el('condividi').addEventListener('click', () => {
  if (nativo) { nativo.condividi(INVITO + '\n' + LINK); return; }
  if (!navigator.share) { copiaLink(); return; }
  navigator.share({ title: 'Mazzetto', text: INVITO, url: LINK }).catch(e => {
    // AbortError: menu chiuso senza scegliere. InvalidStateError: e' gia' aperto.
    if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') copiaLink();
  });
});
