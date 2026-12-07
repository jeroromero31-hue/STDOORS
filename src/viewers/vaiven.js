// Puerta vaivén de doble hoja. Migración del modelo aprobado (01_MODELOS_ORIGINALES/VAIVEN_V13_MODELO_BASE.html):
//   · Geometría: los mismos vértices y normales, malla por malla (src/models/vaiven.bin).
//   · Giro: cada hoja sobre el mismo eje del original, hasta la misma apertura y hacia los dos lados.
//   · Acabados: negro, inoxidable y blanco sanitario, con las MISMAS instancias de material que la abatible.
// Lo que cambia frente al original está en docs/DIFERENCIAS_CON_ORIGINALES.md.
import * as THREE from 'three';
import manifest from '../models/vaiven.json';
import binUrl from '../models/vaiven.bin?url';
import binzUrl from '../models/vaiven.binz?url';
import { loadModel } from '../core/modelLoad.js';
import logoUrl from '../models/logo-hoja.png';
import { createRig, VAIVEN, axisLocal, widenFrame, splitPieces } from './vaiven.rig.js';
import { Hinge, hingeMotion } from '../core/hinge.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBackdrop } from '../core/backdrop.js';
import { rbox } from '../core/stage.js';
import { frameBox, orbitView } from '../core/cameraRig.js';
import { materialFromOriginal, updateFromOriginal } from '../materials/fromOriginal.js';
import { finishUV } from '../materials/FinishRegistry.js';

// acabado del registro compartido ↔ acabado del modelo original (este último retoca marco, placa inferior y vidrio)
const PRESET = { blackMetal: 'black', stainless: 'steel', hygienicWhite: 'light' };
const MAX = THREE.MathUtils.radToDeg(VAIVEN.openAngle);          // 63.03°: la apertura del original
const AJAR = 28;                                                 // "ver por dentro": hojas entreabiertas, con caras y cantos a la vista

// Tono de las piezas que no son acabado, medido contra el original desde sus mismas cámaras
// (docs/DIFERENCIAS_CON_ORIGINALES.md). gain aclara u oscurece; rough multiplica la rugosidad de tabla.
// El frente del marco es una placa plana que mira a la cámara: con la rugosidad de tabla reflejaba las luces del
// estudio como un espejo y, de frente, se perdía contra el muro blanco. Más rugoso se lee satinado y estable.
const TUNE = { 'frame-light': { gain: 0.68, rough: 2.4 }, kickplate: { gain: 1.12 }, rubber: { gain: 2.6 }, gasket: { gain: 1.5 }, screw: { gain: 0.85 } };
// El original retoca un poco el frente del marco con cada acabado de hoja. Aquí queda igual en los tres:
// el retoque del inoxidable (más metal, más pulido) volvía a dejarlo casi blanco contra el muro.
const FIXED = new Set(['frame-light', 'kickplate']);

// Mallas del original que no se dibujan (Fase 3C-2, docs/DIFERENCIAS_CON_ORIGINALES.md):
// static/gasket son tres tiras negras pegadas al marco SOLO por el frente. Tapaban el perfil de aluminio de cada hoja
// del lado de la bisagra y arriba (por detrás sí se veía), se metían 7 mm en ese perfil y se quedaban en el aire al
// abrir la hoja. El empaque real va en la hoja (left/gasket, right/gasket) y ese sí se conserva.
// Fase 18 (3.ª vuelta): tampoco la placa inferior (left/right kickplate) ni los asientos de tornillo de la bisagra
// original (screw-seat, flotaban a 87 mm de la cara): como en la foto de la instalación, abajo va el bumper.
const OMIT = new Set(['static/gasket', 'left/kickplate', 'right/kickplate', 'left/screw-seat', 'right/screw-seat']);

// Cajas de encuadre (m): marco con las hojas cerradas, entreabiertas y abiertas hacia el frente
const W = 1.2495 + VAIVEN.frame.shift + 0.01, H = 2.5205 + VAIVEN.frame.lift + 0.01;
const BOX = { closed: [-W, 0, -0.10, W, H, 0.10], ajar: [-W, 0, -0.10, W, H, 0.62], open: [-W, 0, -0.10, W, H, 1.16] };
// Fase 14C · una hoja: el poste derecho (cara interior en x = 1.176 m) se recorre hasta 1 mm del canto libre de la hoja
// izquierda (su empaque llega a x = −0.001 m): 1.175 m. Las cajas de encuadre se angostan lo mismo.
const ONE_SHIFT = 1.175;
const box1 = (b) => [b[0], b[1], b[2], b[3] - ONE_SHIFT, b[4], b[5]];
// Fase 18 (3.ª vuelta) · bisagras de cada hoja: alto de cada una (la de abajo, a la altura de la foto de la instalación),
// canto libre de su placa en la hoja y eje (al centro del grueso de la hoja, entre el canto y el poste)
const HINGE = { y: [[0.225, 0.385], [2.090, 2.250]], xf: 0.088, ax: -VAIVEN.axis.toJamb, cut: 0.024, fl: -0.019, r: 0.012 };   // + contorno de su placa
// contorno de la placa de la bisagra en la hoja (5.ª vuelta, como en la foto de ST): recta del lado de los nudillos; hacia
// el canto libre se angosta `fl` arriba y abajo (fl < 0) con esquinas redondas, y el canto libre va en curva hacia dentro
function plateShape(xa, xb, ya, yb, cut, fl, r) {
  const yc = (ya + yb) / 2, sh = new THREE.Shape();
  sh.moveTo(xa, ya); sh.quadraticCurveTo((xa + xb) / 2, ya - fl * 0.35, xb - r, ya - fl); sh.quadraticCurveTo(xb, ya - fl, xb, ya - fl + r);
  sh.quadraticCurveTo(xb - cut * 1.15, yc, xb, yb + fl - r);
  sh.quadraticCurveTo(xb, yb + fl, xb - r, yb + fl); sh.quadraticCurveTo((xa + xb) / 2, yb + fl * 0.35, xa, yb); sh.closePath(); return sh;
}

// opts.onProgress(0…1): avance de la descarga del modelo (la usa la entrada del Inicio)
// opts.response: una descarga del modelo ya iniciada (el Inicio la empieza junto con el JavaScript, no después)
// opts.hojas: 1 o 2 (Fase 14C). Con una hoja se queda la izquierda y el poste derecho se recorre hasta su canto libre.
export function createVaiven(stage, reg, { onProgress, response, hojas: hojas0 = 2 } = {}) {
  const { root, slots } = createRig();
  // el marco queda dentro del vano del muro; detrás, el interior azul marino. Un muro para dos hojas y otro para una.
  const R0 = 1.24 + VAIVEN.frame.shift, TOP = 2.51 + VAIVEN.frame.lift;
  const backdrop2 = createBackdrop(stage, { opening: { left: -R0, right: R0, top: TOP }, halfWidth: 12, height: 6, floorDepth: 14, interiorDepth: 1.6 });
  const backdrop1 = createBackdrop(stage, { opening: { left: -R0, right: R0 - ONE_SHIFT, top: TOP }, halfWidth: 12, height: 6, floorDepth: 14, interiorDepth: 1.6 });
  root.add(backdrop2.group, backdrop1.group);
  const backdrop = { setInside: (on) => { backdrop1.setInside(on); backdrop2.setInside(on); } };

  // ---------- materiales ----------
  // La cara de la hoja usa el registro compartido. Todo lo demás sale de la tabla del original, con su misma clase
  // de superficie. La placa inferior (lámina de pateo) es acero cepillado en todos los acabados (indicación de ST, Fase 10H).
  const presets = manifest.acabados_originales.presets, materials = {};
  const surface = (name) => (name === 'kickplate' ? 'cepillado' : manifest.materiales[name].superficie);   // Fase 10H: la placa de pateo es lámina en todos los acabados (ST)
  const def = (name, d, finish) => { const t = TUNE[name] || {}; return { color: d.color, metal: d.metal, rough: Math.min(1, d.rough * (t.rough ?? 1)), superficie: surface(name, finish), gain: t.gain }; };
  let finish = Object.keys(PRESET).find((k) => PRESET[k] === manifest.acabados_originales.inicial) || 'blackMetal';
  for (const [name, d] of Object.entries(manifest.materiales)) {
    // una cara y, a igual profundidad, gana la malla que se dibuja primero: como el original
    if (d.superficie !== 'acabado') materials[name] = materialFromOriginal(`vaiven/${name}`, def(name, d, finish), { depthFunc: THREE.LessDepth });
  }
  const panels = [], meshes = [];

  function applyFinish(name) {
    if (!reg.finishFor('vaiven').includes(name)) throw new Error(`Acabado no disponible en vaivén: ${name}`);
    finish = name;
    panels.forEach((m) => { m.material = reg.get(name); });
    for (const [k, v] of Object.entries(presets[PRESET[name]])) if (materials[k] && !FIXED.has(k)) updateFromOriginal(materials[k], def(k, v, name));
  }

  // ---------- hojas: giran sobre el eje del original, hacia el frente (+) o hacia atrás (−) ----------
  const hinges = [new Hinge(slots.left, { dir: 1, min: -MAX, max: MAX, mode: 'free', axis: axisLocal(1) }), new Hinge(slots.right, { dir: -1, min: -MAX, max: MAX, mode: 'free', axis: axisLocal(-1) })];

  // Lo de cada bisagra que va del lado del poste. `back`: los eslabones con el perno (7.ª vuelta); se quedan en el marco
  // cuando la hoja abre hacia atrás (gira sobre el perno) y la acompañan cuando abre hacia el frente (gira sobre el eje de
  // la base). `front` queda para las piezas del original que se separan por cara. Cerrada, todo está en reposo.
  const knuckles = {};
  for (const [grp, h] of [['left', hinges[0]], ['right', hinges[1]]]) {
    const g = { front: new THREE.Group(), back: new THREE.Group() };
    for (const k of ['front', 'back']) { g[k].name = `Nudillos-${grp}-${k}`; g[k].position.copy(slots[grp].position); slots.static.add(g[k]); }
    knuckles[grp] = g;
    h.onChange(() => {
      const sd = h.side();
      for (const [k, kside] of [['front', 1], ['back', -1]]) {
        const follow = sd !== 0 && sd !== kside;
        g[k].position.copy(follow ? h.pivot.position : h.base); g[k].rotation.y = follow ? h.pivot.rotation.y : 0;
      }
    });
  }
  // Fase 18 · base de la bisagra en el poste: fija al marco
  const jambPlates = {};
  for (const grp of ['left', 'right']) { const g = new THREE.Group(); g.name = `PlacaPoste-${grp}`; g.position.copy(slots[grp].position); slots.static.add(g); jambPlates[grp] = g; }
  const isHardware = (mat) => /^hinge|^screw/.test(mat);
  const hingeOf = { left: hinges[0], right: hinges[1] };
  stage.onFrame.add((dt) => hinges.forEach((h) => h.update(dt)));

  // ---------- geometría ----------
  const ready = loadModel({ z: binzUrl, raw: binUrl, bytes: manifest.formato.bytes, onProgress, response }).then((buf) => {
    for (const [i, grupo, material, nv, ni, po, no, io] of manifest.mallas) {
      if (OMIT.has(`${grupo}/${material}`)) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, po, nv * 3), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf, no, nv * 3), 3));
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, io, ni), 1));
      if (grupo === 'static' && (material === 'frame' || material === 'frame-light')) { widenFrame(geo, material === 'frame-light'); geo.userData.x0 = geo.attributes.position.array.slice(); }
      const panel = manifest.materiales[material].superficie === 'acabado';
      if (panel) finishUV(geo);                                 // los acabados compartidos llevan textura: necesitan UV
      const add = (g, parent, name, hinge) => {
        const mesh = new THREE.Mesh(g, panel ? reg.get(finish) : materials[material]);
        mesh.name = name; mesh.renderOrder = i; mesh.castShadow = true; mesh.receiveShadow = true;
        if (panel) panels.push(mesh);
        if (hinge) mesh.userData.hinge = hinge;                 // se puede tomar para girar su hoja
        parent.add(mesh); meshes.push(mesh);
      };
      if (hingeOf[grupo] && isHardware(material)) {
        // herraje: lo que queda del lado del poste (nudillos, tapas, perno) pasa a la mitad fija de su cara
        // Fase 18: los tornillos del original sobre la placa de la hoja se quitan ('fuera'): la placa nueva trae los suyos
        // (3.ª vuelta: también los de la placa inferior, que ya no va)
        const enPlaca = (c) => material === 'screw' && ((dir * c.x < 0.17 && Math.abs(c.z) > 0.05 && ((c.y > 0.36 && c.y < 0.56) || (c.y > 2.07 && c.y < 2.27))) || (c.y < 0.42 && Math.abs(c.z) > 0.044));
        const dir = hingeOf[grupo].dir, parts = splitPieces(geo, (c) => (dir * c.x < 0 ? (c.z > 0 ? 'front' : 'back') : enPlaca(c) ? 'fuera' : 'leaf'));
        if (parts.leaf) add(parts.leaf, slots[grupo], `${grupo}/${material}/${i}`, hingeOf[grupo]);
        for (const k of ['front', 'back']) if (parts[k]) add(parts[k], knuckles[grupo][k], `${grupo}/${material}/${i}/fija-${k}`, null);
      } else add(geo, slots[grupo], `${grupo}/${material}/${i}`, hingeOf[grupo]);
    }
    applyFinish(finish);
    applyHojas();
  });

  // ---------- logo en las cuatro caras de las hojas (mismo PNG, tamaño y posición que el original) ----------
  new THREE.TextureLoader().load(logoUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const hw = 0.078, hh = (hw * 237) / 574;
    for (const [grp, cx] of [['left', 0.89], ['right', -0.89]]) for (const face of [1, -1]) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw, 2 * hh), mat);
      q.position.set(cx, 2.283, face * 0.0223); q.rotation.y = face === 1 ? 0 : Math.PI; q.renderOrder = 1000; slots[grp].add(q);
    }
    applyHojas();                                                 // el logo de la hoja derecha también se esconde con una hoja
  });

  stage.scene.add(root);
  // lo que se puede tomar (las hojas) y lo que lo tapa (marco, muro y piso): manda lo primero que toque el puntero
  const blockers = []; [backdrop1.group, backdrop2.group].forEach((g) => g.traverse((o) => { if (o.isMesh) blockers.push(o); }));
  const extraPick = [];                                     // piezas propias que también mueven la hoja (bumper)
  const pickables = () => [...meshes, ...extraPick, ...blockers];
  const motion = hingeMotion(stage, hinges, pickables);
  // Las dos hojas no se mueven a la vez cerca del cierre: sus empaques de canto se cruzarían hasta 6.7 mm hacia los 6°
  // (docs/DIFERENCIAS_CON_ORIGINALES.md). Al abrir, la segunda arranca cuando la primera pasa de 12°; al cerrar, la
  // primera espera a que la segunda esté cerrada.
  const STAGGER = 12; let wait = null;
  stage.onFrame.add(() => { if (wait && wait.ready()) { const w = wait; wait = null; w.go(); } });
  const pair = ([a0, a1]) => {
    const [h0, h1] = hinges; wait = null;
    if (hojas === 1) {                                         // una hoja: si el paso pide los dos lados, va al frente y luego atrás
      motion.to(h1, 0);
      if (a0 && a1 && Math.sign(a0) !== Math.sign(a1)) { motion.to(h0, a1); wait = { ready: () => Math.abs(h0.angle - a1) < 3 || matchMedia('(prefers-reduced-motion: reduce)').matches, go: () => motion.to(h0, a0) }; }
      else motion.to(h0, a0);
      return;
    }
    const same = (x, y) => x !== 0 && y !== 0 && Math.sign(x) === Math.sign(y);
    if (same(a0, a1) && Math.abs(h0.angle) < STAGGER && Math.abs(h1.angle) < STAGGER) {           // abrir juntas
      motion.to(h0, a0); wait = { ready: () => Math.abs(h0.angle) >= STAGGER || matchMedia('(prefers-reduced-motion: reduce)').matches, go: () => motion.to(h1, a1) };
    } else if (a0 === 0 && a1 === 0 && same(h0.angle, h1.angle)) {                               // cerrar juntas
      motion.to(h1, 0); wait = { ready: () => h1.angle === 0, go: () => motion.to(h0, 0) };
    } else { motion.to(h0, a0); motion.to(h1, a1); }
  };
  motion.setOpen = (on) => pair(on ? [MAX, MAX] : [0, 0]);
  motion.inside = (on) => pair(on ? [AJAR, AJAR] : [0, 0]);
  motion.step = (d) => { if (d.open === undefined) return; const a = String(d.open).split(',').map(Number); pair([a[0], a[1] ?? a[0]]); };

  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---------- Fase 10E/10G · bumper a la medida: 150, 500 o 1000 mm (piezas 06, 07 y 08 del catálogo) ----------
  // 5.ª vuelta (7 dic) · como en las fotos y videos que mandó ST de una vaivén instalada: el bumper es una banda negra
  // flexible. Del lado de la bisagra va plana sobre la hoja, con sus tornillos; de ahí se va separando de la hoja y, antes
  // del canto libre, da la vuelta en una gaza redonda (unos 10 cm de alto) y regresa hacia la hoja, donde su punta queda
  // sujeta con una placa negra atornillada. Una banda por cara. El de 150 mm va a media altura (como en las fotos); el de
  // 500 y el de 1000 van desde abajo y pasan la bisagra de abajo con su corte (piezas 07 y 08).
  // Se arma con piezas de medida 1 que solo se escalan y se mueven: al cambiar de medida no se rehace ninguna geometría.
  const BUMPERS = [{ id: '150', mm: 150, numero: '06', lo: 0.825 }, { id: '500', mm: 500, numero: '07', lo: 0.056 }, { id: '1000', mm: 1000, numero: '08', lo: 0.056 }];
  const centerOf = (b) => b.lo + b.mm / 2000;
  let bNow = BUMPERS[0], tw = null, bandHidden = false;
  const cur = { mm: 150, lo: BUMPERS[0].lo, center: centerOf(BUMPERS[0]) };   // lo dibujado ahora (a media transición también)
  const BX0 = 0.016, BZ = 0.034, BT = 0.004, Z0 = BZ + BT / 2;  // del canto de la bisagra; cara y grueso de la banda
  const XB = 0.125, XS = 0.20;                                   // fin del tramo plano (piezas aparte) y donde se despega
  const LOOP = { x: 1.072, r: 0.046, g: 0.010 };                 // gaza: centro, radio y holgura sobre la hoja
  const LC = { x: LOOP.x, z: Z0 + LOOP.g + LOOP.r };
  const EX = 0.885, EX2 = 0.835;                                 // donde la punta vuelve a la hoja y donde termina (bajo la placa)
  const BUMP_X1 = LC.x + LOOP.r + BT / 2, BUMP_Z1 = LC.z + LOOP.r + BT / 2;   // lo más lejos que llega: canto y frente
  // el corte: sigue el contorno de la placa de la bisagra de abajo con 3 mm de holgura, como se ve en la instalación
  const NOTCH_G = 0.003, NOTCH_X = HINGE.xf + NOTCH_G;
  const notchOf = (lo, hi) => { for (const [a, b] of HINGE.y) { const y0 = Math.max(lo, a - NOTCH_G), y1 = Math.min(hi, b + NOTCH_G); if (y1 > y0 + 0.001) return [y0, y1]; } return null; };
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.3, metalness: 0, side: THREE.DoubleSide });   // plástico con brillo: la luz marca la curva (estándar: más ligero en el teléfono)
  bumperMat.name = 'Bumper';
  const clampMat = new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.6, metalness: 0 }); clampMat.name = 'Placa del bumper';
  const unitBox = new THREE.BoxGeometry(1, 1, BT).translate(0.5, 0.5, BT / 2);           // de (0, 0, 0) a (1, 1, BT)
  const clampBox = new THREE.BoxGeometry(1, 1, 0.005).translate(0.5, 0.5, 0.0025);
  // trayectoria de la banda (vista desde arriba, x hacia el canto libre, z hacia fuera de la cara)
  const bez = (p0, p1, p2, p3, n, skip0 = true) => {
    const out = []; for (let i = skip0 ? 1 : 0; i <= n; i++) { const t = i / n, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
    return out;
  };
  const path = (() => {
    const top = [LC.x, LC.z + LOOP.r], bot = [LC.x, LC.z - LOOP.r], L1 = top[0] - XS, L2 = bot[0] - EX;
    const p = [[XB, Z0], [XS, Z0]];
    p.push(...bez([XS, Z0], [XS + 0.5 * L1, Z0], [top[0] - 0.28 * L1, top[1]], top, 40));                 // se despega
    for (let i = 1; i < 30; i++) { const f = Math.PI / 2 - (Math.PI * i) / 30; p.push([LC.x + LOOP.r * Math.cos(f), LC.z + LOOP.r * Math.sin(f)]); }   // gaza
    p.push(...bez(bot, [bot[0] - 0.45 * L2, bot[1]], [EX + 0.35 * L2, Z0], [EX, Z0], 18, false));           // regresa
    p.push([EX2, Z0]);
    return p;
  })();
  const outerZ = (x) => { let best = Z0; path.forEach(([px, pz]) => { if (Math.abs(px - x) < 0.02) best = Math.max(best, pz); }); return best; };
  // la banda como lámina de grueso BT y alto 1 a lo largo de la trayectoria, con normales suaves
  const unitBody = (() => {
    const M = path.length, pos = [], nor = [], idx = [];
    const nrm = path.map((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(M - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
      return [-tz / l, tx / l];
    });
    const strip = (side) => {
      const o = pos.length / 3;
      path.forEach(([x, z], i) => { const [nx, nz] = nrm[i], px = x + (side * nx * BT) / 2, pz = z + (side * nz * BT) / 2; pos.push(px, 0, pz, px, 1, pz); nor.push(side * nx, 0, side * nz, side * nx, 0, side * nz); });
      for (let i = 0; i < M - 1; i++) { const a = o + 2 * i, b = a + 2; if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    };
    strip(1); strip(-1);
    for (const y of [0, 1]) {
      const o = pos.length / 3, ny = y ? 1 : -1;
      path.forEach(([x, z], i) => { const [nx, nz] = nrm[i]; pos.push(x + (nx * BT) / 2, y, z + (nz * BT) / 2, x - (nx * BT) / 2, y, z - (nz * BT) / 2); nor.push(0, ny, 0, 0, ny, 0); });
      for (let i = 0; i < M - 1; i++) { const a = o + 2 * i, b = a + 2; if (y) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    return g;
  })();
  // el tramo junto al corte de la bisagra de abajo (pieza fija): rodea la placa siguiendo su contorno con 3 mm de holgura
  const NB = [HINGE.y[0][0] - NOTCH_G, HINGE.y[0][1] + NOTCH_G];
  const unitNotch = (() => {
    const pts = plateShape(BX0 - 0.03, HINGE.xf + NOTCH_G, NB[0], NB[1], HINGE.cut, HINGE.fl, HINGE.r).getPoints(24).map((p) => [p.x, p.y]);
    let i1 = pts.findIndex(([x]) => x >= BX0), i2 = i1; while (i2 + 1 < pts.length && pts[i2 + 1][0] >= BX0) i2++;
    const at = (a, b) => { const t = (BX0 - a[0]) / (b[0] - a[0]); return [BX0, a[1] + t * (b[1] - a[1])]; };
    const edge = [at(pts[i1 - 1], pts[i1]), ...pts.slice(i1, i2 + 1), at(pts[i2 + 1], pts[i2])];   // de abajo, por el canto libre, a arriba
    const sh = new THREE.Shape(); sh.moveTo(BX0, NB[0]); sh.lineTo(XB, NB[0]); sh.lineTo(XB, NB[1]); sh.lineTo(BX0, NB[1]);
    edge.reverse().forEach(([x, y]) => sh.lineTo(x, y)); sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: BT, bevelEnabled: false, curveSegments: 1 });
  })();
  // tornillo: cabeza hexagonal con su rondana, plateado, como en las fotos
  const boltGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.0078, 0.0078, 0.0012, 22).rotateX(Math.PI / 2).translate(0, 0, 0.0006),
    new THREE.CylinderGeometry(0.0058, 0.0058, 0.0038, 6).rotateX(Math.PI / 2).translate(0, 0, 0.0012 + 0.0019),
  ].map((g) => g.toNonIndexed()));
  const screwMat = new THREE.MeshStandardMaterial({ name: 'Tornillo del bumper', color: 0xaeb3b8, metalness: 1, roughness: 0.38 });
  const BOLTS = 10, BOLT_X = BX0 + 0.022, CLAMP = [EX2 - 0.006, EX + 0.026];
  const bumpers = [[slots.left, 1], [slots.right, -1]].map(([slot, sx]) => {
    const g = new THREE.Group(); g.name = 'Bumper'; g.scale.x = sx; slot.add(g);   // la hoja derecha, en espejo
    const mk = (geo, mat = bumperMat) => {
      const m = new THREE.Mesh(geo, mat); m.name = 'BumperPieza'; m.castShadow = true; m.receiveShadow = true;
      m.userData.hinge = hinges[sx > 0 ? 0 : 1]; extraPick.push(m); g.add(m); return m;   // se toma como la hoja
    };
    // cara del frente (fz = 1) y de atrás (fz = -1, en espejo)
    const faces = [1, -1].map((fz) => {
      const f = { fz, low: mk(unitBox), mid: mk(unitBox), high: mk(unitBox), cut: mk(unitNotch), body: mk(unitBody), clamp: mk(clampBox, clampMat) };
      for (const k of ['low', 'mid', 'high', 'cut']) f[k].position.z = fz > 0 ? BZ : -BZ - BT;
      f.body.scale.z = fz; f.clamp.position.z = fz > 0 ? BZ + BT : -BZ - BT - 0.005;
      const bolt = (z) => { const m = new THREE.Mesh(boltGeo, screwMat); m.scale.z = fz; m.position.z = z; g.add(m); return m; };
      f.hingeBolts = Array.from({ length: BOLTS }, () => bolt(fz * (BZ + BT)));
      f.clampBolts = Array.from({ length: BOLTS }, () => bolt(fz * (BZ + BT + 0.005)));
      return f;
    });
    return { faces };
  });
  // una pieza de medida 1 llevada al rectángulo [x0, x1] × [y0, y1]; si no tiene tamaño, no se dibuja
  const fit = (m, x0, x1, y0, y1) => {
    const on = x1 - x0 > 1e-4 && y1 - y0 > 1e-4; m.visible = on;
    m.position.x = x0; m.position.y = y0; m.scale.x = on ? x1 - x0 : 1e-5; m.scale.y = on ? y1 - y0 : 1e-5;
  };
  // alturas de una columna de tornillos: cerca de las orillas, junto al corte (arriba y abajo) y repartidos cada ≤ 16 cm
  const boltYs = (lo, hi, n, edge = 0.022) => {
    const ys = [lo + edge, hi - edge];
    if (n) { if (n[0] - 0.02 > lo + 0.05) ys.push(n[0] - 0.02); if (n[1] + 0.02 < hi - 0.05) ys.push(n[1] + 0.02); }
    ys.sort((a, b) => a - b);
    const out = [];
    ys.forEach((a, i) => {
      out.push(a); const b = ys[i + 1]; if (b === undefined || (n && a < n[0] && b > n[1])) return;
      const k = Math.floor((b - a) / 0.16); for (let j = 1; j <= k; j++) out.push(a + ((b - a) * j) / (k + 1));
    });
    return out;
  };
  const bumperAnchor = V(0.5, cur.center, outerZ(0.5) + 0.012);
  const placeBumper = (mm, lo) => {
    const h = mm / 1000, hi = lo + h, c = (lo + hi) / 2, n = notchOf(lo, hi);
    const whole = n && Math.abs(n[0] - NB[0]) < 1e-6 && Math.abs(n[1] - NB[1]) < 1e-6;
    const hy = h > 0.05 ? boltYs(lo, hi, n) : [], cy = h > 0.05 ? boltYs(lo, hi, null, 0.035) : [];
    bumpers.forEach(({ faces }) => faces.forEach((f) => {
      if (n) { fit(f.low, BX0, XB, lo, n[0]); fit(f.mid, NOTCH_X, XB, n[0], whole ? n[0] : n[1]); fit(f.high, BX0, XB, n[1], hi); }
      else { fit(f.low, BX0, XB, lo, hi); fit(f.mid, 0, 0, 0, 0); fit(f.high, 0, 0, 0, 0); }
      f.cut.visible = !!whole;
      f.body.position.y = lo; f.body.scale.y = h;
      fit(f.clamp, CLAMP[0], CLAMP[1], lo + 0.006, hi - 0.006);
      f.hingeBolts.forEach((m, k) => { m.visible = k < hy.length; if (m.visible) m.position.set(BOLT_X, hy[k], m.position.z); });
      f.clampBolts.forEach((m, k) => { m.visible = k < cy.length; if (m.visible) m.position.set((CLAMP[0] + CLAMP[1]) / 2, cy[k], m.position.z); });
    }));
    bumperAnchor.y = c; cur.mm = mm; cur.lo = lo; cur.center = c;
  };
  placeBumper(150, BUMPERS[0].lo);
  // la franja de hule del modelo (bumper original) se guarda dentro de la hoja; el hule de la ventanilla no se toca
  const hideBand = () => {
    const ms = meshes.filter((m) => /^(left|right)\/rubber(-edge)?\//.test(m.name)); if (!ms.length) return false;
    const edge = ms.find((m) => m.name.includes('rubber-edge')); edge.geometry.computeBoundingBox();
    const { min, max } = edge.geometry.boundingBox;
    // con sus tornillos (los de la franja, no los de la bisagra ni los de la placa inferior)
    const sc = meshes.filter((m) => /^(left|right)\/screw\//.test(m.name));
    [...ms, ...sc].forEach((m) => {
      const p = m.geometry.attributes.position.array, isScrew = sc.includes(m);
      for (let k = 0; k < p.length; k += 3) {
        if (p[k + 1] < min.y - (isScrew ? 0.012 : 0.004) || p[k + 1] > max.y + (isScrew ? 0.012 : 0.004)) continue;
        if (isScrew && Math.abs(p[k]) < 0.2) continue;
        p[k + 2] = 0;
      }
      m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
    });
    return true;
  };
  // ---------- Fase 18 · bisagra de doble acción de la vaivén, como en las fotos y videos de ST (7 dic, 8.ª vuelta) ----------
  // Cerrada, de frente, es una fila de dientes que se alternan entre la placa y el poste (fotos IMG_1025–1028):
  //   ceja de la hoja · eslabón del poste · diente de la hoja con su nudillo · eslabón de en medio (dos tornillos y un
  //   barreno) · diente con nudillo · eslabón de abajo (con su pasador chico) · ceja de la hoja.
  // Los eslabones salen de la base del poste y llegan hasta la caja de la hoja; los dientes de la hoja salen de la caja y
  // llegan hasta su nudillo, que va sobre el perno de acero (asoma arriba y abajo). Entre el nudillo y la base se ve el
  // tornillo de la base, hundido. Cada diente es una C abierta hacia el poste con su resorte adentro; de la C sale un
  // brazo hasta el nudillo. En la hoja, una caja sobre el canto y una placa en cada cara: al frente tornillos de cruz,
  // atrás tuercas hexagonales (son pasantes).
  // Movimiento (VAIVEN.axis): el perno va del lado del frente. Hacia el frente la hoja gira sobre el perno. Hacia atrás
  // gira sobre el eje de atrás y los brazos, que cuelgan del perno, se estiran hasta su diente (en la bisagra real se
  // deslizan contra el resorte): así se abre el hueco y se ven las C, los resortes y los brazos, como en el video IMG_1021.
  // Base, eslabones, perno y nudillos no se mueven.
  let hingeShaped = false;
  const hingeGray = new THREE.MeshStandardMaterial({ name: 'Bisagra gris', color: new THREE.Color('#767a7e'), roughness: 0.6, metalness: 0 });
  const hingeGrayDark = new THREE.MeshStandardMaterial({ name: 'Bisagra gris (sombra)', color: new THREE.Color('#5d6165'), roughness: 0.65, metalness: 0 });
  const linkGray = new THREE.MeshStandardMaterial({ name: 'Bisagra gris claro', color: new THREE.Color('#858a8f'), roughness: 0.58, metalness: 0 });
  const steelMat = new THREE.MeshStandardMaterial({ name: 'Herraje acero', color: 0xc9cdd1, metalness: 1, roughness: 0.28 });
  const springMat = new THREE.MeshStandardMaterial({ name: 'Resorte', color: 0x2d3034, metalness: 0.6, roughness: 0.45 });
  const holeMat = new THREE.MeshStandardMaterial({ name: 'Barreno', color: 0x26292d, roughness: 0.85 });
  const rb = (w, h, d, r, seg = 1) => rbox(w, h, d, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4), seg);   // 1 = canto biselado, 2 = redondo
  const domeGeo = (r) => new THREE.SphereGeometry(r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.42);
  const crossGeo = [new THREE.BoxGeometry(0.0044, 0.0008, 0.0006), new THREE.BoxGeometry(0.0008, 0.0044, 0.0006)];
  const nutGeo = new THREE.CylinderGeometry(0.0048, 0.0048, 0.0032, 6).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);   // tuerca de 8.3 mm entre caras
  const springGeo = (() => {                                            // resorte acostado en la C: eje en z
    const turns = 7, L = 0.024, R = 0.0029;
    const curve = new THREE.Curve(); curve.getPoint = (t, v = new THREE.Vector3()) => v.set(R * Math.cos(t * turns * 2 * Math.PI), R * Math.sin(t * turns * 2 * Math.PI), (t - 0.5) * L);
    return new THREE.TubeGeometry(curve, 84, 0.0006, 5, false);
  })();
  const armGeo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0);  // brazo: de 0 a 1 en x; se apunta y se estira cada cuadro
  const plateOutline = plateShape;
  // medidas de la hoja (izquierda; la derecha en espejo): cara del perfil, cara del panel, poste
  const FACE = 0.0315, PANEL = 0.020, JAMB = -0.031;
  const PT = 0.0075, ZF = FACE + PT;                                  // grueso de la placa y su frente (1 mm sobre el bumper)
  const AX = HINGE.ax, AZ = VAIVEN.axis.depth;                        // perno: 14 mm hacia el poste, 7.5 mm detrás del frente
  // en planta (hoja izquierda), del poste a la hoja: base de JAMB a BX, con cojines hundidos (hasta BP, frente en PZK) en los
  // renglones de los nudillos; eslabones de LX0 a LX1 (casi la caja); perno en AX; dientes de la hoja de TX a la caja (HXF);
  // caja de HXF a HX1; placa desde XA. Los frentes de eslabones y dientes, al ras de la placa (LZ); los dientes llegan
  // atrás hasta TZ0.
  const XA = 0.003, HXF = 0.0015, HX1 = 0.012, BX = -0.025, BP = -0.0207, LX0 = BX + 0.0005, LX1 = HXF - 0.0006, TX = AX + 0.007, LZ = ZF - 0.0005, TZ0 = -0.004;
  // nudillo, perno, paredes de la C; frente de los cojines de la base, hundido (PZK); la ceja de cada diente tapa de frente
  // el nudillo y el perno hasta KX (cerrada se ve el diente y, junto, el hueco oscuro con el tornillo de la base, como en
  // IMG_1028; al abrir aparecen el nudillo y el perno, como en IMG_1027)
  const RK = 0.0058, RP = 0.0026, WALL = 0.003, PZK = 0.019, KX = -0.0195;
  // alturas, de arriba abajo (para 160 mm, medidas sobre IMG_1027): ceja, eslabón, diente, eslabón de en medio, diente,
  // eslabón, ceja; el perno asoma 4 mm de cada ceja
  const ROWS = { tab: [0, 0.020], top: [0.0205, 0.044], k1: [0.0445, 0.0685], mid: [0.069, 0.092], k2: [0.0925, 0.1165], bot: [0.117, 0.1405], tabB: [0.141, 0.160], pin: [0.004, 0.156] };
  const arms = { left: [], right: [] };                                 // brazos de cada hoja: se apuntan a su diente
  const aimArms = (side) => {
    const leaf = slots[side]; leaf.updateMatrix();
    for (const a of arms[side]) {
      const p = a.anchor.clone().applyMatrix4(leaf.matrix).sub(a.mesh.parent.position);   // ancla en coordenadas de la base
      const dx = p.x - a.mesh.position.x, dz = p.z - a.mesh.position.z;
      a.mesh.rotation.y = Math.atan2(-dz, dx); a.mesh.scale.x = Math.hypot(dx, dz);
    }
  };
  hinges.forEach((h, i) => h.onChange(() => aimArms(i ? 'right' : 'left')));
  const refineHinge = (side, sx, y0, y1) => {
    const H = y1 - y0, yc = (y0 + y1) / 2, f = H / 0.160;
    const row = (k) => { const [a, b] = ROWS[k]; return { hi: y1 - a * f, lo: y1 - b * f, h: (b - a) * f, ym: y1 - ((a + b) / 2) * f }; };
    const leaf = slots[side], hinge = hinges[side === 'left' ? 0 : 1], base = jambPlates[side];
    // Todas las piezas se juntan al final en una malla por lugar (hoja o poste) y material: pocas mallas.
    const buckets = new Map(), T4 = new THREE.Matrix4();
    const put = (parent, geo, mat, x, y, z, pick, basis = null) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (!g.attributes.normal) g.computeVertexNormals();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      T4.makeTranslation(x, y, z); if (basis) T4.premultiply(basis); g.applyMatrix4(T4);
      if (T4.determinant() < 0) for (const a of ['position', 'normal']) {              // espejo horneado: se invierte el orden de cada triángulo
        const A = g.attributes[a].array; for (let i = 0; i < A.length; i += 9) for (let c = 0; c < 3; c++) { const t = A[i + 3 + c]; A[i + 3 + c] = A[i + 6 + c]; A[i + 6 + c] = t; }
      }
      const key = parent.uuid + '|' + mat.uuid; let b = buckets.get(key);
      if (!b) { b = { parent, mat, geos: [], pick: false }; buckets.set(key, b); }
      b.geos.push(g); b.pick = b.pick || !!pick; return g;
    };
    const X = (v) => sx * v;                                             // de la hoja izquierda a la de este lado
    const box = (parent, mat, x0, x1, ya, yb, z0, z1, r, pick) => put(parent, rb(x1 - x0, yb - ya, z1 - z0, r, 1), mat, X((x0 + x1) / 2), (ya + yb) / 2, (z0 + z1) / 2, pick);
    const Y = new THREE.Vector3(0, 1, 0), toward = (a) => new THREE.Quaternion().setFromAxisAngle(Y, a);
    const at = (x, y, z, q) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1));
    const screwAt = (parent, x, y, z, q, r = 0.0042, pick = false) => {  // q: hacia dónde mira la cabeza
      const B = at(x, y, z, q);
      put(parent, new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.0004, 14).rotateX(Math.PI / 2), holeMat, 0, 0, 0.0002, pick, B);
      put(parent, domeGeo(r), steelMat, 0, 0, 0.0003, pick, B);        // cabeza redonda plateada con su cruz
      crossGeo.forEach((cg) => put(parent, cg.clone().scale(r / 0.0042, r / 0.0042, 1), holeMat, 0, 0, 0.0003 + r * 0.42 - 0.0001, pick, B));
    };
    const nutAt = (parent, x, y, z, q) => {                              // rondana y tuerca hexagonal, plateadas
      const B = at(x, y, z, q);
      put(parent, new THREE.CylinderGeometry(0.0056, 0.0056, 0.0006, 16).rotateX(Math.PI / 2), steelMat, 0, 0, 0.0003, true, B);
      put(parent, nutGeo, steelMat, 0, 0, 0.0022, true, B);
    };
    const front = toward(0);
    // --- en la hoja: caja sobre el canto y placa en cada cara (con su asiento sobre el panel, 11.5 mm abajo del perfil)
    box(leaf, hingeGray, HXF, HX1, y0, y1, -LZ, LZ, 0.0018, true);
    const plate = new THREE.ExtrudeGeometry(plateOutline(XA, HINGE.xf - 0.001, y0 + 0.001, y1 - 0.001, HINGE.cut, HINGE.fl, HINGE.r), { depth: PT - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 2, curveSegments: 20 });
    const seat = new THREE.ExtrudeGeometry(plateOutline(0.036, HINGE.xf - 0.005, y0 + 0.003, y1 - 0.003, HINGE.cut - 0.002, HINGE.fl + 0.002, HINGE.r - 0.002), { depth: FACE - PANEL, bevelEnabled: false, curveSegments: 16 });
    for (const fz of [1, -1]) {
      const M = (z) => new THREE.Matrix4().makeTranslation(0, 0, fz * z).multiply(new THREE.Matrix4().makeScale(sx, 1, fz));
      put(leaf, plate, hingeGray, 0, 0, 0.001, true, M(FACE));
      put(leaf, seat, hingeGrayDark, 0, 0, 0, true, M(PANEL));
      const q = toward(fz < 0 ? Math.PI : 0);
      [[XA + 0.017, y1 - 0.015], [HINGE.xf - 0.016, y1 - 0.033], [XA + 0.017, y0 + 0.015], [HINGE.xf - 0.016, y0 + 0.033]].forEach(([x, y]) => {
        if (fz > 0) screwAt(leaf, X(x), y, ZF, q, 0.0042, true); else nutAt(leaf, X(x), y, -ZF, q);
      });
    }
    // --- dientes de la hoja: cejas arriba y abajo (con la ranura por donde pasa el empaque) y dos C con su resorte
    for (const k of ['tab', 'tabB']) {
      const r = row(k), up = k === 'tab' ? 1 : -1;
      box(leaf, hingeGray, TX, HXF + 0.0004, r.lo, r.hi, TZ0, LZ, 0.0012, true);
      box(leaf, hingeGray, KX, TX + 0.0006, r.lo + 0.0006, r.hi - 0.0006, AZ + RK + 0.0004, LZ, 0.0006, true);   // ceja que tapa el perno
      put(leaf, new THREE.BoxGeometry(HXF - TX - 0.004, 0.0075 * f, LZ - TZ0 - 0.008), holeMat, X((TX + HXF) / 2), (up > 0 ? r.hi : r.lo) - up * 0.0036 * f, (TZ0 + LZ) / 2, true);
    }
    for (const k of ['k1', 'k2']) {
      const r = row(k), cz0 = TZ0 + WALL, cz1 = LZ - WALL - 0.0015;
      box(leaf, hingeGray, TX, HXF + 0.0004, r.hi - WALL, r.hi, TZ0, LZ, 0.001, true);            // pared de arriba
      box(leaf, hingeGray, TX, HXF + 0.0004, r.lo, r.lo + WALL, TZ0, LZ, 0.001, true);            // pared de abajo
      box(leaf, hingeGray, TX, HXF + 0.0004, r.lo + 0.001, r.hi - 0.001, cz1, LZ, 0.001, true);   // frente de la C
      box(leaf, hingeGray, KX, TX + 0.0006, r.lo + 0.0006, r.hi - 0.0006, AZ + RK + 0.0004, LZ, 0.0006, true);   // ceja que tapa el nudillo
      box(leaf, hingeGray, TX, HXF + 0.0004, r.lo + 0.001, r.hi - 0.001, TZ0, cz0, 0.001, true);  // fondo de la C
      box(leaf, holeMat, HXF - 0.0035, HXF + 0.0002, r.lo + WALL, r.hi - WALL, cz0, cz1, 0.0002, true);   // adentro, oscuro
      put(leaf, springGeo, springMat, X(HXF - 0.0065), r.ym + 0.0045 * f, (cz0 + cz1) / 2 - 0.001, true);
      // brazo: cuelga del perno y entra en la C por abajo del resorte; ancla en la hoja
      const m = new THREE.Mesh(armGeo, hingeGrayDark); m.name = 'BrazoBisagra'; m.castShadow = true; m.receiveShadow = true;
      m.position.set(X(AX), r.ym - 0.003 * f, AZ - 0.001); m.scale.set(0.02, 0.0085 * f, 0.0065); base.add(m);
      arms[side].push({ mesh: m, anchor: new THREE.Vector3(X(HXF - 0.0045), r.ym - 0.003 * f, (cz0 + cz1) / 2 + 0.002) });
      // nudillo sobre el perno, entre las paredes de la C
      put(base, new THREE.CylinderGeometry(RK, RK, r.h - 2 * WALL - 0.0006, 22), linkGray, X(AX), r.ym, AZ);
    }
    // --- en el poste: base, cojines hundidos con su tornillo, eslabones y perno
    box(base, hingeGray, JAMB + 0.0002, BX, y0, y1, -LZ - 0.001, LZ + 0.001, 0.0016);
    for (const k of ['tab', 'k1', 'k2', 'tabB']) {
      const r = row(k);
      const pz = PZK;
      box(base, hingeGray, BX - 0.0004, BP, r.lo + 0.0004, r.hi - 0.0004, -LZ, pz, 0.0012);
      if (k !== 'tabB') screwAt(base, X((BX + BP) / 2), k === 'tab' ? r.ym + 0.002 * f : r.ym, pz, front, 0.0028);
    }
    for (const k of ['top', 'mid', 'bot']) { const r = row(k); box(base, hingeGray, LX0, LX1, r.lo, r.hi, -LZ, LZ, 0.0016); }
    const mid = row('mid');                                              // eslabón de en medio: dos tornillos y un barreno, del lado de la hoja
    [LX1 - 0.0032, AX + 0.0042].forEach((x) => screwAt(base, X(x), mid.ym, LZ, front, 0.0026));
    put(base, new THREE.CylinderGeometry(0.0012, 0.0012, 0.0006, 12).rotateX(Math.PI / 2), holeMat, X((LX1 - 0.0032 + AX + 0.0042) / 2), mid.ym, LZ + 0.0002);
    const bot = row('bot');                                              // pasador chico del de abajo, junto a la base
    put(base, new THREE.CylinderGeometry(0.0007, 0.0007, 0.0006, 10).rotateX(Math.PI / 2), holeMat, X(LX0 + 0.003), bot.ym - bot.h * 0.12, LZ + 0.0002);
    const pin = row('pin');
    put(base, new THREE.CylinderGeometry(RP, RP, pin.h, 16), steelMat, X(AX), pin.ym, AZ);
    for (const [y, s] of [[pin.hi, 1], [pin.lo, -1]]) put(base, new THREE.SphereGeometry(RP, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45 * s, 1), steelMat, X(AX), y, AZ);
    if (y0 > 1) put(base, new THREE.CylinderGeometry(0.0115, 0.0115, 0.0016, 24).rotateZ(Math.PI / 2), hingeGray, X(JAMB + 0.0008), y1 + 0.045, 0.006);   // tapón gris del poste
    for (const { parent, mat, geos, pick } of buckets.values()) {
      const g = mergeGeometries(geos, false); geos.forEach((x) => x.dispose());
      const m = new THREE.Mesh(g, mat); m.name = 'BisagraPieza'; m.castShadow = true; m.receiveShadow = true; parent.add(m);
      if (pick) { extraPick.push(m); m.userData.hinge = hinge; }
    }
    aimArms(side);
  };
  // El empaque lateral corre por el canto de la bisagra; donde van las bisagras se corta (entre la ceja de arriba y la de
  // abajo): la tira se divide en tres tramos con sus tapas, del mismo perfil.
  const cutGasket = (side, dir) => {
    const m = meshes.find((o) => o.name.startsWith(`${side}/gasket/`)); if (!m) return;
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index.array, keep = [], strip = [];
    // la tira del canto va de un extremo a otro (y = ya … yb) e incluye sus alas sobre las caras (hasta x = 0.0325)
    let ya = Infinity, yb = -Infinity;
    for (let k = 0; k < I.length; k++) if (dir * P.getX(I[k]) < 0.004) { ya = Math.min(ya, P.getY(I[k])); yb = Math.max(yb, P.getY(I[k])); }
    if (!(yb > ya)) return;
    const atEnd = (i) => Math.abs(P.getY(i) - ya) < 5e-4 || Math.abs(P.getY(i) - yb) < 5e-4;
    for (let t = 0; t < I.length; t += 3) {
      const tri = [I[t], I[t + 1], I[t + 2]];
      (tri.every((i) => dir * P.getX(i) < 0.034 && atEnd(i)) ? strip : keep).push(...tri);
    }
    if (!strip.length) return;
    const cuts = [ya, ...HINGE.y.flatMap(([a, b]) => [a - 0.019, b + 0.019]), yb], pos = [], nor = [];
    for (let s = 0; s < cuts.length; s += 2) {
      const a = cuts[s], b = cuts[s + 1]; if (b - a < 0.01) continue;
      strip.forEach((i) => { pos.push(P.getX(i), a + ((P.getY(i) - ya) / (yb - ya)) * (b - a), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); });
    }
    g.setIndex(keep);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const sm = new THREE.Mesh(sg, m.material); sm.name = `${side}/gasket-canto`; sm.renderOrder = m.renderOrder; sm.castShadow = true; sm.receiveShadow = true;
    sm.userData.hinge = m.userData.hinge; m.parent.add(sm); extraPick.push(sm);
  };
  const shapeHinges = () => {
    const ms = meshes.filter((m) => /^(left|right)\/hinge(-highlight|-dark|-shadow)?\//.test(m.name)); if (!ms.length) return false;
    [['left', 1], ['right', -1]].forEach(([side, sx]) => {
      if (!ms.some((m) => m.name.startsWith(`${side}/hinge/`))) return;
      HINGE.y.forEach(([y0, y1]) => refineHinge(side, sx, y0, y1));
      cutGasket(side, sx);
    });
    // la bisagra del original (placa, nudillos, tapas, perno y sus tornillos del lado del poste) se sustituye completa
    ms.forEach((m) => { m.visible = false; });
    meshes.filter((m) => /\/(hinge-(knuckle|cap)|screw)\/\d+\/fija-/.test(m.name)).forEach((m) => { m.visible = false; });
    return true;
  };

  stage.onFrame.add(() => {
    if (!hingeShaped && meshes.length) { hingeShaped = shapeHinges(); if (hingeShaped) { applyHojas(); stage.invalidate(2); } }
    if (!bandHidden && meshes.length) { bandHidden = hideBand(); if (bandHidden) stage.invalidate(2); }
    if (!tw) return;
    if (tw.t0 === undefined) tw.t0 = performance.now();      // por reloj, no por cuadros: dura lo mismo en un teléfono lento
    tw.t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (performance.now() - tw.t0) / 850);
    const k = tw.t < 0.5 ? 4 * tw.t ** 3 : 1 - (-2 * tw.t + 2) ** 3 / 2;
    placeBumper(tw.a.mm + (tw.b.mm - tw.a.mm) * k, tw.a.lo + (tw.b.lo - tw.a.lo) * k);
    stage.invalidate(2);
    if (tw.t >= 1) tw = null;
  });
  const setBumper = (id) => {
    const to = BUMPERS.find((b) => b.id === String(id)); if (!to || to === bNow) return;
    tw = { a: { ...cur }, b: to, t: 0 }; bNow = to; anchors[2].numero = to.numero;
  };
  // Fase 14C · con una hoja, la bisagra y el empaque lateral se señalan en la hoja izquierda (en su lado de la bisagra)
  const ancBis = new THREE.Group(), ancEmp = new THREE.Group(); ancBis.name = 'Ancla bisagra'; ancEmp.name = 'Ancla empaque';
  const anchors = [
    { numero: '03', parent: slots.left, position: V(0.5675, 1.80, 0.03) },                       // ventanilla
    { numero: '02', parent: ancBis, position: V(0, 0, 0) },                                      // bisagra
    { numero: '06', parent: slots.left, position: bumperAnchor },                                 // bumper (06, 07 u 08 según la medida)
    { numero: '01', parent: ancEmp, position: V(0, 0, 0) },                                      // empaque lateral
    { id: 'vaiven-perfil-aluminio-40-mm', parent: slots.left, position: V(1.125, 1.25, 0.034) }, // perfil de la hoja
  ];
  // cota del bumper: de su canto de abajo a su canto de arriba, junto al canto de la bisagra de la hoja izquierda,
  // y el contorno de la placa en la cara de cada hoja
  const tmpA = V(0, 0, 0), tmpB = V(0, 0, 0), quads = [0, 1].map(() => [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]);
  const measure = () => {
    const h = cur.mm / 1000, lo = cur.lo, hi = lo + h, zq = BZ + BT + 0.002, zq1 = BUMP_Z1 + 0.004;
    tmpA.set(0.03, lo, zq); tmpB.set(0.03, hi, zq);
    slots.left.localToWorld(tmpA); slots.left.localToWorld(tmpB);
    [[slots.left, BX0, BUMP_X1], [slots.right, -BX0, -BUMP_X1]].forEach(([slot, x0, x1], i) => {   // del canto de la bisagra a la nariz
      const q = quads[i]; q[0].set(x0, lo, zq); q[1].set(x1, lo, zq1); q[2].set(x1, hi, zq1); q[3].set(x0, hi, zq);
      q.forEach((v) => slot.localToWorld(v));
    });
    if (hojas === 1) quads[1].forEach((v, i) => v.copy(quads[0][i]));     // una hoja: la placa de la derecha no está
    return { a: tmpA, b: tmpB, quads, label: `${Math.round(cur.mm / 10) * 10} mm` };
  };

  // ---------- Fase 14C · una hoja o dos ----------
  // La hoja derecha (con su bumper, logo, placas de bisagra y nudillos) pasa a la capa 1: no se dibuja, no da sombra y
  // el puntero no la toma. El marco se rearma desde sus vértices guardados: con una hoja el poste derecho se recorre.
  let hojas = hojas0 === 1 ? 1 : 2;
  const B = (k) => (hojas === 1 ? box1(BOX[k]) : BOX[k]);
  const bisagra1 = orbitView(-1.145, 2.17, 0.05, 0.31, -0.09, 1.95), bisagra2 = orbitView(1.145, 2.17, 0.05, -0.31, -0.09, 1.95);
  const setLayer = (o, on) => o.traverse((c) => c.layers.set(on ? 0 : 1));
  function applyHojas() {
    const one = hojas === 1;
    setLayer(slots.right, !one); setLayer(knuckles.right.front, !one); setLayer(knuckles.right.back, !one); setLayer(jambPlates.right, !one);
    setLayer(backdrop2.group, !one); setLayer(backdrop1.group, one);
    meshes.forEach((m) => {
      const x0 = m.geometry.userData.x0; if (!x0) return;
      const a = m.geometry.attributes.position.array;
      for (let k = 0; k < a.length; k += 3) a[k] = one && x0[k] > 1.1 ? x0[k] - ONE_SHIFT : x0[k];
      m.geometry.attributes.position.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
    });
    (one ? slots.left : slots.right).add(ancBis, ancEmp);
    ancBis.position.set(one ? 0.06 : -0.06, 2.17, 0.040); ancEmp.position.set(0, 1.35, 0.04);
    if (one) { hinges[1].jump(0); }
    if (stage.invalidate) stage.invalidate(3);
  }
  function setHojas(n) { const v = +n === 1 ? 1 : 2; if (v === hojas && meshes.length) return; hojas = v; applyHojas(); }
  applyHojas();

  return {
    root, slots, materials, meshes, hinges, ready, pickables, motion, measure,
    // «Ver el frío»: cada hoja abre su mitad del hueco
    thermal: {
      wallZ: 0, floorY: 0, semi: true,                           // semi aislante: la hoja cerrada frena el frío, no lo sella
      openings: () => (hojas === 1 ? [{ x0: -R0, x1: R0 - ONE_SHIFT, top: TOP, amount: Math.abs(hinges[0].angle) / MAX }]
        : [{ x0: -R0, x1: 0, top: TOP, amount: Math.abs(hinges[0].angle) / MAX }, { x0: 0, x1: R0, top: TOP, amount: Math.abs(hinges[1].angle) / MAX }]),
    },
    configs: [{
      // Fase 14C · de una hoja (como se presenta) o de dos
      key: 'hojas', label: 'Hojas', view: 'general', fade: true, cota: false,
      items: [{ id: '1', label: 'Una', detail: 'Una hoja' }, { id: '2', label: 'Dos', detail: 'Dos hojas' }],
      current: () => String(hojas), set: (id) => setHojas(+id),
    }, {
      key: 'bumper', label: 'Bumper', view: 'bumper',
      items: BUMPERS.map((b) => ({ id: b.id, label: `${b.mm} mm`, numero: b.numero, detail: `Bumper de ${b.mm} mm` })),
      current: () => bNow.id, set: setBumper,
    }],
    get finish() { return finish; },
    get hojas() { return hojas; }, setHojas,
    setFinish(name) { applyFinish(name); },
    setInside: backdrop.setInside,
    // la cámara se queda delante del muro
    limits: { minDistance: 0.6, maxDistance: 11, minAzimuthAngle: -1.3, maxAzimuthAngle: 1.3, minPolarAngle: Math.PI * 0.28 },
    // anclas para los puntos de pieza: número de catálogo o, si la pieza no tiene, su id interno
    anchors,
    views: {
      general: (st) => frameBox(st, B('closed'), -0.30, -0.08),
      frontal: (st) => frameBox(st, B('closed'), 0, 0),
      abierta: (st) => frameBox(st, B('open'), -0.10, 0.05),        // casi de frente: las dos hojas abiertas se ven por igual
      dosLados: (st) => frameBox(st, B('open'), -0.30, -0.08),      // una hoja hacia el frente y otra hacia atrás
      interior: (st) => frameBox(st, B('ajar'), -0.16, -0.04),
      bisagra: () => (hojas === 1 ? bisagra1 : bisagra2),             // con una hoja, la bisagra de la izquierda
      empaque: orbitView(-1.152, 1.34, 0, -1.03, -0.12, 3.3),
      frio: (st) => { const d = hojas === 1 ? ONE_SHIFT / 2 : 0; return frameBox(st, [-2.0 - d, 0, -0.3, 2.0 - d, 2.6, 2.4], -0.3, 0.32); },   // hueco y el piso de enfrente
      mirilla: orbitView(-0.58, 1.74, 0.03, -0.25, 0.0, 1.95),
      // encuadra el bumper elegido completo (de 150 a 1000 mm), con algo de placa y de hoja alrededor
      bumper: (st) => { const c = centerOf(bNow), h = 0.17 + (bNow.mm - 150) / 1000; return frameBox(st, [-1.34, Math.max(0, c - h / 2 - 0.16), 0, 0.03, c + h / 2 + 0.16, 0.15], -0.35, 0.08, 1.1); },   // con lugar para la cota junto al poste
    },
  };
}
