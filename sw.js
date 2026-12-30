// A ogni pubblicazione cambiare il numero: cosi' i telefoni scaricano la versione nuova.
const VERSIONE = 'mazzetto-11';
const FILE = ['./', 'index.html', 'tema.css', 'collegamenti.css', 'indizi.css', 'scarabocchi.css', 'imbucato.css', 'vietate.css', 'dieci.css', 'conta.css', 'attrezzi.css', 'patata.css', 'installa.css', 'comune.js', 'collegamenti.js', 'minigiochi.js', 'indizi.js', 'scarabocchi.js', 'imbucato.js', 'vietate.js', 'dieci.js', 'conta.js', 'attrezzi.js', 'patata.js', 'intesa.js', 'installa.js', 'condividi.js', 'giochi.js', 'parole.txt', 'disegni.txt', 'vietate.txt', 'estremi.txt', 'temi.txt',
  'caratteri/atkinson-hyperlegible-latin-400-normal.woff2', 'caratteri/atkinson-hyperlegible-latin-700-normal.woff2',
  'caratteri/zilla-slab-latin-700-normal.woff2', 'caratteri/molle-latin-400-italic.woff2', 'manifest.webmanifest',
  'apple-touch-icon.png', 'icona-192.png', 'icona-512.png', 'icona-maschera-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIONE)
    .then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Solo le nostre: sullo stesso indirizzo possono esserci altri siti.
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => /^(progettino|mazzetto)-/.test(n) && n !== VERSIONE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(VERSIONE)
    .then(c => c.match(e.request, { ignoreSearch: true }))
    .then(r => r || fetch(e.request)));
});
