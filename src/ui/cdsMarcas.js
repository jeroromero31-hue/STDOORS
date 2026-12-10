// Certificados de las puertas CDS y empresas que las usan (documento «Ventajas y garantías» de CDS, 10 dic).
// Los logos de clientes los compartió ST; van en gris y toman su color al pasar el cursor.
import { url } from './site.js';
import '../styles/ventajas.css';

export const CERTS = ['UL', 'cUL', 'NSF', 'NRC-CNRC', 'DOE'];
const CLIENTES = [
  ['walmart', 'Walmart', 397], ['circle-k', 'Circle K', 256], ['neto', 'Neto', 289], ['kiosko', 'Kiosko', 155], ['merza', 'Merza', 248], ['abarrey', 'Abarrey', 239],
  ['sukarne', 'SuKarne', 295], ['little-caesars', 'Little Caesars', 127], ['carls-jr', "Carl's Jr.", 274], ['rancho-frio', 'Rancho Frío', 150], ['dunu', 'Dunu', 257],
];
export const certsHTML = (label = 'Certificados') => `<ul class="certs-row" aria-label="${label}">${CERTS.map((c) => `<li>${c}</li>`).join('')}</ul>`;
export function clientsHTML(label = 'Las usan') {
  const imgs = (hidden) => CLIENTES.map(([f, n, w]) => `<img src="${url(`img/clientes/${f}.webp`)}" alt="${hidden ? '' : n}" width="${w}" height="96" loading="lazy" decoding="async">`).join('');
  return `<div class="clients"><p class="clients__l">${label}</p><div class="clients__track"><div class="clients__run">${imgs(false)}<span aria-hidden="true" style="display:contents">${imgs(true)}</span></div></div></div>`;
}
export function mountMarcas(root = document) {
  root.querySelectorAll('[data-certs]').forEach((el) => { el.outerHTML = certsHTML(); });
  root.querySelectorAll('[data-clientes]').forEach((el) => { el.outerHTML = clientsHTML(el.dataset.clientes || 'Las usan'); });
}
