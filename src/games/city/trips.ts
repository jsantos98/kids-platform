// Where a passenger wants to go and where a getaway ends (G23, G24): the
// taxi's trips — home, the shops, the park, the train station — and the
// thief's hideout. Like the landmarks (G16) each is a place the city already
// has, never one laid for it (R17: plan-hash stays the same): a house or a
// town building on its lot, the edge of a park block, a station's platform,
// with the lane spot before it where the kid stops. The pick is seeded, some
// 180–450 m from the kid, and never fails: with nothing of the kind near, a
// farther one; with none on the island (a race island's parkland), a quiet
// stretch of street. City-local coordinates.
import { cityPlanFor, platformPoint, ROAD_HALF, type Lot } from '../../worlds/cityPlan.js';
import { graphFor, type SEdge } from '../../worlds/streetGraph.js';
import { citySeed, isRaceIsland } from '../../worlds/cityGrid.js';
import { riverFor } from '../../worlds/riverRoute.js';
import { rng, chunkSeed, type Rng } from '../../engine/rng.js';
import { isLandmarkLot, LANDMARK_ICON, type LandmarkKind } from './landmarks.js';

export type TripKind = 'home' | 'shop' | 'park' | 'station' | 'hideout';
/** anywhere the kid takes something: a landmark (G16) or a trip's end */
export type PlaceKind = LandmarkKind | TripKind;

/** where the taxi's passengers go */
export const RIDES = ['home', 'shop', 'park', 'station'] as const;

export const TRIP_ICON: Record<TripKind, string> = { home: '🏠', shop: '🛍️', park: '🌳', station: '🚉', hideout: '🏚️' };
export const placeIcon = (k: PlaceKind): string => (k in TRIP_ICON ? TRIP_ICON[k as TripKind] : LANDMARK_ICON[k as LandmarkKind]);
/** which lines a place shares: every ride ends the same way */
export const placeSay = (k: PlaceKind): string => ((RIDES as readonly string[]).includes(k) ? 'ride' : k);

export interface Trip {
  kind: TripKind;
  lot: Lot | null;
  x: number;
  z: number;
  /** where the kid stops: in the lane, heading along it */
  door: { x: number; z: number; heading: number };
  /** where whoever gets out walks to */
  enter: { x: number; z: number };
  edge: number;
}

/** the nearest and farthest a trip goes, as the crow flies (m) */
export const TRIP_MIN = 180, TRIP_MAX = 450;
/** a stop keeps this far from both ends of its street and from a level crossing (m) */
export const STOP_CLEAR = 20;

/** the lane spot s along e on the side of `side`, if a vehicle may stop there */
function stopAt(bx: number, by: number, e: SEdge, s: number, side: 1 | -1): Trip['door'] | null {
  const g = graphFor(bx, by);
  if (s < STOP_CLEAR || s > e.len - STOP_CLEAR) return null;
  if (g.nodes[e.a].mouth || g.nodes[e.b].mouth) return null;
  if (e.crossings.some(c => Math.abs(c.s - s) < STOP_CLEAR)) return null;
  const p = g.sample(e, s, side * 3.5);
  if (riverFor(bx, by).inWater(p.x, p.z)) return null;
  return { x: p.x, z: p.z, heading: side > 0 ? e.heading : e.heading + Math.PI };
}

/** every place of a kind on the island */
function candidates(kind: TripKind, bx: number, by: number): Trip[] {
  const plan = cityPlanFor(bx, by), g = graphFor(bx, by), out: Trip[] = [];
  if (kind === 'park') {
    for (const e of g.edges) for (const side of [1, -1] as const) {
      const door = stopAt(bx, by, e, e.len / 2, side);
      if (!door) continue;
      const p = g.sample(e, e.len / 2, side * 20), q = g.sample(e, e.len / 2, side * 11);
      if (plan.districtAt(p.x, p.z) !== 'park' || riverFor(bx, by).inWater(q.x, q.z)) continue;
      out.push({ kind, lot: null, x: p.x, z: p.z, door, enter: q, edge: e.id });
    }
    return out;
  }
  if (kind === 'station') {
    for (const st of plan.stations) {
      const p = platformPoint(st, 0, 4.5);
      // (the nearest street spot a taxi may stop at)
      let best: Trip | null = null, bd = 70;
      for (const e of g.edges) for (let s = STOP_CLEAR; s <= e.len - STOP_CLEAR; s += 6) {
        const c = g.sample(e, s);
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d >= bd) continue;
        const side: 1 | -1 = (g.sample(e, s, 1).x - c.x) * (p.x - c.x) + (g.sample(e, s, 1).z - c.z) * (p.z - c.z) > 0 ? 1 : -1;
        const door = stopAt(bx, by, e, s, side);
        if (door) { bd = d; best = { kind, lot: null, x: p.x, z: p.z, door, enter: g.sample(e, s, side * 11), edge: e.id }; }
      }
      if (best) out.push(best);
    }
    return out;
  }
  for (const lot of plan.data.lots) {
    const d = plan.districtAt(lot.x, lot.z);
    const fits = kind === 'home' ? lot.kind === 'house'
      : kind === 'shop' ? lot.kind === 'bldg' && (d === 'downtown' || d === 'urban')
      : lot.kind === 'bldg' && d === 'industrial'; // (the hideout: a shed among the works)
    if (!fits || isLandmarkLot(bx, by, lot)) continue;
    const nx = Math.sin(lot.ry), nz = Math.cos(lot.ry);
    const fx = lot.x + nx * (lot.d / 2), fz = lot.z + nz * (lot.d / 2);
    const at = g.nearest(fx, fz);
    // (a frontage lot: its front edge just past the kerb)
    if (!at || Math.abs(at.dist - (ROAD_HALF + 1.1)) > 1.5) continue;
    const door = stopAt(bx, by, at.edge, at.s, at.lateral > 0 ? 1 : -1);
    if (door) out.push({ kind, lot, x: lot.x, z: lot.z, door, enter: { x: fx - nx * 1.2, z: fz - nz * 1.2 }, edge: at.edge.id });
  }
  return out;
}

const cache = new Map<string, Trip[]>();
export function placesOf(kind: TripKind, bx: number, by: number): Trip[] {
  const key = `${kind},${bx},${by},${citySeed(bx, by)}`;
  let c = cache.get(key);
  if (!c) {
    c = isRaceIsland(bx, by) && kind !== 'park' ? [] : candidates(kind, bx, by);
    cache.set(key, c);
    if (cache.size > 24) cache.delete(cache.keys().next().value as string);
  }
  return c;
}

/** any stretch of street, kerb-side: where nothing of the kind stands */
function anywhere(kind: TripKind, bx: number, by: number): Trip[] {
  const g = graphFor(bx, by), out: Trip[] = [];
  for (const e of g.edges) {
    const door = stopAt(bx, by, e, e.len / 2, 1);
    const q = g.sample(e, e.len / 2, 11);
    if (door) out.push({ kind, lot: null, x: q.x, z: q.z, door, enter: q, edge: e.id });
  }
  return out;
}

/** the place a trip of `kind` from (x, z) (city-local) goes to */
export function tripFor(kind: TripKind, bx: number, by: number, x: number, z: number, seed: number): Trip | null {
  const r: Rng = rng(chunkSeed(citySeed(bx, by), 0x7a1, seed));
  const dist = (t: Trip): number => Math.hypot(t.door.x - x, t.door.z - z);
  const own = placesOf(kind, bx, by);
  // (all of them round the corner: a trip is a drive, so a stretch of street)
  const all = own.some(t => dist(t) >= TRIP_MIN) ? own : anywhere(kind, bx, by);
  const near = all.filter(t => dist(t) >= TRIP_MIN && dist(t) <= TRIP_MAX);
  if (near.length) return near[(r() * near.length) | 0];
  // (else the nearest that is still a drive away, else the farthest)
  const far = all.filter(t => dist(t) >= TRIP_MIN).sort((a, b) => dist(a) - dist(b));
  return far[0] ?? [...all].sort((a, b) => dist(b) - dist(a))[0] ?? null;
}

/** where the passenger picked up at (x, z) wants to go: by the seed, among the
 * kinds the island has a drive away */
export function rideKind(bx: number, by: number, x: number, z: number, seed: number): TripKind {
  const have = RIDES.filter(k => placesOf(k, bx, by).some(t => Math.hypot(t.door.x - x, t.door.z - z) >= TRIP_MIN));
  return have.length ? have[(rng(chunkSeed(citySeed(bx, by), 0x71d3, seed))() * have.length) | 0] : 'park';
}
