// Puerta abatible. Geometría migrada del modelo base aprobado (01_MODELOS_ORIGINALES/ABATIBLE_MODELO_BASE.html),
// con tres cambios documentados en docs/DIFERENCIAS_CON_ORIGINALES.md:
//   1. Chapa nueva según ABATIBLE_CHAPA_REAL_REFERENCIA_OBLIGATORIA.png.
//   2. Bumper único: inox diamante. Acabados solo del registro compartido.
//   3. Bisagras como la foto del componente (ABATIBLE_30, bisagra reversible): placa en el marco, placa en la hoja,
//      cuerpo en "C" con brazo arriba y abajo, perno visible, barril y collarín. La hoja gira sobre el eje del barril.
import * as THREE from 'three';
import { frameBox } from '../core/cameraRig.js';
import { rbox, scaleUV, swapUV } from '../core/stage.js';
import { Hinge } from '../core/hinge.js';
import { createBackdrop } from '../core/backdrop.js';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- medidas (m), iguales al modelo base ----------
const OW = 0.90, OH = 1.95;              // paso libre
const FW = 0.12, FD = 0.06;              // marco: ancho de cara y fondo
const W = 1.00, H = 2.00, T = 0.10;      // hoja
const YB = 0.012, YT = YB + H;
const ZB = 0.068, ZF = ZB + T;           // cara posterior / frontal de la hoja
const PW = 0.045;                        // perfil perimetral de aluminio
// bisagra reversible (proporciones medidas sobre la foto ABATIBLE_30): el barril va sobre la placa de la hoja y su eje es el giro
const HP = { w: 0.048, h: 0.170, t: 0.008, r: 0.009 };   // placas
const BR = 0.0195;                       // radio del barril
const PX = -W / 2 + 0.0055;              // eje de bisagra en x: sobre el borde de la placa de la hoja
const LIP = 0.0085;                      // fondo del labio de aluminio de la hoja: la placa de la hoja va encima
const PZ = ZF + LIP + HP.t + BR;         // eje de bisagra en z: el barril apoya en la placa
const ZR = ZF + LIP, GAP = 0.005;        // frente del marco alrededor de la hoja (mismo plano que las placas) y holgura
const BUMPER_TOP = 0.92;                 // altura del bumper del modelo base
export const ABATIBLE = { W, H, T, PX, PZ, ZF, ZB, OW, OH, FD, MAX_OPEN: 95 };

// chapa: proporciones medidas sobre la fotografía de referencia
const LK = { W: 0.092, H: 0.185, D: 0.056, x: W / 2 - PW - 0.030 - 0.046, y0: 1.03 };   // Fase 11C: proporción de las fotos de ST (frente 1 : 2)

export function createAbatible(stage, reg, { logoUrl } = {}) {
  const R = reg.materials;
  const root = new THREE.Group(); root.name = 'Abatible';
  const pickables = [];
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, { shadow = true } = {}) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
  };

  // ---------- muro, piso e interior ("blanco es afuera, azul marino es adentro") ----------
  const backdrop = createBackdrop(stage, { opening: { left: -OW / 2, right: OW / 2, top: OH } });
  root.add(backdrop.group);

  // ---------- marco ----------
  const frame = new THREE.Group(); frame.name = 'Marco'; root.add(frame);
  const frameMeshes = [];
  {
    const fx = OW / 2 + FW / 2;
    frameMeshes.push(add(frame, rbox(FW, OH + FW, FD, 0.006), R.hygienicWhite, -fx, (OH + FW) / 2, FD / 2));
    frameMeshes.push(add(frame, rbox(FW, OH + FW, FD, 0.006), R.hygienicWhite, fx, (OH + FW) / 2, FD / 2));
    frameMeshes.push(add(frame, rbox(OW + 2 * FW, FW, FD, 0.006), R.hygienicWhite, 0, OH + FW / 2, FD / 2));
    frameMeshes.push(add(frame, new THREE.BoxGeometry(0.012, OH, 0.16), R.hygienicWhite, -OW / 2 + 0.006, OH / 2, -0.08));
    frameMeshes.push(add(frame, new THREE.BoxGeometry(0.012, OH, 0.16), R.hygienicWhite, OW / 2 - 0.006, OH / 2, -0.08));
    frameMeshes.push(add(frame, new THREE.BoxGeometry(OW, 0.012, 0.16), R.hygienicWhite, 0, OH - 0.006, -0.08));
    // Fase 10I · el marco rodea la hoja hasta su frente (como en la foto de referencia de la abatible): por fuera de la hoja
    // sube hasta el plano de su perfil de aluminio, así la bisagra va pegada al marco y a la hoja, sin suplemento
    const RW = OW / 2 + FW - (W / 2 + GAP), RT = OH + FW - (YT + GAP);
    for (const s of [-1, 1]) frameMeshes.push(add(frame, rbox(RW, OH + FW, ZR - FD, 0.004), R.hygienicWhite, s * (W / 2 + GAP + RW / 2), (OH + FW) / 2, (FD + ZR) / 2));
    frameMeshes.push(add(frame, rbox(OW + 2 * FW, RT, ZR - FD, 0.004), R.hygienicWhite, 0, YT + GAP + RT / 2, (FD + ZR) / 2));
    // manguitos roscados para marco (pieza 21, como la foto): cabeza plana en "D" sobre la cara del marco y el cuerpo
    // metido en el marco (se ve en «Rayos X»)
    const sleeveHead = (() => {
      const r = 0.0115, cut = 0.0082, a = Math.acos(cut / r), sh = new THREE.Shape();
      sh.absarc(0, 0, r, a, Math.PI * 2 - a, false); sh.lineTo(cut, r * Math.sin(a)); sh.closePath();
      return new THREE.ExtrudeGeometry(sh, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0011, bevelSize: 0.0011, bevelSegments: 3, curveSegments: 28 });
    })();
    const sleeveBody = new THREE.CylinderGeometry(0.0062, 0.0062, 0.034, 20).rotateX(Math.PI / 2).translate(0, 0, -0.017);
    const vx = (W / 2 + GAP + OW / 2 + FW) / 2;
    const plugMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f2, roughness: 0.42 });
    const sleeve = (x, y, rot) => {
      const g = new THREE.Group(); g.position.set(x, y, ZR); g.rotation.z = rot; g.name = 'ManguitoRoscado'; frame.add(g);
      add(g, sleeveHead, plugMat, 0, 0, 0.0011, { shadow: false }); add(g, sleeveBody, plugMat, 0, 0, 0, { shadow: false });
    };
    for (const s of [-1, 1]) for (const y of [0.32, 1.02, 1.72]) sleeve(s * vx, y, s < 0 ? 0 : Math.PI);   // lo plano hacia el hueco
    for (const x of [-0.25, 0.25]) sleeve(x, YT + GAP + (OH + FW - YT - GAP) / 2, -Math.PI / 2);
    // contrapieza del cerrojo: en el canto del marco, queda cubierta por la hoja cerrada (como en la foto)
    add(frame, rbox(0.016, 0.078, 0.046, 0.005), R.plasticGray, OW / 2 - 0.008 - 0.012, LK.y0 + LK.H - 0.045, 0.030);
    add(frame, rbox(0.006, 0.040, 0.030, 0.002), R.steelHardware, OW / 2 - 0.008 - 0.021, LK.y0 + LK.H - 0.045, 0.030);
  }

  // ---------- hoja (hija del pivote, que está sobre el eje del barril) ----------
  const pivot = new THREE.Group(); pivot.name = 'PivoteHoja'; pivot.position.set(PX, 0, PZ); root.add(pivot);
  const leaf = new THREE.Group(); leaf.name = 'Hoja'; leaf.position.set(-PX, 0, -PZ); pivot.add(leaf);
  const hinge = new Hinge(pivot, { dir: 1, min: 0, max: ABATIBLE.MAX_OPEN, mode: 'free' });
  const grab = (m) => { m.userData.hinge = hinge; pickables.push(m); return m; };

  grab(add(leaf, new THREE.BoxGeometry(W - 0.006, H - 0.006, T - 0.004), R.aluminum, 0, YB + H / 2, ZB + T / 2));
  const faceGeo = swapUV(new THREE.BoxGeometry(W - 2 * PW + 0.004, H - 2 * PW + 0.004, 0.002));   // veta vertical
  const face = grab(add(leaf, faceGeo, R.hygienicWhite, 0, YB + H / 2, ZF - 0.001));
  const back = add(leaf, swapUV(new THREE.BoxGeometry(W - 0.03, H - 0.03, 0.002)), R.hygienicWhite, 0, YB + H / 2, ZB - 0.0005);
  {
    // perfil perimetral de aluminio: labio frontal a inglete + cantos
    const L = -W / 2, Rr = W / 2, B = YB, Tp = YT;
    for (const pts of [
      [[L, Tp], [L + PW, Tp - PW], [Rr - PW, Tp - PW], [Rr, Tp]], [[L, B], [Rr, B], [Rr - PW, B + PW], [L + PW, B + PW]],
      [[L, B], [L + PW, B + PW], [L + PW, Tp - PW], [L, Tp]], [[Rr, B], [Rr, Tp], [Rr - PW, Tp - PW], [Rr - PW, B + PW]],
    ]) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0016, bevelSegments: 2 });
      grab(add(leaf, g, R.aluminum, 0, 0, ZF + 0.0005));
    }
    add(leaf, new THREE.BoxGeometry(0.004, H, T + 0.006), R.aluminum, L - 0.0015, YB + H / 2, ZB + T / 2 + 0.003);
    add(leaf, new THREE.BoxGeometry(0.004, H, T + 0.006), R.aluminum, Rr + 0.0015, YB + H / 2, ZB + T / 2 + 0.003);
    add(leaf, new THREE.BoxGeometry(W + 0.006, 0.004, T + 0.006), R.aluminum, 0, YT + 0.0015, ZB + T / 2 + 0.003);
    add(leaf, new THREE.BoxGeometry(W + 0.006, 0.004, T + 0.006), R.aluminum, 0, YB - 0.0015, ZB + T / 2 + 0.003);
    // empaque perimetral negro en la cara posterior
    const gz = ZB - 0.006, gw = 0.024, gd = 0.012;
    add(leaf, rbox(gw, H - 0.06, gd, 0.005), R.rubber, L + 0.035, YB + H / 2, gz);
    add(leaf, rbox(gw, H - 0.06, gd, 0.005), R.rubber, Rr - 0.035, YB + H / 2, gz);
    add(leaf, rbox(W - 0.06, gw, gd, 0.005), R.rubber, 0, YT - 0.035, gz);
    add(leaf, rbox(W - 0.06, gw, gd, 0.005), R.rubber, 0, YB + 0.035, gz);
  }

  // ---------- protección de aluminio antiderrapante (así le dice ST) con remate de aluminio ----------
  {
    const y0 = YB + PW - 0.002, w = W - 2 * PW + 0.002, h = BUMPER_TOP - y0, tile = 0.12;
    const plate = scaleUV(new THREE.BoxGeometry(w, h, 0.003), w / tile, h / tile);
    grab(add(leaf, plate, R.stainlessDiamond, 0, y0 + h / 2, ZF + 0.0018));
    add(leaf, rbox(w, 0.034, 0.011, 0.003), R.aluminum, 0, BUMPER_TOP, ZF + 0.0055);
    for (const x of [-w / 2 + 0.04, -w / 6, w / 6, w / 2 - 0.04]) add(leaf, new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 12).rotateX(Math.PI / 2), R.steelHardware, x, BUMPER_TOP, ZF + 0.0115, { shadow: false });
  }

  // ---------- logo ST ----------
  if (logoUrl) new THREE.TextureLoader().load(logoUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const w = 0.12, h = w * tex.image.height / tex.image.width;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false }));
    m.position.set(W / 2 - PW - 0.11, YT - PW - 0.075, ZF + 0.0006); leaf.add(m);
  });

  // ---------- chapa exterior (pieza 27, kit de cerrojo de 68 mm) ----------
  // Fase 11C, con las fotos de frente y de lado que mandó ST:
  // - cuerpo gris claro mate, el doble de alto que de ancho, hondo, con el tope y las aristas del frente muy redondeados;
  // - cilindro europeo centrado en el tercio de arriba (sin llave);
  // - placa negra centrada (0.68 del ancho) metida en su hueco, de poco arriba de la mitad hacia abajo;
  // - debajo del cuerpo la placa se abre en una jaladera simétrica en «T» (0.9 del ancho), con hombros curvos, esquinas
  //   redondas y el borde de abajo apenas cóncavo; de lado es una cuña que deja espacio a los dedos junto a la hoja.
  const lock = new THREE.Group(); lock.name = 'Chapa'; lock.position.set(LK.x, LK.y0, ZF); leaf.add(lock);
  {
    const { W: w, H: h, D: d } = LK;
    const lockGray = new THREE.MeshPhysicalMaterial({ name: 'lockGray', color: new THREE.Color('#8a8d90'), roughness: 0.76, metalness: 0, clearcoat: 0.03, clearcoatRoughness: 0.8 });
    const rt = 0.14 * w, rb = 0.007, bev = 0.010;
    const f = new THREE.Shape();
    f.moveTo(-w / 2 + rb, 0); f.lineTo(w / 2 - rb, 0); f.quadraticCurveTo(w / 2, 0, w / 2, rb);
    f.lineTo(w / 2, h - rt); f.quadraticCurveTo(w / 2, h, w / 2 - rt, h);
    f.lineTo(-w / 2 + rt, h); f.quadraticCurveTo(-w / 2, h, -w / 2, h - rt);
    f.lineTo(-w / 2, rb); f.quadraticCurveTo(-w / 2, 0, -w / 2 + rb, 0);
    const body = new THREE.ExtrudeGeometry(f, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 8, curveSegments: 16 });
    body.translate(0, 0, bev);
    { const P = body.attributes.position, y1 = h - 0.034;            // el tope se curva hacia la hoja (foto de lado)
      for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > y1) { const t = (y - y1) / (h - y1); P.setZ(i, P.getZ(i) * (1 - 0.42 * t * t)); } }
      body.computeVertexNormals(); }
    grab(add(lock, toCreasedNormals(body, 1.25), lockGray));
    // cilindro europeo, centrado, sin llave
    const nickel = new THREE.MeshPhysicalMaterial({ name: 'lockCylinder', color: new THREE.Color('#c9c5b8'), metalness: 0.9, roughness: 0.3 });
    const cy = h * 0.75, cr = 0.0085, sw = 0.0052, cl = 0.019;
    const k = new THREE.Shape(); const ka = Math.asin(sw / cr);
    k.absarc(0, cy, cr, -Math.PI / 2 + ka, -Math.PI / 2 - ka + Math.PI * 2, false);
    k.lineTo(-sw, cy - cl); k.absarc(0, cy - cl, sw, Math.PI, Math.PI * 2, false); k.closePath();
    add(lock, new THREE.ExtrudeGeometry(k, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 24 }), nickel, 0, 0, d - 0.0008, { shadow: false });
    add(lock, rbox(0.0016, 0.0085, 0.0006, 0.0006), R.plasticBlack, 0, cy - 0.0015, d + 0.0021, { shadow: false });
    // hueco y placa negra
    const lever = new THREE.Group(); lever.name = 'Palanca'; lock.add(lever);
    const pw = w * 0.68, sTop = h * 0.53;
    add(lock, new THREE.PlaneGeometry(pw + 0.0045, sTop + 0.003), new THREE.MeshBasicMaterial({ color: 0x0c0d0e }), 0, (sTop + 0.003) / 2, d + 0.0004, { shadow: false });
    grab(add(lever, rbox(pw, sTop, 0.006, 0.0015), R.plasticBlack, 0, sTop / 2, d + 0.0012));
    // jaladera en «T» bajo el cuerpo
    const PWd = w * 0.94, hD = 0.044, rc = 0.010, g = new THREE.Shape();
    g.moveTo(-pw / 2, 0.004); g.lineTo(-pw / 2, -0.001);
    g.bezierCurveTo(-pw / 2, -0.010, -PWd / 2 + 0.002, -0.006, -PWd / 2, -0.016);
    g.lineTo(-PWd / 2, -hD + rc); g.quadraticCurveTo(-PWd / 2, -hD, -PWd / 2 + rc, -hD);
    g.quadraticCurveTo(0, -hD + 0.005, PWd / 2 - rc, -hD);
    g.quadraticCurveTo(PWd / 2, -hD, PWd / 2, -hD + rc); g.lineTo(PWd / 2, -0.016);
    g.bezierCurveTo(PWd / 2 - 0.002, -0.006, pw / 2, -0.010, pw / 2, -0.001); g.lineTo(pw / 2, 0.004); g.closePath();
    const gd = 0.032, grip = new THREE.ExtrudeGeometry(g, { depth: gd, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 20 });
    { const P = grip.attributes.position;                              // cuña: la cara de atrás sube hacia el frente abajo
      for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (y < 0 && z < gd * 0.6) P.setZ(i, z + (-y / hD) * 0.016 * (1 - z / (gd * 0.6))); } }
    const gm = grab(add(lever, toCreasedNormals(grip, 0.7), R.plasticBlack, 0, 0, d + 0.0042 - 0.003 - gd)); gm.rotation.x = -0.05;   // al ras de la placa
  }

  // ---------- liberador interior (por dentro de la cámara, frente a la chapa) ----------
  // Fotos de ST: caja gris horizontal sobre una placa vertical con dos tornillos hexagonales (uno arriba y otro abajo de
  // la caja); arriba, la caja se dobla hacia atrás en un pliegue en «V», como un sobre. De un lado, la palanca verde con su
  // etiqueta luminosa «PUSH» (se empuja para salir aunque esté cerrada con llave), con las dos esquinas del lado de la caja
  // cortadas; del otro, hacia el canto, la lengüeta gris que llega hasta el empaque.
  // Fase 14: medidas reales (la caja mide ~14.5 × 9 cm; antes estaba a 2/3 de su tamaño).
  {
    const bw = 0.145, bh = 0.090, bd = 0.058, zb = 0.0045;                 // caja: ancho, alto, fondo y dónde empieza (sobre la placa)
    // la lengüeta termina justo antes del empaque de la cara posterior (x = W/2 − 0.047)
    // Fase 18 · ST la pidió más grande: todo el liberador ×1.4 (caja ≈ 20 × 13 cm). Se corre hacia el centro de la hoja
    // para que su lengüeta siga terminando antes del empaque (x = W/2 − 0.047); su borde está a 0.0955 m del centro.
    const RS = 1.4, relX = W / 2 - 0.047 - 0.004 - 0.0955 * RS;
    const rel = new THREE.Group(); rel.name = 'Liberador'; rel.position.set(relX, LK.y0 + LK.H * 0.6, ZB); rel.rotation.y = Math.PI; rel.scale.setScalar(RS); leaf.add(rel);
    const g2 = new THREE.MeshPhysicalMaterial({ name: 'releaseGray', color: new THREE.Color('#a9acaf'), roughness: 0.72 });
    const teal = new THREE.MeshPhysicalMaterial({ name: 'releaseTeal', color: new THREE.Color('#139c8d'), roughness: 0.45, clearcoat: 0.2 });
    // placa vertical: un lóbulo con tornillo arriba y otro abajo, que se abren hacia la caja
    const yb = bh / 2 + 0.014, r = 0.018, yc = yb - 0.004, hw = 0.027, bp = new THREE.Shape();
    bp.moveTo(hw, -(bh / 2 - 0.012)); bp.lineTo(hw, bh / 2 - 0.012);
    bp.quadraticCurveTo(r, bh / 2 - 0.004, r, yc); bp.absarc(0, yc, r, 0, Math.PI, false);
    bp.quadraticCurveTo(-r, bh / 2 - 0.004, -hw, bh / 2 - 0.012); bp.lineTo(-hw, -(bh / 2 - 0.012));
    bp.quadraticCurveTo(-r, -(bh / 2 - 0.004), -r, -yc); bp.absarc(0, -yc, r, Math.PI, Math.PI * 2, false);
    bp.quadraticCurveTo(r, -(bh / 2 - 0.004), hw, -(bh / 2 - 0.012));
    add(rel, new THREE.ExtrudeGeometry(bp, { depth: 0.0025, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 18 }), g2, 0, 0, 0.001);
    [yb, -yb].forEach((y) => {
      add(rel, new THREE.CylinderGeometry(0.0112, 0.0112, 0.0016, 24).rotateX(Math.PI / 2), g2, 0, y, 0.0053, { shadow: false });   // arandela
      add(rel, new THREE.CylinderGeometry(0.0086, 0.0086, 0.0072, 6).rotateX(Math.PI / 2), g2, 0, y, 0.0097);                       // cabeza hexagonal
    });
    // caja: malla fina redondeada, para poder doblar su parte de arriba hacia atrás sobre la «V»
    {
      const rr = 0.015, g = new THREE.BoxGeometry(bw, bh, bd, 40, 26, 16); g.deleteAttribute('normal'); g.deleteAttribute('uv');
      const P = g.attributes.position, hx = bw / 2 - rr, hy = bh / 2 - rr, hz = bd / 2 - rr, v = new THREE.Vector3(), c = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        c.set(THREE.MathUtils.clamp(v.x, -hx, hx), THREE.MathUtils.clamp(v.y, -hy, hy), THREE.MathUtils.clamp(v.z, -hz, hz));
        v.sub(c); const L = v.length(); if (L > 1e-9) v.multiplyScalar(rr / L); v.add(c);
        const yv = 0.010 + 0.024 * Math.min(1, Math.abs(v.x) / (bw / 2 - 0.006));   // línea del pliegue: «V» con su punta al centro
        if (v.y > yv) v.z -= 0.55 * (v.y - yv) * (v.z + bd / 2) / bd;              // arriba de la «V» la caja se inclina hacia la placa
        P.setXYZ(i, v.x, v.y, v.z);
      }
      const box = mergeVertices(g); box.computeVertexNormals();
      grab(add(rel, box, g2, 0, 0, zb + bd / 2));
    }
    // lengüeta gris hacia el canto
    add(rel, rbox(0.030, 0.052, 0.038, 0.004), new THREE.MeshPhysicalMaterial({ name: 'releaseTab', color: new THREE.Color('#bfc2c4'), roughness: 0.7 }), -bw / 2 - 0.008, 0.003, 0.023);
    // palanca verde (sale del costado de la caja, un poco más abajo que ella) con la etiqueta «PUSH»
    const lw = 0.072, lh = 0.096, pr = 0.007, L = new THREE.Shape();
    L.moveTo(-0.010, -lh / 2 + 0.0115); L.lineTo(0, -lh / 2 + 0.0115); L.lineTo(0.018, -lh / 2); L.lineTo(lw - pr, -lh / 2);
    L.quadraticCurveTo(lw, -lh / 2, lw, -lh / 2 + pr); L.lineTo(lw, lh / 2 - pr); L.quadraticCurveTo(lw, lh / 2, lw - pr, lh / 2);
    L.lineTo(0.022, lh / 2); L.lineTo(0, lh / 2 - 0.014); L.lineTo(-0.010, lh / 2 - 0.014); L.closePath();
    const pad = new THREE.Group(); pad.name = 'PalancaPush'; pad.position.set(bw / 2, -0.012, 0.030); pad.rotation.y = 0.07; rel.add(pad);   // la punta libre, un poco hacia la puerta
    grab(add(pad, new THREE.ExtrudeGeometry(L, { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelSegments: 2, curveSegments: 6 }), teal));
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 384; const c2 = cv.getContext('2d');
    c2.fillStyle = '#eef3d2'; c2.fillRect(0, 0, 256, 384);
    c2.save(); c2.translate(128, 192); c2.rotate(-Math.PI / 2); c2.font = '900 96px Arial, sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
    c2.lineJoin = 'round'; c2.lineWidth = 8; c2.strokeStyle = '#101214'; c2.strokeText('PUSH', 0, 4); c2.fillStyle = '#eef3d2'; c2.fillText('PUSH', 0, 4); c2.restore();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const x0 = 0.010, x1 = lw - 0.009, y0 = -lh / 2 + 0.009, y1 = lh / 2 - 0.009, lab = new THREE.Shape();
    lab.moveTo(x0, -lh / 2 + 0.018); lab.lineTo(0.024, y0); lab.lineTo(x1, y0); lab.lineTo(x1, y1); lab.lineTo(0.026, y1); lab.lineTo(x0, lh / 2 - 0.020); lab.closePath();
    const lg = new THREE.ShapeGeometry(lab, 4); { const P = lg.attributes.position, U = lg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (P.getX(i) - x0) / (x1 - x0), (P.getY(i) - y0) / (y1 - y0)); }
    add(pad, lg, new THREE.MeshStandardMaterial({ name: 'releaseLabel', map: tex, emissive: new THREE.Color('#c9f2a0'), emissiveIntensity: 0.2, roughness: 0.5 }), 0, 0, 0.011 + 0.0016 + 0.0004, { shadow: false });
  }

  // ---------- bisagras reversibles, como la foto del componente (pieza 30) ----------
  // Fijo (en el marco): placa, cuerpo en "C" (columna + brazo superior + brazo inferior), perno y collarín.
  // Móvil (en la hoja): placa y barril. El barril y el collarín son concéntricos con el eje en todo el recorrido.
  // Cada pieza guarda hacia dónde se separa en el despiece (solo la bisagra de arriba, la que se ve de cerca).
  const plate = () => {
    const { w, h, r } = HP, s0 = new THREE.Shape();
    s0.moveTo(-w / 2 + r, -h / 2); s0.lineTo(w / 2 - r, -h / 2); s0.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
    s0.lineTo(w / 2, h / 2 - r); s0.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s0.lineTo(-w / 2 + r, h / 2);
    s0.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s0.lineTo(-w / 2, -h / 2 + r); s0.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
    return new THREE.ExtrudeGeometry(s0, { depth: HP.t - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, 0.0015);
  };
  // Las dos placas quedan en un mismo plano, como en la foto: la del marco va directo sobre el frente del marco (que
  // rodea la hoja a su misma altura) y la de la hoja sobre su perfil.
  const XL = -0.531, ZP = ZF + LIP + HP.t, RA = BR - 0.001, XC = PX - 0.0055;   // XC: hasta aquí el brazo baja a la placa
  const arm = (hgt) => {
    const sh = new THREE.Shape(), zc = PZ - Math.sqrt(RA * RA - (XC - PX) ** 2), a0 = Math.atan2(zc - PZ, XC - PX);
    sh.moveTo(XL, ZP); sh.lineTo(XC, ZP); sh.lineTo(XC, zc);
    sh.absarc(PX, PZ, RA, a0, Math.PI / 2, false); sh.lineTo(XL, PZ + RA); sh.closePath();
    return new THREE.ExtrudeGeometry(sh, { depth: hgt - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 3, curveSegments: 24 })
      .rotateX(Math.PI / 2).translate(0, -0.0015, 0);          // planta (x, z) extruida hacia abajo
  };
  const hingeYs = [0.30, 1.74];
  const hingeParts = [];
  // gris medio, como la bisagra instalada de las fotos del 7 dic (el plasticGray de antes se veía casi blanco con esta luz)
  const hingeMat = new THREE.MeshStandardMaterial({ name: 'Bisagra gris', color: new THREE.Color('#878c91'), roughness: 0.6 });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x55595d, roughness: 0.7 });
  const camGray = new THREE.MeshStandardMaterial({ name: 'Leva gris claro', color: new THREE.Color('#90959a'), roughness: 0.55 });
  const capGray = new THREE.MeshStandardMaterial({ name: 'Tapa de tornillo', color: new THREE.Color('#7c8186'), roughness: 0.5 });
  const capGeo = new THREE.SphereGeometry(0.0046, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.38);
  // despiece en el plano de la vista «bisagra»: d = a la derecha en pantalla, u = arriba, c = hacia la cámara
  const SR = new THREE.Vector3(0.79, 0, 0.61), SC = new THREE.Vector3(-0.6, 0.2, 0.78);
  const ex = (d, u, c) => { const v = SR.clone().multiplyScalar(d).addScaledVector(SC, c); v.y += u; return [v.x, v.y, v.z]; };
  hingeYs.forEach((hy, k) => {
    const fixed = new THREE.Group(); fixed.position.set(0, hy, 0); fixed.name = 'BisagraFija'; frame.add(fixed);
    const moving = new THREE.Group(); moving.position.set(0, hy, 0); moving.name = 'BisagraMovil'; leaf.add(moving);
    const part = (m, dx, dy, dz) => { if (k === 1) hingeParts.push({ m, home: m.position.clone(), dir: new THREE.Vector3(dx, dy, dz) }); return m; };
    // placas: la del marco sobre su cara, la de la hoja sobre la cara frontal (pegada al canto)
    part(add(fixed, plate(), hingeMat, -0.527, 0, ZF + LIP), ...ex(-0.05, 0, 0));
    part(add(moving, plate(), hingeMat, -W / 2 + 0.0255, 0, ZF + LIP), ...ex(0.075, 0, 0));
    // cuerpo en "C" (fotos de ST, 7 dic): brazo de arriba y brazo de abajo del mismo grueso, unidos por la columna
    part(add(fixed, arm(0.032), hingeMat, 0, 0.066, 0), ...ex(0, 0.055, 0.03));
    part(add(fixed, arm(0.026), hingeMat, 0, -0.049, 0), ...ex(0, -0.06, 0.03));
    part(add(fixed, rbox(0.016, 0.157, PZ + RA - ZP - 0.003, 0.003), hingeMat, XL + 0.008, 0.0035, (ZP + PZ + RA - 0.003) / 2), ...ex(-0.028, 0, 0.03));
    // perno de acero: se ve entre el brazo de arriba y el barril
    part(add(fixed, new THREE.CylinderGeometry(0.0042, 0.0042, 0.155, 20), R.steelHardware, PX, 0.0035, PZ), ...ex(0.035, 0.15, 0.05));
    // barril de la hoja: bloque de cantos redondos (como en las fotos), unido a la placa de la hoja por su alma
    const barrel = add(moving, rbox(0.033, 0.061, 0.033, 0.008), hingeMat, PX, -0.0025, PZ); barrel.name = 'BarrilBisagra';
    part(barrel, ...ex(0.035, 0.01, 0.06));
    part(add(moving, rbox(0.020, 0.055, PZ - ZP + 0.002, 0.003), hingeMat, PX + 0.006, -0.0025, (PZ + ZP) / 2), ...ex(0.045, 0.01, 0.03));
    // levas bajo el barril: dos anillos gris claro con su corte en diagonal (la de arriba gira con la hoja)
    part(add(moving, new THREE.CylinderGeometry(0.0155, 0.0155, 0.008, 36), camGray, PX, -0.037, PZ), ...ex(0.035, -0.02, 0.06));
    part(add(fixed, new THREE.CylinderGeometry(0.0155, 0.0155, 0.008, 36), camGray, PX, -0.0455, PZ), ...ex(0.035, -0.035, 0.06));
    part(add(fixed, new THREE.CylinderGeometry(0.0158, 0.0158, 0.0007, 36), seamMat, PX, -0.0413, PZ, { shadow: false }), ...ex(0.035, -0.035, 0.06));
    const step = add(fixed, new THREE.BoxGeometry(0.0007, 0.0095, 0.0012), seamMat, PX + 0.004, -0.0413, PZ + 0.0151, { shadow: false }); step.rotation.z = 0.9;
    part(step, ...ex(0.035, -0.035, 0.06));
    // tapas redondas de los tornillos: cuatro por placa, en las esquinas
    for (const [grp, x0] of [[fixed, -0.527], [moving, -W / 2 + 0.0255]]) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        part(add(grp, capGeo, capGray, x0 + sx * (HP.w / 2 - 0.0095), sy * (HP.h / 2 - 0.0125), ZF + LIP + HP.t, { shadow: false }), ...ex(grp === fixed ? -0.05 : 0.075, 0, 0));
      }
    }
  });

  // despiece de la bisagra de arriba: 0 = armada, 1 = separada (las piezas salen hacia la cámara, con un pequeño retraso entre ellas)
  let exT = 0, exGoal = 0;
  const reducedEx = matchMedia('(prefers-reduced-motion: reduce)');
  stage.onFrame.add((dt) => {
    if (exT === exGoal) return;
    exT = reducedEx.matches ? exGoal : exT + Math.sign(exGoal - exT) * Math.min(Math.abs(exGoal - exT), dt / 1.1);
    hingeParts.forEach(({ m, home, dir }, i) => {
      const t = Math.min(1, Math.max(0, exT * 1.35 - i * 0.05)), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      m.position.copy(home).addScaledVector(dir, e);
    });
    if (stage.invalidate) stage.invalidate(2);
  });
  const explode = (on) => { exGoal = on ? 1 : 0; if (stage.invalidate) stage.invalidate(2); };

  // ---------- acabados: solo los del registro; el marco acompaña al inoxidable como en las fotos ----------
  let finish = 'hygienicWhite';
  function setFinish(name) {
    if (!reg.finishFor('abatible').includes(name)) throw new Error(`Acabado no disponible en abatible: ${name}`);
    finish = name; face.material = R[name]; back.material = R[name];
    const fm = name === 'stainless' ? R.stainless : R.hygienicWhite;
    frameMeshes.forEach((m) => { m.material = fm; });
  }
  setFinish(finish);

  stage.onFrame.add((dt) => hinge.update(dt));

  stage.scene.add(root);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  return {
    root, pivot, leaf, hinge, pickables: () => pickables, explode,
    thermal: { wallZ: 0, floorY: 0, openings: () => [{ x0: -OW / 2, x1: OW / 2, top: OH, amount: Math.min(1, Math.abs(hinge.angle) / 80) }] },
    get finish() { return finish; }, setFinish,
    setInside: backdrop.setInside,   // el muro pasa de blanco a azul marino
    // anclas para los puntos de pieza (numero = pieza del catálogo)
    anchors: [
      { numero: '30', parent: frame, position: V(PX - 0.012, hingeYs[1] + 0.05, PZ + RA) },
      { numero: '27', parent: leaf, position: V(LK.x, LK.y0 + LK.H * 0.5, ZF + LK.D) },
      { numero: '11', parent: leaf, position: V(W / 2 - 0.035, 1.55, ZB - 0.012) },
      { numero: '09', parent: frame, position: V(-(OW / 2 + FW - 0.02), 1.25, ZR) },
      { numero: '21', parent: frame, position: V((W / 2 + GAP + OW / 2 + FW) / 2, 1.72, ZR + 0.006) },
    ],
    views: {
      general: (st) => { const d = st.fitDistance(1.6, 2.2, 1.1); return { pos: [d * 0.42, 1.18, d * 0.91], tgt: [0.02, 1.02, 0.1] }; },
      frontal: (st) => { const d = st.fitDistance(1.55, 2.35); return { pos: [0, 1.05, d], tgt: [0, 1.03, 0.1] }; },
      abierta: (st) => { const d = st.fitDistance(2.3, 2.3, 1.1); return { pos: [d * 0.5, 1.25, d * 0.87], tgt: [0.1, 1.02, 0.35] }; },
      interior: (st) => { const d = st.fitDistance(2.2, 2.3, 1.1); return { pos: [d * 0.64, 1.3, d * 0.77], tgt: [0.05, 1.02, 0.4] }; },
      bisagra: { pos: [-0.86, 1.86, 0.62], tgt: [PX - 0.01, 1.735, 0.15] },
      despiece: { pos: [-1.06, 1.93, 0.84], tgt: [PX + 0.01, 1.75, 0.19] },     // la bisagra separada completa
      empaque: { pos: [1.75, 1.5, 0.95], tgt: [0.15, 1.2, 0.5] },
      chapa: { pos: [LK.x - 0.03, LK.y0 + 0.12, ZF + 0.62], tgt: [LK.x, LK.y0 + 0.07, ZF + 0.03] },
      chapaLado: { pos: [LK.x - 0.28, LK.y0 + 0.36, ZF + 0.42], tgt: [LK.x, LK.y0 + 0.06, ZF + 0.03] },
      bumper: { pos: [0.72, 0.62, 1.42], tgt: [0.02, 0.5, 0.17] },
      frio: (st) => frameBox(st, [-1.0, 0, -0.2, 1.6, 2.3, 2.2], 0.32, 0.3),            // hueco, hoja abierta y el piso de enfrente
    },
  };
}
