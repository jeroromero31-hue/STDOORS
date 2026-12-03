# Base de datos de cotizaciones (Fase 16)

**Plataforma:** Google Sheets, con un Apps Script publicado como app web que recibe el formulario de Cotizar.
Cada solicitud llega en tiempo real a la hoja «ST Doors · Cotizaciones» y manda un aviso a info@stdoors.mx.

## Por qué Google Sheets
- Es de ST y vive en su cuenta de Google (la misma de Google Ads y Analytics).
- Gratis, sin servidores, con app en el celular y avisos de cambios (Herramientas → Reglas de notificación).
- La pestaña «Promociones» junta sola los correos que aceptaron recibir correos de ST, lista para exportar a la
  herramienta de correo masivo (Mailchimp, Brevo, HubSpot…).
- Guarda el gclid y la campaña de cada solicitud: con la columna «Estado» en «Ganada» se pueden subir las ventas a
  Google Ads como conversiones sin conexión.

## Estado
Instalada el 2 de diciembre de 2026 en la cuenta de Google de ST (la misma de Google Ads): proyecto de Apps Script
«ST Doors · Cotizaciones del sitio», hoja «ST Doors · Cotizaciones», app web en la versión 2. La URL `/exec` ya está
en `src/data/leads.json` y el sitio publicado manda ahí cada solicitud (probado con el folio ST-261202-745N).
Para pruebas locales sin tocar la hoja real: `VITE_LEADS_ENDPOINT=off`.

## Instalación (una vez, ~5 minutos, en computadora, con la cuenta de Google de ST)
1. Abrir https://script.google.com → «Nuevo proyecto». Borrar lo que trae y pegar `scripts/leads-apps-script.gs`.
2. Arriba elegir la función `instalar` → «Ejecutar». Aceptar los permisos (hojas de cálculo y enviar correo).
   El registro muestra el enlace de la hoja.
3. «Implementar» → «Nueva implementación» → engrane → «Aplicación web».
   Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**. «Implementar» y copiar la URL `…/exec`.
4. Poner esa URL en `src/data/leads.json` → `"endpoint"`, construir y publicar el sitio.
5. Probar: ejecutar `probar` en el script (agrega una fila y manda el aviso) y mandar una solicitud desde el sitio.

Al cambiar el código del script: «Implementar» → «Gestionar implementaciones» → editar → «Nueva versión»
(la URL no cambia).

## Qué guarda cada fila
Fecha, folio (ST-AAMMDD-XXXX), estado (Nueva, Contactado, Cotizado, Ganada, Perdida, Spam), nombre, empresa, ciudad,
WhatsApp o teléfono, correo, productos con medidas, detalles, si acepta correos de ST, si aceptó el aviso, versión
del aviso, texto exacto que aceptó, hora del consentimiento, fuente, medio, campaña, anuncio, término, gclid, página
de entrada, página de envío, navegador y el mensaje completo.

## Protección
- Campo trampa invisible y envíos en menos de 3 segundos: se descartan (robots).
- Más de 5 solicitudes del mismo correo en 10 minutos: se guardan como «Spam» y sin aviso.
- El mismo folio no se guarda dos veces (reintentos).
- Lo que empiece con = + - @ se guarda como texto, no como fórmula.

## En el sitio
- `src/ui/leads.js` manda la solicitud; `src/data/leads.json` tiene la URL y la versión del aviso.
- Sin URL, Cotizar funciona como antes (abre el correo o WhatsApp con el texto listo).
- Prueba: `/home/claude/f16/flow16.py` (con un servidor que imita al script) y `/home/claude/f16/gs-test.js`
  (el script con los servicios de Google simulados).
