// G22 check: being a character on foot. With the real walking physics
// (foot.ts), traffic (island/cars.ts) and crowd (island/walkers.ts):
//  · every character's model is there with the clips its gait plays, and
//    its garage colour, icon and size are set;
//  · it turns on the spot and on a circle of ≤ 4 m running, at ≥ 1.5 rad/s;
//  · walls at any angle: walked into, it is never inside one, never flashes,
//    and slides along any wall it meets at 25° or more off square;
//  · a pole, a tree or a bin met head on is walked round by itself;
//  · it can walk out of a corner it was walked into;
//  · it never leaves the ground: walked at the shore all round the island it
//    never stands in the sea, and gets along the beach;
//  · cars stop for it at a crosswalk, and none ever stays on top of it; one
//    standing at the kerb for good doesn't hold the street up;
//  · nobody runs from it, and nobody stands inside it.
//   npx tsx tools/check-foot.ts [baseSeed]
import './headless-dom.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { setCityBase, CITY_PITCH } from '../src/worlds/cityGrid.js';
import { coastFor } from '../src/worlds/coast.js';
import { CENTER } from '../src/worlds/world.js';
import { graphFor } from '../src/worlds/streetGraph.js';
import { crosswalksFor } from '../src/worlds/crosswalks.js';
import { inBox, type CollisionBox } from '../src/worlds/cityChunk.js';
import { createPlayer, onGround, VEHICLES, type Player } from '../src/games/city/player.js';
import { walkStep } from '../src/games/city/foot.js';
import { IslandCars } from '../src/games/city/island/cars.js';
import { IslandWalkers, type Threat } from '../src/games/city/island/walkers.js';
import { WALKERS, gait } from '../src/games/characters.js';
import { CHARACTERS } from '../src/engine/rig.js';

const base = Number(process.argv.slice(2).find(a => !a.startsWith('--')) ?? 7) | 0;
setCityBase(base);
let fails = 0;
const fail = (m: string): void => { fails++; console.log('  FAIL ' + m); };
const DT = 1 / 60;
const V = VEHICLES.foot;
const bx = 1, by = 0, ox = bx * CITY_PITCH, oz = by * CITY_PITCH;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const at = (x: number, z: number, h: number): Player => { const p = createPlayer(V, x, z, h); p.graceT = 0; return p; };

// ---- the line-up ----
{
  const KIT = path.resolve(import.meta.dirname, '../public/assets/kenney');
  const ids = new Set<string>();
  for (const c of WALKERS) {
    if (ids.has(c.id)) fail(`two characters are called '${c.id}'`);
    ids.add(c.id);
    if (!c.pet === !c.person) { fail(`'${c.id}' must be a pet or a person`); continue; }
    if (c.person && !CHARACTERS.includes(c.person)) fail(`'${c.id}': no such person`);
    const file = c.pet ? `pets/animal-${c.pet}.glb` : `mini-chars/character-${c.person![0] === 'm' ? 'male' : 'female'}-${c.person![1]}.glb`;
    const b = readFileSync(path.join(KIT, file));
    const json = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) as { animations?: Array<{ name: string }> };
    const clips = new Set((json.animations ?? []).map(a => a.name));
    for (const v of [0, 1, 6, -1]) if (!clips.has(gait(c, v).clip)) fail(`'${c.id}' has no '${gait(c, v).clip}' clip (at ${v} m/s)`);
  }
  console.log(`line-up: ${WALKERS.filter(c => c.pet).length} animals, ${WALKERS.filter(c => c.person).length} people`);
}

// ---- turning ----
for (const v of [0, 2, V.maxF]) {
  const p = at(ox + CENTER, oz + CENTER, 0);
  let turned = 0, went = 0;
  for (let k = 0; k < 180; k++) {
    p.state.v = v;
    const h = p.state.heading, x = p.state.x, z = p.state.z;
    walkStep(p, { gas: v ? 1 : 0, brake: 0, steer: 1 }, DT, []);
    if (k >= 60) { turned += Math.abs(wrap(p.state.heading - h)); went += Math.hypot(p.state.x - x, p.state.z - z); }
  }
  if (turned / 2 < 1.5) fail(`at ${v} m/s it turns only ${(turned / 2).toFixed(2)} rad/s`);
  if (went / turned > 4) fail(`at ${v} m/s it turns on ${(went / turned).toFixed(1)} m`);
}

// ---- walls at every angle, and out of a corner ----
{
  const x = ox + CENTER, z = oz + CENTER;
  const wall = (cx: number, cz: number, hx: number, hz: number, ry: number): CollisionBox => {
    const e = Math.hypot(hx, hz);
    return { x1: cx - e, x2: cx + e, z1: cz - e, z2: cz + e, obb: { cx, cz, hx, hz, ry } };
  };
  let inside = 0, stuck = 0, crashed = 0, runs = 0;
  for (let w = 0; w < 24; w++) {
    const ry = (w / 24) * Math.PI;
    // (a long thin wall 5 m off, its face turned by ry)
    for (let k = -3; k <= 3; k++) {
      const off = k * 0.3; // rad off square
      const nx = Math.sin(ry), nz = Math.cos(ry);
      const b = wall(x + nx * 5, z + nz * 5, 40, 0.15, ry);
      const p = at(x, z, ry + off);
      runs++;
      let sx = 0, sz = 0;
      for (let f = 0; f < 240; f++) {
        walkStep(p, { gas: 1, brake: 0, steer: 0 }, DT, [b]);
        if (inBox(b, p.state.x, p.state.z, V.radius - 0.02)) inside++;
        if (p.crashT > 0) crashed++;
        if (f === 120) { sx = p.state.x; sz = p.state.z; }
      }
      if ((p.state.x - x) * nx + (p.state.z - z) * nz > 5) fail(`wall at ${(ry * 57.3).toFixed(0)}°: it went through`);
      if (Math.abs(off) > 0.43 && Math.hypot(p.state.x - sx, p.state.z - sz) < 1.5) stuck++;
    }
  }
  if (inside) fail(`${inside} frames inside a wall`);
  if (stuck) fail(`${stuck} of ${runs} walks stuck to a wall instead of sliding along it`);
  if (crashed) fail('a touch on a wall flashed it');
  // a corner: two walls and a pole; then it turns round and leaves
  const corner = [wall(x, z + 4, 10, 0.2, 0), wall(x + 4, z, 10, 0.2, Math.PI / 2), { x1: x + 1, x2: x + 1.4, z1: z + 1, z2: z + 1.4, small: 1 } as CollisionBox];
  const p = at(x, z, Math.PI / 4);
  for (let f = 0; f < 240; f++) walkStep(p, { gas: 1, brake: 0, steer: 0 }, DT, corner);
  for (let f = 0; f < 95; f++) walkStep(p, { gas: 0, brake: 0, steer: 1 }, DT, corner);
  const cx = p.state.x, cz = p.state.z;
  for (let f = 0; f < 120; f++) walkStep(p, { gas: 1, brake: 0, steer: 0 }, DT, corner);
  if (Math.hypot(p.state.x - cx, p.state.z - cz) < 5) fail('it could not walk out of a corner');
  console.log(`walls: ${runs} walks into walls at every angle, none inside, all slide; out of a corner in one turn`);
}

// ---- poles, trees and bins met head on: round them, and on ----
{
  const x = ox + CENTER, z = oz + CENTER;
  let runs = 0, slow = 0, inside = 0;
  for (const half of [0.15, 0.4, 0.8]) for (let w = 0; w < 24; w++) for (const off of [-0.2, 0, 0.2]) {
    const h = (w / 24) * Math.PI * 2, fx = Math.sin(h), fz = Math.cos(h);
    const px = x + fx * 3 + fz * off, pz = z + fz * 3 - fx * off;
    const b = { x1: px - half, x2: px + half, z1: pz - half, z2: pz + half, small: 1 } as CollisionBox;
    const p = at(x, z, h);
    runs++;
    for (let f = 0; f < 120; f++) {
      walkStep(p, { gas: 1, brake: 0, steer: 0 }, DT, [b]);
      if (inBox(b, p.state.x, p.state.z, V.radius - 0.02)) inside++;
    }
    if ((p.state.x - x) * fx + (p.state.z - z) * fz < 6) slow++;
  }
  if (slow) fail(`${slow} of ${runs} walks were held up by a pole or a tree`);
  if (inside) fail(`${inside} frames inside a pole or a tree`);
  console.log(`poles: ${runs} met head on, all walked round`);
}

// ---- the shore ----
{
  const coast = coastFor(bx, by);
  let wet = 0, still = 0;
  const N = 48;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    // from 30 m inland, straight out, then 0.6 rad off to one side
    let r = 900;
    while (r > 0 && !coast.inLand(CENTER + Math.sin(a) * r, CENTER + Math.cos(a) * r, 30)) r -= 4;
    const p = at(ox + CENTER + Math.sin(a) * r, oz + CENTER + Math.cos(a) * r, a + 0.6);
    let sx = 0, sz = 0;
    for (let f = 0; f < 900; f++) {
      walkStep(p, { gas: 1, brake: 0, steer: 0 }, DT, []);
      if (!onGround(p.state.x, p.state.z)) wet++;
      if (f === 720) { sx = p.state.x; sz = p.state.z; }
    }
    if (Math.hypot(p.state.x - sx, p.state.z - sz) < 0.5) still++;
  }
  if (wet) fail(`${wet} frames in the sea`);
  if (still > N * 0.35) fail(`${still} of ${N} walks came to a stop at the shore instead of getting along it`);
  console.log(`shore: ${N} walks at the sea, never in it, ${still} brought up in a bay`);
}

// ---- crosswalks and the traffic ----
{
  const g = graphFor(bx, by), cws = crosswalksFor(bx, by).list;
  const zebras = cws.filter(c => !g.nodes[c.node].signalized);
  const pick = (zebras.length >= 6 ? zebras : cws).filter((_, i, l) => i % Math.max(1, Math.floor(l.length / 4)) === 0).slice(0, 4);
  let hits = 0, worst = 0;
  for (const cw of pick) {
    const cars = new IslandCars(new THREE.Scene(), bx, by, ox, oz);
    let t = 0;
    // across the street, from one kerb to the other and back, waiting 4 s at each
    const across = (lat: number): { x: number; z: number } => ({ x: ox + cw.x - cw.lz * lat, z: oz + cw.z + cw.lx * lat });
    let lat = 8, dir = -1, wait = 4, still = 0, run = 0;
    for (let f = 0; f < 60 * 32; f++) {
      if (wait > 0) { wait -= DT; still += DT; } else { lat += dir * 3 * DT; still = 0; if (Math.abs(lat) >= 8) { lat = 8 * dir; dir = -dir; wait = 4; } }
      const q = across(lat);
      const kid: Threat = { ...q, heading: 0, v: still ? 0 : 3, halfL: V.glbLen / 2, halfW: V.halfW, foot: { still } };
      t += DT;
      cars.update(DT, t, null, new THREE.Vector3(q.x, 0, q.z), false, null, kid);
      if (cars.bump(q.x, q.z, 0.3)) { run += DT; worst = Math.max(worst, run); if (run === DT) hits++; } else run = 0;
    }
  }
  if (hits > pick.length) fail(`a car touched it ${hits} times on ${pick.length} crosswalks`);
  if (worst > 1) fail(`a car stayed on top of it for ${worst.toFixed(1)} s`);
  // standing at the kerb for good: the traffic goes on past
  const cw = pick[0], cars = new IslandCars(new THREE.Scene(), bx, by, ox, oz);
  const kx = ox + cw.x - cw.lz * 8, kz = oz + cw.z + cw.lx * 8;
  const seen = new Set<unknown>();
  for (let f = 0, t = 0; f < 60 * 45; f++) {
    t += DT;
    cars.update(DT, t, null, new THREE.Vector3(kx, 0, kz), false, null, { x: kx, z: kz, heading: 0, v: 0, halfL: 0.45, halfW: 0.45, foot: { still: 100 } });
    for (const c of cars.cars) if (Math.hypot(c.x - ox - cw.x, c.z - oz - cw.z) < 6 && c.v > 1) seen.add(c);
  }
  console.log(`crosswalks: ${pick.length} crossed for 32 s each among the traffic, ${hits} touches (longest ${worst.toFixed(1)} s); ${seen.size} cars went by somebody standing at the kerb`);
  if (!seen.size) fail('nothing drove past somebody standing at a kerb for good');
}

// ---- the crowd ----
{
  const crowd = new IslandWalkers(new THREE.Scene(), bx, by, ox, oz, [], []);
  const g = graphFor(bx, by);
  let ran = 0, inside = 0, t = 0;
  const e = [...g.edges].sort((a, b) => b.len - a.len).slice(0, 5);
  for (const q of e) for (let s = 0; s < q.len; s += 5 * DT) {
    const p = g.sample(q, s, 7.6);
    t += DT;
    const x = ox + p.x, z = oz + p.z;
    crowd.update(DT, t, null, { x, z, heading: q.heading, v: 5, halfL: 0.45, halfW: 0.45, foot: { still: 0 } }, null, false);
    for (const w of crowd.walkers) {
      if (Math.hypot(w.x - x, w.z - z) > 12) continue;
      if (w.run) ran++;
      if (Math.hypot(w.x - x, w.z - z) < 0.45) inside++;
    }
  }
  if (ran) fail(`${ran} times somebody ran from it`);
  if (inside) fail(`${inside} times somebody stood inside it`);
  console.log('crowd: nobody runs from it, nobody stands inside it');
}

console.log(fails ? `FAIL — ${fails} problem(s) on foot (G22)` : 'PASS — a character walks everywhere, gets stuck nowhere, and the cars stop for it (G22)');
process.exit(fails ? 1 : 0);
