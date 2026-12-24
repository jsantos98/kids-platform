// G23 / G24 check: the taxi's trips and the thief's getaway.
//  · places (trips.ts): every island with a town has homes, shops and a
//    hideout, every island somewhere for a passenger to go; each stop is in a
//    lane, STOP_CLEAR from both junctions and from every level crossing, off
//    the river, and the street route reaches it; whoever gets out walks to a
//    spot off the carriageway; no trip ends at a landmark (G16);
//  · a trip is a drive: at least TRIP_MIN away wherever the kid is, and the
//    same one every time for the same seed;
//  · the police (pursuit.ts) among an island's full traffic and crowd: a kid
//    who keeps driving, flat out (12.5 m/s) or at auto speed's cruise (7.5),
//    is never caught, yet they do turn up behind; a kid standing in the street
//    is found (and caught, once one gets beside them) — never before the head start and CAUGHT_T — and the
//    police cars never drive through a car or through each other.
//   npx tsx tools/check-trips.ts [seed]   (no seed: three seeds, side by side)
import './headless-dom.js';
import { spawn } from 'node:child_process';
import * as THREE from 'three';
import { setCityBase, isRaceIsland, cityAt, CITY_PITCH } from '../src/worlds/cityGrid.js';
import { graphFor } from '../src/worlds/streetGraph.js';
import { riverFor } from '../src/worlds/riverRoute.js';
import { ROAD_HALF } from '../src/worlds/cityPlan.js';
import { rng } from '../src/engine/rng.js';
import { placesOf, tripFor, rideKind, RIDES, STOP_CLEAR, TRIP_MIN, type TripKind } from '../src/games/city/trips.js';
import { isLandmarkLot } from '../src/games/city/landmarks.js';
import { Pursuit, CAUGHT_T, HEAD_START } from '../src/games/city/pursuit.js';
import { IslandCars } from '../src/games/city/island/cars.js';
import { IslandWalkers, type Threat } from '../src/games/city/island/walkers.js';
import { overlapDepth } from '../src/games/city/island/obb.js';
import { Railway } from '../src/games/city/railway.js';

const arg = process.argv[2];
if (!arg) {
  // (the world's caches are per island, not per seed: one seed a process)
  const codes = await Promise.all([7, 4242, 2024].map(s => new Promise<number>(done => {
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1], String(s)], { stdio: ['ignore', 'pipe', 'inherit'] });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.on('close', c => { process.stdout.write(out); done(c ?? 1); });
  })));
  const bad = codes.filter(c => c !== 0).length;
  console.log(bad ? `trips: FAIL on ${bad} seed(s) (G23, G24)` : 'trips: PASS — every passenger has somewhere to go, and the police only ever catch a thief who stands still (G23, G24)');
  process.exit(bad ? 1 : 0);
}
const seed = Number(arg);
setCityBase(seed);
let fails = 0;
const fail = (m: string): void => { fails++; if (fails < 30) console.log(`  FAIL seed ${seed} ${m}`); };

// ---- the places ----
const KINDS: TripKind[] = [...RIDES, 'hideout'];
const total: Record<string, number> = {};
for (const [bx, by] of [[0, 0], [1, 0], [2, 0], [1, 1], [2, 2]] as const) {
  const at = `(${bx},${by})`, g = graphFor(bx, by), river = riverFor(bx, by);
  const from = g.nodes.find(n => !n.mouth && n.edges.length >= 3) ?? g.nodes[0];
  for (const kind of KINDS) {
    const all = placesOf(kind, bx, by);
    total[kind] = (total[kind] ?? 0) + all.length;
    if (!all.length && !isRaceIsland(bx, by) && (kind === 'home' || kind === 'shop' || kind === 'hideout')) fail(`${at}: nowhere for '${kind}'`);
    for (const t of all) {
      const p = g.nearest(t.door.x, t.door.z);
      if (!p || p.edge.id !== t.edge || Math.abs(Math.abs(p.lateral) - 3.5) > 0.1) { fail(`${at}: a ${kind}'s stop is not in a lane of its street`); continue; }
      if (p.s < STOP_CLEAR - 0.1 || p.s > p.edge.len - STOP_CLEAR + 0.1) fail(`${at}: a ${kind}'s stop is by a junction`);
      if (p.edge.crossings.some(c => Math.abs(c.s - p.s) < STOP_CLEAR - 0.1)) fail(`${at}: a ${kind}'s stop is on a level crossing`);
      if (river.inWater(t.door.x, t.door.z) || river.inWater(t.enter.x, t.enter.z)) fail(`${at}: a ${kind}'s stop is in the river`);
      if (!g.route(from.id, p.edge.a) && !g.route(from.id, p.edge.b)) fail(`${at}: no street leads to a ${kind}`);
      const e = g.nearest(t.enter.x, t.enter.z);
      if (e && e.dist < ROAD_HALF) fail(`${at}: at a ${kind} the passenger is left on the carriageway`);
      if (t.lot && isLandmarkLot(bx, by, t.lot)) fail(`${at}: a ${kind} is a landmark`);
    }
  }
  // trips from all over the island
  const r = rng(seed + bx * 31 + by);
  for (let i = 0; i < 60; i++) {
    const n = g.nodes[(r() * g.nodes.length) | 0], kind = i % 4 === 0 ? 'hideout' : rideKind(bx, by, n.x, n.z, i);
    const t = tripFor(kind, bx, by, n.x, n.z, i), again = tripFor(kind, bx, by, n.x, n.z, i);
    if (!t) { fail(`${at}: no trip for '${kind}'`); continue; }
    if (again?.door.x !== t.door.x || again.door.z !== t.door.z) fail(`${at}: the same trip differs the second time`);
    const d = Math.hypot(t.door.x - n.x, t.door.z - n.z);
    if (d < TRIP_MIN) fail(`${at}: a trip to '${kind}' only ${d.toFixed(0)} m away`);
  }
}
console.log(`seed ${seed}: places on 5 islands: ${KINDS.map(k => `${k} ${total[k]}`).join(', ')}`);

// ---- the police ----
const DT = 0.05;
const bx = 1, by = 0, ox = bx * CITY_PITCH, oz = by * CITY_PITCH;
const city = cityAt(ox + 700, oz + 700);
const g = graphFor(bx, by);
function chase(name: string, speed: number, secs: number): void {
  const scene = new THREE.Scene();
  const cars = new IslandCars(scene, bx, by, ox, oz), walkers = new IslandWalkers(scene, bx, by, ox, oz, [], []), rail = new Railway(scene);
  const pursuit = new Pursuit(scene, {
    carsNear: (x, z, r) => cars.cars.filter(c => Math.abs(c.x - x) < r && Math.abs(c.z - z) < r).map(c => ({ x: c.x, z: c.z, h: c.h, len: c.len, dodge: c.dodge, v: c.v, turning: !!c.round })),
    walkersNear: (x, z, r) => walkers.walkers.filter(w => Math.abs(w.x - x) < r && Math.abs(w.z - z) < r),
  });
  // the kid: along the streets' right-hand lanes, from one far corner to the next
  const r = rng(seed * 7 + Math.round(speed * 10));
  let node = g.nodes.filter(n => !n.mouth && n.edges.length >= 3 && Math.hypot(n.x - 672, n.z - 672) < 250)[(r() * 10) | 0];
  let edge = node.edges.map(i => g.edges[i])[0], dir: 1 | -1 = edge.a === node.id ? 1 : -1, s = 30;
  const kid = { x: 0, z: 0, heading: 0, v: speed, halfL: 2.2 };
  const place = (): void => {
    const p = g.sample(edge, dir > 0 ? s : edge.len - s, 3.5 * dir);
    kid.x = p.x + ox; kid.z = p.z + oz; kid.heading = dir > 0 ? edge.heading : edge.heading + Math.PI;
  };
  place();
  pursuit.start(city, kid.x, kid.z);
  pursuit.begin(kid.x, kid.z);
  let caughtAt = -1, nearT = 0, nearest = Infinity, longest = 0;
  const inside = new Map<string, number>();
  for (let t = DT; t < secs; t += DT) {
    if (speed > 0) {
      s += speed * DT;
      if (s >= edge.len) {
        s -= edge.len;
        node = g.nodes[dir > 0 ? edge.b : edge.a];
        const on = node.edges.map(i => g.edges[i]).filter(e => e.id !== edge.id && !g.nodes[e.a].mouth && !g.nodes[e.b].mouth);
        if (on.length) edge = on[(r() * on.length) | 0];
        dir = edge.a === node.id ? 1 : -1;
      }
      place();
    }
    const me: Threat = { x: kid.x, z: kid.z, heading: kid.heading, v: kid.v, halfL: 2.2, halfW: 1 };
    // (as the island sim steps them: sim.ts)
    cars.update(DT, t, rail, null, false, walkers.walkers, me, pursuit.chasers());
    walkers.update(DT, t, rail, me, null, false, cars.cars);
    if (pursuit.update(DT, t, kid, true, rail) && caughtAt < 0) { caughtAt = t; break; }
    const d = Math.min(...pursuit.cars.map(p => Math.hypot(p.x - kid.x, p.z - kid.z)));
    nearest = Math.min(nearest, d);
    if (d < 60) nearT += DT;
    const P = pursuit.chasers();
    if (process.env.TRACE && Math.floor(t / 4) !== Math.floor((t - DT) / 4)) console.log(`    t=${t.toFixed(0)} kid (${kid.x.toFixed(0)},${kid.z.toFixed(0)}) ` + P.map(p => `(${p.x.toFixed(0)},${p.z.toFixed(0)}) d${Math.hypot(p.x - kid.x, p.z - kid.z).toFixed(0)} v${p.v.toFixed(1)}`).join(' '));
    P.forEach((p, i) => {
      const box = { x: p.x, z: p.z, h: p.heading, hl: p.halfL, hw: p.halfW };
      const others: Array<[string, { x: number; z: number; h: number; hl: number; hw: number }]> = [
        ...cars.cars.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < 9).map(c => [`${i}|c${c.id}`, { x: c.x, z: c.z, h: c.h, hl: c.len / 2, hw: 1 }] as [string, typeof box]),
        ...P.slice(i + 1).map((q, k) => [`${i}|p${k}`, { x: q.x, z: q.z, h: q.heading, hl: q.halfL, hw: q.halfW }] as [string, typeof box]),
      ];
      const now = new Set<string>();
      for (const [key, o] of others) if (overlapDepth(box, o) > 0.6) { now.add(key); const n = (inside.get(key) ?? 0) + DT; inside.set(key, n); longest = Math.max(longest, n); if (process.env.TRACE && n > 0.4 && n < 0.46) console.log(`    INSIDE t=${t.toFixed(1)} ${key} depth ${overlapDepth(box, o).toFixed(2)} v${p.v.toFixed(1)} at (${p.x.toFixed(0)},${p.z.toFixed(0)}) h${p.heading.toFixed(2)}/${o.h.toFixed(2)} kid ${Math.hypot(p.x - kid.x, p.z - kid.z).toFixed(0)} m`); }
      for (const key of [...inside.keys()]) if (key.startsWith(`${i}|`) && !now.has(key)) inside.delete(key);
    });
  }
  console.log(`  ${name}: ${caughtAt < 0 ? 'not caught' : `caught after ${caughtAt.toFixed(0)} s`}, the police within 60 m for ${nearT.toFixed(0)} s, nearest ${nearest.toFixed(0)} m, inside a car at most ${longest.toFixed(2)} s`);
  if (longest > 0.5) fail(`${name}: a police car drove through a car (${longest.toFixed(2)} s inside it)`);
  if (speed > 0) {
    if (caughtAt >= 0) fail(`${name}: caught while driving`);
    if (nearT < 5) fail(`${name}: the police never turned up`);
  } else {
    // (held up in the queue behind the kid's own car they may not get beside it)
    if (caughtAt < 0 && nearest > 30) fail(`${name}: the police never found the kid`);
    if (caughtAt >= 0 && caughtAt < HEAD_START + CAUGHT_T) fail(`${name}: caught after only ${caughtAt.toFixed(1)} s`);
  }
}
chase('flat out', 12.5, 90);
chase('auto speed', 7.5, 90);
chase('standing still', 0, 120);
process.exit(fails ? 1 : 0);
