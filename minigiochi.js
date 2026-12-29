'use strict';
// Tre passatempi muti, da un dito e senza punteggio, per chi aspetta gli indizi.
// Ognuno e' una funzione che riempie [campo] e restituisce come fermarsi.

const COLORI_FIORE = ['#7DBFE3', '#F2C230', '#E8776D', '#B79AD9'];
const aCaso = lista => lista[Math.floor(Math.random() * lista.length)];

/** Petali attorno a (0,0), raggio 50 circa. */
function fiore(petali, colore, cuore) {
  const largo = Math.min(26, 92 / petali);
  let s = '';
  for (let i = 0; i < petali; i++) s += '<ellipse cy="-28" rx="' + largo + '" ry="22" transform="rotate(' + i * 360 / petali + ')"/>';
  return '<g fill="' + colore + '">' + s + '</g><circle r="14" fill="' + (cuore || '#FFFFFF') + '"/>';
}

/** Chiama [passo] a ogni fotogramma con i secondi trascorsi, al massimo 0,05. */
function animazione(passo) {
  let prima = performance.now();
  let id = requestAnimationFrame(function giro(ora) {
    id = requestAnimationFrame(giro);
    passo(Math.max(0, Math.min(.05, (ora - prima) / 1000)));
    prima = ora;
  });
  return () => cancelAnimationFrame(id);
}

// --- Annaffiatoio: tieni premuto, la barretta si riempie, lascia nella zona verde ---
// Niente a caso: la zona parte sempre uguale. A ogni successo e' piu' stretta e veloce, senza un limite.

const ACQUA_ALTO = .86;
const acquaZona = giusti => giusti < 7 ? .24 - giusti * .02 : .1 * Math.pow(.92, giusti - 7);
const acquaVelocita = giusti => .62 + giusti * .07;

function giocoAnnaffiatoio(campo) {
  campo.innerHTML = '<p class="aiuto">Tieni premuto e lascia nel verde</p><svg class="scena" viewBox="0 0 300 400" aria-hidden="true">' +
    '<g class="pianta"><path class="gambo" stroke="#3F9A6B" stroke-width="9" stroke-linecap="round" fill="none"/>' +
    '<g class="testa"><g class="aperto"></g><path class="chiuso" d="M0,16C-18,6 -14,-16 0,-24C14,-16 18,6 0,16Z"/></g></g>' +
    '<path d="M84,338H176L164,394H96Z" fill="#C9694F"/><rect x="76" y="326" width="108" height="18" rx="5" fill="#DB7E63"/>' +
    '<g class="innaffia"><path d="M-6,-20H40V24H-6Z" fill="#4C87A8"/><path d="M-6,12L-36,-14L-42,-6L-6,24Z" fill="#4C87A8"/><path d="M40,-12C62,-14 62,18 40,16" fill="none" stroke="#4C87A8" stroke-width="7"/></g>' +
    '<g class="gocce" fill="#4C9CC7"><circle r="4"/><circle r="4"/><circle r="4"/></g>' +
    '<rect x="264" y="60" width="30" height="330" rx="10" fill="#FFFFFF"/><rect class="acqua" x="264" width="30" fill="#4C9CC7"/><rect class="zona" x="264" width="30" fill="#3F9A6B" fill-opacity=".8" stroke="#17231D" stroke-width="3"/>' +
    '<rect x="264" y="60" width="30" height="330" rx="10" fill="none" stroke="currentColor" stroke-width="4"/><path class="segno" d="M260,0L245,-9V9Z" fill="currentColor"/></svg>';
  const q = s => campo.querySelector(s);
  let livello = 0, daQuando = 0, giusti = 0, passi = 0, premuto = false, stato = 'pronto', attesa = 0;
  let cresce = 0, apre = 0, piega = 0, orologio = 0;
  const zona = () => { const z = acquaZona(giusti); return [ACQUA_ALTO - z, ACQUA_ALTO]; };
  const y = v => 390 - v * 330;
  const nuovo = () => {
    passi = 0; livello = 0; stato = 'pronto';
    const c = COLORI_FIORE[Math.floor(giusti / 3) % 4];
    q('.aperto').innerHTML = fiore([5, 8, 6][Math.floor(giusti / 3) % 3], c);
    q('.chiuso').setAttribute('fill', c);
    segnaZona();
  };
  const segnaZona = () => {
    const z = zona();
    q('.zona').setAttribute('y', y(z[1]));
    q('.zona').setAttribute('height', y(z[0]) - y(z[1]));
  };
  const poi = (nome, ms, fai) => { stato = nome; vibra(); attesa = setTimeout(fai, ms); };
  const quanta = () => acquaVelocita(giusti) * (performance.now() - daQuando) / 1000;
  const troppa = () => {
    premuto = false;
    livello = Math.min(1, livello + .1);
    poi('appassisce', 1000, () => { giusti = Math.max(0, giusti - passi); nuovo(); });
  };
  const giu = () => { if (stato === 'pronto') { livello = 0; daQuando = performance.now(); premuto = true; } };
  const su = () => {
    if (!premuto) return;
    premuto = false;
    // Conta l'istante in cui si alza il dito, non l'ultimo fotogramma.
    livello = quanta();
    const z = zona();
    if (livello > z[1]) { troppa(); return; }
    if (livello < z[0]) { poi('poca', 350, () => { livello = 0; stato = 'pronto'; }); return; }
    // Tre annaffiature giuste e il fiore sboccia.
    giusti++; passi++;
    if (passi === 3) poi('sboccia', 1100, nuovo);
    else poi('bene', 350, () => { livello = 0; stato = 'pronto'; segnaZona(); });
  };
  nuovo();
  campo.addEventListener('pointerdown', giu);
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, su));
  const ferma = animazione(dt => {
    orologio += dt;
    if (premuto) {
      livello = quanta();
      if (livello > zona()[1]) troppa();
    }
    const verso = (ora, meta, forza) => ora + (meta - ora) * Math.min(1, dt * forza);
    cresce = verso(cresce, passi, 8);
    apre = verso(apre, stato === 'sboccia' ? 1 : 0, 9);
    piega = verso(piega, stato === 'appassisce' ? 1 : 0, 5);
    const cima = 286 - cresce * 54;
    const px = 130 - piega * 56, py = cima + piega * 60;
    q('.gambo').setAttribute('d', 'M130,330Q130,' + (cima - piega * 40) + ' ' + px + ',' + py);
    q('.testa').setAttribute('transform', 'translate(' + px + ' ' + py + ') rotate(' + -piega * 150 + ')');
    q('.aperto').setAttribute('transform', 'scale(' + apre * 1.15 + ')');
    q('.chiuso').setAttribute('transform', 'scale(' + (1 - apre) + ')');
    q('.acqua').setAttribute('y', y(livello));
    q('.acqua').setAttribute('height', livello * 330);
    q('.segno').setAttribute('transform', 'translate(0 ' + y(livello) + ')');
    q('.innaffia').setAttribute('transform', 'translate(' + (premuto ? '180 262) rotate(-24)' : '182 272)'));
    q('.gocce').style.opacity = premuto ? 1 : 0;
    [].forEach.call(q('.gocce').children, (g, i) => {
      const k = (orologio * 2.2 + i / 3) % 1;
      g.setAttribute('cx', 136 - k * 5); g.setAttribute('cy', 270 + k * 52);
    });
  });
  return () => {
    ferma(); clearTimeout(attesa);
    campo.removeEventListener('pointerdown', giu);
    ['pointerup', 'pointercancel'].forEach(t => window.removeEventListener(t, su));
  };
}

// --- Intruso: un fiore e' diverso, e la differenza e' sempre nella forma ---

/** Colonne e file, sempre complete, che riempiono meglio lo spazio con circa [quanti] fiori. */
function misuraPrato(w, h, quanti) {
  let scelto = [3, 3], meglio = -1;
  for (let c = 2; c <= 14; c++) {
    for (let r = 2; r <= 10; r++) {
      const lato = Math.min(w / c, h / r), n = c * r;
      if (lato < 48 || n < 6 || n > quanti * 1.35) continue;
      // Prima il numero giusto di fiori, poi lo spazio occupato.
      const voto = Math.min(1, n / quanti) * 2 + n * lato * lato / (w * h);
      if (voto > meglio) { meglio = voto; scelto = [c, r]; }
    }
  }
  return scelto;
}

function giocoIntruso(campo) {
  let livello = 0, attesa = 0;
  const prato = () => {
    const [colonne, file] = misuraPrato(campo.clientWidth - 12, campo.clientHeight - 40, 9 + Math.min(27, livello * 3));
    const quanti = colonne * file;
    const coppia = mescola(livello < 3 ? [4, 12] : livello < 6 ? [5, 8] : aCaso([[5, 6], [6, 7], [4, 5]]).slice());
    const colori = mescola(COLORI_FIORE.slice());
    const giusto = Math.floor(Math.random() * quanti);
    campo.innerHTML = '<p class="aiuto">Trova il fiore diverso</p><div class="prato" style="grid-template:repeat(' + file + ',minmax(0,1fr))/repeat(' + colonne + ',minmax(0,1fr))"></div>';
    for (let i = 0; i < quanti; i++) {
      const b = document.createElement('button');
      const diverso = i === giusto;
      b.setAttribute('aria-label', 'Fiore con ' + coppia[diverso ? 1 : 0] + ' petali');
      // Solo all'inizio cambia anche il colore.
      b.innerHTML = '<svg viewBox="-52 -52 104 104" aria-hidden="true"><g transform="rotate(' + Math.random() * 360 + ')">' +
        fiore(coppia[diverso ? 1 : 0], colori[diverso && livello < 1 ? 1 : 0]) + '</g></svg>';
      b.addEventListener('click', () => {
        if (attesa) return;
        if (!diverso) {
          anima(b, [0, -7, 7, -5, 0].map(x => ({ transform: 'translateX(' + x + 'px)' })), { duration: 260 });
          return;
        }
        vibra();
        livello++;
        b.classList.add('trovato');
        attesa = setTimeout(() => { attesa = 0; prato(); }, 450);
      });
      campo.lastChild.appendChild(b);
    }
  };
  prato();
  return () => clearTimeout(attesa);
}

// --- Pong con i mattoncini: cinque, poi una fila, poi fiori sempre piu' veloci ---
// p petalo, c cuore (due colpi), v verde.

const MURI = [
  ['p.p.p', '.p.p.'],
  ['pppppp'],
  ['..p..', '.pcp.', '..p..', 'v.v.v', '.vvv.'],
  ['p.p.p', 'ppppp', '.ppp.', '..v..', 'v.v.v', '.vvv.'],
  ['.p.p.p.', '..ppp..', 'ppcccpp', '..ppp..', '.p.p.p.'],
  ['.p...p.', 'pcp.pcp', '.p.p.p.', '..pcp..', '...p...', '...v...']
];

function giocoPong(campo) {
  campo.innerHTML = '<p class="aiuto">Trascina la barra</p><div class="muro"></div><svg class="pallina" viewBox="-52 -52 104 104" aria-hidden="true">' + fiore(6, '#F2C230', '#E8776D') + '</svg>' +
    '<div class="racchetta" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15,5L8,12L15,19"/></svg><svg viewBox="0 0 24 24"><path d="M9,5L16,12L9,19"/></svg></div>';
  const palla = campo.querySelector('.pallina'), barra = campo.querySelector('.racchetta'), muro = campo.querySelector('.muro');
  const R = 14, SOPRA = 40;
  let muri = 0, mattoni = [], misura = '', x, y, vx, vy, v, giro = 0, ferma = 0, dove = campo.clientWidth / 2;
  const mezza = () => Math.max(30, 50 - muri * 3);
  const sotto = () => campo.clientHeight - 74;
  const velocita = () => Math.max(520, campo.clientHeight * 1.3) * (1 + muri * .12);
  // Finiti i disegni si ricomincia dai fiori.
  const disegnoMuro = () => MURI[muri < MURI.length ? muri : 2 + (muri - 2) % (MURI.length - 2)];
  const costruisci = () => {
    muro.textContent = '';
    mattoni = [];
    const colore = COLORI_FIORE[[2, 0, 2, 3, 0, 2][muri % 6]];
    disegnoMuro().forEach((riga, r) => riga.split('').forEach((t, c) => {
      if (t === '.') return;
      const m = document.createElement('i');
      m.innerHTML = '<b style="background:' + (t === 'c' ? '#F2C230' : t === 'v' ? '#3F9A6B' : colore) + '"></b>';
      m.classList.toggle('duro', t === 'c');
      muro.appendChild(m);
      mattoni.push({ m, r, c, colpi: t === 'c' ? 2 : 1 });
    }));
    disponi();
  };
  /** Mette i mattoncini al loro posto; anche quando il telefono si gira. */
  const disponi = () => {
    const w = campo.clientWidth, h = campo.clientHeight, d = disegnoMuro();
    misura = w + 'x' + h;
    const alto = Math.min(d.length > 2 ? 34 : 28, h * .45 / d.length);
    const largo = Math.min(w / d[0].length, d.length > 2 ? alto * 1.5 : 90);
    const lato = (w - largo * d[0].length) / 2;
    mattoni.forEach(k => {
      k.x = lato + k.c * largo; k.y = SOPRA + k.r * alto; k.w = largo; k.h = alto;
      k.m.style.cssText = 'left:' + k.x + 'px;top:' + k.y + 'px;width:' + largo + 'px;height:' + alto + 'px';
    });
  };
  const batti = () => { ferma = .6; v = velocita(); vx = v * .38; vy = -v * .925; };
  const muovi = e => { dove = e.clientX - campo.getBoundingClientRect().left; };
  campo.addEventListener('pointerdown', muovi);
  campo.addEventListener('pointermove', muovi);
  costruisci();
  batti();

  /** Un pezzetto di strada: cosi' la pallina veloce non salta i mattoncini. */
  const avanza = (dt, w, h, px) => {
    x += vx * dt; y += vy * dt;
    if (x < R) { x = R; vx = Math.abs(vx); }
    if (x > w - R) { x = w - R; vx = -Math.abs(vx); }
    if (y < R) { y = R; vy = Math.abs(vy); }
    const colpito = mattoni.find(k => {
      const cx = Math.max(k.x, Math.min(k.x + k.w, x)), cy = Math.max(k.y, Math.min(k.y + k.h, y));
      return (x - cx) * (x - cx) + (y - cy) * (y - cy) < R * R;
    });
    if (colpito) {
      const dx = (x - colpito.x - colpito.w / 2) / (colpito.w / 2 + R);
      const dy = (y - colpito.y - colpito.h / 2) / (colpito.h / 2 + R);
      if (Math.abs(dx) > Math.abs(dy)) vx = Math.abs(vx) * Math.sign(dx); else vy = Math.abs(vy) * (Math.sign(dy) || 1);
      if (--colpito.colpi) colpito.m.classList.remove('duro');
      else { mattoni.splice(mattoni.indexOf(colpito), 1); colpito.m.classList.add('rotto'); }
      vibra();
      if (!mattoni.length) { muri++; costruisci(); batti(); return; }
    }
    if (vy > 0 && y + R >= sotto() && y < sotto() + 12 && Math.abs(x - px) < mezza() + R * .6) {
      // Piu' colpisci di lato, piu' la pallina parte di lato.
      v = Math.min(v * 1.03, velocita() * 1.5);
      const a = Math.max(-1, Math.min(1, (x - px) / mezza())) * 1.05;
      vx = Math.sin(a) * v; vy = -Math.cos(a) * v; y = sotto() - R;
    }
    if (y > h + R * 2) batti();
  };
  const smetti = animazione(dt => {
    const w = campo.clientWidth, h = campo.clientHeight;
    if (misura !== w + 'x' + h) disponi();
    const px = Math.max(mezza(), Math.min(w - mezza(), dove));
    if (ferma > 0) { ferma -= dt; x = px; y = sotto() - R; }
    else {
      const pezzi = Math.ceil(v * dt / 6) || 1;
      for (let i = 0; i < pezzi && ferma <= 0; i++) avanza(dt / pezzi, w, h, px);
    }
    giro += vx * dt;
    palla.style.transform = 'translate(' + (x - R) + 'px,' + (y - R) + 'px) rotate(' + giro + 'deg)';
    barra.style.width = mezza() * 2 + 'px';
    barra.style.transform = 'translate(' + (px - mezza()) + 'px,' + sotto() + 'px)';
  });
  return () => {
    smetti();
    campo.removeEventListener('pointerdown', muovi);
    campo.removeEventListener('pointermove', muovi);
  };
}

const MINIGIOCHI = [giocoAnnaffiatoio, giocoIntruso, giocoPong];
