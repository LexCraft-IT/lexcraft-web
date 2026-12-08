// LexCraft v8: l'intro della colonnina (nitida a ogni fotogramma), l'apertura coi cerchi e le funzioni in orbita (dalla v3),
// la colonnina di lettura, il cursore e il passaggio tra le sezioni.
// Con prefers-reduced-motion nulla di questo si muove: la pagina resta quella del kit, con i salti normali alle ancore.
// Una sola curva (la stessa di --ease in v6.css), nessuna animazione oltre 0,8 s tranne l'intro, l'entrata dell'apertura
// and the gesture of the logo (gesto(), about 1.35 s: a brand moment, once per load and once per heading).
const html = document.documentElement;
const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const ease = 'cubic-bezier(.22, 1, .36, 1)';
const attendi = ms => new Promise(r => setTimeout(r, ms));
// la stessa curva in JavaScript, per quello che si disegna a mano (il viewBox dell'intro, le orbite)
const curva = (() => {
  const [x1, y1, x2, y2] = [.22, 1, .36, 1];
  const bz = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return p => { if (p <= 0) return 0; if (p >= 1) return 1; let lo = 0, hi = 1, t = p; for (let i = 0; i < 22; i++) { t = (lo + hi) / 2; bz(t, x1, x2) < p ? lo = t : hi = t; } return bz(t, y1, y2); };
})();

/* ================================================================ the hand: one motion for every column that selects
   A spring (position and velocity) that follows a moving target, stepped one millisecond at a time: the target says where the
   hand means to go, the spring gives it weight (it gets going, lags a little, settles). selezioni() reads lines of text with it;
   gesto() makes the logo's own column select CRAFT and come back. Whatever one hand draws is played on one clock. */
const mj = p => p <= 0 ? 0 : p >= 1 ? 1 : p * p * p * (10 + p * (6 * p - 15));   // minimum jerk: how a hand moves from one point to another
const molla = (x, y) => ({ x, y, vx: 0, vy: 0, t: 0,
  passo(tx, ty, w, z) { this.vx += w * w * (tx - this.x) - 2 * z * w * this.vx; this.vy += w * w * (ty - this.y) - 2 * z * w * this.vy; this.x += this.vx; this.y += this.vy; this.t += 1; } });
const insieme = (anims, t0) => anims.forEach(a => { a.startTime = t0; });

/* ================================================================ the gesture of the logo: the column selects CRAFT and comes back
   The same everywhere the whole logo appears (the intro, the opening, the two headings that name LexCraft, the closing). The column
   between LEX and CRAFT moves like a hand over CRAFT, dragging a passing selection (the letters in reverse, as text being selected)
   whose edge is the column; it stops just past the word, waits a moment, and comes back to its place in a small arc. Coming back,
   the passing selection follows it and uncovers the stone one, laid on the way out, which stays. Computed once in the logo's own
   units (the same for every instance at every size) and played with transforms and clip-paths on one clock; at rest nothing of it
   is left, the logo is its plain markup. */
const LG = { col: 260.83, a: 271.33, b: 693.31, y: -71.88, h: 80.88 };      // the column's centre at rest, the selection of CRAFT
const LG_T = { va: 640, sosta: 130, torna: 500, arco: 4, dissolvi: 280, attacco: 200 };
// the logo's fade is opacity alone, with plain `ease`: the site's strong curve would show 29 % on the first frame and 90 % at 90 ms,
// a pop; this one is 5 %, half at about 80 ms, 90 % at about 175 ms: slight, and still a fade
let lgCamp = null;
const lgCampioni = () => {
  if (lgCamp) return lgCamp;
  const W = LG.b - LG.a, fine = LG.b + (LG.a - LG.col);                     // at the end the column stands past CRAFT as it stands before it at rest
  const m = molla(LG.col, 0), camp = []; let pietra = 0, arrivo = 0;
  const scatta = () => { if (m.t % 4) return; const e = Math.max(0, Math.min(W, m.x - LG.a)); pietra = Math.max(pietra, e); if (!arrivo && pietra >= W) arrivo = m.t;
    camp.push({ t: m.t, x: m.x - LG.col, y: m.y, passa: e, pietra }); };
  scatta();
  for (let s = 1; ; s++) {                                                  // out: one movement of the hand, the selection glued to it
    m.passo(LG.col + (fine - LG.col) * mj(s / LG_T.va), 0, .045, .85); scatta();
    if (s >= LG_T.va && ((Math.abs(m.x - fine) < .3 && Math.abs(m.vx) < .01) || s > LG_T.va + 300)) break;
  }
  for (let s = 0; s < LG_T.sosta; s++) { m.passo(fine, 0, .045, .85); scatta(); }   // a breath at the end of the word
  for (let s = 1; ; s++) {                                                  // back, lifted a little off the line like a hand
    const p = mj(s / LG_T.torna);
    m.passo(fine + (LG.col - fine) * p, -LG_T.arco * Math.sin(Math.PI * p), .034, .9); scatta();
    if (s >= LG_T.torna && ((Math.hypot(m.x - LG.col, m.y) < .2 && Math.hypot(m.vx, m.vy) < .01) || s > LG_T.torna + 300)) break;
  }
  camp.push({ t: m.t + 4 - m.t % 4, x: 0, y: 0, passa: 0, pietra: W });
  return (lgCamp = { camp, fine: camp[camp.length - 1].t, W, arrivo });       // arrivo: CRAFT is all selected
};
// prepares the gesture on one logo: from now on it shows the start (column at rest, CRAFT not selected) until gioca();
// `dissolvi`: the box that fades in first (280 ms; the column starts at 200 ms); `tieni`: keep the end state drawn (the intro, which goes away)
function gesto(svg, { dissolvi = null, tieni = false } = {}) {
  const col = svg.querySelector('.lg-col, .i-col'), sel = svg.querySelector('.lg-sel');
  const { camp, fine, W, arrivo } = lgCampioni(), NS = 'http://www.w3.org/2000/svg';
  const passa = document.createElementNS(NS, 'g'); passa.setAttribute('class', 'lg-passa');
  const r = document.createElementNS(NS, 'rect'), u = document.createElementNS(NS, 'use');
  Object.entries({ x: LG.a, y: LG.y, width: W, height: LG.h }).forEach(([k, v]) => r.setAttribute(k, v));
  u.setAttribute('href', '#lg-craft'); passa.append(r, u); col.before(passa);
  const clip = w => `inset(0 ${(100 - 100 * w / W).toFixed(3)}% 0 0)`, o = { duration: fine, fill: 'both' };
  const anims = [
    col.animate(camp.map(c => ({ offset: c.t / fine, transform: `translate(${c.x.toFixed(2)}px, ${c.y.toFixed(2)}px)` })), o),
    sel.animate(camp.map(c => ({ offset: c.t / fine, clipPath: clip(c.pietra) })), o),
    passa.animate(camp.map(c => ({ offset: c.t / fine, clipPath: clip(c.passa) })), o),
  ];
  const fade = dissolvi?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LG_T.dissolvi, easing: 'ease', fill: 'both' });
  const tutte = fade ? [fade, ...anims] : anims;
  tutte.forEach(a => a.pause());
  const pulisci = () => { tutte.forEach(a => a.cancel()); passa.remove(); };
  return {
    durata: fine + (fade ? LG_T.attacco : 0), arrivo: arrivo + (fade ? LG_T.attacco : 0),
    gioca(ritardo = 0) {
      const t0 = document.timeline.currentTime + ritardo;
      if (fade) fade.startTime = t0;
      insieme(anims, t0 + (fade ? LG_T.attacco : 0));
      return anims[0].finished.then(() => { if (!tieni) pulisci(); }, () => {});
    },
    salta: pulisci,                                                          // straight to the end: the plain markup
  };
}
// the logo of the opening comes in: a slight fade, then the gesture (or the fade alone, when the intro has just shown the gesture)
function entraLogo(box, conGesto) {
  if (!box) return;
  box.closest('.apertura')?.classList.add('logo-fermo');                   // its opacity is this function's from now on, not the stylesheet's
  if (conGesto) gesto(box.querySelector('svg'), { dissolvi: box }).gioca();
  else box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LG_T.dissolvi, easing: 'ease', fill: 'backwards' });
}
// a later load of the session (the intro has been seen): the opening's logo comes in with the gesture alone
let gestoApertura = !rm && !html.classList.contains('has-intro') && !/[?&]nointro\b/.test(location.search) && !location.hash;

/* ================================================================ 1. l'intro (about 6.7 s, saltabile; once per session)
   La colonnina non si sfoca mai (BRIEF-v6 § 1): lo zoom non è uno scale() CSS, che in Chrome con la GPU ingrandisce una bitmap,
   ma il viewBox dell'SVG, ridisegnato in vettoriale a ogni fotogramma. Alla fine il logo non vola nella barra: scivola nel titolo
   dell'apertura, che ha la sua stessa larghezza e sta nello stesso punto (v7: nessuno spostamento finale).
   Once LEX and CRAFT are out, the column makes the gesture of the logo (gesto()), on the dark ground; then the paper opens, the
   selection turns to stone with it, and the logo flies to its place. Skipped (button, Escape or any key, wheel, touch, a click),
   the intro fades out and the opening's logo comes in with a slight fade and the gesture, or with the fade alone once the intro
   has shown CRAFT selected (also during the flight: a wheel or a key there scrolls the page away from where the logo would land). */
const VB = { x: -11, y: -96.9, w: 716.3, h: 130.9 };
const COL = 260.83, LOGO = VB.x + VB.w / 2, MEZZO = VB.y + VB.h / 2;       // il centro della colonnina, quello del logo intero, la mezzeria
function intro(svela) {
  return new Promise(fatto => {
    const el = document.getElementById('intro');
    const hero = document.querySelector('.apertura');
    if (!el || !html.classList.contains('has-intro') || rm) { html.classList.remove('has-intro'); el?.remove(); return fatto(); }
    html.classList.add('intro-live');
    hero?.classList.add('logo-fermo', 'logo-in-volo');                     // v8: il logo dell'apertura aspetta che quello dell'intro ci arrivi sopra
    const box = el.querySelector('.intro__logo'), svg = box.querySelector('svg'), carta = el.querySelector('.intro__carta');
    // la colonnina alta circa metà dello schermo: il logo intero è 716 unità, la colonna 107
    const k = Math.min(6, Math.max(1.6, (innerHeight * .46) / (box.offsetWidth * 107 / VB.w)));
    const vista = (s, e) => {                                              // s: ingrandimento, e: 0 sulla colonnina, 1 sul logo intero
      const w = VB.w / s, h = VB.h / s, cx = COL + (LOGO - COL) * e;
      svg.setAttribute('viewBox', `${(cx - w / 2).toFixed(3)} ${(MEZZO - h / 2).toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}`);
    };
    vista(k, 0);
    const mano = gesto(svg, { tieni: true });                              // from now on CRAFT is not selected: the column will select it
    let finita = false, saltata = false, gestoFatto = false, svelata = false, raf = 0; const timer = [];
    const apri = () => { if (!svelata) { svelata = true; svela?.(); } };
    const passo = (ms, f) => timer.push(setTimeout(f, ms));
    const sordo = () => { removeEventListener('keydown', salta); removeEventListener('wheel', salta); removeEventListener('touchstart', salta); };
    // the one ending, whichever way the intro ends: it runs once
    const fine = () => {
      if (finita) return; finita = true; sordo();
      el.remove(); html.classList.remove('has-intro', 'intro-live');
      try { sessionStorage.setItem('lx-intro', '1'); } catch { /* niente */ }
      fatto();
    };
    const salta = e => {
      // a key that would scroll (Space, Page Down…) only skips: the page stays at the top, where the logo comes in
      if (e?.type === 'keydown' && [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) e.preventDefault();
      if (saltata || finita) return; saltata = true; sordo();
      timer.forEach(clearTimeout); cancelAnimationFrame(raf);
      apri();
      el.classList.add('is-fine');                                         // the intro fades out in 300 ms
      // under it the opening's logo comes in: never a pop; the gesture once, not twice
      setTimeout(() => { hero?.classList.remove('logo-in-volo'); entraLogo(hero?.querySelector('.apertura__logo'), !gestoFatto); }, 120);
      setTimeout(fine, 300);
    };
    el.querySelector('.intro__salta').addEventListener('click', salta);
    el.addEventListener('pointerdown', salta);
    addEventListener('keydown', salta); addEventListener('wheel', salta, { passive: true }); addEventListener('touchstart', salta, { passive: true });

    el.classList.add('is-on');                                             // 0–1,5 s: plinto, toro, fusto, scanalature, echino, abaco
    passo(1500, () => el.classList.add('is-lit'));                         // 1,5–2,8 s: il marmo, il contorno netto, un riflesso che passa una volta
    passo(2800, () => {                                                    // 2,8–3,6 s: la colonnina va al suo posto, escono LEX e CRAFT
      el.classList.add('is-scritta');
      const t0 = performance.now();
      const zoom = now => {
        const e = curva(Math.min(1, (now - t0) / 800));
        vista(Math.pow(k, 1 - e), e);                                      // in scala logaritmica: lo zoom ha la stessa velocità a ogni grandezza
        if (e < 1) raf = requestAnimationFrame(zoom);
      };
      raf = requestAnimationFrame(zoom);
    });
    // 3.55 s: the column selects CRAFT and comes back (about 1.35 s), still on the dark ground; then the paper, then the flight (ends at about 6.7 s)
    const G0 = 3550, G1 = G0 + mano.durata, CARTA = G1 + 60, VOLO = CARTA + 700;
    passo(G0, () => mano.gioca());
    passo(G0 + mano.arrivo, () => { gestoFatto = true; });               // CRAFT selected: a skip from here on does not show it again
    passo(CARTA, () => {                                                   // la carta si apre da un cerchio che contiene già tutta la scritta
      const r0 = box.offsetWidth / 2 + 36, r = Math.hypot(innerWidth, innerHeight) / 2 + 20;
      carta.animate([{ clipPath: `circle(${r0}px at 50% 50%)`, opacity: 0 }, { clipPath: `circle(${r0}px at 50% 50%)`, opacity: 1, offset: .3 }, { clipPath: `circle(${r}px at 50% 50%)`, opacity: 1 }], { duration: 760, easing: ease, fill: 'forwards' });
      el.classList.add('is-carta');
    });
    // v8: a carta aperta il logo vola, in un solo movimento morbido, dal centro dello schermo al suo posto nell'apertura (stessa larghezza,
    // solo una traslazione sulla GPU); intanto la carta si fa trasparente e sotto entrano i cerchi, il motto e le funzioni.
    // Quando arriva, il logo dell'apertura si accende sotto di lui nello stesso punto e l'intro sparisce: nessuno scatto.
    passo(VOLO, () => {
      apri();                                                              // prima l'apertura prende la sua forma (le funzioni in orbita o ferme), poi si misura
      const a = hero?.querySelector('.apertura__logo')?.getBoundingClientRect(), b = box.getBoundingClientRect();
      const dx = a ? a.left - b.left : 0, dy = a ? a.top - b.top : 0;
      el.style.background = 'transparent'; el.querySelector('.intro__glow')?.remove();
      carta.getAnimations().forEach(x => x.commitStyles?.());
      carta.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: ease, fill: 'forwards' });
      el.style.pointerEvents = 'none'; el.querySelector('.intro__salta')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'forwards' });
      box.animate([{ transform: 'translate(-50%, -50%)' }, { transform: `translate(calc(-50% + ${dx.toFixed(2)}px), calc(-50% + ${dy.toFixed(2)}px))` }], { duration: 950, easing: ease, fill: 'forwards' })
        .finished.then(() => { if (saltata) return; hero?.classList.remove('logo-in-volo'); requestAnimationFrame(fine); }, () => {});
    });
  });
}

/* ================================================================ 2. l'apertura: i cerchi si disegnano, le funzioni girano in prospettiva
   v8: due anelli inclinati attorno al testo, come quelli di una sfera armillare visti di tre quarti; le funzioni girano sul primo.
   Ogni pillola ha una profondità: davanti (in basso) è più grande, nitida e con l'ombra, e passa sopra il resto; dietro (in alto)
   è più piccola e più chiara. Nessuna pillola copre mai il testo (se l'anello la porterebbe sopra, viene spinta in fuori).
   Sotto i 1200×760 le funzioni stanno ferme sopra il logo. */
function apertura() {
  const hero = document.querySelector('.apertura'); if (!hero) return;
  const corpo = hero.querySelector('.apertura__corpo'), testo = hero.querySelector('.apertura__testo'), logo = hero.querySelector('.apertura__logo');
  const ul = hero.querySelector('.funzioni'), voci = [...ul.querySelectorAll('li')], pausa = hero.querySelector('.orbite__pausa');
  const largo = matchMedia('(min-width: 1200px) and (min-height: 680px)');   // 680: a 13" laptop with the browser open is about 720 tall
  let ferma = false, sopra = false, visibile = true, geo = null;

  new IntersectionObserver(([e]) => html.classList.toggle('logo-in-apertura', e.isIntersecting)).observe(logo);
  let disegna = () => {};                                                 // i cerchi partono insieme alle funzioni (più sotto)

  // i due anelli: il primo con sette funzioni, il secondo con sei, inclinati in versi opposti
  // tutte su un anello solo, a distanza costante (mai sovrapposte); il secondo anello, inclinato al contrario, è solo disegnato
  const anelli = [{ voci, tilt: -7, verso: 1 }];
  const misura = () => {
    const cb = corpo.getBoundingClientRect(), hb = hero.getBoundingClientRect();
    const nav = parseFloat(getComputedStyle(html).getPropertyValue('--nav')) || 72;
    const pill = new Map(voci.map(li => [li, { w: li.firstElementChild.offsetWidth / 2, h: li.firstElementChild.offsetHeight / 2 }]));
    const mw = Math.max(...[...pill.values()].map(p => p.w)) * 1.08, mh = Math.max(...[...pill.values()].map(p => p.h)) * 1.08;
    // le righe del testo, come rettangoli rispetto al centro: le pillole non ci passano sopra
    const righe = [...testo.querySelectorAll('h1 > *, .apertura__sotto, .btn-row, .hero__proof')].map(el => el.getBoundingClientRect()).filter(r => r.width);
    const tb = { l: Math.min(...righe.map(r => r.left)), r: Math.max(...righe.map(r => r.right)), t: Math.min(...righe.map(r => r.top)), b: Math.max(...righe.map(r => r.bottom)) };
    const cx = (tb.l + tb.r) / 2 - cb.left, cy = (tb.t + tb.b) / 2 - cb.top;
    const box = righe.map(r => ({ l: r.left - cb.left - cx, r: r.right - cb.left - cx, t: r.top - cb.top - cy, b: r.bottom - cb.top - cy }));
    const lim = { l: hb.left + 18 - cb.left, r: hb.right - 18 - cb.left, t: hb.top + nav + 12 - cb.top, b: hb.bottom - 12 - cb.top };
    const ryMax = Math.min(cy - lim.t, lim.b - cy) - mh, rxMax = Math.min(cx - lim.l, lim.r - cx) - mw;
    const tw = (tb.r - tb.l) / 2;
    geo = { cx, cy, box, lim, pill, ok: rxMax >= tw + mw + 24 && ryMax > 120,
      anelli: [{ rx: Math.min(rxMax, tw + mw + 160), ry: ryMax * .96, tilt: -7 }, { rx: rxMax, ry: ryMax * .8, tilt: 10 }] };
    if (geo.anelli[1].rx < tw + mw + 20) geo.anelli[1].rx = geo.anelli[0].rx;
  };
  // la pillola non entra in nessuna riga del testo: se ci finirebbe, la spingo in fuori lungo il raggio quanto basta
  const libera = (x, y, p) => {
    let f = 1;
    for (const r of geo.box) {
      const l = r.l - p.w - 14, rr = r.r + p.w + 14, t = r.t - p.h - 10, b = r.b + p.h + 10;
      if (x * f > l && x * f < rr && y * f > t && y * f < b) {
        const fx = x > 0 ? rr / x : x < 0 ? l / x : Infinity, fy = y > 0 ? b / y : y < 0 ? t / y : Infinity;
        f = Math.max(f, Math.min(fx, fy));
      }
    }
    return f;
  };
  const posa = (giro, R) => {
    if (!geo?.ok) return;
    anelli.forEach((an, k) => {
      const g = geo.anelli[k], c = Math.cos(g.tilt * Math.PI / 180), sn = Math.sin(g.tilt * Math.PI / 180);
      an.voci.forEach((li, i) => {
        const p = geo.pill.get(li), a = (giro * an.verso + 90 + i * 360 / an.voci.length + k * 25) * Math.PI / 180;
        const e = entrata ? entrata(i) : 1;                                  // l'entrata (opacità, grandezza, gli ultimi pixel verso l'anello) la fa questo stesso calcolo
        const Rp = R * (1 + .07 * (1 - e));
        const ex = Math.cos(a) * g.rx * Rp, ey = Math.sin(a) * g.ry * Rp;
        let x = ex * c - ey * sn, y = ex * sn + ey * c;
        const z = (Math.sin(a) + 1) / 2;                                    // 0 dietro (in alto), 1 davanti (in basso)
        const f = libera(x, y, p); x *= f; y *= f;
        x = Math.min(geo.lim.r - p.w, Math.max(geo.lim.l + p.w, geo.cx + x)); y = Math.min(geo.lim.b - p.h, Math.max(geo.lim.t + p.h, geo.cy + y));
        li.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        li.style.zIndex = z > .5 ? '3' : '0';
        const s = li.firstElementChild.style;
        s.setProperty('--k', ((.8 + .26 * z) * (.88 + .12 * e)).toFixed(3)); s.setProperty('--o', ((.74 + .26 * z) * e).toFixed(3)); s.setProperty('--z', z.toFixed(3));
      });
    });
  };
  const orbita = () => {
    voci.forEach(li => { li.style.transform = ''; li.style.zIndex = ''; });
    html.classList.remove('orbita-viva'); geo = null;
    if (largo.matches) { html.classList.add('orbita-viva'); misura(); if (!geo.ok) { html.classList.remove('orbita-viva'); geo = null; } else posa(giro, 1); }
    disegna();
  };

  let giro = 0, vel = 1, t0 = 0, ultimo = 0, raf = 0, entrata = null;
  // v8.1 (taste-skill, motion.md): ogni funzione compare quando la linea dell'anello che si disegna la raggiunge.
  // L'anello davanti si traccia da destra a sinistra passando in basso in 1,1 s (vedi cerchi()), quello dietro, tratteggiato, si accende piano:
  // le funzioni davanti arrivano col tratto, quelle dietro dopo, più tenui. Solo opacità, grandezza (da .88) e 7% di raggio, 520 ms, senza rimbalzo.
  const inversa = y => { let lo = 0, hi = 1; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; curva(m) < y ? lo = m : hi = m; } return lo; };
  const ritardi = voci.map((li, i) => {
    const th = ((90 + i * 360 / voci.length) % 360) / 180;               // l'angolo di partenza, in mezzi giri: 0–1 davanti, 1–2 dietro
    return th < 1 ? 300 + 1100 * inversa(Math.max(.03, th)) - 120 : 300 + 1100 * (.25 + .55 * (th - 1));
  });
  const durataEntrata = Math.max(...ritardi) + 560;
  const vivo = () => html.classList.contains('orbita-viva');
  const frame = now => {
    raf = 0;
    const dt = Math.min(64, now - ultimo); ultimo = now;
    const meta = (ferma || sopra) ? 0 : 1; vel += (meta - vel) * Math.min(1, dt / 240);
    giro += dt * vel * .0042;                                              // un giro in circa un minuto e mezzo
    posa(giro, 1);
    if (visibile && vivo() && (vel > .002 || now - t0 < durataEntrata + 100)) avvia();
  };
  const avvia = () => { if (!raf && !rm && vivo()) { ultimo = performance.now(); raf = requestAnimationFrame(frame); } };

  // v8.1: si misura e si parte solo a caratteri caricati (prima, l'arrivo dei caratteri rimisurava tutto a orbita già partita: lo scatto)
  const parti = () => {
    disegna = cerchi(hero, () => ferma || rm, () => logo, () => geo);
    orbita();
    voci.forEach((li, i) => li.firstElementChild.style.setProperty('--d', `${260 + i * 40}ms`));   // le funzioni ferme (telefono): in fila, 40 ms l'una dall'altra
    requestAnimationFrame(now => {
      t0 = now;
      if (!rm) entrata = i => curva(Math.max(0, Math.min(1, (performance.now() - t0 - ritardi[i]) / 520)));
      if (gestoApertura) { gestoApertura = false; entraLogo(logo, true); }   // a later load: no intro, the logo's gesture alone
      hero.classList.add('is-aperta');
      avvia();
      setTimeout(() => { entrata = null; hero.classList.add('is-assestata'); if (!raf && vivo()) posa(giro, 1); assestata(); }, durataEntrata);
    });
  };
  if (!document.fonts || document.fonts.status === 'loaded') parti();
  else Promise.race([document.fonts.ready, attendi(900)]).then(() => { parti(); if (document.fonts.status !== 'loaded') document.fonts.ready.then(orbita); });
  if (rm) { pausa?.remove(); }
  pausa?.addEventListener('click', () => {
    ferma = !ferma; pausa.setAttribute('aria-pressed', String(ferma));
    pausa.textContent = ferma ? 'Fai girare le orbite' : 'Ferma le orbite';
    avvia(); disegna(true);
  });
  ul.addEventListener('pointerover', () => { sopra = true; });
  ul.addEventListener('pointerout', e => { if (!e.relatedTarget?.closest?.('.funzioni li')) { sopra = false; avvia(); } });
  new IntersectionObserver(([e]) => { visibile = e.isIntersecting; if (visibile) avvia(); }).observe(hero);
  largo.addEventListener('change', orbita);
  addEventListener('resize', () => { if (vivo() || largo.matches) orbita(); });
}

/* i cerchi concentrici (v3), più leggeri, e sopra i due anelli dell'orbita in prospettiva: la metà dietro tratteggiata e chiara,
   la metà davanti piena. Si disegnano dal centro verso fuori; poi girano solo i cerchi a tacche. */
function cerchi(hero, fermo, centro, anelli) {
  const cv = hero.querySelector('.cerchi'); if (!cv) return () => {};
  const ctx = cv.getContext('2d');
  const raggi = [150, 230, 320, 410, 500, 600, 700, 790], tacche = new Set([1, 3, 5]);
  const t0 = performance.now(); let raf = 0, visibile = true, m = null;
  // v8.1: le misure (tela, centro, colore) si leggono una volta e si rileggono solo quando cambiano: leggerle a ogni fotogramma,
  // subito dopo che le funzioni si erano spostate, costringeva il browser a ricalcolare la pagina 60 volte al secondo
  const misura = () => {
    const hb = cv.getBoundingClientRect(), c = centro().getBoundingClientRect(), cb = hero.querySelector('.apertura__corpo').getBoundingClientRect();
    m = { w: cv.clientWidth, h: cv.clientHeight, cx: c.left + c.width / 2 - hb.left, cy: c.top + c.height / 2 - hb.top, ox: cb.left - hb.left, oy: cb.top - hb.top,
      tinta: getComputedStyle(html).getPropertyValue('--c-grigio').trim() || '#8a8478',
      accento: '#8a8478' };                                           // the logo's stone, not a colour of its own
  };
  function frame(now) {
    raf = 0;
    if (!m) misura();
    const dpr = Math.min(2, devicePixelRatio || 1), { w, h, cx, cy, tinta } = m;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const k = w >= 1200 ? 1 : Math.max(.5, w / 1100);
    const t = rm ? 1e9 : now - t0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#8a8478'; ctx.lineWidth = 1;
    let vivo = false;
    raggi.forEach((r0, i) => {
      const r = r0 * k, p = Math.max(0, Math.min(1, (t - i * 70) / 800));
      if (p < 1) vivo = true;
      if (tacche.has(i)) {
        ctx.globalAlpha = .32 * Math.max(0, Math.min(1, (t - 250 - i * 70) / 700));
        ctx.setLineDash([1, 7]); ctx.lineDashOffset = fermo() ? 0 : -(t / 1000) * (i % 2 ? 2.2 : -1.6);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.globalAlpha = .2; ctx.setLineDash([]);
        const a = -Math.PI / 2;
        ctx.beginPath(); ctx.arc(cx, cy, r, a, a + Math.PI * 2 * curva(p)); ctx.stroke();
      }
    });
    // gli anelli dell'orbita (dopo i cerchi): dietro tratteggiati, davanti pieni
    const g = anelli?.();
    if (g?.ok) {
      const { ox, oy } = m;
      const p = curva(Math.max(0, Math.min(1, (t - 300) / 1100)));
      g.anelli.forEach(an => {
        const tl = an.tilt * Math.PI / 180;
        ctx.strokeStyle = tinta; ctx.lineWidth = 1;
        ctx.globalAlpha = .35 * p; ctx.setLineDash([2, 6]);
        ctx.beginPath(); ctx.ellipse(ox + g.cx, oy + g.cy, an.rx, an.ry, tl, Math.PI, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = .8 * p; ctx.setLineDash([]); ctx.lineWidth = 1.2; ctx.strokeStyle = m.accento;   // the front half in stone
        ctx.beginPath(); ctx.ellipse(ox + g.cx, oy + g.cy, an.rx, an.ry, tl, 0, Math.PI * p); ctx.stroke();
      });
      if (p < 1) vivo = true;
    }
    ctx.globalAlpha = 1;
    if (!rm && visibile && (vivo || !fermo())) raf = requestAnimationFrame(frame);
  }
  const avvia = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const rimisura = () => { m = null; avvia(); };
  new IntersectionObserver(([e]) => { visibile = e.isIntersecting; if (visibile) avvia(); }).observe(hero);
  addEventListener('resize', rimisura);
  new MutationObserver(rimisura).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  avvia();
  return solo => solo ? avvia() : rimisura();
}

/* ================================================================ la colonnina come cursore */
function cursore() {
  if (rm || !fine) return;
  const c = document.querySelector('.cursore'); if (!c) return;
  html.classList.add('col-cursore');
  let x = -100, y = -100, raf = 0, bersaglio = null;
  const scrivi = () => {
    raf = 0; c.style.setProperty('--cx', `${x}px`); c.style.setProperty('--cy', `${y}px`);
    const t = bersaglio; if (!t) return;
    c.classList.toggle('is-link', !!t.closest('a, button, [role="tab"], summary, label'));
    c.classList.toggle('is-campo', !!t.closest('input, textarea, select'));
    c.classList.toggle('is-scuro', !!t.closest('.ground-inverse, .flusso__ia, .intro:not(.is-carta)'));
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY; bersaglio = e.target instanceof Element ? e.target : null;
    html.classList.remove('cursore-fuori');
    if (!raf) raf = requestAnimationFrame(scrivi);
  }, { passive: true });
  addEventListener('pointerdown', () => c.classList.add('is-giu'));
  addEventListener('pointerup', () => c.classList.remove('is-giu'));
  html.addEventListener('mouseleave', () => html.classList.add('cursore-fuori'));
}

/* ================================================================ 3. i link interni: v8.1, niente più passaggio a tutto schermo.
   Si arriva alla sezione con un movimento minimo: un salto fin quasi al punto giusto, poi gli ultimi 140 px in morbido (circa 0,3 s).
   Con prefers-reduced-motion, il salto e basta. */
function passaggio() {
  const navH = () => document.querySelector('header.nav')?.getBoundingClientRect().height || 72;
  function bersaglio(id) {
    if (!id || id === 'top') return { y: 0, titolo: document.querySelector('.apertura h1') };
    const el = document.getElementById(id); if (!el) return null;
    const intera = el.matches('main > section, footer');
    const y = el.getBoundingClientRect().top + scrollY - (intera ? 0 : navH() + 24);
    return { y: Math.max(0, y), titolo: intera ? el.querySelector('h2, h1') : (el.querySelector('h2, h3') || el) };
  }
  function vai(b, id) {
    const d = b.y - scrollY;
    if (!rm && Math.abs(d) > 140) scrollTo({ top: b.y - Math.sign(d) * 140, behavior: 'instant' });
    scrollTo({ top: b.y, behavior: rm ? 'instant' : 'smooth' });
    history.pushState(null, '', id ? `#${id}` : location.pathname + location.search);
    const t = b.titolo; if (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    document.activeElement?.closest?.('.nav__item')?.querySelector('.nav__link')?.blur();
  }
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]'); if (!a || a.classList.contains('skip-link')) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    const b = bersaglio(id); if (!b) return;
    e.preventDefault();
    vai(b, id === 'top' ? '' : id);
  });
}

/* ================================================================ la tua IA: legge la pratica, deposita l'atto (una volta, poi resta accesa) */
function flusso() {
  const f = document.querySelector('.flusso'); if (!f) return;
  const svg = f.querySelector('.flusso__fili'), va = svg.querySelector('#filo-va'), torna = svg.querySelector('#filo-torna');
  const pr = f.querySelector('.flusso__pratica'), ia = f.querySelector('.flusso__ia'), at = f.querySelector('.flusso__atti');
  const dot = document.createElement('span'); dot.className = 'flusso__impulso'; f.append(dot);
  // il tratto che l'impulso ha già percorso resta acceso con l'evidenziatore, sotto l'inchiostro
  const luce = p => { const l = p.cloneNode(); l.removeAttribute('id'); l.setAttribute('class', 'filo filo--luce'); svg.insertBefore(l, svg.firstChild); return l; };
  const luceVa = luce(va), luceTorna = luce(torna);
  function fili() {
    const b = f.getBoundingClientRect(); if (!b.width) return;
    svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    const r = el => { const q = el.getBoundingClientRect(); return { l: q.left - b.left, r: q.right - b.left, m: q.top - b.top + q.height / 2 }; };
    const p = r(pr), i = r(ia), a = r(at), mx1 = (p.r + i.l) / 2, mx2 = (i.r + a.l) / 2;
    va.setAttribute('d', `M${p.r} ${p.m} C ${mx1} ${p.m}, ${mx1} ${i.m}, ${i.l} ${i.m}`);
    torna.setAttribute('d', `M${i.r} ${i.m} C ${mx2} ${i.m}, ${mx2} ${a.m}, ${a.l} ${a.m}`);
    luceVa.setAttribute('d', va.getAttribute('d')); luceTorna.setAttribute('d', torna.getAttribute('d'));
  }
  new ResizeObserver(fili).observe(f); fili();
  const fatto = () => { f.classList.add('is-scrive', 'is-nuovo'); [luceVa, luceTorna].forEach(l => { l.style.opacity = 1; }); };
  if (rm) return fatto();
  const corri = (path, ms, doc) => new Promise(res => {
    if (getComputedStyle(svg).display === 'none') return res();
    const L = path.getTotalLength(); dot.classList.toggle('is-doc', doc);
    const lu = path === va ? luceVa : luceTorna;
    lu.style.transition = 'none'; lu.style.strokeDasharray = `${L} ${L}`; lu.style.strokeDashoffset = L; lu.style.opacity = 1;
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3), q = path.getPointAtLength(L * e);
      dot.style.transform = `translate(${q.x}px, ${q.y}px)`; dot.style.opacity = p < .08 ? p / .08 : p > .92 ? (1 - p) / .08 : 1;
      lu.style.strokeDashoffset = L * (1 - e);
      p < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });
  let gira = false;
  async function ciclo() {
    if (gira) return; gira = true;
    [luceVa, luceTorna].forEach(l => { l.style.opacity = 0; });
    f.classList.remove('is-scrive');
    await corri(va, 700, false);
    f.classList.add('is-scrive'); await attendi(400);
    await corri(torna, 700, true);
    f.classList.add('is-nuovo');
    gira = false;
  }
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); ciclo(); } }, { threshold: .45 }).observe(f);
  f.addEventListener('pointerenter', () => { if (f.classList.contains('is-nuovo')) ciclo(); });
}

/* ================================================================ Pseudonimizza: i nomi si barrano e arrivano i segnaposti, una volta */
function segnaposti() {
  const s = document.querySelector('.segnaposti'); if (!s) return;
  if (rm) return s.classList.add('is-fatto');
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); setTimeout(() => s.classList.add('is-fatto'), 200); } }, { threshold: .6 }).observe(s);
}

/* ================================================================ il motto: una parola accesa resta accesa, anche tornando su */
function motto() {
  const m = document.getElementById('motto'); if (!m) return;
  new MutationObserver(rs => rs.forEach(r => { const w = r.target; if (w.classList?.contains('mo-w') && w.classList.contains('is-on') && !w.classList.contains('is-letta')) w.classList.add('is-letta'); }))
    .observe(m, { subtree: true, attributes: true, attributeFilter: ['class'] });
}

/* ================================================================ il pulsante fisso del telefono: mai sopra l'anteprima né sopra la chiusura */
function barra() {
  // Pietra 2: l'intestazione è nuda a riposo e si vela (data-stuck) appena la pagina scorre, come useStickyVeil dell'app
  const testata = document.querySelector('.nav');
  if (testata) { const vela = () => testata.toggleAttribute('data-stuck', scrollY > 4); addEventListener('scroll', vela, { passive: true }); vela(); }
  const zone = [document.getElementById('anteprima'), document.querySelector('footer.closing')].filter(Boolean);
  const dentro = new Set();
  const io = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? dentro.add(e.target) : dentro.delete(e.target));
    html.classList.toggle('senza-barra', dentro.size > 0);
  });
  zone.forEach(z => io.observe(z));
}

/* ================================================================ il modulo di prova: non invia niente finché manca un indirizzo vero */
function prova() {
  document.querySelectorAll('form[data-prova]').forEach(f => f.addEventListener('submit', e => {
    if (e.defaultPrevented) return;                     // il kit ha già fermato un modulo con errori
    e.preventDefault();
    const s = f.querySelector('[data-form-status]');
    if (s) s.textContent = 'Modulo di prova: la richiesta non è stata inviata.';
  }));
}

/* ================================================================ la chiusura: l'animazione dell'intro a tutta larghezza, una volta */
function chiusura() {
  // v8: niente attesa con la sola colonnina: la colonnina si monta in un attimo e LEX e CRAFT escono insieme a lei
  const m = document.querySelector('.closing__marchio'), cta = document.querySelector('.closing__cta'); if (!m || rm) return;
  m.classList.add('anima'); cta.classList.add('attesa');
  const mano = gesto(m.querySelector('svg'));                             // CRAFT is selected by the column, once the column is built
  new IntersectionObserver(async ([e], o) => {
    if (!e.isIntersecting) return; o.disconnect();
    m.classList.add('is-on'); mano.gioca(780);
    await attendi(700); cta.classList.remove('attesa');
  }, { threshold: .3 }).observe(m);
}

/* ================================================================ il tema chiaro o scuro: il pulsante nella barra, ricordato da questo browser */
function tema() {
  const b = document.querySelector('.tema'); if (!b) return;
  const meta = document.querySelector('meta[name="theme-color"]');
  const scrivi = () => {
    const scuro = html.dataset.theme === 'dark';
    b.setAttribute('aria-pressed', String(scuro)); b.setAttribute('aria-label', scuro ? 'Tema chiaro' : 'Tema scuro');
    if (meta) meta.content = scuro ? '#1f1e1c' : '#f1eee8';
    html.dataset.tone = scuro ? 'dark' : 'light';                          // system.js sets the tone once at load: the dark footer follows the switch too
  };
  b.addEventListener('click', () => {
    html.dataset.theme = html.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('lx-tema', html.dataset.theme === 'dark' ? 'scuro' : 'chiaro'); } catch { /* niente */ }
    scrivi(); dispatchEvent(new Event('resize'));
  });
  scrivi();
}

/* ================================================================ il grafo delle pratiche (in arrivo): una costellazione alla Obsidian
   Le pratiche dell'account dimostrativo, le norme e la sentenza che contengono, le note; le norme legate al loro codice.
   Quando la sezione arriva sullo schermo la costellazione si avvicina e compaiono i nomi delle pratiche; passandoci sopra
   (o toccando) si legge il nome di ogni punto e si accendono i suoi collegamenti. I punti respirano piano, come in Obsidian. */
function grafo() {
  const fig = document.querySelector('.grafo'); if (!fig) return;
  const svg = fig.querySelector('.grafo__svg'), eti = fig.querySelector('.grafo__eti'), NS = 'http://www.w3.org/2000/svg';
  const P = [
    ['p1', 'Condominio Via dei Mille – infiltrazioni dal lastrico', 'Pratica di lavoro'],
    ['p2', 'Rossi – vendita di auto usata con difetti', 'Pratica di lavoro'],
    ['p3', 'Martini c. Clinica San Luca – danno da intervento', 'Pratica di lavoro'],
    ['p4', 'Beta Forniture s.p.a. – recupero crediti verso Gamma Edilizia s.r.l.', 'Pratica di lavoro'],
    ['p5', 'Ferretti c. Alfa Logistica s.r.l. – licenziamento disciplinare', 'Pratica di lavoro'],
    ['p6', 'Studio dentistico Sorriso – furto del portatile con i dati dei pazienti', 'Pratica di lavoro'],
    ['p7', 'Il licenziamento disciplinare', 'Pratica di studio'],
    ['p8', 'Responsabilità per cose in custodia', 'Pratica di studio'],
  ];
  const BREVE = { p4: 'Beta Forniture', p5: 'Ferretti c. Alfa Logistica', p8: 'Cose in custodia' };
  const H = [['cc', 'Codice civile'], ['cpc', 'Codice di procedura civile'], ['sl', 'Statuto dei lavoratori (L. 300/1970)'], ['gdpr', 'GDPR (Reg. UE 2016/679)'], ['cons', 'Codice del consumo'], ['l24', 'L. 24/2017'], ['d231', 'D.lgs. 231/2002']];
  // norma: [nome, codice, pratiche]
  const N = [
    ['art. 2043 c.c.', 'cc', 'p1 p3 p8'], ['art. 2051 c.c.', 'cc', 'p1 p8'], ['art. 1126 c.c.', 'cc', 'p1'], ['art. 1117 c.c.', 'cc', 'p1'], ['art. 1130 c.c.', 'cc', 'p1'], ['art. 1135 c.c.', 'cc', 'p1'],
    ['art. 1490 c.c.', 'cc', 'p2'], ['art. 1492 c.c.', 'cc', 'p2'], ['art. 1495 c.c.', 'cc', 'p2'], ['art. 128 Codice del consumo', 'cons', 'p2'], ['art. 130 Codice del consumo', 'cons', 'p2'],
    ['art. 1218 c.c.', 'cc', 'p3 p4'], ['art. 2236 c.c.', 'cc', 'p3'], ['art. 7 L. 24/2017', 'l24', 'p3'],
    ['art. 1224 c.c.', 'cc', 'p4'], ['art. 633 c.p.c.', 'cpc', 'p4'], ['art. 642 c.p.c.', 'cpc', 'p4'], ['art. 5 d.lgs. 231/2002', 'd231', 'p4'],
    ['art. 2106 c.c.', 'cc', 'p5 p7'], ['art. 2119 c.c.', 'cc', 'p5 p7'], ['art. 7 Statuto dei lavoratori', 'sl', 'p5 p7'], ['art. 18 Statuto dei lavoratori', 'sl', 'p5 p7'], ['art. 414 c.p.c.', 'cpc', 'p5'],
    ['art. 32 GDPR', 'gdpr', 'p6'], ['art. 33 GDPR', 'gdpr', 'p6'], ['art. 34 GDPR', 'gdpr', 'p6'], ['art. 82 GDPR', 'gdpr', 'p6'],
  ];
  const S = [['Cass. civ., sez. II, n. 11585/2026', 'p1 p8']];
  const NOTE = { p1: 3, p2: 2, p3: 2, p4: 2, p5: 2, p6: 3, p7: 1, p8: 2 };
  const nodi = [], archi = [], per = new Map();
  const nodo = (id, nome, tipo, sotto, r) => { const n = { id, nome, tipo, sotto, r, x: 0, y: 0, vx: 0, vy: 0, vicini: new Set() }; nodi.push(n); per.set(id, n); return n; };
  const arco = (a, b, l) => { const A = per.get(a), B = per.get(b); archi.push({ a: A, b: B, l }); A.vicini.add(B); B.vicini.add(A); };
  P.forEach(([id, nome, sotto]) => nodo(id, nome, 'pratica', sotto, 7.5));
  H.forEach(([id, nome]) => nodo(id, nome, 'codice', 'Codice o legge', 6.5));
  N.forEach(([nome, cod, pr], i) => { const id = 'n' + i; const ps = pr.split(' '); nodo(id, nome, 'norma', ps.length > 1 ? `Norma · in ${ps.length} pratiche` : 'Norma', 3 + ps.length * 1.2); arco(id, cod, 46); ps.forEach(p => arco(id, p, 70)); });
  S.forEach(([nome, pr], i) => { const id = 's' + i; const ps = pr.split(' '); nodo(id, nome, 'sentenza', 'Sentenza', 5); ps.forEach(p => arco(id, p, 64)); });
  Object.entries(NOTE).forEach(([p, k]) => { for (let i = 0; i < k; i++) { const id = `${p}-nota${i}`; nodo(id, 'Nota', 'nota', `in «${per.get(p).nome.split(' – ')[0]}»`, 2.6); arco(id, p, 30); } });
  per.get('p1-nota0').nome = 'Nota: due possibili convenuti';

  // posizioni di partenza su una spirale (sempre le stesse: niente caso), poi la simulazione si assesta
  nodi.forEach((n, i) => { const a = i * 2.39996, r = 14 * Math.sqrt(i + 1); n.x = Math.cos(a) * r; n.y = Math.sin(a) * r; });
  const passo = (alfa, rumore = 0, t = 0) => {
    for (let i = 0; i < nodi.length; i++) for (let j = i + 1; j < nodi.length; j++) {
      const a = nodi[i], b = nodi[j]; let dx = b.x - a.x, dy = b.y - a.y; const d2 = Math.max(30, dx * dx + dy * dy), f = (a.tipo === 'pratica' && b.tipo === 'pratica' ? 3600 : 900) * alfa / d2;
      const d = Math.sqrt(d2); dx /= d; dy /= d; a.vx -= dx * f; a.vy -= dy * f; b.vx += dx * f; b.vy += dy * f;
    }
    archi.forEach(({ a, b, l }) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = (d - l) * .045 * alfa; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; });
    nodi.forEach((n, i) => {
      n.vx -= n.x * .006 * alfa; n.vy -= n.y * .009 * alfa;
      if (rumore) { n.vx += Math.sin(t / 1300 + i * 1.7) * rumore; n.vy += Math.cos(t / 1700 + i * 2.3) * rumore; }
      n.vx *= .6; n.vy *= .6; n.x += n.vx; n.y += n.vy;
    });
  };
  for (let k = 0; k < 420; k++) passo(1);
  // la vista: tutta la costellazione dentro il riquadro, con un margine (ricalcolata mentre i punti respirano, senza scatti)
  let bb = null, u = 1;
  const contorno = () => {
    const xs = nodi.map(n => n.x), ys = nodi.map(n => n.y);
    const m = 40 + 70 * (u || 1);                                         // margine per i nomi delle pratiche ai bordi
    const nb = { x: Math.min(...xs) - m, y: Math.min(...ys) - 70, w: Math.max(...xs) - Math.min(...xs) + 2 * m, h: Math.max(...ys) - Math.min(...ys) + 100 };
    if (!bb) bb = nb; else for (const k in nb) bb[k] += (nb[k] - bb[k]) * .05;
  };
  contorno();

  const el = (tag, at, padre) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); padre.append(e); return e; };
  const gl = el('g', {}, svg), gn = el('g', {}, svg), gt = el('g', {}, svg);
  archi.forEach(a => { a.el = el('line', { class: 'l' }, gl); });
  nodi.forEach(n => {
    n.el = el('circle', { class: `n is-${n.tipo}`, r: n.r }, gn); n.el.__n = n;
    if (n.tipo === 'pratica') n.t = el('text', { class: 't is-pratica', 'text-anchor': 'middle' }, gt), n.t.textContent = BREVE[n.id] || n.nome.split(' – ')[0];
    else n.t = el('text', { class: 't', 'text-anchor': 'middle' }, gt), n.t.textContent = n.nome;
  });
  const disegna = () => {
    archi.forEach(({ a, b, el: e }) => { e.setAttribute('x1', a.x.toFixed(1)); e.setAttribute('y1', a.y.toFixed(1)); e.setAttribute('x2', b.x.toFixed(1)); e.setAttribute('y2', b.y.toFixed(1)); });
    nodi.forEach(n => { n.el.setAttribute('r', (n.r * u).toFixed(2)); n.el.setAttribute('cx', n.x.toFixed(1)); n.el.setAttribute('cy', n.y.toFixed(1)); n.t.setAttribute('x', n.x.toFixed(1)); n.t.setAttribute('y', (n.y - n.r * u - 6 * u).toFixed(1)); });
  };
  // il riquadro ha un suo rapporto (16:11, al telefono 4:5): la vista si adatta tenendo il centro
  let zoom = 0;                                                            // 0 lontano (una costellazione), 1 vicino; u (sopra): unità del grafo per pixel
  const vista = () => {
    const W = svg.clientWidth || 800, Hh = svg.clientHeight || 550, r = W / Hh;
    let w = bb.w, h = bb.h; if (w / h < r) w = h * r; else h = w / r;
    const s = 1.9 - .9 * zoom;                                              // da lontano la costellazione occupa metà del riquadro
    const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2 - 8;
    svg.setAttribute('viewBox', `${(cx - w * s / 2).toFixed(1)} ${(cy - h * s / 2).toFixed(1)} ${(w * s).toFixed(1)} ${(h * s).toFixed(1)}`);
    u = Math.max(1, w * s / W * .75); svg.style.setProperty('--u', (w * s / W).toFixed(3));                 // i nomi restano a 11–14 px a ogni larghezza
  };
  vista(); disegna();
  new ResizeObserver(() => { vista(); disegna(); }).observe(svg);

  // passandoci sopra: il nome, e i collegamenti di quel punto accesi
  let attivo = null;
  const accendi = n => {
    if (attivo === n) return; attivo = n;
    fig.classList.toggle('is-acceso', !!n);
    archi.forEach(a => a.el.classList.toggle('is-on', !!n && (a.a === n || a.b === n)));
    nodi.forEach(m => { const on = !!n && (m === n || n.vicini.has(m)); m.el.classList.toggle('is-on', on); m.t.classList.toggle('is-on', on && (m === n || m.tipo === 'pratica')); });
    if (!n) { eti.classList.remove('is-on'); return; }
    eti.innerHTML = ''; eti.append(n.nome); const sm = document.createElement('small'); sm.textContent = n.sotto; eti.append(sm);
    posaEti();
    eti.classList.add('is-on');
  };
  const posaEti = () => {
    if (!attivo) return;
    const m = svg.getScreenCTM(), fb = fig.getBoundingClientRect(); if (!m) return;
    const x = m.a * attivo.x + m.e - fb.left, y = m.d * (attivo.y - attivo.r) + m.f - fb.top;
    eti.style.left = `${Math.min(fb.width - 150, Math.max(150, x)).toFixed(0)}px`; eti.style.top = `${Math.max(64, y).toFixed(0)}px`;
  };
  const vicino = e => {
    const m = svg.getScreenCTM(); if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    let best = null, bd = Infinity; const soglia = 14 / m.a;
    nodi.forEach(n => { const d = Math.hypot(n.x - p.x, n.y - p.y) - n.r; if (d < bd) { bd = d; best = n; } });
    return bd < soglia ? best : null;
  };
  svg.addEventListener('pointermove', e => accendi(vicino(e)));
  svg.addEventListener('pointerdown', e => accendi(vicino(e)));
  svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') accendi(null); });

  if (rm) { zoom = 1; vista(); fig.classList.add('is-vicino'); return; }
  // all'arrivo sullo schermo: dalla costellazione lontana ci si avvicina (1,8 s); poi i punti respirano finché il grafo si vede
  let visibile = false, t0 = 0, raf = 0, arrivato = false;
  const vivo = now => {
    raf = 0;
    if (arrivato && t0) { const p = Math.min(1, (now - t0) / 1800); zoom = curva(p); vista(); if (p >= .55) fig.classList.add('is-vicino'); }
    passo(.06, .05, now); contorno(); vista(); disegna(); posaEti();
    if (visibile) raf = requestAnimationFrame(vivo);
  };
  new IntersectionObserver(([e]) => {
    visibile = e.isIntersecting;
    if (visibile && !arrivato && e.intersectionRatio >= .45) { arrivato = true; t0 = performance.now(); }
    if (visibile && !raf) raf = requestAnimationFrame(vivo);
  }, { threshold: [0, .45] }).observe(fig);
}

/* ================================================================ v8.1: la comparsa leggerissima delle sezioni, chiesta da Luca dopo la taste-skill
   (che di base non la vorrebbe): testo e immagine di ogni sezione salgono di 14 px mentre compaiono, una volta sola, l'immagine 90 ms dopo
   il testo. Restano ferme le parti che hanno già un loro movimento: l'apertura, le Pratiche, il motto, la chiusura e la costellazione del grafo.
   Si nasconde solo quello che all'avvio è sotto lo schermo: niente lampi, e senza script o con prefers-reduced-motion la pagina è intera. */
function rivela() {
  if (rm || html.dataset.motion === 'off' || !('IntersectionObserver' in window)) return;
  const sezioni = ['attivita', 'ricerca', 'ia', 'analizza', 'pseudonimizza', 'grafo', 'learn', 'forum', 'domande', 'anteprima'];
  const io = new IntersectionObserver(voci => voci.forEach(v => {
    if (!v.isIntersecting) return;
    v.target.classList.add('rv-in'); io.unobserve(v.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  html.classList.add('rivela');
  sezioni.forEach(id => {
    const sez = document.getElementById(id); if (!sez) return;
    [...sez.querySelectorAll(':scope > .wrap > *')].filter(el => !el.matches('figure.grafo')).forEach((el, i) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add('rv'); el.style.setProperty('--rd', `${i * 90}ms`); io.observe(el);
    });
  });
}

// v8.1: all'avvio solo quello che serve al primo schermo; le parti più in basso (il grafo, il flusso, la chiusura…) si preparano
// quando l'apertura si è posata, o al primo scorrimento, o subito se si arriva a un'ancora: così non rubano fotogrammi alle funzioni che entrano
let preparato = false;
function assestata() {
  if (preparato) return; preparato = true;
  removeEventListener('scroll', assestata);
  const resto = [passaggio, flusso, segnaposti, motto, prova, chiusura, grafo];
  if (location.hash || scrollY > 0 || !window.requestIdleCallback) return resto.forEach(f => f());
  const uno = () => { resto.shift()?.(); if (resto.length) requestIdleCallback(uno, { timeout: 400 }); };   // uno per volta, nei momenti liberi
  addEventListener('scroll', () => { while (resto.length) resto.shift()(); }, { passive: true, once: true });
  requestIdleCallback(uno, { timeout: 400 });
}
/* ================================================================ the screenshots follow the theme
   Each screenshot of the app has a -dark twin; the src and srcset swap when the theme changes (the images sit lower than the
   first screen and load lazily, so a dark page fetches only the dark set). Atti and Pseudonimizza have no dark twin. */
function schermate() {
  const nomi = ['quadro', 'attivita', 'pratiche', 'fonti', 'compiti', 'ricerca', 'analizza', 'learn', 'forum', 'termini'];
  const re = new RegExp(`img/(${nomi.join('|')})-(?!dark-)`, 'g');
  const els = [...document.querySelectorAll('img[src], source[srcset]')].filter(e => re.test((e.getAttribute('srcset') || '') + (e.getAttribute('src') || '')) && (re.lastIndex = 0, true));
  els.forEach(e => { e.dataset.chiaro = JSON.stringify([e.getAttribute('src'), e.getAttribute('srcset')]); });
  const applica = () => {
    const scuro = html.dataset.theme === 'dark';
    els.forEach(e => {
      const [src, set] = JSON.parse(e.dataset.chiaro);
      const t = v => v && (scuro ? v.replace(re, 'img/$1-dark-') : v);
      if (set) e.setAttribute('srcset', t(set));
      if (src) e.setAttribute('src', t(src));
    });
  };
  applica();
  new MutationObserver(applica).observe(html, { attributes: true, attributeFilter: ['data-theme'] });
}

/* ================================================================ the column selects the headings and the key lines
   The column of the logo works here as a text cursor held by a hand, as it selects CRAFT in the logo. When a heading of a section,
   the motto's key words or the short answer on price come into view, a small column appears just before the first letter, drags
   the stone selection along each line, goes back before the first letter (the pose of the logo: column, then selection) and fades
   there. One rule everywhere: the column is seen only while it selects; at rest, and whenever a selection is drawn already done
   (reduced motion, a resize, a page opened lower down), only the selection stays. It comes and goes with a slight fade, no jump.
   The motion is not a timeline of segments: one hand is simulated, a spring that follows a target moving at reading pace. The
   target slows a little at every space and more at punctuation (so the rhythm comes from the words, never from chance; each line's
   pace also differs a little, by a number taken from its own text), eases into the last letter, moves to the start of the next
   line, and at the end goes back in one arc. The path is sampled every 4 ms and
   the same samples drive the cursor and the selection, so the edge of the selection is the cursor at every frame (both are
   transforms, on the same thread). The selection is drawn line by line under the text, so nothing in the text moves.
   With reduced motion the lines are simply selected. */
function selezioni() {
  // no viewBox here: the symbol brings its own and fills the box (with one centred on 0 the column was drawn half a box low and right)
  const COL = '<svg aria-hidden="true" focusable="false"><use href="#i-colonna"/></svg>';
  // timing, in ms: the column fades in, waits, (reads), waits at the end, fades out as it lands; one line takes at most `tetto`,
  // each further line `riga` more; two at once start apart
  const T = { comparsa: 220, sosta: 100, battuta: 70, fineRiga: 50, svanisce: 320, tetto: 1400, riga: 300, scaglione: 380, campione: 4 };
  const voci = [];
  const aggiungi = (testo, casa, fascia) => {
    casa.classList.add('sel-casa');
    const cur = document.createElement('span'); cur.className = 'sel-cur'; cur.setAttribute('aria-hidden', 'true'); cur.innerHTML = COL; casa.append(cur);
    voci.push({ testo, casa, cur, fascia, stato: 'attesa', vista: false, firma: '', anim: [] });
  };
  // a heading that names LexCraft with the logo is not selected as a whole: the logo's own column selects CRAFT (gesto(), below)
  [...document.querySelectorAll('main > section')].map(sec => sec.querySelector('h2')).filter(h => h && !h.querySelector('.lg-titolo')).concat([...document.querySelectorAll('.faq__netto')]).forEach(el => {
    const s = document.createElement('span'); s.className = 'tit-sel'; s.append(...el.childNodes); el.append(s); aggiungi(s, el, false);
  });
  document.querySelectorAll('#motto strong').forEach(el => aggiungi(el, el.closest('p'), true));   // the motto's band, under the words

  // the lines of the words, in the coordinates of their box
  const righe = v => { const hb = v.casa.getBoundingClientRect();
    const rs = [...v.testo.getClientRects()].filter(r => r.width > 2).map(r => ({ x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height }));
    return { hb, rs, firma: rs.map(r => [r.x, r.y, r.w, r.h].map(Math.round).join(',')).join(';') }; };
  // where the reading pauses: the spaces (weight 1) and the punctuation (more), on the line they belong to
  const soste = (v, hb, rs) => {
    const out = rs.map(() => []), rg = document.createRange(), tw = document.createTreeWalker(v.testo, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) for (let i = 0; i < n.data.length; i++) {
      const c = n.data[i], peso = /[,;:]/.test(c) ? 2.2 : /[.!?—–]/.test(c) ? 2.6 : /\s/.test(c) ? 1 : 0; if (!peso) continue;
      rg.setStart(n, i); rg.setEnd(n, i + 1); const q = rg.getBoundingClientRect(); if (!q.width) continue;
      const cy = q.top + q.height / 2 - hb.top; let k = 0;
      rs.forEach((r, j) => { if (Math.abs(r.y + r.h / 2 - cy) < Math.abs(rs[k].y + rs[k].h / 2 - cy)) k = j; });
      out[k].push({ x: q.left + q.width / 2 - hb.left, peso });
    }
    return out;
  };

  // the geometry of one target: cursor size, the selection of each line (a little wider than the words), the resting point
  const forma = (rs, fascia) => {
    const h = rs[0].h, ch = h * .9, cw = ch * 28 / 108, pad = Math.max(1.5, h * .05);
    const linee = rs.map(r => ({ a: r.x - pad, b: r.x + r.w + pad, y: r.y + r.h / 2, top: fascia ? r.y + r.h * .6 : r.y, alt: fascia ? r.h * .32 : r.h }));
    return { h, ch, cw, linee, riposo: { x: linee[0].a - cw * .38, y: linee[0].y } };   // at rest the column just overlaps the selection, as in the logo
  };

  // the reading of a line, shared by the headings (piano) and the annotations (pianoBlocco): the cost of each pixel of the
  // line (1, more near a pause, more at both ends), the pace that turns cost into time, and where the hand is at a time
  const profili = (linee, ss, x0primo, h) => {
    const sg = h * .32;
    return linee.map((l, i) => {
      const x0 = i ? l.a : x0primo, n = Math.max(2, Math.ceil(l.b - x0)), cum = new Float64Array(n + 1);
      for (let p = 1; p <= n; p++) {
        const x = x0 + p - .5; let c = 1;
        for (const s of ss[i]) c += .9 * s.peso * Math.exp(-(((x - s.x) / sg) ** 2));
        const avvio = 1 - (p - .5) / (h * .9); if (avvio > 0) c += 1.6 * avvio * avvio;             // gets going
        const fine = (x - (l.b - h * .75)) / (h * .75); if (fine > 0) c += 1.5 * fine * fine;          // slows into the last letter
        cum[p] = cum[p - 1] + c;
      }
      return { x0, n, cum };
    });
  };
  const ritmo = (prof, h, seme, passo) => {
    const costo = prof.reduce((s, q) => s + q.cum[q.n], 0);
    let hash = 7; for (const c of seme) hash = (hash * 31 + c.charCodeAt(0)) % 10007;
    return Math.max(40 / h, 260 / costo) * (1 + .06 * (hash % 201 - 100) / 100) * passo;   // reading pace: 40 ms per em of text (± 6 % by line), never under 260 ms
  };
  const doveK = (q, tau, b, k) => { const c = tau / k; if (c >= q.cum[q.n]) return b;   // ends exactly at the end of the line
    let lo = 0, hi = q.n; while (hi - lo > 1) { const m = (lo + hi) >> 1; q.cum[m] <= c ? lo = m : hi = m; }
    return Math.min(b, q.x0 + lo + (c - q.cum[lo]) / (q.cum[hi] - q.cum[lo])); };

  // the hand (molla(), shared with the logo's gesture): one state from the first frame to the last, never reset
  const piano = (f, ss, seme, passo) => {
    const { h, ch, linee, riposo } = f;
    const prof = profili(linee, ss, riposo.x, h), k = ritmo(prof, h, seme, passo);
    const dove = (q, tau, b) => doveK(q, tau, b, k);

    const m = molla(riposo.x, riposo.y);
    const sel = linee.map(() => 0), camp = [];
    const scatta = (o, alza) => { if (m.t % T.campione === 0) camp.push({ t: m.t, x: m.x, y: m.y + alza, o, sel: sel.slice() }); };
    const ease = p => curva(p);
    // 1. it appears where the caret would be, with a slight fade, then waits a moment
    for (; m.t < T.comparsa + T.sosta;) { const e = ease(Math.min(1, m.t / T.comparsa)); scatta(e, (1 - e) * 1.5); m.t += 1; }   // a fade and 1.5 px, no more
    let tx = m.x, ty = m.y, lettura = 0;
    linee.forEach((l, i) => {
      const q = prof[i];
      if (i) {                                                              // 2. to the start of the next line, in one movement of the hand
        const sx = tx, sy = ty, d = Math.hypot(l.a - sx, l.y - sy), dur = Math.min(260, Math.max(170, 150 + d * .1));
        for (let s = 0; s < dur || (m.x - l.a > .5 && s < dur + 120); s++) { const p = mj(s / dur); tx = sx + (l.a - sx) * p; ty = sy + (l.y - sy) * p; m.passo(tx, ty, .034, .82); scatta(1, 0); }
      }
      const fine = q.cum[q.n] * k; lettura += fine;                         // 3. it reads the line, dragging the selection with it
      for (let s = 0; ; s++) {
        tx = dove(q, s, l.b); ty = l.y; m.passo(tx, ty, .045, .85);
        sel[i] = Math.max(0, Math.min(l.b - l.a, m.x - l.a));   // follows the hand, back too, as a real selection does
        scatta(1, 0);
        if (s >= fine && ((Math.abs(m.x - l.b) < .6 && Math.abs(m.vx) < .03) || s > fine + 400)) break;   // the hand really arrives: the selection never jumps
      }
      sel[i] = l.b - l.a;
      if (i < linee.length - 1) for (let s = 0; s < T.fineRiga; s++) { m.passo(tx, ty, .045, .85); scatta(1, 0); }   // a breath at the end of the line
    });
    for (let s = 0; s < T.battuta; s++) { m.passo(tx, ty, .045, .85); scatta(1, 0); }
    // 4. and back to rest before the first letter, in one arc, lifted a little off the line like a hand; it fades as it lands
    const sx = tx, sy = ty, d = Math.hypot(riposo.x - sx, riposo.y - sy), dur = Math.min(380, Math.max(260, 220 + d * .12));
    for (let s = 0; ; s++) {
      const p = mj(s / dur); tx = sx + (riposo.x - sx) * p; ty = sy + (riposo.y - sy) * p - h * .16 * Math.sin(Math.PI * p);
      const o = 1 - mj(Math.max(0, s - dur * .6) / T.svanisce);   // symmetric, so the fade has no edge
      m.passo(tx, ty, .034, .9); scatta(o, 0);
      if (o <= 0 && s >= dur && ((Math.abs(m.x - riposo.x) < .3 && Math.abs(m.y - riposo.y) < .3 && Math.hypot(m.vx, m.vy) < .01) || s > dur + 320)) break;
    }
    camp.push({ t: m.t, x: riposo.x, y: riposo.y, o: 0, sel: sel.slice() });
    return { camp, fine: m.t, lettura };
  };

  const sposta = (f, x, y) => `translate(${(x - f.cw / 2).toFixed(2)}px, ${(y - f.ch / 2).toFixed(2)}px)`;
  const disegna = (v, anima) => {
    v.anim.forEach(a => a.cancel()); v.anim = [];
    v.casa.querySelectorAll(':scope > .sel-riga').forEach(r => r.remove());
    const { hb, rs, firma } = righe(v); v.firma = firma; if (!rs.length) return;
    const ss = anima ? soste(v, hb, rs) : null;                            // every read before the first write: no forced layout
    const f = forma(rs, v.fascia);
    v.cur.style.width = `${f.cw}px`; v.cur.style.height = `${f.ch}px`;
    const fill = f.linee.map(l => { const d = document.createElement('span'); d.className = 'sel-riga';
      Object.assign(d.style, { left: `${l.a}px`, top: `${l.top}px`, width: `${l.b - l.a}px`, height: `${l.alt}px` });
      const i = document.createElement('span'); d.append(i); v.casa.insertBefore(d, v.casa.firstChild); return i; });
    const fermo = () => { fill.forEach(i => { i.style.transform = 'none'; }); v.cur.style.transform = sposta(f, f.riposo.x, f.riposo.y); v.cur.style.opacity = '0'; };
    if (!anima) { fermo(); v.stato = 'fatta'; return; }
    // too long for its ceiling: the hand reads faster, up to 1.7 times (springs and fades keep their time); what is left plays a little faster
    const limite = T.tetto + T.riga * (rs.length - 1); let passo = 1, pp = piano(f, ss, v.testo.textContent, passo);
    for (let i = 0; i < 3 && pp.fine > limite && passo > .6; i++) { passo = Math.max(.6, passo * (1 - (pp.fine - limite) / pp.lettura)); pp = piano(f, ss, v.testo.textContent, passo); }
    const { camp, fine } = pp, durata = Math.min(fine, limite);
    const kc = camp.map(c => ({ offset: c.t / fine, opacity: c.o, transform: sposta(f, c.x, c.y) }));
    const ks = f.linee.map((l, i) => camp.map(c => ({ offset: c.t / fine, transform: `translateX(${(c.sel[i] - (l.b - l.a)).toFixed(2)}px)` })));
    v.anim = [v.cur.animate(kc, { duration: durata, fill: 'forwards' }), ...fill.map((el, i) => el.animate(ks[i], { duration: durata, fill: 'forwards' }))];
    insieme(v.anim, document.timeline.currentTime);                         // one clock for the cursor and its selection
    v.stato = 'corre';
    const mie = v.anim;
    mie[0].finished.then(() => { if (v.anim !== mie) return; fermo(); mie.forEach(a => a.cancel()); v.anim = []; v.stato = 'fatta'; }, () => {});
  };

  /* ---------------------------------------------------------------- the column annotates the body text, as a lawyer annotates a source
     What is annotated is declared in index.html, never here: wrap words the page already has, and the column does the rest.
       <mark data-annota="evidenzia">…</mark>        highlighted: the stone band of the logo's CRAFT, dragged by the column
       <u data-annota="sottolinea">…</u>             underlined: a stone line drawn under the words as the column passes
       <strong data-annota="grassetto">…</strong>    bold: the column stops before the word, clicks, the word turns bold
       <span data-annota="nota" id="X">…</span>      a note on these words: a wavy line under them, as in the app's reader, then
       <aside class="nota" role="note" aria-label="Nota" data-nota-per="X">…</aside>   the card (right after the paragraph,
                                                     its place kept from the start), which grows out of its sign when clicked
     The annotations of one paragraph (or heading, or list item) are played by one hand, in reading order, then its notes;
     each block once, when it is in view and nothing else annotates; one at a time on the page. Without script or with
     reduced motion the stylesheet shows the same final state (v8.css, «the column that annotates»). The bold is drawn
     with a stroke on the letters (--grassetto), not a heavier weight: a heavier weight is wider and would move the text. */
  const blocchi = [];
  if (!rm && html.classList.contains('annota-js')) {
    const per = new Map();
    document.querySelectorAll('main [data-annota]').forEach(el => {
      const casa = el.parentElement.closest('p, h3, h4, li'); if (!casa) return;
      if (!per.has(casa)) per.set(casa, []); per.get(casa).push(el);
    });
    per.forEach((els, casa) => {
      casa.classList.add('ann-casa');
      const cur = document.createElement('span'); cur.className = 'sel-cur ann-cur'; cur.setAttribute('aria-hidden', 'true'); cur.innerHTML = COL; casa.append(cur);
      const note = els.filter(e => e.dataset.annota === 'nota').map(e => document.querySelector(`.nota[data-nota-per="${e.id}"]`)).filter(Boolean);
      blocchi.push({ blocco: true, casa, cur, els, note, testo: els[0], stato: 'attesa', firma: '', anim: [] });
    });
    html.classList.add('annota-pronta');                                     // the head's timer leaves the page annotated by the stylesheet otherwise
  }
  const RIGA = { evidenzia: 'sel-riga', sottolinea: 'sel-riga ann-riga ann-riga--linea', nota: 'sel-riga ann-riga ann-riga--onda' };
  // where each kind draws on a line of words (box coordinates): the band, the line under the words, the wavy line
  const linea = (tipo, r, pad) => {
    const base = { a: r.x - pad, b: r.x + r.w + pad, y: r.y + r.h / 2, top: r.y, alt: r.h };
    if (tipo === 'sottolinea') return { ...base, a: r.x, b: r.x + r.w, top: r.y + r.h * .84, alt: Math.max(2, r.h * .075) };
    if (tipo === 'nota') return { ...base, a: r.x, b: r.x + r.w, top: r.y + r.h * .8, alt: Math.max(4, r.h * .15) };
    return base;
  };
  const relativo = (q, hb) => ({ l: q.left - hb.left, t: q.top - hb.top, w: q.width, h: q.height });
  const misuraBlocco = v => {
    const hb = v.casa.getBoundingClientRect();
    const segs = v.els.map(el => ({ el, tipo: el.dataset.annota, rs: [...el.getClientRects()].filter(r => r.width > 2).map(r => ({ x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height })) })).filter(g => g.rs.length);
    const segni = v.note.map(n => ({ n, q: relativo(n.querySelector('.nota__segno').getBoundingClientRect(), hb), c: relativo(n.getBoundingClientRect(), hb) }));
    const firma = segs.map(g => g.rs.map(r => [r.x, r.y, r.w, r.h].map(Math.round).join(',')).join(';')).join('|') + segni.map(s => [s.c.l, s.c.t, s.c.w, s.c.h].map(Math.round).join(',')).join('|');
    return { hb, segs, segni, firma };
  };

  // one hand for the whole block: it appears before the first words, does each annotation in turn (gliding from one to the
  // next as a hand does, lifted a little off the line), goes down to the sign of each note and clicks it, and fades
  const pianoBlocco = (f, segs, ss, segni) => {
    const { h, cw } = f;
    const m = molla(segs[0].riposo.x, segs[0].riposo.y);
    const sel = new Array(segs.reduce((n, g) => n + g.linee.length, 0)).fill(0), camp = [], eventi = [];
    let k = 1;                                                              // the press: the column shortens a little, as the page's cursor does
    const scatta = (o, alza = 0) => { if (m.t % T.campione === 0) camp.push({ t: m.t, x: m.x, y: m.y + alza, o, k, sel: sel.slice() }); };
    for (; m.t < T.comparsa + T.sosta;) { const e = curva(Math.min(1, m.t / T.comparsa)); scatta(e, (1 - e) * 1.5); m.t += 1; }
    let tx = m.x, ty = m.y;
    const tieni = n => { for (let s = 0; s < n; s++) { m.passo(tx, ty, .045, .85); scatta(1); } };
    const vai = (x, y, alza) => {                                           // one movement of the hand to a point
      const sx = tx, sy = ty, d = Math.hypot(x - sx, y - sy); if (d < .5) return;
      const dur = Math.min(560, Math.max(180, 150 + d * .3));
      for (let s = 0; s < dur || (Math.hypot(m.x - x, m.y - y) > .5 && s < dur + 160); s++) {
        const p = mj(Math.min(1, s / dur)); tx = sx + (x - sx) * p; ty = sy + (y - sy) * p - alza * Math.sin(Math.PI * p);
        m.passo(tx, ty, .034, .82); scatta(1);
      }
    };
    const premi = () => {                                                   // a click: down in 70 ms, held 40, up in 110
      let tc = m.t;
      for (let s = 0; s < 220; s++) { k = s < 70 ? 1 - .14 * mj(s / 70) : s < 110 ? .86 : .86 + .14 * mj((s - 110) / 110); if (s === 70) tc = m.t; m.passo(tx, ty, .045, .85); scatta(1); }
      k = 1; return tc;
    };
    let base = 0, ultimo = null;
    segs.forEach((g, gi) => {
      if (gi) { vai(g.riposo.x, g.riposo.y, h * .14); tieni(60); }
      if (g.tipo === 'grassetto') { tieni(90); eventi.push({ tipo: 'grassetto', el: g.el, t: premi() }); tieni(160); ultimo = null; }
      else {
        const prof = profili(g.linee, ss[gi], g.riposo.x, h), kk = ritmo(prof, h, g.el.textContent, 1);
        g.linee.forEach((l, i) => {
          const q = prof[i];
          if (i) {                                                          // to the start of the next line, in one movement of the hand
            const sx = tx, sy = ty, d = Math.hypot(l.a - sx, l.y - sy), dur = Math.min(260, Math.max(170, 150 + d * .1));
            for (let s = 0; s < dur || (m.x - l.a > .5 && s < dur + 120); s++) { const p = mj(s / dur); tx = sx + (l.a - sx) * p; ty = sy + (l.y - sy) * p; m.passo(tx, ty, .034, .82); scatta(1); }
          }
          const lunga = q.cum[q.n] * kk;
          for (let s = 0; ; s++) {
            tx = doveK(q, s, l.b, kk); ty = l.y; m.passo(tx, ty, .045, .85);
            sel[base + i] = Math.max(0, Math.min(l.b - l.a, m.x - l.a)); scatta(1);
            if (s >= lunga && ((Math.abs(m.x - l.b) < .6 && Math.abs(m.vx) < .03) || s > lunga + 400)) break;
          }
          sel[base + i] = l.b - l.a;
          if (i < g.linee.length - 1) tieni(T.fineRiga);
        });
        tieni(T.battuta); ultimo = g;
      }
      base += g.linee.length;
    });
    segni.forEach(sg => {                                                   // down to the note's sign, a click, and the card grows from it
      vai(sg.q.l - cw * .9, sg.q.t + sg.q.h / 2, h * .1); tieni(70);
      eventi.push({ tipo: 'nota', sg, t: premi() }); tieni(430); ultimo = null;
    });
    if (ultimo) {                                                           // back before the last words, in one arc, fading as it lands (as the headings do)
      const sx = tx, sy = ty, r = ultimo.riposo, d = Math.hypot(r.x - sx, r.y - sy), dur = Math.min(380, Math.max(260, 220 + d * .12));
      for (let s = 0; ; s++) {
        const p = mj(s / dur); tx = sx + (r.x - sx) * p; ty = sy + (r.y - sy) * p - h * .16 * Math.sin(Math.PI * p);
        const o = 1 - mj(Math.max(0, s - dur * .6) / T.svanisce);
        m.passo(tx, ty, .034, .9); scatta(o);
        if (o <= 0 && s >= dur && ((Math.abs(m.x - r.x) < .3 && Math.abs(m.y - r.y) < .3 && Math.hypot(m.vx, m.vy) < .01) || s > dur + 320)) break;
      }
    } else for (let s = 0; s <= T.svanisce; s++) { m.passo(tx, ty, .045, .85); scatta(1 - mj(s / T.svanisce)); }   // it fades where it clicked
    camp.push({ t: m.t + T.campione - m.t % T.campione, x: m.x, y: m.y, o: 0, k: 1, sel: sel.slice() });
    return { camp, fine: camp[camp.length - 1].t, eventi };
  };

  const disegnaBlocco = (v, anima) => {
    v.anim.forEach(a => a.cancel()); v.anim = [];
    v.casa.querySelectorAll(':scope > .sel-riga').forEach(r => r.remove());
    const { hb, segs, segni, firma } = misuraBlocco(v); v.firma = firma;
    const fermo = () => {
      segs.forEach(g => g.fill?.forEach(i => { i.style.transform = 'none'; }));
      v.els.forEach(el => { if (el.dataset.annota === 'grassetto') el.classList.add('is-fatto'); });
      v.note.forEach(n => n.classList.add('is-fatta'));
      v.cur.style.opacity = '0';
    };
    if (!segs.length) { fermo(); v.stato = 'fatta'; return; }
    const ss = anima ? segs.map(g => soste({ testo: g.el }, hb, g.rs)) : null;   // every read before the first write
    const fonts = anima ? v.els.map(el => parseFloat(getComputedStyle(el).fontSize)) : null;
    const h = segs[0].rs[0].h, ch = h * .9, cw = ch * 28 / 108, pad = Math.max(1.5, h * .05), f = { h, ch, cw };
    segs.forEach(g => { g.linee = g.rs.map(r => linea(g.tipo, r, pad)); g.riposo = { x: g.linee[0].a - cw * .38, y: g.linee[0].y }; });
    v.cur.style.width = `${cw}px`; v.cur.style.height = `${ch}px`;
    segs.forEach(g => { g.fill = g.tipo === 'grassetto' ? [] : g.linee.map(l => { const d = document.createElement('span'); d.className = RIGA[g.tipo];
      Object.assign(d.style, { left: `${l.a}px`, top: `${l.top}px`, width: `${l.b - l.a}px`, height: `${l.alt}px` });
      const i = document.createElement('span'); d.append(i); v.casa.insertBefore(d, v.casa.firstChild); return i; }); });
    if (!anima) { fermo(); v.stato = 'fatta'; return; }
    const { camp, fine: durata, eventi } = pianoBlocco(f, segs, ss, segni);
    const kc = camp.map(c => ({ offset: c.t / durata, opacity: c.o, transform: `${sposta(f, c.x, c.y)} scale(1, ${c.k.toFixed(3)})` }));
    const anim = [v.cur.animate(kc, { duration: durata, fill: 'forwards' })];
    let base = 0;
    segs.forEach(g => { g.fill.forEach((el, i) => { const l = g.linee[i], j = base + i;
      anim.push(el.animate(camp.map(c => ({ offset: c.t / durata, transform: `translateX(${(c.sel[j] - (l.b - l.a)).toFixed(2)}px)` })), { duration: durata, fill: 'forwards' })); });
      base += g.linee.length; });
    eventi.forEach(e => {
      if (e.tipo === 'grassetto') {
        const px = fonts[v.els.indexOf(e.el)] * .04;                          // the stylesheet's .04em
        anim.push(e.el.animate([{ '--grassetto': '0px' }, { '--grassetto': `${px.toFixed(3)}px` }], { duration: 220, delay: e.t, easing: ease, fill: 'both' }));
      } else {
        const { n, q, c } = e.sg, isola = 'cubic-bezier(.32, .72, 0, 1)';  // the app's island (lib/motion.ts): what opens grows out of what opened it
        const da = `inset(${(q.t - c.t).toFixed(1)}px ${(c.l + c.w - q.l - q.w).toFixed(1)}px ${(c.t + c.h - q.t - q.h).toFixed(1)}px ${(q.l - c.l).toFixed(1)}px round 13px)`;
        anim.push(n.querySelector('.nota__segno').animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 160, delay: e.t, easing: ease, fill: 'both' }));
        const cx = q.l - c.l + q.w / 2, cy = q.t - c.t + q.h / 2;                // first a point at the sign's centre, then the sign, then the card
        const punto = `inset(${cy.toFixed(1)}px ${(c.w - cx).toFixed(1)}px ${(c.h - cy).toFixed(1)}px ${cx.toFixed(1)}px round 13px)`;
        anim.push(n.animate([{ clipPath: punto, easing: ease }, { clipPath: da, offset: 90 / 370, easing: isola }, { clipPath: 'inset(0px 0px 0px 0px round 8px)' }], { duration: 370, delay: e.t, fill: 'both' }));
        n.querySelectorAll('.nota__citazione, .nota__testo').forEach(x => anim.push(x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: e.t + 160, easing: 'ease', fill: 'both' })));
      }
    });
    v.anim = anim; insieme(anim, document.timeline.currentTime);           // one clock for the hand and all it leaves
    v.stato = 'corre'; v.durata = Math.max(...anim.map(a => { const t = a.effect.getComputedTiming(); return t.endTime; }));
    Promise.all(anim.map(a => a.finished)).then(() => { if (v.anim !== anim) return; fermo(); anim.forEach(a => a.cancel()); v.anim = []; v.stato = 'fatta'; }, () => {});
  };

  if (rm || !('IntersectionObserver' in window)) { voci.forEach(v => disegna(v, false)); blocchi.forEach(v => disegnaBlocco(v, false)); }
  else {
    const prima = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    let ultimo = -Infinity, libero = 0;                                     // two lines entering together start one after the other; `libero`: when the annotating hand is done
    const accoda = v => {
      v.stato = 'coda';
      const ora = performance.now(), quando = Math.max(ora, ultimo + T.scaglione, libero); ultimo = quando;
      const parti = () => { if (v.stato !== 'coda') return;
        if (performance.now() < libero) return void setTimeout(parti, libero - performance.now());   // an annotating hand is still at work
        if (blocchi.some(x => x.stato === 'coda' && prima(x.casa, v.testo))) return void setTimeout(parti, 120);   // a block above, queued, goes first: the page is read from the top
        if (v.logo) { if (v.vista) { v.logo.gioca(); occupato = Math.max(occupato, performance.now() + v.logo.durata); } else v.logo.salta(); v.stato = 'fatta'; io.unobserve(v.testo); return; }
        disegna(v, v.vista); if (v.stato !== 'attesa') io.unobserve(v.testo);
        if (v.stato === 'corre') occupato = Math.max(occupato, performance.now() + (v.anim[0]?.effect.getTiming().duration || 0)); };
      setTimeout(parti, quando - ora);
    };
    // a block waits for every other hand (headings included) to be done, for the intro to be gone and for its section's
    // fade-in (rivela()); if by then it has left the screen it is drawn done, with no hand
    let occupato = 0;
    const accodaBlocco = v => {
      v.stato = 'coda';
      const prova = () => {
        if (v.stato !== 'coda') return;
        const ora = performance.now(), attesa = Math.max(occupato, libero, ultimo + T.scaglione) - ora;
        const titoli = voci.some(x => x.stato === 'coda' && prima(x.testo, v.casa));   // a heading above, queued, goes first
        if (attesa > 0 || titoli || html.classList.contains('has-intro') || v.casa.closest('.rv:not(.rv-in)')) return void setTimeout(prova, Math.max(120, attesa));
        const q = v.casa.getBoundingClientRect();
        if (q.bottom < 0 || q.top > innerHeight) { disegnaBlocco(v, false); return; }
        disegnaBlocco(v, true); ultimo = ora;
        if (v.stato === 'corre') libero = occupato = ora + v.durata + 150;
      };
      prova();
    };
    // each block's own watch: the first annotated words must be in view far enough up that the whole block, its notes
    // included, is on screen when the hand starts (a note below its paragraph would otherwise be read off screen on a phone)
    let guardie = [];
    const sorveglia = () => {
      guardie.forEach(o => o.disconnect()); guardie = [];
      const nav = document.querySelector('header.nav')?.getBoundingClientRect().height || 72;
      blocchi.filter(v => v.stato === 'attesa').forEach(v => {
        const a = v.testo.getBoundingClientRect(), fondo = Math.max(...v.els.map(e => e.getBoundingClientRect().bottom), ...v.note.map(n => n.getBoundingClientRect().bottom));
        const giu = Math.min(innerHeight - nav - a.height - 8, Math.max(innerHeight * .25, fondo - a.top + innerHeight * .1));
        const o = new IntersectionObserver(([e]) => {
          if (v.stato !== 'attesa') return o.disconnect();
          if (e.isIntersecting) { o.disconnect(); accodaBlocco(v); }
          else if (e.boundingClientRect.bottom < nav) { o.disconnect(); disegnaBlocco(v, false); }   // already read: above the screen at load, or passed in a jump
        }, { rootMargin: `-${Math.round(nav)}px 0px -${Math.round(Math.max(0, giu))}px 0px`, threshold: 1 });
        o.observe(v.testo); guardie.push(o);
      });
    };
    if (blocchi.length) { sorveglia(); let st = 0; addEventListener('resize', () => { clearTimeout(st); st = setTimeout(sorveglia, 200); }); }
    const io = new IntersectionObserver(es => es.forEach(e => {
      const v = voci.find(v => v.testo === e.target); if (!v) return;
      v.vista = e.isIntersecting;
      if (v.stato !== 'attesa') return;
      if (e.isIntersecting) accoda(v);
      else if (e.boundingClientRect.bottom < 0) { v.logo ? (v.logo.salta(), v.stato = 'fatta') : disegna(v, false); io.unobserve(v.testo); }   // already read: above the screen at load, or passed in a jump
    }), { rootMargin: '0px 0px -25% 0px', threshold: 1 });
    // the logos in the headings: shown unselected until their column selects CRAFT, in the same queue as the lines
    document.querySelectorAll('h2 .lg-titolo').forEach(svg => voci.push({ logo: gesto(svg), testo: svg, stato: 'attesa', vista: false }));
    voci.forEach(v => io.observe(v.testo));
  }
  // after a resize or once the fonts have settled, a selection whose lines moved is redrawn, finished, where they now are
  // (the theme switch sends a resize too: the lines do not move, so a running selection goes on)
  let rt = 0; const ridisegna = () => { clearTimeout(rt); rt = setTimeout(() => { voci.forEach(v => {
    if (!v.logo && (v.stato === 'fatta' || v.stato === 'corre') && righe(v).firma !== v.firma) disegna(v, false); });
    blocchi.forEach(v => { if ((v.stato === 'fatta' || v.stato === 'corre') && misuraBlocco(v).firma !== v.firma) disegnaBlocco(v, false); }); }, 150); };
  addEventListener('resize', ridisegna); document.fonts?.ready.then(ridisegna);
}

// The desktop app's current release: the one place to change at each release of lexcraft-app (the page names the files by
// their version, because GitHub's «latest» address needs a name that does not change). Without JavaScript the buttons keep
// the address of the latest release's page, which is always right.
const RILASCIO = {
  versione: '0.2.0',
  mac: 'https://github.com/LexCraft-IT/lexcraft-app/releases/download/v0.2.0/LexCraft_0.2.0_aarch64.dmg',
  windows: 'https://github.com/LexCraft-IT/lexcraft-app/releases/download/v0.2.0/LexCraft_0.2.0_x64-setup.exe',
};
function download() {
  document.querySelectorAll('[data-download]').forEach(a => { const url = RILASCIO[a.dataset.download]; if (url) a.href = url; });
  document.querySelectorAll('[data-download-versione]').forEach(e => { e.textContent = `Versione ${RILASCIO.versione}`; });
}
tema(); barra(); schermate(); selezioni(); rivela(); download();
if (location.hash || !document.querySelector('.apertura')) assestata();
else { addEventListener('scroll', assestata, { passive: true }); setTimeout(assestata, 9000); }
// l'apertura entra mentre il logo dell'intro vola al suo posto (o subito, se l'intro non c'è)
let aperta = false; const apri = () => { if (!aperta) { aperta = true; apertura(); } };
intro(apri).then(apri);
