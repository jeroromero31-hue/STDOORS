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
const OMIT = new Set(['static/gasket']);

// Cajas de encuadre (m): marco con las hojas cerradas, entreabiertas y abiertas hacia el frente
const W = 1.2495 + VAIVEN.frame.shift + 0.01, H = 2.5205 + VAIVEN.frame.lift + 0.01;
const BOX = { closed: [-W, 0, -0.10, W, H, 0.10], ajar: [-W, 0, -0.10, W, H, 0.62], open: [-W, 0, -0.10, W, H, 1.16] };
// Fase 14C · una hoja: el poste derecho (cara interior en x = 1.176 m) se recorre hasta 1 mm del canto libre de la hoja
// izquierda (su empaque llega a x = −0.001 m): 1.175 m. Las cajas de encuadre se angostan lo mismo.
const ONE_SHIFT = 1.175;
const box1 = (b) => [b[0], b[1], b[2], b[3] - ONE_SHIFT, b[4], b[5]];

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

  // Mitad fija de cada bisagra: la columna de nudillos (todo el herraje que queda del lado del poste). Hay una por cara.
  // La del lado hacia el que abre la hoja es el eje y se queda en el marco; la de la cara contraria acompaña a la hoja,
  // como el eslabón central de una bisagra de doble acción. Cerrada, las dos están en reposo.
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
  // Fase 18 · placa de la bisagra en el poste (la contraplaca de la pieza 02): fija al marco, una por cara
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
        const enPlaca = (c) => material === 'screw' && dir * c.x < 0.17 && Math.abs(c.z) > 0.05 && ((c.y > 0.36 && c.y < 0.56) || (c.y > 2.07 && c.y < 2.27));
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
  // Como las fotos del catálogo: placa negra en cada cara de la hoja que da la vuelta al canto de en medio con su curva
  // (en la vaivén, que abre a los dos lados, las dos curvas se juntan en el canto). Tornillos en el canto de arriba y del
  // lado de la bisagra. La franja de hule del modelo original se guarda dentro de la hoja (el hule de la ventanilla queda).
  // Alto 150, 500 o 1000 mm; el centro se acomoda para quedar entre la placa inferior (0.41 m) y la ventanilla (1.42 m).
  const BUMPERS = [{ id: '150', mm: 150, numero: '06', center: 0.965 }, { id: '500', mm: 500, numero: '07', center: 0.95 }, { id: '1000', mm: 1000, numero: '08', center: 0.912 }];
  const bumperAnchor = V(0.56, 0.965, 0.045);
  let bNow = BUMPERS[0], tw = null, bandHidden = false;
  const cur = { mm: 150, center: 0.965 };                    // medida y centro dibujados ahora (a media transición también)
  // Fase 18 · como lo pidió ST y como las piezas 06–08 del catálogo: la placa va de lado a lado de la hoja (del canto
  // de la bisagra al canto de en medio), remata en su curva («J») alrededor del canto de en medio y, donde pasa por la
  // bisagra, lleva el corte de la bisagra. Tornillos en fila arriba y abajo, y en el canto de la bisagra si es alta.
  const BX0 = 0.008, BXC = 1.092, BZ = 0.034, BT = 0.004;   // del canto de la bisagra a la curva; cara de la placa y grueso
  // placa de cada bisagra en la hoja (BisagraMTH, medida del modelo): ancho hasta x = 0.151 m, abajo y arriba
  const HINGE_Y = [[0.378, 0.542], [2.088, 2.252]], NOTCH_X = 0.151 + 0.008, NOTCH_M = 0.008;
  const notchOf = (lo, hi) => { for (const [a, b] of HINGE_Y) { const y0 = Math.max(lo, a - NOTCH_M), y1 = Math.min(hi, b + NOTCH_M); if (y1 > y0 + 0.002) return [y0, y1]; } return null; };
  const bumperGeoOf = (lo, hi) => {
    const n = notchOf(lo, hi), parts = [];
    // cara: rectángulo con el corte de la bisagra en el canto de la bisagra
    const face = new THREE.Shape(), P = n ? (n[0] <= lo + 0.003 ? [[NOTCH_X, lo], [BXC, lo], [BXC, hi], [BX0, hi], [BX0, n[1]], [NOTCH_X, n[1]]]
      : n[1] >= hi - 0.003 ? [[BX0, lo], [BXC, lo], [BXC, hi], [NOTCH_X, hi], [NOTCH_X, n[0]], [BX0, n[0]]]
      : [[BX0, lo], [BXC, lo], [BXC, hi], [BX0, hi], [BX0, n[1]], [NOTCH_X, n[1]], [NOTCH_X, n[0]], [BX0, n[0]]]) : [[BX0, lo], [BXC, lo], [BXC, hi], [BX0, hi]];
    face.moveTo(...P[0]); P.slice(1).forEach((q) => face.lineTo(...q)); face.closePath();
    const fg = new THREE.ExtrudeGeometry(face, { depth: BT, bevelEnabled: false });
    parts.push(fg.clone().translate(0, 0, BZ), fg.clone().translate(0, 0, -BZ - BT));
    // la curva del canto de en medio: media caña de grueso BT, del alto de la placa
    const u = new THREE.Shape(); u.absarc(BXC, 0, BZ + BT, Math.PI / 2, -Math.PI / 2, true); u.absarc(BXC, 0, BZ, -Math.PI / 2, Math.PI / 2, false); u.closePath();
    parts.push(new THREE.ExtrudeGeometry(u, { depth: hi - lo, bevelEnabled: false, curveSegments: 22 }).rotateX(Math.PI / 2).translate(0, hi, 0));
    const g = mergeGeometries(parts.map((x) => x.toNonIndexed()), false); parts.forEach((x) => x.dispose()); fg.dispose();
    g.computeVertexNormals(); g.userData.notch = n; return g;
  };
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.46, metalness: 0, side: THREE.DoubleSide });
  bumperMat.name = 'Bumper';
  // tornillo: cabeza de domo plateada, como en las fotos
  const screwGeo = new THREE.SphereGeometry(0.0042, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45);
  const screwMat = (materials.screw || materials.steel || bumperMat);
  const ROW_X = [0.06, 0.22, 0.38, 0.54, 0.70, 0.86, 1.02];
  const bumpers = [[slots.left, 1], [slots.right, -1]].map(([slot, sx]) => {
    const g = new THREE.Group(); g.name = 'Bumper'; slot.add(g);
    const plate = new THREE.Mesh(bumperGeoOf(0.89, 1.04), bumperMat); plate.scale.x = sx; plate.castShadow = true; plate.receiveShadow = true; g.add(plate);
    plate.userData.hinge = hinges[sx > 0 ? 0 : 1]; extraPick.push(plate);   // se toma como la hoja
    const mk = (kind, x) => [1, -1].map((fz) => { const m = new THREE.Mesh(screwGeo, screwMat); m.rotation.y = fz < 0 ? Math.PI : 0; m.position.set(x * sx, 0, fz * (BZ + BT)); m.userData.kind = kind; m.userData.x = x; g.add(m); return m; });
    const screws = [...ROW_X.flatMap((x) => [...mk('top', x), ...mk('bottom', x)]), ...Array.from({ length: 8 }, (_, k) => mk(k, BX0 + 0.024)).flat()];
    return { plate, screws, sx };
  });
  let lastKey = '';
  const placeBumper = (mm, c) => {
    const h = mm / 1000, lo = c - h / 2, hi = c + h / 2, key = `${lo.toFixed(4)}|${hi.toFixed(4)}`;
    bumpers.forEach(({ plate, screws }) => {
      if (key !== lastKey) { const old = plate.geometry; plate.geometry = bumperGeoOf(lo, hi); if (old !== plate.geometry) old.dispose(); }
      const notch = plate.geometry.userData.notch, inNotch = (y, x) => notch && x < NOTCH_X + 0.012 && y > notch[0] - 0.012 && y < notch[1] + 0.012;
      const n = Math.max(1, Math.min(8, Math.floor((h - 0.06) / 0.14) + 1));       // tornillos del canto de la bisagra según el alto
      screws.forEach((m) => {
        const k = m.userData.kind;
        if (k === 'top' || k === 'bottom') { m.position.y = k === 'top' ? hi - 0.018 : lo + 0.018; m.visible = !inNotch(m.position.y, m.userData.x); }
        else { m.position.y = n > 1 ? hi - 0.07 - k * ((h - 0.14) / (n - 1)) : c; m.visible = k < n && h > 0.3 && !inNotch(m.position.y, m.userData.x); }
      });
    });
    lastKey = key; bumperAnchor.y = c; cur.mm = mm; cur.center = c;
  };
  placeBumper(150, 0.965);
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
  // Fase 10H · bisagra como la de MTH: la placa de la hoja tiene el canto libre metido en curva (forma de U), no en D.
  // Las capas de la placa del modelo se ocultan y en su lugar va una placa nueva por cara (mismo alto, ancho y grueso),
  // con las esquinas redondeadas; los tornillos y el nudillo del modelo se quedan.
  let hingeShaped = false;
  // Fase 18 (2.ª vuelta) · bisagra como la pieza 02 del catálogo y la foto de la instalación real: plástico gris satinado
  // y piezas en capas, no un bloque. En la hoja: placa de frente delgada con su canto en curva y cuatro tornillos de cabeza
  // plana; detrás, la base con su ala (más grande que la placa, con sus barrenos) y las paredes que las unen; en la curva,
  // el ajuste: dos tuercas de plástico y dos espárragos roscados con tuerca y rondana. Del lado del poste: nudillos de
  // canto redondeado (no cilindros) intercalados con los de la hoja, el bloque que los sostiene y la contraplaca con
  // ocho tornillos. Todo sobre el eje de giro de cada cara (VAIVEN.axis), así gira igual que antes.
  const hingeGray = new THREE.MeshPhysicalMaterial({ name: 'Bisagra gris', color: new THREE.Color('#a4a8ac'), roughness: 0.56, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.6 });
  const hingeGrayDark = new THREE.MeshPhysicalMaterial({ name: 'Bisagra gris (sombra)', color: new THREE.Color('#878b8f'), roughness: 0.62, metalness: 0 });
  const steelMat = new THREE.MeshStandardMaterial({ name: 'Herraje acero', color: 0xc9cdd1, metalness: 1, roughness: 0.26 });
  const holeMat = new THREE.MeshStandardMaterial({ name: 'Barreno', color: 0x3a3e42, roughness: 0.85 });
  const rb = (w, h, d, r, seg = 1) => rbox(w, h, d, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4), seg);   // 1 = canto biselado, 2 = redondo
  // espárrago roscado: perfil de cuerda (dientes) girado sobre su eje, a lo largo de x
  const threadGeo = (len, r) => { const pts = [new THREE.Vector2(0, -len / 2)]; const n = Math.round(len / 0.0012); for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(r - (i % 2 ? 0.0006 : 0), -len / 2 + (len * i) / n)); pts.push(new THREE.Vector2(0, len / 2)); return new THREE.LatheGeometry(pts, 10).rotateZ(-Math.PI / 2); };
  const csScrew = (r) => new THREE.CylinderGeometry(r, r * 0.8, 0.0012, 14).rotateX(Math.PI / 2);
  const crossGeo = [new THREE.BoxGeometry(0.0046, 0.0008, 0.0005), new THREE.BoxGeometry(0.0008, 0.0046, 0.0005)];
  const plateOutline = (xa, xb, ya, yb, cut, r) => {                   // contorno con el canto de la hoja en curva hacia dentro
    const yc = (ya + yb) / 2, sh = new THREE.Shape();
    sh.moveTo(xa, ya); sh.lineTo(xb - r, ya); sh.quadraticCurveTo(xb, ya, xb, ya + r);
    sh.lineTo(xb, ya + 0.026); sh.quadraticCurveTo(xb - cut, yc, xb, yb - 0.026);
    sh.lineTo(xb, yb - r); sh.quadraticCurveTo(xb, yb, xb - r, yb); sh.lineTo(xa, yb); sh.closePath(); return sh;
  };
  const refineHinge = (side, sx, x0, x1, y0, y1, zf) => {
    const H = y1 - y0, yc = (y0 + y1) / 2, KN = 5, gap = 0.002, segH = (H - gap * (KN - 1)) / KN, kx = -sx * VAIVEN.axis.toJamb;
    const leaf = slots[side], hinge = hinges[side === 'left' ? 0 : 1];
    // Todas las piezas se juntan al final en una malla por lugar (hoja, nudillos de cada cara, contraplaca) y material:
    // son ~80 piezas por bisagra y cara, y así el teléfono dibuja unas cuantas mallas en vez de cientos.
    const buckets = new Map(), M4 = new THREE.Matrix4(), T4 = new THREE.Matrix4();
    const put = (parent, geo, mat, x, y, z, pick, base = null) => {
      const g = (geo.index ? geo.toNonIndexed() : geo.clone()); if (!g.attributes.normal) g.computeVertexNormals();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      T4.makeTranslation(x, y, z); if (base) T4.premultiply(base); g.applyMatrix4(T4);
      if (T4.determinant() < 0) for (const k of ['position', 'normal']) {              // espejo horneado: se invierte el orden de cada triángulo
        const A = g.attributes[k].array; for (let i = 0; i < A.length; i += 9) for (let c = 0; c < 3; c++) { const t = A[i + 3 + c]; A[i + 3 + c] = A[i + 6 + c]; A[i + 6 + c] = t; }
      }
      const key = parent.uuid + '|' + mat.uuid; let b = buckets.get(key);
      if (!b) { b = { parent, mat, geos: [], pick: false }; buckets.set(key, b); }
      b.geos.push(g); b.pick = b.pick || !!pick; return g;
    };
    const X = (v) => sx * v;                                             // de la hoja izquierda a la de este lado
    const screwAt = (parent, x, y, z, fz, r = 0.0042) => {
      const B = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), fz < 0 ? Math.PI : 0), new THREE.Vector3(1, 1, 1));
      put(parent, new THREE.CylinderGeometry(r * 1.15, r * 1.15, 0.0004, 14).rotateX(Math.PI / 2), holeMat, 0, 0, 0.0002, false, B);   // avellanado
      put(parent, csScrew(r), steelMat, 0, 0, 0.0008, false, B);
      crossGeo.forEach((cg) => put(parent, cg, holeMat, 0, 0, 0.0015, false, B));
    };
    [1, -1].forEach((fz) => {
      const grp = knuckles[side][fz > 0 ? 'front' : 'back'], kz = fz * VAIVEN.axis.depth, Z = (z) => fz * z;
      // --- en la hoja: base con ala (sobre la cara de la hoja), paredes y placa de frente
      const wing = new THREE.ExtrudeGeometry(plateOutline(x0 - 0.004, x1 + 0.008, y0 - 0.004, y1 + 0.004, 0.022, 0.012), { depth: 0.004, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 18 });
      put(leaf, wing, hingeGrayDark, 0, 0, 0, true, new THREE.Matrix4().makeTranslation(0, 0, Z(0.0328)).multiply(new THREE.Matrix4().makeScale(sx, 1, fz)));
      [y1 - 0.006, y0 + 0.006].forEach((y) => put(leaf, rb(x1 - x0 - 0.016, 0.012, 0.036, 0.003), hingeGray, X((x0 + x1 - 0.016) / 2), y, Z(0.055), true));   // paredes arriba y abajo
      put(leaf, rb(0.012, H - 0.006, 0.036, 0.003), hingeGray, X(x0 + 0.004), yc, Z(0.055), true);                                                       // pared del lado del eje
      const face = new THREE.ExtrudeGeometry(plateOutline(x0, x1, y0, y1, 0.036, 0.012), { depth: 0.0046, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 22 });
      put(leaf, face, hingeGray, 0, 0, 0, true, new THREE.Matrix4().makeTranslation(0, 0, Z(zf - 0.0058)).multiply(new THREE.Matrix4().makeScale(sx, 1, fz)));
      // tornillos de cabeza plana de la placa y barrenos del ala
      [[x0 + 0.022, y1 - 0.024], [x1 - 0.034, y1 - 0.040], [x0 + 0.022, y0 + 0.024], [x1 - 0.034, y0 + 0.040]].forEach(([x, y]) => screwAt(leaf, X(x), y, Z(zf), fz));
      [[x1 + 0.001, y1 - 0.014], [x1 + 0.001, y0 + 0.014]].forEach(([x, y]) => screwAt(leaf, X(x), y, Z(0.0376), fz, 0.0036));
      // ajuste en la curva: tuercas de plástico, espárragos con tuerca y rondana (apuntan hacia el centro de la hoja)
      [-0.019, 0.019].forEach((dy) => {
        const B = new THREE.Matrix4().makeTranslation(X(x1 - 0.036), yc + dy, Z(0.056)).multiply(new THREE.Matrix4().makeScale(sx, 1, 1));
        put(leaf, new THREE.CylinderGeometry(0.0088, 0.0088, 0.012, 6).rotateZ(Math.PI / 2), hingeGrayDark, 0, 0, 0, true, B);
        put(leaf, threadGeo(0.040, 0.0029), steelMat, 0.022, 0, 0, true, B);
        put(leaf, new THREE.CylinderGeometry(0.0054, 0.0054, 0.0045, 6).rotateZ(Math.PI / 2), steelMat, 0.0115, 0, 0, true, B);
        put(leaf, new THREE.CylinderGeometry(0.0068, 0.0068, 0.0012, 20).rotateZ(Math.PI / 2), steelMat, 0.0083, 0, 0, true, B);
      });
      // --- nudillos de canto redondeado, intercalados: nones con la hoja (brazo hasta la placa), pares con el poste
      for (let i = 0; i < KN; i++) {
        const y = y0 + segH / 2 + i * (segH + gap);
        put(grp, rb(0.026, segH, 0.024, 0.0055, 2), hingeGray, kx, y, kz);
        if (i % 2) put(leaf, rb(Math.abs(X(x0 + 0.006) - kx), segH, 0.009, 0.002), hingeGray, (X(x0 + 0.006) + kx) / 2, y, Z(zf - 0.0045), true);
      }
      put(grp, new THREE.CylinderGeometry(0.0028, 0.0028, H + 0.008, 12), steelMat, kx, yc, kz);                       // perno (asoma arriba y abajo)
      put(grp, rb(0.026, H + 0.004, 0.032, 0.004), hingeGrayDark, kx - sx * 0.024, yc, Z(0.0715));                   // bloque del poste
      // --- contraplaca en el poste con ocho tornillos
      const px = -sx * 0.074, pz = Z(0.0532);
      put(jambPlates[side], rb(0.066, H + 0.03, 0.0042, 0.0015), hingeGray, px, yc, pz);
      for (const dx of [-0.019, 0.019]) for (let r = 0; r < 4; r++) screwAt(jambPlates[side], px + dx, y0 - 0.006 + (r * (H + 0.012)) / 3, Z(0.0553), fz, 0.0036);
    });
    for (const { parent, mat, geos, pick } of buckets.values()) {
      const g = mergeGeometries(geos, false); geos.forEach((x) => x.dispose());
      const m = new THREE.Mesh(g, mat); m.name = 'BisagraPieza'; m.castShadow = true; m.receiveShadow = true; parent.add(m);
      if (pick) { extraPick.push(m); m.userData.hinge = hinge; }
    }
  };
  const shapeHinges = () => {
    const ms = meshes.filter((m) => /^(left|right)\/hinge(-highlight|-dark|-shadow)?\//.test(m.name)); if (!ms.length) return false;
    ['left', 'right'].forEach((side) => {
      const main = ms.find((m) => m.name.startsWith(`${side}/hinge/`)); if (!main) return;
      const g = main.geometry, p = g.attributes.position.array; g.computeBoundingBox();
      const bb = g.boundingBox, sx = bb.max.x > -bb.min.x ? 1 : -1;
      const groups = [[Infinity, -Infinity], [Infinity, -Infinity]];
      for (let k = 1; k < p.length; k += 3) { const gi = p[k] > 1.3 ? 1 : 0; groups[gi][0] = Math.min(groups[gi][0], p[k]); groups[gi][1] = Math.max(groups[gi][1], p[k]); }
      const x0 = Math.abs(sx > 0 ? bb.min.x : bb.max.x), x1 = Math.abs(sx > 0 ? bb.max.x : bb.min.x), zf = Math.abs(bb.max.z);
      groups.forEach(([y0, y1]) => {
        if (!isFinite(y0)) return;
        refineHinge(side, sx, x0, x1, y0, y1, zf);
      });
    });
    ms.forEach((m) => { m.visible = false; });
    // los nudillos y las tapas del original eran cajas: los sustituyen los redondos de refineHinge
    // (y el perno y los tornillos del lado del poste del original, que quedaban fuera de los nudillos nuevos)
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
    placeBumper(tw.a.mm + (tw.b.mm - tw.a.mm) * k, tw.a.center + (tw.b.center - tw.a.center) * k);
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
    const h = cur.mm / 1000, c = cur.center, lo = c - h / 2, hi = c + h / 2, zq = BZ + BT + 0.002;
    tmpA.set(0.03, lo, zq); tmpB.set(0.03, hi, zq);
    slots.left.localToWorld(tmpA); slots.left.localToWorld(tmpB);
    [[slots.left, BX0, BXC + BZ], [slots.right, -BX0, -(BXC + BZ)]].forEach(([slot, x0, x1], i) => {
      const q = quads[i]; q[0].set(x0, lo, zq); q[1].set(x1, lo, zq); q[2].set(x1, hi, zq); q[3].set(x0, hi, zq);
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
    ancBis.position.set(one ? 0.08 : -0.08, 2.17, 0.083); ancEmp.position.set(0, 1.35, 0.04);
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
      bumper: (st) => { const h = 0.17 + (bNow.mm - 150) / 1000; return frameBox(st, [-1.12, bNow.center - h / 2 - 0.16, 0, -0.04, bNow.center + h / 2 + 0.16, 0.08], -0.35, 0.08, 1.1); },
    },
  };
}
