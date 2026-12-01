// Fase 15 · aviso de privacidad: razón social, domicilio y correo salen de src/data/contacto.json
import { mountSite, contacto } from '../ui/site.js';

mountSite('privacidad');
const $$ = (s) => document.querySelectorAll(s);
const pending = (t) => `<span class="badge badge--warn">${t} por confirmar</span>`;
if (contacto.razon_social) $$('[data-razon]').forEach((e) => { e.textContent = contacto.razon_social; });
$$('[data-domicilio]').forEach((e) => { if (contacto.domicilio) e.textContent = contacto.domicilio; else e.innerHTML = pending('domicilio'); });
$$('[data-correo]').forEach((e) => { e.textContent = contacto.correo; e.href = `mailto:${contacto.correo}`; });
