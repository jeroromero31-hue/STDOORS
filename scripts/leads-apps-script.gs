/**
 * ST Doors · base de datos de cotizaciones (Google Sheets + Apps Script)
 *
 * Recibe las solicitudes del formulario de Cotizar del sitio y las guarda en una hoja de cálculo de Google, en tiempo
 * real, con aviso por correo a ST en cada una.
 *
 * Instalación (una sola vez, ~5 minutos, con la cuenta de Google de ST):
 *   1. Abrir https://script.google.com → «Nuevo proyecto» y pegar este archivo completo en lugar de lo que traiga.
 *   2. Elegir la función «instalar» arriba y pulsar «Ejecutar». Google pide permiso (hojas de cálculo y enviar correo
 *      a nombre de la cuenta): aceptar. Al terminar, el registro muestra el enlace de la hoja «ST Doors · Cotizaciones».
 *   3. «Implementar» → «Nueva implementación» → tipo «Aplicación web». Ejecutar como: «Yo». Quién tiene acceso:
 *      «Cualquier usuario». Implementar y copiar la URL que termina en /exec.
 *   4. Esa URL va en src/data/leads.json → «endpoint» del sitio (o mandársela a quien publica el sitio).
 *   Para comprobarlo: ejecutar «probar» (agrega una fila de prueba y manda el aviso por correo).
 *
 * Si se cambia el código después: «Implementar» → «Gestionar implementaciones» → editar → «Nueva versión» (la URL
 * no cambia).
 */

const AVISAR_A = 'info@stdoors.mx';               // a quién le llega el aviso de cada solicitud (separar con comas)
const HOJA = 'Cotizaciones';
const ESTADOS = ['Nueva', 'Contactado', 'Cotizado', 'Ganada', 'Perdida', 'Spam'];

// columnas de la hoja: [encabezado, campo que manda el sitio]
const COLS = [
  ['Fecha', '_fecha'], ['Folio', 'folio'], ['Estado', '_estado'],
  ['Nombre', 'nombre'], ['Empresa', 'empresa'], ['Ciudad', 'ciudad'], ['Teléfono / WhatsApp', 'telefono'], ['Correo', 'correo'],
  ['Productos', 'productos'], ['Partidas', 'partidas'], ['Detalles', 'detalles'],
  ['Acepta correos de ST', '_correos'], ['Acepta aviso de privacidad', '_aviso'], ['Versión del aviso', 'aviso_version'],
  ['Texto aceptado (correos)', 'texto_correos'], ['Consentimiento (hora)', 'consentimiento_en'],
  ['Fuente', 'fuente'], ['Medio', 'medio'], ['Campaña', 'campana'], ['Anuncio', 'anuncio'], ['Término', 'termino'], ['gclid', 'gclid'],
  ['Página de entrada', 'pagina_entrada'], ['Página de envío', 'pagina_envio'], ['Navegador', 'navegador'], ['Mensaje completo', 'mensaje'],
];

// ---------------------------------------------------------------- instalación
function instalar() {
  const props = PropertiesService.getScriptProperties();
  let ss = props.getProperty('HOJA_ID') ? SpreadsheetApp.openById(props.getProperty('HOJA_ID')) : null;
  if (!ss) {
    ss = SpreadsheetApp.create('ST Doors · Cotizaciones');
    props.setProperty('HOJA_ID', ss.getId());
  }
  ss.setSpreadsheetLocale('es_MX');
  ss.setSpreadsheetTimeZone('America/Mexico_City');
  let sh = ss.getSheetByName(HOJA);
  if (!sh) { sh = ss.getSheets()[0]; sh.setName(HOJA); }
  sh.getRange(1, 1, 1, COLS.length).setValues([COLS.map((c) => c[0])])
    .setFontWeight('bold').setBackground('#052F49').setFontColor('#FFFFFF').setWrap(true).setVerticalAlignment('middle');
  sh.setFrozenRows(1); sh.setFrozenColumns(4); sh.setRowHeight(1, 40);
  const W = { Fecha: 140, Folio: 130, Estado: 110, Nombre: 170, Empresa: 160, Ciudad: 120, 'Teléfono / WhatsApp': 140, Correo: 210, Productos: 360, Detalles: 260, 'Mensaje completo': 360 };
  COLS.forEach((c, i) => sh.setColumnWidth(i + 1, W[c[0]] || 130));
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  // estado con lista y colores
  const est = sh.getRange(2, 3, sh.getMaxRows() - 1, 1);
  est.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ESTADOS, true).setAllowInvalid(false).build());
  const color = { Nueva: '#D9F2FF', Contactado: '#FFF4CC', Cotizado: '#EDE3FF', Ganada: '#D7F5DD', Perdida: '#F1F1F1', Spam: '#FFE0E0' };
  sh.setConditionalFormatRules(ESTADOS.map((e) => SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(e).setBackground(color[e]).setRanges([est]).build()));
  if (!sh.getFilter()) sh.getRange(1, 1, sh.getMaxRows(), COLS.length).createFilter();

  // pestaña con los correos que aceptaron recibir promociones (se llena sola)
  let pr = ss.getSheetByName('Promociones');
  if (!pr) pr = ss.insertSheet('Promociones');
  const col = (name) => String.fromCharCode(64 + COLS.findIndex((c) => c[0] === name) + 1);
  // (setFormula usa la sintaxis en inglés: argumentos separados por comas, sin importar el idioma de la hoja)
  pr.getRange('A1').setFormula(`=QUERY(${HOJA}!A:${col('Consentimiento (hora)')}, "select ${col('Correo')}, ${col('Nombre')}, ${col('Empresa')}, ${col('Ciudad')}, ${col('Consentimiento (hora)')} where ${col('Acepta correos de ST')} = 'Sí' and ${col('Estado')} <> 'Spam'", 1)`);
  pr.getRange('A1:E1').setFontWeight('bold');
  pr.setFrozenRows(1);
  Logger.log('Listo. Hoja: ' + ss.getUrl());
  Logger.log('Ahora: Implementar → Nueva implementación → Aplicación web (Ejecutar como: Yo · Acceso: Cualquier usuario).');
  return ss.getUrl();
}

// ---------------------------------------------------------------- recibir
function doPost(e) {
  let d;
  try { d = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out({ ok: false, error: 'json' }); }
  // robots: campo trampa lleno o formulario mandado en menos de 3 segundos
  if (d.hp || (d.ms && d.ms < 3000)) return out({ ok: true, folio: d.folio || '' });
  const correo = String(d.correo || '').trim();
  if (!String(d.nombre || '').trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return out({ ok: false, error: 'faltan-datos' });
  if (JSON.stringify(d).length > 20000) return out({ ok: false, error: 'muy-largo' });
  const folio = /^ST-\d{6}-[A-Z0-9]{4}$/.test(d.folio || '') ? d.folio : 'ST-' + Utilities.formatDate(new Date(), 'America/Mexico_City', 'yyMMdd') + '-' + Utilities.getUuid().slice(0, 4).toUpperCase();

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const cache = CacheService.getScriptCache();
    if (cache.get('f:' + folio)) return out({ ok: true, folio, repetida: true });   // reintento del mismo envío
    // más de 5 solicitudes del mismo correo en 10 minutos: se guarda como «Spam»
    const nKey = 'c:' + correo.toLowerCase(); const n = +(cache.get(nKey) || 0) + 1; cache.put(nKey, String(n), 600);
    const sh = hoja();
    const row = COLS.map(([, k]) => {
      if (k === '_fecha') return new Date();
      if (k === '_estado') return n > 5 ? 'Spam' : 'Nueva';
      if (k === '_correos') return d.acepta_correos ? 'Sí' : 'No';
      if (k === '_aviso') return d.acepta_aviso ? 'Sí' : 'No';
      if (k === 'folio') return folio;
      return limpio(d[k]);
    });
    sh.appendRow(row);
    // una línea por solicitud (el mensaje completo trae saltos de línea): se lee completo al abrir la celda
    const r = sh.getLastRow();
    sh.getRange(r, 1, 1, COLS.length).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP).setVerticalAlignment('top');
    sh.setRowHeightsForced(r, 1, 24);
    cache.put('f:' + folio, '1', 21600);
    if (n <= 5) avisar(d, folio, sh.getParent().getUrl());
  } finally { lock.releaseLock(); }
  return out({ ok: true, folio });
}

function doGet() { return out({ ok: true, servicio: 'ST Doors · cotizaciones' }); }

// ---------------------------------------------------------------- prueba
function probar() {
  const r = doPost({ postData: { contents: JSON.stringify({
    folio: 'ST-' + Utilities.formatDate(new Date(), 'America/Mexico_City', 'yyMMdd') + '-TEST', nombre: 'Prueba de instalación', empresa: 'ST Doors',
    ciudad: 'Guadalajara', telefono: '', correo: AVISAR_A.split(',')[0], productos: '1 × Puerta abatible — 90 × 210 cm', partidas: 1,
    detalles: 'Fila de prueba: se puede borrar.', acepta_aviso: true, aviso_version: 'prueba', acepta_correos: false, ms: 9999,
  }) } });
  Logger.log(r.getContent());
}

// ---------------------------------------------------------------- utilidades
function hoja() {
  const id = PropertiesService.getScriptProperties().getProperty('HOJA_ID');
  if (!id) throw new Error('Falta ejecutar «instalar».');
  return SpreadsheetApp.openById(id).getSheetByName(HOJA);
}
// texto plano y sin fórmulas: una celda que empieza con = + - @ se guarda como texto
function limpio(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  const s = String(v).slice(0, 5000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function esc(s) { return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function avisar(d, folio, url) {
  const linea = (k, v) => (v ? `<tr><td style="padding:4px 12px 4px 0;color:#5b6b78">${k}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '');
  const origen = d.fuente ? `${d.fuente}${d.medio ? ' / ' + d.medio : ''}${d.campana ? ' · ' + d.campana : ''}${d.anuncio ? ' · ' + d.anuncio : ''}` : 'Directo o sin anuncio';
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#052F49">
    <p style="font-size:16px">Nueva solicitud de cotización <b>${esc(folio)}</b></p>
    <table>${linea('Nombre', d.nombre)}${linea('Empresa', d.empresa)}${linea('Ciudad', d.ciudad)}${linea('Teléfono / WhatsApp', d.telefono)}${linea('Correo', d.correo)}
    ${linea('Acepta correos de ST', d.acepta_correos ? 'Sí' : 'No')}${linea('Origen', origen)}</table>
    <p style="margin-top:16px"><b>Productos</b><br>${esc(d.productos || 'Consulta general').replace(/\n/g, '<br>')}</p>
    ${d.detalles ? `<p><b>Detalles</b><br>${esc(d.detalles).replace(/\n/g, '<br>')}</p>` : ''}
    <p><a href="${url}">Abrir la hoja de cotizaciones</a></p></div>`;
  MailApp.sendEmail({ to: AVISAR_A, replyTo: d.correo, subject: `Cotización ${folio} · ${d.nombre}${d.empresa ? ' (' + d.empresa + ')' : ''}`, htmlBody: html, name: 'Sitio ST Doors' });
}
