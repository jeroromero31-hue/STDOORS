// Certificados de las puertas CDS y empresas que las usan (documento «Ventajas y garantías» de CDS, 10 dic).
// Los logos de clientes los compartió ST; van en gris y toman su color al pasar el cursor.
import { url } from './site.js';
import '../styles/ventajas.css';

// Certificaciones por producto, verificadas en la documentación:
// - Puertas CDS (ficha de CDS que mandó ST el 18 dic): cULus Listed (door panel assembly 8WA0), NSF, UL Classified EPH
//   (ANSI/NSF 2), NRC-CNRC y DOE Compliant. cULus cubre UL y cUL: Estados Unidos y Canadá en una sola marca.
// - Iluminación Key LED (PDF de CDS): UL/UR y NSF.
// Logotipos oficiales: se usan solo los archivos que entregue CDS o ST (cada marca tiene sus reglas de uso; no se
// redibujan). Van en src/assets/certs/<id>.svg (o .png / .webp) con los nombres de abajo; mientras falte un archivo,
// esa certificación se muestra como texto. Ver src/assets/certs/LEEME.md.
const LOGOS = import.meta.glob('../assets/certs/*.{svg,png,webp}', { eager: true, query: '?url', import: 'default' });
const logo = (id) => { const k = Object.keys(LOGOS).find((f) => f.split('/').pop().replace(/\.\w+$/, '') === id); return k ? LOGOS[k] : ''; };
export const CERT_SETS = {
  // [archivo, nombre, ancho/alto del logotipo, altura relativa para que todos pesen igual a la vista]
  puertas: { label: 'Puertas CDS certificadas', items: [['culus', 'cULus Listed', 1, 1.15], ['nsf', 'NSF', 1, 0.92], ['ul-eph', 'UL Classified EPH, ANSI/NSF 2', 900 / 810, 1.1], ['nrc-cnrc', 'NRC-CNRC', 2304 / 392, 0.36], ['doe', 'DOE Compliant', 1760 / 992, 0.84]] },
  keyled: { label: 'Key LED certificada', items: [['ul-ur', 'UL/UR'], ['nsf', 'NSF', 1, 0.92]] },
};
export const CERTS = ['cULus', 'NSF', 'UL EPH', 'NRC-CNRC', 'DOE'];
const CLIENTES = [
  ['walmart', 'Walmart', 397], ['circle-k', 'Circle K', 256], ['neto', 'Neto', 289], ['kiosko', 'Kiosko', 155], ['merza', 'Merza', 248], ['abarrey', 'Abarrey', 239],
  ['sukarne', 'SuKarne', 295], ['little-caesars', 'Little Caesars', 127], ['carls-jr', "Carl's Jr.", 274], ['rancho-frio', 'Rancho Frío', 150], ['dunu', 'Dunu', 257],
];
export function certsHTML(set = 'puertas') {
  const S = CERT_SETS[set] || CERT_SETS.puertas;
  // 18 dic · el logotipo va como máscara: toma el color del texto (blanco sobre azul, azul sobre blanco) y todos quedan iguales
  const li = ([id, n, ar = 1, h = 1]) => { const src = logo(id); return src ? `<li class="is-logo"><span class="cert-mark" role="img" aria-label="${n}" style="--m:url(${src});--ar:${ar.toFixed(3)};--h:${h}"></span></li>` : `<li>${n}</li>`; };
  const tag = set === 'puertas' ? '' : `<li class="certs-row__l">${S.label.replace(/ certificadas?$/, '')}</li>`;   // la de puertas, como antes: solo las certificaciones
  return `<ul class="certs-row" aria-label="${S.label}">${tag}${S.items.map(li).join('')}</ul>`;
}
export function clientsHTML(label = 'Las usan') {
  const imgs = (hidden) => CLIENTES.map(([f, n, w]) => `<img src="${url(`img/clientes/${f}.webp`)}" alt="${hidden ? '' : n}" width="${w}" height="96" loading="lazy" decoding="async">`).join('');
  return `<div class="clients"><p class="clients__l">${label}</p><div class="clients__track"><div class="clients__run">${imgs(false)}<span aria-hidden="true" style="display:contents">${imgs(true)}</span></div></div></div>`;
}
export function mountMarcas(root = document) {
  root.querySelectorAll('[data-certs]').forEach((el) => { el.outerHTML = certsHTML(el.dataset.certs || 'puertas'); });
  root.querySelectorAll('[data-clientes]').forEach((el) => { el.outerHTML = clientsHTML(el.dataset.clientes || 'Las usan'); });
}
