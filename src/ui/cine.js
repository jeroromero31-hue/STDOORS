// Fase 10D/10E · Animación de cine para todo el sitio (Lusion / Active Theory / Apple):
//   · intro: pantalla azul marino con la marca; al estar lista la puerta 3D se abre como una vaivén
//   · títulos que entran por líneas (cada línea sube desde una ranura)
//   · scroll nativo en todos lados (Fase 12B: se quitó Lenis, trababa la página cuando el 3D tardaba)
//   · cursor del sistema con retícula térmica: se cierra sobre lo que se puede tocar y dice qué hace
// Todo se apaga con «reducir movimiento».
import { reducedMotion } from '../home/scrub.js';

const fine = () => matchMedia('(pointer: fine)').matches;
const quiet = () => reducedMotion() || new URLSearchParams(location.search).get('suave') === '0';

// ---------- intro ----------
// El HTML ya trae la intro (para que no se vea la página antes); aquí se decide cuándo abre. Abre cuando la puerta
// 3D está lista o a los 2.6 s, lo que pase primero, y nunca antes de 0.9 s (que se alcance a ver la marca).
export function intro(el, { onOpen } = {}) {
  if (!el) { onOpen && onOpen(); return { progress() {}, ready() {} }; }
  const t0 = performance.now(); let opened = false;
  const bar = el.querySelector('.intro__bar i');
  const open = () => {
    if (opened) return; opened = true;
    try { sessionStorage.setItem('st.intro', '1'); } catch { /* sin almacenamiento: se verá cada vez */ }
    const wait = Math.max(0, 900 - (performance.now() - t0));
    setTimeout(() => {
      el.classList.add('is-open'); onOpen && onOpen();
      setTimeout(() => el.remove(), 1500);
    }, wait);
  };
  const timer = setTimeout(open, 2600);
  return {
    progress(k) { if (bar) bar.style.transform = `scaleX(${Math.max(0.04, k)})`; },
    ready() { clearTimeout(timer); if (bar) bar.style.transform = 'scaleX(1)'; open(); },
  };
}

// ---------- títulos por líneas ----------
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function splitLines(el) {
  if (reducedMotion() || el.dataset.split) return el;
  const text = el.textContent.trim().replace(/\s+/g, ' ');
  const build = () => {
    el.innerHTML = text.split(' ').map((w) => `<span class="wd">${esc(w)}</span>`).join(' ');
    const lines = []; let top = null;
    el.querySelectorAll('.wd').forEach((w) => { if (w.offsetTop !== top) { lines.push([]); top = w.offsetTop; } lines[lines.length - 1].push(w.textContent); });
    el.innerHTML = lines.map((l, i) => `<span class="ln"><span class="ln__in" style="--i:${i}">${esc(l.join(' '))}</span></span>`).join(' ');
  };
  el.dataset.split = '1'; build();
  let w = el.clientWidth, tid = 0;
  new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) < 2) return; w = el.clientWidth; clearTimeout(tid); tid = setTimeout(build, 150); }).observe(el);
  return el;
}
// entra cuando se ve (una vez)
export function revealOnView(el) {
  splitLines(el); el.classList.add('is-pre');
  if (reducedMotion()) { el.classList.add('is-in'); return; }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { el.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.35 }).observe(el);
}

// ---------- scroll suave ----------
// Fase 12B · ya no hay scroll suave por JavaScript (Lenis): movía la página desde el hilo principal, así que cada vez
// que el 3D tardaba un cuadro la página entera se trababa. El scroll nativo lo mueve el navegador aparte y siempre va
// fluido (con rueda o trackpad también es suave); lo que sigue al scroll ya trae su propia inercia (src/home/scrub.js).
export function smoothScroll() { return null; }

// ---------- cursor ----------
// 10 dic · El anillo que seguía al mouse era un elemento de la página: lo movía JavaScript, así que cuando el 3D ocupaba
// el cuadro se quedaba atrás del puntero. Ahora el cursor lo dibuja el sistema (cursor CSS con imagen): va exactamente
// donde está el mouse aunque la página esté ocupada.
// Diseño: la retícula de una cámara térmica (cuatro esquinas y un punto), como «Ver el frío». Sobre lo que se puede
// tocar se cierra y el punto se llena; si el elemento dice qué hace (data-cur), la etiqueta va pegada a la retícula.
const NAVY = '#0B3B59', CYAN = '#16B9CB';
const svgUrl = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
// cuatro esquinas alrededor de (c, c): r = distancia al centro, l = largo de cada brazo
const corners = (c, r, l) => [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  .map(([sx, sy]) => `M${c + sx * r} ${c + sy * (r - l)}V${c + sy * r}H${c + sx * (r - l)}`).join('');
const reticle = (r, l, dot, fill) => {
  const d = corners(14, r, l);
  return `<path d='${d}' fill='none' stroke='white' stroke-width='4' stroke-linecap='round' stroke-linejoin='round' opacity='.9'/>`
    + `<path d='${d}' fill='none' stroke='${NAVY}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/>`
    + `<circle cx='14' cy='14' r='${dot + 1.2}' fill='white'/><circle cx='14' cy='14' r='${dot}' fill='${fill}'/>`;
};
const CUR = {
  base: `${svgUrl(28, 28, reticle(9, 4, 1.8, NAVY))} 14 14, auto`,
  link: `${svgUrl(28, 28, reticle(6.5, 3.5, 3, CYAN))} 14 14, pointer`,
};
const labelCache = new Map();
let measure = null;
function labelCursor(text) {
  if (labelCache.has(text)) return labelCache.get(text);
  measure = measure || document.createElement('canvas').getContext('2d');
  measure.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';
  const tw = Math.ceil(measure.measureText(text).width), w = 28 + 6 + tw + 20;
  // los navegadores no muestran cursores de más de 128 px: si la etiqueta no cabe, se queda la retícula cerrada
  const value = w > 128 ? CUR.link : `${svgUrl(w, 28, reticle(6.5, 3.5, 3, CYAN)
    + `<rect x='30' y='3' width='${tw + 20}' height='22' rx='11' fill='${CYAN}' stroke='white' stroke-width='1.5'/>`
    + `<text x='${40 + tw / 2}' y='18.2' text-anchor='middle' font-family='system-ui, -apple-system, Segoe UI, sans-serif' font-size='12' font-weight='700' fill='${NAVY}'>${esc(text)}</text>`)} 14 14, pointer`;
  labelCache.set(text, value);
  return value;
}

export function cursor() {
  if (document.documentElement.classList.contains('cur-on')) return true;
  if (!fine()) return null;
  const style = document.createElement('style');
  style.id = 'st-cursor';
  style.textContent = `
html.cur-on, html.cur-on body { cursor: ${CUR.base}; }
html.cur-on :where(a[href], button, [data-cur], label, summary, select, [role=button], .chip, .swatch) { cursor: ${CUR.link}; }
html.cur-on :is(input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, [contenteditable=true]) { cursor: text; }
html.cur-on :is(.cds-photo, .cat-pic, .pz__pic) { cursor: zoom-in; }
html.cur-on :is([disabled], [aria-disabled=true]) { cursor: not-allowed; }`;
  document.head.append(style);
  document.documentElement.classList.add('cur-on');
  // etiquetas: data-cur del elemento, u otra que pida un módulo (evento «cur:label»)
  let ext = '', hover = null;
  const set = () => {
    const el = hover;
    const hit = el && el.closest && el.closest('[data-cur]');
    const txt = ext || (hit && hit.dataset.cur) || '';
    const target = ext ? el : hit;
    if (target && target.style && txt && !target.matches('canvas')) target.style.cursor = labelCursor(txt);
  };
  document.addEventListener('pointerover', (e) => { hover = e.target; set(); }, { passive: true });
  addEventListener('cur:label', (e) => { ext = e.detail || ''; set(); });
  return true;
}

// esconde las líneas ya mismo (sin transición) y en el cuadro siguiente las sube
export function playLines(el) {
  el.classList.remove('is-in'); el.classList.add('is-pre');
  void el.offsetWidth;
  requestAnimationFrame(() => el.classList.add('is-in'));
}
