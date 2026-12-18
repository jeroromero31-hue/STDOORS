// Ventajas CDS en 3D (10 dic). Un escenario 3D fijo y capítulos que lo recorren al hacer scroll, igual que «Cómo
// funciona» en la página de la puerta. Cada capítulo es una escena hecha aquí mismo con geometría simple (sin modelos
// que descargar): capacidad (8 = 9), parrilla (250 contra 150 lb), triple sello, Hold Open a 90°, Key LED y garantías
// con el 1,000,000 de ciclos. El avance del scroll dentro de cada capítulo mueve su escena.
// Datos: documento «Ventajas y garantías» de CDS y la retro de ST. Se usa en /cds/ (completa) y en el Inicio (corta).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import '../styles/ventajas.css';
import { SY } from '../core/scrollPos.js';
import { certsHTML } from './cdsMarcas.js';

const C = { cyan: 0x16b9cb, ice: 0x7fd8ff, amber: 0xf9a21b, navy: 0x052f49, grey: 0x8aa3b3, black: 0x15181b, white: 0xf2f6f8 };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (k) => 1 - (1 - k) ** 3;
const span = (t, a, b) => clamp((t - a) / (b - a));
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => rmq.matches;   // 14 dic · una sola consulta: se pedía en cada cuadro
const fmt = (n) => Math.round(n).toLocaleString('es-MX');

// ---------- textos de los capítulos ----------
// En computadora van los textos completos de antes; en celular, la versión corta (m).
export const CHAPTERS = {
  // 16 dic · ST: primero el millón de ciclos, después la garantía de 5 años y después los certificados
  ciclos: { k: 'Durabilidad', h: '1,000,000 de ciclos de apertura', p: 'Abre y cierra todo el día en la tienda: CDS la especifica para 1,000,000 de ciclos de apertura.', stat: ['0', 'ciclos de apertura'], live: true,
    m: { h: '1,000,000 de ciclos', p: 'Abre y cierra todo el día en la tienda.' } },
  gar: { k: 'Garantía', h: '5 años en iluminación y bisagras', p: 'Iluminación Key LED y sistema de bisagras: 5 años de garantía. Condensación entre vidrios: 10 años.', stat: ['5 años', 'iluminación y bisagras'],
    m: { h: '5 años de garantía', p: 'Iluminación y bisagras. 10 años contra condensación.' } },
  cert: { k: 'Certificados', h: 'Puertas certificadas', p: 'cULus Listed para Estados Unidos y Canadá, NSF, UL Classified EPH (ANSI/NSF 2), NRC-CNRC y DOE Compliant.', certs: 'puertas',
    m: { p: 'cULus, NSF, UL EPH, NRC-CNRC y DOE.' } },
  cap: { k: 'Capacidad', h: '8 puertas CDS guardan lo que 9 de la competencia', p: 'Más espacio de almacenaje por puerta: por cada 8 puertas CDS, el competidor requiere 9 puertas para la misma área de almacenamiento útil.', stat: ['9 → 8', 'puertas para la misma área'],
    m: { h: '8 puertas que guardan lo de 9', p: 'El competidor requiere 9 puertas para la misma área de almacenamiento útil.' } },
  load: { k: 'Parrillas', h: 'Hasta 250 lb por parrilla', p: 'Parrillas con capacidad de carga de 200 a 250 lbs. Los del competidor de 100 a 150 lbs.', stat: ['0 lb', 'carga en cada parrilla'], live: true,
    m: { p: 'Parrillas con capacidad de carga de 200 a 250 lbs. Los del competidor de 100 a 150 lbs.' } },
  seal: { k: 'Empaque', h: 'Empaque triple sello con imán', p: 'Empaque con ancho mayor, que envuelve por el interior en el perímetro del marco y sella al frente con imán.', stat: ['x3', 'sello con imán'],
    m: { h: 'Empaque triple sello con imán', p: 'Empaque con ancho mayor, que envuelve por el interior en el perímetro del marco y sella al frente con imán.' } },
  hold: { k: 'Apertura a 90°', h: 'Hold Open exclusivo de CDS', p: 'Mantiene la puerta abierta a 90° sin brazo colgante y con un empujón leve regresa y sella. Garantía de 5 años; el sistema convencional, 1 año.', stat: ['5 años', 'contra 1 año del convencional'],
    m: { h: 'Abierta a 90°, sin brazo', p: 'Un empujón leve y regresa a sellar.' } },
  torque: { k: 'Kwik Torque', h: 'Velocidad de cierre ajustable', p: 'La velocidad de cierre de cada puerta se ajusta con 3 o 4 clics, abajo, en la bisagra.', stat: ['0 clics', 'de ajuste'], live: true,
    m: { h: 'El cierre, a tu velocidad', p: 'Se ajusta con 3 o 4 clics.' } },
  level: { k: 'Kwik Level', h: 'Puertas niveladas', p: 'Nivela una puerta con la de al lado. El ajuste va oculto en la parte alta de la puerta.', stat: ['Desnivelada', 'puerta contra la de al lado'], live: true,
    m: { p: 'Nivela una puerta con la de al lado. Oculto arriba.' } },
  mullion: { k: 'Mullion Design', h: 'Columnas tipo T entre puertas', p: 'Las columnas tipo T entre puertas ofrecen un marco con fuerza superior.', stat: ['T', 'unión de la columna con el riel'],
    m: { h: 'Columnas tipo T', p: 'Entre puerta y puerta: un marco resistente.' } },
  led: { k: 'Iluminación', h: 'Key LED, sin tubo de vidrio', p: 'Tubo interior esmerilado con protección de vinilo. Sin balastro, alimentación en un solo extremo, certificación UL/UR y NSF. Garantía de 5 años.', stat: ['0', 'tubos de vidrio que se rompan'],
    m: { h: 'Luz sin vidrio', p: 'Sin balastro. Un solo extremo. Vinilo.' } },
};
const dual = (d, m) => (m && m !== d ? `<span class="v3-d">${d}</span><span class="v3-m">${m}</span>` : d);

// ---------- materiales ----------
function mats() {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1, ...o });
  return {
    frame: std(C.black, { metalness: 0.65, roughness: 0.32 }),
    frameComp: std(0x6b7c88, { metalness: 0.5, roughness: 0.45 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfeef6, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.18, envMapIntensity: 1.4, clearcoat: 1, depthWrite: false }),
    cyan: std(C.cyan, { emissive: C.cyan, emissiveIntensity: 0.55, roughness: 0.3 }),
    amber: std(C.amber, { emissive: C.amber, emissiveIntensity: 0.5, roughness: 0.35 }),
    grey: std(C.grey, { roughness: 0.55 }),
    wire: std(0xdfe6ea, { metalness: 0.8, roughness: 0.25 }),
    wireComp: std(0xb9c4cb, { metalness: 0.6, roughness: 0.35 }),
    floor: new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
    white: std(C.white, { roughness: 0.6 }),
    box: [0xc8423b, 0xe2a33a, 0x3f8f4e, 0x2f6fa8, 0xd9d2c4, 0x7a4a2e].map((c) => std(c, { roughness: 0.55 })),
  };
}
// sombra suave en el piso: un degradado radial en un plano
function contactShadow(w, d, opacity = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, `rgba(0,10,20,${opacity})`); gr.addColorStop(1, 'rgba(0,10,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; return m;
}
// rejilla del piso: líneas finas que se pierden a lo lejos
function floorGrid() {
  const g = new THREE.GridHelper(14, 28, 0x1d5a7c, 0x123f5a); g.material.transparent = true; g.material.opacity = 0.35; g.position.y = 0; return g;
}

// una puerta CDS de frente: marco, hoja, vidrio, jaladera y productos opcionales
// 14 dic · el marco y la jaladera de cada puerta van en una sola pieza (antes 5 piezas): la escena de capacidad tiene
// 17 puertas y en el teléfono cada pieza es una llamada de dibujo más. La geometría se reutiliza entre puertas iguales.
const unitGeo = new Map();
function doorUnitGeo(w, h) {
  const key = `${w.toFixed(4)}|${h.toFixed(4)}`; let k = unitGeo.get(key); if (k) return k;
  const st = 0.045, at = (geo, x, y, z) => { geo = geo.index ? geo.toNonIndexed() : geo; geo.translate(x, y, z); return geo; };
  const frame = mergeGeometries([
    at(new THREE.BoxGeometry(st, h, 0.04), -w / 2 + st / 2, h / 2, 0), at(new THREE.BoxGeometry(st, h, 0.04), w / 2 - st / 2, h / 2, 0),
    at(new THREE.BoxGeometry(w, st, 0.04), 0, h - st / 2, 0), at(new THREE.BoxGeometry(w, st * 1.4, 0.04), 0, st * 0.7, 0),
    at(new RoundedBoxGeometry(0.018, 0.42, 0.03, 2, 0.006), w / 2 - st - 0.03, h * 0.52, 0.045),
  ]);
  const glass = new THREE.PlaneGeometry(w - 2 * st, h - 2.4 * st); glass.translate(0, h / 2 + 0.01, 0.012);
  k = { frame, glass }; unitGeo.set(key, k); return k;
}
function doorUnit(M, w = 0.66, h = 1.85, { comp = false, products = true } = {}) {
  const g = new THREE.Group(), fr = comp ? M.frameComp : M.frame;
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const ug = doorUnitGeo(w, h);
  g.add(new THREE.Mesh(ug.frame, fr), new THREE.Mesh(ug.glass, M.glass));
  if (products) {
    for (let r = 0; r < 5; r++) {
      const y = 0.18 + r * 0.33;
      add(new THREE.BoxGeometry(w - 0.12, 0.012, 0.5), M.wire, 0, y, -0.28);
      const n = 6, bw = (w - 0.16) / n;
      for (let i = 0; i < n; i++) add(new THREE.BoxGeometry(bw * 0.82, 0.2, 0.38), M.box[(r + i + (comp ? 2 : 0)) % M.box.length], -w / 2 + 0.08 + bw * (i + 0.5), y + 0.106, -0.26);
    }
  }
  return g;
}

// ---------- escenas ----------
// Cada escena: { group, cam: [x,y,z], look: [x,y,z], update(t, time), hud: html }
function sceneCapacidad(M) {
  const group = new THREE.Group();
  const rowCds = new THREE.Group(), rowComp = new THREE.Group(), W = 0.62, WC = 0.62 * 8 / 9, D = 0.62;
  const vol = (color) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.3, depthWrite: false });
  const vCds = vol(C.cyan), vComp = vol(0x6f8798), vExtra = vol(C.amber);
  const cds = [], comp = [];
  // cada puerta con el volumen que guarda detrás: el de CDS es 9/8 más profundo, por eso 8 alcanzan a 9
  const unit = (w, comp, mat) => {
    const d = doorUnit(M, w, 1.6, { comp, products: false });
    const v = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, 1.42, 1), mat); v.position.set(0, 0.82, -0.04); v.scale.z = 0.001; d.add(v); d.userData.v = v; return d;
  };
  for (let i = 0; i < 8; i++) { const d = unit(W, false, vCds); d.position.x = (i - 3.5) * W; d.scale.setScalar(0.001); rowCds.add(d); cds.push(d); }
  for (let i = 0; i < 9; i++) { const d = unit(WC, true, i === 8 ? vExtra : vComp); d.position.x = (i - 4) * WC; d.scale.setScalar(0.001); rowComp.add(d); comp.push(d); }
  rowCds.position.z = 1.0; rowComp.position.z = -1.0;
  group.add(rowCds, rowComp, contactShadow(7, 5, 0.45));
  return {
    fit: [0, 0.6, 0.0, 3.0],
    group, cam: [-2.2, 4.4, 5.2], look: [0, 0.8, 0],
    labels: [{ t: 'CDS · 8 puertas', p: [0, 1.95, 1.0], c: 'cy' }, { t: 'Competidor · 9 puertas', p: [0, 1.95, -1.0], c: 'am' }, { t: '+1 puerta', p: [4 * WC, 2.0, -1.0], c: 'am', at: 0.75 }],
    hud: '<span class="v3c v3c--cy">Mismo almacenaje</span><span class="v3c v3c--am">Una puerta más</span>',
    update(t, time) {
      cds.forEach((d, i) => { const k = ease(span(t, 0.02 + i * 0.035, 0.2 + i * 0.035)); d.scale.set(1, Math.max(k, 0.001), 1); });
      comp.forEach((d, i) => { const k = ease(span(t, 0.05 + i * 0.035, 0.23 + i * 0.035)); d.scale.set(1, Math.max(k, 0.001), 1); });
      const f = ease(span(t, 0.42, 0.75));
      cds.forEach((d) => { const v = d.userData.v; v.scale.z = Math.max(f * D * 9 / 8, 0.001); v.position.z = -0.04 - v.scale.z / 2; });
      comp.forEach((d) => { const v = d.userData.v; v.scale.z = Math.max(f * D, 0.001); v.position.z = -0.04 - v.scale.z / 2; });
      vExtra.emissiveIntensity = 0.35 + span(t, 0.75, 0.85) * (0.4 + 0.3 * Math.sin(time * 4));
    },
  };
}

function sceneParrilla(M, hudLive) {
  const group = new THREE.Group(), L = 1.6, D = 0.5, SEG = 24;
  const shelf = (x, comp) => {
    const g = new THREE.Group(); g.position.x = x; group.add(g);
    // 14 dic · largueros y varillas como instancias: 2 llamadas de dibujo por parrilla en vez de 71
    const mat = comp ? M.wireComp : M.wire, rails = [], bars = [];
    for (const z of [-D / 2, D / 2]) for (let s = 0; s < SEG; s++) rails.push({ x: -L / 2 + (s + 0.5) * L / SEG, z });
    for (let i = 0; i <= 22; i++) bars.push({ x: -L / 2 + i * L / 22 });
    const railM = new THREE.InstancedMesh(new THREE.BoxGeometry(L / SEG + 0.002, 0.018, 0.018), mat, rails.length);
    const barM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, D, 6), mat, bars.length);
    railM.frustumCulled = barM.frustumCulled = false;
    const warm = new THREE.InstancedMesh(railM.geometry, M.amber, 1); warm.visible = false;   // deja compilado el ámbar con instancias
    g.add(railM, barM, warm);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.05), comp ? M.frameComp : M.frame); p.position.set(sx * (L / 2 + 0.03), -0.55, 0); g.add(p); }
    const boxes = [];
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.2, 0.36, 2, 0.015), M.box[i % M.box.length]); m.visible = false; g.add(m); boxes.push(m); }
    g.position.y = 1.1;
    return { g, rails, bars, railM, barM, boxes, mat };
  };
  const a = shelf(-1.05, false), b = shelf(1.05, true);
  group.add(contactShadow(5, 2.4, 0.4));
  const sagAt = (x, sag) => -sag * (1 - (2 * x / L) ** 2);
  const o3 = new THREE.Object3D();
  const apply = (s, sag) => {
    if (s.sag === sag) return; s.sag = sag;
    s.rails.forEach((r, i) => { o3.position.set(r.x, sagAt(r.x, sag), r.z); o3.rotation.set(0, 0, Math.atan(sag * 8 * r.x / (L * L))); o3.updateMatrix(); s.railM.setMatrixAt(i, o3.matrix); });
    s.bars.forEach((r, i) => { o3.position.set(r.x, sagAt(r.x, sag), 0); o3.rotation.set(Math.PI / 2, 0, 0); o3.updateMatrix(); s.barM.setMatrixAt(i, o3.matrix); });
    s.railM.instanceMatrix.needsUpdate = true; s.barM.instanceMatrix.needsUpdate = true;
  };
  const drop = (s, n, sag, t0) => s.boxes.forEach((m, i) => {
    const col = i % 5, lev = Math.floor(i / 5), x = -L / 2 + 0.16 + col * 0.32;
    const k = clamp((n - i) * 1.0); m.visible = k > 0;
    const fall = 1 - ease(clamp(n - i)); m.position.set(x, sagAt(x, sag) + 0.11 + lev * 0.205 + fall * 0.9, 0); m.rotation.z = fall * 0.4;
  });
  return {
    fit: [0, 1.0, 0, 2.05],
    group, cam: [0, 2.3, 3.9], look: [0, 1.0, 0],
    labels: [{ t: 'CDS', p: [-1.05, 1.75, 0], c: 'cy' }, { t: 'Competidor', p: [1.05, 1.75, 0], c: 'am' }],
    hud: '<span class="v3c v3c--cy">CDS · hasta 250 lb</span><span class="v3c v3c--am">Competidor · hasta 150 lb</span>',
    update(t) {
      const lb = Math.round(ease(span(t, 0.05, 0.85)) * 250), n = lb / 25;
      const sagA = lb * 0.00012, over = lb > 150, sagB = lb <= 150 ? lb * 0.0004 : 0.06 + (lb - 150) * 0.0016;
      apply(a, sagA); apply(b, sagB);
      drop(a, n, sagA); drop(b, n, sagB);
      b.railM.material = b.barM.material = over ? M.amber : b.mat;
      hudLive(`${lb} lb`);
    },
  };
}

function sceneSello(M) {
  const group = new THREE.Group(), H = 1.5;
  const side = (x, triple) => {
    const g = new THREE.Group(); g.position.x = x; group.add(g);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.08), M.frame); face.position.set(-0.2, H / 2, -0.06); g.add(face);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, H, 0.06), triple ? M.frame : M.frameComp); door.position.set(-0.2, H / 2, 0.2); g.add(door);
    const gk = triple ? [-0.1, 0.0, 0.1] : [0.0];
    gk.forEach((dx) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(triple ? 0.035 : 0.026, triple ? 0.035 : 0.026, H, 20), triple ? M.cyan : M.grey); m.position.set(0.12 + dx * 0.5, H / 2, 0.075); g.add(m); });
    if (triple) { const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, H, 0.03), M.grey); mag.position.set(0.12, H / 2, 0.125); g.add(mag); }
    // frío: puntos que salen de adentro (z negativo) hacia afuera
    const N = 260, pos = new Float32Array(N * 3), seed = Array.from({ length: N }, () => Math.random());
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: C.ice, size: 0.028, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(pts);
    return { g, geo, pos, seed, triple };
  };
  const A = side(-0.75, true), B = side(0.75, false);
  group.add(contactShadow(3.4, 2, 0.4));
  const flow = (s, time) => {
    for (let i = 0; i < s.seed.length; i++) {
      const sd = s.seed[i], k = (time * 0.35 + sd) % 1, leak = !s.triple && sd < 0.45;
      const zStop = 0.02, z0 = -0.75;
      let z = z0 + k * (leak ? 1.6 : (zStop - z0) * 1.05);
      if (!leak) z = Math.min(z, zStop - 0.02 * Math.sin(sd * 40));
      s.pos[i * 3] = 0.12 + (sd * 997 % 1 - 0.5) * 0.18 + (leak ? 0 : 0);
      s.pos[i * 3 + 1] = 0.08 + (sd * 431 % 1) * (H - 0.16);
      s.pos[i * 3 + 2] = z;
    }
    s.geo.attributes.position.needsUpdate = true;
  };
  return {
    fit: [0, 0.75, 0, 1.3],
    group, cam: [2.4, 1.7, 2.2], look: [0, 0.75, 0],
    labels: [{ t: 'CDS · triple sello', p: [-0.75, 1.65, 0.1], c: 'cy' }, { t: 'Un solo sello', p: [0.75, 1.65, 0.1], c: 'am' }, { t: 'Adentro, frío', p: [-0.75, 0.25, -0.7] }, { t: 'Se escapa', p: [0.75, 0.35, 0.75], c: 'am', at: 0.2 }],
    hud: '<span class="v3c v3c--cy">CDS · triple sello con imán</span><span class="v3c v3c--am">Competidor · un sello</span>',
    update(t, time) { flow(A, reduced() ? 0.5 : time); flow(B, reduced() ? 0.5 : time); group.rotation.y = -0.25 + t * 0.5; },
  };
}

function sceneHold(M) {
  const group = new THREE.Group(), W = 0.66, H = 1.85;
  const frame = new THREE.Group(); group.add(frame);
  const f = (geo, x, y, z) => { const m = new THREE.Mesh(geo, M.frame); m.position.set(x, y, z); frame.add(m); };
  f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), -W / 2 - 0.03, (H + 0.12) / 2, -0.03); f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), W / 2 + 0.03, (H + 0.12) / 2, -0.03);
  f(new THREE.BoxGeometry(W + 0.12, 0.08, 0.1), 0, H + 0.08, -0.03);
  const pivot = new THREE.Group(); pivot.position.set(-W / 2, 0, 0.02); group.add(pivot);
  const leaf = doorUnit(M, W, H, { products: false }); leaf.position.x = W / 2; pivot.add(leaf);
  // interior con producto, para que se vea qué se surte
  const inside = new THREE.Group(); group.add(inside);
  for (let r = 0; r < 5; r++) { const y = 0.2 + r * 0.34; const sh = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.012, 0.55), M.wire); sh.position.set(0, y, -0.34); inside.add(sh);
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.4), M.box[(r + i) % 6]); b.position.set(-W / 2 + 0.09 + i * 0.12, y + 0.106, -0.32); inside.add(b); } }
  // arco de 90° en el piso y el «clic» del Hold Open
  // 14 dic · el arco se arma una vez y se dibuja solo la parte que lleva (antes se rehacía su geometría en cada cuadro)
  const arc = new THREE.Mesh(new THREE.RingGeometry(W - 0.012, W, 48, 1, Math.PI / 2, Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  arc.rotation.x = -Math.PI / 2; arc.rotation.z = 0; arc.position.set(-W / 2, 0.01, 0.02); group.add(arc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 32), new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0, side: THREE.DoubleSide }));
  ring.position.set(-W / 2, H + 0.02, 0.05); group.add(ring);
  group.add(contactShadow(2.6, 2.6, 0.45));
  return {
    fit: [-0.12, 0.98, 0.1, 1.2],
    group, cam: [1.9, 1.7, 3.1], look: [-0.1, 0.95, 0],
    labels: [{ t: '90°, sin brazo colgante', p: [-0.33, 2.1, 0.66], c: 'cy', at: 0.5 }],
    hud: '<span class="v3c v3c--cy">Hold Open · garantía 5 años</span><span class="v3c v3c--am">Convencional · 1 año</span>',
    update(t, time) {
      const k = ease(span(t, 0.08, 0.55)); pivot.rotation.y = -k * Math.PI / 2;
      arc.geometry.setDrawRange(0, Math.round(k * 48) * 6);
      const c = span(t, 0.55, 0.75); ring.material.opacity = c > 0 && c < 1 ? 1 - c : 0; ring.scale.setScalar(1 + c * 3);
      // el empujón leve: al final regresa y sella
      const back = ease(span(t, 0.82, 1)); if (back > 0) pivot.rotation.y = -(1 - back) * Math.PI / 2;
    },
  };
}

function sceneLed(M) {
  const group = new THREE.Group(), Lt = 2.2;
  const tube = (y, layers) => {
    const g = new THREE.Group(); g.position.y = y; group.add(g);
    const parts = layers.map((l, i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(l.r, l.r, Lt - i * 0.06, 40, 1, l.open), l.mat); m.rotation.z = Math.PI / 2; g.add(m); return m;
    });
    // tira de LED: una fila de chips encendidos
    const chips = new THREE.Group();
    for (let i = 0; i < 28; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.008, 0.02), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 })); c.position.set(-Lt / 2 + 0.1 + i * (Lt - 0.2) / 27, -0.03, 0); chips.add(c); }
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(Lt - 0.12, 0.006, 0.05), M.white); pcb.position.y = -0.038; chips.add(pcb);
    g.add(chips);
    return { g, parts };
  };
  const vinyl = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const frosted = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.9, emissive: 0xe8f4ff, emissiveIntensity: 0.45, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
  const glass = new THREE.MeshPhysicalMaterial({ color: C.ice, roughness: 0.02, metalness: 0.1, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const key = tube(1.45, [{ r: 0.085, mat: vinyl, open: true }, { r: 0.07, mat: frosted, open: true }]);
  const t8 = tube(0.55, [{ r: 0.085, mat: vinyl, open: true }, { r: 0.075, mat: glass, open: true }, { r: 0.062, mat: frosted, open: true }]);
  t8.parts.forEach((p) => { p.material = p.material === frosted ? frosted.clone() : p.material; });
  t8.parts[2].material.emissiveIntensity = 0.2;
  group.add(contactShadow(3.4, 1.6, 0.3));
  return {
    fit: [0, 1.0, 0, 1.95],
    group, cam: [0.4, 1.3, 3.2], look: [0, 1.0, 0],
    labels: [{ t: 'Key LED', p: [-1.2, 1.45, 0], c: 'cy' }, { t: 'T8 LED con tubo de vidrio', p: [-1.2, 0.55, 0], c: 'am' }],
    hud: '<span class="v3c v3c--cy">Key LED · vinilo + tubo esmerilado</span><span class="v3c v3c--am">T8 LED · con tubo de vidrio</span>',
    update(t, time) {
      const k = ease(span(t, 0.15, 0.7));
      // vista desplegada: cada capa se separa a lo largo del tubo para ver de qué está hecha
      key.parts.forEach((p, i) => { p.position.x = (i - 0.5) * 0.55 * k; });
      t8.parts.forEach((p, i) => { p.position.x = (i - 1) * 0.45 * k; });
      group.rotation.y = -0.35 + t * 0.6 + (reduced() ? 0 : Math.sin(time * 0.4) * 0.04);
    },
  };
}

// 16 dic · el millón de ciclos, solo: la puerta abre y cierra mientras corre el contador
function sceneCiclos(M, hudLive) {
  const group = new THREE.Group(), W = 0.66, H = 1.85;
  const f = (geo, x, y, z) => { const m = new THREE.Mesh(geo, M.frame); m.position.set(x, y, z); group.add(m); };
  f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), -W / 2 - 0.03, (H + 0.12) / 2, -0.03); f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), W / 2 + 0.03, (H + 0.12) / 2, -0.03);
  f(new THREE.BoxGeometry(W + 0.12, 0.08, 0.1), 0, H + 0.08, -0.03);
  const pivot = new THREE.Group(); pivot.position.set(-W / 2, 0, 0.02); group.add(pivot);
  const leaf = doorUnit(M, W, H, { products: false }); leaf.position.x = W / 2; pivot.add(leaf);
  for (let r = 0; r < 5; r++) { const y = 0.2 + r * 0.34; const sh = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.012, 0.55), M.wire); sh.position.set(0, y, -0.34); group.add(sh);
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.4), M.box[(r + i) % 6]); b.position.set(-W / 2 + 0.09 + i * 0.12, y + 0.106, -0.32); group.add(b); } }
  group.add(contactShadow(2.6, 2.6, 0.45));
  return {
    fit: [-0.12, 0.98, 0.1, 1.2],
    group, cam: [1.5, 1.6, 3.3], look: [-0.05, 0.95, 0],
    labels: [{ t: '1,000,000 de ciclos', p: [0, H + 0.32, 0.05], c: 'cy', at: 0.3 }],
    hud: '<span class="v3c v3c--cy">1,000,000 de ciclos de apertura</span>',
    update(t, time) {
      pivot.rotation.y = reduced() ? -0.6 : -(0.5 - 0.5 * Math.cos(time * 2.4)) * 1.25;
      hudLive(fmt(ease(span(t, 0.05, 0.8)) * 1e6));
    },
  };
}

// 5 años en iluminación y bisagras (y 10 contra condensación): una columna por garantía
function sceneGarantias(M) {
  const group = new THREE.Group();
  // 18 dic · ST: iluminación y sistema de bisagras (5 años) y condensación (10)
  const rows = [5, 5, 10], bars = [], X = (i) => (i - 1) * 0.7;
  rows.forEach((y, i) => {
    const mat = i === 2 ? M.cyan.clone() : M.cyan; if (i === 2) { mat.color.setHex(C.ice); mat.emissive.setHex(C.ice); }
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.34, 1, 0.34, 3, 0.04), mat); m.position.set(X(i), 0, 0); m.scale.y = 0.001; group.add(m); bars.push({ m, y });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.42), M.frame); base.position.set(X(i), 0.01, 0); group.add(base);
  });
  group.add(contactShadow(4, 3, 0.4));
  return {
    fit: [0, 0.8, 0, 1.6],
    group, cam: [0.2, 1.5, 3.6], look: [0, 0.75, 0],
    labels: [['Iluminación', 5], ['Bisagras', 5], ['Condensación', 10]].map(([t, y], i) => ({ t: `${t} · ${y} años`, p: [X(i), y * 0.16 + 0.12, 0.2], c: i === 2 ? 'ice' : '', at: 0.4 + i * 0.08, small: true })),
    hud: '<span class="v3c v3c--cy">5 años · iluminación y sistema de bisagras</span><span class="v3c v3c--ice">10 años · condensación entre vidrios</span>',
    update(t) {
      bars.forEach(({ m, y }, i) => { const k = ease(span(t, 0.08 + i * 0.07, 0.5 + i * 0.07)); const h = y * 0.16 * k; m.scale.y = Math.max(h, 0.001); m.position.y = h / 2; });
    },
  };
}

// certificados: el juego de tres puertas, de frente; los logotipos van en el texto
function sceneCert(M) {
  const group = new THREE.Group(), W = 0.66, doors = [];
  for (let i = 0; i < 3; i++) { const d = doorUnit(M, W, 1.85, { products: false }); d.position.x = (i - 1) * W; group.add(d); doors.push(d); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 3 + 0.08, 0.1, 0.1), M.frame); top.position.set(0, 1.9, -0.02); group.add(top);
  group.add(contactShadow(3.4, 2.4, 0.45));
  return {
    fit: [0, 0.95, 0, 1.35],
    group, cam: [0, 1.2, 3.6], look: [0, 0.95, 0],
    labels: [],
    hud: '',
    update(t, time) {
      doors.forEach((d, i) => { const k = ease(span(t, 0.05 + i * 0.08, 0.4 + i * 0.08)); d.scale.set(1, Math.max(k, 0.001), 1); });
      group.rotation.y = reduced() ? -0.25 : -0.25 + Math.sin(time * 0.4) * 0.12;
    },
  };
}

// Kwik Torque: la puerta se suelta y regresa sola; cada clic del ajuste (abajo, en la bisagra) la hace cerrar más rápido
function sceneTorque(M, hudLive) {
  const group = new THREE.Group(), W = 0.66, H = 1.85;
  const f = (geo, x, y, z) => { const m = new THREE.Mesh(geo, M.frame); m.position.set(x, y, z); group.add(m); };
  f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), -W / 2 - 0.03, (H + 0.12) / 2, -0.03); f(new THREE.BoxGeometry(0.06, H + 0.12, 0.1), W / 2 + 0.03, (H + 0.12) / 2, -0.03);
  f(new THREE.BoxGeometry(W + 0.12, 0.08, 0.1), 0, H + 0.08, -0.03); f(new THREE.BoxGeometry(W + 0.12, 0.05, 0.1), 0, 0.025, -0.03);
  const pivot = new THREE.Group(); pivot.position.set(-W / 2, 0.05, 0.02); group.add(pivot);
  const leaf = doorUnit(M, W, H - 0.05, { products: false }); leaf.position.x = W / 2; pivot.add(leaf);
  // el ajuste: un disco con cuatro muescas en la bisagra de abajo
  const dial = new THREE.Group(); dial.position.set(-W / 2, 0.03, 0.09); dial.scale.setScalar(1.6); group.add(dial);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 40), new THREE.MeshStandardMaterial({ color: 0x8d877c, metalness: 0.85, roughness: 0.4 })); dial.add(disc);
  const ticks = [];
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.03), M.grey); const a = i / 4 * Math.PI * 2; t.position.set(Math.cos(a) * 0.075, 0, Math.sin(a) * 0.075); t.rotation.y = -a; dial.add(t); ticks.push(t); }
  const arcMat = new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const arc = new THREE.Mesh(new THREE.RingGeometry(W - 0.01, W, 48, 1, Math.PI / 2, Math.PI / 3), arcMat); arc.rotation.x = -Math.PI / 2; arc.position.set(-W / 2, 0.012, 0.02); group.add(arc);
  group.add(contactShadow(2.6, 2.6, 0.45));
  let phase = 0, last = 0;
  return {
    fit: [-0.1, 0.95, 0.15, 1.25], group, cam: [1.5, 1.4, 3.2], look: [-0.1, 0.9, 0],
    hud: '<span class="v3c v3c--cy">Ajuste de 3 o 4 clics</span><span class="v3c">Abajo, en la bisagra</span>',
    labels: [{ t: 'Ajuste Kwik Torque', p: [-W / 2, 0.2, 0.12], c: 'cy', at: 0.15 }],
    update(t, time) {
      const clicks = Math.min(4, Math.floor(span(t, 0.1, 0.62) * 4.999));
      hudLive(`${clicks} ${clicks === 1 ? 'clic' : 'clics'}`);
      ticks.forEach((m, i) => { m.material = i < clicks ? M.cyan : M.grey; });
      dial.rotation.y = -clicks * Math.PI / 2 * 0.25;
      // ciclo: abre a 60°, se suelta y cierra; más clics, cierre más rápido
      const dt = Math.min(0.05, time - last); last = time; const speed = 0.35 + clicks * 0.28;
      phase = reduced() ? 0.3 : (phase + dt * speed) % 1.6;
      const k = phase < 0.25 ? ease(phase / 0.25) : phase < 1.25 ? 1 - ease((phase - 0.25) / 1) : 0;
      pivot.rotation.y = -k * Math.PI / 3;
      arcMat.opacity = 0.25 + 0.6 * k;
    },
  };
}

// Kwik Level: la puerta de la derecha viene caída de su esquina; al ajustar arriba queda pareja con la de al lado
function sceneLevel(M, hudLive) {
  const group = new THREE.Group(), W = 0.62, H = 1.85;
  const a = doorUnit(M, W, H, { products: false }); a.position.x = -W / 2 - 0.012; group.add(a);
  const hinge = new THREE.Group(); hinge.position.set(0.012, H, 0); group.add(hinge);     // gira desde su esquina de arriba
  const b = doorUnit(M, W, H, { products: false }); b.position.set(W / 2, -H, 0); hinge.add(b);
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 0.2, 0.08, 0.1), M.frame); top.position.set(0, H + 0.06, -0.03); group.add(top);
  // la ranura entre las dos: ámbar cuando no es pareja, cian cuando sí
  const gapMat = new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.9 });
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.006, H, 0.01), gapMat); gap.position.set(0, H / 2, 0.03); group.add(gap);
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), new THREE.MeshStandardMaterial({ color: 0xc9cfd3, metalness: 1, roughness: 0.25 }));
  key.position.set(0.05, H + 0.13, 0.03); group.add(key);
  group.add(contactShadow(2.8, 1.6, 0.4));
  return {
    fit: [0, 0.95, 0, 1.2], group, cam: [0.9, 1.6, 3.2], look: [0, 1.0, 0],
    hud: '<span class="v3c v3c--am">Desnivelada</span><span class="v3c v3c--cy">Nivelada con Kwik Level</span>',
    labels: [{ t: 'Ajuste arriba, oculto', p: [0.05, H + 0.24, 0.03], c: 'cy', at: 0.15 }],
    update(t) {
      const k = ease(span(t, 0.18, 0.62)), tilt = 0.028 * (1 - k);
      hinge.rotation.z = -tilt;
      key.rotation.y = k * Math.PI * 4; key.visible = t > 0.1 && t < 0.75;
      hudLive(k > 0.98 ? 'Pareja' : 'Desnivelada');
      gapMat.color.setHex(k > 0.98 ? C.cyan : C.amber);
    },
  };
}

// Mullion Design: la columna entre puertas tiene sección en T. Vista alta para que
// se lea el perfil, entre los cantos de las dos puertas que recibe.
// 18 dic · como la ficha de CDS («"T" Mullion Design»): la columna sube desde el riel horizontal de abajo y juntos forman
// la T invertida (antes se mostraba la sección de la columna con la T al derecho). Columna de tubo oscuro con su canal
// al frente; riel de aluminio con escalón al frente. Proporción ilustrativa.
function sceneMullion(M) {
  const group = new THREE.Group(), H = 0.95, L = 1.3, RH = 0.02;
  // riel horizontal: sección en z-y (fondo y escalón frontal), extruido a lo largo
  const rs = new THREE.Shape();
  rs.moveTo(-0.07, 0); rs.lineTo(0.07, 0); rs.lineTo(0.07, 0.04); rs.lineTo(0.05, 0.04); rs.lineTo(0.05, RH); rs.lineTo(-0.07, RH); rs.closePath();
  const rg = new THREE.ExtrudeGeometry(rs, { depth: L, bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.translate(-L / 2, 0, 0);
  const rail = new THREE.Mesh(rg, M.wire); group.add(rail);
  // columna: tubo rectangular que sube desde el riel, con su canal claro al frente
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.075, H, 0.09), M.frame); post.position.set(0, RH + H / 2, -0.015); group.add(post);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.014, H - 0.01, 0.006), M.wire); ch.position.set(-0.016, RH + H / 2, 0.032); group.add(ch);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.003, 0.09), M.cyan); cap.position.set(0, RH + H + 0.0015, -0.015); group.add(cap);   // corte del tramo
  // las dos puertas que llegan a la columna, sobre el riel
  // como en la ficha: solo los perfiles, sin puertas que tapen la unión; un vidrio tenue a cada lado da la referencia
  const gm = new THREE.MeshBasicMaterial({ color: C.ice, transparent: true, opacity: 0.08, depthWrite: false });
  [-1, 1].forEach((sd) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(0.5, H * 0.7), gm); g.position.set(sd * 0.3, RH + 0.06 + H * 0.35, -0.03); group.add(g); });
  // el aro del detalle, como en la ficha, alrededor de la unión
  const ringMat = new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.247, 64), ringMat); ring.position.set(0, 0.2, 0.09); group.add(ring);
  group.add(contactShadow(1.6, 1.0, 0.4));
  return {
    fit: [0, 0.42, 0, 0.62], group, cam: [0.95, 0.85, 1.25], look: [0, 0.34, 0],
    hud: '<span class="v3c v3c--cy">Columna tipo T entre puertas</span>',
    labels: [{ t: 'Unión en T', p: [0, 0.5, 0.1], c: 'cy', at: 0.35 }],
    update(t) {
      const k = ease(span(t, 0.12, 0.7));
      group.rotation.y = -0.35 + k * 0.6;
      const d = ease(span(t, 0.2, 0.5)); ring.scale.setScalar(Math.max(0.001, d)); ring.visible = d > 0.01; ringMat.opacity = 0.45 * d;
    },
  };
}

const BUILD = { cap: sceneCapacidad, load: sceneParrilla, seal: sceneSello, hold: sceneHold, torque: sceneTorque, level: sceneLevel, mullion: sceneMullion, led: sceneLed, gar: sceneGarantias, ciclos: sceneCiclos, cert: sceneCert };

// ---------- montaje ----------
// host: elemento donde va la sección. opts: { ids, title, lead, eyebrow, link, top }
export function mountVentajas3D(host, opts = {}) {
  const ids = opts.ids || Object.keys(CHAPTERS);
  host.classList.add('v3');
  const head = (m) => `
    <header class="v3__head v3__head--${m ? 'm' : 'd'}"${m ? ' aria-hidden="true"' : ''}>
      <p class="v3__eyebrow">${opts.eyebrow || 'Ventajas CDS'}</p>
      <h2${m ? '' : ` id="${host.id || 'v3'}Title"`}>${opts.title || 'Ventajas que se ven en la tienda'}</h2>
      ${opts.lead ? `<p class="t-lead">${opts.lead}</p>` : ''}
    </header>`;
  host.innerHTML = `${head(true)}
    <div class="v3__in">
      <div class="v3__stage" aria-hidden="true">
        <canvas></canvas>
        <div class="v3__labels"></div>
        <div class="v3__hud"></div>
        <ol class="v3__dots">${ids.map(() => '<li></li>').join('')}</ol>
      </div>
      <div class="v3__col">${head(false)}
        ${ids.map((id, i) => { const c = CHAPTERS[id]; return `
        <section class="v3__ch" data-s="${id}"><div class="v3__txt">
          <p class="v3__k"><span>${String(i + 1).padStart(2, '0')}</span>${c.k}</p>
          <h3>${dual(c.h, c.m && c.m.h)}</h3>
          <p class="v3__p">${dual(c.p, c.m && c.m.p)}</p>
          ${c.certs ? `<div class="v3__certs">${certsHTML(c.certs)}</div>` : `<p class="v3__stat"><b data-live="${id}">${c.stat[0]}</b><span>${c.stat[1]}</span></p>`}
        </div></section>`; }).join('')}
        <footer class="v3__foot">
          ${opts.link ? `<a class="btn" href="${opts.link}">${opts.linkText || 'Ver todas las ventajas'}</a>` : ''}
          <p class="t-small v3__src">Cifras y garantías según la documentación de CDS (Ventajas y garantías). Escenas ilustrativas.</p>
        </footer>
      </div>
    </div>`;
  if (opts.top) host.style.setProperty('--v3-top', opts.top);
  const canvas = host.querySelector('canvas'), stage = host.querySelector('.v3__stage'), hud = host.querySelector('.v3__hud'), labelsEl = host.querySelector('.v3__labels');
  let tags = [];
  const chs = [...host.querySelectorAll('.v3__ch')], dots = [...host.querySelectorAll('.v3__dots li')];
  if (document.querySelector('.door')) host.classList.add('v3--door');
  // 14 dic · los textos se arman ya; el 3D (contexto WebGL, luz de ambiente, escenas) se prepara cuando la sección se
  // acerca y en un momento libre. Antes todo se armaba de golpe junto con el tubo LED y el teléfono se congelaba al llegar.
  const ric = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1200 }) : (f) => setTimeout(f, 60);
  const boot = new IntersectionObserver(([e]) => { if (e.isIntersecting) { boot.disconnect(); ric(init); } }, { rootMargin: '1100px 0px' });
  boot.observe(host);
  function init() {
  // sin WebGL: se quedan los textos con sus cifras
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { host.classList.add('v3--flat'); return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xcfefff, 0x052f49, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x16b9cb, 1.2); rim.position.set(-4, 3, -3); scene.add(rim);
  scene.add(floorGrid());
  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
  const M = mats();
  const live = (id) => (txt) => { const el = host.querySelector(`[data-live="${id}"]`); if (el && el.textContent !== txt) el.textContent = txt; };
  const scenes = {};
  // 14 dic · en teléfono, sin capa de barniz (clearcoat): es un segundo cálculo de brillo por pixel y casi no se nota en pantalla chica
  const lite = matchMedia('(pointer: coarse)').matches;
  const lighten = (g) => { if (lite) g.traverse((o) => { const ms = o.material ? [].concat(o.material) : []; for (const m of ms) if (m.isMeshPhysicalMaterial && m.clearcoat) { m.clearcoat = 0; m.needsUpdate = true; } }); };
  const get = (id) => scenes[id] || (scenes[id] = (() => { const s = BUILD[id](M, live(id)); s.group.visible = false; lighten(s.group); scene.add(s.group); return s; })());

  let cur = null, curT = 0, camFrom = null, camK = 1, inView = false, raf = 0, dirty = true;
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), lookNow = new THREE.Vector3();
  // encuadre: la cámara mira al centro de la escena desde su dirección y se aleja lo justo para que quepa entera
  const aim = (sc) => {
    const [cx, cy, cz, r] = sc.fit, dir = new THREE.Vector3(...sc.cam).sub(new THREE.Vector3(...sc.look)).normalize();
    const v = THREE.MathUtils.degToRad(camera.fov), h = 2 * Math.atan(Math.tan(v / 2) * camera.aspect);
    const dist = r / Math.sin(Math.min(v, h) / 2) * (camera.aspect < 0.9 ? 1.04 : 0.92);   // en celular, completa con margen
    camLook.set(cx, cy, cz); camPos.copy(camLook).addScaledVector(dir, dist);
  };
  const show = (id) => {
    if (cur === id) return;
    const prev = cur && scenes[cur]; const next = get(id);
    if (prev) prev.group.visible = false;
    next.group.visible = true; next.enter = 0;
    camFrom = { p: camera.position.clone(), l: lookNow.clone() }; camK = cur ? 0 : 1;
    aim(next);
    if (!cur) { camera.position.copy(camPos); lookNow.copy(camLook); }
    cur = id;
    hud.innerHTML = next.hud || ''; hud.classList.remove('is-in'); void hud.offsetWidth; hud.classList.add('is-in');
    labelsEl.innerHTML = ''; tags = (next.labels || []).map((l) => { const el = document.createElement('span'); el.className = `v3l${l.c ? ` v3l--${l.c}` : ''}${l.small ? ' v3l--sm' : ''}`; el.textContent = l.t; labelsEl.append(el); return { el, l, v: new THREE.Vector3() }; });
    dots.forEach((d, i) => d.classList.toggle('is-on', ids[i] === id));
    chs.forEach((c) => c.classList.toggle('is-on', c.dataset.s === id));
  };
  // 14 dic · el lienzo solo se redimensiona si de verdad cambió: en el celular la barra del navegador cambia el alto de la
  // ventana al desplazar y cada setSize vuelve a crear el búfer de dibujo (en Android, tirones al bajar por la página)
  let lastSize = '', stW = 1, stH = 1;
  const size = () => {
    const r = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.25 : 1.5);
    const k = `${Math.round(r.width)}x${Math.round(r.height)}@${dpr}`; if (k === lastSize || !r.width) return; lastSize = k; stW = r.width; stH = r.height;
    renderer.setDrawingBufferSize(r.width, r.height, dpr); camera.aspect = r.width / Math.max(r.height, 1);   // un solo cambio de lienzo
    // en pantallas angostas se aleja un poco para que quepa la escena
    camera.fov = camera.aspect < 0.9 ? 40 : 30; camera.updateProjectionMatrix(); dirty = true;
    if (cur && scenes[cur]) aim(scenes[cur]);
  };
  // capítulo activo y avance dentro de él, según dónde va el scroll
  // 14 dic · posiciones guardadas: se miden al cambiar el tamaño, no en cada cuadro de scroll (cada medición obligaba
  // a recalcular el diseño de toda la página mientras el 3D dibujaba)
  const inEl = host.querySelector('.v3__in'); let geo = null;
  const regeo = () => {
    const y = window.scrollY, ri = inEl.getBoundingClientRect();
    geo = { ch: chs.map((c) => { const r = c.getBoundingClientRect(); return [r.top + y, r.height]; }), inTop: ri.top + y, inBot: ri.bottom + y,
      stTop: parseFloat(getComputedStyle(stage).top) || 0, stH: stage.offsetHeight };
  };
  let regeoT = 0;
  const reGeo = () => { if (!regeoT) regeoT = requestAnimationFrame(() => { regeoT = 0; regeo(); if (inView) measure(); }); };
  const measure = () => {
    if (!geo) regeo();
    const y = SY();
    // línea de lectura: a media pantalla en computadora; en celular, donde se fija el texto (bajo el escenario)
    const narrow = innerWidth <= 900, mid = narrow ? Math.min(Math.max(geo.stTop, geo.inTop - y) + geo.stH, geo.inBot - y) + 24 : innerHeight * 0.55;
    let best = 0, t = 0;
    geo.ch.forEach(([top, h], i) => { if (top - y <= mid) { best = i; t = clamp((mid - (top - y)) / Math.max(h, 1)); } });
    if (geo.ch[best][0] - y > mid) t = 0;
    show(chs[best].dataset.s); curT = reduced() ? 1 : narrow ? clamp(t / 0.62) : t; dirty = true;   // en celular la escena termina antes y se sostiene
  };
  const clock = new THREE.Clock();
  // 14 dic · ritmo de dibujo: mientras la escena se acomoda (al desplazar, al cambiar de capítulo) se dibuja a 60 cuadros
  // por segundo en computadora y a 30 en teléfono; ya acomodada, solo siguen sus animaciones lentas: 30 en computadora y
  // 12 en teléfono. Antes eran 60 siempre, y con el 3D de la puerta en la misma página el teléfono se trababa.
  const coarse = matchMedia('(pointer: coarse)').matches; let lastT = 0, busy = true;
  const frame = (now) => {
    raf = inView ? requestAnimationFrame(frame) : 0;
    const gap = busy ? (coarse ? 31 : 0) : (coarse ? 82 : 31);
    if (gap && now - lastT < gap) return; lastT = now;
    const time = clock.getElapsedTime(), s = scenes[cur]; if (!s) return;
    busy = dirty || camK < 1 || (s.enter || 0) < 1 || s.view === undefined || Math.abs(curT - s.view) > 0.002 || camera.position.distanceToSquared(camPos) > 1e-4; dirty = false;
    s.view = s.view === undefined ? curT : s.view + (curT - s.view) * 0.14;   // el avance se suaviza
    if (camK < 1) { camK = Math.min(1, camK + 0.035); const k = ease(camK); camera.position.lerpVectors(camFrom.p, camPos, k); lookNow.lerpVectors(camFrom.l, camLook, k); }
    else { camera.position.lerp(camPos, 0.05); lookNow.lerp(camLook, 0.05); }
    s.enter = Math.min(1, (s.enter || 0) + 0.05); const e = ease(s.enter); s.group.scale.setScalar(0.92 + 0.08 * e); s.group.position.y = (1 - e) * -0.15;
    // vaivén leve de cámara: la escena respira
    const sway = reduced() || coarse ? 0 : Math.sin(time * 0.3) * 0.06;
    camera.position.x += sway * 0.02; camera.lookAt(lookNow);
    s.update(s.view, time);
    renderer.render(scene, camera);
    // etiquetas: cada una sigue su punto de la escena
    const w = stW, h = stH;                                  // medidas guardadas en size(): leerlas aquí forzaba un cálculo de diseño
    for (const tg of tags) {
      tg.v.set(...tg.l.p); s.group.localToWorld(tg.v); tg.v.project(camera);
      const on = s.view >= (tg.l.at || 0) && s.enter > 0.6 && tg.v.z < 1;
      const lw = tg.w || (tg.w = tg.el.offsetWidth), lh = tg.h || (tg.h = tg.el.offsetHeight), pad = 8;
      const x = clamp((tg.v.x + 1) / 2 * w, pad + lw / 2, w - pad - lw / 2), y = clamp((1 - tg.v.y) / 2 * h, lh + pad, h - pad);
      tg.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      tg.el.classList.toggle('is-on', on);
    }
  };
  const start = () => { if (!raf && inView) { clock.getDelta(); raf = requestAnimationFrame(frame); } };
  function setView(v) { inView = v; if (v) { size(); measure(); start(); } }
  // 14 dic · el observador se guarda en el elemento: sin referencia, el teléfono podía desecharlo y el 3D no arrancaba
  const io = new IntersectionObserver(([e]) => setView(e.isIntersecting), { rootMargin: '100px 0px' });
  io.observe(host); host.__v3 = { io, boot };
  let measuring = 0;
  // además del observador, la visibilidad se confirma con las medidas guardadas: si el scroll salta de golpe (un enlace,
  // un deslizón largo) el aviso del observador puede llegar tarde y el 3D se quedaba en blanco
  const near = () => { if (!geo) return null; const y = SY(); return geo.inTop - y < innerHeight + 100 && geo.inBot - y > -100; };
  addEventListener('scroll', () => {
    if (measuring) return;
    measuring = requestAnimationFrame(() => { measuring = 0; const n = near(); if (n !== null && n !== inView) setView(n); else if (inView) measure(); });
  }, { passive: true });
  addEventListener('resize', () => { reGeo(); if (inView) size(); });
  new ResizeObserver(() => size()).observe(stage);
  new ResizeObserver(reGeo).observe(document.documentElement);
  size(); show(ids[0]); regeo();
  // las demás escenas se arman y se compilan sus sombreadores en ratos libres, una por vez: al llegar a cada capítulo ya
  // no hay pausa (antes se armaba la escena y se compilaba en el momento de cambiar, en pleno scroll)
  const pre = ids.slice();
  const prep = () => {
    const id = pre.shift(); if (!id) return; const s = get(id);
    try { renderer.compile(s.group, camera, scene); if (id === ids[0] && !inView) renderer.render(scene, camera); } catch { /* se compila al dibujar */ }
    ric(prep);
  };
  ric(prep);
  }
}

// ---------- Key LED que se enciende e ilumina las ventajas ----------
// Como en la puerta real (fotos de ST): el tubo Key LED va parado, pegado al perfil del marco por dentro y sujeto con
// grapas de aluminio al poste de las parrillas. Queda fijo a un lado mientras bajas; al llegar parpadea y prende, su luz
// se derrama hacia la derecha y cada ventaja se enciende cuando pasa frente a él.
// 16 dic · ST: primero el millón de ciclos, después la garantía de 5 años y después los certificados (con sus logotipos)
export const LED_ITEMS = [
  ['1,000,000', 'Ciclos de apertura', 'Abre y cierra todo el día en la tienda.', '', 'Abre y cierra todo el día.'],
  ['5 años', 'Garantía en iluminación y bisagras', 'Iluminación Key LED y sistema de bisagras. Condensación entre vidrios: 10 años.', 'Garantía', 'Iluminación y bisagras. 10 contra condensación.'],
  ['Certificados', 'Puertas CDS', { certs: 'puertas' }, '', ''],
  ['8 = 9', 'Más almacenaje por puerta', 'Por cada 8 puertas CDS, el competidor requiere 9 puertas para la misma área de almacenamiento útil.', 'Más almacenaje', 'Por cada 8 puertas CDS, el competidor requiere 9 puertas para la misma área de almacenamiento útil.'],
  ['250 lb', 'Por parrilla', 'Parrillas con capacidad de carga de 200 a 250 lbs. Los del competidor de 100 a 150 lbs.', '', ''],
  ['x3', 'Empaque triple sello con imán', 'Empaque con ancho mayor, que envuelve por el interior en el perímetro del marco y sella al frente con imán.', '', ''],
  ['90°', 'Hold Open', 'Se queda abierta sin brazo colgante. Garantía de 5 años contra 1 del convencional.', '', 'Abierta sin brazo. 5 años de garantía.'],
  ['Key LED', 'Sin balastro', 'Alimentación en un solo extremo, protección de vinilo, sin tubo de vidrio. 5 años.', '', 'Un solo extremo. Protección de vinilo.'],
];
export function mountLedReveal(host, { title = 'Prende la luz', lead = 'La misma lámpara Key LED que va en el marco de cada puerta CDS.', top = '121px' } = {}) {
  host.classList.add('ledr');
  host.style.setProperty('--ledr-top', top);
  // 18 dic · si la página ya trae su encabezado (Reach In abre con el título aquí), se conserva tal cual
  const head0 = host.querySelector('[data-led-head]'); if (head0) head0.remove();
  host.innerHTML = `
    <div class="ledr__rail">
      <div class="ledr__sticky">
        <canvas aria-hidden="true"></canvas>
        <div class="ledr__spill" aria-hidden="true"></div>
        <button type="button" class="ledr__sw" aria-pressed="false">Encender</button>
      </div>
    </div>
    <div class="ledr__main">
      ${head0 ? '<div data-head-slot></div>' : `<div class="ledr__head"><p class="v3__eyebrow">Ventajas CDS</p><h2>${title}</h2><p class="t-lead">${lead}</p></div>`}
      <ol class="ledr__list">${LED_ITEMS.map(([b, k, t, km, tm], i) => `<li><span class="ledr__i">${String(i + 1).padStart(2, '0')}</span><b${b.length > 6 ? ' class="is-long"' : ''}>${b}</b><strong>${dual(k, km)}</strong>${t.certs ? `<div class="ledr__certs">${certsHTML(t.certs)}</div>` : `<p>${dual(t, tm)}</p>`}</li>`).join('')}</ol>
    </div>`;
  if (head0) host.querySelector('[data-head-slot]').replaceWith(head0);
  const canvas = host.querySelector('canvas'), sw = host.querySelector('.ledr__sw'), items = [...host.querySelectorAll('.ledr__list > li')];
  // cada ventaja se enciende al pasar frente al tubo (y se queda encendida)
  const lit = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && host.classList.contains('is-on')) e.target.classList.add('is-lit'); }), { rootMargin: '-35% 0px -35% 0px' });
  items.forEach((li) => lit.observe(li));
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { host.classList.add('is-on'); items.forEach((li) => li.classList.add('is-lit')); sw.hidden = true; return; }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  scene.add(new THREE.HemisphereLight(0xcfefff, 0x052f49, 0.45));
  const dl = new THREE.DirectionalLight(0xffffff, 1.1); dl.position.set(3, 2, 4); scene.add(dl);
  const camera = new THREE.PerspectiveCamera(28, 0.4, 0.1, 40);
  const H = 3.4, g = new THREE.Group(); scene.add(g);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...o });
  const black = std(0x15181b, { metalness: 0.6, roughness: 0.32 }), edge = std(0x2b3136, { metalness: 0.7, roughness: 0.25 });
  const galv = std(0x8d969c, { metalness: 0.85, roughness: 0.38 }), alu = std(0xc9cfd3, { metalness: 1, roughness: 0.22 });
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
  // perfil del marco (con sus canales) y poste de las parrillas
  box(0.12, H, 0.1, black, -0.2, 0, -0.02); box(0.012, H, 0.004, edge, -0.17, 0, 0.032); box(0.012, H, 0.004, edge, -0.225, 0, 0.032); box(0.03, H, 0.03, black, -0.12, 0, 0.0);
  box(0.075, H, 0.075, galv, 0.2, 0, -0.04);
  // el tubo: esmerilado con vinilo, chips LED y tapas; pines solo arriba (un solo extremo)
  const frosted = std(0xeef3f6, { roughness: 0.85, emissive: 0xf4fbff, emissiveIntensity: 0, transparent: true, opacity: 0.94 });
  const vinyl = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.14, clearcoat: 1, depthWrite: false });
  const L = H - 0.5, tube = new THREE.Group(); tube.position.set(0.02, 0, 0.05); g.add(tube);
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, L, 40), frosted); tube.add(t1);
  const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, L + 0.02, 40), vinyl); tube.add(t2);
  const chipMat = new THREE.MeshStandardMaterial({ color: 0xfff7e8, emissive: 0xffffff, emissiveIntensity: 0 });
  const chips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.04, 0.008), chipMat, 44), mtx = new THREE.Matrix4();
  for (let i = 0; i < 44; i++) { mtx.makeTranslation(0, -L / 2 + 0.08 + i * (L - 0.16) / 43, 0.03); chips.setMatrixAt(i, mtx); } tube.add(chips);
  for (const sy of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.12, 32), std(0xf2f4f5, { roughness: 0.5 })); cap.position.y = sy * (L / 2 + 0.05); tube.add(cap); }
  for (const z of [-0.02, 0.02]) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 10), alu); pin.position.set(0, L / 2 + 0.15, z); tube.add(pin); }
  // grapas de aluminio que lo sujetan al poste (arriba y abajo)
  for (const y of [L / 2 - 0.25, -L / 2 + 0.25]) { box(0.3, 0.09, 0.012, alu, 0.08, y, 0.115); box(0.012, 0.09, 0.09, alu, 0.23, y, 0.07); }
  g.rotation.y = -0.42; g.rotation.x = 0.03;
  let lastSize = '';
  const size = () => {
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    const k = `${Math.round(r.width)}x${Math.round(r.height)}`; if (k === lastSize) return; lastSize = k;   // solo si cambió de verdad
    renderer.setDrawingBufferSize(r.width, r.height, Math.min(devicePixelRatio || 1, 1.5));
    camera.aspect = r.width / r.height; const v = THREE.MathUtils.degToRad(camera.fov);
    const d = Math.max((H / 2 + 0.15) / Math.tan(v / 2), 0.55 / Math.tan(Math.atan(Math.tan(v / 2) * camera.aspect)));
    camera.position.set(0.25, 0.05, d); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); draw();
  };
  let power = 0, goal = 0, t0 = 0, raf = 0;
  const flicker = (ms) => (ms < 90 ? 0.6 : ms < 170 ? 0.05 : ms < 260 ? 0.85 : ms < 330 ? 0.2 : 1);
  const draw = () => { frosted.emissiveIntensity = power * 1.3; chipMat.emissiveIntensity = power * 3.2; host.style.setProperty('--p', power.toFixed(3)); renderer.render(scene, camera); };
  // solo se dibuja mientras cambia la luz: encendido el tubo, el dibujo se queda quieto
  const loop = (now) => {
    const target = goal ? (reduced() ? 1 : flicker(now - t0)) : 0;
    power += (target - power) * (goal ? 0.5 : 0.2);
    draw();
    raf = Math.abs(target - power) > 0.002 || (goal && now - t0 < 400) ? requestAnimationFrame(loop) : 0;
    if (!raf) { power = target; draw(); }
  };
  const set = (on) => {
    goal = on ? 1 : 0; t0 = performance.now(); host.classList.toggle('is-on', on);
    sw.setAttribute('aria-pressed', String(on)); sw.textContent = on ? 'Apagar' : 'Encender';
    if (!on) items.forEach((li) => li.classList.remove('is-lit'));
    else items.forEach((li) => { const r = li.getBoundingClientRect(); if (r.top < innerHeight * 0.65 && r.bottom > innerHeight * 0.35) li.classList.add('is-lit'); });
    if (!raf) raf = requestAnimationFrame(loop);
  };
  sw.onclick = () => set(!goal); canvas.onclick = () => set(!goal);
  // prende al llegar al título o a cualquier ventaja (si se entra a media sección, también)
  const on = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !host.dataset.done) { host.dataset.done = 1; on.disconnect(); size(); setTimeout(() => set(true), reduced() ? 0 : 300); } }, { rootMargin: '-30% 0px -30% 0px' });
  [host.querySelector('.ledr__head'), ...items].forEach((el) => on.observe(el));
  new ResizeObserver(size).observe(canvas);
}
