// Builds the game's own red sports car (public/assets/cars/sports-red.glb):
// a low mid-engined supercar in the kits' chunky low-poly style — no kit has
// one, and it carries no maker's name or badge. Laid like a Car Kit vehicle
// (facing +z, wheels as nodes named wheel-front-left …), so everything that
// takes a kit car takes it: the garage, the city, the race, the other
// player's half. Lofted from cross-sections, flat palette materials, no
// textures.
//   node tools/make-sports-car.mjs
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const OUT = 'public/assets/cars/sports-red.glb';
globalThis.FileReader ??= class {
  readAsArrayBuffer(b) { b.arrayBuffer().then(r => { this.result = r; this.onloadend?.(); }); }
};

const mat = (name, color, o = {}) => Object.assign(new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o }), { name });
const RED = mat('red', 0xd9141e, { roughness: 0.35 });
const GLASS = mat('glass', 0x1d232e, { roughness: 0.25 });
const BLACK = mat('black', 0x24262c, { roughness: 0.8 });
const TYRE = mat('tyre', 0x2b2d33, { roughness: 0.9 });
const SILVER = mat('silver', 0xc9ced6, { roughness: 0.4 });
const YELLOW = mat('yellow', 0xf6c952);
const LAMP = mat('lamp', 0xfdf6dc, { roughness: 0.3 });
const TAIL = mat('tail', 0xff5a4a, { roughness: 0.3 });

/** a smooth curve through [z, value] keys (front to back in any order) */
function curve(keys) {
  const k = [...keys].sort((a, b) => a[0] - b[0]);
  return z => {
    if (z <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) if (z <= k[i][0]) {
      const t = (z - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = t * t * (3 - 2 * t);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s;
    }
    return k[k.length - 1][1];
  };
}

// ---- the numbers (m) ----
const FRONT = 2.2, BACK = -2.15, WZF = 1.34, WZB = -1.3, WR = 0.42, ARCH = 0.49, SILL = 0.2;
const halfW = curve([[FRONT, 0.78], [2.0, 0.92], [1.35, 1.04], [0.3, 0.97], [-0.5, 1.0], [-1.3, 1.09], [-1.9, 1.02], [BACK, 0.96]]);
const fender = curve([[FRONT, 0.5], [2.0, 0.62], [1.34, 0.97], [0.75, 0.9], [0.0, 0.86], [-0.6, 0.94], [-1.3, 1.04], [-1.95, 0.98], [BACK, 0.94]]);
const hood = curve([[FRONT, 0.48], [1.9, 0.58], [1.2, 0.76], [0.8, 0.86], [-1.2, 0.92], [-1.95, 0.95], [BACK, 0.93]]);
const chin = curve([[FRONT, 0.26], [2.05, SILL], [-1.9, SILL], [BACK, 0.34]]);
const archY = z => {
  let y = chin(z);
  for (const c of [WZF, WZB]) { const d = Math.abs(z - c); if (d < ARCH) y = Math.max(y, WR + Math.sqrt(ARCH * ARCH - d * d)); }
  return y;
};

/** a mesh from triangles bucketed by material */
class Shape {
  constructor() { this.tris = new Map(); }
  tri(m, a, b, c) { (this.tris.get(m) ?? this.tris.set(m, []).get(m)).push(...a, ...b, ...c); }
  quad(m, a, b, c, d) { this.tri(m, a, b, c); this.tri(m, a, c, d); }
  into(g, name, crease = 0.6) {
    for (const [m, v] of this.tris) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const mesh = new THREE.Mesh(toCreasedNormals(geo, crease), m);
      mesh.name = `${name}-${m.name}`;
      g.add(mesh);
    }
  }
}
/** loft half cross-sections (x ≥ 0, listed from the underside up to the
 * centre line on top) along z, mirrored; `paint(i, j)` picks the material */
function loft(shape, stations, section, paint, capEnds = true) {
  const rows = stations.map(z => section(z).map(([x, y]) => [x, y, z]));
  const flip = p => [-p[0], p[1], p[2]];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
    const m = paint((stations[i] + stations[i + 1]) / 2, j);
    if (!m) continue;
    // stations run front (+z) to back: left side (+x) outward
    const a = rows[i][j], b = rows[i + 1][j], c = rows[i + 1][j + 1], d = rows[i][j + 1];
    shape.quad(m, a, b, c, d);
    shape.quad(m, flip(d), flip(c), flip(b), flip(a));
  }
  if (!capEnds) return;
  for (const [r, s] of [[rows[0], 1], [rows[rows.length - 1], -1]]) for (let j = 0; j + 1 < r.length; j++) {
    const a = r[j], b = r[j + 1], a2 = flip(a), b2 = flip(b), m = paint(a[2], j);
    if (s > 0) shape.quad(m, a2, a, b, b2); else shape.quad(m, a, a2, b2, b);
  }
}

const body = new THREE.Group();
body.name = 'body';

// ---- the lower body ----
{
  const st = new Set([FRONT, BACK]);
  for (let z = FRONT; z > BACK; z -= 0.1) st.add(+z.toFixed(3));
  for (const c of [WZF, WZB]) for (let k = 0; k <= 12; k++) st.add(+(c + ARCH * Math.cos((k / 12) * Math.PI)).toFixed(3));
  const stations = [...st].sort((a, b) => b - a);
  const s = new Shape();
  loft(s, stations, z => {
    const w = halfW(z), lo = archY(z), f = fender(z), h = hood(z), c = chin(z);
    const mid = Math.max(lo + 0.02, Math.min(f - 0.12, c + 0.3)), sh = Math.max(lo + 0.04, f - 0.1);
    return [[0, c], [w * 0.58, c], [w * 0.58, Math.min(lo, h - 0.08)], [w * 0.96, lo], [w, mid], [w * 0.97, sh], [w * 0.86, f],
      [w * 0.66, (f + h) / 2 + 0.01], [w * 0.5, h], [0, h + 0.015]];
  }, (z, j) => (j < 3 ? BLACK : RED));
  s.into(body, 'shell', 0.5);
}

// ---- the cabin: raked windscreen, red roof, black side glass, red
// buttresses either side of the engine's glass ----
{
  const roof = curve([[1.02, 0.8], [0.62, 1.08], [0.12, 1.34], [-0.3, 1.38], [-0.7, 1.32], [-1.3, 1.12], [-1.85, 0.94]]);
  const base = curve([[1.02, 0.6], [0.6, 0.78], [0, 0.86], [-0.6, 0.86], [-1.3, 0.76], [-1.85, 0.66]]);
  const top = curve([[1.02, 0.55], [0.5, 0.62], [0, 0.64], [-0.6, 0.64], [-1.85, 0.55]]);
  const st = [];
  for (let z = 1.02; z > -1.85; z -= 0.1025) st.push(z);
  st.push(-1.85);
  const s = new Shape();
  loft(s, st, z => {
    const b = 0.74, r = roof(z), y = Math.max(b, Math.min(r - 0.07, 0.96));
    return [[base(z), b], [base(z), Math.min(y, r - 0.05)], [top(z), r - 0.05], [top(z) * 0.82, r], [0, r + 0.012]];
  }, (z, j) => {
    if (j === 0) return RED;
    if (j === 1) return z < 0.72 && z > -0.62 && Math.abs(z + 0.02) > 0.02 ? GLASS : RED;
    if (j === 2) return RED;
    return z > 0.18 || (z < -0.66 && z > -1.62) ? GLASS : RED;
  });
  s.into(body, 'cabin', 0.6);
  // the engine's louvres across its glass
  for (const z of [-0.88, -1.1, -1.32, -1.52]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(top(z) * 1.6, 0.035, 0.07), RED);
    m.position.set(0, roof(z) + 0.022, z);
    m.rotation.x = -0.32;
    m.name = 'louvre';
    body.add(m);
  }
}

const box = (m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.name = `part-${m.name}`;
  body.add(o);
  return o;
};
const disc = (m, r, d, x, y, z) => {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 16), m);
  o.position.set(x, y, z); o.rotation.x = Math.PI / 2; o.name = `part-${m.name}`;
  body.add(o);
};
/** a flat polygon standing out from the body's side, from [z, y] points */
const sidePatch = (m, pts, out) => {
  const s = new Shape();
  for (const sx of [1, -1]) {
    const P = pts.map(([z, y]) => [sx * (halfW(z) + out), y, z]);
    for (let i = 1; i + 1 < P.length; i++) sx > 0 ? s.tri(m, P[0], P[i], P[i + 1]) : s.tri(m, P[0], P[i + 1], P[i]);
  }
  s.into(body, 'side');
};

// the nose: a wide low black mouth with silver slats, a splitter, slanting lamps
box(BLACK, 1.12, 0.15, 0.1, 0, 0.36, FRONT - 0.03);
for (const x of [-0.36, -0.12, 0.12, 0.36]) box(SILVER, 0.03, 0.12, 0.03, x, 0.36, FRONT + 0.025);
box(BLACK, 1.62, 0.05, 0.26, 0, 0.2, FRONT - 0.1);
for (const s of [1, -1]) {
  box(LAMP, 0.15, 0.05, 0.42, s * 0.67, 0.755, 1.84, 0.42, s * -0.2, s * -0.25);
  // door mirrors
  box(RED, 0.34, 0.09, 0.12, s * 0.9, 0.98, 0.5, 0, 0, s * 0.18);
  // round tail lamps, two a side, in a black band
  for (const x of [0.5, 0.76]) disc(TAIL, 0.105, 0.08, s * x, 0.74, BACK - 0.03);
  // the exhausts
  for (const x of [0.2, 0.36]) disc(SILVER, 0.06, 0.14, s * x, 0.4, BACK - 0.04);
}
box(BLACK, 1.78, 0.26, 0.05, 0, 0.74, BACK - 0.005);
box(BLACK, 1.5, 0.2, 0.08, 0, 0.42, BACK + 0.0);
// a ducktail along the back edge
box(RED, 1.8, 0.05, 0.26, 0, 0.985, BACK + 0.06, 0.18);
// the scoop ahead of each back wheel, and the sill's dark line
sidePatch(BLACK, [[-0.14, 0.62], [-0.76, 0.84], [-0.76, 0.42], [-0.6, 0.38]].reverse(), 0.012);

// ---- the wheels ----
const root = new THREE.Group();
root.name = 'sports-red';
root.add(body);
for (const [end, z] of [['front', WZF], ['back', WZB]]) for (const [side, s] of [['left', 1], ['right', -1]]) {
  const w = new THREE.Group();
  w.name = `wheel-${end}-${side}`;
  const wide = end === 'back' ? 0.4 : 0.34;
  const outer = (end === 'back' ? 1.06 : 1.0);
  w.position.set(s * (outer - wide / 2), WR, z);
  const cyl = (m, r, d, x, seg = 24) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, seg), m);
    o.rotation.z = Math.PI / 2; o.position.x = s * x; o.name = `rim-${m.name}`;
    w.add(o);
  };
  cyl(TYRE, WR, wide, 0);
  cyl(BLACK, WR * 0.74, 0.02, wide / 2 + 0.002);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, WR * 0.7, 0.095), SILVER);
    sp.position.set(s * (wide / 2 + 0.018), Math.cos(a) * WR * 0.37, Math.sin(a) * WR * 0.37);
    sp.rotation.x = a; sp.name = 'rim-spoke';
    w.add(sp);
  }
  cyl(YELLOW, 0.055, 0.05, wide / 2 + 0.018, 12);
  root.add(w);
}

const scene = new THREE.Scene();
scene.add(root);
const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true });
fs.writeFileSync(OUT, Buffer.from(glb));
const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
console.log(`${OUT}: ${(glb.byteLength / 1024).toFixed(0)} KB, ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m`);
