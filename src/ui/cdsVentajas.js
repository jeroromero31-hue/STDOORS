// Sección «Ventajas CDS» de la página Reach In (10 dic). Datos: documento «Ventajas y garantías» de CDS y la retro de ST.
// Todo es SVG y CSS: no carga imágenes ni 3D. Cada tarjeta se anima la primera vez que entra a la pantalla y se puede
// mover con sus controles. Con «reducir movimiento» se muestra el estado final sin animación.
import '../styles/ventajas.css';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n) => Math.round(n).toLocaleString('es-MX');
const ease = (k) => 1 - (1 - k) ** 3;
function tween(ms, f, done) {
  if (reduced()) { f(1); if (done) done(); return () => {}; }
  let stop = false; const t0 = performance.now();
  const tick = (now) => { if (stop) return; const k = Math.min(1, (now - t0) / ms); f(ease(k)); if (k < 1) requestAnimationFrame(tick); else if (done) done(); };
  requestAnimationFrame(tick); return () => { stop = true; };
}

// ---------- 1 · capacidad: 8 puertas CDS = 9 del competidor ----------
function capacidad(card) {
  card.innerHTML = `
    <header><p class="vc__k">Capacidad</p><h3>Más producto con menos puertas</h3></header>
    <div class="cap">
      <div class="cap__row" data-who="cds"><span class="cap__lb">CDS</span><div class="cap__doors" aria-hidden="true"></div><b class="cap__n"></b></div>
      <div class="cap__row" data-who="comp"><span class="cap__lb">Competidor</span><div class="cap__doors" aria-hidden="true"></div><b class="cap__n"></b></div>
      <div class="cap__area" aria-hidden="true"><i></i><span>Misma área de almacenaje</span></div>
    </div>
    <label class="vc__ctl"><span>Puertas CDS en tu tienda</span><input type="range" min="2" max="32" step="1" value="8" aria-describedby="capOut"><output id="capOut"></output></label>
    <p class="vc__big"><b data-k="extra">1</b> <span data-k="extraTxt">puerta más necesita el competidor para guardar lo mismo.</span></p>
    <p class="vc__note">Por cada 8 puertas CDS, el competidor requiere 9 para obtener la misma área de almacenaje.</p>`;
  const input = $('input', card), out = $('output', card);
  const rows = { cds: $('[data-who="cds"]', card), comp: $('[data-who="comp"]', card) };
  const draw = (n, animate) => {
    const comp = Math.ceil(n * 9 / 8), extra = comp - n;
    const fill = (row, count, extraFrom) => {
      const box = $('.cap__doors', row); box.style.setProperty('--cols', count > 18 ? Math.ceil(Math.max(count, Math.ceil(n * 9 / 8)) / 2) : Math.max(count, 9));
      box.innerHTML = Array.from({ length: count }, (_, i) => `<i class="${i >= extraFrom ? 'is-extra' : ''}" style="--i:${i}"></i>`).join('');
      $('.cap__n', row).textContent = `${count} ${count === 1 ? 'puerta' : 'puertas'}`;
    };
    fill(rows.cds, n, Infinity); fill(rows.comp, comp, n);
    card.classList.toggle('is-anim', !!animate && !reduced());
    out.textContent = n; $('[data-k="extra"]', card).textContent = extra;
    $('[data-k="extraTxt"]', card).textContent = extra === 1 ? 'puerta más necesita el competidor para guardar lo mismo.' : 'puertas más necesita el competidor para guardar lo mismo.';
  };
  input.addEventListener('input', () => draw(+input.value, false));
  draw(8, false);
  return () => draw(+input.value, true);
}

// ---------- 2 · parrilla: 200 a 250 lb contra 100 a 150 lb ----------
function parrilla(card) {
  const W = 520, Y = 150;
  card.innerHTML = `
    <header><p class="vc__k">Parrillas</p><h3>Aguanta el doble de carga</h3></header>
    <svg class="load" viewBox="0 0 ${W} 210" role="img" aria-label="Dos parrillas con la misma carga: la de CDS se mantiene derecha; la del competidor se dobla al pasar de 150 libras.">
      <g data-s="cds"><text class="load__lb" x="130" y="198" text-anchor="middle">CDS · hasta 250 lb</text><g class="load__boxes"></g><path class="load__shelf" d=""/><circle class="load__post" cx="20" cy="${Y}" r="5"/><circle class="load__post" cx="240" cy="${Y}" r="5"/></g>
      <g data-s="comp"><text class="load__lb" x="390" y="198" text-anchor="middle">Competidor · hasta 150 lb</text><g class="load__boxes"></g><path class="load__shelf" d=""/><circle class="load__post" cx="280" cy="${Y}" r="5"/><circle class="load__post" cx="500" cy="${Y}" r="5"/></g>
      <text class="load__warn" x="390" y="40" text-anchor="middle">Sobrecarga</text>
    </svg>
    <label class="vc__ctl"><span>Carga por parrilla</span><input type="range" min="0" max="250" step="10" value="0"><output></output></label>
    <p class="vc__note">Parrilla CDS con capacidad de 200 a 250 lb; la del competidor, de 100 a 150 lb.</p>`;
  const input = $('input', card), out = $('output', card), svg = $('svg', card);
  const shelf = (g, x0, x1, sag, over) => {
    $('.load__shelf', g).setAttribute('d', `M${x0} ${Y} Q${(x0 + x1) / 2} ${Y + sag * 2} ${x1} ${Y}`);
    g.classList.toggle('is-over', over);
    const n = Math.round(+input.value / 25), per = 5, bw = (x1 - x0 - 24) / per, boxes = [];
    for (let i = 0; i < n; i++) {
      const col = i % per, lev = Math.floor(i / per), cx = x0 + 12 + col * bw + bw / 2;
      const t = (cx - x0) / (x1 - x0), dy = sag * 4 * t * (1 - t);        // sigue la curva de la parrilla
      boxes.push(`<rect x="${(cx - bw / 2 + 2).toFixed(1)}" y="${(Y - 26 - lev * 26 + dy - 3).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="24" rx="3"/>`);
    }
    $('.load__boxes', g).innerHTML = boxes.join('');
  };
  const draw = () => {
    const lb = +input.value; out.textContent = `${lb} lb`;
    shelf($('[data-s="cds"]', svg), 20, 240, lb * 0.012, lb > 250);
    const over = lb > 150, sag = lb <= 150 ? lb * 0.05 : 7.5 + (lb - 150) * 0.33;
    shelf($('[data-s="comp"]', svg), 280, 500, sag, over);
    svg.classList.toggle('show-warn', over);
  };
  input.addEventListener('input', draw); draw();
  return () => tween(1800, (k) => { input.value = Math.round(k * 22) * 10; draw(); });
}

// ---------- 3 · sello: triple sello más ancho ----------
function sello(card) {
  const dots = (n, cls) => Array.from({ length: n }, (_, i) => `<circle class="${cls}" r="3.4" style="--d:${(i * 0.37) % 2.6}s;--y:${14 + (i * 23) % 140}px"/>`).join('');
  card.innerHTML = `
    <header><p class="vc__k">Empaque</p><h3>Triple sello, más ancho</h3></header>
    <div class="seal">
      <figure><svg viewBox="60 0 160 170" role="img" aria-label="Corte del empaque CDS: tres cámaras y un imán detienen el frío.">
        <rect class="seal__door" x="118" y="8" width="18" height="154" rx="3"/>
        <g class="seal__gk"><rect class="seal__mag" x="86" y="70" width="14" height="30" rx="2"/><circle cx="104" cy="40" r="13"/><circle cx="104" cy="85" r="13"/><circle cx="104" cy="130" r="13"/></g>
        <g class="seal__cold">${dots(14, 'seal__p seal__p--stop')}</g>
        </svg><figcaption><b>CDS</b> · tres cámaras e imán</figcaption></figure>
      <figure><svg viewBox="60 0 160 170" role="img" aria-label="Corte de un empaque de un solo sello: parte del frío se escapa.">
        <rect class="seal__door" x="118" y="8" width="18" height="154" rx="3"/>
        <g class="seal__gk seal__gk--one"><circle cx="106" cy="85" r="9"/></g>
        <g class="seal__cold">${dots(14, 'seal__p seal__p--leak')}</g>
        </svg><figcaption><b>Competidor</b> · un solo sello</figcaption></figure>
    </div>
    <p class="vc__note">Empaque CDS con triple sello y mayor ancho.</p>`;
  return () => card.classList.add('is-run');
}

// ---------- 4 · Hold Open a 90° ----------
function holdOpen(card) {
  card.innerHTML = `
    <header><p class="vc__k">Apertura a 90°</p><h3>Hold Open exclusivo de CDS</h3></header>
    <svg class="hold" viewBox="0 0 240 150" role="img" aria-label="Vista desde arriba: la puerta abre a 90 grados y se queda ahí, sin brazo colgante.">
      <path class="hold__arc" d="M140 120 A100 100 0 0 0 40 20"/>
      <line class="hold__frame" x1="14" y1="122" x2="226" y2="122"/>
      <circle class="hold__pin" cx="40" cy="119" r="4"/>
      <g class="hold__door"><rect x="40" y="114" width="100" height="10" rx="2"/></g>
      <circle class="hold__click" cx="40" cy="20" r="11"/>
      <text class="hold__deg" x="60" y="44">90°</text><text class="hold__note" x="150" y="100">Sin brazo colgante</text>
    </svg>
    <div class="bars">
      <div class="bar" style="--v:5"><span>CDS, sistema exclusivo</span><i></i><b>5 años</b></div>
      <div class="bar bar--comp" style="--v:1"><span>Sistema convencional</span><i></i><b>1 año</b></div>
    </div>
    <p class="vc__note">Garantía del sistema que sostiene la puerta abierta a 90°.</p>`;
  return () => card.classList.add('is-run');
}

// ---------- 5 · Key LED ----------
function keyLed(card) {
  const tube = (layers, y, label) => `
    <g class="tube" transform="translate(0 ${y})">
      <text class="tube__name" x="0" y="-12">${label}</text>
      ${layers.map((l, i) => `<g class="tube__l tube__l--${l.k}" style="--i:${i};--n:${layers.length}"><rect x="${i * 5}" y="${i * 4}" width="${190 - i * 10}" height="${30 - i * 8}" rx="${(30 - i * 8) / 2}"/><text x="206" y="${19 + (i - (layers.length - 1) / 2) * 15 - i * 0}">${l.t}</text></g>`).join('')}
    </g>`;
  card.innerHTML = `
    <header><p class="vc__k">Iluminación</p><h3>Key LED, sin tubo de vidrio</h3></header>
    <svg class="led" viewBox="0 0 340 200" role="img" aria-label="Capas de la lámpara: Key LED con tubo esmerilado y protección de vinilo; T8 LED con tubo esmerilado, tubo de vidrio y vinilo.">
      ${tube([{ k: 'vinil', t: 'Vinilo' }, { k: 'esm', t: 'Tubo esmerilado' }], 30, 'Key LED')}
      ${tube([{ k: 'vinil', t: 'Vinilo' }, { k: 'vidrio', t: 'Tubo de vidrio' }, { k: 'esm', t: 'Tubo esmerilado' }], 130, 'T8 LED')}
    </svg>
    <ul class="vc__ticks"><li>Sin balastro</li><li>Alimentación en un solo extremo</li><li>UL/UR y NSF</li><li>Garantía de 5 años</li></ul>`;
  return () => card.classList.add('is-run');
}

// ---------- 6 · garantías ----------
function garantias(card) {
  const rows = [
    ['Bisagras', 5], ['Sistema de torsión: Kwik Torque, Kwik Level y perno', 5], ['Resistencias eléctricas', 5], ['Iluminación Key LED', 5], ['Condensación entre vidrios', 10],
  ];
  card.innerHTML = `
    <header><p class="vc__k">Garantías</p><h3>Hasta 10 años</h3></header>
    <div class="gar" role="list">
      ${rows.map(([t, y], i) => `<div class="gar__r" role="listitem" style="--y:${y};--i:${i}"><span>${t}</span><i aria-hidden="true"></i><b>${y} años</b></div>`).join('')}
      <div class="gar__scale" aria-hidden="true">${[0, 2, 4, 6, 8, 10].map((y) => `<span style="--x:${y / 10}">${y}</span>`).join('')}</div>
    </div>`;
  return () => card.classList.add('is-run');
}

// ---------- 7 · ciclos y certificados ----------
function ciclos(card) {
  card.innerHTML = `
    <header><p class="vc__k">Durabilidad</p><h3>Probada para abrirse y cerrarse</h3></header>
    <p class="cyc"><b data-k="n">0</b><span>ciclos de apertura</span></p>
    <p class="vc__note">Equivale a unas 270 aperturas al día durante 10 años.</p>
    <ul class="certs" aria-label="Certificados">${['UL', 'cUL', 'NSF', 'NRC-CNRC', 'DOE'].map((c) => `<li>${c}</li>`).join('')}</ul>`;
  const n = $('[data-k="n"]', card); n.textContent = fmt(1e6);
  return () => tween(2200, (k) => { n.textContent = fmt(1e6 * k); });
}

export function mountVentajas() {
  const grid = $('#ventajas-grid'); if (!grid) return;
  const cards = [
    ['cap', capacidad], ['load', parrilla], ['seal', sello], ['hold', holdOpen], ['led', keyLed], ['gar', garantias], ['cyc', ciclos],
  ].map(([k, f]) => {
    const el = document.createElement('article'); el.className = `vc vc--${k}`; grid.append(el);
    return { el, start: f(el) };
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const c = cards.find((x) => x.el === e.target); io.unobserve(e.target); e.target.classList.add('is-in');
    if (c && c.start) c.start();
  }), { threshold: 0.35 });
  cards.forEach((c) => io.observe(c.el));
}
