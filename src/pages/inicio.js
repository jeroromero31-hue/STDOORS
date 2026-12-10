// Inicio: un recorrido que cruza la puerta. Fase 14 · la entrada es «el umbral» (src/home/umbral.js): una vaivén que
// abre con el scroll (o con el dedo) y del otro lado, sin pantallas vacías, las tres puertas. Después vienen los
// capítulos, el escáner, las piezas, CDS y cotizar. El Inicio ya no carga ningún visor 3D.
import '../styles/home.css';
import { mountSite, url, contacto } from '../ui/site.js';
import { partPicture } from '../ui/picture.js';
import { track, seg, easeInOut, easeOut, reducedMotion } from '../home/scrub.js';
import { splitLines, revealOnView, playLines } from '../ui/cine.js';
import { mountUmbral } from '../home/umbral.js';
import { mountPasillo } from '../home/pasillo.js';
import fotos from '../data/inicio-fotos.json';
import catalog from '../data/components.json';
import { mountFrio } from '../home/frio.js';
import { waDirect, waLink } from '../ui/whatsapp.js';

mountSite('inicio');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const F = Object.fromEntries(fotos.fotos.map((f) => [f.id, f]));

// <picture> AVIF/WebP de una foto del Inicio
function pic(f, sizes, { eager = false, alt = f.alt } = {}) {
  const set = (fmt) => Object.entries(f.imagen).map(([w, x]) => `${url('img/inicio/' + x[fmt])} ${w}w`).join(', ');
  const ws = Object.keys(f.imagen).map(Number), mid = f.imagen[ws.find((w) => w >= 960) || ws[ws.length - 1]];
  return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="${url('img/inicio/' + mid.webp)}" srcset="${set('webp')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
}

// ---------- entrada: el umbral ----------
const hx = $('#hx');
mountPasillo($('#adentro'));          // el pasillo se acomoda primero: la entrada mide su lugar ya con él
mountUmbral(hx);
// el título entra por líneas al cargar (una sola vez por pestaña)
{
  let seen = false; try { seen = sessionStorage.getItem('st.intro') === '1'; sessionStorage.setItem('st.intro', '1'); } catch { /* sin almacenamiento */ }
  if (!seen && !reducedMotion()) { splitLines($('#hxTitle')); playLines($('#hxTitle')); }
}

// ---------- cifras: cuentan hasta su valor al entrar ----------
$('#statPiezas').dataset.count = catalog.piezas.length;
$$('[data-count]').forEach((el) => {
  const to = +el.dataset.count;
  el.insertAdjacentHTML('beforebegin', `<span class="vh">${to}</span>`); el.setAttribute('aria-hidden', 'true');
  track(el.closest('div'), (p) => { el.textContent = Math.round(to * easeOut(seg(p, 0.1, 0.55))); }, { mode: 'enter', smooth: 10 });
});

// ---------- capítulos: la foto se descubre abriéndose como su puerta ----------
$$('[data-foto]').forEach((el) => el.insertAdjacentHTML('afterbegin', pic(F[el.dataset.foto], el.dataset.sizes)));
$$('.ch').forEach((ch) => {
  const pin = $('.ch__pin', ch), fig = $('.ch__door', ch), h2 = splitLines($('h2', ch));
  if (!reducedMotion()) h2.classList.add('is-pre');
  // En escritorio la foto empieza grande, al centro de la pantalla; ahí abre su puerta y después se hace a un lado
  // para dejar entrar el texto. Se mide su lugar final (sin transformar) y desde ahí se calcula el recorrido.
  let pinned = false, m0 = { dx: 0, dy: 0, s: 1 };
  const measure = () => {
    pinned = getComputedStyle(pin).position === 'sticky';
    if (!pinned) { ['--dx', '--dy', '--sc'].forEach((k) => ch.style.removeProperty(k)); return; }
    const W = pin.clientWidth, H = pin.clientHeight, nav = 69, w = fig.offsetWidth, h = fig.offsetHeight;
    m0 = { dx: W / 2 - (fig.offsetLeft + w / 2), dy: nav + (H - nav) / 2 - (fig.offsetTop + h / 2), s: Math.max(1, Math.min((H - nav - 56) / h, (W * 0.84) / w)) };
  };
  measure(); new ResizeObserver(measure).observe(pin);
  track(ch, (p) => {
    const o = pinned ? easeInOut(seg(p, 0.04, 0.34)) : easeInOut(seg(p, 0.2, 0.8));
    const mv = pinned ? easeInOut(seg(p, 0.36, 0.6)) : 1;
    const t = pinned ? easeOut(seg(p, 0.46, 0.66)) : 1;
    ch.style.setProperty('--o', o.toFixed(4)); ch.style.setProperty('--t', t.toFixed(4));
    h2.classList.toggle('is-in', t > 0.2);
    if (pinned) {
      ch.style.setProperty('--dx', `${(m0.dx * (1 - mv)).toFixed(1)}px`); ch.style.setProperty('--dy', `${(m0.dy * (1 - mv)).toFixed(1)}px`);
      ch.style.setProperty('--sc', (1 + (m0.s - 1) * (1 - mv)).toFixed(4));
    }
  }, { mode: () => (pinned ? 'pin' : 'enter'), smooth: 12 });
});

// ---------- el sistema: piezas reales con su número de catálogo ----------
// Fase 10H · la foto fija se volvió una mesa de piezas: flotan, se agarran y se lanzan; tocar una marca su renglón,
// y pasar por un renglón levanta su pieza. En celular la mesa va arriba de la lista.
const PIEZAS = [['30', 'abatible'], ['27', 'abatible'], ['21', 'abatible'], ['37', 'corrediza'], ['39', 'corrediza'], ['47', 'corrediza'], ['02', 'vaiven'], ['03', 'vaiven']];
const PUERTA = { abatible: 'Abatible', corrediza: 'Corrediza', vaiven: 'Vaivén' };
const piezas = PIEZAS.map(([n, fam]) => ({ fam, p: catalog.piezas.find((x) => x.numero === n && x.familias.includes(fam)) })).filter((x) => x.p);
$('#sysLead').textContent = `${catalog.piezas.length} piezas de repuesto con foto y número de catálogo, señaladas en su puerta 3D.`;
const fig = $('#sysFig'), list = $('#sysList');
list.innerHTML = piezas.map(({ p, fam }, i) => `<li><a class="sys__row${i ? '' : ' is-on'}" href="${url('componentes/')}?id=${p.id}" data-i="${i}">
    <span class="sys__thumb" aria-hidden="true">${partPicture(p, { sizes: '72px' })}</span>
    <b class="sys__n">${p.numero}</b><span class="sys__name">${p.nombre}</span><span class="sys__fam">${PUERTA[fam]}${p.familias.length > 1 ? ' y ' + PUERTA[p.familias.find((f) => f !== fam)].toLowerCase() : ''}</span></a></li>`).join('');
const rows = $$('.sys__row', list);
const keyOf = ({ p, fam }) => `${fam}-${p.numero}`;
// mesa: dos filas sueltas de cuatro, cada pieza un poco girada
const MESA = piezas.map((x, i) => ({ key: keyOf(x), x: 0.16 + (i % 4) * 0.23 + (i > 3 ? 0.05 : 0), y: i < 4 ? 0.3 : 0.7, s: 0.26, r: [-12, 8, -4, 14, -8, 10, -14, 6][i], z: [1, 0.9, 0.8, 1, 1.05, 0.85, 1, 0.9][i] }));
fig.innerHTML = '<p class="sys__hint">Arrastra y lanza las piezas. Toca una para ver cuál es.</p>';
let mesa = null;
import('../ui/floaters.js').then(({ mountFloaters }) => {
  mesa = mountFloaters(fig, MESA, { size: (w) => w, edge: 0.15, onPick: (it) => show(MESA.findIndex((m) => m.key === it.key), false) });
}).catch((e) => console.error(e));
const show = (i, lift = true) => { rows.forEach((x, k) => x.classList.toggle('is-on', k === i)); if (mesa && lift) mesa.focus(MESA[i] ? MESA[i].key : null); };
rows.forEach((r) => { const i = +r.dataset.i; r.addEventListener('pointerenter', () => show(i)); r.addEventListener('focus', () => show(i)); });
list.addEventListener('pointerleave', () => mesa && mesa.focus(null));

// ---------- piezas sueltas por la página: flotan en las orillas y también se pueden agarrar ----------
import('../ui/floaters.js').then(({ mountFloaters }) => {
  const layer = (host, cls = '') => { const d = document.createElement('div'); d.className = `flo-layer ${cls}`; host.prepend(d); return d; };
  const narrow = () => innerWidth < 700;
  const sz = (w) => (narrow() ? Math.max(300, w) : Math.min(1100, w) * 0.62);
  const stats = $('.stats');
  if (stats) mountFloaters(layer(stats), [
    { key: 'abatible-35', x: 0.95, y: 0.22, s: 0.25, r: 30, z: 0.9 }, { key: 'abatible-23', x: 0.04, y: 0.8, s: 0.2, r: -10, z: 1 },
  ], { size: sz, dark: true, parallax: 60, edge: 0.35, avoid: () => stats.querySelectorAll('dt, dd') });
  const out = $('.out__pin');
  if (out) mountFloaters(layer(out), [
    { key: 'corrediza-40', x: 0.08, y: 0.2, s: 0.19, r: -10, z: 0.9 }, { key: 'vaiven-05', x: 0.92, y: 0.24, s: 0.19, r: 12, z: 1 },
    { key: 'corrediza-41', x: 0.9, y: 0.82, s: 0.21, r: -6, z: 1.05 },
  ], { size: sz, parallax: 50, edge: 0.3, avoid: () => out.querySelectorAll('h2, .out__lead, .btn') });
}).catch((e) => console.error(e));

// ---------- CDS ----------
import('../home/cdsSequence.js').then(({ mountSequence }) => mountSequence($('#cdsSeq'), $('#cdsMedia'))).catch((e) => console.error(e));
import('../home/scanner.js').then(({ mountScanner }) => mountScanner($('#escaner'))).catch((e) => console.error(e));

// ---------- títulos que entran por líneas al verse ----------
['.sys__head h2', '#cdsTitle'].forEach((sel) => revealOnView($(sel)));

// ---------- salida: la puerta se abre desde adentro ----------
{
  const out = $('#out'), pin = $('.out__pin', out), title = splitLines($('#outTitle'));
  if (!reducedMotion()) title.classList.add('is-pre');
  const pinned = () => getComputedStyle(pin).position === 'sticky';
  if (!pinned()) revealOnView(title);
  track(out, (p) => {
    if (!pinned()) return;
    const o = easeInOut(seg(p, 0.04, 0.55));
    out.style.setProperty('--o', o.toFixed(4)); out.classList.toggle('is-done', o > 0.995);
    title.classList.toggle('is-in', o > 0.35);
  }, { mode: () => (pinned() ? 'pin' : 'enter'), smooth: 12 });
}

// ---------- salida ----------
$('#homeMail').href = `mailto:${contacto.correo}?subject=${encodeURIComponent('Consulta desde el sitio')}`;
$('#homeMail').textContent = `Escribir a ${contacto.correo}`;
// Fase 15 · al final del Inicio, WhatsApp junto a cotizar (con el número de ST)
if (waDirect()) $('#homeMail').before(waLink('inicio-final', { cls: 'btn btn--line wa-btn', label: 'Escribir por WhatsApp' }));

// ---------- Fase 10J · a la medida de tu vano (se arma al acercarse) ----------
{
  const box = document.getElementById('medidaBox');
  if (box) new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return; io.disconnect();
    import('../ui/vano.js').then(({ mountVano }) => mountVano(box)).catch((err) => console.error(err));
  }, { rootMargin: '60% 0px' }).observe(box);
}

// Fase 11B · «Baja a −20 °C»: termómetro, escarcha y recorrido de 60 s, encima de todo lo anterior
mountFrio();

// 10 dic · cifras de las ventajas CDS: cuentan desde cero la primera vez que se ven
{
  const proof = document.querySelector('.cds-proof');
  if (proof && 'IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const nums = [...proof.querySelectorAll('b[data-to]')];
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return; io.disconnect();
      const t0 = performance.now();
      const tick = (now) => {
        const k = Math.min(1, (now - t0) / 1600), e = 1 - (1 - k) ** 3;
        nums.forEach((b) => { const v = Math.round(+b.dataset.to * e); b.textContent = b.dataset.fmt ? v.toLocaleString('es-MX') : v; });
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    io.observe(proof);
  }
}
