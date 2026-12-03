// Fase 16 · cotizaciones a la base de datos de ST (Google Sheets, por medio de un Apps Script publicado como app web).
// - El destino está en src/data/leads.json («endpoint», la URL /exec del script) o en VITE_LEADS_ENDPOINT al construir.
//   Sin destino, Cotizar sigue como antes: abre el correo o WhatsApp con el texto listo.
// - Cada solicitud lleva un folio (ST-AAMMDD-XXXX) que el script usa para no guardarla dos veces si se reintenta.
// - Va con el origen de la visita (utm_*, gclid: para importar ventas a Google Ads después) y los consentimientos tal
//   como se leyeron (versión del aviso, texto exacto de la casilla de correos y la hora).
// - Script y guía: scripts/leads-apps-script.gs y docs/BASE_DE_DATOS.md.
import leads from '../data/leads.json';
import { adContext } from './track.js';

// VITE_LEADS_ENDPOINT=off (pruebas): sin base de datos aunque leads.json tenga la URL, para no mandar filas de prueba
const ENV = (import.meta.env.VITE_LEADS_ENDPOINT || '').trim();
export const ENDPOINT = ENV === 'off' ? null : (ENV || leads.endpoint || '').trim() || null;
export const AVISO_VERSION = leads.aviso_version;

const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I: se dicta por teléfono sin confusiones
export function folio(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const r = crypto.getRandomValues(new Uint32Array(4));
  return `ST-${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}-${[...r].map((n) => ALPHA[n % ALPHA.length]).join('')}`;
}

// lo que se guarda; data: campos del formulario y la solicitud ya armada
export function payload(data) {
  const a = adContext() || {};
  return {
    folio: data.folio,
    nombre: data.nombre, empresa: data.empresa, ciudad: data.ciudad, telefono: data.telefono, correo: data.correo,
    productos: data.productos, partidas: data.partidas, detalles: data.detalles, mensaje: data.mensaje,
    acepta_aviso: true, aviso_version: AVISO_VERSION,
    acepta_correos: !!data.acepta_correos, texto_correos: data.acepta_correos ? data.texto_correos : '',
    consentimiento_en: new Date().toISOString(),
    fuente: a.source || '', medio: a.medium || '', campana: a.campaign || '', anuncio: a.content || '', termino: a.term || '',
    gclid: a.gclid || a.gbraid || a.wbraid || '', pagina_entrada: a.landing || '', pagina_envio: location.pathname,
    navegador: navigator.userAgent.slice(0, 160),
    hp: data.hp || '', ms: data.ms || 0,   // campo trampa y tiempo en el formulario: el script descarta robots
  };
}

// manda la solicitud; responde { ok, folio } o { ok:false, error }. Primero lectura normal (el script responde con
// CORS abierto); si el navegador no deja leer la respuesta, se manda sin leerla (el folio evita duplicados).
export async function sendLead(data, { endpoint = ENDPOINT, timeout = 15000 } = {}) {
  if (!endpoint) return { ok: false, error: 'sin-destino' };
  const body = JSON.stringify(payload(data));
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(endpoint, { method: 'POST', body, signal: ctl.signal, redirect: 'follow' });   // text/plain: sin preflight
    const j = await r.json().catch(() => null);
    if (j && j.ok) return { ok: true, folio: j.folio || data.folio };
    return { ok: false, error: (j && j.error) || `http-${r.status}` };
  } catch (e) {
    if (e.name === 'AbortError') return { ok: false, error: 'tiempo' };
    try { await fetch(endpoint, { method: 'POST', body, mode: 'no-cors' }); return { ok: true, folio: data.folio, sinConfirmar: true }; }
    catch { return { ok: false, error: 'red' }; }
  } finally { clearTimeout(t); }
}

// sin esperar respuesta (para WhatsApp o correo, que se abren en el mismo clic: si se espera, el navegador bloquea la
// ventana). sendBeacon sigue aunque la página cambie; el folio evita duplicados.
export function beaconLead(data, { endpoint = ENDPOINT } = {}) {
  if (!endpoint) return false;
  const body = JSON.stringify(payload(data));
  try { if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return true; } catch { /* sigue */ }
  try { fetch(endpoint, { method: 'POST', body, mode: 'no-cors', keepalive: true }); return true; } catch { return false; }
}
