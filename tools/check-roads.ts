// Road joins check (R35): what the kid drives on is road, all the way. The
// audit proves the pieces of the plan meet; this looks at what is really
// baked — it caught, on every island, up to 7 m of bare sand between the
// avenues and their causeways, and steel girders lying across the streets
// whose bridge had no room for a full ramp.
//  · Every chunk and causeway deck of three islands (two towns and the race
//    island) is baked and sampled from above every 0.5 m along every street,
//    in seven lines across both lanes, from pad to pad, over the bridges and
//    out onto the causeways: the top surface must be road (never sand, grass,
//    water, steel or a pavement) with no step over STEP_MAX.
//  · Where a pavement comes up to an oblique junction it carries on round it
//    (no notch of lawn at the pad's mouth).
//  · No level crossing lies under a river bridge's deck.
//   npx tsx tools/check-roads.ts [baseSeed]
import './headless-dom.js';
import { setCityBase, CITY_PITCH } from '../src/worlds/cityGrid.js';
import { WORLD_CHUNKS } from '../src/worlds/world.js';
import { generateCityChunkData } from '../src/worlds/cityChunk.js';
import { bakeCausewayDeck } from '../src/worlds/causewayDeck.js';
import { spansOf } from '../src/worlds/causeway.js';
import { cityPlanFor } from '../src/worlds/cityPlan.js';
import { armDir, nodeReach } from '../src/worlds/roadLayout.js';
import { riverDecksFor } from '../src/worlds/riverDecks.js';
import { Baked } from '../src/engine/baked.js';

const base = Number(process.argv.slice(2).find(a => !a.startsWith('--')) ?? 7) | 0;
/** the biggest step between samples 0.5 m apart (m): a bridge ramp climbs 0.12 */
const STEP_MAX = 0.14;
/** the road's colours (sRGB): asphalt, gutter, kerb and its face, centre
 * line, crosswalk stripes */
const ROAD = new Set([0x666b80, 0x515566, 0xbdc6ee, 0x9da4c4, 0x8e95b3, 0xf4f1ea]);
const SIDEWALK = 0xa1a9c9;
const CELL = 4, KEY = 100003;

let fails = 0;
const fail = (m: string): void => { fails++; if (fails <= 30) console.log('  FAIL ' + m); };
const srgb = (v: number): number => Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255);

/** upward-facing triangles (9 coordinates and a colour) in a cell grid */
class Tops {
  private grid = new Map<number, number[][]>();
  add(p: ArrayLike<number>, c: ArrayLike<number> | null | undefined, ox: number, oz: number): void {
    for (let i = 0; i + 8 < p.length; i += 9) {
      const t = [p[i] + ox, p[i + 1], p[i + 2] + oz, p[i + 3] + ox, p[i + 4], p[i + 5] + oz, p[i + 6] + ox, p[i + 7], p[i + 8] + oz,
        c ? (srgb(c[i]) << 16) | (srgb(c[i + 1]) << 8) | srgb(c[i + 2]) : 0];
      const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
      if (l < 1e-9 || ny / l < 0.3) continue;
      for (let gx = Math.floor(Math.min(t[0], t[3], t[6]) / CELL); gx <= Math.floor(Math.max(t[0], t[3], t[6]) / CELL); gx++) {
        for (let gz = Math.floor(Math.min(t[2], t[5], t[8]) / CELL); gz <= Math.floor(Math.max(t[2], t[5], t[8]) / CELL); gz++) {
          const k = gx * KEY + gz; let L = this.grid.get(k); if (!L) this.grid.set(k, L = []); L.push(t);
        }
      }
    }
  }
  /** the top surface at (x, z) under anything over a street (branches, lamp arms) */
  at(x: number, z: number): { y: number; c: number } | null {
    let best: { y: number; c: number } | null = null;
    for (const t of this.grid.get(Math.floor(x / CELL) * KEY + Math.floor(z / CELL)) ?? []) {
      const d = (t[5] - t[2]) * (t[6] - t[0]) - (t[3] - t[0]) * (t[8] - t[2]);
      const w1 = ((z - t[2]) * (t[6] - t[0]) - (x - t[0]) * (t[8] - t[2])) / d, w2 = ((t[5] - t[2]) * (x - t[0]) - (t[3] - t[0]) * (z - t[2])) / d, w0 = 1 - w1 - w2;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const y = w0 * t[1] + w1 * t[4] + w2 * t[7];
      if (y < 6.5 && (!best || y > best.y)) best = { y, c: t[9] };
    }
    return best;
  }
}

let samples = 0, streets = 0;
setCityBase(base);
for (const [bx, by] of [[1, 0], [2, 2], [0, 0]] as const) {
  const plan = cityPlanFor(bx, by), tops = new Tops();
  for (let cx = 0; cx < WORLD_CHUNKS; cx++) for (let cz = 0; cz < WORLD_CHUNKS; cz++) {
    const { geo } = generateCityChunkData(bx, by, cx, cz);
    if (geo.position) tops.add(geo.position.array, geo.color?.array, 0, 0);
  }
  // (its own decks south and east, its neighbours' coming in north and west)
  for (const [dx, dy] of [[0, 0], [-1, 0], [0, -1]]) for (const s of spansOf(bx + dx, by + dy)) {
    if (s.kind !== 'road') continue;
    const D = new Baked(); bakeCausewayDeck(D, s);
    const d = D.buildData();
    if (d.position) tops.add(d.position.array, d.color?.array, dx * CITY_PITCH, dy * CITY_PITCH);
  }
  const tag = `seed ${base} island ${bx},${by}`;
  for (const e of plan.edges) {
    streets++;
    const a = plan.nodes[e.a], b = plan.nodes[e.b];
    // (a roundabout's ring and a bend's rounded outside aren't straight on:
    // sampled up to their pads)
    const skip = (n: typeof a): number => n.mouth ? 0 : n.plaza || n.edges.length === 2 ? nodeReach(plan, n, e) : 0;
    const s0 = skip(a), s1 = e.len - skip(b);
    for (const l of [-4, -3.5, -2, 0.6, 2, 3.5, 4]) {
      let py: number | null = null, bad = false;
      for (let s = s0 + 0.25; s < s1; s += 0.5) {
        const x = a.x + e.ux * s + e.uz * l, z = a.z + e.uz * s - e.ux * l, t = tops.at(x, z);
        samples++;
        const wrong = !t ? 'nothing' : !ROAD.has(t.c) ? `#${t.c.toString(16).padStart(6, '0')}`
          : py !== null && Math.abs(t.y - py) > STEP_MAX ? `a ${(t.y - py).toFixed(2)} m step` : null;
        if (wrong && !bad) fail(`${tag}: ${wrong} instead of road at (${x.toFixed(0)}, ${z.toFixed(0)}), ${s.toFixed(1)} m along a ${e.len.toFixed(0)} m street`);
        bad = !!wrong; py = t ? t.y : null;
      }
    }
  }
  // the pavements carry on round the oblique pads
  for (const n of plan.nodes) {
    if (n.mouth || n.plaza || n.square) continue;
    for (const id of n.edges) {
      const e = plan.edges[id], u = armDir(plan, n, e), r = nodeReach(plan, n, e);
      // (a bridge's walkway may end at the bank of a park: no pavement there)
      if (riverDecksFor(bx, by).some(d => d.edge === e.id)) continue;
      for (const l of [-7.55, 7.55]) {
        const f = (s: number): number | undefined => tops.at(n.x + u.x * s + u.z * l, n.z + u.z * s - u.x * l)?.c;
        const inn = f(r - 0.15), out = f(r + 0.15);
        if (out === SIDEWALK && inn !== SIDEWALK && inn !== undefined && !ROAD.has(inn)) fail(`${tag}: the pavement breaks off at the junction (${n.x.toFixed(0)}, ${n.z.toFixed(0)})`);
      }
    }
  }
  for (const d of riverDecksFor(bx, by)) {
    if (d.kind !== 'road') continue;
    for (const c of plan.crossings) {
      const t = (c.x - d.ax) * d.ux + (c.z - d.az) * d.uz;
      if (t > -2 && t < d.len + 2 && Math.abs((c.x - d.ax) * d.uz - (c.z - d.az) * d.ux) < d.half) fail(`${tag}: a level crossing under a bridge's deck at (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`);
    }
  }
}
console.log(`${streets} streets, ${samples} samples`);
console.log(fails ? `roads: FAIL — ${fails} break(s) in the roads (R35)` : 'roads: PASS — every street is road from end to end, over its bridges and out onto the causeways (R35)');
process.exit(fails ? 1 : 0);
